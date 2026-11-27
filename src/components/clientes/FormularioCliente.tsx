"use client";
import { salvarCliente } from "@/lib/actions/clientes";
import type { Cliente } from "@/lib/types";
import { BotaoEnviar, Formulario } from "../Formulario";
import { UploadImagem } from "../UploadImagem";
import { Campo } from "../ui";
import { Selecao } from "../Selecao";

export function FormularioCliente({ cliente }: { cliente?: Cliente }) {
  return (
    <Formulario acao={salvarCliente.bind(null, cliente?.id ?? null)} className="card max-w-3xl p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo rotulo="Nome do cliente" nome="name">
          <input id="name" name="name" required maxLength={120} defaultValue={cliente?.name} className="input" autoComplete="off" placeholder="Ex.: Ana Souza" />
        </Campo>
        <Campo rotulo="Empresa" nome="company">
          <input id="company" name="company" maxLength={120} defaultValue={cliente?.company} className="input" autoComplete="off" placeholder="Ex.: Padaria da Ana" />
        </Campo>
        <Campo rotulo="WhatsApp" nome="whatsapp" dica="Com DDD. Ex.: (11) 98765-4321">
          <input id="whatsapp" name="whatsapp" inputMode="tel" maxLength={20} defaultValue={cliente?.whatsapp} className="input" autoComplete="off" />
        </Campo>
        <Campo rotulo="E-mail" nome="email">
          <input id="email" name="email" type="email" maxLength={160} defaultValue={cliente?.email} className="input" autoComplete="off" />
        </Campo>
        <Campo rotulo="CPF ou CNPJ (opcional)" nome="document">
          <input id="document" name="document" maxLength={30} defaultValue={cliente?.document} className="input" autoComplete="off" />
        </Campo>
        <Campo rotulo="Situação" nome="status" dica="Pausado e cancelado não geram mensalidade nova.">
          <Selecao id="status" name="status" valorInicial={cliente?.status ?? "ativo"} opcoes={[{ valor: "ativo", rotulo: "Ativo", marcador: "var(--good)" }, { valor: "pausado", rotulo: "Pausado", descricao: "Não gera mensalidade nova", marcador: "var(--warn)" }, { valor: "cancelado", rotulo: "Cancelado", descricao: "Sai das listas e não gera cobrança", marcador: "var(--bad)" }]} />
        </Campo>
        <fieldset className="grid gap-5 border-t border-line pt-5 sm:col-span-2 sm:grid-cols-2">
          <legend className="float-left mb-1 w-full text-[14px] font-semibold sm:col-span-2">
            Para o contrato <span className="font-normal text-ink-3">(opcional, preenche o gerador de contrato)</span>
          </legend>
          <Campo rotulo="Pessoa" nome="person_type">
            <Selecao id="person_type" name="person_type" valorInicial={cliente?.person_type ?? "pf"} opcoes={[{ valor: "pf", rotulo: "Pessoa física (CPF)" }, { valor: "pj", rotulo: "Empresa (CNPJ)" }]} />
          </Campo>
          <Campo rotulo="Representante (empresa)" nome="representative" dica="Quem assina pela empresa. Ex.: Ana Souza, sócia.">
            <input id="representative" name="representative" maxLength={160} defaultValue={cliente?.representative} className="input" autoComplete="off" />
          </Campo>
          <Campo rotulo="Endereço completo" nome="address" className="sm:col-span-2" dica="Rua, número, bairro, cidade e UF.">
            <input id="address" name="address" maxLength={300} defaultValue={cliente?.address} className="input" autoComplete="off" />
          </Campo>
        </fieldset>
        <Campo rotulo="Observações" nome="notes" className="sm:col-span-2">
          <textarea id="notes" name="notes" maxLength={4000} defaultValue={cliente?.notes} className="input" placeholder="Como prefere ser contatado, o que foi combinado..." />
        </Campo>
        <div className="sm:col-span-2">
          <UploadImagem nome="photo_url" pasta="clientes" valorInicial={cliente?.photo_url ?? null} rotulo="Foto ou logo (opcional)" dica="JPG, PNG ou WebP. Reduzimos para 512 px antes de enviar." />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
        <BotaoEnviar>{cliente ? "Salvar alterações" : "Cadastrar cliente"}</BotaoEnviar>
      </div>
    </Formulario>
  );
}
