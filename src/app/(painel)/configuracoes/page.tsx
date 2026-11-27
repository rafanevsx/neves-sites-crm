import { ConfigConector, type TokenMCP } from "@/components/config/ConfigConector";
import { ConfigContrato } from "@/components/config/ConfigContrato";
import { ConfigIA } from "@/components/config/ConfigIA";
import { DuasEtapas } from "@/components/config/DuasEtapas";
import { FormularioMarca } from "@/components/config/FormularioMarca";
import { Icone } from "@/components/Icone";
import { Icone3D } from "@/components/Icone3D";
import { Aviso, Cabecalho } from "@/components/ui";
import { BotaoBloqueado } from "@/components/demo/BotaoBloqueado";
import { AVISOS_DEMO, MODO_DEMO } from "@/lib/demo";
import { provedorValido } from "@/lib/ia/provedores";
import { lerSettings } from "@/lib/marca";
import { requireAdmin } from "@/lib/supabase/admin-guard";

export const metadata = { title: "Configurações" };

const CSVS = [
  ["clientes", "Clientes"],
  ["sites", "Sites"],
  ["mensalidades", "Mensalidades"],
  ["cobrancas", "Cobranças"],
  ["vendas", "Funil de vendas"],
  ["anotacoes", "Anotações"],
  ["contratos", "Contratos"],
] as const;

export default async function ConfiguracoesPage({ searchParams }: { searchParams: Promise<{ "bem-vindo"?: string }> }) {
  const { supabase, email } = await requireAdmin();
  const conta = email || "a conta da demonstração";
  const sp = await searchParams;
  const [s, { data: fatores }, { data: ia }, { data: tokens }] = await Promise.all([
    lerSettings(),
    supabase.auth.mfa.listFactors(),
    supabase.from("ia_config").select("provider, model, key_last4").maybeSingle(),
    supabase.from("mcp_tokens").select("id, nome, last4, created_at, last_used_at").is("revoked_at", null).order("created_at", { ascending: false }),
  ]);
  const ativo = fatores?.totp?.find((f) => f.status === "verified")?.id ?? null;

  return (
    <>
      <Cabecalho titulo="Configurações" descricao={`Conectado como ${conta}.`} />
      {sp["bem-vindo"] && (
        <div className="mb-5">
          <Aviso tom="bom" icone="check">
            Conta criada. Você é o dono do painel e o cadastro de novas contas já foi fechado. Comece colocando o nome e a cor da sua marca.
          </Aviso>
        </div>
      )}

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <FormularioMarca s={s} />

        <div className="min-w-0 space-y-3">
          {MODO_DEMO ? (
            <section className="card p-5 sm:p-6">
              <h2 className="text-[16px] font-semibold">Verificação em duas etapas</h2>
              <p className="mt-1 text-[14px] text-ink-2">{AVISOS_DEMO.mfa}</p>
              <BotaoBloqueado aviso={AVISOS_DEMO.mfa} className="btn btn-secondary mt-4">
                Ativar agora
              </BotaoBloqueado>
            </section>
          ) : (
            <DuasEtapas initialActiveId={ativo} issuer={s.company_name} />
          )}

          <section className="card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[16px] font-semibold">Exportar dados</h2>
                <p className="mt-1 text-[14px] text-ink-2">Seus dados são seus. Baixe um backup completo ou uma planilha por assunto.</p>
              </div>
              <Icone3D nome="pasta" tamanho={48} />
            </div>
            {MODO_DEMO ? (
              <BotaoBloqueado aviso={AVISOS_DEMO.exportar} className="btn btn-secondary mt-4 w-full sm:w-auto">
                <Icone nome="baixar" />
                Backup completo (JSON)
              </BotaoBloqueado>
            ) : (
              <a href="/api/exportar?formato=json" className="btn btn-secondary mt-4 w-full sm:w-auto" download>
                <Icone nome="baixar" />
                Backup completo (JSON)
              </a>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              {CSVS.map(([id, nome]) =>
                MODO_DEMO ? (
                  <BotaoBloqueado key={id} aviso={AVISOS_DEMO.exportar} className="btn btn-ghost btn-sm justify-start">
                    <Icone nome="baixar" className="size-4" />
                    {nome} (CSV)
                  </BotaoBloqueado>
                ) : (
                  <a key={id} href={`/api/exportar?formato=csv&tabela=${id}`} className="btn btn-ghost btn-sm justify-start" download>
                    <Icone nome="baixar" className="size-4" />
                    {nome} (CSV)
                  </a>
                ),
              )}
            </div>
          </section>
        </div>
      </div>

      <div className="mt-3">
        <ConfigContrato s={s} />
      </div>

      <div className="mt-3 grid items-start gap-3 xl:grid-cols-2">
        <ConfigIA provedor={ia && provedorValido(ia.provider) ? ia.provider : "anthropic"} modelo={ia?.model ?? "claude-sonnet-5-5"} last4={ia?.key_last4 ?? null} demo={MODO_DEMO} nome={s.assistant_name} />
        <ConfigConector tokens={(tokens ?? []) as TokenMCP[]} demo={MODO_DEMO} />
      </div>
    </>
  );
}
