import Link from "next/link";
import { notFound } from "next/navigation";
import { NovaNota } from "@/components/clientes/NovaNota";
import { LinhaCobranca, type CobrancaComCliente } from "@/components/financeiro/LinhaCobranca";
import { Icone, IconeWhatsApp } from "@/components/Icone";
import { Aviso, Avatar, Cartao, LinkBotao, Selo, StatusSite, Vazio } from "@/components/ui";
import { excluirNota } from "@/lib/actions/clientes";
import { brl, dataCurta, dataHora, hojeISO, telefone } from "@/lib/format";
import { lerSettings } from "@/lib/marca";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import type { Cliente, Contrato, Site } from "@/lib/types";
import { linkWhatsApp } from "@/lib/whatsapp";
import { MenuAcoes } from "@/components/MenuAcoes";

export const metadata = { title: "Cliente" };

const STATUS = { ativo: ["bom", "Ativo"], pausado: ["atencao", "Pausado"], cancelado: ["neutro", "Cancelado"] } as const;
const STATUS_CONTRATO = { ativo: ["bom", "Ativa"], pausado: ["atencao", "Pausada"], encerrado: ["neutro", "Encerrada"] } as const;

export default async function ClientePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const { id } = await params;
  const { novo } = await searchParams;
  const { supabase } = await requireAdmin();
  const hoje = hojeISO();

  const [{ data: c }, sitesR, contratosR, cobrancasR, notasR, s] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("sites").select("*").eq("client_id", id).order("name"),
    supabase.from("contracts").select("*").eq("client_id", id).order("starts_on"),
    supabase.from("charges").select("*, clients(id, name, whatsapp, photo_url)").eq("client_id", id).order("due_date", { ascending: false }).limit(24),
    supabase.from("client_notes").select("id, body, created_at").eq("client_id", id).order("created_at", { ascending: false }).limit(50),
    lerSettings(),
  ]);
  if (!c) notFound();
  const cliente = c as Cliente;
  const sites = (sitesR.data ?? []) as Site[];
  const contratos = (contratosR.data ?? []) as Contrato[];
  const cobrancas = (cobrancasR.data ?? []) as CobrancaComCliente[];
  const notas = notasR.data ?? [];

  const pago = cobrancas.filter((x) => x.status === "pago").reduce((t, x) => t + x.amount_cents, 0);
  const atrasado = cobrancas.filter((x) => x.status === "pendente" && x.due_date < hoje).reduce((t, x) => t + x.amount_cents, 0);
  const mensal = contratos.filter((k) => k.status === "ativo").reduce((t, k) => t + k.amount_cents, 0);
  const wa = linkWhatsApp(cliente.whatsapp);

  // linha do tempo: anotações + acontecimentos (site entregue, pagamento recebido)
  type Evento = { chave: string; quando: string; texto: string; tipo: "nota" | "site" | "pago"; notaId?: string };
  const eventos: Evento[] = [
    ...notas.map((n) => ({ chave: n.id, quando: n.created_at, texto: n.body, tipo: "nota" as const, notaId: n.id })),
    ...sites.filter((x) => x.delivered_on).map((x) => ({ chave: `s${x.id}`, quando: `${x.delivered_on}T12:00:00`, texto: `Site entregue: ${x.name}`, tipo: "site" as const })),
    ...cobrancas.filter((x) => x.paid_at).slice(0, 6).map((x) => ({ chave: `p${x.id}`, quando: `${x.paid_at}T12:00:00`, texto: `Pagamento recebido: ${brl(x.amount_cents)} (${x.description})`, tipo: "pago" as const })),
  ].sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, 30);

  return (
    <>
      <Link href="/clientes" className="-ml-1 mb-3 inline-flex min-h-[32px] items-center gap-1 rounded-md px-1 text-[13px] text-ink-3 hover:text-ink">
        <Icone nome="voltar" className="size-4" />
        Clientes
      </Link>

      <header className="mb-6 flex flex-col gap-5 lg:mb-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar nome={cliente.name} foto={cliente.photo_url} tamanho={64} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-[24px] font-semibold tracking-[-0.02em] lg:text-[26px]">{cliente.name}</h1>
              <Selo tom={STATUS[cliente.status][0]}>{STATUS[cliente.status][1]}</Selo>
            </div>
            <p className="truncate text-[14.5px] text-ink-2">{[cliente.company, telefone(cliente.whatsapp), cliente.email].filter(Boolean).join(" · ") || "Sem contato cadastrado"}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {wa && (
            <LinkBotao href={wa} tipo="whatsapp" externo>
              <IconeWhatsApp className="size-[18px]" />
              WhatsApp
            </LinkBotao>
          )}
          <LinkBotao href={`/contratos?cliente=${id}`}>
            <Icone nome="contrato" />
            Gerar contrato
          </LinkBotao>
          <LinkBotao href={`/clientes/${id}/editar`}>
            <Icone nome="editar" />
            Editar
          </LinkBotao>
        </div>
      </header>

      {novo && (
        <div className="mb-5">
          <Aviso tom="bom" icone="check">
            Cliente criado a partir do funil. Agora cadastre o site e a mensalidade dele.
          </Aviso>
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { r: "Mensalidade", v: mensal ? brl(mensal) : "sem", tom: "" },
          { r: "Sites", v: String(sites.length), tom: "" },
          { r: "Já pagou", v: brl(pago), tom: "text-good" },
          { r: "Em atraso", v: brl(atrasado), tom: atrasado ? "text-bad" : "" },
        ].map((k) => (
          <div key={k.r} className="card px-4 py-3.5">
            <p className="text-[12.5px] text-ink-3">{k.r}</p>
            <p className={`num mt-1 text-[19px] font-semibold ${k.tom}`}>{k.v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <Cartao rotulo="Sites" icone="globo" extra={<p className="mt-1 text-[13px] text-ink-3">{sites.length ? "status da última checagem" : ""}</p>}>
            {sites.length === 0 ? (
              <Vazio compacto icone="globo" titulo="Nenhum site ainda" texto="Cadastre o site deste cliente para acompanhar se está no ar e quando o domínio vence." acao={<LinkBotao href={`/sites/novo?cliente=${id}`} tipo="primary">Cadastrar site</LinkBotao>} />
            ) : (
              <>
                <ul className="-mx-2 mt-3">
                  {sites.map((x) => (
                    <li key={x.id}>
                      <Link href={`/sites/${x.id}`} className="flex min-h-[56px] items-center gap-3 rounded-[10px] px-2 py-2 hover:bg-surface-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{x.name}</span>
                          <span className="block truncate text-[13px] text-ink-3">{x.url.replace(/^https?:\/\//, "")}</span>
                        </span>
                        {x.monitor ? <StatusSite status={x.last_status} /> : <Selo>Sem monitorar</Selo>}
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href={`/sites/novo?cliente=${id}`} className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-[13.5px] font-medium text-primary-text">
                  <Icone nome="mais" className="size-4" />
                  Adicionar site
                </Link>
              </>
            )}
          </Cartao>

          <Cartao rotulo="Mensalidade" icone="contrato" id="financeiro">
            {contratos.length === 0 ? (
              <Vazio compacto icone="contrato" titulo="Sem mensalidade" texto="Com a mensalidade cadastrada, a cobrança de cada mês é criada sozinha no dia certo." acao={<LinkBotao href={`/financeiro/mensalidades/nova?cliente=${id}`} tipo="primary">Criar mensalidade</LinkBotao>} />
            ) : (
              <>
                <ul className="mt-3 space-y-2">
                  {contratos.map((k) => (
                    <li key={k.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] bg-surface-2 px-3 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{k.description}</span>
                        <span className="block text-[13px] text-ink-3">
                          Todo dia {k.due_day} · desde {dataCurta(k.starts_on)}
                          {k.ends_on ? ` até ${dataCurta(k.ends_on)}` : ""}
                        </span>
                      </span>
                      <span className="num font-semibold">{brl(k.amount_cents)}</span>
                      <Selo tom={STATUS_CONTRATO[k.status][0]}>{STATUS_CONTRATO[k.status][1]}</Selo>
                      <Link href={`/financeiro/mensalidades/${k.id}`} className="btn btn-ghost btn-sm btn-icon" title="Editar mensalidade">
                        <Icone nome="editar" className="size-4" />
                        <span className="sr-only">Editar mensalidade</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href={`/financeiro/mensalidades/nova?cliente=${id}`} className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-[13.5px] font-medium text-primary-text">
                  <Icone nome="mais" className="size-4" />
                  Outra mensalidade
                </Link>
              </>
            )}
          </Cartao>

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
              <h2 className="text-[13.5px] font-medium text-ink-2">Cobranças</h2>
              <Link href={`/financeiro/nova?cliente=${id}`} className="btn btn-secondary btn-sm">
                <Icone nome="mais" className="size-4" />
                Cobrança avulsa
              </Link>
            </div>
            {cobrancas.length === 0 ? (
              <p className="px-5 pb-6 pt-2 text-[14px] text-ink-2">Nenhuma cobrança ainda.</p>
            ) : (
              <ul className="divide-line border-t border-line">
                {cobrancas.map((x) => (
                  <LinhaCobranca key={x.id} c={x} hoje={hoje} s={s} mostrarCliente={false} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-3">
          {cliente.notes && (
            <Cartao rotulo="Observações">
              <p className="mt-2 whitespace-pre-line text-[14px] text-ink-2">{cliente.notes}</p>
            </Cartao>
          )}
          <Cartao rotulo="Linha do tempo" icone="relogio">
            <div className="mt-3">
              <NovaNota clientId={id} />
            </div>
            {eventos.length === 0 ? (
              <p className="mt-4 text-[14px] text-ink-3">As anotações e os pagamentos aparecem aqui, do mais novo para o mais antigo.</p>
            ) : (
              <ol className="relative mt-5 space-y-4 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-line">
                {eventos.map((e) => (
                  <li key={e.chave} className="relative pl-6 pr-10">
                    <span className={`absolute left-0 top-1.5 size-[11px] rounded-full ring-4 ring-surface ${e.tipo === "pago" ? "bg-good" : e.tipo === "site" ? "bg-primary" : "bg-line-2"}`} aria-hidden="true" />
                    <p className="text-[12px] text-ink-3">{e.tipo === "nota" ? dataHora(e.quando) : dataCurta(e.quando)}</p>
                    <p className={`mt-0.5 whitespace-pre-line text-[14px] ${e.tipo === "nota" ? "" : "text-ink-2"}`}>{e.texto}</p>
                    {e.notaId && (
                      <div className="absolute right-0 top-0">
                        <MenuAcoes rotulo="Opções da anotação" titulo="Anotação" itens={[{ rotulo: "Apagar anotação", icone: "lixo", perigo: true, confirmar: "Apagar esta anotação?", textoConfirmar: "Sim, apagar", acao: excluirNota.bind(null, e.notaId) }]} />
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Cartao>
        </div>
      </div>
    </>
  );
}
