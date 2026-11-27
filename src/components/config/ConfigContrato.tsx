"use client";
/** Configurações > Dados para contratos: o CONTRATADO (você). Preenche o gerador de contrato. */
import { useState } from "react";
import { salvarDadosContratado } from "@/lib/actions/contratos";
import { mascararDocumento, type Pessoa } from "@/lib/contrato/modelo";
import type { Settings } from "@/lib/types";
import { BotaoEnviar, Formulario } from "../Formulario";
import { Icone } from "../Icone";
import { Campo } from "../ui";

export function ConfigContrato({ s }: { s: Settings }) {
  const [tipo, setTipo] = useState<Pessoa>(s.business_person_type);
  const [doc, setDoc] = useState(mascararDocumento(s.business_person_type, s.business_document));
  return (
    <section id="contrato" className="card min-w-0 scroll-mt-24 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-surface-2 text-ink-2 ring-1 ring-inset ring-line">
          <Icone nome="contrato" className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold">Dados para contratos</h2>
          <p className="mt-0.5 text-[14px] text-ink-2">Você é o CONTRATADO. Preencha uma vez e o gerador de contrato já vem com tudo.</p>
        </div>
      </div>
      <Formulario acao={salvarDadosContratado} className="mt-5 border-t border-line pt-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="sm:col-span-2">
            <legend className="label">Você assina como</legend>
            <div className="inline-flex rounded-[10px] bg-surface-2 p-1 ring-1 ring-inset ring-line">
              {(["pf", "pj"] as const).map((t) => (
                <label key={t} className="cursor-pointer">
                  <input
                    type="radio"
                    name="business_person_type"
                    value={t}
                    checked={tipo === t}
                    onChange={() => {
                      setTipo(t);
                      setDoc((d) => mascararDocumento(t, d));
                    }}
                    className="peer sr-only"
                  />
                  <span className="block min-h-[36px] rounded-[8px] px-3 py-1.5 text-[13.5px] font-medium text-ink-3 transition-colors peer-checked:bg-surface peer-checked:text-ink peer-checked:shadow-[0_1px_2px_rgb(0_0_0/0.08)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--brand)]">
                    {t === "pf" ? "Pessoa física (CPF)" : "Empresa (CNPJ)"}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <Campo rotulo={tipo === "pj" ? "CNPJ" : "CPF"} nome="business_document">
            <input id="business_document" name="business_document" inputMode="numeric" autoComplete="off" value={doc} onChange={(e) => setDoc(mascararDocumento(tipo, e.target.value))} placeholder={tipo === "pj" ? "00.000.000/0000-00" : "000.000.000-00"} className="input num" />
          </Campo>
          <Campo rotulo="E-mail para contratos" nome="business_email">
            <input id="business_email" name="business_email" type="email" maxLength={160} defaultValue={s.business_email} className="input" autoComplete="email" />
          </Campo>
          <Campo rotulo="Endereço completo" nome="business_address" className="sm:col-span-2" dica="Rua, número, bairro, cidade e UF.">
            <input id="business_address" name="business_address" maxLength={300} defaultValue={s.business_address} className="input" autoComplete="street-address" />
          </Campo>
          <Campo rotulo="Cidade/UF" nome="business_city" dica="Usada no foro e no local de assinatura. Ex.: Porto Alegre/RS">
            <input id="business_city" name="business_city" maxLength={80} defaultValue={s.business_city} className="input" />
          </Campo>
        </div>
        <div className="mt-4">
          <BotaoEnviar tipo="secondary" className="sm:w-auto">
            Salvar dados
          </BotaoEnviar>
        </div>
      </Formulario>
    </section>
  );
}
