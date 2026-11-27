import { notFound } from "next/navigation";
import { BotaoConfirmar } from "@/components/Formulario";
import { Aviso, Cabecalho, LinkBotao } from "@/components/ui";
import { FormularioLead } from "@/components/vendas/FormularioLead";
import { BotaoConverter } from "@/components/vendas/BotaoConverter";
import { excluirLead } from "@/lib/actions/vendas";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import type { Lead } from "@/lib/types";

export const metadata = { title: "Contato" };

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("leads").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const lead = data as Lead;
  return (
    <>
      <Cabecalho titulo={lead.name} descricao={lead.company || undefined} voltar={{ href: "/vendas", texto: "Vendas" }} acoes={lead.client_id ? <LinkBotao href={`/clientes/${lead.client_id}`}>Ver cliente</LinkBotao> : <BotaoConverter id={id} />} />
      {!lead.client_id && lead.stage === "fechado" && (
        <div className="mb-4 max-w-3xl">
          <Aviso tom="info" icone="check">
            Negócio fechado. Use &quot;Converter em cliente&quot; para levar os dados para Clientes e começar a cobrar.
          </Aviso>
        </div>
      )}
      <FormularioLead lead={lead} />
      <section className="mt-8 max-w-3xl rounded-[var(--radius-lg)] border border-line p-5">
        <h2 className="font-semibold">Excluir contato</h2>
        <p className="mt-1 text-[14px] text-ink-2">Remove do funil. Se ele já virou cliente, o cliente continua.</p>
        <div className="mt-4">
          <BotaoConfirmar acao={excluirLead.bind(null, id)} texto="Excluir contato" pergunta={`Apagar ${lead.name} do funil?`} confirmar="Sim, excluir" tipo="secondary" />
        </div>
      </section>
    </>
  );
}
