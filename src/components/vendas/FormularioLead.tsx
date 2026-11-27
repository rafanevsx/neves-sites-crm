"use client";
import { salvarLead } from "@/lib/actions/vendas";
import { centavosParaCampo } from "@/lib/format";
import { ETAPAS, type Lead } from "@/lib/types";
import { BotaoEnviar, CampoDinheiro, Formulario } from "../Formulario";
import { Campo } from "../ui";
import { Selecao } from "../Selecao";

export function FormularioLead({ lead }: { lead?: Lead }) {
  return (
    <Formulario acao={salvarLead.bind(null, lead?.id ?? null)} className="card max-w-3xl p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo rotulo="Nome" nome="name">
          <input id="name" name="name" required maxLength={120} defaultValue={lead?.name} className="input" autoComplete="off" />
        </Campo>
        <Campo rotulo="Empresa ou profissão" nome="company">
          <input id="company" name="company" maxLength={120} defaultValue={lead?.company} className="input" autoComplete="off" />
        </Campo>
        <Campo rotulo="WhatsApp" nome="whatsapp">
          <input id="whatsapp" name="whatsapp" inputMode="tel" maxLength={20} defaultValue={lead?.whatsapp} className="input" autoComplete="off" />
        </Campo>
        <Campo rotulo="E-mail" nome="email">
          <input id="email" name="email" type="email" maxLength={160} defaultValue={lead?.email} className="input" autoComplete="off" />
        </Campo>
        <Campo rotulo="Valor da proposta" nome="value">
          <CampoDinheiro name="value" defaultValue={centavosParaCampo(lead?.value_cents || null)} />
        </Campo>
        <Campo rotulo="Etapa" nome="stage">
          <Selecao id="stage" name="stage" valorInicial={lead?.stage ?? "novo"} opcoes={ETAPAS.map((e) => ({ valor: e.id, rotulo: e.nome }))} />
        </Campo>
        <Campo rotulo="Próximo contato" nome="next_follow_up" dica="O painel lembra você no dia.">
          <input id="next_follow_up" name="next_follow_up" type="date" defaultValue={lead?.next_follow_up ?? ""} className="input" />
        </Campo>
        <Campo rotulo="De onde veio" nome="source">
          <input id="source" name="source" maxLength={60} defaultValue={lead?.source} className="input" list="origens" placeholder="Indicação, Instagram..." />
          <datalist id="origens">
            {["Indicação", "Instagram", "Google", "WhatsApp", "LinkedIn", "Prospecção ativa"].map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </Campo>
        <Campo rotulo="Anotações" nome="notes" className="sm:col-span-2">
          <textarea id="notes" name="notes" maxLength={4000} defaultValue={lead?.notes} className="input" placeholder="O que a pessoa precisa, o que foi conversado..." />
        </Campo>
      </div>
      <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
        <BotaoEnviar>{lead ? "Salvar alterações" : "Adicionar ao funil"}</BotaoEnviar>
      </div>
    </Formulario>
  );
}
