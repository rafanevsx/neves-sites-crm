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
