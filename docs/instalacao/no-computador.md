# Rodar no seu computador

Precisa de Node.js 20+ e do Docker Desktop aberto (o Supabase local roda nele).

```bash
npm install
npx supabase start          # sobe banco, login e arquivos locais (a primeira vez demora, baixa as imagens)
npx supabase db reset       # aplica as migrations e o seed
cp .env.example .env.local
```

No `.env.local`, use o que o `npx supabase start` mostrou no fim:

| Variável | Valor no `supabase start` |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **API URL** (normalmente `http://127.0.0.1:54321`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Publishable key** (começa com `sb_publishable_`) |

Dados de exemplo (opcional), sem precisar instalar nada além do Docker:

```bash
docker exec -i supabase_db_painel-crm-modelo psql -U postgres < supabase/exemplo/seed-exemplo.sql
```

(O nome do container termina com o `project_id` de `supabase/config.jsonc`. Se você mudou, veja o nome certo com `docker ps`.)

Depois é só:

```bash
npm run dev                 # http://localhost:3000, crie a conta do dono em /criar-conta
```

Para o monitoramento automático no local, deixe a função rodando num segundo terminal:

```bash
npx supabase functions serve
```

e cadastre os dois segredos no banco local (um comando por vez):

```bash
npx supabase db query "select vault.create_secret('http://host.docker.internal:54321/functions/v1/monitorar', 'monitor_url')"
npx supabase db query "select vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'monitor_secret')"
```

Em 5 minutos o `pg_cron` faz a primeira rodada (ou rode `npx supabase db query "select public.disparar_monitoramento()"` para testar na hora).

Comandos do dia a dia: `npm run dev`, `npm run lint`, `npm run build`. Para conferir a instalação (variáveis, conexão, migrations, conta do dono e função de monitoramento) sem usar segredo nenhum: `npm run verificar`.
