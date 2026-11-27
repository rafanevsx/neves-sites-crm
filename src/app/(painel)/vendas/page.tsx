import { Icone } from "@/components/Icone";
import { BarrasHorizontais } from "@/components/graficos/kit";
import { Cartao, LinkBotao, Vazio } from "@/components/ui";
import { Quadro } from "@/components/vendas/Quadro";
import { brlRedondo, hojeISO, plural } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import { ETAPAS, type Lead } from "@/lib/types";

export const metadata = { title: "Vendas" };

export default async function VendasPage() {
  const { supabase } = await requireAdmin();
  const hoje = hojeISO();
  const { data } = await supabase.from("leads").select("*").order("next_follow_up", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false });
  const leads = (data ?? []) as Lead[];
  const abertos = leads.filter((l) => ["novo", "conversa", "proposta"].includes(l.stage));
  const fechados = leads.filter((l) => l.stage === "fechado").length;
  const perdidos = leads.filter((l) => l.stage === "perdido").length;
  // funil acumulado: quem está numa etapa passou pelas anteriores (perdidos contam só como contato)
  const ordem = ["novo", "conversa", "proposta", "fechado"] as const;
  const funil = ordem.map((id, i) => ({ id, nome: ETAPAS.find((e) => e.id === id)!.nome, n: i === 0 ? leads.length : leads.filter((l) => ordem.indexOf(l.stage as (typeof ordem)[number]) >= i).length }));
  const taxa = fechados + perdidos ? Math.round((fechados / (fechados + perdidos)) * 100) : null;

  return (
    <>
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] lg:text-[28px]">Vendas</h1>
          <p className="mt-1 text-[14.5px] text-ink-2">
            {leads.length
              ? `${plural(abertos.length, "negociação aberta", "negociações abertas")}, ${brlRedondo(abertos.reduce((t, l) => t + l.value_cents, 0))} em propostas${taxa != null ? ` · ${taxa}% das decididas viraram venda` : ""}.`
              : "Acompanhe cada contato até virar cliente."}
          </p>
        </div>
        <LinkBotao href="/vendas/novo" tipo="primary">
          <Icone nome="mais" />
          Novo contato
        </LinkBotao>
      </header>
      {leads.length === 0 ? (
        <div className="card">
          <Vazio icone="aperto-de-mao" titulo="Seu funil está vazio" texto="Cadastre quem pediu orçamento. Marque a data de retorno e o painel lembra você. Quando fechar, transforme em cliente com um clique." acao={<LinkBotao href="/vendas/novo" tipo="primary">Adicionar primeiro contato</LinkBotao>} />
        </div>
      ) : (
        <>
          <div className="mb-5 grid gap-3 lg:grid-cols-2">
            <Cartao rotulo="Conversão do funil" icone="funil" extra={<p className="mt-1 text-[13px] text-ink-3">quantos contatos chegaram em cada etapa</p>}>
              <div className="mt-4">
                <BarrasHorizontais
                  titulo="Contatos que chegaram em cada etapa"
                  itens={funil.map((f, i) => ({ rotulo: f.nome, valor: f.n, texto: String(f.n), sub: i === 0 ? "100%" : `${leads.length ? Math.round((f.n / leads.length) * 100) : 0}%`, tom: f.id === "fechado" ? "bom" : "marca" }))}
                />
              </div>
            </Cartao>
            <Cartao rotulo="Valor em cada etapa" icone="moedas" extra={<p className="mt-1 text-[13px] text-ink-3">soma das propostas</p>}>
              <div className="mt-4">
                <BarrasHorizontais
                  titulo="Valor das propostas por etapa"
                  itens={ETAPAS.map((e) => {
                    const v = leads.filter((l) => l.stage === e.id).reduce((t, l) => t + l.value_cents, 0);
                    return { rotulo: e.nome, valor: v, texto: brlRedondo(v), tom: e.id === "fechado" ? "bom" : e.id === "perdido" ? "neutro" : "marca" };
                  })}
                />
              </div>
            </Cartao>
          </div>
          <Quadro leads={leads} hoje={hoje} />
        </>
      )}
    </>
  );
}
