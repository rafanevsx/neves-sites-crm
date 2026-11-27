import Link from "next/link";
import { GraficoBarras, Rosca } from "@/components/graficos/kit";
import { Icone, IconeWhatsApp } from "@/components/Icone";
import { Icone3D, type NomeIcone3D } from "@/components/Icone3D";
import { NumeroAnimado } from "@/components/movimento/NumeroAnimado";
import { Cartao, LinkBotao, Numero, Selo, Vazio } from "@/components/ui";
import { brl, brlCurto, brlRedondo, diaMes, diaSemana, diasEntre, fimMes, hojeISO, inicioMes, mesAno, mesCurto, nomeMes, plural, prazoRelativo, somarDias } from "@/lib/format";
import { lerSettings } from "@/lib/marca";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import { ETAPAS } from "@/lib/types";
import { linkWhatsApp, mensagemCobranca } from "@/lib/whatsapp";

export const metadata = { title: "Visão geral" };

type Pendente = { id: string; description: string; amount_cents: number; due_date: string; competencia: string | null; client_id: string; clients: { name: string; whatsapp: string } | null };

function saudacao() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function VisaoGeralPage() {
  const { supabase } = await requireAdmin();
  const hoje = hojeISO();
  const mesIni = inicioMes(hoje);
  const mesFim = fimMes(hoje);

  const [s, contratos, pendentesR, doMesR, pagosMesR, receitaR, sitesR, clientesR, leadsR] = await Promise.all([
    lerSettings(),
    supabase.from("contracts").select("amount_cents, clients!inner(status)").eq("status", "ativo").eq("clients.status", "ativo"),
    supabase.from("charges").select("id, description, amount_cents, due_date, competencia, client_id, clients(name, whatsapp)").eq("status", "pendente").order("due_date"),
    supabase.from("charges").select("amount_cents, status, due_date").gte("due_date", mesIni).lte("due_date", mesFim).neq("status", "cancelada"),
    supabase.from("charges").select("amount_cents").eq("status", "pago").gte("paid_at", mesIni).lte("paid_at", mesFim),
    supabase.rpc("receita_mensal", { p_meses: 12 }),
    supabase.from("sites").select("id, name, url, last_status, last_error, status_changed_at, monitor, domain, domain_expires_on, clients(name)").order("name"),
    supabase.from("clients").select("status"),
    supabase.from("leads").select("id, name, company, stage, value_cents, next_follow_up").order("next_follow_up", { nullsFirst: false }),
  ]);

  const pendentes = (pendentesR.data ?? []) as unknown as Pendente[];
  const mrr = (contratos.data ?? []).reduce((t, c) => t + c.amount_cents, 0);
  const doMes = doMesR.data ?? [];
  const totalMes = doMes.reduce((t, c) => t + c.amount_cents, 0);
  const aReceberMes = doMes.filter((c) => c.status === "pendente").reduce((t, c) => t + c.amount_cents, 0);
  const pagoNoMes = doMes.filter((c) => c.status === "pago").reduce((t, c) => t + c.amount_cents, 0);
  const atrasadoMes = doMes.filter((c) => c.status === "pendente" && c.due_date < hoje).reduce((t, c) => t + c.amount_cents, 0);
  const aVencerMes = aReceberMes - atrasadoMes;
  const recebidoMes = (pagosMesR.data ?? []).reduce((t, c) => t + c.amount_cents, 0);
  const atrasadas = pendentes.filter((c) => c.due_date < hoje);
  const totalAtraso = atrasadas.reduce((t, c) => t + c.amount_cents, 0);
  const proximas = pendentes.filter((c) => c.due_date >= hoje && c.due_date <= somarDias(hoje, 30));
  const receita = (receitaR.data ?? []) as { mes: string; recebido_cents: number; cobrancas: number }[];
  const receita12 = receita.reduce((t, m) => t + Number(m.recebido_cents), 0);
  const mesesComReceita = receita.filter((m) => Number(m.recebido_cents) > 0).length;

  type SiteDash = { id: string; name: string; url: string; last_status: "up" | "down" | null; last_error: string | null; status_changed_at: string | null; monitor: boolean; domain: string; domain_expires_on: string | null; clients: { name: string } | null };
  const sites = (sitesR.data ?? []) as unknown as SiteDash[];
  const monitorados = sites.filter((x) => x.monitor);
  const noAr = monitorados.filter((x) => x.last_status === "up").length;
  const foraDoAr = monitorados.filter((x) => x.last_status === "down");
  const semChecagem = monitorados.filter((x) => !x.last_status).length;
  const dominios = sites.filter((x) => x.domain_expires_on && diasEntre(hoje, x.domain_expires_on) <= 30).sort((a, b) => a.domain_expires_on!.localeCompare(b.domain_expires_on!));

  const clientes = clientesR.data ?? [];
  const ativos = clientes.filter((c) => c.status === "ativo").length;
  const leads = leadsR.data ?? [];
  const abertas = leads.filter((l) => ["novo", "conversa", "proposta"].includes(l.stage));
  const followUps = abertas.filter((l) => l.next_follow_up && l.next_follow_up <= hoje);

  // agrupa os próximos vencimentos por dia
  const porDia = new Map<string, Pendente[]>();
  for (const c of proximas) porDia.set(c.due_date, [...(porDia.get(c.due_date) ?? []), c]);

  // lista "pede atenção", do mais grave para o mais leve
  type Item = { chave: string; icone: NomeIcone3D; titulo: string; detalhe: string; href: string; tom: "ruim" | "atencao" };
  const atencao: Item[] = [
    ...foraDoAr.map((x) => ({ chave: `s${x.id}`, icone: "servidor" as const, titulo: `${x.name} está fora do ar`, detalhe: x.last_error ?? "Sem resposta", href: `/sites/${x.id}`, tom: "ruim" as const })),
    ...atrasadas.slice(0, 6).map((c) => ({ chave: `c${c.id}`, icone: "ampulheta" as const, titulo: `${c.clients?.name ?? "Cliente"}: ${brl(c.amount_cents)} atrasado`, detalhe: `${c.description}, venceu ${prazoRelativo(c.due_date, hoje)}`, href: `/financeiro?mes=${c.due_date.slice(0, 7)}`, tom: "ruim" as const })),
    ...dominios.map((x) => {
      const d = diasEntre(hoje, x.domain_expires_on!);
      return { chave: `d${x.id}`, icone: "dominio" as const, titulo: `Domínio ${x.domain || x.name} ${d < 0 ? "venceu" : "vence"} ${prazoRelativo(x.domain_expires_on!, hoje)}`, detalhe: x.clients?.name ?? "", href: `/sites/${x.id}`, tom: d <= 7 ? ("ruim" as const) : ("atencao" as const) };
    }),
    ...followUps.slice(0, 4).map((l) => ({ chave: `l${l.id}`, icone: "celular" as const, titulo: `Retornar para ${l.name}`, detalhe: `Combinado para ${prazoRelativo(l.next_follow_up!, hoje)}${l.value_cents ? `, proposta de ${brlRedondo(l.value_cents)}` : ""}`, href: `/vendas/${l.id}`, tom: "atencao" as const })),
  ];
  const restantesAtraso = atrasadas.length - Math.min(6, atrasadas.length);

  const vazio = clientes.length === 0 && leads.length === 0;
  const nome = s.owner_name.split(" ")[0];

  return (
    <>
      <header data-entra className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
        <div>
          <p className="text-[14px] text-ink-3 first-letter:uppercase">
            {diaSemana(hoje)}, {diaMes(hoje)}
          </p>
          <h1 className="mt-0.5 text-[26px] font-semibold tracking-[-0.02em] lg:text-[28px]">
            {saudacao()}
            {nome ? `, ${nome}` : ""}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkBotao href="/financeiro/nova">
            <Icone nome="mais" />
            Cobrança
          </LinkBotao>
          <LinkBotao href="/clientes/novo" tipo="primary">
            <Icone nome="mais" />
            Novo cliente
          </LinkBotao>
        </div>
      </header>

      {vazio && (
        <section className="card mb-6 overflow-hidden">
          <Vazio
            icone="foguete"
            titulo="Seu painel está pronto"
            texto="Comece cadastrando um cliente e o site dele. Depois crie a mensalidade: as cobranças de cada mês aparecem aqui sozinhas."
            acao={
              <>
                <LinkBotao href="/clientes/novo" tipo="primary">
                  Cadastrar primeiro cliente
                </LinkBotao>
                <LinkBotao href="/configuracoes">Personalizar a marca</LinkBotao>
              </>
            }
          />
        </section>
      )}

      {/* indicadores de dinheiro */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Cartao rotulo="Receita recorrente (MRR)" icone="moedas" href="/financeiro?ver=mensalidades">
          <Numero className="mt-3"><NumeroAnimado valor={mrr} formato="brlRedondo" /></Numero>
          <p className="mt-2 text-[13px] text-ink-2">por mês, de {plural((contratos.data ?? []).length, "mensalidade ativa", "mensalidades ativas")}</p>
        </Cartao>

        <Cartao rotulo="A receber este mês" icone="calendario" href="/financeiro">
          <Numero className="mt-3"><NumeroAnimado valor={aReceberMes} formato="brlRedondo" /></Numero>
          <div className="mt-3">
            <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-2" role="meter" aria-label="Quanto do mês já entrou" aria-valuemin={0} aria-valuemax={100} aria-valuenow={totalMes ? Math.round(((totalMes - aReceberMes) / totalMes) * 100) : 0}>
              <span className="rounded-full bg-good" style={{ width: `${totalMes ? ((totalMes - aReceberMes) / totalMes) * 100 : 0}%` }} />
            </div>
            <p className="mt-1.5 text-[13px] text-ink-2">
              {totalMes ? `${Math.round(((totalMes - aReceberMes) / totalMes) * 100)}% de ${brlRedondo(totalMes)} do mês já pago` : "Nenhuma cobrança este mês"}
            </p>
          </div>
        </Cartao>

        <Cartao rotulo="Já recebido" icone="cofre" href="/financeiro?status=pago">
          <Numero className="mt-3" tom={recebidoMes > 0 ? "bom" : undefined}>
            <NumeroAnimado valor={recebidoMes} formato="brlRedondo" />
          </Numero>
          <p className="mt-2 text-[13px] text-ink-2">em {mesAno(hoje)}</p>
        </Cartao>

        <Cartao rotulo="Em atraso" icone="ampulheta" href="/financeiro?status=atrasado">
          <Numero className="mt-3" tom={totalAtraso > 0 ? "ruim" : undefined}>
            <NumeroAnimado valor={totalAtraso} formato="brlRedondo" />
          </Numero>
          <p className="mt-2 text-[13px] text-ink-2">{atrasadas.length ? plural(atrasadas.length, "cobrança vencida", "cobranças vencidas") : "Tudo em dia"}</p>
        </Cartao>
      </div>

      {/* receita + mês em números */}
      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Cartao
          rotulo="Receita dos últimos 12 meses"
          icone="grafico"
          extra={
            <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-[22px] font-semibold"><NumeroAnimado valor={receita12} formato="brlRedondo" /></span>
              {mesesComReceita > 0 && <span className="text-[13px] text-ink-3">média de {brlRedondo(Math.round(receita12 / mesesComReceita))} por mês</span>}
            </p>
          }
        >
          <div className="mt-6">
            {receita12 > 0 ? (
              <GraficoBarras
                titulo="Receita recebida por mês"
                eixo="brl"
                altura={210}
                barras={receita.map((m, i) => ({ rotulo: mesCurto(m.mes), valor: Number(m.recebido_cents), texto: brl(Number(m.recebido_cents)), detalhe: `${m.cobrancas} ${m.cobrancas === 1 ? "pagamento" : "pagamentos"} em ${mesAno(m.mes)}`, destaque: i === receita.length - 1 }))}
              />
            ) : (
              <p className="grid h-[210px] place-items-center rounded-[var(--radius)] bg-surface-2 px-6 text-center text-[14px] text-ink-2">O gráfico aparece quando a primeira cobrança for marcada como paga.</p>
            )}
          </div>
        </Cartao>

        <Cartao rotulo="Este mês" icone="carteira" extra={<p className="mt-1 text-[13px] text-ink-3">cobranças com vencimento em {nomeMes(hoje)}</p>}>
          <div className="mt-5">
            {totalMes > 0 ? (
              <Rosca
                titulo="Cobranças do mês por situação"
                centro={brlCurto(totalMes)}
                centroSub="no mês"
                fatias={[
                  { rotulo: "Pago", valor: pagoNoMes, texto: brlRedondo(pagoNoMes), tom: "bom" },
                  { rotulo: "A vencer", valor: aVencerMes, texto: brlRedondo(aVencerMes), tom: "marca" },
                  { rotulo: "Atrasado", valor: atrasadoMes, texto: brlRedondo(atrasadoMes), tom: "ruim" },
                ]}
              />
            ) : null}
            {totalMes > 0 ? (
              <p className="mt-5 border-t border-line pt-4 text-[13.5px] text-ink-2">
                <span className="num font-semibold text-good">{Math.round((pagoNoMes / totalMes) * 100)}%</span> do mês já recebido
                {atrasadoMes > 0 && (
                  <>
                    {" · "}
                    <Link href="/financeiro?status=atrasado" className="font-medium text-bad underline-offset-2 hover:underline">
                      cobrar atrasados
                    </Link>
                  </>
                )}
              </p>
            ) : (
              <p className="rounded-[var(--radius)] bg-surface-2 px-4 py-8 text-center text-[14px] text-ink-2">Nenhuma cobrança vence neste mês.</p>
            )}
          </div>
        </Cartao>
      </div>

      {/* atenção + vencimentos */}
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Cartao rotulo="Pede atenção" icone="sino" extra={atencao.length > 0 ? <p className="mt-1 text-[13px] text-ink-3">{plural(atencao.length + Math.max(0, restantesAtraso), "item", "itens")}</p> : undefined}>
          {atencao.length === 0 ? (
            <div className="mt-6 flex flex-col items-center py-6 text-center">
              <Icone3D nome="check" tamanho={56} />
              <p className="mt-3 font-medium">Nada urgente agora</p>
              <p className="mt-1 text-[13.5px] text-ink-2">Sites no ar, cobranças em dia e domínios longe de vencer.</p>
            </div>
          ) : (
            <ul className="-mx-2 mt-3 max-h-[312px] space-y-0.5 overflow-y-auto">
              {atencao.map((i) => (
                <li key={i.chave} data-entra>
                  <Link href={i.href} className="flex min-h-[52px] items-center gap-3 rounded-[10px] px-2 py-2 transition-colors duration-150 hover:bg-surface-2">
                    <Icone3D nome={i.icone} tamanho={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{i.titulo}</span>
                      <span className="block truncate text-[12.5px] text-ink-3">{i.detalhe}</span>
                    </span>
                    <span className={`size-2 shrink-0 rounded-full ${i.tom === "ruim" ? "bg-bad" : "bg-warn"}`} aria-label={i.tom === "ruim" ? "urgente" : "atenção"} />
                  </Link>
                </li>
              ))}
              {restantesAtraso > 0 && (
                <li>
                  <Link href="/financeiro?status=atrasado" className="flex min-h-[44px] items-center px-2 text-[13.5px] font-medium text-primary-text">
                    Ver mais {plural(restantesAtraso, "cobrança atrasada", "cobranças atrasadas")}
                  </Link>
                </li>
              )}
            </ul>
          )}
        </Cartao>

        <Cartao rotulo="Próximos vencimentos" icone="relogio" extra={<p className="mt-1 text-[13px] text-ink-3">próximos 30 dias</p>}>
          {porDia.size === 0 ? (
            <p className="mt-6 rounded-[var(--radius)] bg-surface-2 px-4 py-8 text-center text-[14px] text-ink-2">Nenhuma cobrança pendente nos próximos 30 dias.</p>
          ) : (
            <ol className="mt-4 space-y-4">
              {[...porDia.entries()].slice(0, 7).map(([dia, itens]) => (
                <li key={dia} data-entra className="grid grid-cols-[52px_minmax(0,1fr)] gap-3">
                  <div className={`flex h-[52px] flex-col items-center justify-center rounded-[10px] ${dia === hoje ? "bg-primary text-on-primary" : "bg-surface-2"}`}>
                    <span className="num text-[18px] font-semibold leading-none">{Number(dia.slice(8))}</span>
                    <span className={`mt-0.5 text-[11px] ${dia === hoje ? "" : "text-ink-3"}`}>{prazoRelativo(dia, hoje) === "hoje" ? "hoje" : diaSemana(dia).slice(0, 3)}</span>
                  </div>
                  <ul className="min-w-0 space-y-1.5 pt-1">
                    {itens.map((c) => {
                      const wa = c.clients?.whatsapp ? linkWhatsApp(c.clients.whatsapp, mensagemCobranca(c, c.clients.name, s)) : null;
                      return (
                        <li key={c.id} className="flex items-center gap-2">
                          <span className="num shrink-0 text-[14px] font-semibold">{brl(c.amount_cents)}</span>
                          <span className="min-w-0 flex-1 truncate text-[14px] text-ink-2">{c.clients?.name}</span>
                          {wa && (
                            <a href={wa} target="_blank" rel="noopener noreferrer" className="grid size-9 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-surface-2 hover:text-good pointer-coarse:size-11" title={`Cobrar ${c.clients?.name} no WhatsApp`}>
                              <IconeWhatsApp className="size-[18px]" />
                              <span className="sr-only">Cobrar no WhatsApp</span>
                            </a>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          )}
          <Link href="/financeiro?ver=agenda" className="mt-4 inline-flex min-h-[44px] items-center gap-1 text-[13.5px] font-medium text-primary-text">
            Ver agenda do mês
            <Icone nome="seta" className="size-4" />
          </Link>
        </Cartao>
      </div>

      {/* sites + funil + clientes */}
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <Cartao rotulo="Sites" icone="globo" href="/sites">
          {monitorados.length === 0 ? (
            <p className="mt-4 text-[14px] text-ink-2">Nenhum site monitorado ainda.</p>
          ) : (
            <>
              <p className="mt-3 flex items-baseline gap-2">
                <span className="num text-[30px] font-semibold leading-none sm:text-[34px]">{noAr}</span>
                <span className="text-[14px] text-ink-2">de {monitorados.length} no ar</span>
              </p>
              <div className="mt-4 flex h-2 gap-[2px] overflow-hidden rounded-full" aria-hidden="true">
                {noAr > 0 && <span className="rounded-full bg-good" style={{ flex: noAr }} />}
                {foraDoAr.length > 0 && <span className="rounded-full bg-bad" style={{ flex: foraDoAr.length }} />}
                {semChecagem > 0 && <span className="rounded-full bg-line-2" style={{ flex: semChecagem }} />}
              </div>
              <ul className="mt-3 space-y-1 text-[13px]">
                <li className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-good" aria-hidden="true" />
                  <span className="flex-1 text-ink-2">No ar</span>
                  <span className="num font-medium">{noAr}</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-bad" aria-hidden="true" />
                  <span className="flex-1 text-ink-2">Fora do ar</span>
                  <span className={`num font-medium ${foraDoAr.length ? "text-bad" : ""}`}>{foraDoAr.length}</span>
                </li>
                {semChecagem > 0 && (
                  <li className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-line-2" aria-hidden="true" />
                    <span className="flex-1 text-ink-2">Sem checagem ainda</span>
                    <span className="num font-medium">{semChecagem}</span>
                  </li>
                )}
              </ul>
            </>
          )}
        </Cartao>

        <Cartao rotulo="Funil de vendas" icone="funil" href="/vendas">
          <p className="mt-3 flex items-baseline gap-2">
            <span className="num text-[30px] font-semibold leading-none sm:text-[34px]">{abertas.length}</span>
            <span className="text-[14px] text-ink-2">{abertas.length === 1 ? "negociação aberta" : "negociações abertas"}</span>
          </p>
          <ul className="mt-4 space-y-2">
            {ETAPAS.filter((e) => e.id !== "perdido").map((e) => {
              const daEtapa = leads.filter((l) => l.stage === e.id);
              const valor = daEtapa.reduce((t, l) => t + l.value_cents, 0);
              const maxN = Math.max(1, ...ETAPAS.map((x) => leads.filter((l) => l.stage === x.id).length));
              return (
                <li key={e.id} className="grid grid-cols-[88px_minmax(0,1fr)_auto] items-center gap-2 text-[13px]">
                  <span className="truncate text-ink-2">{e.curto}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <span className={`block h-full rounded-full ${e.id === "fechado" ? "bg-good" : "bg-primary"}`} style={{ width: `${(daEtapa.length / maxN) * 100}%` }} />
                  </span>
                  <span className="num w-[86px] text-right font-medium">
                    {daEtapa.length} <span className="font-normal text-ink-3">· {valor ? brlRedondo(valor).replace(",00", "") : "R$ 0"}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Cartao>

        <Cartao rotulo="Clientes ativos" icone="clientes" href="/clientes">
          <div className="mt-3 flex flex-col gap-4">
            <p className="flex items-baseline gap-2">
              <span className="num text-[30px] font-semibold leading-none sm:text-[34px]">{ativos}</span>
              <span className="text-[14px] text-ink-2">de {plural(clientes.length, "cliente cadastrado", "clientes cadastrados")}</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {clientes.some((c) => c.status === "pausado") && <Selo tom="atencao">{plural(clientes.filter((c) => c.status === "pausado").length, "pausado", "pausados")}</Selo>}
              {clientes.some((c) => c.status === "cancelado") && <Selo>{plural(clientes.filter((c) => c.status === "cancelado").length, "cancelado", "cancelados")}</Selo>}
              {ativos > 0 && mrr > 0 && <Selo tom="destaque">ticket médio {brlRedondo(Math.round(mrr / Math.max(1, ativos)))}</Selo>}
            </div>
          </div>
        </Cartao>
      </div>
    </>
  );
}
