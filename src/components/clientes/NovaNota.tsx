"use client";
import { adicionarNota } from "@/lib/actions/clientes";
import { BotaoEnviar, Formulario } from "../Formulario";

export function NovaNota({ clientId }: { clientId: string }) {
  return (
    <Formulario acao={adicionarNota.bind(null, clientId)} limparAoSalvar>
      <label htmlFor="nota" className="sr-only">
        Nova anotação
      </label>
      <textarea id="nota" name="body" required maxLength={4000} rows={3} className="input" placeholder="Anote uma ligação, um pedido, algo combinado..." />
      <div className="mt-2 flex justify-end">
        <BotaoEnviar tipo="secondary" className="btn-sm">
          Salvar anotação
        </BotaoEnviar>
      </div>
    </Formulario>
  );
}
