# Segurança

## Como avisar uma falha

**Não abra issue pública.** Use o aviso privado do GitHub: aba **Security** do repositório > **Report a vulnerability**. Só quem mantém o projeto vê.

Conte o que encontrou, como repetir e o impacto que imagina. Não inclua dados reais de clientes nem chaves de ninguém. A gente responde assim que possível e combina com você quando publicar a correção.

## O que conta como falha

- Ler ou alterar dados sem ser o dono do painel (furo na RLS, em `is_admin()` ou nas server actions).
- Criar uma segunda conta depois do dono.
- Chave de IA ou segredo do Vault chegando ao navegador ou a um log.
- Conector MCP aceitando código revogado ou falso, ou alterando dados.
- Contornar a verificação em duas etapas.

## Fora do escopo

- A demonstração pública aberta (os dados são de todos e voltam ao exemplo a cada hora), exceto se der para atingir outra instalação.
- Problemas que exigem acesso à conta da Vercel ou do Supabase do próprio dono.

## Para quem instala

Siga [Segurança, em português claro](../docs/seguranca.md): use só a chave publicável no app, ative a 2FA e coloque limite de gasto na conta do provedor de IA.
