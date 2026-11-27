import { Cabecalho } from "@/components/ui";
import { FormularioLead } from "@/components/vendas/FormularioLead";
import { requireAdmin } from "@/lib/supabase/admin-guard";

export const metadata = { title: "Novo contato" };

export default async function NovoLeadPage() {
  await requireAdmin();
  return (
    <>
      <Cabecalho titulo="Novo contato" descricao="Alguém que pediu orçamento ou que você está prospectando." voltar={{ href: "/vendas", texto: "Vendas" }} />
      <FormularioLead />
    </>
  );
}
