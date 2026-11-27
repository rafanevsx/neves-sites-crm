"use server";
import { redirect } from "next/navigation";
import type { Resposta } from "@/components/Formulario";
import { documentoValido, emailValido, normalizarDados, progresso, soDigitos } from "@/lib/contrato/modelo";
import { hojeISO } from "@/lib/format";
import { assertAdmin } from "@/lib/supabase/admin-guard";
import { ErroCampo, mensagemErro, revalidar, texto, umDe, uuid } from "./util";

/** Configurações > Dados para contratos (o CONTRATADO é você). */
export async function salvarDadosContratado(_: Resposta, fd: FormData): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    const tipo = umDe(fd, "business_person_type", ["pf", "pj"] as const, "pf");
    const documento = soDigitos(texto(fd, "business_document", 30));
    if (documento && !documentoValido(tipo, documento)) throw new ErroCampo(tipo === "pj" ? "CNPJ inválido. Confira os números." : "CPF inválido. Confira os números.");
    const email = texto(fd, "business_email", 160);
    if (email && !emailValido(email)) throw new ErroCampo("E-mail inválido.");
    const { error } = await supabase
      .from("settings")
      .update({ business_person_type: tipo, business_document: documento, business_address: texto(fd, "business_address", 300), business_email: email, business_city: texto(fd, "business_city", 80) })
      .eq("id", 1);
    if (error) throw error;
    revalidar();
    return { ok: "Dados salvos. Eles já entram nos próximos contratos." };
  } catch (e) {
    return mensagemErro(e);
  }
}

export type RespostaContrato = { ok?: string; erro?: string; id?: string };

/** Salva o contrato (cria ou atualiza). Fica "completo" quando todos os campos obrigatórios estão válidos. */
export async function salvarContrato(entrada: { id: string | null; clienteId: string | null; dados: unknown }): Promise<RespostaContrato> {
  try {
    const supabase = await assertAdmin();
    const dados = normalizarDados(entrada.dados, hojeISO());
    if (JSON.stringify(dados).length > 50000) return { erro: "Contrato grande demais para salvar." };
    const clienteId = entrada.clienteId && uuid(entrada.clienteId) ? entrada.clienteId : null;
    const linha = {
      client_id: clienteId,
      titulo: `${dados.contratante_nome.trim() || "Sem contratante"} · ${dados.tipo_projeto.trim() || "projeto"}`.slice(0, 160),
      dados,
      status: progresso(dados).completo ? "completo" : "rascunho",
    };
    if (entrada.id) {
      if (!uuid(entrada.id)) return { erro: "Contrato inválido." };
      const { error } = await supabase.from("contratos_gerados").update(linha).eq("id", entrada.id);
      if (error) throw error;
      revalidar();
      return { ok: "Salvo.", id: entrada.id };
    }
    const { data, error } = await supabase.from("contratos_gerados").insert(linha).select("id").single();
    if (error) throw error;
    revalidar();
    return { ok: "Salvo.", id: data.id };
  } catch (e) {
    return mensagemErro(e) ?? { erro: "Não foi possível salvar." };
  }
}

/** Duplica um contrato salvo (data de hoje) e abre a cópia. Usada direto como action de formulário. */
export async function duplicarContrato(id: string): Promise<void> {
  let destino = "/contratos?ver=salvos";
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return;
    const { data: c, error: e1 } = await supabase.from("contratos_gerados").select("client_id, titulo, dados").eq("id", id).single();
    if (e1) throw e1;
    const dados = { ...normalizarDados(c.dados, hojeISO()), data: hojeISO() };
    const { data, error } = await supabase
      .from("contratos_gerados")
      .insert({ client_id: c.client_id, titulo: `${c.titulo} (cópia)`.slice(0, 160), dados, status: progresso(dados).completo ? "completo" : "rascunho" })
      .select("id")
      .single();
    if (error) throw error;
    destino = `/contratos?id=${data.id}`;
    revalidar();
  } catch {
    // sem como mostrar erro num form simples: volta para a lista (o limite da demonstração cai aqui)
  }
  redirect(destino);
}

export async function excluirContrato(id: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Contrato inválido." };
    const { error } = await supabase.from("contratos_gerados").delete().eq("id", id);
    if (error) throw error;
    revalidar();
    return { ok: "Contrato excluído." };
  } catch (e) {
    return mensagemErro(e);
  }
}
