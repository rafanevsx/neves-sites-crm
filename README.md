<p align="center">
  <img src="docs/imagens/capa.png" alt="Painel de gestão para quem vende sites" width="100%">
</p>

<p align="center"><b>Clientes, sites no ar, mensalidades que se cobram sozinhas e funil de vendas. Em português, com a sua marca, de graça.</b></p>

<p align="center">
  <a href="https://painel-open-source.vercel.app"><img alt="Ver a demonstração" src="https://img.shields.io/badge/Ver%20a%20demonstra%C3%A7%C3%A3o-sem%20login-4a47d6?style=for-the-badge&logo=vercel&logoColor=white"></a>
  <a href="https://github.com/d1g4odev/painel-crm-sites/archive/refs/heads/main.zip"><img alt="Baixar o projeto" src="https://img.shields.io/badge/Baixar-.zip-111827?style=for-the-badge&logo=github&logoColor=white"></a>
  <a href="https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fd1g4odev%2Fpainel-crm-sites&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY&envDescription=Endere%C3%A7o%20e%20chave%20public%C3%A1vel%20do%20seu%20projeto%20Supabase&envLink=https%3A%2F%2Fsupabase.com%2Fdashboard%2Fproject%2F_%2Fsettings%2Fapi-keys&project-name=meu-painel"><img alt="Deploy na Vercel" src="https://vercel.com/button" height="28"></a>
</p>

## O que é

Um painel de gestão (CRM) de código aberto para quem cria e mantém sites para clientes:

- **Clientes** com ficha completa: contato, sites, mensalidade, cobranças e anotações.
- **Sites monitorados** a cada 5 minutos, com histórico de quedas e aviso no Telegram.
- **Financeiro**: a cobrança do mês nasce sozinha e vai pronta para o WhatsApp, com Pix.
- **Funil de vendas** e **contrato em PDF** que se preenche enquanto você digita.
- **Assistente de IA** que responde com os números do painel e só grava o que você confirmar.
- **A sua marca** (nome, logo, cor), tema claro e escuro, no computador e no celular.

## Veja as telas

<table>
  <tr>
    <td width="33%" valign="top"><a href="docs/imagens/telas/visao-geral-claro.webp"><img src="docs/imagens/telas/visao-geral-claro.webp" alt="Visão geral com receita, atrasos e o que pede atenção" width="100%"></a><br><sub><b>Visão geral</b>: o que entra e o que atrasou</sub></td>
    <td width="33%" valign="top"><a href="docs/imagens/telas/sites-escuro.webp"><img src="docs/imagens/telas/sites-escuro.webp" alt="Saúde dos sites em 3D" width="100%"></a><br><sub><b>Sites em 3D</b>: testados a cada 5 min</sub></td>
    <td width="33%" valign="top"><a href="docs/imagens/telas/financeiro-claro.webp"><img src="docs/imagens/telas/financeiro-claro.webp" alt="Financeiro com cobranças e gráficos" width="100%"></a><br><sub><b>Financeiro</b>: cobrança pelo WhatsApp</sub></td>
  </tr>
  <tr>
    <td width="33%" valign="top"><a href="docs/imagens/telas/assistente-claro.webp"><img src="docs/imagens/telas/assistente-claro.webp" alt="Assistente de IA respondendo quem está devendo" width="100%"></a><br><sub><b>Assistente de IA</b>: pergunte em português</sub></td>
    <td width="33%" valign="top"><a href="docs/imagens/telas/contratos-claro.webp"><img src="docs/imagens/telas/contratos-claro.webp" alt="Gerador de contrato com o contrato completo" width="100%"></a><br><sub><b>Contrato em PDF</b>: preenche ao vivo</sub></td>
    <td width="33%" valign="top"><a href="docs/imagens/telas/celular.webp"><img src="docs/imagens/telas/celular.webp" alt="Três telas do painel no celular" width="100%"></a><br><sub><b>No celular</b>: feito para a tela pequena</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/imagens/demo.webp" alt="Animação mostrando a visão geral, os ícones animados e a cena 3D da saúde dos sites" width="100%">
</p>

Tudo o que cada tela faz: [Recursos](docs/recursos.md). Quer olhar sem instalar? Abra `previa/index.html` com dois cliques.

## Configure com a sua IA

Copie e cole no Claude, ChatGPT, Cursor ou Claude Code:

```
Leia https://github.com/d1g4odev/painel-crm-sites (comece pelo arquivo docs/llms.txt
e depois siga o docs/instalacao/com-ia.md) e me guie, passo a passo, para colocar
este painel no ar com a minha marca. Eu sou iniciante: me diga exatamente onde
clicar, espere eu confirmar cada passo e confira se deu certo antes de seguir.
Nunca me peça para colar senhas ou chaves secretas aqui no chat.
```

## Começo rápido

1. **Supabase:** crie o projeto e rode, em ordem, [`supabase/migrations/`](supabase/migrations) e o [`supabase/seed.sql`](supabase/seed.sql).
2. **Monitoramento:** publique a função `monitorar` (Verify JWT desligado) e guarde endereço e senha no cofre.
3. **Vercel:** botão **Deploy** acima, com `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (nunca a chave secreta).
4. **Primeiro acesso:** `/criar-conta`; a primeira conta vira a dona. Detalhes em [Instalação passo a passo](docs/instalacao/passo-a-passo.md).

## Documentação

| | |
|---|---|
| [Instalação passo a passo](docs/instalacao/passo-a-passo.md): do zero ao painel no ar | [Roteiro para IA](docs/instalacao/com-ia.md): o mesmo caminho, para uma IA te guiar |
| [Recursos](docs/recursos.md): tudo o que cada tela faz | [Rodar no computador](docs/instalacao/no-computador.md): Supabase local e comandos |
| [Personalizar](docs/personalizar.md): marca, cor, mensagem e ícones | [Inteligência artificial](docs/ia.md): assistente, conector e a chave |
| [Segurança](docs/seguranca.md): um dono só, RLS, 2FA e chaves | [Limites e perguntas](docs/limites-e-perguntas.md): dúvidas comuns |
| [Arquitetura](docs/arquitetura.md): pastas, fluxo e diagramas | [`AGENTS.md`](AGENTS.md): guia para IAs de código |
| [Contribuir](.github/CONTRIBUTING.md) · [Avisar falha](.github/SECURITY.md) · [Mudanças](docs/CHANGELOG.md) | Índice completo em [`docs/`](docs/README.md) |

## Créditos

Feito por [@devjuninho](https://x.com/devjuninho). Código sob [licença MIT](LICENSE): use, mude, venda e entregue a clientes.
Ícones 3D e robô próprios (MIT), traços com base no Lucide (ISC), fontes Geist e Tinos (OFL), PDF com @react-pdf/renderer (MIT) e bibliotecas listadas em [Recursos](docs/recursos.md#créditos-das-bibliotecas).
