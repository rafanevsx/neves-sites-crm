# Demonstração pública (só para quem mantém o projeto)

Isto **não** é para a instalação do aluno. É o painel aberto em que qualquer pessoa entra sem login, testa tudo no celular e, a cada hora, os dados voltam ao exemplo.

Endereço público: https://painel-open-source.vercel.app

Projeto Supabase da demonstração: `ubjhrrctnnvffyvfibak` (URL `https://ubjhrrctnnvffyvfibak.supabase.co`).

## 1. Banco (SQL Editor do projeto da demonstração)

Cole **o arquivo inteiro** `supabase/demo-publica/instalar-demo.sql` e clique em **Run**. Ele contém, nesta ordem:

1. todas as migrations (`supabase/migrations/0001` a `0010`);
2. `supabase/seed.sql`;
3. `supabase/demo-publica/demo-modo.sql` (acesso para visitantes, limites, bloqueio de envio de imagens, `demo_resetar()` a cada hora, segredos do monitoramento gerados no próprio SQL e a primeira carga dos dados de exemplo).

O `ref` do projeto já está no topo do arquivo. Para usar em outro projeto, troque só essa linha.

Para conferir: `select jobname, schedule from cron.job;` deve listar `monitorar-sites`, `gerar-cobrancas`, `limpar-checagens` e `demo-resetar`.

> Mudou migration ou dado de exemplo? Rode `node scripts/demo-publica/gerar-demo-sql.mjs` para refazer `supabase/demo-publica/demo-modo.sql` e `supabase/demo-publica/instalar-demo.sql`.

## 2. Interruptores no painel do Supabase

- **Authentication > Sign In / Providers > Allow anonymous sign-ins**: ligado.
- **Authentication > Rate Limits**: aumente "Anonymous sign-ins" (o padrão é baixo; numa aula com muita gente ao mesmo tempo, use algo como 300 por hora).
- **Authentication > Multi-Factor**: TOTP **desligado** (a conta é de visitante; o app também esconde a 2FA).
- **Edge Functions > Deploy a new function > Via Editor**: nome `monitorar`, cole o conteúdo de `supabase/functions/monitorar/index.ts` (arquivo único, sem imports) e publique. Depois, em **Details**, desligue **Verify JWT**.
- Não cadastre `TELEGRAM_BOT_TOKEN` nem `TELEGRAM_CHAT_ID` neste projeto (sem avisos de queda na demonstração).

## 3. Vercel (variáveis do projeto da demonstração)

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://ubjhrrctnnvffyvfibak.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key do projeto da demonstração (`sb_publishable_...`) |
| `NEXT_PUBLIC_MODO_DEMO` | `1` |

Nenhuma chave secreta, e-mail ou senha. Cada visitante entra com uma sessão anônima criada no próprio navegador.

## Como fica

- `/` sem sessão mostra a capa (`/demo`). "Abrir o painel" e as fichas de tela entram direto (login anônimo).
- Funciona de verdade: cadastrar e editar, marcar como pago, link de cobrança no WhatsApp, funil, converter lead, mudar nome e cor da marca (vale para todos até o próximo reset), "Testar agora" e o monitoramento a cada 5 minutos.
- Bloqueado com aviso (na tela e no servidor): envio de logo e fotos, verificação em duas etapas, exportação e mudanças de conta.
- **Assistente de IA:** sem chave, mostra três conversas de exemplo prontas (nenhuma IA é chamada). Com "Use a sua chave", a chave do visitante fica só no `sessionStorage` do navegador e vai no cabeçalho de cada pergunta; o servidor não guarda nem registra, e limita 20 perguntas a cada 10 minutos por IP. Guardar chave no banco (`ia_salvar`) e criar conexões MCP (`mcp_criar_token`) ficam desligados pelo `demo-modo.sql`.
- Limites: 60 clientes, 60 sites, 60 contatos no funil, 60 mensalidades, 600 cobranças e 200 anotações. Ao passar, aparece uma mensagem explicando.
- A cada hora (`demo-resetar`): tudo volta ao exemplo, as configurações voltam ao padrão e visitantes anônimos com mais de 2 horas são apagados.

## Testar no computador

```bash
# supabase/config.jsonc: em "auth", deixe "enable_anonymous_sign_ins": true (só para o teste; não comite)
npx supabase start && npx supabase db reset
sed "s#'ubjhrrctnnvffyvfibak'#'http://host.docker.internal:54321/functions/v1/monitorar'#" supabase/demo-publica/demo-modo.sql \
  | docker exec -i supabase_db_painel-crm-modelo psql -U postgres
npx supabase functions serve        # num segundo terminal
NEXT_PUBLIC_MODO_DEMO=1 npm run dev
```
