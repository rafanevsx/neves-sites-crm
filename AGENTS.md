# Guia para IAs de código: painel de gestão (CRM) para quem vende sites

Este é o guia único para IAs de código (Codex, Cursor e outras leem `AGENTS.md`). O Claude Code chega aqui pelo [`.claude/CLAUDE.md`](.claude/CLAUDE.md), que só importa este arquivo: edite só este.

> **Primeira configuração (colocar o painel no ar do zero)?** Siga [`docs/instalacao/com-ia.md`](docs/instalacao/com-ia.md): roteiro numerado, com o que só a pessoa pode fazer, checagens e problemas comuns. Nunca peça para a pessoa colar segredos no chat. Para conferir a instalação: `npm run verificar`.

Quem usa este projeto são alunos de um curso de criação e venda de sites, montando o próprio painel de gestão. Responda e escreva textos de interface em **português do Brasil**, linguagem simples. A marca padrão é neutra: **"Seu Estúdio"**. Os dados de exemplo são fictícios.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## O que é

- Painel de um dono só para o freelancer de sites: clientes, sites (com monitoramento a cada 5 min), mensalidades e cobranças, funil de vendas, gerador de contrato em PDF, configurações da marca e o "Painel inteligente" (assistente de IA com a chave do próprio dono e conector MCP para Claude, ChatGPT e Cursor).
- Stack: Next.js 16 (App Router, TypeScript, Turbopack), React 19, Tailwind CSS 4 (sem `tailwind.config`: tokens em `src/app/globals.css`), Supabase (Postgres + Auth + Storage + Edge Functions + pg_cron + pg_net) via `@supabase/ssr`, deploy na Vercel (`gru1`). IA: Vercel AI SDK (`ai`, `@ai-sdk/react`, `@ai-sdk/anthropic|openai|google|deepseek`, `@openrouter/ai-sdk-provider`) e `@modelcontextprotocol/sdk`.
- No Next 16 o middleware se chama **proxy**: `src/proxy.ts`.

## Comandos

