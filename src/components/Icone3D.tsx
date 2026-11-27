/**
 * Ícones 3D do painel (arquivos em public/icones-3d/<nome>.webp, 256 px, fundo transparente).
 *
 * TUDO sobre os ícones 3D fica neste arquivo:
 * - ICONES_3D: nome usado no código -> arquivo. Para trocar o conjunto inteiro, substitua os arquivos
 *   mantendo os mesmos nomes, ou mude PASTA/EXTENSAO.
 * - ANIMACOES: o que cada ícone faz quando o mouse passa por cima (os movimentos estão em globals.css,
 *   procure por "i3d-"). Ícone fora da lista usa o pulinho padrão.
 * - ANIMAR_PADRAO: false desliga flutuação, brilho e inclinação no painel inteiro (útil se você
 *   trocar por ícones que já são animados, como WebP/GIF animado).
 *
 * Quem pede "menos movimento" no sistema não vê nenhuma animação (regra em globals.css).
 */
const PASTA = "/icones-3d";
const EXTENSAO = "webp";
const ANIMAR_PADRAO = true;

export const ICONES_3D = {
  moedas: "moedas",
  carteira: "carteira",
  calendario: "calendario",
  cliente: "cliente",
  clientes: "clientes",
  globo: "globo",
  servidor: "servidor",
  alerta: "alerta",
  ampulheta: "ampulheta",
  grafico: "grafico",
  funil: "funil",
  "aperto-de-mao": "aperto-de-mao",
  check: "check",
  relogio: "relogio",
  celular: "celular",
  engrenagem: "engrenagem",
  cadeado: "cadeado",
  foguete: "foguete",
  contrato: "contrato",
  sino: "sino",
  estrela: "estrela",
  trofeu: "trofeu",
  lupa: "lupa",
  cofre: "cofre",
  recibo: "recibo",
  dominio: "dominio",
  escudo: "escudo",
  envelope: "envelope",
  alvo: "alvo",
  cartao: "cartao",
  raio: "raio",
  pasta: "pasta",
} as const;

export type NomeIcone3D = keyof typeof ICONES_3D;

/**
 * Animação ao passar o mouse. Opções: pulo, girar-y (balanço lateral), badalar, inclinar, decolar, rodar (35 graus),
 * pulsar, tremer, estalar, crescer. São imagens planas: nenhum movimento passa de ~35 graus nem vira de cabeça para baixo.
 */
export const ANIMACOES: Partial<Record<NomeIcone3D, string>> = {
  moedas: "girar-y",
  cartao: "girar-y",
  globo: "girar-y",
  sino: "badalar",
  ampulheta: "inclinar",
  foguete: "decolar",
  engrenagem: "rodar",
  alerta: "pulsar",
  raio: "pulsar",
  relogio: "tremer",
  cofre: "tremer",
  check: "estalar",
  trofeu: "estalar",
  estrela: "estalar",
  grafico: "crescer",
};

/** Atraso diferente por ícone, para não flutuarem todos juntos. */
const atraso = (nome: string) => `${-([...nome].reduce((t, c) => t + c.charCodeAt(0), 0) % 50) / 10}s`;

export function Icone3D({ nome, tamanho = 48, className = "", animar = ANIMAR_PADRAO }: { nome: NomeIcone3D; tamanho?: number; className?: string; animar?: boolean }) {
  const src = `${PASTA}/${ICONES_3D[nome]}.${EXTENSAO}`;
  return (
    <span
      className={`i3d pointer-events-none select-none ${className}`}
      data-i3d={ANIMACOES[nome] ?? "pulo"}
      data-animar={animar ? "" : undefined}
      style={{ width: tamanho, height: tamanho, "--atraso": atraso(nome), "--mascara": `url(${src})` } as React.CSSProperties}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ícone estático pequeno, já otimizado (WebP) */}
      <img src={src} alt="" width={tamanho} height={tamanho} decoding="async" draggable={false} className="icone-3d" />
      {animar && <span className="i3d-brilho" />}
    </span>
  );
}
