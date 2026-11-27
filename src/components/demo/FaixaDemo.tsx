"use client";
import { useEffect, useState } from "react";
import { AUTOR, REPO_URL } from "@/lib/demo";
import { Icone } from "../Icone";
import { LinkSobreDemo } from "./BoasVindas";

/** Faixa fina do modo demonstração. Pode ser fechada (volta numa nova visita). */
export function FaixaDemo() {
  const [aberta, setAberta] = useState(false);
  const [minutos, setMinutos] = useState<number | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setAberta(sessionStorage.getItem("faixa-demo") !== "0");
      } catch {
        setAberta(true);
      }
      setMinutos(60 - new Date().getMinutes());
    }, 0);
    return () => clearTimeout(t);
  }, []);
  if (!aberta) return null;
  return (
    <div className="relative z-40 flex items-center gap-3 border-b border-line bg-primary-soft px-4 py-2 text-[13px] text-ink-2 sm:justify-center">
      <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
      <p className="min-w-0 flex-1 sm:flex-initial">
        Demonstração aberta: os dados voltam ao exemplo a cada hora{minutos != null ? ` (a próxima em ${minutos} min)` : ""}.{" "}
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary-text underline underline-offset-2">
          Baixar o projeto
        </a>
        <span className="text-ink-3"> · </span>
        <LinkSobreDemo className="font-medium text-primary-text underline underline-offset-2" />
        <span className="text-ink-3"> · por </span>
        <a href={AUTOR.url} target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline underline-offset-2">
          {AUTOR.nome}
        </a>
      </p>
      <button
        type="button"
        onClick={() => {
          setAberta(false);
          try {
            sessionStorage.setItem("faixa-demo", "0");
          } catch {}
        }}
        className="grid size-9 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-surface hover:text-ink"
        aria-label="Fechar aviso da demonstração"
      >
        <Icone nome="x" className="size-4" animado={false} />
      </button>
    </div>
  );
}
