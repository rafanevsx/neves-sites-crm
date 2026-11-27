/**
 * Markdown leve para as respostas do assistente: parágrafos, listas, **negrito**, `código` e quebras de linha.
 * Gera elementos React (nunca HTML cru), então nada que venha do modelo vira script na página.
 */
import { Fragment } from "react";

function inline(texto: string) {
  const partes = texto.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return partes.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="font-semibold text-ink">
        {p.slice(2, -2)}
      </strong>
    ) : p.startsWith("`") && p.endsWith("`") ? (
      <code key={i} className="rounded bg-surface-2 px-1 py-0.5 text-[0.92em]">
        {p.slice(1, -1)}
      </code>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    ),
  );
}

export function Markdown({ texto }: { texto: string }) {
  const blocos = texto.trim().split(/\n{2,}/);
  return (
    <div className="space-y-2.5">
      {blocos.map((b, i) => {
        const linhas = b.split("\n");
        if (linhas.every((l) => /^\s*([-*]|\d+[.)])\s+/.test(l))) {
          const numerada = /^\s*\d/.test(linhas[0]);
          const Lista = numerada ? "ol" : "ul";
          return (
            <Lista key={i} className={`space-y-1 pl-5 ${numerada ? "list-decimal" : "list-disc"} marker:text-ink-3`}>
              {linhas.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\s*([-*]|\d+[.)])\s+/, ""))}</li>
              ))}
            </Lista>
          );
        }
        if (/^#{1,3}\s/.test(b)) return <p key={i} className="font-semibold text-ink">{inline(b.replace(/^#{1,3}\s/, ""))}</p>;
        return (
          <p key={i}>
            {linhas.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
