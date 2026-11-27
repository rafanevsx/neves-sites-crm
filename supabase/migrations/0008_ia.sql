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
