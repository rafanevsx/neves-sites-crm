"use client";
import { Icone } from "../Icone";
import { abrirAssistente, preCarregarAssistente } from "./abrir";

/** Atalho do assistente na barra lateral do computador (o botão flutuante aparece em todas as telas). */
export function BotaoAssistente({ nome }: { nome: string }) {
  return (
    <button
      type="button"
      aria-label={`Perguntar ao assistente ${nome}`}
      onClick={() => abrirAssistente()}
      onPointerEnter={preCarregarAssistente}
      onFocus={preCarregarAssistente}
      className="group flex w-full items-center gap-2.5 rounded-[12px] bg-primary-soft px-3 py-2.5 text-left text-[14px] font-medium text-primary-text ring-1 ring-inset ring-primary/15 transition-colors hover:bg-primary-soft-2"
    >
      <Icone nome="brilho" className="size-[18px]" />
      <span className="min-w-0 flex-1 truncate">{nome}</span>
      <kbd className="hidden rounded-[6px] bg-surface px-1.5 py-0.5 font-sans text-[11px] text-ink-3 ring-1 ring-inset ring-line xl:inline">⌘ J</kbd>
    </button>
  );
}
