-- Run once in the Supabase SQL editor. Uses the Free plan only.
create table if not exists public.wardrobe_records (
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('pieces', 'wears', 'outfits', 'collections', 'preferences')),
  record_id text not null check (length(record_id) between 1 and 200),
  data jsonb,
  deleted boolean not null default false,
  client_updated_at bigint not null,
  version uuid not null,
  updated_at timestamptz not null default now(),
  primary key (owner_id, kind, record_id),
  check (deleted or (data is not null and jsonb_typeof(data) = 'object')),
  check (octet_length(data::text) <= 524288)
);
alter table public.wardrobe_records enable row level security;
revoke all on public.wardrobe_records from anon;
grant select, insert, update on public.wardrobe_records to authenticated;
create policy "Read own wardrobe" on public.wardrobe_records for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Create own wardrobe" on public.wardrobe_records for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Update own wardrobe" on public.wardrobe_records for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

-- Deletions are tombstones so another offline device cannot restore deleted data.
-- Changes to different records merge; the latest save wins for the same record.
create or replace function public.save_wardrobe_record(
  p_kind text, p_record_id text, p_data jsonb, p_deleted boolean,
  p_changed_at bigint, p_version uuid
) returns setof public.wardrobe_records
language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in to sync your wardrobe.'; end if;
  if p_kind <> 'preferences' and not p_deleted and p_data->>'id' is distinct from p_record_id then
    raise exception 'The record ID does not match.';
  end if;
  if p_kind = 'preferences' and p_record_id <> 'preferences' then raise exception 'Invalid preferences ID.'; end if;
  if p_changed_at > (extract(epoch from clock_timestamp()) * 1000)::bigint + 300000 then
    raise exception 'Check your device clock before syncing.';
  end if;
  insert into public.wardrobe_records (owner_id, kind, record_id, data, deleted, client_updated_at, version)
  values (auth.uid(), p_kind, p_record_id, p_data, p_deleted, p_changed_at, p_version)
  on conflict (owner_id, kind, record_id) do update
    set data = excluded.data, deleted = excluded.deleted,
        client_updated_at = excluded.client_updated_at, version = excluded.version, updated_at = now()
    where public.wardrobe_records.client_updated_at <= excluded.client_updated_at;
  return query select * from public.wardrobe_records
    where owner_id = auth.uid() and kind = p_kind and record_id = p_record_id;
end;
$$;
revoke all on function public.save_wardrobe_record(text, text, jsonb, boolean, bigint, uuid) from public, anon;
grant execute on function public.save_wardrobe_record(text, text, jsonb, boolean, bigint, uuid) to authenticated;

-- Private bucket: downloads require the owner's authenticated session.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe-photos', 'wardrobe-photos', false, 163840, array['image/webp', 'image/png'])
on conflict (id) do nothing;
create policy "Read own photos" on storage.objects for select to authenticated
using (bucket_id = 'wardrobe-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Upload own photos" on storage.objects for insert to authenticated
with check (bucket_id = 'wardrobe-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Remove own photos" on storage.objects for delete to authenticated
using (bucket_id = 'wardrobe-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
