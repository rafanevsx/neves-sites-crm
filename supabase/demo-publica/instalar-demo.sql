-- INSTALAÇÃO COMPLETA DA DEMONSTRAÇÃO PÚBLICA (gerado por scripts/demo-publica/gerar-demo-sql.mjs)
-- Cole tudo no SQL Editor do projeto da demonstração e clique em Run.
-- Projeto da demonstração: ubjhrrctnnvffyvfibak. Para usar em outro projeto, troque o ref na linha abaixo.

select set_config('demo.ref', 'ubjhrrctnnvffyvfibak', false);

-- ===================== supabase/migrations/0001_base.sql
-- Painel: base de acesso e configurações
--
-- Regras deste arquivo:
-- 1. O painel tem um dono só. A PRIMEIRA conta criada vira admin. Depois disso o cadastro fecha
--    (o banco recusa novas contas, não é só a tela que esconde o botão).
-- 2. is_admin() é a chave de tudo: as políticas de RLS de todas as tabelas usam essa função.
--    Se o admin ativou a verificação em duas etapas (2FA), a sessão precisa estar confirmada com
--    o código (aal2) para ler ou escrever qualquer coisa.
-- 3. settings guarda a marca do painel (nome, logo, foto, cor, WhatsApp, modelo da cobrança).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- utilidades
-- ---------------------------------------------------------------------------

-- "Hoje" no fuso de Brasília. O servidor do banco roda em UTC; sem isso, entre 21h e 0h
-- o painel acharia que já é o dia seguinte.
create or replace function public.hoje() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- perfis
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: cada um lê o seu" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

-- Primeira conta = admin. Qualquer conta depois disso é recusada aqui, dentro do banco.
-- O lock evita que duas pessoas se cadastrem ao mesmo tempo e as duas virem admin.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('painel_primeiro_admin'));
  if exists (select 1 from public.profiles) then
    raise exception 'cadastro_fechado: este painel já tem dono. Novas contas não são aceitas.'
      using errcode = 'P0001';
  end if;
  insert into public.profiles (id, role) values (new.id, 'admin');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- A tela de "Criar conta" pergunta isto antes de mostrar o formulário.
create or replace function public.cadastro_aberto() returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles);
$$;

-- Admin logado. Com 2FA ativa, só vale com a sessão confirmada pelo código (aal2).
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
     and (
       coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
       or not exists (
         select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'
       )
     );
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.cadastro_aberto() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- configurações (linha única, id = 1)
-- ---------------------------------------------------------------------------

create table public.settings (
  id smallint primary key default 1 check (id = 1),
  company_name text not null default 'Seu Estúdio' check (char_length(company_name) between 1 and 60),
  owner_name text not null default '' check (char_length(owner_name) <= 60),
  logo_url text,
  avatar_url text,
  primary_color text not null default '#4a47d6' check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  whatsapp text not null default '' check (whatsapp ~ '^[0-9]{0,15}$'),
  pix_key text not null default '' check (char_length(pix_key) <= 120),
  charge_template text not null default
    'Oi, {nome}! Tudo bem? Passando para lembrar do pagamento de {descricao} ({competencia}), no valor de {valor}, com vencimento em {vencimento}. A chave Pix é {pix}. Qualquer dúvida é só me chamar.'
    check (char_length(charge_template) between 1 and 1000),
  currency text not null default 'BRL' check (currency = 'BRL'),
  updated_at timestamptz not null default now()
);

alter table public.settings enable row level security;

create policy "settings: admin lê" on public.settings
  for select to authenticated using ((select public.is_admin()));
create policy "settings: admin altera" on public.settings
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create trigger settings_updated_at before update on public.settings
  for each row execute function public.set_updated_at();

-- A tela de login mostra o nome, o logo e a cor da marca antes de alguém entrar.
-- Só esses três campos saem daqui: WhatsApp, Pix e modelo de mensagem continuam privados.
create or replace function public.marca_publica()
returns table (company_name text, logo_url text, primary_color text)
language sql stable security definer set search_path = '' as $$
  select s.company_name, s.logo_url, s.primary_color from public.settings s where s.id = 1;
$$;

grant execute on function public.marca_publica() to anon, authenticated;

-- ===================== supabase/migrations/0002_clientes_vendas.sql
-- Painel: clientes, notas e funil de vendas
-- Toda tabela tem RLS e uma política única: só o admin (is_admin) lê e escreve.

