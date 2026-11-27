import Link from "next/link";
import { LinhaCobranca, type CobrancaComCliente } from "@/components/financeiro/LinhaCobranca";
import { BarrasDuplas, GraficoLinha } from "@/components/graficos/kit";
import { Icone } from "@/components/Icone";
import { Abas, Avatar, Cartao, LinkBotao, Numero, Selo, Vazio } from "@/components/ui";
import { brl, brlCurto, brlRedondo, dataCurta, diaSemana, fimMes, hojeISO, inicioMes, mesAno, mesCurto, parteData, plural, somarMeses } from "@/lib/format";
import { lerSettings } from "@/lib/marca";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import { situacao, type Contrato } from "@/lib/types";

export const metadata = { title: "Financeiro" };

const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export default async function FinanceiroPage({ searchParams }: { searchParams: Promise<{ mes?: string; ver?: string; status?: string }> }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const hoje = hojeISO();
  const mes = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? `${sp.mes}-01` : inicioMes(hoje);
  const ver = ["lista", "agenda", "mensalidades"].includes(sp.ver ?? "") ? sp.ver! : "lista";
  const status = ["todos", "pendente", "atrasado", "pago"].includes(sp.status ?? "") ? sp.status! : "todos";
  const ini = mes;
  const fim = fimMes(mes);

  const [s, doMesR, atrasadasR, pagosMesR, fluxoR, mrrR, contratosR] = await Promise.all([
    lerSettings(),
    supabase.from("charges").select("*, clients(id, name, whatsapp, photo_url)").gte("due_date", ini).lte("due_date", fim).order("due_date").order("created_at"),
    supabase.from("charges").select("*, clients(id, name, whatsapp, photo_url)").eq("status", "pendente").lt("due_date", hoje).order("due_date"),
    supabase.from("charges").select("amount_cents").eq("status", "pago").gte("paid_at", ini).lte("paid_at", fim),
    ver === "lista" ? supabase.rpc("fluxo_caixa", { p_antes: 5, p_depois: 1 }) : Promise.resolve({ data: [] }),
    ver === "lista" ? supabase.rpc("mrr_mensal", { p_meses: 12 }) : Promise.resolve({ data: [] }),
    ver === "mensalidades" ? supabase.from("contracts").select("*, clients(id, name, photo_url, status), sites(name)").order("due_day") : Promise.resolve({ data: [] }),
  ]);
  const doMes = (doMesR.data ?? []) as CobrancaComCliente[];
  const fluxo = (fluxoR.data ?? []) as { mes: string; previsto_cents: number; recebido_cents: number }[];
  const mrr = (mrrR.data ?? []) as { mes: string; mrr_cents: number; mensalidades: number }[];
  const atrasadas = (atrasadasR.data ?? []) as CobrancaComCliente[];
  const validas = doMes.filter((c) => c.status !== "cancelada");
  const totalMes = validas.reduce((t, c) => t + c.amount_cents, 0);
  const recebido = (pagosMesR.data ?? []).reduce((t, c) => t + c.amount_cents, 0);
  const aReceber = validas.filter((c) => c.status === "pendente").reduce((t, c) => t + c.amount_cents, 0);
  const totalAtraso = atrasadas.reduce((t, c) => t + c.amount_cents, 0);

  const q = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ ...(mes !== inicioMes(hoje) ? { mes: mes.slice(0, 7) } : {}), ...(ver !== "lista" ? { ver } : {}), ...(status !== "todos" ? { status } : {}), ...extra });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    const t = p.toString();
    return `/financeiro${t ? `?${t}` : ""}`;
  };

  const lista = status === "atrasado" ? atrasadas : doMes.filter((c) => status === "todos" || situacao(c, hoje) === status);

  return (
    <>
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] lg:text-[28px]">Financeiro</h1>
          <p className="mt-1 text-[14.5px] text-ink-2">Mensalidades geradas todo mês, cobranças avulsas e o que já entrou.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkBotao href="/financeiro/mensalidades/nova">
            <Icone nome="mais" />
            Mensalidade
          </LinkBotao>
          <LinkBotao href="/financeiro/nova" tipo="primary">
            <Icone nome="mais" />
            Cobrança avulsa
          </LinkBotao>
        </div>
      </header>

      {/* mês */}
      {ver !== "mensalidades" && (
        <div className="mb-4 flex items-center gap-2">
          <Link href={q({ mes: somarMeses(mes, -1).slice(0, 7) })} className="btn btn-secondary btn-icon" aria-label="Mês anterior" scroll={false}>
            <Icone nome="chevronEsq" />
          </Link>
          <h2 className="min-w-[180px] text-center text-[17px] font-semibold first-letter:uppercase">{mesAno(mes)}</h2>
          <Link href={q({ mes: somarMeses(mes, 1).slice(0, 7) })} className="btn btn-secondary btn-icon" aria-label="Próximo mês" scroll={false}>
            <Icone nome="chevron" />
          </Link>
          {mes !== inicioMes(hoje) && (
            <Link href={q({ mes: "" })} className="btn btn-ghost btn-sm" scroll={false}>
              Voltar para hoje
            </Link>
          )}
        </div>
      )}

      {ver !== "mensalidades" && (
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Cartao rotulo="Total do mês" icone="recibo">
            <Numero className="mt-2" tamanho="m">
              {brlRedondo(totalMes)}
            </Numero>
            <p className="mt-1.5 text-[12.5px] text-ink-3">{plural(validas.length, "cobrança", "cobranças")}</p>
          </Cartao>
          <Cartao rotulo="Recebido no mês" icone="cofre">
            <Numero className="mt-2" tamanho="m" tom={recebido ? "bom" : undefined}>
              {brlRedondo(recebido)}
            </Numero>
            <p className="mt-1.5 text-[12.5px] text-ink-3">pela data do pagamento</p>
          </Cartao>
          <Cartao rotulo="Falta receber" icone="carteira">
            <Numero className="mt-2" tamanho="m">
              {brlRedondo(aReceber)}
            </Numero>
            <p className="mt-1.5 text-[12.5px] text-ink-3">com vencimento no mês</p>
          </Cartao>
          <Cartao rotulo="Em atraso (geral)" icone="ampulheta" href={q({ status: "atrasado", ver: "" })}>
            <Numero className="mt-2" tamanho="m" tom={totalAtraso ? "ruim" : undefined}>
              {brlRedondo(totalAtraso)}
            </Numero>
            <p className="mt-1.5 text-[12.5px] text-ink-3">{atrasadas.length ? plural(atrasadas.length, "cobrança", "cobranças") : "nada atrasado"}</p>
          </Cartao>
        </div>
      )}

      {ver === "lista" && (fluxo.some((f) => Number(f.previsto_cents) + Number(f.recebido_cents) > 0) || mrr.some((m) => Number(m.mrr_cents) > 0)) && (
        <div className="mb-5 grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Cartao rotulo="Fluxo de caixa" icone="moedas" extra={<p className="mt-1 text-[13px] text-ink-3">previsto pelos vencimentos x o que entrou de fato</p>}>
            <div className="mt-5">
              <BarrasDuplas
                titulo="Fluxo de caixa por mês"
                nomeA="Previsto"
                nomeB="Recebido"
                eixo="brl"
                altura={170}
                pares={fluxo.map((f) => ({ rotulo: mesCurto(f.mes), a: Number(f.previsto_cents), b: Number(f.recebido_cents), textoA: brl(Number(f.previsto_cents)), textoB: brl(Number(f.recebido_cents)), destaque: f.mes === inicioMes(hoje) }))}
              />
            </div>
          </Cartao>
          <Cartao rotulo="Receita recorrente (MRR)" icone="grafico" extra={<p className="mt-1 text-[13px] text-ink-3">soma das mensalidades valendo no fim de cada mês</p>}>
            <div className="mt-5">
              <GraficoLinha
                titulo="Evolução da receita recorrente"
                eixo="brl"
                altura={170}
                pontos={mrr.map((m) => ({ rotulo: mesAno(m.mes), valor: Number(m.mrr_cents), texto: brl(Number(m.mrr_cents)), detalhe: `${m.mensalidades} mensalidades` }))}
                rotulosEixoX={mrr.length ? [mesCurto(mrr[0].mes), mesCurto(mrr[Math.floor(mrr.length / 2)].mes), mesCurto(mrr[mrr.length - 1].mes)] : []}
              />
            </div>
          </Cartao>
        </div>
      )}

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Abas
          rotulo="Visualização"
          itens={[
            { href: q({ ver: "" }), nome: "Cobranças", ativo: ver === "lista" },
            { href: q({ ver: "agenda", status: "" }), nome: "Agenda", ativo: ver === "agenda" },
            { href: q({ ver: "mensalidades", status: "" }), nome: "Mensalidades", ativo: ver === "mensalidades" },
          ]}
        />
        {ver === "lista" && (
          <Abas
            rotulo="Filtrar cobranças"
            itens={[
              { href: q({ status: "" }), nome: "Todas", ativo: status === "todos" },
              { href: q({ status: "pendente" }), nome: "Pendentes", ativo: status === "pendente" },
              { href: q({ status: "atrasado" }), nome: "Atrasadas", n: atrasadas.length, ativo: status === "atrasado" },
              { href: q({ status: "pago" }), nome: "Pagas", ativo: status === "pago" },
            ]}
          />
        )}
      </div>

      {ver === "lista" &&
        (lista.length === 0 ? (
          <div className="card">
            {status === "atrasado" ? (
              <Vazio compacto icone="check" titulo="Nada atrasado" texto="Todos os clientes estão em dia. Bom trabalho." />
            ) : doMes.length === 0 ? (
              <Vazio
                icone="recibo"
                titulo="Nenhuma cobrança neste mês"
                texto="As mensalidades geram a cobrança de cada mês sozinhas. Para um valor extra, crie uma cobrança avulsa."
                acao={
                  <>
                    <LinkBotao href="/financeiro/mensalidades/nova" tipo="primary">
                      Criar mensalidade
                    </LinkBotao>
                    <LinkBotao href="/financeiro/nova">Cobrança avulsa</LinkBotao>
                  </>
                }
              />
            ) : (
              <Vazio compacto icone="lupa" titulo="Nada com este filtro" texto="Troque o filtro acima para ver as outras cobranças do mês." />
            )}
          </div>
        ) : (
          <ul className="card divide-line overflow-hidden">
            {lista.map((c) => (
              <LinhaCobranca key={c.id} c={c} hoje={hoje} s={s} />
            ))}
          </ul>
        ))}

      {ver === "agenda" && <Agenda mes={mes} hoje={hoje} cobrancas={doMes.filter((c) => c.status !== "cancelada")} />}

      {ver === "mensalidades" && <Mensalidades contratos={(contratosR.data ?? []) as unknown as (Contrato & { clients: { id: string; name: string; photo_url: string | null; status: string } | null; sites: { name: string } | null })[]} />}
    </>
  );
}

