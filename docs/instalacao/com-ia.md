# Configuração guiada por IA (runbook)

Este arquivo é um roteiro para uma IA (Claude, ChatGPT, Cursor, Claude Code ou outra) **executar ou guiar uma pessoa iniciante** a colocar no ar o "Painel de gestão para quem vende sites" pela primeira vez. Repositório: https://github.com/d1g4odev/painel-crm-sites

Resultado final: o painel no ar na Vercel, com banco no Supabase, monitoramento de sites a cada 5 minutos, a conta do dono criada e a marca da pessoa aplicada. Tempo: 30 a 45 minutos.

---

## 0. Regras para a IA que está guiando

1. **Fale em português do Brasil, simples, um passo por vez.** Espere a pessoa confirmar ("feito", "deu certo") antes do próximo passo. Depois de cada passo, faça a **checagem** indicada e só avance se o resultado bater.
2. **Passos marcados com [HUMANO]** só a pessoa pode fazer: criar contas, clicar em painéis, pagar, copiar chaves, confirmar e-mail. Diga exatamente onde clicar.
3. **Nunca peça para a pessoa colar segredos no chat.** Isso inclui: senha do banco, chave secreta (`sb_secret_...` ou `service_role`), chave de IA, código do conector (`pcrm_...`), token do Telegram. Oriente a colar direto no lugar certo (painel do Supabase, Vercel, `.env.local`, tela de Configurações). A **URL do projeto** e a **chave publicável** (`sb_publishable_...`) não são segredo e podem aparecer.
4. **O painel nunca usa a chave secreta.** Se a pessoa estiver prestes a colocar uma chave `sb_secret_...` ou `service_role` em variável de ambiente, pare e corrija.
5. **Não edite as migrations.** Rode na ordem. Mudança de banco é sempre migration nova (ver `AGENTS.md`).
6. Se você tem terminal (Claude Code, Cursor, Codex), pode rodar os comandos marcados como **[TERMINAL]**. Se não tem, entregue o comando para a pessoa rodar ou use o caminho pelo site.
7. Em caso de erro, procure na seção **Problemas comuns** no fim deste arquivo antes de improvisar.

Referências: visão geral em `README.md`, regras do código em `AGENTS.md`, demonstração em https://painel-open-source.vercel.app

---

## 1. Pré-requisitos [HUMANO]

Contas gratuitas (a pessoa cria, se ainda não tiver):

- GitHub: https://github.com
- Supabase: https://supabase.com
- Vercel: https://vercel.com (entrar com o GitHub)

