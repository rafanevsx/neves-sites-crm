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
select set_config('demo.ref', 'ubjhrrctnnvffyvfibak', false); -- ref do projeto da demonstração (para outro projeto, troque aqui)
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
__SEED__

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
