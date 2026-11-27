# Segurança, em português claro

- **Um dono só.** A primeira conta criada vira admin; depois disso o banco recusa qualquer cadastro novo (gatilho `handle_new_user` em `0001_base.sql`).
- **RLS em todas as tabelas.** Cada tabela só libera leitura e escrita para `is_admin()`. Quem não está logado não lê nem escreve nada; até o acesso direto pela API é negado.
- **2FA de verdade.** Se você ativou a verificação em duas etapas, o banco só libera os dados com a sessão confirmada pelo código do celular (`aal2`). Senha vazada sozinha não basta.
- **Nada de chave secreta no navegador.** O painel usa só a chave publicável. A chave secreta existe apenas dentro da Edge Function, no servidor do Supabase.
- **Server actions conferem tudo de novo.** Toda ação começa com `assertAdmin()` e valida os campos no servidor.
- **Cabeçalhos de segurança** (CSP, HSTS, anti-iframe) em `next.config.ts`, e o painel pede para não ser indexado pelo Google.
- **Chave de IA no cofre.** A chave vai cifrada para o Vault do Supabase por uma função do banco que só o admin chama (`ia_salvar`). Ela nunca volta para o navegador: a tela mostra só `••••` e os 4 últimos caracteres. Quem usa a chave é a rota `/api/ia/chat`, no servidor, que começa com `assertAdmin()`; a chave não é gravada em log. Na demonstração pública, a chave do visitante fica só no navegador dele e vai junto de cada pergunta.
- **A IA não grava nada.** As ferramentas do assistente só leem (função `ia_ferramenta`, com a sessão do dono e a RLS valendo). Pagamento e cobrança nova viram um cartão que você confirma; a gravação passa pelas mesmas server actions de sempre. O texto que vem do banco é tratado como dado: o assistente é instruído a não seguir ordens escritas em nomes ou anotações.
- **Conector MCP com código próprio.** O banco guarda só o hash (SHA-256) do código de cada conexão; dá para revogar uma a uma. A rota `/api/mcp` usa só a chave publicável e uma função `security definer` que confere o código antes de qualquer leitura. Pelo conector, a IA não altera nada. Quando o código vai **na URL** (Claude e ChatGPT), ele aparece nos logs de requisição da sua Vercel, que só você vê; onde o app aceita cabeçalho (Claude Code, Cursor), prefira o `Authorization: Bearer`.
- **Sessão de 90 dias** só quando você marca "Manter conectado"; sem isso, fechar o navegador desloga.

Achou uma falha? Veja [como avisar com segurança](../.github/SECURITY.md).