Só se for rodar comandos no computador: **Node.js 20 ou mais novo** (https://nodejs.org) e o terminal.

**Checagem:** a pessoa consegue entrar nos três sites. Se tiver Node: `node -v` mostra `v20` ou maior.

## 2. Criar o projeto no Supabase [HUMANO]

1. https://supabase.com/dashboard > **New project**.
2. Nome: `meu-painel` (ou outro). **Database password**: forte; a pessoa guarda num lugar seguro (não no chat).
3. **Region: South America (São Paulo)**.
4. **Create new project** e esperar uns 2 minutos.
5. Anotar o **Project ref**: o código na URL do painel (`https://supabase.com/dashboard/project/<REF>`). Não é segredo.

**Checagem:** o projeto aparece como ativo (sem "Setting up").

## 3. Criar o banco (migrations)

Rodar **todas** as migrations de `supabase/migrations/`, **nesta ordem**, e depois o `supabase/seed.sql`:

```
0001_base.sql
0002_clientes_vendas.sql
0003_sites_financeiro.sql
0004_monitoramento.sql
0005_storage.sql
0006_graficos.sql
0007_sem_anonimos.sql
0008_ia.sql
0009_assistente_nome.sql
0010_contrato.sql
supabase/seed.sql
```

### Caminho A: pelo site (sem terminal) [HUMANO]

1. No Supabase: **SQL Editor** > **New query**.
2. Abrir o arquivo da migration (no GitHub, botão **Raw**, ou no computador), copiar **tudo**, colar e clicar em **Run**. Deve aparecer "Success. No rows returned".
3. Repetir para cada arquivo, na ordem. Por último o `supabase/seed.sql`.

### Caminho B: pelo terminal [TERMINAL]

Na pasta do projeto (clonada do GitHub):

```bash
npm install
npx supabase login                         # abre o navegador [HUMANO]
npx supabase link --project-ref <REF>      # pede a senha do banco: a pessoa digita no terminal, não no chat
npx supabase db push --include-seed        # roda 0001..0010 e o seed.sql
```

**Checagem (SQL Editor):**

```sql
select public.versao_painel();   -- esperado: 10
select count(*) from public.settings;   -- esperado: 1
```

## 4. Conferir pg_cron e pg_net

A migration 0004 liga as duas extensões sozinha. Só confira:

```sql
select extname from pg_extension where extname in ('pg_cron', 'pg_net');   -- esperado: as duas
select jobname, schedule from cron.job;   -- esperado: monitorar-sites, gerar-cobrancas, limpar-checagens
```

Se faltar alguma: **Database > Extensions** [HUMANO], ativar `pg_cron` e `pg_net`, e rodar a `0004_monitoramento.sql` de novo.

## 5. Publicar a função de monitoramento (Edge Function)

A função `monitorar` testa os sites. Ela precisa ser publicada **com Verify JWT desligado** (quem chama é o relógio do banco, sem login; a função confere uma senha própria guardada no cofre).

### Pelo terminal [TERMINAL]

```bash
npx supabase functions deploy monitorar --no-verify-jwt
```

### Pelo site [HUMANO]

1. **Edge Functions > Deploy a new function > Via Editor**, nome `monitorar`.
2. Apagar o exemplo, colar todo o conteúdo de `supabase/functions/monitorar/index.ts`, **Deploy**.
3. **Edge Functions > monitorar > Details**: **desligar Verify JWT** e salvar.

**Checagem:** `curl -X POST https://<REF>.supabase.co/functions/v1/monitorar` responde `401` com o texto `Não autorizado.` (publicada e protegida). `404` = não publicada.

## 6. Guardar endereço e senha do monitoramento no cofre (Vault)

No **SQL Editor** (trocar `<REF>`):

```sql
select vault.create_secret('https://<REF>.supabase.co/functions/v1/monitorar', 'monitor_url');
select vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'monitor_secret');
```

A segunda linha gera uma senha aleatória dentro do banco. Ninguém precisa copiar nem ver.

**Checagem:**

```sql
select name from vault.secrets where name in ('monitor_url', 'monitor_secret');   -- esperado: as duas
select public.disparar_monitoramento();
-- espere uns 20 segundos:
select status_code, content from net._http_response order by id desc limit 1;
-- esperado: 200 e algo como {"checados":0,"no_ar":0,"fora_do_ar":0} (zero sites por enquanto é normal)
```

## 7. Ajustar o login [HUMANO]

1. **Authentication > Sign In / Providers > Email**: deixar ligado. **Confirm email** ligado é o mais seguro (a pessoa confirma o próprio e-mail no primeiro acesso).
2. **Anonymous sign-ins: desligado** (é o padrão; só a demonstração pública usa).
3. A **Site URL** é ajustada no passo 10, depois que o endereço da Vercel existir.

## 8. Colocar no ar na Vercel [HUMANO]

Pegar no Supabase (**Project Settings**):

| Variável | Onde | Segredo? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Data API > Project URL** (ex.: `https://abcd1234.supabase.co`) | não |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **API Keys > Publishable key** (começa com `sb_publishable_`) | não |

Jeito rápido: o botão **Deploy** do README (`https://vercel.com/new/clone?repository-url=https://github.com/d1g4odev/painel-crm-sites&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). A Vercel copia o repositório para o GitHub da pessoa e pede as duas variáveis.

Jeito manual: fork no GitHub > Vercel **Add New > Project** > escolher o repositório > **Environment Variables** com as duas > **Deploy**.

Não adicionar nenhuma outra variável. Em especial, **nenhuma chave secreta**.

**Checagem:** o deploy termina "Ready" e o endereço (`https://<nome>.vercel.app`) abre a tela de login do painel.

## 9. (Opcional) Rodar no computador e conferir tudo [TERMINAL]

```bash
cp .env.example .env.local     # a pessoa cola as duas variáveis do passo 8 no arquivo (não no chat)
npm install
npm run verificar              # confere variáveis, conexão, migrations, conta do dono e a função
npm run dev                    # http://localhost:3000
```

`npm run verificar` não usa segredo nenhum e explica em português o que falta.

## 10. Primeira conta (o dono) [HUMANO]

1. No Supabase, **Authentication > URL Configuration > Site URL** = endereço da Vercel (ex.: `https://meu-painel.vercel.app`). Salvar.
2. Abrir `https://<endereço>/criar-conta`, cadastrar e-mail e senha. Se **Confirm email** estiver ligado, abrir o e-mail e confirmar.
3. **A primeira conta vira a dona e o cadastro fecha na hora** (trava no banco).

**Checagem:** a pessoa entra e cai em **Configurações**. `npm run verificar` mostra "Conta do dono criada (cadastro fechado)". Ou no SQL: `select public.cadastro_aberto();` → `false`.

## 11. Personalizar a marca [HUMANO]

Em **Configurações**: nome do estúdio, seu nome, logo, foto, **cor principal** (o painel inteiro muda na hora), WhatsApp, chave Pix e o texto da mensagem de cobrança (campos `{nome}`, `{descricao}`, `{valor}`, `{vencimento}`, `{competencia}`, `{pix}`, `{empresa}`). Clicar em **Salvar configurações**.

Depois: ativar a **verificação em duas etapas** (Configurações > Verificação em duas etapas, com um app autenticador).

**Checagem:** o nome e a cor aparecem no menu e na tela de login.

## 12. Primeiros dados [HUMANO]

Cadastrar um cliente, um site dele (com monitoramento ligado) e uma mensalidade. Em até 5 minutos o site ganha status.

**Checagem:** tela **Sites** mostra "Monitoramento automático ligado" e o site com "No ar" ou "Fora do ar".

## 13. (Opcional) Ligar o assistente de IA [HUMANO]

1. Criar uma chave de API no provedor escolhido (Claude: https://platform.claude.com/settings/keys; também ChatGPT, Gemini, DeepSeek ou OpenRouter). Recomendar **limite de gasto** na conta do provedor.
2. **Configurações > Inteligência artificial**: escolher provedor e modelo (sugestão para Claude: `claude-sonnet-5-5`; mais barato: `claude-haiku-5-5`), **colar a chave no campo da tela** (nunca no chat), **Salvar**, **Testar conexão**.
3. Opcional: dar um nome ao assistente ("Nome do assistente", ex.: Bia, Max).

**Checagem:** "Testar conexão" mostra "Conexão funcionando". O botão do robô (canto inferior direito) abre o chat e "Quem está me devendo agora?" traz números do painel.

A chave fica cifrada no Vault e nunca volta para a tela (só os 4 últimos caracteres).

## 14. (Opcional) Conectar o painel ao Claude, ChatGPT ou Cursor [HUMANO]

1. **Configurações > Conectar ao Claude, ChatGPT ou Cursor**: nome da conexão > **Criar conexão**. O código `pcrm_...` aparece **uma vez**: copiar direto para o app (não para o chat).
2. Seguir a aba do app na própria tela (tem botão de copiar):
   - Claude: Configurações > Conectores > Adicionar conector personalizado, URL `https://<endereço>/api/mcp/<código>`.
   - Claude Code [TERMINAL]: `claude mcp add --transport http painel https://<endereço>/api/mcp --header "Authorization: Bearer <código>"` (a pessoa troca `<código>` no próprio terminal).
   - ChatGPT: modo desenvolvedor > Conectores > Criar, mesma URL do Claude.
   - Cursor: `.cursor/mcp.json` com a URL `https://<endereço>/api/mcp` e o cabeçalho `Authorization: Bearer <código>`.

Pelo conector a IA só **lê**. Código vazado: **Revogar** na mesma tela.

**Checagem:** no app conectado, "use o painel e me diga o resumo do mês" traz os números.

## 15. (Opcional) Aviso no Telegram quando um site cair [HUMANO]

1. No Telegram, falar com **@BotFather**, `/newbot`, guardar o **token** (segredo).
2. Mandar uma mensagem para o bot novo e abrir `https://api.telegram.org/bot<TOKEN>/getUpdates` no navegador; o número em `"chat":{"id":` é o **chat id**.
3. Guardar como **segredos da função** (nunca no banco, nunca no código): **Edge Functions > Secrets** com `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID`, ou [TERMINAL] `npx supabase secrets set TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=...` digitado pela pessoa.

**Checagem:** cadastrar um site de teste com endereço inexistente (ex.: `https://teste.invalid`); em até 10 minutos chega "Fora do ar: ...".

---

## 16. Checklist final

- [ ] `select public.versao_painel();` = 10
- [ ] `cron.job` tem `monitorar-sites`, `gerar-cobrancas`, `limpar-checagens`
- [ ] `vault.secrets` tem `monitor_url` e `monitor_secret`
- [ ] Função `monitorar` responde 401 sem senha e 200 pelo `disparar_monitoramento()`
- [ ] Vercel com **só** as duas variáveis `NEXT_PUBLIC_*`
- [ ] Site URL do Supabase = endereço da Vercel
- [ ] Conta do dono criada, cadastro fechado, 2FA ativa
- [ ] Marca e cor aplicadas
- [ ] (Opcional) IA testada, conector funcionando, Telegram avisando

---

## Problemas comuns

| Sintoma | Causa provável | Como resolver |
|---|---|---|
| `extension "pg_cron" is not available` ou erro na 0004 | Extensão desligada | **Database > Extensions**: ligar `pg_cron` e `pg_net`; rodar a 0004 de novo |
| `relation "public.xxx" does not exist` | Migration fora de ordem ou pulada | Rodar as que faltam na ordem do passo 3 |
| `already exists` ao rodar migration | Ela já tinha rodado | Seguir para a próxima; `select public.versao_painel()` mostra até onde foi (se a função não existir, ainda falta a 0009; se mostrar 9, falta a 0010) |
| Tela de login em loop ou "Invalid API key" | Variável errada na Vercel | Conferir as duas do passo 8 (sem espaço, sem aspas) e fazer **Redeploy** |
| "Cadastro fechado" ao criar a conta | Já existe um dono | Entrar com a conta existente. Para recomeçar: **Authentication > Users**, apagar o usuário |
| E-mail de confirmação leva para `localhost` | Site URL não ajustada | Passo 10, item 1 |
| Sites sem status depois de 10 minutos | Função não publicada, Verify JWT ligado ou cofre vazio | Passos 5 e 6; ver `select status_code, content from net._http_response order by id desc limit 5;` (401 = senha do cofre diferente ou JWT ligado; 404 = função não publicada) |
| "Testar conexão" diz chave recusada | Chave errada ou sem saldo | Gerar outra chave no provedor, conferir créditos, colar de novo na tela |
| "O provedor não reconheceu o modelo" | Nome do modelo errado | Usar um nome da lista sugerida |
| Conector responde 401 | Código errado ou revogado | Criar conexão nova e trocar no app |
| Tudo parou de funcionar depois de dias parado | Plano grátis do Supabase pausa projetos inativos | No Supabase, **Restore project** |
| Perdeu o celular da 2FA | | **Authentication > Users** > usuário > remover o fator MFA; entrar e ativar de novo |
