"use client";
import { useEffect, useState } from "react";

/** Mostra um aviso curto no rodapé da tela. Use avisar("texto") de qualquer componente do navegador. */
export function avisar(texto: string) {
  window.dispatchEvent(new CustomEvent("painel-aviso", { detail: texto }));
}

export function Avisos() {
  const [texto, setTexto] = useState<string | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const ouvir = (e: Event) => {
      setTexto((e as CustomEvent<string>).detail);
      clearTimeout(t);
      t = setTimeout(() => setTexto(null), 4200);
    };
    window.addEventListener("painel-aviso", ouvir);
    return () => {
      window.removeEventListener("painel-aviso", ouvir);
      clearTimeout(t);
    };
  }, []);
  if (!texto) return null;
  return (
    <div role="status" className="aparece fixed inset-x-4 bottom-[84px] z-50 mx-auto max-w-md rounded-[12px] bg-ink px-4 py-3 text-[14px] leading-snug text-bg shadow-[var(--shadow-pop)] lg:bottom-6">
      {texto}
    </div>
  );
}
