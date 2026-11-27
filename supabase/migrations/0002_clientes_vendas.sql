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
