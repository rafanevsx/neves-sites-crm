-- Rodada 8 na demonstração (projeto ubjhrrctnnvffyvfibak): cole o arquivo inteiro no SQL Editor e clique em Run.
-- Contém: migration 0010 (gerador de contrato) e o supabase/demo-publica/demo-modo.sql atualizado. Pode rodar mais de uma vez.

select set_config('demo.ref', 'ubjhrrctnnvffyvfibak', false);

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
