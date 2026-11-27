import Link from "next/link";
import { notFound } from "next/navigation";
import { BarrasChecagens } from "@/components/graficos/BarrasChecagens";
import { GraficoLinha } from "@/components/graficos/kit";
import { LinhaIncidentes } from "@/components/graficos/LinhaIncidentes";
import { Icone } from "@/components/Icone";
import { BotaoTestar } from "@/components/sites/BotaoTestar";
import { Abas, Cartao, LinkBotao, Selo, StatusSite } from "@/components/ui";
import { brl, dataCurta, dataHora, diasEntre, duracao, haQuanto, hojeISO, pct, prazoRelativo } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import type { Checagem, Site, Uptime } from "@/lib/types";

export const metadata = { title: "Site" };

export default async function SitePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ periodo?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const periodo = (["24h", "7d", "30d"] as const).find((p) => p === sp.periodo) ?? "24h";
  const { supabase } = await requireAdmin();
  const hoje = hojeISO();

  const [{ data }, checksR, uptimeR, incR, serieR] = await Promise.all([
    supabase.from("sites").select("*, clients(id, name)").eq("id", id).maybeSingle(),
    supabase.from("site_checks").select("site_id, checked_at, ok, http_status, response_ms").eq("site_id", id).order("checked_at", { ascending: false }).limit(96),
    supabase.rpc("sites_uptime"),
    supabase.from("site_incidents").select("*").eq("site_id", id).order("started_at", { ascending: false }).limit(30),
    supabase.rpc("serie_resposta", { p_site: id, p_periodo: periodo }),
  ]);
  if (!data) notFound();
  const site = data as Site & { clients: { id: string; name: string } | null };
  const checks = ((checksR.data ?? []) as Checagem[]).reverse();
  const u = ((uptimeR.data ?? []) as Uptime[]).find((x) => x.site_id === id);
  const incidentes = incR.data ?? [];
  const serie = (serieR.data ?? []) as { faixa: string; media_ms: number | null; total: number; falhas: number }[];
  const agora = new Date().toISOString();
  const rotuloFaixa = (iso: string) => (periodo === "24h" ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : dataHora(iso));
  const dias = site.domain_expires_on ? diasEntre(hoje, site.domain_expires_on) : null;

  const info: [string, React.ReactNode][] = [
    ["Cliente", site.clients ? <Link href={`/clientes/${site.clients.id}`} className="font-medium text-primary-text hover:underline">{site.clients.name}</Link> : "sem"],
    ["Hospedagem", site.platform || "não informada"],
    ["Domínio", site.domain || "não informado"],
    ["Domínio vence", site.domain_expires_on ? <span className={dias != null && dias <= 30 ? "font-medium text-bad" : ""}>{dataCurta(site.domain_expires_on)} ({prazoRelativo(site.domain_expires_on, hoje)})</span> : "não informado"],
    ["Entregue em", site.delivered_on ? dataCurta(site.delivered_on) : "não informado"],
    ["Implantação", site.setup_price_cents ? brl(site.setup_price_cents) : "sem valor"],
  ];

  return (
    <>
      <Link href="/sites" className="-ml-1 mb-3 inline-flex min-h-[32px] items-center gap-1 rounded-md px-1 text-[13px] text-ink-3 hover:text-ink">
        <Icone nome="voltar" className="size-4" />
        Sites
      </Link>
      <header className="mb-6 flex flex-col gap-4 lg:mb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em] lg:text-[26px]">{site.name}</h1>
            {site.monitor ? <StatusSite status={site.last_status} /> : <Selo>Sem monitorar</Selo>}
          </div>
          <a href={site.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-[32px] max-w-full items-center gap-1.5 text-[14.5px] text-ink-2 hover:text-ink">
            <span className="truncate">{site.url}</span>
            <Icone nome="externo" className="size-4 shrink-0" />
          </a>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <LinkBotao href={`/sites/${id}/editar`}>
            <Icone nome="editar" />
            Editar
          </LinkBotao>
          <BotaoTestar id={id} />
        </div>
      </header>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <Cartao rotulo="Últimas checagens" icone="servidor" extra={<p className="mt-1 text-[13px] text-ink-3">{site.last_checked_at ? `a mais recente ${haQuanto(site.last_checked_at)}` : "nenhuma ainda"}</p>}>
            <div className="mt-4">
              <Abas
                rotulo="Período do gráfico"
                itens={(["24h", "7d", "30d"] as const).map((p) => ({ href: `/sites/${id}${p === "24h" ? "" : `?periodo=${p}`}`, nome: p === "24h" ? "24 horas" : p === "7d" ? "7 dias" : "30 dias", ativo: periodo === p }))}
              />
            </div>
            <div className="mt-6">
              {serie.some((f) => f.total > 0) ? (
                <GraficoLinha
                  titulo={`Tempo de resposta, ${periodo}`}
                  eixo="ms"
                  altura={190}
                  pontos={serie.map((f) => ({
                    rotulo: rotuloFaixa(f.faixa),
                    valor: f.media_ms,
                    texto: f.total === 0 ? "sem checagem" : f.media_ms != null ? `${f.media_ms} ms` : "fora do ar",
                    alerta: f.falhas > 0,
                    detalhe: f.falhas > 0 ? `${f.falhas} de ${f.total} checagens falharam` : f.total ? `${f.total} checagens` : undefined,
                  }))}
                  rotulosEixoX={serie.length ? [rotuloFaixa(serie[0].faixa), rotuloFaixa(serie[Math.floor(serie.length / 2)].faixa), "agora"] : []}
                />
              ) : (
                <p className="grid h-[190px] place-items-center rounded-[var(--radius)] bg-surface-2 text-[14px] text-ink-2">Ainda sem checagens neste período.</p>
              )}
            </div>
            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-2 text-[12.5px] text-ink-3">Últimas {checks.length} checagens</p>
              <BarrasChecagens checagens={checks} total={96} altura={28} />
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
              {[
                ["Últimas 24 h", pct(u?.uptime_24h ?? null)],
                ["7 dias", pct(u?.uptime_7d ?? null)],
                ["30 dias", pct(u?.uptime_30d ?? null)],
                ["Resposta média 24 h", u?.avg_ms_24h != null ? `${u.avg_ms_24h} ms` : "sem dados"],
              ].map(([r, v]) => (
                <div key={r}>
                  <dt className="text-[12.5px] text-ink-3">{r}</dt>
                  <dd className="num mt-0.5 text-[18px] font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            {site.last_status === "down" && (
              <p className="mt-4 rounded-[var(--radius)] bg-bad-bg px-3 py-2.5 text-[14px] text-bad">
                Fora do ar {site.status_changed_at ? `há ${duracao(site.status_changed_at)}` : ""}: {site.last_error ?? "sem resposta"}
              </p>
            )}
          </Cartao>

          <Cartao rotulo="Incidentes" icone="alerta" extra={<p className="mt-1 text-[13px] text-ink-3">quando o site ficou fora do ar</p>}>
            <div className="mt-4">
              <LinhaIncidentes incidentes={incidentes} agora={agora} />
            </div>
            {incidentes.length === 0 ? (
              <p className="mt-4 text-[14px] text-ink-2">Nenhuma queda registrada. Ótimo sinal.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {incidentes.slice(0, 8).map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] bg-surface-2 px-3 py-2.5 text-[14px]">
                    <span className={`size-2 rounded-full ${i.ended_at ? "bg-ink-3" : "bg-bad"}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{dataHora(i.started_at)}</span>
                      <span className="text-ink-3"> · {i.error ?? (i.http_status ? `HTTP ${i.http_status}` : "sem resposta")}</span>
                    </span>
                    {i.ended_at ? <Selo>durou {duracao(i.started_at, i.ended_at)}</Selo> : <Selo tom="ruim">em andamento, {duracao(i.started_at)}</Selo>}
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
        </div>

        <div className="min-w-0 space-y-3">
          <Cartao rotulo="Dados do site" icone="dominio">
            <dl className="mt-3 divide-line">
              {info.map(([r, v]) => (
                <div key={r} className="flex justify-between gap-4 py-2.5 text-[14px]">
                  <dt className="text-ink-3">{r}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </Cartao>
          {site.notes && (
            <Cartao rotulo="Observações">
              <p className="mt-2 whitespace-pre-line text-[14px] text-ink-2">{site.notes}</p>
            </Cartao>
          )}
        </div>
      </div>
    </>
  );
}
