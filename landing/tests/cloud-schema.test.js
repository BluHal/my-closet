import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const owner = '11111111-1111-4111-8111-111111111111', other = '22222222-2222-4222-8222-222222222222';
await db.exec(`
  create role anon; create role authenticated;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key);
  insert into auth.users values ('${owner}'), ('${other}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, storage to authenticated, anon;
  grant execute on function auth.uid() to authenticated, anon;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant select, insert, delete on storage.objects to authenticated;
  create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1, '/') $$;
`);
await db.exec(await readFile(new URL('../supabase/migrations/001_wardrobe.sql', import.meta.url), 'utf8'));
async function asUser(id) { await db.exec(`reset role; set role authenticated; select set_config('request.jwt.claim.sub', '${id}', false);`); }
const save = async (name, time, token = crypto.randomUUID(), deleted = false) => db.query("select * from public.save_wardrobe_record('pieces', 'piece-1', $1::jsonb, $2, $3, $4::uuid)", [deleted ? null : JSON.stringify({ id: 'piece-1', name }), deleted, time, token]);

test('database policies isolate each account and deny anonymous reads', async () => {
  await asUser(owner); await save('My piece', 100);
  await asUser(other);
  assert.equal((await db.query('select * from public.wardrobe_records')).rows.length, 0);
  await assert.rejects(db.query('insert into public.wardrobe_records (owner_id, kind, record_id, data, client_updated_at, version) values ($1, $2, $3, $4::jsonb, 100, $5)', [owner, 'pieces', 'stolen', '{}', crypto.randomUUID()]), /row-level security/);
  await db.exec('reset role; set role anon');
  await assert.rejects(db.query('select * from public.wardrobe_records'), /permission denied/);
});
test('server preserves newer edits, acknowledges retries, and retains deletions', async () => {
  await asUser(owner);
  const version = crypto.randomUUID();
  await save('New name', 200, version);
  assert.equal((await save('Stale name', 150)).rows[0].data.name, 'New name');
  assert.equal((await save('New name', 200, version)).rows[0].version, version);
  await save('', 300, crypto.randomUUID(), true);
  const stale = (await save('Attempted resurrection', 250)).rows[0];
  assert.equal(stale.deleted, true);
  assert.equal(stale.data, null);
});
test('private photo policies reject cross-account uploads and downloads', async () => {
  await asUser(owner);
  await db.query('insert into storage.objects (bucket_id, name) values ($1, $2)', ['wardrobe-photos', `${owner}/photo.webp`]);
  await asUser(other);
  assert.equal((await db.query('select * from storage.objects')).rows.length, 0);
  await assert.rejects(db.query('insert into storage.objects (bucket_id, name) values ($1, $2)', ['wardrobe-photos', `${owner}/bad.webp`]), /row-level security/);
  await asUser(owner);
  assert.equal((await db.query('select * from storage.objects')).rows.length, 1);
  await db.exec('reset role');
  const bucket = (await db.query("select * from storage.buckets where id = 'wardrobe-photos'")).rows[0];
  assert.equal(bucket.public, false);
  assert.equal(Number(bucket.file_size_limit), 163840);
});
test('database rejects mismatched IDs and device clocks far in the future', async () => {
  await asUser(owner);
  await assert.rejects(db.query("select * from public.save_wardrobe_record('pieces', 'x', '{\"id\":\"y\"}', false, 100, $1)", [crypto.randomUUID()]), /record ID/);
  await assert.rejects(save('Future', Date.now() + 3600000), /device clock/);
});
test.after(() => db.close());
