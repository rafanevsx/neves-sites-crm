"use client";
import gsap from "gsap";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { moverLead } from "@/lib/actions/vendas";
import { brlRedondo, prazoRelativo } from "@/lib/format";
import { ETAPAS, type Etapa, type Lead } from "@/lib/types";
import { linkWhatsApp } from "@/lib/whatsapp";
import { Icone, IconeWhatsApp } from "../Icone";
import { BotaoConverter } from "./BotaoConverter";
import { Selecao } from "../Selecao";

/**
 * Quadro do funil. No computador: arraste o cartão para outra coluna.
 * No celular (ou pelo teclado): use "Mover para" dentro do cartão. As duas formas chamam a mesma server action.
 */
export function Quadro({ leads, hoje }: { leads: Lead[]; hoje: string }) {
  const [otimista, mover] = useOptimistic(leads, (atual: Lead[], { id, etapa }: { id: string; etapa: Etapa }) => atual.map((l) => (l.id === id ? { ...l, stage: etapa } : l)));
  const [, iniciar] = useTransition();
  const [aba, setAba] = useState<Etapa>("novo");
  const [sobre, setSobre] = useState<Etapa | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const executar = (id: string, etapa: Etapa) =>
    iniciar(async () => {
      mover({ id, etapa });
      const r = await moverLead(id, etapa);
      setErro(r?.erro ?? null);
    });

  return (
    <>
      {erro && (
        <p role="alert" className="mb-3 rounded-[var(--radius)] bg-bad-bg px-3 py-2 text-[14px] text-bad">
          {erro}
        </p>
      )}

      {/* abas (celular) */}
      <div className="rola-x -mx-4 mb-3 px-4 lg:hidden" role="tablist" aria-label="Etapas do funil">
        <div className="inline-flex gap-1 rounded-[12px] bg-bg-2 p-1 ring-1 ring-inset ring-line">
          {ETAPAS.map((e) => (
            <button
              key={e.id}
              type="button"
              role="tab"
              aria-selected={aba === e.id}
              onClick={() => setAba(e.id)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 text-[13.5px] ${aba === e.id ? "bg-surface font-medium shadow-[var(--shadow-pop)]" : "text-ink-2"}`}
            >
              {e.curto}
              <span className="num text-[12px] text-ink-3">{otimista.filter((l) => l.stage === e.id).length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-5">
        {ETAPAS.map((e) => {
          const itens = otimista.filter((l) => l.stage === e.id);
          const total = itens.reduce((t, l) => t + l.value_cents, 0);
          return (
            <section
              key={e.id}
              aria-label={e.nome}
              className={`min-w-0 flex-col rounded-[var(--radius-lg)] bg-bg-2 p-2 ring-1 ring-inset transition-colors duration-150 lg:flex ${aba === e.id ? "flex" : "hidden"} ${sobre === e.id ? "ring-primary bg-primary-soft" : "ring-line"}`}
              onDragOver={(ev) => {
                ev.preventDefault();
                setSobre(e.id);
              }}
              onDragLeave={() => setSobre((s) => (s === e.id ? null : s))}
              onDrop={(ev) => {
                ev.preventDefault();
                setSobre(null);
                const id = ev.dataTransfer.getData("text/plain");
                if (id && otimista.find((l) => l.id === id)?.stage !== e.id) executar(id, e.id);
              }}
            >
              <header className="flex items-baseline justify-between gap-2 px-2 pb-2 pt-1.5">
                <h2 className="text-[13.5px] font-semibold">
                  {e.nome} <span className="num font-normal text-ink-3">{itens.length}</span>
                </h2>
                <span className="num text-[12px] text-ink-3">{total ? brlRedondo(total) : ""}</span>
              </header>
              <ul className="flex min-h-[120px] flex-1 flex-col gap-2">
                {itens.length === 0 && <li className="grid flex-1 place-items-center rounded-[10px] border border-dashed border-line-2 px-3 py-6 text-center text-[12.5px] text-ink-3">Arraste um cartão para cá</li>}
                {itens.map((l) => (
                  <CartaoLead key={l.id} lead={l} hoje={hoje} aoMover={(etapa) => executar(l.id, etapa)} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function CartaoLead({ lead, hoje, aoMover }: { lead: Lead; hoje: string; aoMover: (e: Etapa) => void }) {
  const aberto = ["novo", "conversa", "proposta"].includes(lead.stage);
  const atrasado = aberto && lead.next_follow_up && lead.next_follow_up < hoje;
  const ehHoje = aberto && lead.next_follow_up === hoje;
  const wa = linkWhatsApp(lead.whatsapp);
  return (
    <li
      data-entra
      draggable
      onDragStart={(ev) => {
        ev.dataTransfer.setData("text/plain", lead.id);
        ev.dataTransfer.effectAllowed = "move";
        // retorno visual: o cartão "levanta" enquanto é arrastado
        if (document.documentElement.hasAttribute("data-anima")) gsap.to(ev.currentTarget, { scale: 0.96, rotate: -1.5, opacity: 0.55, duration: 0.16, ease: "power2.out" });
      }}
      onDragEnd={(ev) => {
        gsap.to(ev.currentTarget, { scale: 1, rotate: 0, opacity: 1, duration: 0.22, ease: "power3.out", clearProps: "transform,opacity" });
      }}
      className="group cursor-grab rounded-[10px] border border-line bg-surface p-3 shadow-[var(--shadow-pop)] transition-[border-color,box-shadow] duration-150 hover:border-line-2 active:cursor-grabbing"
    >
      <div className="flex items-start justify-between gap-2">
        <Link href={`/vendas/${lead.id}`} className="min-w-0 hover:underline">
          <span className="block truncate text-[14px] font-medium">{lead.name}</span>
          {lead.company && <span className="block truncate text-[12.5px] text-ink-3">{lead.company}</span>}
        </Link>
        <Icone nome="arrastar" className="mt-0.5 hidden size-4 shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 lg:block" />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
        {lead.value_cents > 0 && <span className="num font-semibold">{brlRedondo(lead.value_cents)}</span>}
        {lead.source && <span className="text-ink-3">{lead.source}</span>}
      </div>
      {aberto && lead.next_follow_up && (
        <p className={`mt-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium ${atrasado ? "bg-bad-bg text-bad" : ehHoje ? "bg-warn-bg text-warn" : "bg-surface-2 text-ink-2"}`}>
          <Icone nome="calendario" className="size-3.5" />
          {atrasado ? `Retorno atrasado (${prazoRelativo(lead.next_follow_up, hoje).replace("há ", "")})` : `Retornar ${prazoRelativo(lead.next_follow_up, hoje)}`}
        </p>
      )}
      {!lead.client_id && lead.stage === "fechado" && (
        <div className="mt-2.5">
          <BotaoConverter id={lead.id} compacto />
        </div>
      )}
      {lead.client_id && (
        <Link href={`/clientes/${lead.client_id}`} className="mt-2 flex items-center gap-1 text-[12.5px] font-medium text-good">
          <Icone nome="check" className="size-3.5" />
          Virou cliente
        </Link>
      )}
      <div className="mt-2.5 flex items-center gap-1.5 border-t border-line pt-2.5">
        <Selecao id={`mv-${lead.id}`} className="min-w-0 flex-1" compacto rotulo={`Mover ${lead.name} para`} valor={lead.stage} aoMudar={(v) => aoMover(v as Etapa)} opcoes={ETAPAS.map((e) => ({ valor: e.id, rotulo: e.id === lead.stage ? e.curto : `Mover: ${e.curto}` }))} />
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="grid size-9 shrink-0 place-items-center rounded-[9px] text-ink-3 hover:bg-surface-2 hover:text-good pointer-coarse:size-11" title={`Conversar com ${lead.name} no WhatsApp`}>
            <IconeWhatsApp className="size-[18px]" />
            <span className="sr-only">WhatsApp</span>
          </a>
        )}
      </div>
    </li>
  );
}
