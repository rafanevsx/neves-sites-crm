import { notFound } from "next/navigation";
import { FormularioContrato } from "@/components/financeiro/FormularioContrato";
import { BotaoConfirmar } from "@/components/Formulario";
import { Cabecalho } from "@/components/ui";
import { excluirContrato } from "@/lib/actions/financeiro";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import type { Contrato } from "@/lib/types";

export const metadata = { title: "Editar mensalidade" };

export default async function EditarMensalidadePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const [{ data }, { data: clientes }, { data: sites }] = await Promise.all([
    supabase.from("contracts").select("*").eq("id", id).maybeSingle(),
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("sites").select("id, name, client_id").order("name"),
  ]);
  if (!data) notFound();
  const k = data as Contrato;
  return (
    <>
      <Cabecalho titulo="Editar mensalidade" descricao="Mudanças valem para as próximas cobranças. As já criadas não mudam." voltar={{ href: `/clientes/${k.client_id}`, texto: "Cliente" }} />
      <FormularioContrato contrato={k} clientes={clientes ?? []} sites={sites ?? []} />
      <section className="mt-8 max-w-3xl rounded-[var(--radius-lg)] border border-line p-5">
        <h2 className="font-semibold">Excluir mensalidade</h2>
        <p className="mt-1 text-[14px] text-ink-2">As cobranças já criadas continuam no histórico. Para parar de cobrar mantendo o registro, marque como encerrada.</p>
        <div className="mt-4">
          <BotaoConfirmar acao={excluirContrato.bind(null, id, k.client_id)} texto="Excluir mensalidade" pergunta="Apagar esta mensalidade?" confirmar="Sim, excluir" tipo="secondary" />
        </div>
      </section>
    </>
  );
}
