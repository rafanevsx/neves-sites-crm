"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icone } from "./Icone";

/** Resposta padrão das server actions do painel. */
export type Resposta = { erro?: string; ok?: string; campo?: string } | undefined;
export type Acao = (anterior: Resposta, dados: FormData) => Promise<Resposta>;

export function BotaoEnviar({ children, pendente = "Salvando...", tipo = "primary", className = "", name, value }: { children: React.ReactNode; pendente?: string; tipo?: "primary" | "secondary" | "ghost" | "danger" | "whatsapp"; className?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending} aria-disabled={pending} className={`btn btn-${tipo} ${className}`}>
      {pending ? (
        <>
          <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />
          {pendente}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function Mensagem({ resposta }: { resposta: Resposta }) {
  if (!resposta || (!resposta.erro && !resposta.ok)) return null;
  const erro = !!resposta.erro;
  return (
    <p role={erro ? "alert" : "status"} className={`aparece flex items-start gap-2 rounded-[var(--radius)] px-3 py-2.5 text-[14px] ${erro ? "bg-bad-bg text-bad" : "bg-good-bg text-good"}`}>
      <Icone nome={erro ? "alerta" : "check"} className="mt-0.5 size-4 shrink-0" />
      {resposta.erro ?? resposta.ok}
    </p>
  );
}

/**
 * Formulário ligado a uma server action. Mostra erro/sucesso e trava o botão enquanto envia.
 * Se a action fizer redirect(), a página muda sozinha.
 */
export function Formulario({ acao, children, className = "", limparAoSalvar = false, id }: { acao: Acao; children: React.ReactNode; className?: string; limparAoSalvar?: boolean; id?: string }) {
  const [resposta, executar] = useActionState(acao, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (limparAoSalvar && resposta?.ok) ref.current?.reset();
  }, [resposta, limparAoSalvar]);
  return (
    <form ref={ref} action={executar} className={className} id={id} noValidate={false}>
      {children}
      <div className="empty:hidden [&>*]:mt-4">
        <Mensagem resposta={resposta} />
      </div>
    </form>
  );
}

/** Botão com confirmação em dois passos (para excluir). Sem janela modal: confirma no próprio lugar. */
export function BotaoConfirmar({ acao, texto, confirmar = "Confirmar", pergunta, tipo = "ghost", icone = "lixo", className = "" }: { acao: () => Promise<Resposta>; texto: string; confirmar?: string; pergunta: string; tipo?: "ghost" | "secondary" | "danger"; icone?: "lixo" | "x" | "pausa"; className?: string }) {
  const [aberto, setAberto] = useState(false);
  const [resposta, executar] = useActionState(async () => acao(), undefined);
  if (!aberto)
    return (
      <button type="button" onClick={() => setAberto(true)} className={`btn btn-${tipo} btn-sm ${className}`}>
        <Icone nome={icone} />
        {texto}
      </button>
    );
  return (
    <form action={executar} className="aparece flex flex-wrap items-center gap-2 rounded-[var(--radius)] bg-bad-bg px-3 py-2 text-[13.5px] text-bad">
      <span className="min-w-0 flex-1">{resposta?.erro ?? pergunta}</span>
      <BotaoEnviar tipo="danger" pendente="Aguarde..." className="btn-sm">
        {confirmar}
      </BotaoEnviar>
      <button type="button" onClick={() => setAberto(false)} className="btn btn-secondary btn-sm">
        Cancelar
      </button>
    </form>
  );
}

/** Campo de dinheiro: aceita "1.500,00", "1500" ou "89,9". O servidor converte para centavos. */
export function CampoDinheiro({ name, defaultValue, required, id, placeholder = "0,00" }: { name: string; defaultValue?: string; required?: boolean; id?: string; placeholder?: string }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[14px] text-ink-3">R$</span>
      <input id={id ?? name} name={name} defaultValue={defaultValue} required={required} inputMode="decimal" autoComplete="off" placeholder={placeholder} className="input num pl-10" pattern="[0-9.,\s]*" />
    </div>
  );
}
