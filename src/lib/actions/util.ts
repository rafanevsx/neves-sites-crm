import "server-only";
import { revalidatePath } from "next/cache";
import { STORAGE_PUBLICO } from "@/lib/supabase/env";

/* Leitura e validação dos campos que chegam do navegador. Nunca confie no que vem de lá. */

export class ErroCampo extends Error {}

export function texto(fd: FormData, nome: string, max = 200, obrigatorio = false, rotulo = nome) {
  const v = String(fd.get(nome) ?? "").trim();
  if (obrigatorio && !v) throw new ErroCampo(`Preencha o campo "${rotulo}".`);
  if (v.length > max) throw new ErroCampo(`O campo "${rotulo}" passou de ${max} caracteres.`);
  return v;
}

export function digitos(fd: FormData, nome: string, max = 15, rotulo = nome) {
  const v = String(fd.get(nome) ?? "").replace(/\D/g, "");
  if (v.length > max) throw new ErroCampo(`O campo "${rotulo}" tem números demais.`);
  return v;
}

export function data(fd: FormData, nome: string, obrigatorio = false, rotulo = nome) {
  const v = String(fd.get(nome) ?? "").trim();
  if (!v) {
    if (obrigatorio) throw new ErroCampo(`Informe a data em "${rotulo}".`);
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new ErroCampo(`Data inválida em "${rotulo}".`);
  return v;
}

export function umDe<T extends string>(fd: FormData, nome: string, opcoes: readonly T[], padrao?: T): T {
  const v = String(fd.get(nome) ?? "");
  if ((opcoes as readonly string[]).includes(v)) return v as T;
  if (padrao !== undefined) return padrao;
  throw new ErroCampo("Opção inválida.");
}

export function url(fd: FormData, nome: string, rotulo = nome) {
  let v = String(fd.get(nome) ?? "").trim();
  if (!v) throw new ErroCampo(`Informe o endereço em "${rotulo}".`);
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    if (!["http:", "https:"].includes(u.protocol) || !u.hostname.includes(".")) throw new Error();
    return u.toString().slice(0, 500);
  } catch {
    throw new ErroCampo(`Endereço inválido em "${rotulo}". Exemplo: https://www.site.com.br`);
  }
}

/** Só aceita imagens do nosso próprio bucket (evita apontar para qualquer endereço da internet). */
export function imagem(fd: FormData, nome: string) {
  const v = String(fd.get(nome) ?? "").trim();
  if (!v) return null;
  if (!v.startsWith(STORAGE_PUBLICO) || v.length > 500) throw new ErroCampo("Imagem inválida. Envie de novo pelo botão de upload.");
  return v;
}

export function email(fd: FormData, nome: string) {
  const v = texto(fd, nome, 160).toLowerCase();
  if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new ErroCampo("E-mail inválido.");
  return v;
}

export const uuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

/** Converte qualquer erro em mensagem curta e amigável para a tela. */
export function mensagemErro(e: unknown): { erro: string } {
  if (e instanceof ErroCampo) return { erro: e.message };
  const msg = e instanceof Error ? e.message : String(e);
  const desligado = msg.match(/desligado_demo: ([^\n]+)/);
  if (desligado) return { erro: desligado[1] };
  const limite = msg.match(/limite_demo: ([^\n]+)/);
  if (limite) return { erro: limite[1] };
  if (/permiss|row-level|42501|JWT/i.test(msg)) return { erro: "Sem permissão. Entre de novo no painel." };
  if (/charges_contrato_mes_unico|duplicate key/i.test(msg)) return { erro: "Já existe um registro igual a este." };
  if (/violates check constraint/i.test(msg)) return { erro: "Algum valor está fora do permitido. Confira os campos." };
  if (/foreign key/i.test(msg)) return { erro: "Este item está ligado a outro registro e não pode ser alterado assim." };
  console.error("[painel]", msg);
  return { erro: "Não foi possível salvar agora. Tente de novo em instantes." };
}

/** Atualiza todas as telas do painel depois de uma mudança. */
export const revalidar = () => revalidatePath("/", "layout");