-- ---------------------------------------------------------------------------
-- clientes
-- ---------------------------------------------------------------------------

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  company text not null default '' check (char_length(company) <= 120),
  whatsapp text not null default '' check (whatsapp ~ '^[0-9]{0,15}$'),
  email text not null default '' check (char_length(email) <= 160),
  document text not null default '' check (char_length(document) <= 30), -- CPF ou CNPJ, opcional
  notes text not null default '' check (char_length(notes) <= 4000),
  photo_url text,
  status text not null default 'ativo' check (status in ('ativo', 'pausado', 'cancelado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index clients_status_idx on public.clients (status);
create index clients_name_idx on public.clients (lower(name));

alter table public.clients enable row level security;
create policy "clients: só admin" on public.clients
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

-- Linha do tempo do cliente: anotações livres (ligações, pedidos, combinados).
create table public.client_notes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index client_notes_client_idx on public.client_notes (client_id, created_at desc);

alter table public.client_notes enable row level security;
create policy "client_notes: só admin" on public.client_notes
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- funil de vendas (leads)
-- ---------------------------------------------------------------------------

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  company text not null default '' check (char_length(company) <= 120),
  whatsapp text not null default '' check (whatsapp ~ '^[0-9]{0,15}$'),
  email text not null default '' check (char_length(email) <= 160),
  source text not null default '' check (char_length(source) <= 60), -- de onde veio: indicação, Instagram...
  value_cents bigint not null default 0 check (value_cents >= 0),
  stage text not null default 'novo' check (stage in ('novo', 'conversa', 'proposta', 'fechado', 'perdido')),
  next_follow_up date,
  notes text not null default '' check (char_length(notes) <= 4000),
  client_id uuid references public.clients(id) on delete set null, -- preenchido ao converter em cliente
  stage_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index leads_stage_idx on public.leads (stage, next_follow_up);

alter table public.leads enable row level security;
create policy "leads: só admin" on public.leads
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create trigger leads_updated_at before update on public.leads
  for each row execute function public.set_updated_at();

create or replace function public.leads_stage_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.stage is distinct from old.stage then
    new.stage_changed_at := now();
  end if;
  return new;
end;
$$;

create trigger leads_stage_changed before update on public.leads
  for each row execute function public.leads_stage_changed();

-- ===================== supabase/migrations/0003_sites_financeiro.sql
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

-- ===================== supabase/migrations/0004_monitoramento.sql
-- Painel: monitoramento dos sites + rotinas automáticas (pg_cron)
--
-- Como funciona, sem você ter servidor:
--   pg_cron (relógio dentro do banco) -> a cada 5 min chama disparar_monitoramento()
--   disparar_monitoramento() -> usa o pg_net para fazer um POST na Edge Function "monitorar"
--   Edge Function "monitorar" -> abre cada site, mede o tempo, grava em site_checks
--   gatilho em site_checks -> atualiza o status do site e abre/fecha incidentes
--
-- Por que Edge Function e não só pg_net? O pg_net faz a requisição, mas não mede o tempo de resposta
-- direito, não tenta de novo antes de dizer que o site caiu e não consegue avisar no Telegram com o token
-- guardado fora do banco. A Edge Function faz as três coisas. O pg_net só dá o "toque" a cada 5 minutos.
--
-- O endereço da função e a senha do toque ficam no Vault do Supabase (cofre criptografado), nunca em
-- tabela comum. Veja o README, seção "Ligar o monitoramento".

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

-- ---------------------------------------------------------------------------
-- checagens
-- ---------------------------------------------------------------------------

create table public.site_checks (
  id bigint generated always as identity primary key,
  site_id uuid not null references public.sites(id) on delete cascade,
  checked_at timestamptz not null default now(),
  ok boolean not null,
  http_status integer,
  response_ms integer check (response_ms is null or response_ms >= 0),
  error text check (error is null or char_length(error) <= 300),
  source text not null default 'cron' check (source in ('cron', 'manual'))
);

create index site_checks_site_time_idx on public.site_checks (site_id, checked_at desc);
create index site_checks_time_idx on public.site_checks (checked_at);

alter table public.site_checks enable row level security;
create policy "site_checks: só admin" on public.site_checks
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Incidente = período em que o site ficou fora do ar.
create table public.site_incidents (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  http_status integer,
  error text
);

create index site_incidents_site_idx on public.site_incidents (site_id, started_at desc);
create unique index site_incidents_um_aberto on public.site_incidents (site_id) where ended_at is null;

alter table public.site_incidents enable row level security;
create policy "site_incidents: só admin" on public.site_incidents
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Resumo por dia. As checagens brutas ficam 31 dias; o resumo fica para sempre (é pequeno).
create table public.site_checks_daily (
  site_id uuid not null references public.sites(id) on delete cascade,
  day date not null,
  total integer not null,
  ok_count integer not null,
  avg_ms integer,
  primary key (site_id, day)
);

alter table public.site_checks_daily enable row level security;
create policy "site_checks_daily: só admin" on public.site_checks_daily
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- gatilho: cada checagem atualiza o site e os incidentes
-- ---------------------------------------------------------------------------

create or replace function public.site_check_registrado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_prev text;
  v_novo text := case when new.ok then 'up' else 'down' end;
begin
  select last_status into v_prev from public.sites where id = new.site_id for update;

  update public.sites set
    last_status = v_novo,
    last_http_status = new.http_status,
    last_response_ms = new.response_ms,
    last_error = new.error,
    last_checked_at = new.checked_at,
    status_changed_at = case when v_prev is distinct from v_novo then new.checked_at else status_changed_at end
  where id = new.site_id;

  if v_novo = 'down' and v_prev is distinct from 'down' then
    insert into public.site_incidents (site_id, started_at, http_status, error)
    values (new.site_id, new.checked_at, new.http_status, new.error)
    on conflict do nothing;
  elsif v_novo = 'up' then
    update public.site_incidents set ended_at = new.checked_at
    where site_id = new.site_id and ended_at is null;
  end if;

  return new;
end;
$$;

create trigger site_checks_registrado after insert on public.site_checks
  for each row execute function public.site_check_registrado();

-- ---------------------------------------------------------------------------
-- leituras para o painel
-- ---------------------------------------------------------------------------

-- Disponibilidade (uptime) em % nas últimas 24h, 7 e 30 dias. null = ainda sem checagem no período.
create or replace function public.sites_uptime()
returns table (site_id uuid, uptime_24h numeric, uptime_7d numeric, uptime_30d numeric, avg_ms_24h integer, checks_24h integer)
language sql stable security invoker set search_path = '' as $$
  select s.id,
    round(100.0 * count(*) filter (where c.ok and c.checked_at > now() - interval '24 hours')
      / nullif(count(*) filter (where c.checked_at > now() - interval '24 hours'), 0), 2),
    round(100.0 * count(*) filter (where c.ok and c.checked_at > now() - interval '7 days')
      / nullif(count(*) filter (where c.checked_at > now() - interval '7 days'), 0), 2),
    round(100.0 * count(*) filter (where c.ok)
      / nullif(count(c.id), 0), 2),
    (avg(c.response_ms) filter (where c.ok and c.checked_at > now() - interval '24 hours'))::integer,
    (count(*) filter (where c.checked_at > now() - interval '24 hours'))::integer
  from public.sites s
  left join public.site_checks c on c.site_id = s.id and c.checked_at > now() - interval '30 days'
  group by s.id;
$$;

-- Últimas N checagens de cada site (para o gráfico pequeno de barras).
create or replace function public.checagens_recentes(p_limite integer default 36)
returns table (site_id uuid, checked_at timestamptz, ok boolean, http_status integer, response_ms integer)
language sql stable security invoker set search_path = '' as $$
  select s.id, c.checked_at, c.ok, c.http_status, c.response_ms
  from public.sites s
  cross join lateral (
    select x.checked_at, x.ok, x.http_status, x.response_ms
    from public.site_checks x
    where x.site_id = s.id
    order by x.checked_at desc
    limit greatest(1, least(p_limite, 200))
  ) c
  order by s.id, c.checked_at;
$$;

revoke all on function public.sites_uptime() from public, anon;
revoke all on function public.checagens_recentes(integer) from public, anon;
grant execute on function public.sites_uptime() to authenticated;
grant execute on function public.checagens_recentes(integer) to authenticated;
revoke all on function public.site_check_registrado() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- o "toque" a cada 5 minutos
-- ---------------------------------------------------------------------------

-- A Edge Function confere a senha do toque por aqui (só a chave secreta do servidor consegue chamar).
create or replace function public.monitor_segredo_confere(p_segredo text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'monitor_secret' and decrypted_secret = p_segredo and length(p_segredo) >= 24
  );
$$;

revoke all on function public.monitor_segredo_confere(text) from public, anon, authenticated;
grant execute on function public.monitor_segredo_confere(text) to service_role;

create or replace function public.disparar_monitoramento() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_segredo text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'monitor_url';
  select decrypted_secret into v_segredo from vault.decrypted_secrets where name = 'monitor_secret';
  if v_url is null or v_segredo is null then
    raise notice 'Monitoramento desligado: cadastre monitor_url e monitor_secret no Vault (veja o README).';
    return null;
  end if;
  if not exists (select 1 from public.sites where monitor) then
    return null;
  end if;
  return net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-monitor-secret', v_segredo),
    body := jsonb_build_object('origem', 'cron'),
    timeout_milliseconds := 120000
  );
end;
$$;

revoke all on function public.disparar_monitoramento() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- limpeza diária
-- ---------------------------------------------------------------------------

create or replace function public.limpar_checagens() returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- 1. resume os últimos 32 dias (refaz os que já existem, é barato)
  insert into public.site_checks_daily (site_id, day, total, ok_count, avg_ms)
  select site_id, (checked_at at time zone 'America/Sao_Paulo')::date,
         count(*), count(*) filter (where ok), (avg(response_ms) filter (where ok))::integer
  from public.site_checks
  where checked_at > now() - interval '32 days'
  group by 1, 2
  on conflict (site_id, day) do update
    set total = excluded.total, ok_count = excluded.ok_count, avg_ms = excluded.avg_ms;

  -- 2. apaga as checagens brutas com mais de 31 dias
  delete from public.site_checks where checked_at < now() - interval '31 days';

  -- 3. incidentes fechados há mais de um ano e o histórico do próprio cron
  delete from public.site_incidents where ended_at < now() - interval '365 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
end;
$$;

revoke all on function public.limpar_checagens() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- agenda (horários em UTC: 03h UTC = 00h de Brasília)
-- ---------------------------------------------------------------------------

select cron.schedule('monitorar-sites', '*/5 * * * *', $$select public.disparar_monitoramento()$$);
select cron.schedule('gerar-cobrancas', '15 3 * * *', $$select public.gerar_cobrancas()$$);
select cron.schedule('limpar-checagens', '30 3 * * *', $$select public.limpar_checagens()$$);

-- ---------------------------------------------------------------------------
-- defesa extra: o papel anônimo não tem acesso a nenhuma tabela do painel
-- (a RLS já bloquearia; isto fecha a porta antes dela)
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;

-- ===================== supabase/migrations/0005_storage.sql
-- Painel: arquivos (logo, foto de perfil e fotos/logos dos clientes)
-- Bucket público para leitura (as imagens aparecem no painel e na tela de login),
-- mas só o admin envia, troca ou apaga. Limite de 2 MB e só imagens.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marca', 'marca', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "marca: admin envia" on storage.objects
  for insert to authenticated with check (bucket_id = 'marca' and (select public.is_admin()));
create policy "marca: admin atualiza" on storage.objects
  for update to authenticated using (bucket_id = 'marca' and (select public.is_admin()));
create policy "marca: admin apaga" on storage.objects
  for delete to authenticated using (bucket_id = 'marca' and (select public.is_admin()));
create policy "marca: admin lista" on storage.objects
  for select to authenticated using (bucket_id = 'marca' and (select public.is_admin()));

-- linha única de configurações com os valores padrão (marca neutra "Seu Estúdio")
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ===================== supabase/migrations/0006_graficos.sql
-- Painel: leituras agregadas para os gráficos
-- Somar no banco é mais rápido e não esbarra no limite de 1000 linhas por resposta da API.
-- Todas são security invoker: a RLS de cada tabela continua valendo (só o admin enxerga).

-- Fluxo de caixa por mês: quanto estava previsto (vencimentos, sem as canceladas) e quanto entrou
-- (pela data do pagamento). Do mês atual menos p_antes até o mês atual mais p_depois.
create or replace function public.fluxo_caixa(p_antes integer default 5, p_depois integer default 1)
returns table (mes date, previsto_cents bigint, recebido_cents bigint)
language sql stable security invoker set search_path = '' as $$
  with meses as (
    select (date_trunc('month', public.hoje()) + make_interval(months => g))::date as mes
    from generate_series(-least(greatest(p_antes, 0), 24), least(greatest(p_depois, 0), 12)) g
  )
  select m.mes,
    coalesce((select sum(c.amount_cents) from public.charges c
              where c.status <> 'cancelada' and date_trunc('month', c.due_date)::date = m.mes), 0)::bigint,
    coalesce((select sum(c.amount_cents) from public.charges c
              where c.status = 'pago' and date_trunc('month', c.paid_at)::date = m.mes), 0)::bigint
  from meses m
  order by m.mes;
$$;

-- Evolução da receita recorrente (MRR) no fim de cada mês: soma das mensalidades que estavam valendo.
-- Aproximação: mensalidade pausada hoje não entra em nenhum mês (o painel não guarda o histórico de pausas).
create or replace function public.mrr_mensal(p_meses integer default 12)
returns table (mes date, mrr_cents bigint, mensalidades integer)
language sql stable security invoker set search_path = '' as $$
  with meses as (
    select (date_trunc('month', public.hoje()) - make_interval(months => g))::date as mes
    from generate_series(0, greatest(1, least(p_meses, 36)) - 1) g
  )
  select m.mes, coalesce(sum(k.amount_cents), 0)::bigint, count(k.id)::integer
  from meses m
  left join public.contracts k
    on k.status in ('ativo', 'encerrado')
   and k.starts_on <= (m.mes + interval '1 month - 1 day')::date
   and (k.ends_on is null or k.ends_on >= (m.mes + interval '1 month - 1 day')::date)
  group by m.mes
  order by m.mes;
$$;

-- Tempo de resposta de um site em faixas de tempo, para o gráfico de linha do detalhe.
-- '24h' = faixas de 15 min, '7d' = 2 h, '30d' = 6 h. Faixa sem checagem volta com total 0.
create or replace function public.serie_resposta(p_site uuid, p_periodo text default '24h')
returns table (faixa timestamptz, media_ms integer, total integer, falhas integer)
language sql stable security invoker set search_path = '' as $$
  with cfg as (
    select case p_periodo when '7d' then interval '7 days' when '30d' then interval '30 days' else interval '24 hours' end as janela,
           case p_periodo when '7d' then interval '2 hours' when '30d' then interval '6 hours' else interval '15 minutes' end as passo
  ),
  faixas as (
    select generate_series(
      date_bin(cfg.passo, now() - cfg.janela, timestamptz '2000-01-01'),
      date_bin(cfg.passo, now(), timestamptz '2000-01-01'),
      cfg.passo) as faixa
    from cfg
  ),
  agrupado as (
    select date_bin(cfg.passo, c.checked_at, timestamptz '2000-01-01') as faixa,
           (avg(c.response_ms) filter (where c.ok))::integer as media_ms,
           count(*)::integer as total,
           (count(*) filter (where not c.ok))::integer as falhas
    from public.site_checks c, cfg
    where c.site_id = p_site and c.checked_at >= now() - cfg.janela
    group by 1
  )
  select f.faixa, a.media_ms, coalesce(a.total, 0), coalesce(a.falhas, 0)
  from faixas f left join agrupado a using (faixa)
  order by f.faixa;
$$;

revoke all on function public.fluxo_caixa(integer, integer) from public, anon;
revoke all on function public.mrr_mensal(integer) from public, anon;
revoke all on function public.serie_resposta(uuid, text) from public, anon;
grant execute on function public.fluxo_caixa(integer, integer) to authenticated;
grant execute on function public.mrr_mensal(integer) to authenticated;
grant execute on function public.serie_resposta(uuid, text) to authenticated;

-- ===================== supabase/migrations/0007_sem_anonimos.sql
-- Painel: contas anônimas nunca viram dono
-- Defesa extra: se alguém ligar "Anonymous sign-ins" no Supabase por engano, uma conta anônima
-- continua sem poder virar a dona do painel (o cadastro normal segue igual).
-- (O modo demonstração público troca esta função de propósito em supabase/demo-publica/demo-modo.sql.)

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.is_anonymous, false) then
    raise exception 'cadastro_fechado: contas anônimas não são aceitas neste painel.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('painel_primeiro_admin'));
  if exists (select 1 from public.profiles) then
    raise exception 'cadastro_fechado: este painel já tem dono. Novas contas não são aceitas.'
      using errcode = 'P0001';
  end if;
  insert into public.profiles (id, role) values (new.id, 'admin');
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ===================== supabase/migrations/0008_ia.sql
-- Painel inteligente: assistente com a chave de IA do próprio dono + conector MCP
--
-- Segurança, em resumo:
-- - a chave da IA fica cifrada no Vault; a tabela guarda só os 4 últimos caracteres para mostrar "••••abcd";
--   gravar, ler e remover passam por funções security definer que exigem is_admin();
-- - as ferramentas de leitura (ia_ferramenta) são security invoker: no chat, rodam com a sessão do dono e a RLS vale;
-- - o conector MCP não tem sessão; ele chama mcp_ferramenta, que confere o token pessoal (guardamos só o hash
--   SHA-256, nunca o token) e então chama as mesmas leituras. Token revogado ou errado = nada;
-- - nenhuma ferramenta escreve. Propostas (marcar pago, cobrar) são só rascunhos; quem confirma é o dono, na tela.

