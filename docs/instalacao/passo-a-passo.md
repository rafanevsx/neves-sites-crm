# Instalação passo a passo

Do zero ao painel no ar, sem precisar programar. Tempo: uns 30 minutos na primeira vez.

> Prefere que uma IA te guie? Cole o prompt da seção [Configure com a sua IA](../../README.md#configure-com-a-sua-ia) no Claude, ChatGPT ou Cursor. Ela segue o roteiro [com-ia.md](com-ia.md).

## Antes de começar

Você vai precisar de três contas gratuitas:

1. **GitHub** (guarda o código): https://github.com
2. **Supabase** (banco de dados e login): https://supabase.com
3. **Vercel** (coloca o painel no ar): https://vercel.com (entre com o GitHub)

E, se for rodar no seu computador, do **Node.js 20 ou mais novo**: https://nodejs.org

Tempo total: uns 30 minutos na primeira vez.

---

## Passo 1. Criar o projeto no Supabase

1. Em https://supabase.com/dashboard clique em **New project**.
2. Dê um nome (ex.: `meu-painel`), crie uma **senha do banco** forte e guarde.
3. Em **Region**, escolha **South America (São Paulo)**.
4. Clique em **Create new project** e espere uns 2 minutos.

## Passo 2. Criar as tabelas (migrations)

As migrations são arquivos SQL que criam tudo: tabelas, regras de segurança, rotinas automáticas e a pasta de imagens.

1. No Supabase, abra **SQL Editor** (menu da esquerda) e clique em **New query**.
2. Abra no seu computador o arquivo `supabase/migrations/0001_base.sql`, copie **tudo**, cole no editor e clique em **Run**. Deve aparecer "Success".
3. Repita, **nesta ordem**, com:
   - `0002_clientes_vendas.sql`
   - `0003_sites_financeiro.sql`
   - `0004_monitoramento.sql`
   - `0005_storage.sql`
   - `0006_graficos.sql`
   - `0007_sem_anonimos.sql`
   - `0008_ia.sql`
   - `0009_assistente_nome.sql`
   - `0010_contrato.sql`
4. Por fim rode `supabase/seed.sql`.

> **Deu erro na 0004 falando de `pg_cron` ou `pg_net`?** Vá em **Database > Extensions**, procure `pg_cron` e ative. Faça o mesmo com `pg_net`. Depois rode a 0004 de novo. (Normalmente a própria migration já ativa as duas.)

**Quer estudar com dados de exemplo?** Rode também `supabase/exemplo/seed-exemplo.sql`. Ele cria 12 clientes, 14 sites, um ano de cobranças e um funil de vendas, tudo fictício. Só faça isso num projeto de teste. No fim do arquivo há o bloco para apagar.

## Passo 3. Ajustar o login

1. Em **Authentication > URL Configuration**, coloque em **Site URL** o endereço do painel (você só vai saber depois do Passo 4; volte aqui e ajuste). Ex.: `https://meu-painel.vercel.app`.
2. Em **Authentication > Sign In / Providers > Email**:
   - **Confirm email** ligado é o mais seguro (você confirma o seu e-mail no primeiro acesso). Se preferir entrar direto, pode desligar: o cadastro fecha sozinho depois da primeira conta, então ninguém mais consegue criar conta.
3. A verificação em duas etapas (app autenticador) já vem liberada no Supabase. Você ativa dentro do painel, em Configurações.

## Passo 4. Colocar no ar na Vercel

### Jeito rápido (botão)

Clique no botão abaixo. A Vercel copia o projeto para o seu GitHub e já pede as variáveis:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fd1g4odev%2Fpainel-crm-sites&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY&envDescription=Endere%C3%A7o%20e%20chave%20public%C3%A1vel%20do%20seu%20projeto%20Supabase&envLink=https%3A%2F%2Fsupabase.com%2Fdashboard%2Fproject%2F_%2Fsettings%2Fapi-keys&project-name=meu-painel)

