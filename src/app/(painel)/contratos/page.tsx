import Link from "next/link";
import { EditorContrato, type ClienteContrato } from "@/components/contratos/EditorContrato";
import { Abas, Cabecalho, LinkBotao, Selo, Vazio } from "@/components/ui";
import { duplicarContrato, excluirContrato } from "@/lib/actions/contratos";
import { dadosVazios, normalizarDados, soDigitos, type DadosContrato } from "@/lib/contrato/modelo";
import { dataHora, hojeISO } from "@/lib/format";
import { lerSettings } from "@/lib/marca";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import { MenuAcoes } from "@/components/MenuAcoes";

export const metadata = { title: "Contratos" };

type Busca = { cliente?: string; id?: string; ver?: string };
const UUID = /^[0-9a-f-]{36}$/i;

export default async function ContratosPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const hoje = hojeISO();
  const [s, { data: clientes }, { data: salvos }] = await Promise.all([
    lerSettings(),
    supabase.from("clients").select("id, name, company, document, person_type, address, representative").neq("status", "cancelado").order("name"),
    supabase.from("contratos_gerados").select("id, titulo, status, updated_at, client_id").order("updated_at", { ascending: false }).limit(100),
  ]);
  const verSalvos = sp.ver === "salvos";

  // o CONTRATADO vem de Configurações; foro e local saem da cidade cadastrada lá
  const cidade = s.business_city.trim();
  const padraoContratado: Partial<DadosContrato> = {
    contratado_tipo: s.business_person_type,
    contratado_nome: s.owner_name && s.business_person_type === "pf" ? s.owner_name : s.company_name,
    contratado_documento: soDigitos(s.business_document),
    contratado_endereco: s.business_address,
    contratado_email: s.business_email,
    foro_cidade_uf: cidade,
    local_assinatura: cidade.split("/")[0]?.trim() ?? "",
  };

  let inicial: DadosContrato = { ...dadosVazios(hoje), ...padraoContratado };
  let id: string | null = null;
  let clienteId: string | null = null;
  let aviso: string | null = null;

  if (sp.id && UUID.test(sp.id)) {
    const { data } = await supabase.from("contratos_gerados").select("id, client_id, dados").eq("id", sp.id).maybeSingle();
    if (data) {
      inicial = normalizarDados(data.dados, hoje);
      id = data.id;
      clienteId = data.client_id;
    } else aviso = "Esse contrato não existe mais. Começamos um novo.";
  } else if (sp.cliente && UUID.test(sp.cliente)) {
    const c = (clientes ?? []).find((x) => x.id === sp.cliente);
    if (c) {
      const pj = c.person_type === "pj";
      clienteId = c.id;
      inicial = {
        ...inicial,
        contratante_tipo: pj ? "pj" : "pf",
        contratante_nome: pj ? c.company || c.name : c.name,
        contratante_documento: soDigitos(c.document),
        contratante_endereco: c.address,
        contratante_representante: pj ? c.representative || c.name : "",
      };
    }
  }

  return (
    <>
      <Cabecalho
        titulo="Contratos"
        descricao="Preencha à esquerda e veja o contrato se completar ao lado. Quando tudo estiver certo, baixe o PDF."
        acoes={
          <Abas
            rotulo="Contratos"
            itens={[
              { href: "/contratos", nome: id ? "Editando" : "Novo contrato", ativo: !verSalvos },
              { href: "/contratos?ver=salvos", nome: "Salvos", ativo: verSalvos, n: salvos?.length ?? 0 },
            ]}
          />
        }
      />

      {verSalvos ? (
        salvos && salvos.length > 0 ? (
          <ul className="card divide-y divide-line">
            {salvos.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
                <div className="min-w-0 flex-1">
                  <Link href={`/contratos?id=${c.id}`} className="block truncate text-[15px] font-medium hover:underline">
                    {c.titulo || "Contrato sem título"}
                  </Link>
                  <p className="mt-0.5 flex items-center gap-2 text-[12.5px] text-ink-3">
                    <Selo tom={c.status === "completo" ? "bom" : "neutro"}>{c.status === "completo" ? "Completo" : "Rascunho"}</Selo>
                    atualizado em {dataHora(c.updated_at)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <LinkBotao href={`/contratos?id=${c.id}`} tipo="secondary" className="btn-sm">
                    Abrir
                  </LinkBotao>
                  <MenuAcoes
                    rotulo={`Opções do contrato ${c.titulo}`}
                    titulo={c.titulo || "Contrato"}
                    itens={[
                      { rotulo: "Abrir", icone: "editar", href: `/contratos?id=${c.id}` },
                      { rotulo: "Duplicar", icone: "copiar", acao: duplicarContrato.bind(null, c.id) },
                      { rotulo: "Excluir", icone: "lixo", perigo: true, confirmar: "Excluir este contrato? Não dá para desfazer.", textoConfirmar: "Sim, excluir", acao: excluirContrato.bind(null, c.id) },
                    ]}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Vazio icone="contrato" titulo="Nenhum contrato salvo" texto="Os contratos que você salvar ou baixar em PDF ficam aqui para abrir de novo, duplicar ou excluir." acao={<LinkBotao href="/contratos" tipo="primary">Fazer um contrato</LinkBotao>} />
        )
      ) : (
        <>
          {aviso && <p className="mb-3 rounded-[10px] bg-warn-bg px-3 py-2 text-[13.5px] text-warn">{aviso}</p>}
          <EditorContrato key={id ?? clienteId ?? "novo"} inicial={inicial} id={id} clienteId={clienteId} clientes={(clientes ?? []) as ClienteContrato[]} hoje={hoje} padraoContratado={padraoContratado} />
        </>
      )}
    </>
  );
}
