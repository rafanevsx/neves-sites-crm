/**
 * Prévia de como o cliente recebe a mensagem no WhatsApp: cabeçalho, papel de parede, balão enviado
 * com hora e dois tiques azuis, e a barra de digitar (só enfeite). Cores reais do WhatsApp em --wa-*
 * (globals.css), trocando junto com o tema do painel.
 */
export type Trecho = { texto: string; variavel?: boolean };

const iniciais = (nome: string) =>
  nome
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";

function Tiques() {
  return (
    <svg className="wa-check" width="16" height="11" viewBox="0 0 16 11" fill="none" aria-hidden="true">
      <path d="M11.07.65 4.6 7.42 1.92 4.81.84 5.93l3.77 3.66L12.2 1.76z" fill="currentColor" />
      <path d="m15.16.65-6.47 6.77-.7-.68-1.08 1.11 1.8 1.75 7.6-7.84z" fill="currentColor" />
    </svg>
  );
}

/** Só o balão (para usar dentro de outros cartões). */
export function BalaoWhatsApp({ trechos, texto, hora = "14:32", className = "" }: { trechos?: Trecho[]; texto?: string; hora?: string; className?: string }) {
  const partes = trechos ?? [{ texto: texto ?? "" }];
  return (
    <div className={`wa-balao ${className}`}>
      <span className="whitespace-pre-line">
        {partes.map((t, i) => (t.variavel ? <b key={i}>{t.texto}</b> : <span key={i}>{t.texto}</span>))}
      </span>
      <span className="wa-meta">
        {hora}
        <Tiques />
        <span className="sr-only">enviada e lida</span>
      </span>
    </div>
  );
}

/** A conversa inteira, como na tela do celular. */
export function ConversaWhatsApp({ contato, trechos, hora = "14:32" }: { contato: string; trechos: Trecho[]; hora?: string }) {
  return (
    <figure className="wa-tela" aria-label={`Prévia da mensagem no WhatsApp de ${contato}`}>
      <div className="wa-topo">
        <span className="wa-avatar" aria-hidden="true">
          {iniciais(contato)}
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[15px] font-medium">{contato}</p>
          <p className="wa-sub">online</p>
        </div>
      </div>
      <div className="wa-parede">
        <span className="wa-dia" aria-hidden="true">
          Hoje
        </span>
        <BalaoWhatsApp trechos={trechos} hora={hora} />
      </div>
      <div className="wa-entrada" aria-hidden="true">
        <div className="wa-campo">Mensagem</div>
        <span className="wa-enviar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12z" />
          </svg>
        </span>
      </div>
    </figure>
  );
}
