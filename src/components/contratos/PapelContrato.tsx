"use client";
/**
 * Prévia do contrato em "papel": mesmas linhas do PDF (montarContrato). Lacuna vazia vira etiqueta
 * clicável que leva ao campo; lacuna preenchida vira texto normal (acende rápido quando acabou de ser preenchida).
 */
import type { CampoId, ContratoMontado, Linha } from "@/lib/contrato/modelo";

type Props = {
  contrato: ContratoMontado;
  ativo: CampoId | null;
  acesos: ReadonlySet<CampoId>;
  aoEscolher: (campo: CampoId) => void;
};

function Trecho({ linha, ativo, acesos, aoEscolher }: { linha: Linha } & Omit<Props, "contrato">) {
  return (
    <>
      {linha.map((p, i) => {
        if (typeof p === "string") return <span key={i}>{p}</span>;
        const classe = `ct-lacuna ${p.campo === ativo ? "ct-ativo" : ""}`;
        if (!p.texto)
          return (
            // span (e não <button>) para quebrar linha como texto, sem abrir buracos no justificado
            <span
              key={i}
              role="button"
              tabIndex={0}
              data-campo={p.campo}
              className={`${classe} ct-vazia`}
              aria-label={`Preencher ${p.rotulo}`}
              onClick={() => aoEscolher(p.campo)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  aoEscolher(p.campo);
                }
              }}
            >
              [{p.rotulo}]
            </span>
          );
        return (
          <span key={`${i}-${acesos.has(p.campo) ? "aceso" : "ok"}`} data-campo={p.campo} className={`${classe} ${p.invalido ? "ct-invalida" : ""} ${acesos.has(p.campo) ? "ct-acende" : ""}`} title={p.invalido ? "Confira este dado" : undefined}>
            {p.texto}
          </span>
        );
      })}
    </>
  );
}

export function PapelContrato({ contrato, ...resto }: Props) {
  return (
    <article className="papel" lang="pt-BR" aria-label="Prévia do contrato">
      {contrato.blocos.map((b, i) => {
        switch (b.tipo) {
          case "titulo":
            return (
              <h2 key={i} className="papel-titulo">
                <Trecho linha={b.partes} {...resto} />
              </h2>
            );
          case "clausula":
            return (
              <h3 key={i} className="papel-clausula">
                {b.titulo}
              </h3>
            );
          case "paragrafo":
            return (
              <p key={i} className="papel-p">
                <Trecho linha={b.partes} {...resto} />
              </p>
            );
          case "lista":
            return (
              <ul key={i} className="papel-lista">
                {b.itens.map((it, j) => (
                  <li key={j}>
                    <Trecho linha={it} {...resto} />
                  </li>
                ))}
              </ul>
            );
          case "fecho":
            return (
              <p key={i} className="papel-fecho">
                <Trecho linha={b.partes} {...resto} />
              </p>
            );
          case "assinaturas":
            return (
              <div key={i} className="papel-assinaturas">
                {b.assinaturas.map((a) => (
                  <div key={a.papel} className="papel-assinatura">
                    <div className="papel-linha" aria-hidden="true" />
                    <p className="papel-papel">{a.papel}</p>
                    {a.linhas.map((l, j) => (
                      <p key={j}>
                        <Trecho linha={l} {...resto} />
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            );
        }
      })}
    </article>
  );
}
