-- Painel: contas anônimas nunca viram dono
-- Defesa extra: se alguém ligar "Anonymous sign-ins" no Supabase por engano, uma conta anônima
-- continua sem poder virar a dona do painel (o cadastro normal segue igual).
-- (O modo demonstração público troca esta função de propósito em supabase/demo-publica/demo-modo.sql.)

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.is_anonymous, false) then
    raise exception 'cadastro_fechado: contas anônimas não são aceitas neste painel.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('painel_primeiro_admin'));
  if exists (select 1 from public.profiles) then
    raise exception 'cadastro_fechado: este painel já tem dono. Novas contas não são aceitas.'
      using errcode = 'P0001';
  end if;
  insert into public.profiles (id, role) values (new.id, 'admin');
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