-- ------------------------------------------------------------------ configuração da IA
create table public.ia_config (
  id smallint primary key default 1 check (id = 1),
  provider text not null default 'anthropic' check (provider in ('anthropic', 'openai', 'google', 'deepseek', 'openrouter')),
  model text not null default 'claude-sonnet-5-5' check (char_length(model) between 1 and 120),
  key_secret_id uuid,
  key_last4 text check (key_last4 is null or char_length(key_last4) <= 4),
  updated_at timestamptz not null default now()
);
insert into public.ia_config (id) values (1) on conflict do nothing;

alter table public.ia_config enable row level security;
create policy "ia_config: admin lê" on public.ia_config
  for select to authenticated using ((select public.is_admin()));
-- sem política de escrita: só as funções abaixo mudam esta tabela

create or replace function public.ia_salvar(p_provider text, p_model text, p_chave text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if p_provider not in ('anthropic', 'openai', 'google', 'deepseek', 'openrouter') then
    raise exception 'Provedor inválido.';
  end if;
  if p_model is null or char_length(trim(p_model)) not between 1 and 120 then
    raise exception 'Modelo inválido.';
  end if;
  update public.ia_config set provider = p_provider, model = trim(p_model), updated_at = now() where id = 1;
  if p_chave is not null and char_length(trim(p_chave)) > 0 then
    if char_length(p_chave) > 400 then
      raise exception 'Chave longa demais.';
    end if;
    select key_secret_id into v_id from public.ia_config where id = 1;
    -- depois de "Remover", o segredo continua no Vault (vazio): reaproveita em vez de criar outro com o mesmo nome
    if v_id is null then
      select s.id into v_id from vault.secrets s where s.name = 'ia_api_key';
    end if;
    if v_id is null then
      v_id := vault.create_secret(trim(p_chave), 'ia_api_key', 'Chave de IA do painel');
    else
      perform vault.update_secret(v_id, trim(p_chave));
    end if;
    update public.ia_config set key_secret_id = v_id, key_last4 = right(trim(p_chave), 4) where id = 1;
  end if;
end;
$$;

create or replace function public.ia_remover_chave() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  select key_secret_id into v_id from public.ia_config where id = 1;
  update public.ia_config set key_secret_id = null, key_last4 = null, updated_at = now() where id = 1;
  if v_id is not null then
    perform vault.update_secret(v_id, ''); -- apaga o conteúdo (o registro vazio fica no cofre)
  end if;
end;
$$;

-- Usada só pelo servidor do painel (rota /api/ia/chat), com a sessão do dono. Nunca vai para a tela.
create or replace function public.ia_ler_chave() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_chave text;
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  select s.decrypted_secret into v_chave
  from public.ia_config c join vault.decrypted_secrets s on s.id = c.key_secret_id
  where c.id = 1;
  return v_chave;
end;
$$;

revoke all on function public.ia_salvar(text, text, text) from public, anon;
revoke all on function public.ia_remover_chave() from public, anon;
revoke all on function public.ia_ler_chave() from public, anon;
grant execute on function public.ia_salvar(text, text, text) to authenticated;
grant execute on function public.ia_remover_chave() to authenticated;
grant execute on function public.ia_ler_chave() to authenticated;

-- ------------------------------------------------------------------ ferramentas de leitura (uma implementação para chat e MCP)
create or replace function public.ia_ferramenta(p_nome text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_hoje date := public.hoje();
  v_mes date;
  v_limite integer := least(greatest(coalesce((p_args ->> 'limite')::integer, 40), 1), 100);
  v jsonb;
begin
  case p_nome
  -- resumo do mês ------------------------------------------------------------------------
  when 'resumo_do_mes' then
    v_mes := date_trunc('month', coalesce(to_date(nullif(p_args ->> 'mes', '') || '-01', 'YYYY-MM-DD'), v_hoje))::date;
    select jsonb_build_object(
      'mes', to_char(v_mes, 'YYYY-MM'),
      'hoje', v_hoje,
      'mrr_cents', (select coalesce(sum(k.amount_cents), 0) from public.contracts k join public.clients c on c.id = k.client_id where k.status = 'ativo' and c.status = 'ativo'),
      'previsto_no_mes_cents', (select coalesce(sum(amount_cents), 0) from public.charges where status <> 'cancelada' and date_trunc('month', due_date) = v_mes),
      'recebido_no_mes_cents', (select coalesce(sum(amount_cents), 0) from public.charges where status = 'pago' and date_trunc('month', paid_at) = v_mes),
      'falta_receber_no_mes_cents', (select coalesce(sum(amount_cents), 0) from public.charges where status = 'pendente' and date_trunc('month', due_date) = v_mes),
      'atrasado_total_cents', (select coalesce(sum(amount_cents), 0) from public.charges where status = 'pendente' and due_date < v_hoje),
      'cobrancas_atrasadas', (select count(*) from public.charges where status = 'pendente' and due_date < v_hoje),
      'clientes_ativos', (select count(*) from public.clients where status = 'ativo'),
      'sites_no_ar', (select count(*) from public.sites where monitor and last_status = 'up'),
      'sites_fora_do_ar', (select count(*) from public.sites where monitor and last_status = 'down'),
      'negociacoes_abertas', (select count(*) from public.leads where stage in ('novo', 'conversa', 'proposta'))
    ) into v;

  -- cobranças -------------------------------------------------------------------------------
  when 'listar_cobrancas' then
    v_mes := date_trunc('month', to_date(nullif(p_args ->> 'mes', '') || '-01', 'YYYY-MM-DD'))::date;
    select coalesce(jsonb_agg(x order by x ->> 'vencimento'), '[]'::jsonb) into v from (
      select jsonb_build_object(
        'id', ch.id, 'cliente_id', cl.id, 'cliente', cl.name, 'whatsapp', cl.whatsapp,
        'descricao', ch.description, 'tipo', ch.kind, 'valor_cents', ch.amount_cents,
        'vencimento', ch.due_date, 'competencia', ch.competencia,
        'situacao', case when ch.status = 'pendente' and ch.due_date < v_hoje then 'atrasado' else ch.status end,
        'pago_em', ch.paid_at, 'forma', ch.payment_method
      ) as x
      from public.charges ch join public.clients cl on cl.id = ch.client_id
      where (v_mes is null or date_trunc('month', ch.due_date) = v_mes)
        and (nullif(p_args ->> 'cliente', '') is null or cl.name ilike '%' || (p_args ->> 'cliente') || '%' or cl.company ilike '%' || (p_args ->> 'cliente') || '%')
        and (
          nullif(p_args ->> 'situacao', '') is null
          or (p_args ->> 'situacao' = 'atrasado' and ch.status = 'pendente' and ch.due_date < v_hoje)
          or (p_args ->> 'situacao' = 'pendente' and ch.status = 'pendente' and ch.due_date >= v_hoje)
          or (p_args ->> 'situacao' in ('pago', 'cancelada') and ch.status = p_args ->> 'situacao')
        )
      order by ch.due_date desc
      limit v_limite
    ) t;

  -- clientes --------------------------------------------------------------------------------
  when 'listar_clientes' then
    select coalesce(jsonb_agg(x order by x ->> 'nome'), '[]'::jsonb) into v from (
      select jsonb_build_object(
        'id', c.id, 'nome', c.name, 'empresa', c.company, 'situacao', c.status, 'whatsapp', c.whatsapp,
        'mensalidade_cents', (select coalesce(sum(k.amount_cents), 0) from public.contracts k where k.client_id = c.id and k.status = 'ativo'),
        'atrasado_cents', (select coalesce(sum(ch.amount_cents), 0) from public.charges ch where ch.client_id = c.id and ch.status = 'pendente' and ch.due_date < v_hoje),
        'sites', (select count(*) from public.sites s where s.client_id = c.id)
      ) as x
      from public.clients c
      where (nullif(p_args ->> 'situacao', '') is null or c.status = p_args ->> 'situacao')
        and (nullif(p_args ->> 'busca', '') is null or c.name ilike '%' || (p_args ->> 'busca') || '%' or c.company ilike '%' || (p_args ->> 'busca') || '%')
      limit v_limite
    ) t;

  when 'detalhe_cliente' then
    select jsonb_build_object(
      'cliente', jsonb_build_object('id', c.id, 'nome', c.name, 'empresa', c.company, 'situacao', c.status, 'whatsapp', c.whatsapp, 'email', c.email, 'observacoes', c.notes),
      'sites', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.name, 'url', s.url, 'status', s.last_status, 'dominio_vence', s.domain_expires_on)), '[]') from public.sites s where s.client_id = c.id),
      'mensalidades', (select coalesce(jsonb_agg(jsonb_build_object('descricao', k.description, 'valor_cents', k.amount_cents, 'dia', k.due_day, 'situacao', k.status)), '[]') from public.contracts k where k.client_id = c.id),
      'cobrancas_recentes', (select coalesce(jsonb_agg(y), '[]') from (select jsonb_build_object('id', ch.id, 'descricao', ch.description, 'valor_cents', ch.amount_cents, 'vencimento', ch.due_date, 'situacao', case when ch.status = 'pendente' and ch.due_date < v_hoje then 'atrasado' else ch.status end, 'pago_em', ch.paid_at) y from public.charges ch where ch.client_id = c.id order by ch.due_date desc limit 12) z),
      'anotacoes', (select coalesce(jsonb_agg(y), '[]') from (select jsonb_build_object('quando', n.created_at, 'texto', n.body) y from public.client_notes n where n.client_id = c.id order by n.created_at desc limit 10) z)
    ) into v
    from public.clients c
    where (nullif(p_args ->> 'id', '') is not null and c.id::text = p_args ->> 'id')
       or (nullif(p_args ->> 'id', '') is null and (c.name ilike '%' || coalesce(p_args ->> 'nome', '') || '%' or c.company ilike '%' || coalesce(p_args ->> 'nome', '') || '%'))
    order by c.name
    limit 1;
    v := coalesce(v, jsonb_build_object('erro', 'Cliente não encontrado.'));

  -- sites -------------------------------------------------------------------------------------
  when 'listar_sites' then
    select coalesce(jsonb_agg(x order by x ->> 'nome'), '[]'::jsonb) into v from (
      select jsonb_build_object(
        'id', s.id, 'nome', s.name, 'cliente', c.name, 'url', s.url, 'monitorado', s.monitor,
        'status', s.last_status, 'http', s.last_http_status, 'resposta_ms', s.last_response_ms, 'erro', s.last_error,
        'ultima_checagem', s.last_checked_at, 'dominio_vence', s.domain_expires_on,
        'uptime_24h', u.uptime_24h, 'uptime_7d', u.uptime_7d, 'uptime_30d', u.uptime_30d
      ) as x
      from public.sites s
      join public.clients c on c.id = s.client_id
      left join public.sites_uptime() u on u.site_id = s.id
      where nullif(p_args ->> 'status', '') is null or s.last_status = p_args ->> 'status'
      limit v_limite
    ) t;

  when 'incidentes' then
    select coalesce(jsonb_agg(x order by x ->> 'inicio' desc), '[]'::jsonb) into v from (
      select jsonb_build_object('site', s.name, 'cliente', c.name, 'inicio', i.started_at, 'fim', i.ended_at, 'erro', i.error, 'http', i.http_status) as x
      from public.site_incidents i join public.sites s on s.id = i.site_id join public.clients c on c.id = s.client_id
      where i.started_at > now() - make_interval(days => least(greatest(coalesce((p_args ->> 'dias')::integer, 30), 1), 365))
      order by i.started_at desc
      limit v_limite
    ) t;

  -- vendas ----------------------------------------------------------------------------------
  when 'funil' then
    select jsonb_build_object(
      'etapas', (select coalesce(jsonb_agg(jsonb_build_object('etapa', e.stage, 'contatos', e.n, 'valor_cents', e.v) order by e.ordem), '[]') from (
        select stage, count(*) n, sum(value_cents) v, array_position(array['novo', 'conversa', 'proposta', 'fechado', 'perdido'], stage) ordem
        from public.leads group by stage) e),
      'retornos', (select coalesce(jsonb_agg(y), '[]') from (select jsonb_build_object('nome', l.name, 'empresa', l.company, 'etapa', l.stage, 'valor_cents', l.value_cents, 'retornar_em', l.next_follow_up, 'atrasado', l.next_follow_up < v_hoje) y
        from public.leads l where l.stage in ('novo', 'conversa', 'proposta') and l.next_follow_up is not null order by l.next_follow_up limit 20) z)
    ) into v;

  when 'mrr_historico' then
    select coalesce(jsonb_agg(jsonb_build_object('mes', to_char(m.mes, 'YYYY-MM'), 'mrr_cents', m.mrr_cents, 'mensalidades', m.mensalidades) order by m.mes), '[]'::jsonb) into v
    from public.mrr_mensal(least(greatest(coalesce((p_args ->> 'meses')::integer, 12), 1), 36)) m;

  -- rascunho de cobrança (só leitura: devolve os dados para montar a mensagem; não envia nada)
  when 'rascunho_cobranca' then
    select jsonb_build_object(
      'cobranca', jsonb_build_object('id', ch.id, 'descricao', ch.description, 'valor_cents', ch.amount_cents, 'vencimento', ch.due_date, 'competencia', ch.competencia,
        'situacao', case when ch.status = 'pendente' and ch.due_date < v_hoje then 'atrasado' else ch.status end),
      'cliente', jsonb_build_object('nome', cl.name, 'whatsapp', cl.whatsapp),
      'modelo', jsonb_build_object('texto', st.charge_template, 'pix', st.pix_key, 'empresa', st.company_name)
    ) into v
    from public.charges ch join public.clients cl on cl.id = ch.client_id cross join public.settings st
    where ch.id::text = p_args ->> 'cobranca_id' and st.id = 1;
    v := coalesce(v, jsonb_build_object('erro', 'Cobrança não encontrada.'));

  else
    raise exception 'Ferramenta desconhecida: %', p_nome;
  end case;
  return v;
