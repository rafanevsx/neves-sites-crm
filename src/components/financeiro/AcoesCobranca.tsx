"use client";
import { useActionState, useState } from "react";
import { cancelarCobranca, desfazerPagamento, marcarPago } from "@/lib/actions/financeiro";
import { FORMAS } from "@/lib/types";
import { BotaoEnviar, Mensagem } from "../Formulario";
import { Icone, IconeWhatsApp } from "../Icone";
import { MenuAcoes, type ItemMenu } from "../MenuAcoes";
import { Selecao } from "../Selecao";

/** Botões de uma cobrança: Cobrar, Recebi (confirma no próprio lugar) e o menu "⋮" com o resto. */
export function AcoesCobranca({ id, situacao, linkWhatsApp, hoje, className = "w-full" }: { id: string; situacao: "pendente" | "atrasado" | "pago" | "cancelada"; linkWhatsApp: string | null; hoje: string; className?: string }) {
  const [pagando, setPagando] = useState(false);
  const [respPago, pagar] = useActionState(marcarPago.bind(null, id), undefined);
  const aberta = situacao === "pendente" || situacao === "atrasado";

  const itens: ItemMenu[] = [
    ...(aberta ? [{ rotulo: "Marcar como paga", icone: "check" as const, acao: () => setPagando(true) }] : []),
    ...(aberta && linkWhatsApp
      ? [
          {
            rotulo: "Copiar mensagem de cobrança",
            icone: "copiar" as const,
            acao: async () => {
              try {
                await navigator.clipboard.writeText(decodeURIComponent(new URL(linkWhatsApp).searchParams.get("text") ?? ""));
                return { ok: "Mensagem copiada." };
              } catch {
                return { erro: "Não deu para copiar." };
              }
            },
          },
        ]
      : []),
    { rotulo: "Editar", icone: "editar", href: `/financeiro/cobranca/${id}` },
    ...(situacao === "pago" ? [{ rotulo: "Desfazer pagamento", icone: "voltar" as const, confirmar: "Voltar esta cobrança para pendente?", textoConfirmar: "Sim, desfazer", acao: () => desfazerPagamento(id) }] : []),
    ...(situacao === "cancelada" ? [{ rotulo: "Reabrir cobrança", icone: "atualizar" as const, acao: () => desfazerPagamento(id) }] : []),
    ...(aberta ? [{ rotulo: "Cancelar cobrança", icone: "x" as const, perigo: true, confirmar: "Cancelar esta cobrança? Ela sai do que falta receber.", textoConfirmar: "Sim, cancelar", acao: () => cancelarCobranca(id) }] : []),
  ];

  return (
    <div className={className}>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
        {aberta && linkWhatsApp && (
          <a href={linkWhatsApp} target="_blank" rel="noopener noreferrer" className={`btn btn-sm ${situacao === "atrasado" ? "btn-whatsapp" : "btn-secondary"}`}>
            <IconeWhatsApp className="size-4" />
            Cobrar
          </a>
        )}
        {aberta && (
          <button type="button" onClick={() => setPagando(!pagando)} aria-expanded={pagando} className="btn btn-secondary btn-sm">
            <Icone nome="check" className="size-4" />
            Recebi
          </button>
        )}
        <MenuAcoes itens={itens} rotulo="Mais opções da cobrança" titulo="Cobrança" />
      </div>

      {pagando && aberta && (
        <form
          action={pagar}
          className="aparece mt-3 grid basis-full gap-3 rounded-[var(--radius)] bg-surface-2 p-3 ring-1 ring-inset ring-line sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        >
          <div>
            <label htmlFor={`pg-${id}`} className="label">
              Data do pagamento
            </label>
            <input id={`pg-${id}`} name="paid_at" type="date" defaultValue={hoje} max={hoje} required className="input" />
          </div>
          <div>
            <label htmlFor={`fm-${id}`} className="label">
              Forma
            </label>
            <Selecao id={`fm-${id}`} name="payment_method" valorInicial="pix" rotulo="Forma de pagamento" opcoes={FORMAS.map((f) => ({ valor: f.id, rotulo: f.nome }))} />
          </div>
          <BotaoEnviar pendente="Salvando...">Confirmar</BotaoEnviar>
          {respPago?.erro && (
            <div className="sm:col-span-3">
              <Mensagem resposta={respPago} />
            </div>
          )}
        </form>
      )}
    </div>
  );
}

