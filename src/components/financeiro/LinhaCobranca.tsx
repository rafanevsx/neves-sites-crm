import Link from "next/link";
import { brl, dataCurta, prazoRelativo } from "@/lib/format";
import { FORMAS, situacao as calcSituacao, TIPOS_COBRANCA, type Cobranca, type Settings } from "@/lib/types";
import { linkWhatsApp, mensagemCobranca } from "@/lib/whatsapp";
import { Avatar, Selo } from "../ui";
import { AcoesCobranca } from "./AcoesCobranca";

export type CobrancaComCliente = Cobranca & { clients: { id: string; name: string; whatsapp: string; photo_url: string | null } | null };

const SELO = {
  pendente: { tom: "neutro", nome: "Pendente" },
  atrasado: { tom: "ruim", nome: "Atrasado" },
  pago: { tom: "bom", nome: "Pago" },
  cancelada: { tom: "neutro", nome: "Cancelada" },
} as const;

export function LinhaCobranca({ c, hoje, s, mostrarCliente = true }: { c: CobrancaComCliente; hoje: string; s: Pick<Settings, "charge_template" | "pix_key" | "company_name">; mostrarCliente?: boolean }) {
  const sit = calcSituacao(c, hoje);
  const aberta = sit === "pendente" || sit === "atrasado";
  const wa = c.clients?.whatsapp ? linkWhatsApp(c.clients.whatsapp, mensagemCobranca(c, c.clients.name, s)) : null;
  const forma = FORMAS.find((f) => f.id === c.payment_method)?.nome;
  const detalhe =
    sit === "pago"
      ? `Pago em ${dataCurta(c.paid_at)}${forma ? ` · ${forma}` : ""}`
      : sit === "cancelada"
        ? `Vencia em ${dataCurta(c.due_date)}`
        : `${sit === "atrasado" ? "Venceu" : "Vence"} ${prazoRelativo(c.due_date, hoje)} · ${dataCurta(c.due_date)}`;

  return (
    <li data-entra className={`grid gap-3 px-4 py-3.5 sm:px-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-start ${sit === "cancelada" ? "opacity-60" : ""}`}>
      <div className="flex min-w-0 flex-wrap items-start gap-x-3 max-md:gap-y-0">
        {mostrarCliente && c.clients && <Avatar nome={c.clients.name} foto={c.clients.photo_url} tamanho={36} className="mt-0.5" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {mostrarCliente && c.clients ? (
              <Link href={`/clientes/${c.clients.id}`} className="-my-2.5 truncate py-2.5 font-medium hover:underline">
                {c.clients.name}
              </Link>
            ) : (
              <span className="truncate font-medium">{c.description}</span>
            )}
            <Selo tom={SELO[sit].tom}>{SELO[sit].nome}</Selo>
            {c.kind !== "mensalidade" && <Selo tom="destaque">{TIPOS_COBRANCA[c.kind]}</Selo>}
          </div>
          <p className="mt-0.5 truncate text-[13px] text-ink-3">
            {mostrarCliente ? `${c.description} · ` : ""}
            <span className={sit === "atrasado" ? "text-bad" : ""}>{detalhe}</span>
          </p>
        </div>
        <p className={`num shrink-0 pt-0.5 text-[15px] font-semibold ${sit === "pago" ? "text-good" : sit === "atrasado" ? "text-bad" : ""}`}>{brl(c.amount_cents)}</p>
        {/* celular: cobrança fechada mostra o menu na mesma linha do valor */}
        {!aberta && <AcoesCobranca id={c.id} situacao={sit} linkWhatsApp={wa} hoje={hoje} className="contents md:hidden" />}
      </div>
      <div className={`md:w-[290px] ${aberta ? "" : "max-md:hidden"}`}>
        <AcoesCobranca id={c.id} situacao={sit} linkWhatsApp={wa} hoje={hoje} />
      </div>
    </li>
  );
}
