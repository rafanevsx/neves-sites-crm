"use client";
import { useActionState } from "react";
import { converterLead } from "@/lib/actions/vendas";
import { BotaoEnviar } from "../Formulario";
import { Icone } from "../Icone";

export function BotaoConverter({ id, compacto }: { id: string; compacto?: boolean }) {
  const [resposta, executar] = useActionState(async () => converterLead(id), undefined);
  return (
    <form action={executar} className={`flex flex-col gap-1 ${compacto ? "" : "items-end"}`}>
      <BotaoEnviar pendente="Convertendo..." className={compacto ? "btn-sm w-full" : ""}>
        <Icone nome="usuario" />
        Converter em cliente
      </BotaoEnviar>
      {resposta?.erro && (
        <span role="alert" className="text-[13px] text-bad">
          {resposta.erro}
        </span>
      )}
    </form>
  );
}
