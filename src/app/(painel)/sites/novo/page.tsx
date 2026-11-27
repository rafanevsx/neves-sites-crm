import { FormularioSite } from "@/components/sites/FormularioSite";
import { Cabecalho, LinkBotao, Vazio } from "@/components/ui";
import { requireAdmin } from "@/lib/supabase/admin-guard";

export const metadata = { title: "Novo site" };

export default async function NovoSitePage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { supabase } = await requireAdmin();
  const { cliente } = await searchParams;
  const { data } = await supabase.from("clients").select("id, name").neq("status", "cancelado").order("name");
  return (
    <>
      <Cabecalho titulo="Novo site" descricao="Ao salvar, o painel já faz a primeira checagem." voltar={{ href: cliente ? `/clientes/${cliente}` : "/sites", texto: cliente ? "Cliente" : "Sites" }} />
      {data?.length ? (
        <FormularioSite clientes={data} clienteInicial={cliente} />
      ) : (
        <div className="card">
          <Vazio icone="cliente" titulo="Cadastre um cliente antes" texto="Todo site pertence a um cliente." acao={<LinkBotao href="/clientes/novo" tipo="primary">Novo cliente</LinkBotao>} />
        </div>
      )}
    </>
  );
}
