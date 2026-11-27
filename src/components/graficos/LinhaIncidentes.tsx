import { dataHora, duracao } from "@/lib/format";

/**
 * Faixa dos últimos N dias: verde = no ar, vermelho = período fora do ar (cada incidente).
 * Fica no servidor (sem JavaScript). Cada trecho vermelho tem dica com início e duração.
 */
export function LinhaIncidentes({ incidentes, dias = 30, agora }: { incidentes: { id: string; started_at: string; ended_at: string | null; error: string | null }[]; dias?: number; agora: string }) {
  const fim = new Date(agora).getTime();
  const ini = fim - dias * 86400000;
  const pos = (t: number) => Math.min(100, Math.max(0, ((t - ini) / (fim - ini)) * 100));
  const trechos = incidentes
    .map((i) => ({ ...i, a: pos(new Date(i.started_at).getTime()), b: pos(i.ended_at ? new Date(i.ended_at).getTime() : fim) }))
    .filter((t) => t.b > 0);
  const marcas = [dias, Math.round((dias * 2) / 3), Math.round(dias / 3), 0];
  return (
    <figure className="m-0">
      <div className="relative h-7 overflow-hidden rounded-[6px] bg-good/25" role="img" aria-label={`Últimos ${dias} dias: ${trechos.length ? `${trechos.length} quedas` : "nenhuma queda"}`}>
        {trechos.map((t) => (
          <span
            key={t.id}
            title={`${dataHora(t.started_at)}: fora por ${duracao(t.started_at, t.ended_at)}${t.error ? ` (${t.error})` : ""}`}
            className="absolute inset-y-0 bg-bad"
            style={{ left: `${t.a}%`, width: `max(3px, ${t.b - t.a}%)` }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-ink-3" aria-hidden="true">
        {marcas.map((d) => (
          <span key={d}>{d === 0 ? "hoje" : `há ${d} dias`}</span>
        ))}
      </div>
    </figure>
  );
}
