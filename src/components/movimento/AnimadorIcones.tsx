"use client";
import { useEffect } from "react";

/**
 * Inclina os ícones 3D na direção do cursor quando o mouse está sobre o cartão (efeito de perspectiva).
 * Um só ouvinte para a página inteira. Desligado em tela de toque e para quem pede menos movimento.
 */
const MAX = 16; // graus

export function AnimadorIcones() {
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let atual: HTMLElement | null = null;
    let quadro = 0;

    const soltar = () => {
      if (!atual) return;
      atual.querySelectorAll<HTMLElement>(".i3d[data-animar]").forEach((i) => {
        i.style.removeProperty("--rx");
        i.style.removeProperty("--ry");
      });
      atual = null;
    };

    const mover = (e: PointerEvent) => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const alvo = (e.target as HTMLElement | null)?.closest<HTMLElement>(".card, li, a");
        const caixa = alvo?.querySelector(".i3d[data-animar]") ? alvo : null;
        if (caixa !== atual) soltar();
        if (!caixa) return;
        atual = caixa;
        caixa.querySelectorAll<HTMLElement>(".i3d[data-animar]").forEach((i) => {
          const r = i.getBoundingClientRect();
          const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(caixa.clientWidth, 1);
          const dy = (e.clientY - (r.top + r.height / 2)) / Math.max(caixa.clientHeight, 1);
          i.style.setProperty("--ry", `${Math.max(-1, Math.min(1, dx * 2)) * MAX}deg`);
          i.style.setProperty("--rx", `${Math.max(-1, Math.min(1, -dy * 2)) * MAX}deg`);
        });
      });
    };

    document.addEventListener("pointermove", mover, { passive: true });
    document.addEventListener("pointerleave", soltar);
    return () => {
      cancelAnimationFrame(quadro);
      document.removeEventListener("pointermove", mover);
      document.removeEventListener("pointerleave", soltar);
    };
  }, []);
  return null;
}
