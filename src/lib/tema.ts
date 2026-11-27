/**
 * Tema derivado da cor principal escolhida em Configurações.
 * Só a cor base vem do banco; tons de fundo, hover e texto são calculados no CSS (color-mix em OKLCH,
 * ver globals.css). Aqui decidimos apenas a cor do texto em cima da cor principal: branco ou quase preto,
 * o que der mais contraste.
 */
export const COR_PADRAO = "#4a47d6";

export const corValida = (cor: string | null | undefined) => (cor && /^#[0-9a-fA-F]{6}$/.test(cor) ? cor.toLowerCase() : COR_PADRAO);

function luminancia(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function corSobre(hex: string) {
  const l = luminancia(corValida(hex));
  const contraBranco = 1.05 / (l + 0.05);
  const contraEscuro = (l + 0.05) / 0.0625; // ~ #18181b
  return contraBranco >= contraEscuro ? "#ffffff" : "#16161a";
}

export const PALETA_SUGERIDA = ["#4a47d6", "#2563eb", "#0f766e", "#15803d", "#c2410c", "#be123c", "#9333ea", "#27272a"];