- `npm run dev`, `npm run lint`, `npm test` (testes do modelo do contrato, `node --test`), `npm run build`. Termine toda mudança com lint e build limpos (`rm -rf .next && npm run build` se desconfiar de cache).
- Supabase local: `npx supabase start`, `npx supabase db reset` (migrations + `supabase/seed.sql`), `npx supabase functions serve`.
- Dados fictícios: `psql ... -f supabase/exemplo/seed-exemplo.sql`.
- Prévia estática: `PREVIA_COOKIE="..." node scripts/previa/gerar-previa.mjs` (ver topo do arquivo).
- `npm run verificar` confere a instalação (sem segredos). `npm run llms` refaz o `docs/llms-full.txt` depois de mudar `docs/llms.txt`, `docs/instalacao/com-ia.md` ou este arquivo.
- Variáveis em `.env.example`: só `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. O app **não** usa a chave secreta e não deve passar a usar.

## Mapa

Onde cada coisa mora (visão geral com diagramas em [`docs/arquitetura.md`](docs/arquitetura.md)):

- `src/`: o app. `supabase/`: tudo do banco (migrations, função, seed, `exemplo/` e `demo-publica/`). `public/`: imagens servidas. `docs/`: documentação, `docs/imagens/` do README e `docs/design-fonte/` (arte original, não usada pelo app). `scripts/`: `verificar.mjs`, `previa/`, `docs/` (llms-full), `demo-publica/`. `previa/`: prévia estática gerada. `.github/`: modelos, CI, `CONTRIBUTING.md` e `SECURITY.md`. Na raiz ficam só os arquivos que as ferramentas exigem.
- Documento novo vai em `docs/` e entra no índice `docs/README.md`. Imagem de documentação vai em `docs/imagens/`.

| Caminho | O que faz |
|---|---|
| `src/app/(painel)/layout.tsx` | Casca do painel: `requireAdmin()`, gera as cobranças do mês (`rpc gerar_cobrancas`), menu lateral (computador) e barra inferior (celular) |
| `src/app/(painel)/page.tsx` | Visão geral (indicadores, receita 12 meses, pede atenção, vencimentos, sites, funil) |
| `src/app/(painel)/clientes/` | Lista, novo, ficha (`[id]`) com sites, mensalidade, cobranças e linha do tempo, editar |
| `src/app/(painel)/sites/` | Lista com uptime e barras de checagens, novo, detalhe com incidentes, editar |
| `src/app/(painel)/financeiro/` | Cobranças do mês (`?mes=AAAA-MM&status=`), agenda (`?ver=agenda`), mensalidades (`?ver=mensalidades`), nova avulsa, editar cobrança e mensalidade |
| `src/app/(painel)/vendas/` | Quadro do funil, novo contato, detalhe com "converter em cliente" |
| `src/app/(painel)/configuracoes/` | Marca, cor, WhatsApp, Pix, modelo da mensagem, dados para contratos (`ConfigContrato`), 2FA, exportar, IA (`ConfigIA`) e conector MCP (`ConfigConector`) |
| `src/app/(painel)/contratos/` | Gerador de contrato (`?cliente=` preenche o contratante, `?id=` abre um salvo) e a lista de salvos (`?ver=salvos`: abrir, duplicar, excluir) |
| `src/app/entrar`, `src/app/criar-conta` | Login (com 2FA e "manter conectado") e criação da conta do dono (só enquanto `cadastro_aberto()`) |
| `src/app/api/exportar/route.ts` | Exportação JSON (tudo) e CSV (por tabela). Confere `is_admin` |
| `src/app/api/ia/chat/route.ts` | Conversa do assistente: `assertAdmin()`, lê a chave com `rpc ia_ler_chave` (na demo, vem do cabeçalho `x-ia-chave`, com limite por IP), `streamText` com `stopWhen: isStepCount(6)` e tempo limite de 55 s |
| `src/app/api/mcp/route.ts`, `api/mcp/[token]/route.ts` | Conector MCP (Streamable HTTP, sem sessão, respostas JSON). Código pelo `Authorization: Bearer` ou no caminho. Fora do proxy de sessão |
| `src/lib/ia/` | `provedores.ts` (lista e modelos sugeridos), `modelo.ts` (`criarModelo`), `ferramentas.ts` (ferramentas do chat), `sistema.ts` (instruções), `erros.ts` (`erroAmigavel`), `exemplos.ts` (conversas prontas da demo) |
| `src/lib/mcp/servidor.ts` | `atenderMCP`: confere o código (`rpc mcp_ferramenta '_verificar'`), registra as ferramentas de leitura e `rascunho_cobranca` |
| `src/components/ia/` | `Assistente` (`<dialog>` com `useChat`, saudação, chips das ferramentas, cartões de confirmação, chave da demo), `CarregarAssistente` (baixa o chat só ao abrir), `LancadorAssistente` (robô flutuante), `BotaoAssistente` (atalho da lateral), `Robo` (avatar com poses `normal|acenando|pensando|feliz`, imagens em `public/assistente/`), `Markdown` (markdown mínimo e seguro, sem HTML) |
| `src/lib/contrato/modelo.ts` | **Fonte única do texto do contrato**, sem importar nada do app (vai ser copiado para outro projeto): cláusulas, `montarContrato` (blocos com lacunas), `estadoDosCampos`/`progresso`, por extenso (valores, números, datas), CPF/CNPJ, máscaras, `textoDoContrato`, `nomeDoArquivo`. Testes em `modelo.test.mts` |
| `src/components/contratos/` | `EditorContrato` (etapas, progresso, papel ao vivo, folha no celular), `PapelContrato` (prévia A4 com lacunas clicáveis), `ContratoPdf` (PDF com `@react-pdf/renderer`, importado só no clique; fonte Tinos em `public/fontes/`) |
| `src/lib/actions/*.ts` | Server actions (`"use server"`). Toda escrita começa com `assertAdmin()`, valida com `util.ts` e termina em `revalidar()` |
| `src/lib/supabase/` | `server.ts` (com cookies), `client.ts` (navegador), `proxy.ts` (sessão + proteção de todas as rotas), `admin-guard.ts` (`requireAdmin`/`assertAdmin`), `remember.ts` (sessão de 90 dias), `env.ts` |
| `src/lib/format.ts` | Dinheiro (centavos), datas em pt-BR, fuso de Brasília (`hojeISO`) |
| `src/lib/whatsapp.ts` | `linkWhatsApp`, `preencherModelo`, `preencherModeloEmTrechos` (marca o que veio de variável), `mensagemCobranca` |
| `src/components/whatsapp/ConversaWhatsApp.tsx` | Prévia fiel do WhatsApp (`ConversaWhatsApp`: cabeçalho, papel de parede, balão, hora e tiques) e `BalaoWhatsApp` (só o balão; usado também no cartão de cobrança do assistente) |
| `src/lib/tema.ts` | Cor padrão, cor do texto sobre a cor principal, paleta sugerida |
| `src/lib/monitor.ts` | Checagem do botão "Testar agora" (mesma regra da Edge Function) |
| `src/lib/marca.ts` | `lerMarca()` (pública) e `lerSettings()` (admin) |
| `src/lib/types.ts` | Tipos, etapas do funil, formas de pagamento, `situacao()` (atrasado = pendente vencido) |
| `src/components/ui.tsx` | Peças sem estado: `Cabecalho`, `Cartao`, `Numero`, `Selo`, `Vazio`, `Avatar`, `StatusSite`, `Aviso`, `Abas`, `Campo`, `LinkBotao` |
| `src/components/Selecao.tsx`, `src/components/MenuAcoes.tsx` | Seleção (no lugar do `<select>`) e menu de ações "⋮", acessíveis (WAI-ARIA combobox/listbox e menu button) |
| `src/components/Formulario.tsx` | `Formulario` (useActionState), `BotaoEnviar`, `BotaoConfirmar` (exclusão em dois passos), `CampoDinheiro` |
| `src/components/Icone.tsx` | Ícones de traço. `ANIMADOS` = microanimações (Motion, `LazyMotion`), disparadas pelo hover/foco do link ou botão pai; `tocar` toca uma vez (menu ativo); `animado={false}` desliga |
| `src/components/Icone3D.tsx` | Ícones 3D (`public/icones-3d/<nome>.webp`): mapa `ICONES_3D`, presets de hover `ANIMACOES`, `ANIMAR_PADRAO`. Movimentos em `globals.css` (`i3d-`) |
| `src/components/movimento/` | `AnimadorEntrada` (GSAP + MutationObserver revela todo `[data-entra]`), `AnimadorIcones` (inclinação 3D pelo cursor), `NumeroAnimado` (contagem) |
| `src/components/sites/` | `SaudeSites` (escolhe 3D ou SVG), `Cidade3D` (Three.js/react-three-fiber, import dinâmico), `CidadeIsometrica` (SVG no servidor), `tipos.ts` |
| `src/components/graficos/` | `kit.tsx` (GraficoBarras, BarrasHorizontais, Rosca, GraficoLinha, BarrasDuplas: SVG próprio, GSAP, dica, tabela oculta), `BarrasChecagens`, `LinhaIncidentes` |
| `supabase/migrations/0001..0010` | Base e acesso, clientes e vendas, sites e financeiro, monitoramento e cron, storage, gráficos (agregações), trava de contas anônimas, IA e conector, nome do assistente e `versao_painel()`, contrato (dados do contratado e do contratante, `contratos_gerados`). Rodar em ordem |
| `docs/instalacao/com-ia.md`, `docs/llms.txt`, `docs/llms-full.txt` | Roteiro de primeira configuração para IAs e o índice do projeto (convenção llms.txt; `llms-full.txt` é gerado por `scripts/docs/gerar-llms.mjs`) |
| `docs/` | `README.md` (índice), `instalacao/` (passo a passo, com IA, no computador), `arquitetura.md`, `seguranca.md`, `ia.md`, `personalizar.md`, `limites-e-perguntas.md`, `demo-publica.md` |
| `scripts/verificar.mjs` | `npm run verificar`: confere `.env.local`, conexão, `versao_painel()`, conta do dono e a função `monitorar` |
| `supabase/functions/monitorar/index.ts` | Edge Function (Deno) que testa os sites e avisa no Telegram |
| `supabase/exemplo/seed-exemplo.sql` | Dados fictícios com datas relativas a hoje. `.prints/` (prints de verificação) é local e ignorado |
| `supabase/demo-publica/` | Só da demonstração aberta: `demo-modo.modelo.sql` (fonte), `demo-modo.sql` e `instalar-demo.sql` (gerados por `scripts/demo-publica/gerar-demo-sql.mjs`). Nunca entra na instalação do aluno |
| `previa/` | Prévia estática gerada por `scripts/previa/gerar-previa.mjs` (capa, CSS e JS próprios em `scripts/previa/modelo/`). Não é usada pelo app; não edite à mão |
| `.github/` | Modelos de issue (bug, sugestão) e PR, `workflows/ci.yml` (lint, testes, links e build), `CONTRIBUTING.md`, `SECURITY.md` |

## Banco (resumo)

`profiles` (só `admin`), `settings` (linha única `id = 1`; inclui `assistant_name`), `clients`, `client_notes`, `leads`, `sites` (campos `last_*` preenchidos por gatilho), `contracts` (mensalidades), `charges` (cobranças; status `pendente|pago|cancelada`; atrasado é calculado), `site_checks`, `site_incidents`, `site_checks_daily`, `ia_config` (linha única: provedor, modelo, id do segredo no Vault, 4 últimos caracteres), `mcp_tokens` (nome, hash SHA-256, 4 últimos, último uso, revogado em), `contratos_gerados` (cliente, `dados` jsonb no formato `DadosContrato`, status `rascunho|completo`). Para o contrato: `settings.business_*` (o contratado) e `clients.person_type`, `address`, `representative` (o contratante).

Funções: `is_admin()`, `cadastro_aberto()`, `marca_publica()`, `hoje()`, `gerar_cobrancas(mes)`, `receita_mensal(meses)`, `converter_lead(id)`, `sites_uptime()`, `checagens_recentes(limite)`, `fluxo_caixa(antes, depois)`, `mrr_mensal(meses)`, `serie_resposta(site, periodo)`, `disparar_monitoramento()`, `limpar_checagens()`, `monitor_segredo_confere(segredo)`, `ia_salvar(provedor, modelo, chave)`, `ia_remover_chave()`, `ia_ler_chave()`, `ia_ferramenta(nome, args)`, `mcp_criar_token(nome)`, `mcp_revogar_token(id)`, `mcp_ferramenta(codigo, nome, args)`, `versao_painel()` (número da última migration; **atualize ao criar migration nova** e o `VERSAO_ESPERADA` de `scripts/verificar.mjs`).

Cron (`cron.job`): `monitorar-sites` (*/5), `gerar-cobrancas` (diário), `limpar-checagens` (diário). Segredos do monitoramento no Vault: `monitor_url`, `monitor_secret`. Telegram: segredos da função `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.

## Convenções

- Textos de interface em pt-BR, tom direto, **sem emoji** (use `Icone` ou `Icone3D`).
- Tailwind com os tokens do tema: `bg-bg`, `bg-surface`, `bg-surface-2`, `text-ink`, `text-ink-2`, `text-ink-3`, `border-line`, `bg-primary`, `text-on-primary`, `text-primary-text`, `bg-primary-soft`, `text-good|bad|warn` e `bg-good-bg|bad-bg|warn-bg`. Classes próprias em `globals.css` (`@layer components`): `btn btn-primary|secondary|ghost|danger|whatsapp`, `btn-sm`, `btn-icon`, `input`, `label`, `hint`, `card`, `num`, `skeleton`, `aparece`. Siga o visual existente antes de inventar estilo novo.
- Cores sempre por token. Nunca hex solto em componente (exceções: a paleta sugerida em `tema.ts` e as cores do WhatsApp, só como variáveis `--wa-*` em `globals.css`, nos temas claro e escuro). A cor da marca é `--brand`; o resto deriva dela.
- Componentes de servidor por padrão; `"use client"` só com estado ou evento.
- Mobile primeiro: alvos de toque de 44px, nada de rolagem horizontal da página, conteúdo acima da barra inferior (`pb-28` no `main`).
- **Dinheiro sempre em centavos** (inteiro). Ler com `parseCentavos`, mostrar com `brl`/`brlRedondo`. Nunca `float` para dinheiro.
- Datas sem hora são texto `AAAA-MM-DD` (use as funções de `format.ts`, que não sofrem com fuso).
- Estados vazios ensinam o que fazer (componente `Vazio`). Exclusão no topo de uma página com `BotaoConfirmar`; ações de uma linha ("⋮") com `MenuAcoes` (confirmação dentro do menu).
- **Nunca use `<select>` nativo nem menus nativos: use `Selecao` e `MenuAcoes`.** `Selecao` (`src/components/Selecao.tsx`) é o combobox acessível com busca acima de 8 opções, folha no celular e input escondido com `name`/`required` para as server actions. `MenuAcoes` (`src/components/MenuAcoes.tsx`) é o menu "⋮" (popover, folha no celular). Os dois abrem em portal e funcionam dentro de `<dialog>`.
- **Movimento:** entrada = `data-entra` no elemento (nada de animação própria por tela). Transições de 150 a 500 ms, só `transform`/`opacity` (nunca largura, altura, margem). Tudo precisa respeitar `prefers-reduced-motion` (o `<html>` só recebe `data-anima` sem ele). O conteúdo nunca depende de JavaScript para aparecer (a prévia estática não tem JS).
- **Gráficos:** use o `kit.tsx`; páginas do servidor passam dados e nomes de formato (`eixo="brl"`), nunca funções. Agregação pesada vai para função SQL (a API corta em 1000 linhas).
- **Peso:** biblioteca grande só com `next/dynamic` e só na tela que usa (ver `SaudeSites`).

## Cuidados (não quebre isto)

1. **RLS é a segurança real.** Não desative RLS, não crie política `using (true)`, não use a chave secreta no front. Tabela nova = `enable row level security` + política `for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))`. Mudança de banco = **migration nova numerada** (a próxima é `0011_...sql`); nunca edite as que já rodaram em produção.
2. **Um dono só.** O gatilho `handle_new_user` recusa contas depois da primeira. Não remova; não crie tela de cadastro que pule `cadastro_aberto()`.
3. **2FA:** `is_admin()` exige `aal2` quando há fator verificado. Não contorne.
4. **Server actions** começam com `assertAdmin()`, validam tudo no servidor (`lib/actions/util.ts`) e chamam `revalidar()`. Imagens só do bucket `marca` (`imagem()` confere a URL).
5. **Cobranças não duplicam:** a restrição `charges_contrato_mes_unico (contract_id, competencia)` + `on conflict do nothing` em `gerar_cobrancas`. Não troque por "apagar e recriar". Mensalidade do mês é **cancelada**, nunca apagada (senão o gerador cria de novo).
6. **Monitoramento:** o status do site vem do gatilho de `site_checks`. Para registrar uma checagem, insira em `site_checks`; não atualize `sites.last_*` à mão. A Edge Function é publicada com `verify_jwt = false` e confere `x-monitor-secret` contra o Vault; não remova essa conferência.
7. **Funções `security definer`** têm `set search_path = ''` e `revoke` de `anon`/`authenticated` quando não são para o navegador. Mantenha o padrão.
8. **CSP** em `next.config.ts`: domínio novo de script, imagem ou fonte precisa ser liberado lá.
9. **Sem dados reais** no repositório: exemplos usam nomes fictícios, telefones `55119000000xx`, e-mails `.exemplo` e sites `example.com/org/net`, `iana.org` ou `.invalid`.
10. Não comite `.env.local` nem chaves.
11. **IA nunca grava sozinha.** Ferramenta nova do assistente que muda dados = `propor_*` que devolve um rascunho; a gravação acontece no cartão de confirmação, por uma server action com `assertAdmin()`. Pelo MCP, só leitura (`readOnlyHint`).
12. **Uma implementação das consultas:** ferramenta de leitura nova entra em `public.ia_ferramenta` (migration nova) e é registrada nos dois lugares, `src/lib/ia/ferramentas.ts` e `src/lib/mcp/servidor.ts`. `ia_ferramenta` é `security invoker` (RLS vale no chat); o MCP passa por `mcp_ferramenta` (`security definer`, confere o hash do código).
13. **Chave de IA:** nunca devolva a chave ao navegador, nunca faça `console.log` dela nem de cabeçalhos da requisição, nunca a coloque em `NEXT_PUBLIC_*`. Ela só sai do Vault por `ia_ler_chave()` dentro de rota ou action do servidor.
14. **Contrato:** o texto das cláusulas fica só em `src/lib/contrato/modelo.ts`, palavra por palavra (mude ali, nunca na tela ou no PDF). Esse arquivo não importa nada do app. Mudou a lógica? Rode `npm test` e ajuste `modelo.test.mts`. O PDF precisa do CSP com `'wasm-unsafe-eval'` e `connect-src data:` (motor de layout em WebAssembly).

## Pedidos de exemplo (para copiar e adaptar)

- "Adicione o campo **Instagram** no cadastro de clientes: migration nova com a coluna, campo no formulário, validação na action e exibição na ficha."
- "Crie um filtro por **plataforma de hospedagem** na tela Sites, por link (`?plataforma=`), seguindo o componente `Abas`."
- "Mude a **mensagem padrão de cobrança** para um tom mais formal e mostre o nome do site nela (`{site}`), atualizando `CAMPOS_MODELO` e `preencherModelo`."
- "Adicione a etapa **Reunião marcada** no funil entre conversa e proposta: migration alterando o `check` de `leads.stage`, `ETAPAS` em `types.ts` e o quadro."
- "Mostre no topo da Visão geral a **meta de faturamento do mês** configurável em Configurações (coluna nova em `settings`)."
- "Troque o tempo de checagem dos sites de 5 para **10 minutos**" (migration nova com `cron.schedule('monitorar-sites', '*/10 * * * *', ...)`).
- "Crie a ferramenta do assistente **contratos_vencendo** (mensalidades que terminam nos próximos 30 dias): caso novo em `ia_ferramenta` numa migration `0011`, registro em `ferramentas.ts` e em `mcp/servidor.ts`, rótulo do chip em `Assistente.tsx`."
- "Avise no Telegram também quando uma **cobrança atrasar**" (rotina nova no cron chamando uma Edge Function; token só como segredo da função).
