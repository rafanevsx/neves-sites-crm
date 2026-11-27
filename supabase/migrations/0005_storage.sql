-- Painel: arquivos (logo, foto de perfil e fotos/logos dos clientes)
-- Bucket público para leitura (as imagens aparecem no painel e na tela de login),
-- mas só o admin envia, troca ou apaga. Limite de 2 MB e só imagens.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marca', 'marca', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "marca: admin envia" on storage.objects
  for insert to authenticated with check (bucket_id = 'marca' and (select public.is_admin()));
create policy "marca: admin atualiza" on storage.objects
  for update to authenticated using (bucket_id = 'marca' and (select public.is_admin()));
create policy "marca: admin apaga" on storage.objects
  for delete to authenticated using (bucket_id = 'marca' and (select public.is_admin()));
create policy "marca: admin lista" on storage.objects
  for select to authenticated using (bucket_id = 'marca' and (select public.is_admin()));

-- linha única de configurações com os valores padrão (marca neutra "Seu Estúdio")
insert into public.settings (id) values (1) on conflict (id) do nothing;
