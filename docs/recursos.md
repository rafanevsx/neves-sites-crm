# Recursos do painel

Tudo o que o painel faz, tela por tela. Para colocar no ar, veja a [Instalação passo a passo](instalacao/passo-a-passo.md).

<p align="center">
  <img src="imagens/demo.webp" alt="Animação mostrando a visão geral, os ícones animados e a cena 3D da saúde dos sites" width="100%">
</p>

## Visão geral
Receita recorrente (MRR), quanto falta receber no mês, o que já entrou, o que está atrasado, receita dos últimos 12 meses, a rosca do mês (pago, a vencer e atrasado), a lista do que **pede atenção** (site caiu, cobrança atrasada, domínio vencendo, cliente para retornar) e os próximos vencimentos dia a dia, com o botão de cobrar no WhatsApp ao lado.

| Claro | Escuro |
|---|---|
| ![Visão geral no tema claro](imagens/telas/visao-geral-claro.webp) | ![Visão geral no tema escuro](imagens/telas/visao-geral-escuro.webp) |

## Saúde dos sites, em 3D
Cada site vira uma coluna numa cena 3D (Three.js): a altura é o tempo de resposta e a cor é o status. Ela gira devagar; ao passar o mouse você vê o site e, clicando, abre o detalhe. Embaixo, a lista com disponibilidade em 24 h, 7 e 30 dias e as últimas checagens. **O painel testa todos os sites a cada 5 minutos sozinho**, sem você ter servidor, e pode avisar no Telegram quando um cai.

| Sites | Detalhe de um site |
|---|---|
| ![Saúde dos sites em 3D](imagens/telas/sites-escuro.webp) | ![Detalhe com tempo de resposta e incidentes](imagens/telas/site-detalhe-escuro.webp) |

Sem placa de vídeo compatível, com "reduzir movimento" ligado ou na prévia estática, aparece uma versão desenhada (isométrica), sem perder nada.

## Financeiro
A mensalidade de cada cliente vira cobrança **todo mês, sozinha e nunca em dobro**. Marque como pago com data e forma (Pix, cartão, boleto, dinheiro, transferência), crie cobranças avulsas (implantação, extras) e use o **Cobrar**, que abre o WhatsApp do cliente com a mensagem pronta. Gráficos de fluxo de caixa (previsto x recebido) e da evolução do MRR, e uma agenda em calendário.

| Cobranças e gráficos | Agenda do mês |
|---|---|
| ![Financeiro](imagens/telas/financeiro-claro.webp) | ![Agenda de recebimentos](imagens/telas/agenda-claro.webp) |

## Clientes e vendas
Ficha do cliente com sites, mensalidade, histórico de cobranças e linha do tempo de anotações. Distribuição de quanto cada cliente paga. Funil de vendas em quadro (arrasta no computador, troca por menu no celular), com conversão por etapa, valor das propostas, data para retornar e **converter em cliente** com um clique.

| Clientes | Funil de vendas |
|---|---|
| ![Lista de clientes](imagens/telas/clientes-claro.webp) | ![Quadro do funil](imagens/telas/vendas-claro.webp) |

## Contrato em PDF

Gerador de contrato de prestação de serviços de criação de sites: você preenche em 5 etapas curtas (contratante, contratado, projeto, prazo e pagamento, foro e data) e o contrato vai se completando ao lado, como numa folha de papel. Campo vazio aparece destacado no texto; um clique nele leva ao campo. Quando tudo está certo (CPF e CNPJ conferidos pelo dígito, e-mail, valores), o painel avisa que o contrato está completo e libera o **PDF de verdade** (A4, numerado, assinaturas na mesma página). Os dados do cliente e os seus (Configurações > Dados para contratos) já entram sozinhos, e na ficha do cliente tem o botão **Gerar contrato**. Os contratos ficam salvos para abrir, duplicar ou excluir.

| Na tela | O PDF |
|---|---|
| ![Gerador de contrato com o contrato completo](imagens/telas/contratos-claro.webp) | ![Primeira página do PDF do contrato](imagens/telas/contrato-pdf.webp) |

Modelo de referência. Para casos específicos, consulte um advogado.

## No celular
Feito primeiro para o celular: barra de navegação embaixo, botões de 44 px e nada de rolar para o lado.

![Três telas no celular](imagens/telas/celular.webp)

