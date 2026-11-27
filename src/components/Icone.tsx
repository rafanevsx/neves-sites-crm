"use client";
/**
 * Ícones de traço (SVG) do painel: menus, botões, avisos. Para os ícones 3D dos cartões, veja Icone3D.tsx.
 * Todos em 24x24, traço 1.75, cor herdada do texto (currentColor).
 *
 * ANIMADOS (logo abaixo) é o único lugar para mexer nas microanimações: cada ícone animado é desenhado
 * em partes e cada parte diz o que faz. A animação toca quando o mouse ou o foco do teclado entra no link
 * ou botão em volta do ícone (não precisa mudar a tela), e uma vez quando o item do menu fica ativo.
 * Quem pede "menos movimento" no sistema não vê animação nenhuma.
 *
 * Desenhos próprios; alguns adaptados do Lucide (licença ISC, https://lucide.dev).
 */
import { domAnimation, LazyMotion, m, useReducedMotion, type TargetAndTransition } from "motion/react";
import { useEffect, useRef, useState } from "react";

const PATHS = {
  inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  clientes: "M16 19v-1.5A3.5 3.5 0 0 0 12.5 14h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.15a3.25 3.25 0 0 1 0 6.2",
  sites: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3.5 9h17M3.5 15h17M12 3c2.3 2.4 3.5 5.4 3.5 9s-1.2 6.6-3.5 9c-2.3-2.4-3.5-5.4-3.5-9S9.7 5.4 12 3",
  financeiro: "M3 7.5A2.5 2.5 0 0 1 5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5zM3 10h18M7 15h3",
  vendas: "M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v5h-4z",
  config: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1",
  mais: "M12 5v14M5 12h14",
  busca: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-3.5-3.5",
  seta: "M5 12h14M13 6l6 6-6 6",
  voltar: "M19 12H5M11 18l-6-6 6-6",
  chevron: "m9 6 6 6-6 6",
  chevronEsq: "m15 6-6 6 6 6",
  baixo: "m6 9 6 6 6-6",
  externo: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  check: "m5 12.5 4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6 6 18",
  alerta: "M12 9v4M12 17h.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0",
  relogio: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2",
  calendario: "M7 3v3M17 3v3M4 8.5h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1",
  atualizar: "M20 11a8 8 0 0 0-14.9-3.9L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.9 3.9l1.1-1.4M20 20v-4.5h-4.5",
  editar: "M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4",
  lixo: "M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  sair: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3",
  sol: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  lua: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5",
  sistema: "M4 5h16v11H4zM8 20h8M12 16v4",
  baixar: "M12 4v11M7 10l5 5 5-5M5 20h14",
  enviar: "M12 20V9M7 14l5-5 5 5M5 4h14",
  telefone: "M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5L16 14l4 1.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1",
  email: "M4 6h16v12H4zM4 7l8 6 8-6",
  pontos: "M12 6h.01M12 12h.01M12 18h.01",
  escudo: "M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z",
  pausa: "M9 5v14M15 5v14",
  nota: "M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 17h5",
  dinheiro: "M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M6 10v.01M18 14v.01",
  usuario: "M18 20v-1.5a4 4 0 0 0-4-4h-4a4 4 0 0 0-4 4V20M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7",
  arrastar: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  raio: "M13 3 5 13.5h6L10 21l8-10.5h-6z",
  brilho: "M12 3.5 13.8 9a2 2 0 0 0 1.2 1.2l5.5 1.8-5.5 1.8a2 2 0 0 0-1.2 1.2L12 20.5 10.2 15A2 2 0 0 0 9 13.8L3.5 12 9 10.2A2 2 0 0 0 10.2 9zM19 3v4M17 5h4",
  enviarMsg: "M5 12h14M13 6l6 6-6 6",
  parar: "M7 7h10v10H7z",
  copiar: "M9 9h10v10H9zM5 15V5h10",
  contrato: "M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7zM14 3v4h4M9 10h6M9 13h4M9 17.5c.9-1.3 1.7-1.3 2.3 0s1.5 1.2 2.7-.6",
  olho: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  olhoFechado: "M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.9 0 3.5-.6 4.9-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2",
  plugue: "M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5",
} as const;

export type NomeIcone = keyof typeof PATHS;

/* ------------------------------------------------------------------ microanimações */

type Parte = { d: string; anim?: TargetAndTransition; origem?: string };
type Animado = { partes: Parte[]; todo?: TargetAndTransition };

