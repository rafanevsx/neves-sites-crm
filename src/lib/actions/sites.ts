"use server";
import { redirect } from "next/navigation";
import { checarSite } from "@/lib/monitor";
import { parseCentavos } from "@/lib/format";
import { assertAdmin } from "@/lib/supabase/admin-guard";
import type { Resposta } from "@/components/Formulario";
import { data, ErroCampo, mensagemErro, revalidar, texto, url, uuid } from "./util";

export async function salvarSite(id: string | null, _: Resposta, fd: FormData): Promise<Resposta> {
  let destino = "";
  try {
    const supabase = await assertAdmin();
    const clientId = String(fd.get("client_id") ?? "");
    if (!uuid(clientId)) throw new ErroCampo("Escolha o cliente dono do site.");
    const preco = parseCentavos(fd.get("setup_price"));
    if (fd.get("setup_price") && preco == null) throw new ErroCampo("Valor da implantação inválido.");
    const endereco = url(fd, "url", "Endereço do site");
    const dados = {
      client_id: clientId,
      name: texto(fd, "name", 120, true, "Nome do site"),
      url: endereco,
      platform: texto(fd, "platform", 80),
      domain: texto(fd, "domain", 253).toLowerCase() || new URL(endereco).hostname.replace(/^www\./, ""),
      domain_expires_on: data(fd, "domain_expires_on", false, "Vencimento do domínio"),
      delivered_on: data(fd, "delivered_on", false, "Data de entrega"),
      setup_price_cents: preco ?? 0,
      monitor: fd.get("monitor") === "on",
      notes: texto(fd, "notes", 4000),
    };
    if (id) {
      if (!uuid(id)) return { erro: "Site inválido." };
      const { error } = await supabase.from("sites").update(dados).eq("id", id);
      if (error) throw error;
      destino = `/sites/${id}`;
    } else {
      const { data: novo, error } = await supabase.from("sites").insert(dados).select("id").single();
      if (error) throw error;
      destino = `/sites/${novo.id}`;
      // primeira checagem na hora, para o site já aparecer com status
      if (dados.monitor) {
        const r = await checarSite(dados.url);
        await supabase.from("site_checks").insert({ site_id: novo.id, source: "manual", ...r });
      }
    }
    revalidar();
  } catch (e) {
    return mensagemErro(e);
  }
  redirect(destino);
}

export async function excluirSite(id: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Site inválido." };
    const { error } = await supabase.from("sites").delete().eq("id", id);
    if (error) throw error;
    revalidar();
  } catch (e) {
    return mensagemErro(e);
  }
  redirect("/sites");
}

/** Botão "Testar agora": abre o site daqui do servidor do painel e grava o resultado. */
export async function testarSite(id: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Site inválido." };
    const { data: site, error } = await supabase.from("sites").select("url").eq("id", id).single();
    if (error) throw error;
    const r = await checarSite(site.url);
    const { error: e2 } = await supabase.from("site_checks").insert({ site_id: id, source: "manual", ...r });
    if (e2) throw e2;
    revalidar();
    return r.ok ? { ok: `No ar. Respondeu em ${r.response_ms} ms (HTTP ${r.http_status}).` } : { erro: `Fora do ar: ${r.error}` };
  } catch (e) {
    return mensagemErro(e);
  }
}
