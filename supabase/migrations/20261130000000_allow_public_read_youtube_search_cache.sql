-- Cache de busca do YouTube contém apenas metadados públicos.
-- A home/busca precisam lê-lo para mostrar capas dos gêneros sem consumir quota.
create policy "youtube_search_cache_public_read" on public.youtube_search_cache
  for select to anon, authenticated using (true);
