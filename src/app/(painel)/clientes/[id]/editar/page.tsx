import { notFound } from "next/navigation";
import { FormularioCliente } from "@/components/clientes/FormularioCliente";
import { BotaoConfirmar } from "@/components/Formulario";
import { Cabecalho } from "@/components/ui";
import { excluirCliente } from "@/lib/actions/clientes";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import type { Cliente } from "@/lib/types";

export const metadata = { title: "Editar cliente" };

export default async function EditarClientePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const cliente = data as Cliente;
  return (
    <>
      <Cabecalho titulo={`Editar ${cliente.name}`} voltar={{ href: `/clientes/${id}`, texto: cliente.name }} />
      <FormularioCliente cliente={cliente} />
      <section className="mt-8 max-w-3xl rounded-[var(--radius-lg)] border border-line p-5">
        <h2 className="font-semibold">Excluir cliente</h2>
        <p className="mt-1 text-[14px] text-ink-2">Apaga o cliente junto com os sites, mensalidades, cobranças e anotações dele. Não dá para desfazer. Se ele só parou de pagar, prefira marcar como cancelado.</p>
        <div className="mt-4">
          <BotaoConfirmar acao={excluirCliente.bind(null, id)} texto="Excluir cliente" pergunta={`Apagar ${cliente.name} e tudo ligado a ele?`} confirmar="Sim, excluir" tipo="secondary" />
        </div>
      </section>
    </>
  );
}
