import Link from "next/link";
import { cookies } from "next/headers";
import { Icone } from "@/components/Icone";
import { BotaoTema } from "@/components/shell/BotaoTema";
import { Marca } from "@/components/shell/Marca";
import { NavInferior, NavLateral } from "@/components/shell/Navegacao";
import { Avatar } from "@/components/ui";
import { FaixaDemo } from "@/components/demo/FaixaDemo";
import { CarregarAssistente } from "@/components/ia/CarregarAssistente";
import { LancadorAssistente } from "@/components/ia/LancadorAssistente";
import { BotaoAssistente } from "@/components/ia/BotaoAssistente";
import { PROVEDORES } from "@/lib/ia/provedores";
import { sair } from "@/lib/actions/configuracoes";
import { MODO_DEMO } from "@/lib/demo";
import { hojeISO } from "@/lib/format";
import { lerSettings } from "@/lib/marca";
import { requireAdmin } from "@/lib/supabase/admin-guard";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const { supabase, email } = await requireAdmin();

  // Gera as mensalidades do mês ao abrir o painel. Pode rodar sempre: o banco não deixa duplicar
  // (contrato + mês é único). O pg_cron faz o mesmo todo dia, isto só garante quando o cron está desligado.
  await supabase.rpc("gerar_cobrancas", {});

  const [s, c, fora, atrasadas, ia] = await Promise.all([
    lerSettings(),
    cookies(),
    supabase.from("sites").select("id", { count: "exact", head: true }).eq("last_status", "down").eq("monitor", true),
    supabase.from("charges").select("id", { count: "exact", head: true }).eq("status", "pendente").lt("due_date", hojeISO()),
    supabase.from("ia_config").select("provider, model, key_last4").maybeSingle(),
  ]);
  const iaConfigurada = !!ia.data?.key_last4;
  const iaCfg = ia.data;
  const iaNome = iaCfg ? `${PROVEDORES.find((p) => p.id === iaCfg.provider)?.nome ?? iaCfg.provider} · ${iaCfg.model}` : "";
  const tema = (c.get("tema")?.value ?? "sistema") as "claro" | "escuro" | "sistema";
  const alertas = { "/sites": fora.count ?? 0, "/financeiro": atrasadas.count ?? 0 };
  const nomeUsuario = s.owner_name || email.split("@")[0] || (MODO_DEMO ? "Visitante" : "Você");

  return (
    <>
    {MODO_DEMO && <FaixaDemo />}
    <div className="min-h-dvh lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">
        Pular para o conteúdo
      </a>

      {/* lateral (computador) */}
      <aside className="hidden border-r border-line bg-bg-2 lg:block">
        <div className="sticky top-0 flex h-dvh flex-col gap-6 px-3 py-4">
        <div className="px-1.5">
          <Marca nome={s.company_name} logo={s.logo_url} />
        </div>
        <BotaoAssistente nome={s.assistant_name} />
        <NavLateral alertas={alertas} />
        <div className="mt-auto space-y-3">
          <BotaoTema atual={tema} />
          <div className="flex items-center gap-2.5 rounded-[12px] px-1.5 py-1">
            <Avatar nome={nomeUsuario} foto={s.avatar_url} tamanho={34} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-medium">{nomeUsuario}</p>
              <p className="truncate text-[12px] text-ink-3">{email || (MODO_DEMO ? "demonstração" : "")}</p>
            </div>
            <form action={sair}>
              <button className="btn btn-ghost btn-icon btn-sm" title="Sair">
                <Icone nome="sair" className="size-[18px]" />
                <span className="sr-only">Sair</span>
              </button>
            </form>
          </div>
        </div>
        </div>
      </aside>

      {/* topo (celular) */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-bg/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md lg:hidden">
        <div className="min-w-0 py-1.5">
          <Marca nome={s.company_name} logo={s.logo_url} />
        </div>
        <Link href="/configuracoes" className="grid size-11 shrink-0 place-items-center rounded-full" aria-label="Configurações">
          <Avatar nome={nomeUsuario} foto={s.avatar_url} tamanho={34} />
        </Link>
      </header>

      <main id="conteudo" className="mx-auto w-full max-w-[1240px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
        {children}
      </main>

      <NavInferior alertas={alertas} />
    </div>
    <LancadorAssistente nome={s.assistant_name} demo={MODO_DEMO} />
    <CarregarAssistente nome={s.assistant_name} demo={MODO_DEMO} configurado={iaConfigurada} provedorNome={iaNome} />
    </>
  );
}
