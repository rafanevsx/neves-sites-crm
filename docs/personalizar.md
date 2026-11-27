# Personalizar

## Marca, cor e mensagem

Tudo em **Configurações**, sem mexer em código: nome, logo, foto, cor principal, WhatsApp, chave Pix e o texto da mensagem de cobrança. Na mensagem você pode usar `{nome}`, `{descricao}`, `{valor}`, `{vencimento}`, `{competencia}`, `{pix}` e `{empresa}`.

A cor escolhida vira a variável `--brand` no `<html>`. Os tons de fundo, hover, texto de destaque e gráficos são calculados a partir dela em `src/app/globals.css` (com `color-mix`), tanto no tema claro quanto no escuro.

## Ícones 3D

Os ícones 3D são **próprios do projeto, licença MIT** (originais em `docs/design-fonte/icones-3d/`). Ficam em `public/icones-3d/` e passam todos por um componente só, `src/components/Icone3D.tsx`, que concentra:

- `ICONES_3D`: nome usado no código para o arquivo;
- `ANIMACOES`: o movimento de cada ícone ao passar o mouse (`girar-y`, `badalar`, `inclinar`, `decolar`, `rodar`, `pulsar`, `tremer`, `estalar`, `crescer` ou o `pulo` padrão; são imagens planas, então nenhum movimento vira o ícone de cabeça para baixo; os movimentos estão em `globals.css`, procure por `i3d-`);
- `ANIMAR_PADRAO`: `false` desliga flutuação, brilho e inclinação no painel inteiro.

**Para trocar por ícones seus:** substitua os arquivos mantendo **os mesmos nomes** (`moedas.webp`, `globo.webp`, `servidor.webp`...), em **WebP, 256 x 256 px, fundo transparente**. Nenhuma linha de código muda. Se o conjunto novo já for animado (WebP ou GIF animado), mude `EXTENSAO` e deixe `ANIMAR_PADRAO = false`.

Para converter um PNG:
`node -e "require('sharp')('meu-icone.png').resize(256,256,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).webp({quality:90}).toFile('public/icones-3d/moedas.webp')"`

> **Cuidado com licença.** Muitos pacotes de ícones 3D bonitos da internet (por exemplo, os do Thiings) **não permitem redistribuir** ou exigem licença paga para uso comercial. Leia a licença antes de usar num painel que você vai vender ou entregar a um cliente.

## Ícones de traço animados

Os ícones do menu e dos botões ficam em `src/components/Icone.tsx`. O mapa `ANIMADOS` diz o que cada um faz (cada ícone é desenhado em partes e cada parte tem o seu movimento, de 300 a 500 ms). A animação toca quando o mouse ou o foco do teclado entra no link ou botão, e uma vez quando o item do menu fica ativo. Para desligar num lugar: `<Icone nome="mais" animado={false} />`.

## Animações em geral

- Entradas: marque qualquer elemento com `data-entra` e ele aparece suave (GSAP, em `src/components/movimento/AnimadorEntrada.tsx`).
- Números que contam: `<NumeroAnimado valor={centavos} formato="brlRedondo" />`.
- Gráficos: `src/components/graficos/kit.tsx` (barras, barras horizontais, rosca, linha e barras duplas), em SVG próprio, com dica ao passar o mouse.
- Quem liga "reduzir movimento" no celular ou no computador não vê nenhuma animação. Isso é regra do projeto: mantenha.

## Usar com uma IA de código

O arquivo `AGENTS.md` (que o Claude Code lê pelo `.claude/CLAUDE.md`) explica o projeto para o Claude Code, Cursor, Codex e outras. Ele traz o mapa das pastas, as regras que não podem ser quebradas e exemplos de pedidos prontos.
