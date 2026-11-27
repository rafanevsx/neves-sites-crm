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
