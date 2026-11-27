import Link from "next/link";
import { BarrasChecagens } from "@/components/graficos/BarrasChecagens";
import { Icone } from "@/components/Icone";
import { BarrasHorizontais } from "@/components/graficos/kit";
import { BotaoTestar } from "@/components/sites/BotaoTestar";
import { SaudeSites } from "@/components/sites/SaudeSites";
import type { ColunaSite } from "@/components/sites/tipos";
import { Abas, Aviso, Cartao, LinkBotao, Numero, Selo, StatusSite, Vazio } from "@/components/ui";
import { diasEntre, haQuanto, hojeISO, minutosDesde, pct, prazoRelativo } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import type { Checagem, Site, Uptime } from "@/lib/types";

export const metadata = { title: "Sites" };

type SiteLinha = Site & { clients: { id: string; name: string } | null };

function tomUptime(v: number | null) {
  if (v == null) return "text-ink-3";
  return v >= 99.5 ? "text-good" : v >= 97 ? "text-warn" : "text-bad";
}

export default async function SitesPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { supabase } = await requireAdmin();
  const { ver = "todos" } = await searchParams;
  const hoje = hojeISO();

  const [sitesR, uptimeR, checksR, ultimoCron] = await Promise.all([
    supabase.from("sites").select("*, clients(id, name)").order("name"),
    supabase.rpc("sites_uptime"),
    supabase.rpc("checagens_recentes", { p_limite: 36 }),
    supabase.from("site_checks").select("checked_at").eq("source", "cron").order("checked_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const sites = (sitesR.data ?? []) as SiteLinha[];
  const uptime = new Map(((uptimeR.data ?? []) as Uptime[]).map((u) => [u.site_id, u]));
  const checks = new Map<string, Checagem[]>();
  for (const c of (checksR.data ?? []) as Checagem[]) checks.set(c.site_id, [...(checks.get(c.site_id) ?? []), c]);

  const monitorados = sites.filter((x) => x.monitor);
  const fora = monitorados.filter((x) => x.last_status === "down");
  const noAr = monitorados.filter((x) => x.last_status === "up");
  const ups30 = monitorados.map((x) => uptime.get(x.id)?.uptime_30d).filter((v): v is number => v != null).map(Number);
  const media30 = ups30.length ? ups30.reduce((a, b) => a + b, 0) / ups30.length : null;
  const tempos = monitorados.map((x) => uptime.get(x.id)?.avg_ms_24h).filter((v): v is number => v != null);
  const tempoMedio = tempos.length ? Math.round(tempos.reduce((a, b) => a + b, 0) / tempos.length) : null;
  const dominios = sites.filter((x) => x.domain_expires_on && diasEntre(hoje, x.domain_expires_on) <= 30);
  const cronAtivo = !!ultimoCron.data && minutosDesde(ultimoCron.data.checked_at) < 20;

  const colunas: ColunaSite[] = monitorados.map((x) => ({ id: x.id, nome: x.name, cliente: x.clients?.name ?? "", status: x.last_status, ms: x.last_response_ms, uptime30: uptime.get(x.id)?.uptime_30d ?? null }));
  const lista = ver === "fora" ? fora : ver === "dominio" ? dominios : ver === "sem" ? sites.filter((x) => !x.monitor) : sites;

  return (
    <>
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] lg:text-[28px]">Sites</h1>
          <p className="mt-1 flex items-baseline gap-2 text-[14.5px] text-ink-2">
            <span className={`relative -top-px size-2 shrink-0 rounded-full ${cronAtivo ? "bg-good" : "bg-line-2"}`} aria-hidden="true" />
            <span>{cronAtivo ? `Monitoramento automático ligado, última rodada ${haQuanto(ultimoCron.data!.checked_at)}` : "Monitoramento automático desligado"}</span>
          </p>
        </div>
        <LinkBotao href="/sites/novo" tipo="primary">
          <Icone nome="mais" />
          Novo site
        </LinkBotao>
      </header>

      {!cronAtivo && sites.length > 0 && (
        <div className="mb-4">
          <Aviso tom="info" icone="relogio">
            {ultimoCron.data ? `A última checagem automática foi ${haQuanto(ultimoCron.data.checked_at)}.` : "Ainda não houve checagem automática."} Para o painel testar os sites a cada 5 minutos sozinho, siga o passo &quot;Ligar o monitoramento&quot; do README. Enquanto isso, use o botão Testar agora.
          </Aviso>
        </div>
      )}

      {sites.length === 0 ? (
        <div className="card">
          <Vazio icone="globo" titulo="Nenhum site cadastrado" texto="Cadastre os sites que você entregou. O painel avisa quando algum sai do ar e quando o domínio está perto de vencer." acao={<LinkBotao href="/sites/novo" tipo="primary">Cadastrar site</LinkBotao>} />
        </div>
      ) : (
        <>
          <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Cartao rotulo="No ar" icone="servidor">
              <Numero tom="bom" className="mt-2">
                {noAr.length}
                <span className="ml-1.5 text-[15px] font-normal text-ink-3">de {monitorados.length}</span>
              </Numero>
            </Cartao>
            <Cartao rotulo="Fora do ar" icone="alerta">
              <Numero tom={fora.length ? "ruim" : undefined} className="mt-2">
                {fora.length}
              </Numero>
            </Cartao>
            <Cartao rotulo="Disponibilidade em 30 dias" icone="escudo">
              <Numero className="mt-2" tamanho="m">
                {media30 == null ? "sem dados" : pct(media30)}
              </Numero>
            </Cartao>
            <Cartao rotulo="Tempo médio de resposta" icone="raio">
              <Numero className="mt-2" tamanho="m">
                {tempoMedio == null ? "sem dados" : `${tempoMedio} ms`}
              </Numero>
            </Cartao>
          </div>

          <section data-entra className="card mt-3 overflow-hidden">
            <div className="grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
              <div className="relative border-line p-3 sm:p-5 lg:border-r">
                <div className="flex items-start justify-between gap-3 px-2 pt-1">
                  <div>
                    <h2 className="text-[13.5px] font-medium text-ink-2">Saúde dos sites</h2>
                    <p className="mt-1 text-[13px] text-ink-3">Cada coluna é um site. Altura: tempo de resposta. Passe o mouse para ver, clique para abrir.</p>
                  </div>
                </div>
                <SaudeSites colunas={colunas} />
                <ul className="flex flex-wrap gap-x-4 gap-y-1 px-2 text-[12.5px] text-ink-2">
                  <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-good" aria-hidden="true" />No ar</li>
                  <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-bad" aria-hidden="true" />Fora do ar</li>
                  <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-line-2" aria-hidden="true" />Sem checagem</li>
                </ul>
              </div>
              <div className="border-t border-line p-5 lg:border-t-0">
                <h2 className="text-[13.5px] font-medium text-ink-2">Mais lentos agora</h2>
                <div className="mt-4">
                  <BarrasHorizontais
                    titulo="Sites mais lentos"
                    itens={[...noAr].sort((a, b) => (b.last_response_ms ?? 0) - (a.last_response_ms ?? 0)).slice(0, 5).map((x) => ({ rotulo: x.name, valor: x.last_response_ms ?? 0, texto: `${x.last_response_ms ?? 0} ms`, tom: (x.last_response_ms ?? 0) > 800 ? "ruim" : "marca" }))}
                  />
                </div>
                {fora.length > 0 && (
                  <div className="mt-5 rounded-[var(--radius)] bg-bad-bg px-3 py-2.5 text-[13.5px] text-bad">
                    <p className="font-medium">Fora do ar agora</p>
                    <ul className="mt-1 space-y-0.5">
                      {fora.map((x) => (
                        <li key={x.id}>
                          <Link href={`/sites/${x.id}`} className="underline underline-offset-2">{x.name}</Link>: {x.last_error ?? "sem resposta"}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </section>

          <div className="mb-4 mt-5">
            <Abas
              rotulo="Filtrar sites"
              itens={[
                { href: "/sites", nome: "Todos", n: sites.length, ativo: ver === "todos" },
                { href: "/sites?ver=fora", nome: "Fora do ar", n: fora.length, ativo: ver === "fora" },
                { href: "/sites?ver=dominio", nome: "Domínio vencendo", n: dominios.length, ativo: ver === "dominio" },
                { href: "/sites?ver=sem", nome: "Sem monitorar", n: sites.filter((x) => !x.monitor).length, ativo: ver === "sem" },
              ]}
            />
          </div>

          {lista.length === 0 ? (
            <div className="card">
              <Vazio compacto icone="check" titulo="Nada nesta lista" texto="Nenhum site se encaixa neste filtro agora." />
            </div>
          ) : (
            <ul className="card divide-line overflow-hidden">
              {lista.map((x) => {
                const u = uptime.get(x.id);
                const dias = x.domain_expires_on ? diasEntre(hoje, x.domain_expires_on) : null;
                return (
                  <li key={x.id} data-entra className="grid gap-x-6 gap-y-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_auto] lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/sites/${x.id}`} className="-my-2.5 truncate py-2.5 font-medium hover:underline">
                          {x.name}
                        </Link>
                        {x.monitor ? <StatusSite status={x.last_status} /> : <Selo>Sem monitorar</Selo>}
                        {dias != null && dias <= 30 && <Selo tom={dias <= 7 ? "ruim" : "atencao"}>Domínio {dias < 0 ? "vencido" : `vence ${prazoRelativo(x.domain_expires_on!, hoje)}`}</Selo>}
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-ink-3">
                        {x.clients?.name} ·{" "}
                        <a href={x.url} target="_blank" rel="noopener noreferrer" className="-my-3 inline-block py-3 hover:text-ink hover:underline">
                          {x.url.replace(/^https?:\/\//, "")}
                        </a>
                      </p>
                      {x.last_status === "down" && x.last_error && <p className="mt-1 text-[13px] text-bad">{x.last_error}</p>}
                    </div>

                    {x.monitor ? (
                      <div className="min-w-0">
                        <BarrasChecagens checagens={checks.get(x.id) ?? []} />
                        <dl className="mt-2 grid grid-cols-4 gap-2 text-[12px]">
                          <div>
                            <dt className="text-ink-3">Resposta</dt>
                            <dd className="num font-medium">{x.last_response_ms != null ? `${x.last_response_ms} ms` : "sem"}</dd>
                          </div>
                          <div>
                            <dt className="text-ink-3">24 h</dt>
                            <dd className={`num font-medium ${tomUptime(u?.uptime_24h ?? null)}`}>{pct(u?.uptime_24h ?? null)}</dd>
                          </div>
                          <div>
                            <dt className="text-ink-3">7 dias</dt>
                            <dd className={`num font-medium ${tomUptime(u?.uptime_7d ?? null)}`}>{pct(u?.uptime_7d ?? null)}</dd>
                          </div>
                          <div>
                            <dt className="text-ink-3">30 dias</dt>
                            <dd className={`num font-medium ${tomUptime(u?.uptime_30d ?? null)}`}>{pct(u?.uptime_30d ?? null)}</dd>
                          </div>
                        </dl>
                      </div>
                    ) : (
                      <p className="text-[13px] text-ink-3">Monitoramento desligado para este site.</p>
                    )}

                    <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-end">
                      <span className="text-[12px] text-ink-3">{x.last_checked_at ? `Checado ${haQuanto(x.last_checked_at)}` : "Nunca checado"}</span>
                      {x.monitor && <BotaoTestar id={x.id} compacto />}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </>
  );
}
