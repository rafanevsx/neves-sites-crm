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
