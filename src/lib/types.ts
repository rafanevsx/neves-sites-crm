export type ClienteStatus = "ativo" | "pausado" | "cancelado";
export type CobrancaStatus = "pendente" | "pago" | "cancelada";
export type Situacao = "pendente" | "pago" | "atrasado" | "cancelada";
export type Etapa = "novo" | "conversa" | "proposta" | "fechado" | "perdido";
export type FormaPagamento = "pix" | "cartao" | "boleto" | "dinheiro" | "transferencia";

export type Settings = {
  company_name: string;
  owner_name: string;
  assistant_name: string;
  logo_url: string | null;
  avatar_url: string | null;
  primary_color: string;
  whatsapp: string;
  pix_key: string;
  charge_template: string;
  currency: "BRL";
  // dados do contratado, usados no gerador de contrato
  business_person_type: "pf" | "pj";
  business_document: string;
  business_address: string;
  business_email: string;
  business_city: string;
};

export type Cliente = {
  id: string;
  name: string;
  company: string;
  whatsapp: string;
  email: string;
  document: string;
  person_type: "pf" | "pj";
  address: string;
  representative: string;
  notes: string;
  photo_url: string | null;
  status: ClienteStatus;
  created_at: string;
};

export type Site = {
  id: string;
  client_id: string;
  name: string;
  url: string;
  platform: string;
  domain: string;
  domain_expires_on: string | null;
  delivered_on: string | null;
  setup_price_cents: number;
  monitor: boolean;
  notes: string;
  last_status: "up" | "down" | null;
  last_http_status: number | null;
  last_response_ms: number | null;
  last_error: string | null;
  last_checked_at: string | null;
  status_changed_at: string | null;
  created_at: string;
};

export type Contrato = {
  id: string;
  client_id: string;
  site_id: string | null;
  description: string;
  amount_cents: number;
  due_day: number;
  starts_on: string;
  ends_on: string | null;
  status: "ativo" | "pausado" | "encerrado";
};

export type Cobranca = {
  id: string;
  client_id: string;
  contract_id: string | null;
  site_id: string | null;
  kind: "mensalidade" | "implantacao" | "avulsa";
  description: string;
  amount_cents: number;
  due_date: string;
  competencia: string | null;
  status: CobrancaStatus;
  paid_at: string | null;
  payment_method: FormaPagamento | null;
  notes: string;
};

export type Lead = {
  id: string;
  name: string;
  company: string;
  whatsapp: string;
  email: string;
  source: string;
  value_cents: number;
  stage: Etapa;
  next_follow_up: string | null;
  notes: string;
  client_id: string | null;
  stage_changed_at: string;
  created_at: string;
};

export type Checagem = { site_id: string; checked_at: string; ok: boolean; http_status: number | null; response_ms: number | null };
export type Uptime = { site_id: string; uptime_24h: number | null; uptime_7d: number | null; uptime_30d: number | null; avg_ms_24h: number | null; checks_24h: number };

export const ETAPAS: { id: Etapa; nome: string; curto: string }[] = [
  { id: "novo", nome: "Novo contato", curto: "Novo" },
  { id: "conversa", nome: "Em conversa", curto: "Conversa" },
  { id: "proposta", nome: "Proposta enviada", curto: "Proposta" },
  { id: "fechado", nome: "Fechado", curto: "Fechado" },
  { id: "perdido", nome: "Perdido", curto: "Perdido" },
];

export const FORMAS: { id: FormaPagamento; nome: string }[] = [
  { id: "pix", nome: "Pix" },
  { id: "cartao", nome: "Cartão" },
  { id: "boleto", nome: "Boleto" },
  { id: "dinheiro", nome: "Dinheiro" },
  { id: "transferencia", nome: "Transferência" },
];

export const TIPOS_COBRANCA: Record<Cobranca["kind"], string> = { mensalidade: "Mensalidade", implantacao: "Implantação", avulsa: "Avulsa" };

/** Situação na tela: "atrasado" é pendente com vencimento antes de hoje (não fica guardado no banco). */
export function situacao(c: Pick<Cobranca, "status" | "due_date">, hoje: string): Situacao {
  if (c.status === "pendente" && c.due_date < hoje) return "atrasado";
  return c.status;
}