end;
$$;

revoke all on function public.ia_ferramenta(text, jsonb) from public, anon;
grant execute on function public.ia_ferramenta(text, jsonb) to authenticated;

-- ------------------------------------------------------------------ conector MCP: tokens pessoais
create table public.mcp_tokens (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 1 and 60),
  hash text not null unique,
  last4 text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

alter table public.mcp_tokens enable row level security;
create policy "mcp_tokens: admin lê" on public.mcp_tokens
  for select to authenticated using ((select public.is_admin()));
-- criar e revogar só pelas funções abaixo

-- Cria um token e devolve o texto UMA vez. No banco fica só o hash.
create or replace function public.mcp_criar_token(p_nome text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := 'pcrm_' || encode(extensions.gen_random_bytes(32), 'hex');
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if (select count(*) from public.mcp_tokens where revoked_at is null) >= 10 then
    raise exception 'Limite de 10 conexões ativas. Revogue uma antes.';
  end if;
  insert into public.mcp_tokens (nome, hash, last4)
  values (left(coalesce(nullif(trim(p_nome), ''), 'Conexão'), 60), encode(extensions.digest(v_token, 'sha256'), 'hex'), right(v_token, 4));
  return v_token;
end;
$$;

create or replace function public.mcp_revogar_token(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  update public.mcp_tokens set revoked_at = now() where id = p_id and revoked_at is null;
end;
$$;

-- Porta de entrada do conector MCP (o servidor do painel chama com a chave publicável, sem sessão).
-- Sem token válido não devolve nada. Com token, roda a mesma leitura do chat.
create or replace function public.mcp_ferramenta(p_token text, p_nome text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if p_token is null or p_token !~ '^pcrm_[0-9a-f]{64}$' then
    raise exception 'token_invalido' using errcode = '28000';
  end if;
  select id into v_id from public.mcp_tokens
  where hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and revoked_at is null;
  if v_id is null then
    raise exception 'token_invalido' using errcode = '28000';
  end if;
  update public.mcp_tokens set last_used_at = now() where id = v_id and (last_used_at is null or last_used_at < now() - interval '1 minute');
  if p_nome = '_verificar' then
    return jsonb_build_object('ok', true);
  end if;
  return public.ia_ferramenta(p_nome, coalesce(p_args, '{}'::jsonb));
end;
$$;

revoke all on function public.mcp_criar_token(text) from public, anon;
revoke all on function public.mcp_revogar_token(uuid) from public, anon;
grant execute on function public.mcp_criar_token(text) to authenticated;
grant execute on function public.mcp_revogar_token(uuid) to authenticated;
-- a única função liberada para quem não tem sessão: o token é a autenticação
revoke all on function public.mcp_ferramenta(text, text, jsonb) from public;
grant execute on function public.mcp_ferramenta(text, text, jsonb) to anon, authenticated;

revoke all on all tables in schema public from anon;

-- ===================== supabase/migrations/0009_assistente_nome.sql
-- Painel: nome do assistente de IA (personalizável em Configurações > Inteligência artificial)
-- Não é segredo: fica em settings, protegido pela mesma RLS (só o dono lê e grava).

alter table public.settings
  add column if not exists assistant_name text not null default 'Assistente';

alter table public.settings drop constraint if exists settings_assistant_name_tamanho;
alter table public.settings
  add constraint settings_assistant_name_tamanho check (char_length(trim(assistant_name)) between 1 and 30);

-- Versão do banco (pública, sem dado nenhum): usada por "npm run verificar" para saber se todas as
-- migrations rodaram. Cada migration nova que mudar o esquema atualiza o número.
create or replace function public.versao_painel() returns integer
language sql immutable set search_path = '' as $$ select 9 $$;
grant execute on function public.versao_painel() to anon, authenticated;

-- ===================== supabase/migrations/0010_contrato.sql
-- Painel: gerador de contrato
-- 1) dados do CONTRATADO (você) em settings, usados para preencher o contrato;
-- 2) dados do CONTRATANTE no cliente (pessoa física ou jurídica, endereço, representante);
-- 3) contratos salvos (rascunhos e completos), só o dono lê e grava.

