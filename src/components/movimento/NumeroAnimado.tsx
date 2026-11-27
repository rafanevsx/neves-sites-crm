"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { brl, brlRedondo, num, pct } from "@/lib/format";

const FORMATOS = {
  brl: (v: number) => brl(Math.round(v)),
  brlRedondo: (v: number) => brlRedondo(Math.round(v)),
  num: (v: number) => num(Math.round(v)),
  pct: (v: number) => pct(v),
  ms: (v: number) => `${Math.round(v)} ms`,
} as const;

/**
 * Número que "conta" do zero até o valor quando aparece. O servidor já manda o valor final no HTML
 * (prévia estática e leitor de tela leem certo); a contagem é só no navegador, com GSAP.
 */
export function NumeroAnimado({ valor, formato = "num", duracao = 0.9 }: { valor: number; formato?: keyof typeof FORMATOS; duracao?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      if (!document.documentElement.hasAttribute("data-anima") || !ref.current || !valor) return;
      const el = ref.current;
      const fmt = FORMATOS[formato];
      const obj = { v: 0 };
      gsap.to(obj, {
        v: valor,
        duration: duracao,
        ease: "power2.out",
        onUpdate: () => {
          el.textContent = fmt(obj.v);
        },
        onComplete: () => {
          el.textContent = fmt(valor);
        },
      });
    },
    { dependencies: [valor] },
  );
  return (
    <span ref={ref} className="num">
      {FORMATOS[formato](valor)}
    </span>
  );
}
