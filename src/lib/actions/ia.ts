"use server";
import { generateText } from "ai";
import { MODO_DEMO } from "@/lib/demo";
import { hojeISO } from "@/lib/format";
import { erroAmigavel } from "@/lib/ia/erros";
import { criarModelo } from "@/lib/ia/modelo";
import { modeloValido, provedorValido, type Provedor } from "@/lib/ia/provedores";
import { assertAdmin } from "@/lib/supabase/admin-guard";
import type { Resposta } from "@/components/Formulario";
import { marcarPago } from "./financeiro";
import { data, ErroCampo, mensagemErro, revalidar, texto, umDe, uuid } from "./util";

/* ------------------------------------------------------------------ chave e modelo */

export async function salvarIA(_: Resposta, fd: FormData): Promise<Resposta> {
  try {
    if (MODO_DEMO) return { erro: "Na demonstração a chave fica só no seu navegador (campo dentro do assistente)." };
    const supabase = await assertAdmin();
    const provedor = String(fd.get("provider") ?? "");
    const modelo = texto(fd, "model", 120, true, "Modelo");
    if (!provedorValido(provedor)) throw new ErroCampo("Escolha um provedor.");
    if (!modeloValido(modelo)) throw new ErroCampo("Nome de modelo inválido.");
    const chave = String(fd.get("chave") ?? "").trim();
    if (chave.length > 400) throw new ErroCampo("Chave longa demais.");
    const { error } = await supabase.rpc("ia_salvar", { p_provider: provedor, p_model: modelo, p_chave: chave || null });
    if (error) throw error;
    revalidar();
    return { ok: chave ? "Chave guardada com segurança. Ela não aparece mais na tela." : "Provedor e modelo salvos." };
  } catch (e) {
    return mensagemErro(e);
  }
}

export async function removerChaveIA(): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    const { error } = await supabase.rpc("ia_remover_chave");
    if (error) throw error;
    revalidar();
    return { ok: "Chave removida." };
  } catch (e) {
    return mensagemErro(e);
  }
}

/** "Testar conexão": uma pergunta curtinha ao provedor. Na demonstração, usa a chave enviada só para o teste. */
export async function testarConexaoIA(_: Resposta, fd: FormData): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    let provedor: Provedor;
    let modelo: string;
    let chave: string | null;
    if (MODO_DEMO) {
      const p = String(fd.get("provider") ?? "");
      modelo = String(fd.get("model") ?? "");
      chave = String(fd.get("chave") ?? "").trim() || null;
      if (!provedorValido(p) || !modeloValido(modelo) || !chave) return { erro: "Informe provedor, modelo e chave." };
      provedor = p;
    } else {
      const [{ data: cfg }, { data: segredo }] = await Promise.all([supabase.from("ia_config").select("provider, model").eq("id", 1).maybeSingle(), supabase.rpc("ia_ler_chave")]);
      if (!cfg || !segredo) return { erro: "Guarde uma chave primeiro." };
      provedor = cfg.provider as Provedor;
      modelo = cfg.model;
      chave = segredo as string;
    }
    const inicio = Date.now();
    await generateText({ model: criarModelo(provedor, chave, modelo), prompt: "Responda apenas: ok", maxOutputTokens: 400, abortSignal: AbortSignal.timeout(25_000) });
    return { ok: `Conexão funcionando (${((Date.now() - inicio) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s).` };
  } catch (e) {
    return { erro: erroAmigavel(e) };
  }
}

/* ------------------------------------------------------------------ conector MCP */

export async function criarTokenMCP(_: Resposta, fd: FormData): Promise<Resposta & { token?: string }> {
  try {
    if (MODO_DEMO) return { erro: "Na demonstração não dá para criar conexões. No seu painel é só clicar aqui." };
    const supabase = await assertAdmin();
    const nome = texto(fd, "nome", 60) || "Conexão";
    const { data: token, error } = await supabase.rpc("mcp_criar_token", { p_nome: nome });
    if (error) throw error;
    revalidar();
    return { ok: "Conexão criada. Copie agora: o código não aparece de novo.", token: token as string };
  } catch (e) {
    return mensagemErro(e);
  }
}

export async function revogarTokenMCP(id: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Conexão inválida." };
    const { error } = await supabase.rpc("mcp_revogar_token", { p_id: id });
    if (error) throw error;
    revalidar();
    return { ok: "Conexão revogada." };
  } catch (e) {
    return mensagemErro(e);
  }
}

/* ------------------------------------------------------------------ confirmações das propostas do assistente */

export async function confirmarPagamentoIA(id: string, forma: string, quando: string | null): Promise<Resposta> {
  const fd = new FormData();
  fd.set("paid_at", quando && /^\d{4}-\d{2}-\d{2}$/.test(quando) ? quando : hojeISO());
  fd.set("payment_method", forma);
  return marcarPago(id, undefined, fd);
}

export async function confirmarCobrancaIA(p: { cliente_id: string; descricao: string; valor_cents: number; vencimento: string }): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    const fd = new FormData();
    fd.set("descricao", p.descricao);
    fd.set("vencimento", p.vencimento);
    if (!uuid(p.cliente_id)) return { erro: "Cliente inválido." };
    if (!Number.isInteger(p.valor_cents) || p.valor_cents <= 0 || p.valor_cents > 100_000_000) return { erro: "Valor inválido." };
    const descricao = texto(fd, "descricao", 120, true, "Descrição");
    const vencimento = data(fd, "vencimento", true, "Vencimento")!;
    const kind = umDe(new FormData(), "x", ["avulsa"] as const, "avulsa");
    const { error } = await supabase.from("charges").insert({ client_id: p.cliente_id, kind, description: descricao, amount_cents: p.valor_cents, due_date: vencimento });
    if (error) throw error;
    revalidar();
    return { ok: "Cobrança criada." };
  } catch (e) {
    return mensagemErro(e);
  }
}

/* ------------------------------------------------------------------ nome do assistente */

/** Nome que aparece no chat (ex.: "Bia", "Max"). Não é segredo; na demonstração volta ao padrão a cada hora. */
export async function salvarNomeAssistente(_: Resposta, fd: FormData): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    const nome = texto(fd, "assistant_name", 30) || "Assistente";
    const { error } = await supabase.from("settings").update({ assistant_name: nome }).eq("id", 1);
    if (error) throw error;
    revalidar();
    return { ok: `Pronto: o assistente agora se chama ${nome}.` };
  } catch (e) {
    return mensagemErro(e);
  }
}