/** Edite aqui: o que cada ícone faz. Valores em keyframes ([início, meio, fim]); o fim volta ao normal. */
const ANIMADOS: Partial<Record<NomeIcone, Animado>> = {
  inicio: {
    partes: [
      { d: "M3 10.5 12 3l9 7.5", anim: { y: [0, -2.4, 0.5, 0] } }, // o telhado pula
      { d: "M5 9v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" },
      { d: "M10 21v-6h4v6" },
    ],
  },
  clientes: {
    partes: [
      { d: "M16 19v-1.5A3.5 3.5 0 0 0 12.5 14h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5", anim: { y: [0, -1.5, 0] } },
      { d: "M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.15a3.25 3.25 0 0 1 0 6.2", anim: { x: [0, 1.6, 0], rotate: [0, 10, 0] }, origem: "0% 100%" }, // a pessoa de trás acena
    ],
  },
  sites: {
    todo: { rotate: [0, -14, 0] },
    partes: [
      { d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18" },
      { d: "M3.5 9h17M3.5 15h17" },
      { d: "M12 3c2.3 2.4 3.5 5.4 3.5 9s-1.2 6.6-3.5 9c-2.3-2.4-3.5-5.4-3.5-9S9.7 5.4 12 3", anim: { scaleX: [1, 0.25, 1] } }, // o meridiano gira
    ],
  },
  financeiro: {
    partes: [
      { d: "M7 4.5h11.5A2.5 2.5 0 0 1 21 7v7.5" },
      { d: "M3 9.5A2.5 2.5 0 0 1 5.5 7h10A2.5 2.5 0 0 1 18 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-10A2.5 2.5 0 0 1 3 16.5zM3 11.5h15M6.5 15.5h3", anim: { x: [0, -2, 0], y: [0, 1.6, 0] } }, // o cartão escorrega
    ],
  },
  vendas: {
    partes: [
      { d: "M4 5h4v14H4z", anim: { scaleY: [1, 0.6, 1] }, origem: "50% 0%" }, // as colunas trocam de altura
      { d: "M10 5h4v9h-4z", anim: { scaleY: [1, 1.5, 1] }, origem: "50% 0%" },
      { d: "M16 5h4v5h-4z", anim: { scaleY: [1, 2.3, 1] }, origem: "50% 0%" },
    ],
  },
  config: { partes: [{ d: PATHS.config, anim: { rotate: 90 } }] }, // a engrenagem gira 90 graus
  sol: {
    partes: [
      { d: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8" },
      { d: "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4", anim: { scale: [1, 1.18, 1], rotate: [0, 25, 0] } },
    ],
  },
  lua: { partes: [{ d: PATHS.lua, anim: { rotate: [0, -16, 10, 0] } }] },
  sistema: { partes: [{ d: "M4 5h16v11H4z", anim: { y: [0, -1.4, 0] } }, { d: "M8 20h8M12 16v4" }] },
  sair: { partes: [{ d: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" }, { d: "M10 17l5-5-5-5M15 12H3", anim: { x: [0, 3, 0] } }] },
  mais: { partes: [{ d: PATHS.mais, anim: { rotate: 90 } }] },
  atualizar: { partes: [{ d: PATHS.atualizar, anim: { rotate: [0, 360] } }] },
  baixar: { partes: [{ d: "M12 4v11M7 10l5 5 5-5", anim: { y: [0, 2.6, 0] } }, { d: "M5 20h14" }] },
  enviar: { partes: [{ d: "M12 20V9M7 14l5-5 5 5", anim: { y: [0, -2.6, 0] } }, { d: "M5 4h14" }] },
  seta: { partes: [{ d: PATHS.seta, anim: { x: [0, 3, 0] } }] },
  voltar: { partes: [{ d: PATHS.voltar, anim: { x: [0, -3, 0] } }] },
  externo: { partes: [{ d: "M14 4h6v6M20 4l-9 9", anim: { x: [0, 1.6, 0], y: [0, -1.6, 0] } }, { d: "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" }] },
  editar: { partes: [{ d: PATHS.editar, anim: { rotate: [0, -12, 6, 0] }, origem: "0% 100%" }] },
  check: { partes: [{ d: PATHS.check, anim: { pathLength: [0, 1] } }] },
  lixo: {
    partes: [
      { d: "M4 7h16M9 7V4h6v3", anim: { y: [0, -1.8, 0], rotate: [0, -8, 0] } }, // a tampa levanta
      { d: "M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12" },
    ],
  },
  usuario: { partes: [{ d: PATHS.usuario, anim: { y: [0, -1.4, 0] } }] },
  brilho: {
    partes: [
      { d: "M12 3.5 13.8 9a2 2 0 0 0 1.2 1.2l5.5 1.8-5.5 1.8a2 2 0 0 0-1.2 1.2L12 20.5 10.2 15A2 2 0 0 0 9 13.8L3.5 12 9 10.2A2 2 0 0 0 10.2 9z", anim: { scale: [1, 1.15, 1], rotate: [0, 12, 0] } }, // a estrela pulsa
      { d: "M19 3v4M17 5h4", anim: { scale: [1, 0.4, 1.2, 1], opacity: [1, 0.3, 1, 1] } }, // o brilho pisca
    ],
  },
  contrato: {
    partes: [
      { d: "M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7zM14 3v4h4M9 10h6M9 13h4" },
      { d: "M9 17.5c.9-1.3 1.7-1.3 2.3 0s1.5 1.2 2.7-.6", anim: { pathLength: [0, 1] } }, // a assinatura se desenha
    ],
  },
  calendario: { partes: [{ d: "M7 3v3M17 3v3", anim: { y: [0, -1.4, 0] } }, { d: "M4 8.5h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1" }] },
};

const TRANSICAO = { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const };

/** Valor "parado" de cada propriedade animada. */
function repouso(anim?: TargetAndTransition): TargetAndTransition {
  const r: Record<string, number> = {};
  for (const [k, v] of Object.entries(anim ?? {})) {
    // listas de keyframes já terminam no desenho normal (ex.: girar 360); valor solto volta ao neutro
    if (Array.isArray(v)) r[k] = v[v.length - 1] as number;
    else r[k] = ["scale", "scaleX", "scaleY", "pathLength"].includes(k) ? 1 : 0;
  }
  return { ...r, transition: { duration: 0.3 } };
}

const SELETOR_PAI = "a, button, summary, label, [role='tab'], [role='radio']";

/** Liga a animação quando o mouse ou o foco entra no link/botão em volta (ou quando `tocar` vira true). */
function useAtivoPai(ref: React.RefObject<SVGSVGElement | null>, ligado: boolean, tocar?: boolean) {
  const [ativo, setAtivo] = useState(false);
  const reduzir = useReducedMotion();
  useEffect(() => {
    if (!ligado || reduzir) return;
    const pai = ref.current?.closest<HTMLElement>(SELETOR_PAI);
    if (!pai) return;
    const on = () => setAtivo(true);
    const off = () => setAtivo(false);
    pai.addEventListener("pointerenter", on);
    pai.addEventListener("pointerleave", off);
    pai.addEventListener("focusin", on);
    pai.addEventListener("focusout", off);
    return () => {
      pai.removeEventListener("pointerenter", on);
      pai.removeEventListener("pointerleave", off);
      pai.removeEventListener("focusin", on);
      pai.removeEventListener("focusout", off);
    };
  }, [ref, ligado, reduzir]);
  useEffect(() => {
    if (!ligado || reduzir || !tocar) return;
    const a = setTimeout(() => setAtivo(true), 60);
    const b = setTimeout(() => setAtivo(false), 700);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [tocar, ligado, reduzir]);
  return ativo;
}

export function Icone({ nome, className = "size-5", titulo, animado = true, tocar }: { nome: NomeIcone; className?: string; titulo?: string; animado?: boolean; tocar?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const def = animado ? ANIMADOS[nome] : undefined;
  const ativo = useAtivoPai(ref, !!def, tocar);
  const comuns = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": titulo ? undefined : true,
    role: titulo ? "img" : undefined,
  };

  if (!def)
    return (
      <svg ref={ref} {...comuns}>
        {titulo && <title>{titulo}</title>}
        <path d={PATHS[nome]} />
      </svg>
    );

  const estado = ativo ? "hover" : "idle";
  return (
    <LazyMotion features={domAnimation}>
      <m.svg ref={ref} {...comuns} initial={false} animate={estado} style={{ overflow: "visible" }}>
        {titulo && <title>{titulo}</title>}
        <m.g variants={{ idle: repouso(def.todo), hover: { ...def.todo, transition: TRANSICAO } }} style={{ transformBox: "view-box", transformOrigin: "50% 50%" }}>
          {def.partes.map((p, i) => (
            <m.path
              key={i}
              d={p.d}
              variants={p.anim ? { idle: repouso(p.anim), hover: { ...p.anim, transition: TRANSICAO } } : undefined}
              style={{ transformBox: "fill-box", transformOrigin: p.origem ?? "50% 50%" }}
            />
          ))}
        </m.g>
      </m.svg>
    </LazyMotion>
  );
}

/** Logo do WhatsApp (preenchido). Balança de leve quando o botão recebe o mouse ou o foco. */
export function IconeWhatsApp({ className = "size-5" }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const ativo = useAtivoPai(ref, true);
  return (
    <LazyMotion features={domAnimation}>
      <m.svg
        ref={ref}
        viewBox="0 0 24 24"
        fill="currentColor"
        className={className}
        aria-hidden="true"
        initial={false}
        animate={ativo ? { rotate: [0, -14, 10, -6, 0], scale: [1, 1.08, 1] } : { rotate: 0, scale: 1 }}
        transition={TRANSICAO}
      >
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.87 9.87 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2m5.8 14.08c-.24.68-1.42 1.3-1.95 1.34-.5.05-.97.23-3.27-.68-2.77-1.09-4.52-3.93-4.66-4.11-.13-.18-1.11-1.48-1.11-2.83s.71-2 .96-2.28c.25-.27.55-.34.73-.34l.52.01c.17.01.39-.06.61.47.24.55.79 1.9.86 2.04.07.14.11.3.02.48-.09.18-.14.3-.27.46l-.41.48c-.14.14-.28.28-.12.56.16.27.71 1.18 1.53 1.91 1.05.94 1.94 1.23 2.21 1.37.27.14.43.11.59-.07.16-.18.68-.8.86-1.07.18-.27.36-.23.61-.14.25.09 1.59.75 1.86.89.27.14.45.2.52.32.07.11.07.66-.17 1.33" />
      </m.svg>
    </LazyMotion>
  );
}
