"use server";
import { redirect } from "next/navigation";
import { hojeISO, parseCentavos } from "@/lib/format";
import { assertAdmin } from "@/lib/supabase/admin-guard";
import type { Resposta } from "@/components/Formulario";
import { data, ErroCampo, mensagemErro, revalidar, texto, umDe, uuid } from "./util";

const FORMAS = ["pix", "cartao", "boleto", "dinheiro", "transferencia"] as const;

function valorObrigatorio(fd: FormData, nome: string) {
  const c = parseCentavos(fd.get(nome));
  if (c == null || c <= 0) throw new ErroCampo("Informe um valor maior que zero. Exemplo: 150,00");
  if (c > 100_000_000_00) throw new ErroCampo("Valor alto demais.");
  return c;
}

/* ------------------------------ mensalidades ------------------------------ */

export async function salvarContrato(id: string | null, _: Resposta, fd: FormData): Promise<Resposta> {
  let destino = "";
  try {
    const supabase = await assertAdmin();
    const clientId = String(fd.get("client_id") ?? "");
    if (!uuid(clientId)) throw new ErroCampo("Escolha o cliente.");
    const siteId = String(fd.get("site_id") ?? "");
    const dia = Number(fd.get("due_day"));
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) throw new ErroCampo("O dia de vencimento vai de 1 a 31.");
    const inicio = data(fd, "starts_on", true, "Início")!;
    const fim = data(fd, "ends_on", false, "Fim");
    if (fim && fim < inicio) throw new ErroCampo("O fim não pode ser antes do início.");
    const dados = {
      client_id: clientId,
      site_id: uuid(siteId) ? siteId : null,
      description: texto(fd, "description", 120) || "Mensalidade",
      amount_cents: valorObrigatorio(fd, "amount"),
      due_day: dia,
      starts_on: inicio,
      ends_on: fim,
      status: umDe(fd, "status", ["ativo", "pausado", "encerrado"] as const, "ativo"),
    };
    if (id) {
      if (!uuid(id)) return { erro: "Mensalidade inválida." };
      const { error } = await supabase.from("contracts").update(dados).eq("id", id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("contracts").insert(dados);
      if (error) throw error;
    }
    // já cria a cobrança deste mês, se couber (não duplica: contrato + mês é único no banco)
    await supabase.rpc("gerar_cobrancas", {});
    revalidar();
    destino = `/clientes/${clientId}#financeiro`;
  } catch (e) {
    return mensagemErro(e);
  }
  redirect(destino);
}

export async function excluirContrato(id: string, clientId: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Mensalidade inválida." };
    const { error } = await supabase.from("contracts").delete().eq("id", id);
    if (error) throw error;
    revalidar();
  } catch (e) {
    return mensagemErro(e);
  }
  redirect(uuid(clientId) ? `/clientes/${clientId}` : "/financeiro?ver=mensalidades");
}

/* ------------------------------ cobranças ------------------------------ */

export async function salvarCobranca(id: string | null, _: Resposta, fd: FormData): Promise<Resposta> {
  let destino = "";
  try {
    const supabase = await assertAdmin();
    const clientId = String(fd.get("client_id") ?? "");
    if (!uuid(clientId)) throw new ErroCampo("Escolha o cliente.");
    const siteId = String(fd.get("site_id") ?? "");
    const vencimento = data(fd, "due_date", true, "Vencimento")!;
    const dados = {
      client_id: clientId,
      site_id: uuid(siteId) ? siteId : null,
      kind: umDe(fd, "kind", ["implantacao", "avulsa", "mensalidade"] as const, "avulsa"),
      description: texto(fd, "description", 120, true, "Descrição"),
      amount_cents: valorObrigatorio(fd, "amount"),
      due_date: vencimento,
      notes: texto(fd, "notes", 1000),
    };
    if (id) {
      if (!uuid(id)) return { erro: "Cobrança inválida." };
      const { kind: _k, ...semTipo } = dados; // o tipo de uma mensalidade gerada não muda
      void _k;
      const { error } = await supabase.from("charges").update(semTipo).eq("id", id);
      if (error) throw error;
    } else {
      const jaPago = fd.get("ja_pago") === "on";
      const { error } = await supabase.from("charges").insert({
        ...dados,
        kind: dados.kind === "mensalidade" ? "avulsa" : dados.kind,
        ...(jaPago ? { status: "pago", paid_at: data(fd, "paid_at") ?? hojeISO(), payment_method: umDe(fd, "payment_method", FORMAS, "pix") } : {}),
      });
      if (error) throw error;
    }
    revalidar();
    destino = `/financeiro?mes=${vencimento.slice(0, 7)}`;
  } catch (e) {
    return mensagemErro(e);
  }
  redirect(destino);
}

export async function marcarPago(id: string, _: Resposta, fd: FormData): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Cobrança inválida." };
    const pagoEm = data(fd, "paid_at", true, "Data do pagamento")!;
    if (pagoEm > hojeISO()) throw new ErroCampo("A data do pagamento não pode ser no futuro.");
    const { error } = await supabase
      .from("charges")
      .update({ status: "pago", paid_at: pagoEm, payment_method: umDe(fd, "payment_method", FORMAS, "pix") })
      .eq("id", id);
    if (error) throw error;
    revalidar();
    return { ok: "Pagamento registrado." };
  } catch (e) {
    return mensagemErro(e);
  }
}

export async function desfazerPagamento(id: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Cobrança inválida." };
    const { error } = await supabase.from("charges").update({ status: "pendente", paid_at: null, payment_method: null }).eq("id", id);
    if (error) throw error;
    revalidar();
    return { ok: "Pagamento desfeito." };
  } catch (e) {
    return mensagemErro(e);
  }
}

export async function cancelarCobranca(id: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Cobrança inválida." };
    // cancelar (e não apagar) a mensalidade do mês impede que a geração automática crie de novo
    const { error } = await supabase.from("charges").update({ status: "cancelada", paid_at: null, payment_method: null }).eq("id", id);
    if (error) throw error;
    revalidar();
    return { ok: "Cobrança cancelada." };
  } catch (e) {
    return mensagemErro(e);
  }
}

export async function reabrirCobranca(id: string): Promise<Resposta> {
  return desfazerPagamento(id);
}

export async function excluirCobranca(id: string): Promise<Resposta> {
  try {
    const supabase = await assertAdmin();
    if (!uuid(id)) return { erro: "Cobrança inválida." };
    const { data: c } = await supabase.from("charges").select("contract_id").eq("id", id).single();
    if (c?.contract_id) return { erro: "Mensalidades geradas automaticamente não são apagadas, só canceladas. Assim o painel não cria de novo." };
    const { error } = await supabase.from("charges").delete().eq("id", id);
    if (error) throw error;
    revalidar();
  } catch (e) {
    return mensagemErro(e);
  }
  redirect("/financeiro");
}
