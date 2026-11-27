"use client";
import { useState } from "react";
import { salvarCobranca } from "@/lib/actions/financeiro";
import { centavosParaCampo, hojeISO, somarDias } from "@/lib/format";
import { FORMAS, type Cobranca } from "@/lib/types";
import { BotaoEnviar, CampoDinheiro, Formulario } from "../Formulario";
import { Campo } from "../ui";
import { Selecao } from "../Selecao";

export function FormularioCobranca({ cobranca, clientes, sites, clienteInicial }: { cobranca?: Cobranca; clientes: { id: string; name: string }[]; sites: { id: string; name: string; client_id: string }[]; clienteInicial?: string }) {
  const [cliente, setCliente] = useState(cobranca?.client_id ?? clienteInicial ?? "");
  const [jaPago, setJaPago] = useState(false);
  const doCliente = sites.filter((s) => s.client_id === cliente);
  const mensalidade = cobranca?.kind === "mensalidade";
  return (
    <Formulario acao={salvarCobranca.bind(null, cobranca?.id ?? null)} className="card max-w-3xl p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo rotulo="Cliente" nome="client_id">
          <Selecao id="client_id" name="client_id" required valor={cliente} aoMudar={setCliente} disabled={mensalidade} placeholder="Escolha o cliente" rotulo="Cliente" opcoes={clientes.map((c) => ({ valor: c.id, rotulo: c.name }))} />
          {mensalidade && <input type="hidden" name="client_id" value={cliente} />}
        </Campo>
        <Campo rotulo="Tipo" nome="kind">
          {mensalidade ? (
            <>
              <input className="input" value="Mensalidade" readOnly />
              <input type="hidden" name="kind" value="mensalidade" />
            </>
          ) : (
            <Selecao id="kind" name="kind" valorInicial={cobranca?.kind ?? "avulsa"} opcoes={[{ valor: "avulsa", rotulo: "Avulsa", descricao: "Extra, ajuste, renovação" }, { valor: "implantacao", rotulo: "Implantação", descricao: "Criação do site" }]} />
          )}
        </Campo>
        <Campo rotulo="Descrição" nome="description" className="sm:col-span-2">
          <input id="description" name="description" required maxLength={120} defaultValue={cobranca?.description} className="input" placeholder="Ex.: Página nova de serviços" />
        </Campo>
        <Campo rotulo="Valor" nome="amount">
          <CampoDinheiro name="amount" required defaultValue={centavosParaCampo(cobranca?.amount_cents)} />
        </Campo>
        <Campo rotulo="Vencimento" nome="due_date">
          <input id="due_date" name="due_date" type="date" required defaultValue={cobranca?.due_date ?? somarDias(hojeISO(), 7)} className="input" />
        </Campo>
        <Campo rotulo="Site (opcional)" nome="site_id">
          <Selecao key={cliente} id="site_id" name="site_id" valorInicial={cobranca?.site_id ?? ""} rotulo="Site" opcoes={[{ valor: "", rotulo: "Nenhum em especial" }, ...doCliente.map((s) => ({ valor: s.id, rotulo: s.name }))]} />
        </Campo>
        <Campo rotulo="Observação (opcional)" nome="notes">
          <input id="notes" name="notes" maxLength={1000} defaultValue={cobranca?.notes} className="input" />
        </Campo>
        {!cobranca && (
          <div className="sm:col-span-2">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[14px]">
              <input type="checkbox" name="ja_pago" className="check" checked={jaPago} onChange={(e) => setJaPago(e.target.checked)} />
              Já recebi este valor
            </label>
            {jaPago && (
              <div className="aparece mt-3 grid gap-4 rounded-[var(--radius)] bg-surface-2 p-3 sm:grid-cols-2">
                <Campo rotulo="Data do pagamento" nome="paid_at">
                  <input id="paid_at" name="paid_at" type="date" defaultValue={hojeISO()} max={hojeISO()} className="input" />
                </Campo>
                <Campo rotulo="Forma" nome="payment_method">
                  <Selecao id="payment_method" name="payment_method" valorInicial="pix" rotulo="Forma de pagamento" opcoes={FORMAS.map((f) => ({ valor: f.id, rotulo: f.nome }))} />
                </Campo>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
        <BotaoEnviar>{cobranca ? "Salvar alterações" : "Criar cobrança"}</BotaoEnviar>
      </div>
    </Formulario>
  );
}