-- 1. dados do contratado -------------------------------------------------------------------------
alter table public.settings
  add column if not exists business_person_type text not null default 'pf',
  add column if not exists business_document text not null default '',
  add column if not exists business_address text not null default '',
  add column if not exists business_email text not null default '',
  add column if not exists business_city text not null default '';

alter table public.settings drop constraint if exists settings_contrato_campos;
alter table public.settings add constraint settings_contrato_campos check (
  business_person_type in ('pf', 'pj')
  and char_length(business_document) <= 30
  and char_length(business_address) <= 300
  and char_length(business_email) <= 160
  and char_length(business_city) <= 80
);

-- 2. dados do contratante no cliente (document já existe desde a 0002) -----------------------------
alter table public.clients
  add column if not exists person_type text not null default 'pf',
  add column if not exists address text not null default '',
  add column if not exists representative text not null default '';

alter table public.clients drop constraint if exists clients_contrato_campos;
alter table public.clients add constraint clients_contrato_campos check (
  person_type in ('pf', 'pj')
  and char_length(address) <= 300
  and char_length(representative) <= 160
);

-- 3. contratos salvos -----------------------------------------------------------------------------
create table if not exists public.contratos_gerados (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients (id) on delete set null,
  titulo text not null default '' check (char_length(titulo) <= 160),
  dados jsonb not null check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 60000),
  status text not null default 'rascunho' check (status in ('rascunho', 'completo')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists contratos_gerados_cliente_idx on public.contratos_gerados (client_id);
create index if not exists contratos_gerados_recentes_idx on public.contratos_gerados (updated_at desc);

alter table public.contratos_gerados enable row level security;
drop policy if exists "contratos_gerados: só admin" on public.contratos_gerados;
create policy "contratos_gerados: só admin" on public.contratos_gerados
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop trigger if exists contratos_gerados_updated_at on public.contratos_gerados;
create trigger contratos_gerados_updated_at before update on public.contratos_gerados
  for each row execute function public.set_updated_at();

-- versão do banco (npm run verificar)
create or replace function public.versao_painel() returns integer
language sql immutable set search_path = '' as $$ select 10 $$;
grant execute on function public.versao_painel() to anon, authenticated;

-- ===================== supabase/seed.sql
-- Dados iniciais do painel. Pode rodar mais de uma vez sem problema.
-- (As migrations já criam esta linha; o seed existe para garantir, caso alguém apague.)
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- Quer dados de exemplo para estudar? Rode supabase/exemplo/seed-exemplo.sql (só em projeto de teste).

-- ===================== supabase/demo-publica/demo-modo.sql
-- =====================================================================================
-- MODO DEMONSTRAÇÃO PÚBLICA (SÓ no projeto Supabase da demonstração aberta)
-- NUNCA rode isto no painel de um aluno ou de um cliente: ele libera o painel para qualquer visitante.
--
-- O que faz:
-- 1. qualquer visitante com sessão (login anônimo do Supabase) vira "admin" da demonstração;
--    sem sessão continua tudo bloqueado;
-- 2. cadastro com e-mail fica fechado; só entram sessões anônimas;
-- 3. limites de linhas por tabela (evita abuso) e envio de imagens desligado;
-- 4. demo_resetar(): apaga tudo, recarrega os dados de exemplo (datas relativas a hoje),
--    restaura as configurações e apaga visitantes anônimos com mais de 2 horas.
--    Roda a cada hora pelo pg_cron;
-- 5. gera os segredos do monitoramento aqui mesmo (ninguém precisa copiar senha nenhuma).
--
-- Arquivo gerado por scripts/demo-publica/gerar-demo-sql.mjs a partir de supabase/demo-publica/demo-modo.modelo.sql e supabase/exemplo/seed-exemplo.sql.
-- =====================================================================================

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>> TROQUE AQUI <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
-- O "ref" do projeto da demonstração (Project Settings > General > Project ID), ex.: abcdefghijklmnopqrst
-- (o ref já foi definido no topo deste arquivo)
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>><<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

-- ------------------------------------------------------------- 1. acesso
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.role() = 'authenticated' and auth.uid() is not null;
$$;

-- ------------------------------------------------------------- 2. só sessões anônimas
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.is_anonymous, false) then
    return new;
  end if;
  raise exception 'cadastro_fechado: a demonstração não aceita cadastro.' using errcode = 'P0001';
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ------------------------------------------------------------- 3. limites e uploads
create or replace function public.demo_limite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_max integer := tg_argv[0]::integer;
  v_n integer;
