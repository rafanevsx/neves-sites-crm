"use server";
import { redirect } from "next/navigation";
import { MODO_DEMO } from "@/lib/demo";
import { assertAdmin } from "@/lib/supabase/admin-guard";
import type { Resposta } from "@/components/Formulario";
import { digitos, email, imagem, mensagemErro, revalidar, texto, umDe, uuid } from "./util";

const STATUS = ["ativo", "pausado", "cancelado"] as const;

export async function salvarCliente(id: string | null, _: Resposta, fd: FormData): Promise<Resposta> {
  let destino = "";
  try {
    const supabase = await assertAdmin();
    const dados = {
      name: texto(fd, "name", 120, true, "Nome"),
      company: texto(fd, "company", 120),
      whatsapp: digitos(fd, "whatsapp", 15, "WhatsApp"),
      email: email(fd, "email"),
      document: texto(fd, "document", 30),
      person_type: umDe(fd, "person_type", ["pf", "pj"] as const, "pf"),
      address: texto(fd, "address", 300),
      representative: texto(fd, "representative", 160),
      notes: texto(fd, "notes", 4000),
      photo_url: imagem(fd, "photo_url"),
      status: umDe(fd, "status", STATUS, "ativo"),
    };
    if (MODO_DEMO) delete (dados as Partial<typeof dados>).photo_url; // demonstração: sem envio de imagens
    if (id) {
      if (!uuid(id)) return { erro: "Cliente inválido." };
      const { error } = await supabase.from("clients").update(dados).eq("id", id);
      if (error) throw error;
      destino = `/clientes/${id}`;
    } else {
      const { data, error } = await supabase.from("clients").insert(dados).select("id").single();
      if (error) throw error;
      destino = `/clientes/${data.id}`;
    }
    revalidar();
  } catch (e) {
    return mensagemErro(e);
  }
  redirect(destino);
}

export async function excluirCliente(id: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Cliente inválido." };
    const { error } = await supabase.from("clients").delete().eq("id", id);
    if (error) throw error;
    revalidar();
  } catch (e) {
    return mensagemErro(e);
  }
  redirect("/clientes");
}

export async function adicionarNota(clientId: string, _: Resposta, fd: FormData): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(clientId)) return { erro: "Cliente inválido." };
    const body = texto(fd, "body", 4000, true, "Anotação");
    const { error } = await supabase.from("client_notes").insert({ client_id: clientId, body });
    if (error) throw error;
    revalidar();
    return { ok: "Anotação salva." };
  } catch (e) {
    return mensagemErro(e);
  }
}

export async function excluirNota(id: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Anotação inválida." };
    const { error } = await supabase.from("client_notes").delete().eq("id", id);
    if (error) throw error;
    revalidar();
  } catch (e) {
    return mensagemErro(e);
  }
}