## Sua marca, em um minuto
Em **Configurações**: nome, logo, sua foto, cor principal (o painel muda enquanto você escolhe), WhatsApp, chave Pix e o texto da mensagem de cobrança com prévia de como o cliente recebe. Ali também ficam a verificação em duas etapas e a exportação dos dados (JSON e planilhas).

![Configurações](imagens/telas/configuracoes-claro.webp)

## Painel inteligente (IA)

![Assistente respondendo quem está devendo, com a mensagem de cobrança pronta](imagens/telas/assistente-claro.webp)

- **Um robô que conversa com você:** o botão flutuante no canto da tela abre o chat. Ele acena, pensa enquanto consulta e comemora quando você confirma um pagamento. Dê o nome que quiser em Configurações (Bia, Max...).
- **Pergunte em português:** "quem está me devendo?", "algum site caiu?", "me dá um resumo do mês". O assistente consulta clientes, cobranças, sites, quedas, funil e a evolução do MRR e responde com os números do seu painel. Abre pelo robô no canto da tela, pelo menu (ou `Ctrl/Cmd + J`): gaveta lateral no computador, tela cheia no celular.
- **Ele não mexe em nada sozinho.** Quando faz sentido agir, ele prepara: a mensagem de cobrança com o botão do WhatsApp, ou um cartão "Confirmar pagamento" / "Criar cobrança". Só grava quando **você** clica.
- **Use a sua própria chave** (Claude, ChatGPT, Gemini, DeepSeek ou OpenRouter). Você paga direto ao provedor, só o que usar. A chave fica cifrada no banco e não volta para a tela.
- **Conecte no app de IA que você já usa.** Em Configurações, gere um código e ligue o painel ao Claude, ao Claude Code, ao ChatGPT ou ao Cursor (protocolo MCP). Por lá, a IA só **lê**.

Como ligar e como a chave é protegida: [Inteligência artificial](ia.md).

## Detalhes que fazem diferença
- **Ícones 3D vivos:** flutuam devagar, um brilho passa por eles e, com o mouse em cima do cartão, inclinam na direção do cursor e fazem um movimento próprio (as moedas balançam, o sino badala, a ampulheta inclina, o foguete sobe, a engrenagem dá um quarto de volta).
- **Ícones de traço animados** no menu e nos botões: a casa pula o telhado, o globo gira, o cartão escorrega da carteira, as colunas do funil mudam de altura, a engrenagem gira 90 graus, a seta de baixar desce.
- **Entradas suaves e números que contam** até o valor quando a tela abre. Tudo respeita o "reduzir movimento" do sistema: com ele ligado, nada se mexe.
- **Tema claro e escuro**, fundo com textura discreta e gráficos com dica ao passar o mouse (e tabela escondida para leitores de tela).

**Tecnologia:** Next.js 16 (App Router, TypeScript), React 19, Tailwind CSS 4, Supabase (Postgres, login, arquivos, Edge Functions e pg_cron), GSAP, Motion, Three.js (react-three-fiber), Vercel AI SDK e MCP, com hospedagem na Vercel. Funciona no plano grátis do Supabase e da Vercel.

## Créditos das bibliotecas

- Código sob a **licença MIT** ([`LICENSE`](../LICENSE)). Pode usar, mudar, vender e entregar a clientes.
- **Ícones 3D** e **mascote do assistente (robô)**: arte própria do projeto, licença MIT (`public/icones-3d/`, `public/assistente/`; originais em [`design-fonte/`](design-fonte/README.md)).
- Ícones de traço: desenhos próprios, alguns adaptados do **Lucide** (licença ISC, https://lucide.dev).
- Fontes **Geist** (SIL Open Font License, via pacote `geist`) e **Tinos** (SIL Open Font License, `public/fontes/`, usada no contrato e no PDF).
- IA: **Vercel AI SDK** (`ai` e provedores `@ai-sdk/*`, Apache-2.0), **OpenRouter provider** (Apache-2.0), **MCP TypeScript SDK** (`@modelcontextprotocol/sdk`, MIT) e **Zod** (MIT).
- PDF do contrato: **@react-pdf/renderer** (MIT).
- Bibliotecas: **GSAP** (licença gratuita da GreenSock), **Motion** (MIT), **Three.js** e **react-three-fiber** (MIT), **Supabase** e **Next.js** (MIT/Apache).
