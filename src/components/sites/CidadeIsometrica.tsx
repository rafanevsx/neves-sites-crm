import { alturaColuna, corColuna, COR_ROTULO_FORA, COR_STATUS, grade, maiorTempo, ordenarColunas, type ColunaSite } from "./tipos";

/**
 * Versão estática da "Saúde dos sites": colunas em perspectiva isométrica, desenhadas em SVG no servidor.
 * Aparece na prévia, sem WebGL, com "reduzir movimento" e enquanto a cena 3D carrega.
 */
export function CidadeIsometrica({ colunas }: { colunas: ColunaSite[] }) {
  const { lado, pos } = grade(colunas.length);
  const maxMs = maiorTempo(colunas);
  const L = 34; // meia largura do losango
  const A = 17; // meia altura do losango
  const H = 120; // altura máxima da coluna
  const W = lado * L * 2 + 40;
  const ALT = lado * A * 2 + H + 64;
  const ox = W / 2;
  const oy = H + 48;
  // desenha de trás para frente
  // mesma regra da cena 3D: mais altas no fundo, fora do ar na fileira da frente
  const ordem = ordenarColunas(colunas).map((c, i) => ({ c, ...pos(i) })).sort((a, b) => a.col + a.lin - (b.col + b.lin));
  return (
    <svg viewBox={`0 0 ${W} ${ALT}`} className="mx-auto block h-full max-h-[320px] w-full" role="img" aria-label="Colunas dos sites: altura é o tempo de resposta, cor é o status">
      {/* chão */}
      {Array.from({ length: lado }).flatMap((_, lin) =>
        Array.from({ length: lado }).map((__, col) => {
          const x = ox + (col - lin) * L;
          const y = oy + (col + lin) * A;
          return <polygon key={`p${col}-${lin}`} points={`${x},${y} ${x + L},${y + A} ${x},${y + 2 * A} ${x - L},${y + A}`} fill="var(--surface-2)" stroke="var(--line)" strokeWidth="1" />;
        }),
      )}
      {ordem.map(({ c, col, lin }) => {
        const h = alturaColuna(c, maxMs) * H;
        const x = ox + (col - lin) * L;
        const y = oy + (col + lin) * A + A; // centro do losango
        const l = L * 0.58;
        const a = A * 0.58;
        const cor = corColuna(c);
        const fora = c.status === "down";
        return (
          <g key={c.id}>
            {fora && <ellipse className="anel-fora" cx={x} cy={y} rx={L * 0.95} ry={A * 0.95} fill="none" stroke={COR_STATUS.down} strokeWidth="3" />}
            <title>{`${c.nome} (${c.cliente}): ${c.status === "down" ? "fora do ar" : c.ms != null ? `${c.ms} ms` : "sem checagem"}`}</title>
            <polygon points={`${x - l},${y} ${x},${y + a} ${x},${y + a - h} ${x - l},${y - h}`} fill={cor} opacity="0.78" />
            <polygon points={`${x + l},${y} ${x},${y + a} ${x},${y + a - h} ${x + l},${y - h}`} fill={cor} opacity="0.58" />
            <polygon points={`${x},${y - a - h} ${x + l},${y - h} ${x},${y + a - h} ${x - l},${y - h}`} fill={cor} />
            {fora && (
              <g>
                <rect x={x - 46} y={y - h - a - 30} width="92" height="22" rx="11" fill={COR_ROTULO_FORA} />
                <text x={x} y={y - h - a - 15} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#fff">
                  Fora do ar
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
