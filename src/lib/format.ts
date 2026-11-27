/**
 * Formatos usados no painel inteiro. Dinheiro SEMPRE em centavos (número inteiro):
 * R$ 1.500,00 = 150000. Só vira texto na hora de mostrar.
 */

const brlFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brlSemCentavos = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export const brl = (centavos: number) => brlFmt.format((centavos ?? 0) / 100);

/** Valor redondo para números grandes: R$ 12.400 (sem centavos quando não há). */
export const brlRedondo = (centavos: number) => ((centavos ?? 0) % 100 === 0 ? brlSemCentavos.format(centavos / 100) : brl(centavos));

/** Versão curta para espaços apertados (calendário): R$ 1,2 mil. */
export function brlCurto(centavos: number) {
  const reais = (centavos ?? 0) / 100;
  if (Math.abs(reais) >= 1000) return `R$ ${(reais / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `R$ ${Math.round(reais).toLocaleString("pt-BR")}`;
}

/**
 * Lê o que a pessoa digitou ("1.500,00", "1500", "R$ 89,90", "89.9") e devolve centavos.
 * Retorna null quando não dá para entender.
 */
export function parseCentavos(texto: FormDataEntryValue | null | undefined): number | null {
  if (texto == null) return null;
  let s = String(texto).trim().replace(/[R$\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/** Centavos para o valor inicial de um campo de dinheiro: 150000 -> "1500,00". */
export const centavosParaCampo = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

export const num = (n: number) => (n ?? 0).toLocaleString("pt-BR");
export const plural = (n: number, um: string, varios: string) => `${num(n)} ${n === 1 ? um : varios}`;
export const pct = (n: number | null | undefined, casas = 2) =>
  n == null ? "sem dados" : `${Number(n).toLocaleString("pt-BR", { minimumFractionDigits: n >= 100 ? 0 : casas > 1 ? 1 : 0, maximumFractionDigits: casas })}%`;

/* ------------------------------ datas ------------------------------ */
// Datas sem hora ("2026-11-05") são tratadas como texto para não sofrer com fuso horário.

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** Hoje em Brasília, no formato AAAA-MM-DD. */
export function hojeISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export const parteData = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return { ano: a, mes: m, dia: d };
};

export const somarDias = (iso: string, dias: number) => {
  const { ano, mes, dia } = parteData(iso);
  const d = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return d.toISOString().slice(0, 10);
};

export const diasEntre = (de: string, ate: string) => {
  const a = parteData(de), b = parteData(ate);
  return Math.round((Date.UTC(b.ano, b.mes - 1, b.dia) - Date.UTC(a.ano, a.mes - 1, a.dia)) / 86400000);
};

/** 05/11/2026 */
export const dataCurta = (iso: string | null | undefined) => {
  if (!iso) return "";
  const { ano, mes, dia } = parteData(iso);
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
};

/** 5 de nov */
export const diaMes = (iso: string) => {
  const { mes, dia } = parteData(iso);
  return `${dia} de ${MESES_CURTOS[mes - 1]}`;
};

/** novembro de 2026 */
export const mesAno = (iso: string) => {
  const { ano, mes } = parteData(iso);
  return `${MESES[mes - 1]} de ${ano}`;
};

export const mesCurto = (iso: string) => MESES_CURTOS[parteData(iso).mes - 1];
export const nomeMes = (iso: string) => MESES[parteData(iso).mes - 1];

export const diaSemana = (iso: string) => {
  const { ano, mes, dia } = parteData(iso);
  return DIAS_SEMANA[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()];
};

/** Primeiro dia do mês: 2026-11-01 */
export const inicioMes = (iso: string) => `${iso.slice(0, 7)}-01`;
export const fimMes = (iso: string) => {
  const { ano, mes } = parteData(iso);
  return new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
};
export const somarMeses = (iso: string, n: number) => {
  const { ano, mes } = parteData(iso);
  return new Date(Date.UTC(ano, mes - 1 + n, 1)).toISOString().slice(0, 10);
};

/** "hoje", "amanhã", "em 3 dias", "há 2 dias" */
export function prazoRelativo(iso: string, hoje = hojeISO()) {
  const d = diasEntre(hoje, iso);
  if (d === 0) return "hoje";
  if (d === 1) return "amanhã";
  if (d === -1) return "ontem";
  return d > 0 ? `em ${d} dias` : `há ${-d} dias`;
}

/** Tempo desde um instante (timestamp): "agora", "há 4 min", "há 2 h", "há 3 dias" */
export function haQuanto(ts: string | null | undefined) {
  if (!ts) return "nunca";
  const s = Math.max(0, (Date.now() - new Date(ts).getTime()) / 1000);
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  return `há ${Math.floor(s / 86400)} ${Math.floor(s / 86400) === 1 ? "dia" : "dias"}`;
}

export const duracao = (de: string, ate?: string | null) => {
  const min = Math.max(1, Math.round(((ate ? new Date(ate).getTime() : Date.now()) - new Date(de).getTime()) / 60000));
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h ${min % 60 ? `${min % 60} min` : ""}`.trim();
  return `${Math.floor(min / 1440)} d ${Math.floor((min % 1440) / 60)} h`;
};

export const dataHora = (ts: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(ts));

/** Iniciais para o avatar sem foto: "Ana Souza" -> "AS" */
export const iniciais = (nome: string) =>
  nome
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";

/** (11) 98765-4321 a partir dos números (com ou sem 55). */
export function telefone(digitos: string) {
  let d = (digitos ?? "").replace(/\D/g, "");
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digitos;
}

/** Minutos desde um instante (para "a última rodada foi há pouco?"). */
export const minutosDesde = (ts: string) => (Date.now() - new Date(ts).getTime()) / 60000;