A Vercel vai pedir duas variáveis:

| Variável | Onde achar no Supabase |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Project Settings > Data API > Project URL** (ex.: `https://abcd1234.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Project Settings > API Keys > Publishable key** (começa com `sb_publishable_`) |

> **Nunca** use a chave secreta (`secret` / `service_role`) no painel. Ela dá acesso total ao banco. As duas variáveis acima são públicas por natureza: quem protege os dados é a segurança do banco (RLS), explicada mais abaixo.

### Jeito manual

1. Faça um fork de https://github.com/d1g4odev/painel-crm-sites (ou baixe o código e suba num repositório seu).
2. Na Vercel, **Add New > Project**, escolha o repositório.
3. Em **Environment Variables**, cadastre as duas variáveis da tabela acima.
4. Clique em **Deploy**. Em 1 ou 2 minutos o painel está no ar.

O arquivo `vercel.json` já coloca o servidor em São Paulo (`gru1`), perto do Supabase.

## Passo 5. Primeiro acesso

1. Abra o endereço do painel e clique em **Crie a conta do dono** (ou acesse `/criar-conta`).
2. Cadastre o seu e-mail e uma senha.
3. Pronto: **a primeira conta vira a dona do painel e o cadastro fecha na hora**. Essa trava fica dentro do banco de dados, então não adianta tentar pela API.
4. Você cai em **Configurações**. Coloque o nome do estúdio, o logo, a sua foto e escolha a cor. O painel inteiro muda de cor na hora.
5. Ative a **verificação em duas etapas**. É o que protege o painel se alguém descobrir a sua senha.

## Passo 6. Ligar o monitoramento dos sites

O painel testa todos os sites a cada 5 minutos **sem você ter servidor**. Quem faz isso é o próprio Supabase:

```
pg_cron (relógio dentro do banco)
   a cada 5 min -> disparar_monitoramento()
                     -> pg_net faz um POST na Edge Function "monitorar"
                          -> a função abre cada site, mede o tempo, tenta de novo se falhar
                          -> grava o resultado em site_checks
                               -> um gatilho atualiza o status do site e abre/fecha o incidente
```

**Por que uma Edge Function e não só o pg_net?** O pg_net sozinho faz a requisição, mas não mede o tempo de resposta direito, não tenta de novo antes de dizer que o site caiu (evita alarme falso) e não consegue mandar o aviso do Telegram com o token guardado fora do banco. A função faz as três coisas; o pg_net só dá o "toque" a cada 5 minutos.

### 6.1 Publicar a função

**Pelo terminal (recomendado):**

```bash
npx supabase login
npx supabase link --project-ref SEU-PROJECT-REF      # o código que aparece na URL do projeto
npx supabase functions deploy monitorar --no-verify-jwt
```

**Ou pelo site:** em **Edge Functions > Deploy a new function > Via Editor**, dê o nome `monitorar`, apague o código de exemplo, cole o conteúdo de `supabase/functions/monitorar/index.ts` e publique. Depois, em **Edge Functions > monitorar > Details**, **desligue** a opção **Verify JWT** (o cron não tem login; a função confere uma senha própria, explicada abaixo).

### 6.2 Guardar o endereço e a senha no cofre (Vault)

No **SQL Editor**, rode (troque `SEU-PROJETO` pelo código do seu projeto):

```sql
select vault.create_secret('https://SEU-PROJETO.supabase.co/functions/v1/monitorar', 'monitor_url');
select vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'monitor_secret');
```

A segunda linha cria uma senha aleatória e já guarda. Você não precisa copiar: o banco envia e a função confere direto no cofre.

### 6.3 Testar

```sql
select public.disparar_monitoramento();
```

Espere uns 20 segundos e abra a tela **Sites**. No topo deve aparecer "Monitoramento automático ligado". Para ver a resposta da função:

```sql
select status_code, content from net._http_response order by id desc limit 1;
-- esperado: 200 e algo como {"checados":3,"no_ar":3,"fora_do_ar":0}
```

Daí em diante o `pg_cron` chama sozinho a cada 5 minutos. Para conferir as rotinas: `select * from cron.job;`

### Rotinas automáticas que já vêm configuradas

| Nome | Quando | O que faz |
|---|---|---|
| `monitorar-sites` | a cada 5 min | Testa os sites com monitoramento ligado |
| `gerar-cobrancas` | todo dia 00h15 (Brasília) | Cria a cobrança do mês de cada mensalidade ativa, sem repetir |
| `limpar-checagens` | todo dia 00h30 | Resume as checagens por dia, apaga as brutas com mais de 31 dias e limpa o histórico do próprio cron |

## Passo 7 (opcional). Aviso no Telegram quando um site cair

1. No Telegram, fale com **@BotFather**, mande `/newbot` e siga os passos. Ele devolve um **token** (algo como `123456:ABC...`).
2. Mande qualquer mensagem para o seu bot novo. Depois abra no navegador `https://api.telegram.org/botSEU_TOKEN/getUpdates` e procure `"chat":{"id":` . Esse número é o **chat id**.
3. Guarde os dois como **segredos da função** (nunca no banco, nunca no código):

