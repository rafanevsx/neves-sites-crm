-- Painel: sites, mensalidades (contratos) e cobranças
-- Dinheiro sempre em centavos (bigint). R$ 150,00 = 15000.

-- ---------------------------------------------------------------------------
-- sites
-- ---------------------------------------------------------------------------

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  url text not null check (url ~* '^https?://[^\s/$.?#].[^\s]*$' and char_length(url) <= 500),
  platform text not null default '' check (char_length(platform) <= 80),   -- hospedagem ou plataforma
  domain text not null default '' check (char_length(domain) <= 253),
  domain_expires_on date,
  delivered_on date,
  setup_price_cents bigint not null default 0 check (setup_price_cents >= 0),
  monitor boolean not null default true,                                 -- entra na checagem automática?
  notes text not null default '' check (char_length(notes) <= 4000),
  -- preenchidos pelo gatilho de site_checks (não edite à mão)
  last_status text check (last_status in ('up', 'down')),
  last_http_status integer,
  last_response_ms integer,
  last_error text,
  last_checked_at timestamptz,
  status_changed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index sites_client_idx on public.sites (client_id);
create index sites_domain_expires_idx on public.sites (domain_expires_on) where domain_expires_on is not null;

alter table public.sites enable row level security;
create policy "sites: só admin" on public.sites
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create trigger sites_updated_at before update on public.sites
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- mensalidades (contratos recorrentes)
-- ---------------------------------------------------------------------------

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  site_id uuid references public.sites(id) on delete set null,
  description text not null default 'Mensalidade' check (char_length(description) between 1 and 120),
  amount_cents bigint not null check (amount_cents > 0),
  due_day smallint not null check (due_day between 1 and 31), -- dia 31 em fevereiro vira dia 28/29
  starts_on date not null default public.hoje(),
  ends_on date,
  status text not null default 'ativo' check (status in ('ativo', 'pausado', 'encerrado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);

create index contracts_client_idx on public.contracts (client_id);

alter table public.contracts enable row level security;
create policy "contracts: só admin" on public.contracts
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create trigger contracts_updated_at before update on public.contracts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- cobranças
-- ---------------------------------------------------------------------------
-- status guardado: pendente | pago | cancelada.
-- "atrasado" não é guardado: é pendente com vencimento antes de hoje (calculado na leitura),
-- assim nunca fica desatualizado.

create table public.charges (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  contract_id uuid references public.contracts(id) on delete set null,
  site_id uuid references public.sites(id) on delete set null,
  kind text not null default 'avulsa' check (kind in ('mensalidade', 'implantacao', 'avulsa')),
  description text not null check (char_length(description) between 1 and 120),
  amount_cents bigint not null check (amount_cents > 0),
  due_date date not null,
  competencia date check (competencia is null or competencia = date_trunc('month', competencia)::date),
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'cancelada')),
  paid_at date,
  payment_method text check (payment_method in ('pix', 'cartao', 'boleto', 'dinheiro', 'transferencia')),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'pago') = (paid_at is not null)),
  -- a regra que impede cobrança duplicada: uma mensalidade gera no máximo uma cobrança por mês
  constraint charges_contrato_mes_unico unique (contract_id, competencia)
);

create index charges_due_idx on public.charges (status, due_date);
create index charges_client_idx on public.charges (client_id, due_date desc);
create index charges_paid_idx on public.charges (paid_at) where paid_at is not null;

alter table public.charges enable row level security;
create policy "charges: só admin" on public.charges
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create trigger charges_updated_at before update on public.charges
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- geração automática das cobranças do mês
-- ---------------------------------------------------------------------------
-- Pode rodar quantas vezes quiser: a restrição única (contrato + mês) faz o "on conflict do nothing"
-- ignorar o que já existe. Roda todo dia pelo pg_cron e também quando o painel abre.
-- Cliente pausado/cancelado ou mensalidade pausada/encerrada não gera cobrança.

create or replace function public.gerar_cobrancas(p_mes date default null) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  v_mes date := date_trunc('month', coalesce(p_mes, public.hoje()))::date;
  v_fim date := (date_trunc('month', coalesce(p_mes, public.hoje())) + interval '1 month - 1 day')::date;
  v_n integer;
begin
  insert into public.charges (client_id, contract_id, site_id, kind, description, amount_cents, due_date, competencia)
  select c.client_id, c.id, c.site_id, 'mensalidade', c.description, c.amount_cents,
         v_mes + (least(c.due_day, extract(day from v_fim)::int) - 1), v_mes
  from public.contracts c
  join public.clients cl on cl.id = c.client_id and cl.status = 'ativo'
  where c.status = 'ativo'
    and c.starts_on <= v_fim
    and (c.ends_on is null or c.ends_on >= v_mes)
  on conflict on constraint charges_contrato_mes_unico do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.gerar_cobrancas(date) from public, anon;
grant execute on function public.gerar_cobrancas(date) to authenticated;

-- Receita recebida por mês (pela data do pagamento), últimos N meses incluindo o atual.
create or replace function public.receita_mensal(p_meses integer default 12)
returns table (mes date, recebido_cents bigint, cobrancas integer)
language sql stable security invoker set search_path = '' as $$
  with meses as (
    select (date_trunc('month', public.hoje()) - make_interval(months => g))::date as mes
    from generate_series(0, greatest(1, least(p_meses, 36)) - 1) g
  )
  select m.mes,
         coalesce(sum(c.amount_cents), 0)::bigint,
         count(c.id)::integer
  from meses m
  left join public.charges c
    on c.status = 'pago' and date_trunc('month', c.paid_at)::date = m.mes
  group by m.mes
  order by m.mes;
$$;

revoke all on function public.receita_mensal(integer) from public, anon;
grant execute on function public.receita_mensal(integer) to authenticated;

-- Converte um lead em cliente numa transação só (cria o cliente, liga o lead e move para "fechado").
create or replace function public.converter_lead(p_lead uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_lead public.leads;
  v_client uuid;
begin
  select * into v_lead from public.leads where id = p_lead for update;
  if not found then
    raise exception 'Lead não encontrado.';
  end if;
  if v_lead.client_id is not null then
    return v_lead.client_id;
  end if;
  insert into public.clients (name, company, whatsapp, email, notes)
  values (v_lead.name, v_lead.company, v_lead.whatsapp, v_lead.email, v_lead.notes)
  returning id into v_client;
  update public.leads set client_id = v_client, stage = 'fechado' where id = p_lead;
  insert into public.client_notes (client_id, body)
  values (v_client, 'Cliente criado a partir do funil de vendas'
    || case when v_lead.value_cents > 0 then ' (proposta de ' || to_char(v_lead.value_cents / 100.0, 'FM999G999G990D00') || ').' else '.' end);
  return v_client;
end;
$$;

revoke all on function public.converter_lead(uuid) from public, anon;
grant execute on function public.converter_lead(uuid) to authenticated;
