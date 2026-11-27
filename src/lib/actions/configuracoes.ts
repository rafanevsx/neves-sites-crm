"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/supabase/admin-guard";
import { MODO_DEMO } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";
import type { Resposta } from "@/components/Formulario";
import { digitos, ErroCampo, imagem, mensagemErro, revalidar, texto } from "./util";

export async function salvarConfiguracoes(_: Resposta, fd: FormData): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    const cor = texto(fd, "primary_color", 7).toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(cor)) throw new ErroCampo("Cor inválida. Use o formato #4a47d6.");
    const modelo = texto(fd, "charge_template", 1000, true, "Mensagem de cobrança");
    const dados = {
      company_name: texto(fd, "company_name", 60, true, "Nome do estúdio"),
      owner_name: texto(fd, "owner_name", 60),
      whatsapp: digitos(fd, "whatsapp", 15, "WhatsApp"),
      pix_key: texto(fd, "pix_key", 120),
      charge_template: modelo,
      primary_color: cor,
      logo_url: imagem(fd, "logo_url"),
      avatar_url: imagem(fd, "avatar_url"),
    };
    // demonstração: imagens não mudam (o envio também é bloqueado no Storage)
    if (MODO_DEMO) {
      delete (dados as Partial<typeof dados>).logo_url;
      delete (dados as Partial<typeof dados>).avatar_url;
    }
    const { error } = await supabase.from("settings").update(dados).eq("id", 1);
    if (error) throw error;
    revalidar();
    return { ok: "Configurações salvas. O painel já está com a sua marca." };
  } catch (e) {
    return mensagemErro(e);
  }
}

export async function definirTema(tema: "claro" | "escuro" | "sistema") {
  const c = await cookies();
  if (tema === "sistema") c.delete("tema");
  else c.set("tema", tema, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidar();
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(MODO_DEMO ? "/demo" : "/entrar");
}
