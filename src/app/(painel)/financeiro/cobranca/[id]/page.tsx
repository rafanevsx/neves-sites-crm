import { notFound } from "next/navigation";
import { FormularioCobranca } from "@/components/financeiro/FormularioCobranca";
import { BotaoConfirmar } from "@/components/Formulario";
import { Cabecalho } from "@/components/ui";
import { excluirCobranca } from "@/lib/actions/financeiro";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import type { Cobranca } from "@/lib/types";

export const metadata = { title: "Editar cobrança" };

export default async function EditarCobrancaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const [{ data }, { data: clientes }, { data: sites }] = await Promise.all([
    supabase.from("charges").select("*").eq("id", id).maybeSingle(),
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("sites").select("id, name, client_id").order("name"),
  ]);
  if (!data) notFound();
  const c = data as Cobranca;
  return (
    <>
      <Cabecalho titulo="Editar cobrança" voltar={{ href: `/financeiro?mes=${c.due_date.slice(0, 7)}`, texto: "Financeiro" }} />
      <FormularioCobranca cobranca={c} clientes={clientes ?? []} sites={sites ?? []} />
      {!c.contract_id && (
        <section className="mt-8 max-w-3xl rounded-[var(--radius-lg)] border border-line p-5">
          <h2 className="font-semibold">Excluir cobrança</h2>
          <p className="mt-1 text-[14px] text-ink-2">Some do histórico e dos relatórios. Se o cliente só desistiu, prefira cancelar.</p>
          <div className="mt-4">
            <BotaoConfirmar acao={excluirCobranca.bind(null, id)} texto="Excluir cobrança" pergunta="Apagar esta cobrança?" confirmar="Sim, excluir" tipo="secondary" />
          </div>
        </section>
      )}
    </>
  );
}
