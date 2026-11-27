"use client";
import gsap from "gsap";
import { useEffect } from "react";

/**
 * Revela com GSAP todo elemento marcado com data-entra: no primeiro carregamento, ao trocar de página
 * e quando um item novo aparece (ex.: anotação salva). Usa MutationObserver, então nenhum componente
 * precisa chamar nada: basta colocar data-entra.
 *
 * Só age quando o <html> tem data-anima (há JavaScript e a pessoa não pediu menos movimento).
 */
export function AnimadorEntrada() {
  useEffect(() => {
    const html = document.documentElement;
    if (!html.hasAttribute("data-anima")) return;

    let fila: HTMLElement[] = [];
    let agendado = false;

    const revelar = () => {
      agendado = false;
      const lote = fila.filter((el) => el.isConnected && !el.hasAttribute("data-visto"));
      fila = [];
      if (!lote.length) return;
      lote.forEach((el) => el.setAttribute("data-visto", ""));
      // no máximo ~0,35 s de escalonamento, não importa quantos itens
      const cada = Math.min(0.045, 0.35 / lote.length);
      gsap.fromTo(
        lote,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.42, ease: "power3.out", stagger: cada, clearProps: "transform,opacity" },
      );
    };

    const coletar = (raiz: ParentNode) => {
      if (raiz instanceof HTMLElement && raiz.matches("[data-entra]:not([data-visto])")) fila.push(raiz);
      raiz.querySelectorAll?.<HTMLElement>("[data-entra]:not([data-visto])").forEach((el) => fila.push(el));
      if (!agendado && fila.length) {
        agendado = true;
        queueMicrotask(revelar); // antes da pintura: nada pisca
      }
    };

    coletar(document);
    const mo = new MutationObserver((mudancas) => {
      for (const m of mudancas) m.addedNodes.forEach((n) => n instanceof HTMLElement && coletar(n));
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return null;
}
