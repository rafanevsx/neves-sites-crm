import { notFound } from "next/navigation";
import { BotaoConfirmar } from "@/components/Formulario";
import { FormularioSite } from "@/components/sites/FormularioSite";
import { Cabecalho } from "@/components/ui";
import { excluirSite } from "@/lib/actions/sites";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import type { Site } from "@/lib/types";

export const metadata = { title: "Editar site" };

export default async function EditarSitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const [{ data }, { data: clientes }] = await Promise.all([supabase.from("sites").select("*").eq("id", id).maybeSingle(), supabase.from("clients").select("id, name").order("name")]);
  if (!data) notFound();
  const site = data as Site;
  return (
    <>
      <Cabecalho titulo={`Editar ${site.name}`} voltar={{ href: `/sites/${id}`, texto: site.name }} />
      <FormularioSite site={site} clientes={clientes ?? []} />
      <section className="mt-8 max-w-3xl rounded-[var(--radius-lg)] border border-line p-5">
        <h2 className="font-semibold">Excluir site</h2>
        <p className="mt-1 text-[14px] text-ink-2">Apaga o site e todo o histórico de checagens. As cobranças continuam no cliente.</p>
        <div className="mt-4">
          <BotaoConfirmar acao={excluirSite.bind(null, id)} texto="Excluir site" pergunta={`Apagar ${site.name}?`} confirmar="Sim, excluir" tipo="secondary" />
        </div>
      </section>
    </>
  );
}
