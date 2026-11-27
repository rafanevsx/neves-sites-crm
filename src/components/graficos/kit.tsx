"use client";
/**
 * Kit de gráficos do painel (SVG próprio, sem biblioteca de gráficos):
 * - renderiza no servidor, então aparece até na prévia estática e carrega leve;
 * - anima com GSAP no navegador (barras crescem, linha se desenha, rosca se fecha);
 * - toda dica (tooltip) também funciona com toque; toda série tem tabela para leitor de tela.
 * Regras de cor: uma série = cor da marca, sem legenda; duas séries = legenda; status (pago, atrasado,
 * no ar, fora) usa só as cores de status e sempre com texto ao lado.
 */
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useId, useRef, useState } from "react";

import { brlCurto, num } from "@/lib/format";

/** Formatos do eixo vertical (string, porque as páginas são do servidor e não passam funções). */
const EIXOS = {
  brl: (v: number) => brlCurto(v),
  ms: (v: number) => `${num(Math.round(v))} ms`,
  num: (v: number) => num(Math.round(v)),
} as const;
export type Eixo = keyof typeof EIXOS;

const anima = () => typeof document !== "undefined" && document.documentElement.hasAttribute("data-anima");

function TabelaOculta({ titulo, colunas, linhas }: { titulo: string; colunas: string[]; linhas: (string | number)[][] }) {
  return (
    // a tabela fica dentro de um div: "sr-only" direto na <table> não esconde (tabelas ignoram altura)
    <div className="sr-only">
    <table>
      <caption>{titulo}</caption>
      <thead>
        <tr>
          {colunas.map((c) => (
            <th key={c}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((l, i) => (
          <tr key={i}>
            {l.map((c, j) => (
              <td key={j}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

function Dica({ children, esquerda }: { children: React.ReactNode; esquerda: number }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute bottom-full z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-[8px] bg-ink px-2.5 py-1.5 text-[12px] leading-tight text-bg shadow-[var(--shadow-pop)]"
      style={{ left: `${Math.min(88, Math.max(12, esquerda))}%` }}
    >
      {children}
    </div>
  );
}

/** Passo "redondo" para a grade (500, 1.000, 2.500...). */
function passoRedondo(max: number, linhas = 2) {
  const alvo = max / linhas;
  const base = 10 ** Math.floor(Math.log10(Math.max(alvo, 1)));
  for (const m of [1, 2, 2.5, 5, 10]) if (base * m >= alvo) return base * m;
  return base * 10;
}

/* ------------------------------------------------------------------ barras verticais */

export type Barra = { rotulo: string; valor: number; texto: string; detalhe?: string; destaque?: boolean };

export function GraficoBarras({ barras, altura = 200, eixo, titulo, larguraMax = 36 }: { barras: Barra[]; altura?: number; eixo: Eixo; titulo: string; larguraMax?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [foco, setFoco] = useState<number | null>(null);
  const max = Math.max(...barras.map((b) => b.valor), 1);
  const passo = passoRedondo(max);
  const topo = Math.ceil(max / passo) * passo;
  const linhas = [0, 0.5, 1].map((f) => topo * f);

  useGSAP(
    () => {
      if (!anima()) return;
      gsap.from(".barra", { scaleY: 0, transformOrigin: "50% 100%", duration: 0.7, ease: "power3.out", stagger: 0.035 });
    },
    { scope: ref },
  );

  return (
    <figure className="m-0" ref={ref}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div className="relative w-[50px] text-right text-[11px] text-ink-3" style={{ height: altura }} aria-hidden="true">
          {linhas.map((v) => (
            <span key={v} className="num absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${100 - (v / topo) * 100}%` }}>
              {v === 0 ? "0" : EIXOS[eixo](v)}
            </span>
          ))}
        </div>
        <div className="relative" style={{ height: altura }} onPointerLeave={() => setFoco(null)}>
          {linhas.map((v) => (
            <span key={v} aria-hidden="true" className={`absolute inset-x-0 border-t ${v === 0 ? "border-line-2" : "border-dashed border-line"}`} style={{ top: `${100 - (v / topo) * 100}%` }} />
          ))}
          <ol className="absolute inset-0 flex items-end gap-[2px]" aria-hidden="true">
            {barras.map((b, i) => {
              const h = b.valor > 0 ? Math.max(1.5, (b.valor / topo) * 100) : 0;
              const ativo = foco === i;
              return (
                <li key={b.rotulo + i} className="relative flex h-full flex-1 cursor-default items-end justify-center" onPointerEnter={() => setFoco(i)} onPointerDown={() => setFoco(i)}>
                  <span
                    className={`barra block w-full rounded-t-[4px] transition-colors duration-150 ${b.destaque || ativo ? "bg-bar-atual" : "bg-bar"}`}
                    style={{ height: `${h}%`, maxWidth: larguraMax }}
                  />
                </li>
              );
            })}
          </ol>
          {foco != null && barras[foco] && (
            <Dica esquerda={((foco + 0.5) / barras.length) * 100}>
              <span className="font-medium">{barras[foco].rotulo}</span>: <span className="num">{barras[foco].texto}</span>
              {barras[foco].detalhe && <span className="block text-[11px] opacity-75">{barras[foco].detalhe}</span>}
            </Dica>
          )}
        </div>
        <span />
        <div className="mt-2 flex gap-[2px] text-[11px] text-ink-3" aria-hidden="true">
          {barras.map((b, i) => (
            <span key={b.rotulo + i} className={`flex-1 truncate text-center ${barras.length > 8 && i % 2 === 1 && !b.destaque ? "max-sm:invisible" : ""} ${b.destaque ? "font-medium text-ink-2" : ""}`}>
              {b.rotulo}
            </span>
          ))}
        </div>
      </div>
      <TabelaOculta titulo={titulo} colunas={["Período", "Valor"]} linhas={barras.map((b) => [b.rotulo, b.texto])} />
    </figure>
  );
}

/* ------------------------------------------------------------------ barras horizontais */

export type BarraH = { rotulo: string; valor: number; texto: string; sub?: string; tom?: "marca" | "bom" | "ruim" | "neutro" };

export function BarrasHorizontais({ itens, titulo }: { itens: BarraH[]; titulo: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const max = Math.max(...itens.map((i) => i.valor), 1);
  useGSAP(
    () => {
      if (!anima()) return;
      gsap.from(".barra-h", { scaleX: 0, transformOrigin: "0% 50%", duration: 0.7, ease: "power3.out", stagger: 0.05 });
    },
    { scope: ref },
  );
  const cor = { marca: "bg-bar-atual", bom: "bg-good", ruim: "bg-bad", neutro: "bg-line-2" };
  return (
    <div ref={ref}>
      <ul className="space-y-2.5" aria-hidden="true">
        {itens.map((i) => (
          <li key={i.rotulo} className="grid grid-cols-[minmax(76px,auto)_minmax(0,1fr)_auto] items-center gap-3 text-[13px]">
            <span className="truncate text-ink-2">{i.rotulo}</span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-2">
              <span className={`barra-h block h-full rounded-full ${cor[i.tom ?? "marca"]}`} style={{ width: `${i.valor > 0 ? Math.max(2, (i.valor / max) * 100) : 0}%` }} />
            </span>
            <span className="num text-right font-medium">
              {i.texto}
              {i.sub && <span className="ml-1.5 font-normal text-ink-3">{i.sub}</span>}
            </span>
          </li>
        ))}
      </ul>
      <TabelaOculta titulo={titulo} colunas={["Item", "Valor"]} linhas={itens.map((i) => [i.rotulo, `${i.texto}${i.sub ? ` (${i.sub})` : ""}`])} />
    </div>
  );
}

/* ------------------------------------------------------------------ rosca */

export type Fatia = { rotulo: string; valor: number; texto: string; tom: "bom" | "ruim" | "marca" | "neutro" };

export function Rosca({ fatias, centro, centroSub, titulo, tamanho = 156 }: { fatias: Fatia[]; centro: string; centroSub: string; titulo: string; tamanho?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [foco, setFoco] = useState<number | null>(null);
  const total = fatias.reduce((t, f) => t + f.valor, 0);
  const r = 42;
  const c = 2 * Math.PI * r;
  const folga = fatias.filter((f) => f.valor > 0).length > 1 ? 2.2 : 0; // espaço entre fatias
  const cor = { bom: "var(--good)", ruim: "var(--bad)", marca: "var(--bar-atual)", neutro: "var(--line-2)" };
  let acumulado = 0;

  useGSAP(
    () => {
      if (!anima()) return;
      gsap.from(".fatia", { strokeDashoffset: (_: number, el: SVGCircleElement) => Number(el.dataset.offset) + Number(el.dataset.len), duration: 0.9, ease: "power3.out", stagger: 0.12 });
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className="flex flex-wrap items-center gap-5">
      <div className="relative shrink-0" style={{ width: tamanho, height: tamanho }}>
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="11" />
          {total > 0 &&
            fatias.map((f, i) => {
              if (f.valor <= 0) return null;
              const len = Math.max(0, (f.valor / total) * c - folga);
              const offset = -acumulado;
              acumulado += (f.valor / total) * c;
              return (
                <circle
                  key={f.rotulo}
                  className="fatia transition-[stroke-width] duration-150"
                  data-offset={offset}
                  data-len={len}
                  cx="50"
                  cy="50"
                  r={r}
                  fill="none"
                  stroke={cor[f.tom]}
                  strokeWidth={foco === i ? 14 : 11}
                  strokeLinecap="butt"
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={offset}
                  onPointerEnter={() => setFoco(i)}
                  onPointerLeave={() => setFoco(null)}
                  style={{ pointerEvents: "stroke" }}
                />
              );
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="num text-[17px] font-semibold leading-none">{foco != null ? fatias[foco].texto : centro}</p>
            <p className="mt-1 text-[11.5px] text-ink-3">{foco != null ? fatias[foco].rotulo : centroSub}</p>
          </div>
        </div>
      </div>
      <ul className="min-w-[150px] flex-1 space-y-2 text-[13px]">
        {fatias.map((f, i) => (
          <li key={f.rotulo} className="flex items-center gap-2" onPointerEnter={() => setFoco(i)} onPointerLeave={() => setFoco(null)}>
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: cor[f.tom] }} aria-hidden="true" />
            <span className="flex-1 text-ink-2">{f.rotulo}</span>
            <span className="num font-medium">{f.texto}</span>
          </li>
        ))}
      </ul>
      <TabelaOculta titulo={titulo} colunas={["Situação", "Valor"]} linhas={fatias.map((f) => [f.rotulo, f.texto])} />
    </div>
  );
}

/* ------------------------------------------------------------------ linha / área */

export type Ponto = { rotulo: string; valor: number | null; texto: string; alerta?: boolean; detalhe?: string };

/**
 * Linha com área suave. valor null = sem dado (a linha interrompe). alerta = marca vermelha na base
 * (ex.: o site caiu naquele período).
 */
export function GraficoLinha({ pontos, altura = 180, eixo, titulo, rotulosEixoX }: { pontos: Ponto[]; altura?: number; eixo: Eixo; titulo: string; rotulosEixoX?: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, "");
  const [foco, setFoco] = useState<number | null>(null);
  const valores = pontos.map((p) => p.valor).filter((v): v is number => v != null);
  const max = Math.max(...valores, 1);
  const passo = passoRedondo(max);
  const topo = Math.ceil(max / passo) * passo;
  const W = 1000;
  const H = 300;
  const x = (i: number) => (pontos.length <= 1 ? W / 2 : (i / (pontos.length - 1)) * W);
  const y = (v: number) => H - (v / topo) * H;

  // segmentos contínuos (sem buracos)
  const segmentos: number[][] = [];
  let atual: number[] = [];
  pontos.forEach((p, i) => {
    if (p.valor == null) {
      if (atual.length) segmentos.push(atual);
      atual = [];
    } else atual.push(i);
  });
  if (atual.length) segmentos.push(atual);
  const caminho = (seg: number[]) => seg.map((i, k) => `${k ? "L" : "M"}${x(i).toFixed(1)},${y(pontos[i].valor!).toFixed(1)}`).join("");
  const area = (seg: number[]) => `${caminho(seg)}L${x(seg[seg.length - 1]).toFixed(1)},${H}L${x(seg[0]).toFixed(1)},${H}Z`;

  useGSAP(
    () => {
      if (!anima()) return;
      gsap.from(`#rev-${id}`, { attr: { width: 0 }, duration: 1.1, ease: "power2.inOut" });
    },
    { scope: ref },
  );

  const mover = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - r.left) / r.width;
    setFoco(Math.max(0, Math.min(pontos.length - 1, Math.round(f * (pontos.length - 1)))));
  };
  const linhas = [0, 0.5, 1].map((f) => topo * f);

  return (
    <figure className="m-0" ref={ref}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div className="relative w-[50px] text-right text-[11px] text-ink-3" style={{ height: altura }} aria-hidden="true">
          {linhas.map((v) => (
            <span key={v} className="num absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${100 - (v / topo) * 100}%` }}>
              {v === 0 ? "0" : EIXOS[eixo](v)}
            </span>
          ))}
        </div>
        <div className="relative touch-pan-y" style={{ height: altura }} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setFoco(null)}>
          {linhas.map((v) => (
            <span key={v} aria-hidden="true" className={`absolute inset-x-0 border-t ${v === 0 ? "border-line-2" : "border-dashed border-line"}`} style={{ top: `${100 - (v / topo) * 100}%` }} />
          ))}
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id={`g-${id}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--bar-atual)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--bar-atual)" stopOpacity="0" />
              </linearGradient>
              <clipPath id={`c-${id}`}>
                <rect id={`rev-${id}`} x="0" y="-20" width={W} height={H + 40} />
              </clipPath>
            </defs>
            <g clipPath={`url(#c-${id})`}>
              {segmentos.map((s, k) => (
                <path key={`a${k}`} d={area(s)} fill={`url(#g-${id})`} />
              ))}
              {segmentos.map((s, k) =>
                s.length > 1 ? (
                  <path key={`l${k}`} d={caminho(s)} fill="none" stroke="var(--bar-atual)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                ) : null,
              )}
            </g>
            {pontos.map((p, i) => (p.alerta ? <rect key={`f${i}`} x={x(i) - 3} y={H - 14} width="6" height="14" rx="2" fill="var(--bad)" /> : null))}
            {foco != null && <line x1={x(foco)} x2={x(foco)} y1="0" y2={H} stroke="var(--ink-3)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
          </svg>
          {foco != null && pontos[foco].valor != null && (
            <span className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-bar-atual" style={{ left: `${(x(foco) / W) * 100}%`, top: `${(y(pontos[foco].valor!) / H) * 100}%` }} aria-hidden="true" />
          )}
          {foco != null && (
            <Dica esquerda={(x(foco) / W) * 100}>
              <span className="font-medium">{pontos[foco].rotulo}</span>: <span className="num">{pontos[foco].texto}</span>
              {pontos[foco].detalhe && <span className="block text-[11px] opacity-75">{pontos[foco].detalhe}</span>}
            </Dica>
          )}
        </div>
        <span />
        {rotulosEixoX && (
          <div className="mt-2 flex justify-between text-[11px] text-ink-3" aria-hidden="true">
            {rotulosEixoX.map((r, i) => (
              <span key={i}>{r}</span>
            ))}
          </div>
        )}
      </div>
      <TabelaOculta titulo={titulo} colunas={["Período", "Valor"]} linhas={pontos.map((p) => [p.rotulo, p.texto])} />
    </figure>
  );
}

/* ------------------------------------------------------------------ barras duplas (previsto x recebido) */

export type Par = { rotulo: string; a: number; b: number; textoA: string; textoB: string; destaque?: boolean };

export function BarrasDuplas({ pares, nomeA, nomeB, altura = 180, eixo, titulo }: { pares: Par[]; nomeA: string; nomeB: string; altura?: number; eixo: Eixo; titulo: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [foco, setFoco] = useState<number | null>(null);
  const max = Math.max(...pares.flatMap((p) => [p.a, p.b]), 1);
  const passo = passoRedondo(max);
  const topo = Math.ceil(max / passo) * passo;
  const linhas = [0, 0.5, 1].map((f) => topo * f);
  useGSAP(
    () => {
      if (!anima()) return;
      gsap.from(".barra-d", { scaleY: 0, transformOrigin: "50% 100%", duration: 0.7, ease: "power3.out", stagger: 0.025 });
    },
    { scope: ref },
  );
  return (
    <figure className="m-0" ref={ref}>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-bar" aria-hidden="true" />
          {nomeA}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-bar-atual" aria-hidden="true" />
          {nomeB}
        </li>
      </ul>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div className="relative w-[50px] text-right text-[11px] text-ink-3" style={{ height: altura }} aria-hidden="true">
          {linhas.map((v) => (
            <span key={v} className="num absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${100 - (v / topo) * 100}%` }}>
              {v === 0 ? "0" : EIXOS[eixo](v)}
            </span>
          ))}
        </div>
        <div className="relative" style={{ height: altura }} onPointerLeave={() => setFoco(null)}>
          {linhas.map((v) => (
            <span key={v} aria-hidden="true" className={`absolute inset-x-0 border-t ${v === 0 ? "border-line-2" : "border-dashed border-line"}`} style={{ top: `${100 - (v / topo) * 100}%` }} />
          ))}
          <ol className="absolute inset-0 flex items-end gap-2" aria-hidden="true">
            {pares.map((p, i) => (
              <li key={p.rotulo + i} className={`flex h-full flex-1 items-end justify-center gap-[2px] rounded-[6px] ${foco === i ? "bg-surface-2" : ""}`} onPointerEnter={() => setFoco(i)} onPointerDown={() => setFoco(i)}>
                <span className="barra-d w-full max-w-[18px] rounded-t-[4px] bg-bar" style={{ height: `${p.a > 0 ? Math.max(1.5, (p.a / topo) * 100) : 0}%` }} />
                <span className="barra-d w-full max-w-[18px] rounded-t-[4px] bg-bar-atual" style={{ height: `${p.b > 0 ? Math.max(1.5, (p.b / topo) * 100) : 0}%` }} />
              </li>
            ))}
          </ol>
          {foco != null && (
            <Dica esquerda={((foco + 0.5) / pares.length) * 100}>
              <span className="font-medium">{pares[foco].rotulo}</span>
              <span className="block">
                {nomeA}: <span className="num">{pares[foco].textoA}</span>
              </span>
              <span className="block">
                {nomeB}: <span className="num">{pares[foco].textoB}</span>
              </span>
            </Dica>
          )}
        </div>
        <span />
        <div className="mt-2 flex gap-2 text-[11px] text-ink-3" aria-hidden="true">
          {pares.map((p, i) => (
            <span key={p.rotulo + i} className={`flex-1 text-center ${p.destaque ? "font-medium text-ink-2" : ""}`}>
              {p.rotulo}
            </span>
          ))}
        </div>
      </div>
      <TabelaOculta titulo={titulo} colunas={["Mês", nomeA, nomeB]} linhas={pares.map((p) => [p.rotulo, p.textoA, p.textoB])} />
    </figure>
  );
}
