# Arquitetura

Como o painel é montado, onde fica cada coisa e por onde os dados passam. Para regras de código (o que não pode ser quebrado), veja [`AGENTS.md`](../AGENTS.md).

## Peças

| Peça | Onde roda | Papel |
|---|---|---|
| **Next.js 16** (App Router, React 19, TypeScript, Tailwind 4) | Vercel (região `gru1`, São Paulo) | Telas, server actions, rotas de API (`/api/exportar`, `/api/ia/chat`, `/api/mcp`) |
| **Supabase Postgres** | Supabase | Todos os dados. A segurança é a **RLS**: cada tabela só abre para `is_admin()` |
| **Supabase Auth** | Supabase | Login por e-mail e senha, 2FA (TOTP), a primeira conta vira a dona |
| **Supabase Storage** | Supabase | Logo e fotos (bucket `marca`) |
| **pg_cron + pg_net** | Dentro do banco | Relógio: monitoramento a cada 5 min, cobranças do mês e limpeza diárias |
| **Edge Function `monitorar`** | Supabase (Deno) | Abre cada site, mede o tempo, grava o resultado, avisa no Telegram |
| **Vault** | Dentro do banco | Segredos: endereço e senha do monitoramento, chave de IA do dono |
| **@react-pdf/renderer** | Navegador (baixado só no clique) | PDF do contrato, a partir do mesmo modelo da tela (`src/lib/contrato/modelo.ts`) |
| **Provedor de IA** (opcional) | Anthropic, OpenAI, Google, DeepSeek ou OpenRouter | Responde o assistente, com a chave do próprio dono |

O navegador só conhece duas variáveis públicas: `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. A chave secreta do Supabase **não é usada** pelo app.

## Visão geral

```mermaid
flowchart LR
  pessoa([Dono do painel]) --> next[Next.js na Vercel]
  next -- "sessão do dono (RLS)" --> db[(Postgres)]
  next --> auth[Supabase Auth]
  next -- "logo e fotos" --> storage[Storage]
  cron[pg_cron] -- "a cada 5 min" --> net[pg_net] --> fn[Edge Function monitorar]
  fn -- "abre cada site" --> sites[(Sites dos clientes)]
  fn -- "grava checagens" --> db
  fn -. "opcional" .-> tg[Telegram]
  next -. "opcional: chave do dono" .-> ia[Provedor de IA]
  apps([Claude / ChatGPT / Cursor]) -. "MCP, só leitura" .-> next
```

## Pastas

```
.
├── src/                  o app (Next.js)
│   ├── app/              rotas: (painel)/ telas com login, entrar, criar-conta, demo, api/
│   ├── components/       interface, uma pasta por área (clientes, sites, financeiro, vendas, config, ia, demo, shell, graficos, movimento) + peças gerais na raiz (ui, Formulario, Icone, Icone3D)
│   ├── lib/              regras: actions/ (escritas), supabase/ (clientes e guarda do admin), ia/, mcp/, format, whatsapp, tema, monitor
│   └── proxy.ts          o "middleware" do Next 16: protege todas as páginas
├── supabase/             tudo do banco
│   ├── migrations/       0001..0010, rodar em ordem
│   ├── functions/        Edge Function monitorar
│   ├── seed.sql          linha de configurações
│   ├── exemplo/          dados fictícios para estudar (seed-exemplo.sql)
│   └── demo-publica/     SQL só da demonstração aberta (quem mantém o projeto)
├── public/               imagens servidas pelo app (ícones 3D, robô, capa, textura)
├── previa/               prévia estática: dois cliques em index.html
├── docs/                 documentação, imagens do README, arte-fonte, CHANGELOG e llms.txt / llms-full.txt (índice para IAs)
├── scripts/              verificar.mjs, previa/ (gerador da prévia), docs/ (llms-full), demo-publica/ (SQL da demo)
├── .github/              modelos de issue e PR, CI, CONTRIBUTING.md, SECURITY.md
├── .claude/CLAUDE.md     só importa o AGENTS.md (para o Claude Code)
└── AGENTS.md             guia para IAs de código
```

Cada tela do painel é um componente de servidor em `src/app/(painel)/...` que lê o banco com a sessão do dono. Toda escrita é uma **server action** em `src/lib/actions/`, que começa com `assertAdmin()`, valida os campos e termina em `revalidar()`.

## Segurança em camadas

```mermaid
flowchart TB
  req[Requisição] --> proxy["src/proxy.ts: tem sessão?"]
  proxy -- não --> entrar[/entrar/]
  proxy -- sim --> tela[Tela ou action]
  tela --> guarda["requireAdmin() / assertAdmin()"]
  guarda --> rls["RLS no banco: is_admin() + aal2 se houver 2FA"]
```

Mesmo que alguém pule o app e fale direto com a API do Supabase, a RLS barra. Detalhes em [Segurança](seguranca.md).

## Monitoramento dos sites

```mermaid
sequenceDiagram
  participant C as pg_cron
  participant B as Banco
  participant F as Edge Function
  participant S as Site do cliente
  C->>B: disparar_monitoramento() a cada 5 min
  B->>F: POST via pg_net + x-monitor-secret (do Vault)
  F->>B: confere a senha (monitor_segredo_confere)
  F->>S: GET (até 10 s, tenta de novo se falhar)
  F->>B: insert em site_checks
  B->>B: gatilho atualiza sites.last_* e abre/fecha incidente
  F-->>F: mudou de estado? avisa no Telegram
```

## Assistente de IA e conector MCP

```mermaid
flowchart LR
  chat[Chat no painel] --> rota["/api/ia/chat (assertAdmin)"]
  rota -- "ia_ler_chave()" --> vault[(Vault)]
  rota --> prov[Provedor de IA]
  prov -- "chama ferramentas" --> rota
  rota -- "ia_ferramenta (RLS do dono)" --> db[(Postgres)]
  rota -- "propor_*: só rascunho" --> cartao[Cartão de confirmação]
  cartao -- "você clica" --> action[Server action]
  app[Claude / ChatGPT / Cursor] --> mcp["/api/mcp (código pcrm_)"]
  mcp -- "mcp_ferramenta: confere o hash" --> db
```

- O chat só **lê** pelas ferramentas; mudanças viram cartões que você confirma.
- O conector MCP só **lê** e usa a chave publicável mais um código por conexão (só o hash fica no banco).
- Mais em [Inteligência artificial](ia.md).

## Banco de dados

Tabelas: `profiles`, `settings`, `clients`, `client_notes`, `leads`, `sites`, `contracts` (mensalidades), `charges` (cobranças), `site_checks`, `site_incidents`, `site_checks_daily`, `ia_config`, `mcp_tokens`. Lista de funções e rotinas em [`AGENTS.md`](../AGENTS.md#banco-resumo).

Mudança de banco é sempre **migration nova numerada** em `supabase/migrations/` (a próxima é a `0010`). Ao criar uma, atualize `versao_painel()` e o `VERSAO_ESPERADA` de `scripts/verificar.mjs`.
