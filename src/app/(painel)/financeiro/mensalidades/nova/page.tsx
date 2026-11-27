import { FormularioContrato } from "@/components/financeiro/FormularioContrato";
import { Cabecalho } from "@/components/ui";
import { requireAdmin } from "@/lib/supabase/admin-guard";

export const metadata = { title: "Nova mensalidade" };

export default async function NovaMensalidadePage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { supabase } = await requireAdmin();
  const { cliente } = await searchParams;
  const [{ data: clientes }, { data: sites }] = await Promise.all([supabase.from("clients").select("id, name").neq("status", "cancelado").order("name"), supabase.from("sites").select("id, name, client_id").order("name")]);
  return (
    <>
      <Cabecalho titulo="Nova mensalidade" descricao="Valor fixo cobrado todo mês no mesmo dia." voltar={{ href: cliente ? `/clientes/${cliente}` : "/financeiro?ver=mensalidades", texto: cliente ? "Cliente" : "Mensalidades" }} />
      <FormularioContrato clientes={clientes ?? []} sites={sites ?? []} clienteInicial={cliente} />
    </>
  );
}
