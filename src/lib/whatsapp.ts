import { brl, dataCurta, mesAno } from "./format";
import type { Cobranca, Settings } from "./types";

/** Número só com dígitos e com o 55 do Brasil na frente (aceita com ou sem). */
export function normalizarWhatsApp(digitos: string) {
  const d = (digitos ?? "").replace(/\D/g, "");
  if (!d) return "";
  return d.length <= 11 ? `55${d}` : d;
}

export function linkWhatsApp(digitos: string, texto?: string) {
  const n = normalizarWhatsApp(digitos);
  if (!n) return null;
  return `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

/** Campos que podem ser usados no modelo de mensagem (Configurações). */
export const CAMPOS_MODELO = [
  { chave: "{nome}", desc: "primeiro nome do cliente" },
  { chave: "{descricao}", desc: "o que está sendo cobrado" },
  { chave: "{valor}", desc: "valor da cobrança" },
  { chave: "{vencimento}", desc: "data de vencimento" },
  { chave: "{competencia}", desc: "mês de referência" },
  { chave: "{pix}", desc: "sua chave Pix" },
  { chave: "{empresa}", desc: "nome do seu estúdio" },
];

export function preencherModelo(
  modelo: string,
  dados: { nome: string; descricao: string; valor_cents: number; vencimento: string; competencia?: string | null; pix: string; empresa: string },
) {
  const primeiroNome = dados.nome.trim().split(/\s+/)[0] ?? dados.nome;
  const mapa: Record<string, string> = {
    "{nome}": primeiroNome,
    "{descricao}": dados.descricao.charAt(0).toLowerCase() + dados.descricao.slice(1),
    "{valor}": brl(dados.valor_cents),
    "{vencimento}": dataCurta(dados.vencimento),
    "{competencia}": mesAno(dados.competencia ?? dados.vencimento),
    "{pix}": dados.pix || "(cadastre sua chave Pix em Configurações)",
    "{empresa}": dados.empresa,
  };
  return modelo.replace(/\{(nome|descricao|valor|vencimento|competencia|pix|empresa)\}/g, (m) => mapa[m] ?? m);
}

/** Mesmo que preencherModelo, mas em trechos: o que veio de {variável} vem marcado (a prévia mostra em negrito). */
export function preencherModeloEmTrechos(
  modelo: string,
  dados: Parameters<typeof preencherModelo>[1],
): { texto: string; variavel: boolean }[] {
  return modelo
    .split(/(\{(?:nome|descricao|valor|vencimento|competencia|pix|empresa)\})/g)
    .filter(Boolean)
    .map((t) => (/^\{\w+\}$/.test(t) ? { texto: preencherModelo(t, dados), variavel: t !== preencherModelo(t, dados) } : { texto: t, variavel: false }));
}

export function mensagemCobranca(c: Pick<Cobranca, "description" | "amount_cents" | "due_date" | "competencia">, clienteNome: string, s: Pick<Settings, "charge_template" | "pix_key" | "company_name">) {
  return preencherModelo(s.charge_template, {
    nome: clienteNome,
    descricao: c.description,
    valor_cents: c.amount_cents,
    vencimento: c.due_date,
    competencia: c.competencia,
    pix: s.pix_key,
    empresa: s.company_name,
  });
}
