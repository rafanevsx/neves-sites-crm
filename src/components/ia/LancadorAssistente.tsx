"use client";
/**
 * Botão flutuante do assistente (canto inferior direito; no celular, acima da barra de baixo).
 * O robô flutua devagar e acena com o mouse em cima. Na demonstração, pulsa uma vez na primeira
 * visita, depois que o pop-up de boas-vindas fecha.
 */
import { useEffect, useState } from "react";
import { abrirAssistente, preCarregarAssistente } from "./abrir";

const CHAVE_CONVITE = "ia-convite-visto";

export function LancadorAssistente({ nome, demo }: { nome: string; demo: boolean }) {
  const [convida, setConvida] = useState(false);

  useEffect(() => {
    if (!demo) return;
    try {
      if (localStorage.getItem(CHAVE_CONVITE) === "1") return;
    } catch {
      return;
    }
    let fim: ReturnType<typeof setTimeout> | undefined;
    let vezes = 0;
    // espera o pop-up de boas-vindas sair da frente (ele abre logo depois que a página carrega)
    const espera = setInterval(() => {
      vezes++;
      if (vezes < 3 || document.querySelector("dialog[open]")) return;
      clearInterval(espera);
      setConvida(true);
      try {
        localStorage.setItem(CHAVE_CONVITE, "1");
      } catch {}
      fim = setTimeout(() => setConvida(false), 2600);
    }, 500);
    return () => {
      clearInterval(espera);
      if (fim) clearTimeout(fim);
    };
  }, [demo]);

  return (
    <button
      type="button"
      aria-label="Abrir assistente"
      title={`Falar com ${nome}`}
      className={`lancador-ia ${convida ? "convida" : ""}`}
      onClick={() => abrirAssistente()}
      onPointerEnter={preCarregarAssistente}
      onFocus={preCarregarAssistente}
    >
      <span className="lancador-ia-corpo" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- mascote estático pequeno (WebP) */}
        <img className="normal" src="/assistente/robo-normal.webp" alt="" width={256} height={256} decoding="async" draggable={false} />
        {/* eslint-disable-next-line @next/next/no-img-element -- pose de aceno, trocada só por CSS */}
        <img className="acenando" src="/assistente/robo-acenando.webp" alt="" width={256} height={256} decoding="async" draggable={false} />
      </span>
    </button>
  );
}
