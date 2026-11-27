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
