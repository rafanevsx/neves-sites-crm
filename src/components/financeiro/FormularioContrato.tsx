"use client";
import { useState } from "react";
import { salvarContrato } from "@/lib/actions/financeiro";
import { centavosParaCampo, hojeISO } from "@/lib/format";
import type { Contrato } from "@/lib/types";
import { BotaoEnviar, CampoDinheiro, Formulario } from "../Formulario";
import { Campo } from "../ui";
import { Selecao } from "../Selecao";

export function FormularioContrato({ contrato, clientes, sites, clienteInicial }: { contrato?: Contrato; clientes: { id: string; name: string }[]; sites: { id: string; name: string; client_id: string }[]; clienteInicial?: string }) {
  const [cliente, setCliente] = useState(contrato?.client_id ?? clienteInicial ?? "");
  const doCliente = sites.filter((s) => s.client_id === cliente);
  return (
    <Formulario acao={salvarContrato.bind(null, contrato?.id ?? null)} className="card max-w-3xl p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo rotulo="Cliente" nome="client_id">
          <Selecao id="client_id" name="client_id" required valor={cliente} aoMudar={setCliente} placeholder="Escolha o cliente" rotulo="Cliente" opcoes={clientes.map((c) => ({ valor: c.id, rotulo: c.name }))} />
        </Campo>
        <Campo rotulo="Site (opcional)" nome="site_id">
          <Selecao key={cliente} id="site_id" name="site_id" valorInicial={contrato?.site_id ?? ""} disabled={!doCliente.length} rotulo="Site" opcoes={[{ valor: "", rotulo: doCliente.length ? "Nenhum em especial" : "Cliente sem site cadastrado" }, ...doCliente.map((s) => ({ valor: s.id, rotulo: s.name }))]} />
        </Campo>
        <Campo rotulo="Descrição" nome="description" dica="Aparece na mensagem de cobrança.">
          <input id="description" name="description" maxLength={120} defaultValue={contrato?.description ?? "Manutenção do site"} className="input" />
        </Campo>
        <Campo rotulo="Valor por mês" nome="amount">
          <CampoDinheiro name="amount" required defaultValue={centavosParaCampo(contrato?.amount_cents)} />
        </Campo>
        <Campo rotulo="Dia do vencimento" nome="due_day" dica="Dia 29, 30 ou 31 vira o último dia nos meses mais curtos.">
          <input id="due_day" name="due_day" type="number" min={1} max={31} required defaultValue={contrato?.due_day ?? 10} className="input num" inputMode="numeric" />
        </Campo>
        <Campo rotulo="Situação" nome="status" dica="Pausada ou encerrada não gera cobrança nova.">
          <Selecao id="status" name="status" valorInicial={contrato?.status ?? "ativo"} opcoes={[{ valor: "ativo", rotulo: "Ativa", descricao: "Gera a cobrança todo mês", marcador: "var(--good)" }, { valor: "pausado", rotulo: "Pausada", descricao: "Não gera cobrança enquanto estiver pausada", marcador: "var(--warn)" }, { valor: "encerrado", rotulo: "Encerrada", marcador: "var(--ink-3)" }]} />
        </Campo>
        <Campo rotulo="Começa em" nome="starts_on">
          <input id="starts_on" name="starts_on" type="date" required defaultValue={contrato?.starts_on ?? hojeISO()} className="input" />
        </Campo>
        <Campo rotulo="Termina em (opcional)" nome="ends_on" dica="Em branco: sem data para acabar.">
          <input id="ends_on" name="ends_on" type="date" defaultValue={contrato?.ends_on ?? ""} className="input" />
        </Campo>
      </div>
      <p className="mt-5 rounded-[var(--radius)] bg-surface-2 px-3 py-2.5 text-[13.5px] text-ink-2">
        A cobrança de cada mês é criada sozinha (uma por mês, nunca repetida). A deste mês aparece assim que você salvar, se a mensalidade já tiver começado.
      </p>
      <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
        <BotaoEnviar>{contrato ? "Salvar alterações" : "Criar mensalidade"}</BotaoEnviar>
      </div>
    </Formulario>
  );
}
