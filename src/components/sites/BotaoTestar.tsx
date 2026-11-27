"use client";
import { useActionState } from "react";
import { testarSite } from "@/lib/actions/sites";
import { BotaoEnviar, Mensagem } from "../Formulario";
import { Icone } from "../Icone";

export function BotaoTestar({ id, compacto }: { id: string; compacto?: boolean }) {
  const [resposta, executar] = useActionState(async () => testarSite(id), undefined);
  return (
    <form action={executar} className={compacto ? "" : "space-y-3"}>
      <BotaoEnviar tipo="secondary" pendente="Testando..." className={compacto ? "btn-sm" : ""}>
        <Icone nome="atualizar" className="size-4" />
        Testar agora
      </BotaoEnviar>
      {!compacto && <Mensagem resposta={resposta} />}
      {compacto && resposta && <span className="sr-only" role="status">{resposta.ok ?? resposta.erro}</span>}
    </form>
  );
}
