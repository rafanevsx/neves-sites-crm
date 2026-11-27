import "server-only";
import { tool } from "ai";
import { z } from "zod";
import type { createClient } from "@/lib/supabase/server";
import type { Settings } from "@/lib/types";
import { linkWhatsApp, mensagemCobranca } from "@/lib/whatsapp";

type Cliente = Awaited<ReturnType<typeof createClient>>;

const mes = z.string().regex(/^\d{4}-\d{2}$/).optional().describe("Mês no formato AAAA-MM. Vazio = mês atual.");

/**
 * Ferramentas do assistente. As de leitura chamam a função ia_ferramenta do banco com a sessão do dono
 * (a RLS vale). As propor_* não escrevem nada: devolvem um rascunho que vira um cartão de confirmação.
 */
export function criarFerramentas(supabase: Cliente, settings: Settings) {
  const consultar = async (nome: string, args: Record<string, unknown> = {}) => {
    const { data, error } = await supabase.rpc("ia_ferramenta", { p_nome: nome, p_args: args });
    if (error) throw new Error("Não foi possível ler os dados do painel.");
    return data;
  };

  return {
    resumo_do_mes: tool({
      description: "Resumo financeiro e operacional do mês: MRR, previsto, recebido, falta receber, atrasos, sites no ar e fora, clientes ativos, negociações abertas.",
      inputSchema: z.object({ mes }),
      execute: (a) => consultar("resumo_do_mes", a),
    }),
    listar_cobrancas: tool({
      description: "Lista cobranças com cliente, valor, vencimento e situação (pendente, atrasado, pago, cancelada). Filtros opcionais.",
      inputSchema: z.object({
        situacao: z.enum(["pendente", "atrasado", "pago", "cancelada"]).optional(),
        mes,
        cliente: z.string().max(80).optional().describe("Parte do nome do cliente ou da empresa"),
        limite: z.number().int().min(1).max(100).optional(),
      }),
      execute: (a) => consultar("listar_cobrancas", a),
    }),
    listar_clientes: tool({
      description: "Lista clientes com situação, mensalidade, quanto está atrasado e quantos sites têm.",
      inputSchema: z.object({ situacao: z.enum(["ativo", "pausado", "cancelado"]).optional(), busca: z.string().max(80).optional() }),
      execute: (a) => consultar("listar_clientes", a),
    }),
    detalhe_cliente: tool({
      description: "Ficha de um cliente: contato, sites, mensalidades, cobranças recentes e anotações. Informe o id ou parte do nome.",
      inputSchema: z.object({ id: z.string().uuid().optional(), nome: z.string().max(80).optional() }),
      execute: (a) => consultar("detalhe_cliente", a),
    }),
    listar_sites: tool({
      description: "Sites com status (up = no ar, down = fora do ar), código HTTP, tempo de resposta, disponibilidade 24h/7d/30d e vencimento do domínio.",
      inputSchema: z.object({ status: z.enum(["up", "down"]).optional() }),
      execute: (a) => consultar("listar_sites", a),
    }),
    incidentes: tool({
      description: "Quedas dos sites (incidentes) nos últimos N dias.",
      inputSchema: z.object({ dias: z.number().int().min(1).max(365).optional() }),
      execute: (a) => consultar("incidentes", a),
    }),
    funil: tool({
      description: "Funil de vendas: contatos e valor por etapa, e quem precisa de retorno.",
      inputSchema: z.object({}),
      execute: () => consultar("funil"),
    }),
    mrr_historico: tool({
      description: "Evolução da receita recorrente mensal (MRR) mês a mês.",
      inputSchema: z.object({ meses: z.number().int().min(1).max(36).optional() }),
      execute: (a) => consultar("mrr_historico", a),
    }),

    // ---------------- propostas: nada é gravado; o dono confirma no cartão
    propor_cobranca_whatsapp: tool({
      description: "Prepara a mensagem de cobrança de uma cobrança pendente ou atrasada, com o link do WhatsApp do cliente. Não envia nada: o dono decide.",
      inputSchema: z.object({ cobranca_id: z.string().uuid() }),
      execute: async ({ cobranca_id }) => {
        const { data: c } = await supabase.from("charges").select("id, description, amount_cents, due_date, competencia, status, clients(name, whatsapp)").eq("id", cobranca_id).maybeSingle();
        if (!c) return { erro: "Cobrança não encontrada." };
        const cli = c.clients as unknown as { name: string; whatsapp: string } | null;
        const mensagem = mensagemCobranca(c, cli?.name ?? "", settings);
        return { tipo: "whatsapp", cliente: cli?.name, valor_cents: c.amount_cents, vencimento: c.due_date, mensagem, link: cli?.whatsapp ? linkWhatsApp(cli.whatsapp, mensagem) : null };
      },
    }),
    propor_marcar_pago: tool({
      description: "Propõe marcar uma cobrança como paga. Mostra um cartão para o dono confirmar; não grava nada.",
      inputSchema: z.object({
        cobranca_id: z.string().uuid(),
        forma: z.enum(["pix", "cartao", "boleto", "dinheiro", "transferencia"]).optional(),
        data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Data do pagamento AAAA-MM-DD. Vazio = hoje."),
      }),
      execute: async ({ cobranca_id, forma, data }) => {
        const { data: c } = await supabase.from("charges").select("id, description, amount_cents, due_date, status, clients(name)").eq("id", cobranca_id).maybeSingle();
        if (!c) return { erro: "Cobrança não encontrada." };
        if (c.status === "pago") return { erro: "Essa cobrança já está paga." };
        return { tipo: "marcar_pago", cobranca_id: c.id, cliente: (c.clients as unknown as { name: string } | null)?.name, descricao: c.description, valor_cents: c.amount_cents, forma: forma ?? "pix", data: data ?? null };
      },
    }),
    propor_nova_cobranca: tool({
      description: "Propõe uma cobrança avulsa nova (extra, implantação). Mostra um cartão para o dono confirmar; não grava nada.",
      inputSchema: z.object({
        cliente_id: z.string().uuid(),
        descricao: z.string().min(1).max(120),
        valor_cents: z.number().int().min(1).max(100_000_000),
        vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
      execute: async (a) => {
        const { data: cli } = await supabase.from("clients").select("id, name").eq("id", a.cliente_id).maybeSingle();
        if (!cli) return { erro: "Cliente não encontrado." };
        return { tipo: "nova_cobranca", cliente: cli.name, ...a };
      },
    }),
  };
}
