import { dataHora } from "@/lib/format";
import type { Checagem } from "@/lib/types";

/**
 * Últimas checagens de um site, da mais antiga (esquerda) para a mais nova (direita).
 * Altura = tempo de resposta; barra cheia vermelha = fora do ar. Cada barra tem dica com hora, código e tempo.
 */
export function BarrasChecagens({ checagens, total = 36, altura = 28, className = "" }: { checagens: Checagem[]; total?: number; altura?: number; className?: string }) {
  const lista = checagens.slice(-total);
  const vazios = Math.max(0, total - lista.length);
  const maxMs = Math.max(...lista.filter((c) => c.ok).map((c) => c.response_ms ?? 0), 400);
  const fora = lista.filter((c) => !c.ok).length;

  return (
    <div className={className}>
      <div className="flex items-end gap-[2px]" style={{ height: altura }} role="img" aria-label={lista.length ? `Últimas ${lista.length} checagens: ${lista.length - fora} no ar, ${fora} fora do ar` : "Ainda sem checagens"}>
        {Array.from({ length: vazios }).map((_, i) => (
          <span key={`v${i}`} className="h-[3px] flex-1 rounded-full bg-line" />
        ))}
        {lista.map((c) => (
          <span
            key={c.checked_at}
            title={`${dataHora(c.checked_at)}: ${c.ok ? `no ar, ${c.response_ms} ms (HTTP ${c.http_status})` : `fora do ar${c.http_status ? ` (HTTP ${c.http_status})` : ""}`}`}
            className={`flex-1 rounded-t-[2px] ${c.ok ? "bg-good opacity-70 hover:opacity-100" : "bg-bad"}`}
            style={{ height: c.ok ? `${Math.max(18, Math.min(100, ((c.response_ms ?? 0) / maxMs) * 100))}%` : "100%" }}
          />
        ))}
      </div>
    </div>
  );
}