```bash
npx supabase secrets set TELEGRAM_BOT_TOKEN=123456:ABC... TELEGRAM_CHAT_ID=987654321
```

(ou em **Edge Functions > Secrets** no site do Supabase).

Pronto. Você recebe "Fora do ar: ..." quando um site cai e "Voltou ao ar: ..., ficou fora por X min" quando ele volta. Só na mudança, nunca de 5 em 5 minutos.

---

## Passo 8 (opcional). Ligar a IA

**Assistente dentro do painel**

1. Crie uma chave de API no provedor que preferir. Para Claude: [platform.claude.com](https://platform.claude.com/settings/keys) > **API keys** > **Create key**. (ChatGPT: platform.openai.com; Gemini: aistudio.google.com; DeepSeek: platform.deepseek.com; OpenRouter: openrouter.ai.) Coloque um limite de gasto na conta do provedor, por segurança.
2. No painel, **Configurações > Inteligência artificial**: escolha o provedor, confira o modelo, cole a chave e clique em **Salvar**.
3. Clique em **Testar conexão**. Deu certo? Abra o **Assistente** no menu e pergunte "quem está me devendo?".

![Configurações: Inteligência artificial e Conectar ao Claude, ChatGPT ou Cursor](../imagens/telas/inteligencia-config.webp)

O modelo vem preenchido com uma sugestão (para Claude, `claude-sonnet-5-5`; o `claude-haiku-5-5` é mais barato). Dá para digitar qualquer outro nome de modelo do provedor.

**Conectar ao Claude, ChatGPT ou Cursor**

1. **Configurações > Conectar ao Claude, ChatGPT ou Cursor**: dê um nome e clique em **Criar conexão**. Copie o código na hora; ele não aparece de novo.
2. Escolha o app na mesma tela e siga o passo a passo, com botão de copiar:
   - **Claude** (site ou app): Configurações > Conectores > Adicionar conector personalizado, com a URL `https://SEU-PAINEL/api/mcp/SEU_CODIGO`.
   - **Claude Code:** `claude mcp add --transport http painel https://SEU-PAINEL/api/mcp --header "Authorization: Bearer SEU_CODIGO"`.
   - **ChatGPT:** modo desenvolvedor ligado, depois Conectores > Criar, com a mesma URL do Claude.
   - **Cursor:** `.cursor/mcp.json` com a URL `https://SEU-PAINEL/api/mcp` e o cabeçalho `Authorization: Bearer SEU_CODIGO`.
3. Perdeu o código ou trocou de computador? **Revogar** corta o acesso na hora; crie outro.

---

Pronto. Para trocar cores, ícones e textos, veja [Personalizar](../personalizar.md). Para rodar no seu computador, veja [No computador](no-computador.md).
