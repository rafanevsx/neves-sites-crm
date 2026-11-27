import { FormularioCobranca } from "@/components/financeiro/FormularioCobranca";
import { Cabecalho } from "@/components/ui";
import { requireAdmin } from "@/lib/supabase/admin-guard";

export const metadata = { title: "Nova cobrança" };

export default async function NovaCobrancaPage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { supabase } = await requireAdmin();
  const { cliente } = await searchParams;
  const [{ data: clientes }, { data: sites }] = await Promise.all([supabase.from("clients").select("id, name").order("name"), supabase.from("sites").select("id, name, client_id").order("name")]);
  return (
    <>
      <Cabecalho titulo="Nova cobrança avulsa" descricao="Para implantação, extras e renovações. Mensalidades são geradas sozinhas." voltar={{ href: cliente ? `/clientes/${cliente}` : "/financeiro", texto: cliente ? "Cliente" : "Financeiro" }} />
      <FormularioCobranca clientes={clientes ?? []} sites={sites ?? []} clienteInicial={cliente} />
    </>
  );
}
