"use client";
import { avisar } from "../Avisos";

/** Botão que, na demonstração, só explica por que a ação está desligada. */
export function BotaoBloqueado({ aviso, children, className = "btn btn-secondary" }: { aviso: string; children: React.ReactNode; className?: string }) {
  return (
    <button type="button" className={className} onClick={() => avisar(aviso)}>
      {children}
    </button>
  );
}
