-- Private storage for progress photos. Each account may only use the folder named after its own id.
insert into storage.buckets (id, name, public) values ('progress', 'progress', false) on conflict (id) do nothing;

create policy own_progress_photos on storage.objects for all to authenticated
  using (bucket_id = 'progress' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'progress' and (storage.foldername(name))[1] = (select auth.uid())::text);
