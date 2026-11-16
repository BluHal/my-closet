import { database, storageUser, CLOUD_STORES } from '../storage.js';
import { normalizePiece, DEFAULT_PREFERENCES } from '../domain.js';
import { compressPhoto, photoDigest } from './photos.js';

const BUCKET = 'wardrobe-photos';
const requestValue = request => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
const finished = tx => new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('Sync was interrupted.')); });
const keyFor = row => `${row.kind}:${row.record_id}`;
const kindStore = kind => kind === 'preferences' ? 'settings' : kind;
export const portablePreferences = value => Object.fromEntries(['sections', 'sorts', 'hideSamples', 'currency', 'removeBackground', 'autoTag'].filter(key => value[key] !== undefined).map(key => [key, value[key]]));
async function cloudValue(key) {
  const db = await database();
  return requestValue(db.transaction('cloud').objectStore('cloud').get(key));
}
async function remember(key, value) {
  const db = await database(), tx = db.transaction('cloud', 'readwrite');
  tx.objectStore('cloud').put(value, key); await finished(tx);
}
async function uploadPhoto(client, blob) {
  if (!(blob instanceof Blob)) throw new Error('A photo is unavailable. Keep this device’s backup and try again.');
  const compressed = await compressPhoto(blob), digest = await photoDigest(compressed);
  const path = `${storageUser()}/${digest}.${compressed.type === 'image/webp' ? 'webp' : 'png'}`;
  if (!await cloudValue(`photo:${path}`)) {
    const { error } = await client.storage.from(BUCKET).upload(path, compressed, { contentType: compressed.type, upsert: false, cacheControl: '31536000' });
    if (error && String(error.statusCode) !== '409') throw error;
    await remember(`photo:${path}`, true);
  }
  return path;
}
async function encodeRecord(client, kind, record) {
  if (kind === 'preferences') return portablePreferences(record || DEFAULT_PREFERENCES);
  if (kind !== 'pieces') return record;
  const { photo: _cover, photos, ...piece } = normalizePiece(record);
  const encoded = [];
  for (const photo of photos) {
    if (photo.kind !== 'file') { encoded.push(photo); continue; }
    const { blob, original, ...details } = photo;
    const cloudBlob = await uploadPhoto(client, blob);
    const cloudOriginal = !original || original === blob ? cloudBlob : await uploadPhoto(client, original);
    encoded.push({ ...details, cloudBlob, cloudOriginal });
  }
  return { ...piece, photos: encoded };
}
async function decodeRecord(client, row, existing) {
  if (row.kind !== 'pieces' || row.deleted) return row.data;
  const photos = [];
  for (const photo of row.data.photos) {
    if (photo.kind !== 'file') { photos.push(photo); continue; }
    const old = existing?.photos?.find(value => value.id === photo.id);
    const download = async path => {
      if (!path?.startsWith(`${storageUser()}/`)) throw new Error('This photo does not belong to your account.');
      const { data, error } = await client.storage.from(BUCKET).download(path);
      if (error) throw error;
      return data;
    };
    const blob = old?.cloudBlob === photo.cloudBlob && old.blob ? old.blob : await download(photo.cloudBlob);
    const original = photo.cloudOriginal === photo.cloudBlob ? blob : old?.cloudOriginal === photo.cloudOriginal && old.original ? old.original : await download(photo.cloudOriginal);
    photos.push({ ...photo, blob, original });
  }
  return normalizePiece({ ...row.data, photos });
}
async function pendingSnapshot(change) {
  const db = await database(), tx = db.transaction(['sync', kindStore(change.kind)]);
  const pending = requestValue(tx.objectStore('sync').get(change.id));
  const record = requestValue(tx.objectStore(kindStore(change.kind)).get(change.recordId));
  const [current, value] = await Promise.all([pending, record]);
  return current?.token === change.token ? { change: current, record: value } : null;
}
async function applyRemote(client, row, acknowledgedToken = null) {
  if (![...CLOUD_STORES, 'preferences'].includes(row.kind)) return;
  const db = await database(), store = kindStore(row.kind), key = keyFor(row);
  const existing = await requestValue(db.transaction(store).objectStore(store).get(row.record_id));
  const record = row.deleted ? null : await decodeRecord(client, row, existing);
  const tx = db.transaction([store, 'sync', 'cloud'], 'readwrite');
  const pending = tx.objectStore('sync').get(key);
  pending.onsuccess = () => {
    // A change made during upload/download must stay queued and visible locally.
    if (pending.result && pending.result.token !== acknowledgedToken) return;
    if (pending.result) tx.objectStore('sync').delete(key);
    if (row.deleted) tx.objectStore(store).delete(row.record_id);
    else if (row.kind === 'preferences') tx.objectStore(store).put({ ...existing, ...record }, 'preferences');
    else tx.objectStore(store).put(record);
    tx.objectStore('cloud').put(row.version, key);
  };
  await finished(tx);
}
export async function syncWardrobe(client) {
  if (!storageUser()) return;
  const db = await database();
  const changes = await requestValue(db.transaction('sync').objectStore('sync').getAll());
  for (const change of changes) {
    const snapshot = await pendingSnapshot(change);
    if (!snapshot) continue;
    const payload = change.deleted ? null : await encodeRecord(client, change.kind, snapshot.record);
    const { data, error } = await client.rpc('save_wardrobe_record', { p_kind: change.kind, p_record_id: change.recordId, p_data: payload, p_deleted: change.deleted, p_changed_at: change.changedAt, p_version: change.token });
    if (error) throw error;
    const row = data?.[0];
    if (!row) throw new Error('The cloud did not confirm this change. Try syncing again.');
    // Preserve full-resolution local originals when our exact upload was accepted.
    if (row.version === change.token) {
      const tx = db.transaction(change.kind === 'pieces' ? ['sync', 'cloud', 'pieces'] : ['sync', 'cloud'], 'readwrite');
      const pending = tx.objectStore('sync').get(change.id);
      pending.onsuccess = () => {
        if (pending.result?.token !== change.token) return;
        tx.objectStore('sync').delete(change.id); tx.objectStore('cloud').put(row.version, change.id);
        if (change.kind === 'pieces' && !change.deleted) {
          const request = tx.objectStore('pieces').get(change.recordId);
          request.onsuccess = () => {
            if (!request.result) return;
            const photos = request.result.photos.map(photo => {
              const encoded = payload.photos.find(value => value.id === photo.id);
              return encoded?.cloudBlob ? { ...photo, cloudBlob: encoded.cloudBlob, cloudOriginal: encoded.cloudOriginal } : photo;
            });
            tx.objectStore('pieces').put(normalizePiece({ ...request.result, photos }));
          };
        }
      };
      await finished(tx);
    } else await applyRemote(client, row, change.token);
  }
  // Read small version headers first, not every photo or full wardrobe each time.
  for (let offset = 0; ; offset += 500) {
    const { data: rows, error } = await client.from('wardrobe_records').select('kind,record_id,version').order('kind').order('record_id').range(offset, offset + 499);
    if (error) throw error;
    for (const header of rows) {
      if (await cloudValue(keyFor(header)) === header.version) continue;
      const pending = await requestValue(db.transaction('sync').objectStore('sync').get(keyFor(header)));
      if (pending) continue;
      const { data: row, error } = await client.from('wardrobe_records').select('*').eq('kind', header.kind).eq('record_id', header.record_id).single();
      if (error) throw error;
      await applyRemote(client, row);
    }
    if (rows.length < 500) break;
  }
  window.dispatchEvent(new Event('closet-cloud-applied'));
}

export async function readLegacyWardrobe() {
  const request = indexedDB.open('my-closet');
  request.onupgradeneeded = () => request.transaction.abort();
  let db;
  try { db = await requestValue(request); } catch { throw new Error('No wardrobe was found in this browser. Restore a ZIP backup instead.'); }
  try {
    if (!['pieces', 'settings'].every(name => db.objectStoreNames.contains(name))) throw new Error('No wardrobe was found in this browser. Restore a ZIP backup instead.');
    const read = store => db.objectStoreNames.contains(store) ? requestValue(db.transaction(store).objectStore(store).getAll()) : Promise.resolve([]);
    const [pieces, wears, outfits, collections, jobs, saved] = await Promise.all([...CLOUD_STORES, 'jobs'].map(read).concat(requestValue(db.transaction('settings').objectStore('settings').get('preferences'))));
    if (!pieces.some(piece => !piece.sample)) throw new Error('No personal pieces were found in the previous browser wardrobe.');
    return { pieces: pieces.map(normalizePiece), wears, outfits, collections, jobs, preferences: { ...DEFAULT_PREFERENCES, ...saved } };
  } finally { db.close(); }
}
