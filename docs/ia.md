# Inteligência artificial

O "Painel inteligente" tem duas partes, as duas opcionais: o **assistente** dentro do painel e o **conector** para o app de IA que você já usa.

![Assistente respondendo quem está devendo, com a mensagem de cobrança pronta](imagens/telas/assistente-claro.webp)

## Assistente no painel

- **Um robô que conversa com você.** O botão flutuante no canto da tela abre o chat (também pelo menu ou `Ctrl/Cmd + J`). Ele acena, pensa enquanto consulta e comemora quando você confirma um pagamento. Dê o nome que quiser em **Configurações > Inteligência artificial** (Bia, Max...).
- **Pergunte em português:** "quem está me devendo?", "algum site caiu?", "me dá um resumo do mês". Ele consulta clientes, cobranças, sites, quedas, funil e a evolução do MRR e responde com os números do seu painel.
- **Não mexe em nada sozinho.** Quando faz sentido agir, ele prepara a mensagem de cobrança com o botão do WhatsApp ou um cartão "Confirmar pagamento" / "Criar cobrança". Só grava quando **você** clica.
- **Usa a sua chave** (Claude, ChatGPT, Gemini, DeepSeek ou OpenRouter). Você paga direto ao provedor, só o que usar. Sugestão para Claude: `claude-sonnet-5-5` (o `claude-haiku-5-5` é mais barato). Dá para digitar qualquer modelo do provedor.
- A conversa fica só na aba aberta (não é salva) e cada pergunta tem até 6 passos.

Como ligar: [Passo 8 da instalação](instalacao/passo-a-passo.md#passo-8-opcional-ligar-a-ia).

## Conector (MCP) para Claude, ChatGPT e Cursor

Em **Configurações > Conectar ao Claude, ChatGPT ou Cursor**, crie uma conexão. O código `pcrm_...` aparece uma vez; a própria tela mostra o passo a passo de cada app com botão de copiar. Pelo conector a IA **só lê**. Código vazado: **Revogar** corta o acesso na hora.

## Como é protegido

- A chave de IA vai cifrada para o **Vault** do Supabase e nunca volta para o navegador (a tela mostra só os 4 últimos caracteres). Quem usa a chave é a rota `/api/ia/chat`, no servidor, depois de conferir que é o dono. A chave não vai para log.
- As consultas do assistente passam pela função `ia_ferramenta`, com a sessão do dono e a RLS valendo. O texto que vem do banco é tratado como dado, não como ordem.
- Cada conexão MCP tem o próprio código; o banco guarda só o hash (SHA-256). Quando o código vai na URL (Claude e ChatGPT), ele aparece nos logs de requisição da sua Vercel, que só você vê. Onde o app aceita cabeçalho (Claude Code, Cursor), prefira `Authorization: Bearer`.

Mais em [Segurança](seguranca.md) e no fluxo da [Arquitetura](arquitetura.md#assistente-de-ia-e-conector-mcp).

## Na demonstração pública

Sem chave, o assistente mostra três conversas de exemplo prontas. Com "Use a sua chave", a chave do visitante fica só no navegador e vai junto de cada pergunta (limite de 20 perguntas a cada 10 minutos por IP). Guardar chave e criar conexões ficam desligados. Veja [Demonstração pública](demo-publica.md).
