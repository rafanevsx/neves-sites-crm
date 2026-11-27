"use client";
import { useTransition } from "react";
import { definirTema } from "@/lib/actions/configuracoes";
import { Icone } from "../Icone";

const OPCOES = [
  { id: "claro", nome: "Claro", icone: "sol" },
  { id: "escuro", nome: "Escuro", icone: "lua" },
  { id: "sistema", nome: "Automático", icone: "sistema" },
] as const;

export function BotaoTema({ atual }: { atual: "claro" | "escuro" | "sistema" }) {
  const [pendente, iniciar] = useTransition();
  return (
    <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-0.5 rounded-[10px] bg-bg-2 p-0.5 ring-1 ring-inset ring-line">
      {OPCOES.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={atual === o.id}
          title={o.nome}
          disabled={pendente}
          onClick={() => {
            // aplica na hora (sem esperar o servidor) e grava no cookie
            const html = document.documentElement;
            if (o.id === "sistema") html.removeAttribute("data-theme");
            else html.setAttribute("data-theme", o.id === "escuro" ? "dark" : "light");
            iniciar(() => definirTema(o.id));
          }}
          className={`grid min-h-[34px] place-items-center rounded-[8px] transition-colors duration-150 ${atual === o.id ? "bg-surface text-ink shadow-[var(--shadow-pop)]" : "text-ink-3 hover:text-ink"}`}
        >
          <Icone nome={o.icone} className="size-4" />
          <span className="sr-only">{o.nome}</span>
        </button>
      ))}
    </div>
  );
}
