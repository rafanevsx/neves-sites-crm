-- Dados iniciais do painel. Pode rodar mais de uma vez sem problema.
-- (As migrations já criam esta linha; o seed existe para garantir, caso alguém apague.)
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- Quer dados de exemplo para estudar? Rode supabase/exemplo/seed-exemplo.sql (só em projeto de teste).
