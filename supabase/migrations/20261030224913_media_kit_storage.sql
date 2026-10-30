-- Mídia kit por cliente/projeto: logos, mascotes, posts, vídeos, artes e documentos.
-- Bucket PRIVADO "midia-kit"; caminho obrigatório: <client_id>/<categoria>/<arquivo>.
-- Ler: quem pode ver o cliente. Enviar/alterar/apagar: mestres da organização do cliente.
-- Limite de 50 MB por arquivo (máximo do plano grátis).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'midia-kit', 'midia-kit', false, 52428800,
  array[
    'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml',
    'video/mp4', 'video/quicktime', 'video/webm',
    'application/pdf', 'application/zip', 'application/x-zip-compressed',
    'application/postscript', 'image/vnd.adobe.photoshop', 'application/octet-stream'
  ]
)
on conflict (id) do nothing;

-- Primeiro segmento do caminho como UUID do cliente (nulo se não for um UUID válido).
create function private.client_id_from_path(p_name text)
returns uuid
language sql immutable set search_path = '' as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(p_name, '/', 1)::uuid
  end;
$$;

create function private.is_master_of_client(p_client uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clients c
     where c.id = p_client and private.is_master(c.organization_id)
  );
$$;

revoke all on function private.client_id_from_path(text), private.is_master_of_client(uuid) from public;
grant execute on function private.client_id_from_path(text), private.is_master_of_client(uuid) to authenticated;

create policy "midia-kit: ver com acesso ao cliente" on storage.objects
  for select to authenticated
  using (bucket_id = 'midia-kit' and (select private.can_view_client(private.client_id_from_path(name))));

create policy "midia-kit: mestres enviam" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'midia-kit' and (select private.is_master_of_client(private.client_id_from_path(name))));

create policy "midia-kit: mestres alteram" on storage.objects
  for update to authenticated
  using (bucket_id = 'midia-kit' and (select private.is_master_of_client(private.client_id_from_path(name))))
  with check (bucket_id = 'midia-kit' and (select private.is_master_of_client(private.client_id_from_path(name))));

create policy "midia-kit: mestres apagam" on storage.objects
  for delete to authenticated
  using (bucket_id = 'midia-kit' and (select private.is_master_of_client(private.client_id_from_path(name))));