begin
  execute format('select count(*) from public.%I', tg_table_name) into v_n;
  if v_n >= v_max then
    raise exception 'limite_demo: a demonstração aceita até % registros aqui. Os dados voltam ao exemplo a cada hora.', v_max using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.demo_limite() from public, anon, authenticated;

drop trigger if exists demo_limite on public.clients;
drop trigger if exists demo_limite on public.sites;
drop trigger if exists demo_limite on public.leads;
drop trigger if exists demo_limite on public.contracts;
drop trigger if exists demo_limite on public.charges;
drop trigger if exists demo_limite on public.client_notes;
drop trigger if exists demo_limite on public.contratos_gerados;
create trigger demo_limite before insert on public.clients for each row execute function public.demo_limite('60');
create trigger demo_limite before insert on public.sites for each row execute function public.demo_limite('60');
create trigger demo_limite before insert on public.leads for each row execute function public.demo_limite('60');
create trigger demo_limite before insert on public.contracts for each row execute function public.demo_limite('60');
create trigger demo_limite before insert on public.charges for each row execute function public.demo_limite('600');
create trigger demo_limite before insert on public.client_notes for each row execute function public.demo_limite('200');
create trigger demo_limite before insert on public.contratos_gerados for each row execute function public.demo_limite('100');

-- ninguém envia imagens na demonstração (o app também bloqueia, isto é a garantia)
drop policy if exists "marca: admin envia" on storage.objects;
drop policy if exists "marca: admin atualiza" on storage.objects;

