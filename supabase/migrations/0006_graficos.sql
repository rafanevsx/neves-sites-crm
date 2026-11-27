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
