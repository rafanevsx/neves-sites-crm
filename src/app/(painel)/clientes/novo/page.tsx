import { FormularioCliente } from "@/components/clientes/FormularioCliente";
import { Cabecalho } from "@/components/ui";
import { requireAdmin } from "@/lib/supabase/admin-guard";

export const metadata = { title: "Novo cliente" };

export default async function NovoClientePage() {
  await requireAdmin();
  return (
    <>
      <Cabecalho titulo="Novo cliente" descricao="Só o nome é obrigatório. O resto você completa quando quiser." voltar={{ href: "/clientes", texto: "Clientes" }} />
      <FormularioCliente />
    </>
  );
}
