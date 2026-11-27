"use server";
import { redirect } from "next/navigation";
import { parseCentavos } from "@/lib/format";
import { assertAdmin } from "@/lib/supabase/admin-guard";
import type { Resposta } from "@/components/Formulario";
import type { Etapa } from "@/lib/types";
import { data, digitos, email, ErroCampo, mensagemErro, revalidar, texto, umDe, uuid } from "./util";

const ETAPAS = ["novo", "conversa", "proposta", "fechado", "perdido"] as const;

export async function salvarLead(id: string | null, _: Resposta, fd: FormData): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    const valor = parseCentavos(fd.get("value"));
    if (fd.get("value") && valor == null) throw new ErroCampo("Valor inválido. Exemplo: 2.500,00");
    const dados = {
      name: texto(fd, "name", 120, true, "Nome"),
      company: texto(fd, "company", 120),
      whatsapp: digitos(fd, "whatsapp", 15, "WhatsApp"),
      email: email(fd, "email"),
      source: texto(fd, "source", 60),
      value_cents: valor ?? 0,
      stage: umDe(fd, "stage", ETAPAS, "novo"),
      next_follow_up: data(fd, "next_follow_up", false, "Próximo contato"),
      notes: texto(fd, "notes", 4000),
    };
    if (id) {
      if (!uuid(id)) return { erro: "Lead inválido." };
      const { error } = await supabase.from("leads").update(dados).eq("id", id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("leads").insert(dados);
      if (error) throw error;
    }
    revalidar();
  } catch (e) {
    return mensagemErro(e);
  }
  redirect("/vendas");
}

export async function moverLead(id: string, etapa: Etapa): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id) || !(ETAPAS as readonly string[]).includes(etapa)) return { erro: "Movimento inválido." };
    const { error } = await supabase.from("leads").update({ stage: etapa }).eq("id", id);
    if (error) throw error;
    revalidar();
    return { ok: "Movido." };
  } catch (e) {
    return mensagemErro(e);
  }
}

export async function excluirLead(id: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Lead inválido." };
    const { error } = await supabase.from("leads").delete().eq("id", id);
    if (error) throw error;
    revalidar();
  } catch (e) {
    return mensagemErro(e);
  }
  redirect("/vendas");
}

export async function converterLead(id: string): Promise<Resposta> {
  let clienteId = "";
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Lead inválido." };
    const { data: novo, error } = await supabase.rpc("converter_lead", { p_lead: id });
    if (error) throw error;
    clienteId = novo as string;
    revalidar();
  } catch (e) {
    return mensagemErro(e);
  }
  redirect(`/clientes/${clienteId}?novo=1`);
}