function Agenda({ mes, hoje, cobrancas }: { mes: string; hoje: string; cobrancas: CobrancaComCliente[] }) {
  const { ano, mes: m } = parteData(mes);
  const primeiroDiaSemana = new Date(Date.UTC(ano, m - 1, 1)).getUTCDay();
  const totalDias = parteData(fimMes(mes)).dia;
  const porDia = new Map<number, CobrancaComCliente[]>();
  for (const c of cobrancas) {
    const d = parteData(c.due_date).dia;
    porDia.set(d, [...(porDia.get(d) ?? []), c]);
  }
  const celulas = [...Array(primeiroDiaSemana).fill(null), ...Array.from({ length: totalDias }, (_, i) => i + 1)];

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className="card p-3 sm:p-5" aria-label={`Calendário de ${mesAno(mes)}`}>
        <div className="grid grid-cols-7 gap-1 text-center text-[11.5px] font-medium text-ink-3">
          {SEMANA.map((d) => (
            <span key={d} className="py-1">
              {d}
            </span>
          ))}
        </div>
        <ol className="mt-1 grid grid-cols-7 gap-1">
          {celulas.map((d, i) => {
            if (d == null) return <li key={`v${i}`} aria-hidden="true" />;
            const iso = `${mes.slice(0, 8)}${String(d).padStart(2, "0")}`;
            const itens = porDia.get(d) ?? [];
            const total = itens.reduce((t, c) => t + c.amount_cents, 0);
            const temAtraso = itens.some((c) => situacao(c, hoje) === "atrasado");
            const tudoPago = itens.length > 0 && itens.every((c) => c.status === "pago");
            const ehHoje = iso === hoje;
            return (
              <li key={d}>
                <a
                  href={itens.length ? `#dia-${d}` : undefined}
                  className={`flex aspect-square min-h-[44px] flex-col justify-between rounded-[9px] p-1.5 text-left sm:aspect-[5/4] sm:p-2 ${itens.length ? "bg-surface-2 hover:bg-primary-soft" : ""} ${ehHoje ? "ring-2 ring-primary" : ""}`}
                  aria-label={itens.length ? `Dia ${d}: ${brl(total)} em ${itens.length} cobranças` : `Dia ${d}`}
                >
                  <span className={`num text-[12px] ${ehHoje ? "font-semibold text-primary-text" : "text-ink-3"}`}>{d}</span>
                  {itens.length > 0 && (
                    <span className="flex items-center gap-1">
                      <span className={`size-1.5 shrink-0 rounded-full ${temAtraso ? "bg-bad" : tudoPago ? "bg-good" : "bg-primary"}`} aria-hidden="true" />
                      <span className="num hidden truncate text-[11.5px] font-medium sm:inline">{brlCurto(total)}</span>
                      <span className="num text-[11px] font-medium sm:hidden">{itens.length}</span>
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ol>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
          <li className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-primary" aria-hidden="true" />A receber
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-good" aria-hidden="true" />
            Tudo pago
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-bad" aria-hidden="true" />
            Tem atraso
          </li>
        </ul>
      </section>

      <section className="card p-5" aria-label="Recebimentos por dia">
        <h2 className="text-[13.5px] font-medium text-ink-2">Dia a dia</h2>
        {porDia.size === 0 ? (
          <p className="mt-4 text-[14px] text-ink-2">Nenhuma cobrança neste mês.</p>
        ) : (
          <ol className="mt-3 space-y-4">
            {[...porDia.entries()]
              .sort((a, b) => a[0] - b[0])
              .map(([d, itens]) => {
                const iso = `${mes.slice(0, 8)}${String(d).padStart(2, "0")}`;
                return (
                  <li key={d} id={`dia-${d}`} className="scroll-mt-24">
                    <p className="text-[13px] font-semibold">
                      Dia {d} <span className="font-normal text-ink-3">· {diaSemana(iso)} · {brl(itens.reduce((t, c) => t + c.amount_cents, 0))}</span>
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {itens.map((c) => {
                        const sit = situacao(c, hoje);
                        return (
                          <li key={c.id} className="flex items-center gap-2 text-[14px]">
                            <span className="num w-[92px] shrink-0 font-medium">{brl(c.amount_cents)}</span>
                            <Link href={`/clientes/${c.client_id}`} className="-my-2.5 min-w-0 flex-1 truncate py-2.5 text-ink-2 hover:text-ink hover:underline">
                              {c.clients?.name}
                            </Link>
                            <Selo tom={sit === "pago" ? "bom" : sit === "atrasado" ? "ruim" : "neutro"}>{sit === "pago" ? "Pago" : sit === "atrasado" ? "Atrasado" : "Pendente"}</Selo>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
          </ol>
        )}
      </section>
    </div>
  );
}

function Mensalidades({ contratos }: { contratos: (Contrato & { clients: { id: string; name: string; photo_url: string | null; status: string } | null; sites: { name: string } | null })[] }) {
  if (!contratos.length)
    return (
      <div className="card">
        <Vazio icone="contrato" titulo="Nenhuma mensalidade" texto="Cadastre a mensalidade de cada cliente. O painel cria a cobrança de todo mês no dia certo, sem repetir." acao={<LinkBotao href="/financeiro/mensalidades/nova" tipo="primary">Criar mensalidade</LinkBotao>} />
      </div>
    );
  const ativas = contratos.filter((k) => k.status === "ativo" && k.clients?.status === "ativo");
  return (
    <>
      <p className="mb-3 text-[14px] text-ink-2">
        {plural(ativas.length, "mensalidade ativa", "mensalidades ativas")} somando <strong className="num font-semibold text-ink">{brl(ativas.reduce((t, k) => t + k.amount_cents, 0))}</strong> por mês.
      </p>
      <ul className="card divide-line overflow-hidden">
        {contratos.map((k) => {
          const tom = k.status === "ativo" ? (k.clients?.status === "ativo" ? "bom" : "atencao") : k.status === "pausado" ? "atencao" : "neutro";
          const nome = k.status === "ativo" ? (k.clients?.status === "ativo" ? "Ativa" : "Cliente " + k.clients?.status) : k.status === "pausado" ? "Pausada" : "Encerrada";
          return (
            <li key={k.id}>
              <Link href={`/financeiro/mensalidades/${k.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 hover:bg-surface-2 sm:px-5">
                <span className="flex min-w-0 flex-1 basis-[220px] items-center gap-3">
                  <Avatar nome={k.clients?.name ?? "?"} foto={k.clients?.photo_url} tamanho={36} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{k.clients?.name}</span>
                    <span className="block truncate text-[13px] text-ink-3">
                      {k.description}
                      {k.sites ? ` · ${k.sites.name}` : ""}
                    </span>
                  </span>
                </span>
                <span className="text-[13.5px] text-ink-2">todo dia {k.due_day}</span>
                <span className="text-[13px] text-ink-3">desde {dataCurta(k.starts_on)}</span>
                <span className="num w-[96px] text-right font-semibold">{brl(k.amount_cents)}</span>
                <Selo tom={tom}>{nome}</Selo>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