-- painel inteligente: na demonstração ninguém grava chave de IA nem cria token de conector
-- (o visitante usa a própria chave só no navegador, por requisição; ver src/app/api/ia/chat)
create or replace function public.ia_salvar(p_provider text, p_model text, p_chave text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  raise exception 'desligado_demo: na demonstração a chave de IA não é guardada.' using errcode = 'P0001';
end;
$$;
create or replace function public.ia_ler_chave() returns text
language sql security definer set search_path = '' as $$ select null::text $$;
create or replace function public.mcp_criar_token(p_nome text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  raise exception 'desligado_demo: na demonstração não dá para criar conexões.' using errcode = 'P0001';
end;
$$;

-- ------------------------------------------------------------- 4. volta ao exemplo a cada hora
create or replace function public.demo_resetar() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.contratos_gerados;
  delete from public.leads;
  delete from public.clients; -- apaga junto sites, checagens, mensalidades, cobranças e anotações
  delete from public.settings;
  insert into public.settings (id) values (1);

  -- dados de exemplo (copiados de supabase/exemplo/seed-exemplo.sql)
  -- Dados de EXEMPLO para estudar o painel. Tudo fictício: nomes, telefones, e-mails e empresas.
  -- Os sites apontam para endereços públicos seguros (example.com, example.org, example.net, iana.org)
  -- e dois endereços .invalid, que nunca existem, para você ver como fica um site fora do ar.
  --
  -- Rode SÓ em projeto de teste, depois das migrations: SQL Editor > cole tudo > Run.
  -- As datas são calculadas a partir de hoje, então o painel sempre parece "vivo".
  -- Para apagar tudo depois: rode o bloco "LIMPAR" no fim deste arquivo.


  update public.settings set
    company_name = 'Seu Estúdio',
    owner_name = 'Camila Rocha',
    whatsapp = '5511900000000',
    pix_key = 'financeiro@seuestudio.exemplo',
    business_email = 'contato@seuestudio.exemplo',
    business_address = 'Rua Exemplo, 100, sala 2, Centro, São Paulo/SP',
    business_city = 'São Paulo/SP'
  where id = 1;

  -- ---------------------------------------------------------------- clientes
  insert into public.clients (id, name, company, whatsapp, email, status, notes, created_at) values
    ('c0000000-0000-4000-8000-000000000001', 'Helena Martins',  'Padaria Pão de Mel',           '5511900000101', 'helena@paodemel.exemplo',      'ativo',     'Prefere contato pela manhã.', now() - interval '13 months'),
    ('c0000000-0000-4000-8000-000000000002', 'Rafael Nogueira', 'Clínica Sorriso Leve',         '5511900000102', 'rafael@sorrisoleve.exemplo',   'ativo',     '', now() - interval '12 months'),
    ('c0000000-0000-4000-8000-000000000003', 'Beatriz Lima',    'Ateliê Linha e Agulha',        '5511900000103', 'bia@linhaeagulha.exemplo',     'ativo',     'Quer loja virtual no ano que vem.', now() - interval '11 months'),
    ('c0000000-0000-4000-8000-000000000004', 'José Carvalho',   'Oficina Motor Certo',          '5511900000104', 'contato@motorcerto.exemplo',   'ativo',     '', now() - interval '10 months'),
    ('c0000000-0000-4000-8000-000000000005', 'Larissa Prado',   'Studio Equilíbrio Pilates',    '5511900000105', 'larissa@equilibrio.exemplo',   'ativo',     '', now() - interval '9 months'),
    ('c0000000-0000-4000-8000-000000000006', 'Thiago Ramos',    'Pet Shop Focinho Feliz',       '5511900000106', 'thiago@focinhofeliz.exemplo',  'ativo',     'Pagamento sempre no Pix.', now() - interval '8 months'),
    ('c0000000-0000-4000-8000-000000000007', 'Fernanda Alves',  'Moraes e Alves Contabilidade', '5511900000107', 'fernanda@moraesalves.exemplo', 'ativo',     '', now() - interval '7 months'),
    ('c0000000-0000-4000-8000-000000000008', 'Marcos Teixeira', 'Floricultura Jardim Bonito',   '5511900000108', 'marcos@jardimbonito.exemplo',  'ativo',     'Site saiu do ar depois que trocaram a hospedagem.', now() - interval '6 months'),
    ('c0000000-0000-4000-8000-000000000009', 'Juliana Costa',   'Academia Movimento',           '5511900000109', 'ju@movimento.exemplo',         'ativo',     '', now() - interval '5 months'),
    ('c0000000-0000-4000-8000-000000000010', 'Paulo Henrique',  'Doceria Bem Casado',           '5511900000110', 'paulo@bemcasado.exemplo',      'ativo',     '', now() - interval '3 months'),
    ('c0000000-0000-4000-8000-000000000011', 'Carla Mendes',    'Imobiliária Chave Certa',      '5511900000111', 'carla@chavecerta.exemplo',     'pausado',   'Pausou a mensalidade por 3 meses (reforma do escritório).', now() - interval '9 months'),
    ('c0000000-0000-4000-8000-000000000012', 'André Souza',     'Barbearia Navalha de Ouro',    '5511900000112', 'andre@navalha.exemplo',        'cancelado', 'Fechou a loja física.', now() - interval '12 months');

  -- dados para o contrato (fictícios; o CPF/CNPJ fica em branco de propósito)
  update public.clients set person_type = 'pj', address = 'Rua das Padarias, 45, Centro, São Paulo/SP', representative = 'Helena Martins, sócia-administradora'
    where id = 'c0000000-0000-4000-8000-000000000001';
  update public.clients set address = 'Av. Exemplo, 900, apto 12, Campinas/SP'
    where id = 'c0000000-0000-4000-8000-000000000004';

  -- ---------------------------------------------------------------- sites
  insert into public.sites (id, client_id, name, url, platform, domain, domain_expires_on, delivered_on, setup_price_cents, monitor) values
    ('50000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Site da padaria',        'https://example.com',            'Vercel',     'paodemel.exemplo',      public.hoje() + 9,   public.hoje() - 395, 180000, true),
    ('50000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'Site da clínica',        'https://example.org',            'Vercel',     'sorrisoleve.exemplo',   public.hoje() + 220, public.hoje() - 360, 250000, true),
    ('50000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000003', 'Portfólio do ateliê',    'https://example.net',            'Netlify',    'linhaeagulha.exemplo',  public.hoje() + 140, public.hoje() - 330, 150000, true),
    ('50000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000004', 'Site da oficina',        'https://www.iana.org',           'Hostinger',  'motorcerto.exemplo',    public.hoje() + 25,  public.hoje() - 300, 120000, true),
    ('50000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000005', 'Site do studio',         'https://example.com/?studio',    'Vercel',     'equilibrio.exemplo',    public.hoje() + 310, public.hoje() - 270, 160000, true),
    ('50000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000006', 'Site do pet shop',       'https://example.org/?petshop',    'Vercel',     'focinhofeliz.exemplo',  public.hoje() + 180, public.hoje() - 240, 150000, true),
    ('50000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000006', 'Página de banho e tosa', 'https://example.net/?banho',      'Vercel',     'focinhofeliz.exemplo',  public.hoje() + 180, public.hoje() - 120,  60000, true),
    ('50000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000007', 'Site do escritório',     'https://www.iana.org/about',     'Cloudflare', 'moraesalves.exemplo',   public.hoje() + 400, public.hoje() - 210, 220000, true),
    ('50000000-0000-4000-8000-000000000009', 'c0000000-0000-4000-8000-000000000008', 'Site da floricultura',   'https://jardimbonito.invalid',   'Hostinger',  'jardimbonito.exemplo',  public.hoje() - 3,   public.hoje() - 180, 140000, true),
    ('50000000-0000-4000-8000-000000000010', 'c0000000-0000-4000-8000-000000000009', 'Site da academia',       'https://www.iana.org/domains',   'Vercel',     'movimento.exemplo',     public.hoje() + 60,  public.hoje() - 150, 200000, true),
    ('50000000-0000-4000-8000-000000000011', 'c0000000-0000-4000-8000-000000000010', 'Cardápio da doceria',    'https://www.iana.org/help',    'Vercel',     'bemcasado.exemplo',     public.hoje() + 330, public.hoje() - 85,  130000, true),
    ('50000000-0000-4000-8000-000000000012', 'c0000000-0000-4000-8000-000000000011', 'Site da imobiliária',    'https://www.iana.org/numbers',    'WordPress',  'chavecerta.exemplo',    public.hoje() + 90,  public.hoje() - 270, 280000, true),
    ('50000000-0000-4000-8000-000000000013', 'c0000000-0000-4000-8000-000000000012', 'Site da barbearia',      'https://navalhadeouro.invalid',  'Hostinger',  'navalha.exemplo',       public.hoje() - 40,  public.hoje() - 380, 100000, false),
    ('50000000-0000-4000-8000-000000000014', 'c0000000-0000-4000-8000-000000000001', 'Encomendas de Natal',    'https://example.com/?natal',      'Vercel',     'paodemel.exemplo',      public.hoje() + 9,   null,                     0, false);

  -- ---------------------------------------------------------------- mensalidades
  insert into public.contracts (id, client_id, site_id, description, amount_cents, due_day, starts_on, status) values
    ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'Manutenção do site', 14900,  5, public.hoje() - 390, 'ativo'),
    ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000002', 'Manutenção do site', 24900, 10, public.hoje() - 355, 'ativo'),
    ('a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000003', 'Hospedagem e suporte', 9900, 15, public.hoje() - 325, 'ativo'),
    ('a0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000004', 'Manutenção do site', 12900, 20, public.hoje() - 295, 'ativo'),
    ('a0000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000005', '50000000-0000-4000-8000-000000000005', 'Manutenção e blog', 19900, 25, public.hoje() - 265, 'ativo'),
    ('a0000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000006', '50000000-0000-4000-8000-000000000006', 'Manutenção dos sites', 17900, 10, public.hoje() - 235, 'ativo'),
    ('a0000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000007', '50000000-0000-4000-8000-000000000008', 'Manutenção do site', 29900, 5, public.hoje() - 205, 'ativo'),
    ('a0000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000008', '50000000-0000-4000-8000-000000000009', 'Hospedagem e suporte', 11900, 1, public.hoje() - 175, 'ativo'),
    ('a0000000-0000-4000-8000-000000000009', 'c0000000-0000-4000-8000-000000000009', '50000000-0000-4000-8000-000000000010', 'Manutenção do site', 21900, 28, public.hoje() - 145, 'ativo'),
    ('a0000000-0000-4000-8000-000000000010', 'c0000000-0000-4000-8000-000000000010', '50000000-0000-4000-8000-000000000011', 'Manutenção do cardápio', 8990, 15, public.hoje() - 80, 'ativo'),
    ('a0000000-0000-4000-8000-000000000011', 'c0000000-0000-4000-8000-000000000011', '50000000-0000-4000-8000-000000000012', 'Manutenção do site', 34900, 10, public.hoje() - 265, 'pausado'),
    ('a0000000-0000-4000-8000-000000000012', 'c0000000-0000-4000-8000-000000000012', '50000000-0000-4000-8000-000000000013', 'Hospedagem', 7900, 20, public.hoje() - 375, 'encerrado');

  update public.contracts set ends_on = public.hoje() - 60 where id = 'a0000000-0000-4000-8000-000000000012';

  -- ---------------------------------------------------------------- histórico de cobranças (meses anteriores)
  -- Uma cobrança por mês desde o início de cada mensalidade até o mês passado. Quase todas pagas,
  -- com 1 a 4 dias de diferença do vencimento. Duas do mês passado ficam atrasadas de propósito.
  insert into public.charges (client_id, contract_id, site_id, kind, description, amount_cents, due_date, competencia, status, paid_at, payment_method)
  select c.client_id, c.id, c.site_id, 'mensalidade', c.description, c.amount_cents, venc, mes,
         case when atrasada then 'pendente' else 'pago' end,
         case when atrasada then null else least(venc + ((abs(hashtext(c.id::text || mes::text)) % 5) - 1), public.hoje() - 1) end,
         case when atrasada then null else (array['pix','pix','pix','boleto','cartao'])[1 + abs(hashtext(mes::text || c.id::text)) % 5] end
  from public.contracts c
  cross join lateral (
    select m::date as mes
    from generate_series(date_trunc('month', c.starts_on), date_trunc('month', public.hoje()) - interval '1 month', interval '1 month') m
    where c.ends_on is null or m::date <= c.ends_on
  ) meses
  cross join lateral (
    select (mes + (least(c.due_day, extract(day from (mes + interval '1 month - 1 day'))::int) - 1))::date as venc,
           (c.id in ('a0000000-0000-4000-8000-000000000008', 'a0000000-0000-4000-8000-000000000004')
             and mes = (date_trunc('month', public.hoje()) - interval '1 month')::date) as atrasada
  ) v
  where not (c.id = 'a0000000-0000-4000-8000-000000000011' and mes >= (date_trunc('month', public.hoje()) - interval '2 months')::date);

  -- cobranças do mês atual (as mesmas que o painel gera sozinho) e algumas já pagas
  perform public.gerar_cobrancas();

  update public.charges set status = 'pago', paid_at = least(due_date + 1, public.hoje()), payment_method = 'pix'
  where competencia = date_trunc('month', public.hoje())::date
    and due_date < public.hoje() - 1
    and contract_id not in ('a0000000-0000-4000-8000-000000000008');

  -- implantações (avulsas) pagas na entrega de cada site
  insert into public.charges (client_id, site_id, kind, description, amount_cents, due_date, status, paid_at, payment_method)
  select s.client_id, s.id, 'implantacao', 'Criação do site: ' || s.name, s.setup_price_cents, s.delivered_on, 'pago', s.delivered_on, 'pix'
  from public.sites s
  where s.setup_price_cents > 0 and s.delivered_on is not null and s.delivered_on > public.hoje() - 365;

  -- avulsas em aberto
  insert into public.charges (client_id, site_id, kind, description, amount_cents, due_date) values
    ('c0000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000014', 'implantacao', 'Página de encomendas de Natal', 45000, public.hoje() + 6),
    ('c0000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000003', 'avulsa', 'Fotos novas no portfólio', 18000, public.hoje() + 12),
    ('c0000000-0000-4000-8000-000000000009', null, 'avulsa', 'Renovação do domínio', 6000, public.hoje() + 2);

  -- ---------------------------------------------------------------- checagens de exemplo (últimos 3 dias, a cada 5 min)
  -- Na vida real quem grava isto é a Edge Function "monitorar". Aqui é só para ver os gráficos cheios.
  insert into public.site_checks (site_id, checked_at, ok, http_status, response_ms, error, source)
  select s.id, t,
         not caiu,
         case when caiu then null else 200 end,
         case when caiu then null else 180 + (abs(hashtext(s.id::text || t::text)) % 420) + case when s.platform = 'Hostinger' then 260 else 0 end end,
         case when caiu then 'Endereço não encontrado (DNS)' end,
         'cron'
  from public.sites s
  cross join generate_series(now() - interval '3 days', now() - interval '2 minutes', interval '5 minutes') t
  cross join lateral (
    select (s.url like '%.invalid%' and t > now() - interval '50 minutes')
        or (s.id = '50000000-0000-4000-8000-000000000004' and t between now() - interval '30 hours' and now() - interval '29 hours 35 minutes') as caiu
  ) x
  where s.monitor
  order by t;

  -- ---------------------------------------------------------------- funil de vendas
  insert into public.leads (name, company, whatsapp, email, source, value_cents, stage, next_follow_up, notes, created_at) values
    ('Gustavo Pereira', 'Hamburgueria Brasa Viva',     '5511900000201', '', 'Instagram',  180000, 'novo',     public.hoje(),      'Pediu orçamento de cardápio online.', now() - interval '1 day'),
    ('Patrícia Gomes',  'Escola de Idiomas Fale Bem',   '5511900000202', '', 'Indicação',  320000, 'novo',     public.hoje() + 1,  'Indicada pela Juliana (Academia Movimento).', now() - interval '2 days'),
    ('Otávio Farias',  'Auto Elétrica Faísca',         '5511900000203', '', 'Google',     120000, 'novo',     null,               '', now() - interval '4 days'),
    ('Vanessa Moura',  'Nutricionista',                '5511900000204', '', 'Instagram',  150000, 'conversa', public.hoje() - 1,  'Quer agenda online integrada.', now() - interval '6 days'),
    ('Eduardo Lopes',   'Loja de Móveis Casa Firme',    '5511900000205', '', 'Indicação',  450000, 'conversa', public.hoje() + 3,  'Catálogo com 200 produtos.', now() - interval '9 days'),
    ('Simone Araújo',   'Psicóloga',                    '5511900000206', '', 'Instagram',  140000, 'proposta', public.hoje() + 2,  'Proposta enviada por e-mail.', now() - interval '12 days'),
    ('Ricardo Barros',  'Construtora Base Sólida',      '5511900000207', '', 'LinkedIn',   680000, 'proposta', public.hoje() - 2,  'Aguardando aprovação do sócio.', now() - interval '15 days'),
    ('Aline Ferraz',    'Salão Fio de Seda',            '5511900000208', '', 'Indicação',  160000, 'fechado',  null,               'Começa mês que vem.', now() - interval '20 days'),
    ('Cláudio Reis',    'Distribuidora Água Pura',      '5511900000209', '', 'Google',     220000, 'perdido',  null,               'Achou caro, fechou com sobrinho.', now() - interval '25 days');

  -- ---------------------------------------------------------------- linha do tempo
  insert into public.client_notes (client_id, body, created_at) values
    ('c0000000-0000-4000-8000-000000000001', 'Pediu uma página de encomendas para o Natal. Enviei orçamento de R$ 450.', now() - interval '6 days'),
    ('c0000000-0000-4000-8000-000000000001', 'Atualizei os preços do cardápio.', now() - interval '40 days'),
    ('c0000000-0000-4000-8000-000000000008', 'Cliente trocou de hospedagem sem avisar. Domínio venceu e o site caiu. Mandei mensagem.', now() - interval '45 minutes'),
    ('c0000000-0000-4000-8000-000000000002', 'Reunião de alinhamento: querem seção de convênios.', now() - interval '10 days'),
    ('c0000000-0000-4000-8000-000000000011', 'Combinamos pausar por 3 meses. Voltar a falar no início do ano.', now() - interval '58 days');




  -- visitantes anônimos antigos
  delete from auth.users where is_anonymous and created_at < now() - interval '2 hours';
end;
$$;
revoke all on function public.demo_resetar() from public, anon, authenticated;

select cron.schedule('demo-resetar', '0 * * * *', $cron$select public.demo_resetar()$cron$);

-- ------------------------------------------------------------- 5. segredos do monitoramento
do $$
declare
  v_ref text := current_setting('demo.ref', true);
  v_url text;
  v_id uuid;
begin
  if v_ref is null or v_ref = '' or v_ref = 'COLOQUE_O_REF_AQUI' then
    raise exception 'Troque COLOQUE_O_REF_AQUI (no topo do arquivo) pelo ref do projeto e rode de novo.';
  end if;
  -- para testar no Supabase local, coloque a URL inteira no lugar do ref
  v_url := case when v_ref like 'http%' then v_ref else 'https://' || v_ref || '.supabase.co/functions/v1/monitorar' end;
  -- cria ou atualiza (pode rodar este arquivo de novo sem erro)
  select id into v_id from vault.secrets where name = 'monitor_url';
  if v_id is null then perform vault.create_secret(v_url, 'monitor_url');
  else perform vault.update_secret(v_id, v_url); end if;
  select id into v_id from vault.secrets where name = 'monitor_secret';
  if v_id is null then perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'monitor_secret');
  else perform vault.update_secret(v_id, encode(extensions.gen_random_bytes(24), 'hex')); end if;
end;
$$;

-- carrega os dados de exemplo agora
select public.demo_resetar();
