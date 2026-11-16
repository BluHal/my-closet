import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
const events = new EventTarget(); globalThis.window = events;
const store = await import('../src/closet/storage.js');
const { syncWardrobe, portablePreferences, readLegacyWardrobe } = await import('../src/closet/cloud/sync.js');
store.configureStorage('test-owner');
const cloudRows = new Map();
let fail = false, beforeSave = null;
const client = {
  async rpc(_name, value) {
    if (fail) return { error: new Error('No connection') };
    if (beforeSave) { const fn = beforeSave; beforeSave = null; await fn(); }
    const key = `${value.p_kind}:${value.p_record_id}`, previous = cloudRows.get(key);
    if (!previous || value.p_changed_at >= previous.client_updated_at) cloudRows.set(key, { kind: value.p_kind, record_id: value.p_record_id, data: value.p_data, deleted: value.p_deleted, client_updated_at: value.p_changed_at, version: value.p_version });
    return { data: [cloudRows.get(key)] };
  },
  from() {
    const query = { select() { return query; }, order() { return query; }, async range(start, end) { return { data: [...cloudRows.values()].slice(start, end + 1).map(({ kind, record_id, version }) => ({ kind, record_id, version })) }; }, eq(key, value) { query[key] = value; return query; }, async single() { return { data: cloudRows.get(`${query.kind}:${query.record_id}`) }; } };
    return query;
  },
};
const piece = { id: 'my-piece', name: 'My knit', section: 'tops', tags: [], photos: [{ id: 'atlas-photo', kind: 'atlas', index: 0 }] };

test('accounts start empty and use a separate database from the browser wardrobe', async () => {
  assert.deepEqual((await store.loadWardrobe()).pieces, []);
  assert.equal((await store.database()).name, 'my-closet-user-test-owner');
  assert.equal((await store.loadWardrobe()).preferences.hideSamples, true);
});
test('local edits and sync queue commit atomically, including rollbacks', async () => {
  await assert.rejects(store.commit({ put: { pieces: [piece, { id: 'bad', invalid: () => {} }] } }));
  assert.deepEqual(await store.readAll('sync'), []);
  assert.equal(await store.getRecord('pieces', piece.id), undefined);
  await store.commit({ put: { pieces: [piece] } });
  assert.equal((await store.readAll('sync')).length, 1);
});
test('failed sync keeps changes queued; retry acknowledges the saved version', async () => {
  fail = true;
  await assert.rejects(syncWardrobe(client), /No connection/);
  assert.equal((await store.readAll('sync')).length, 1);
  fail = false;
  await syncWardrobe(client);
  assert.deepEqual(await store.readAll('sync'), []);
  assert.equal(cloudRows.get('pieces:my-piece').data.name, piece.name);
});
test('edits made while a sync is running are not acknowledged or overwritten', async () => {
  await store.mutatePiece(piece.id, value => ({ ...value, name: 'First edit' }));
  beforeSave = () => store.mutatePiece(piece.id, value => ({ ...value, name: 'New edit during upload' }));
  await syncWardrobe(client);
  assert.equal((await store.getRecord('pieces', piece.id)).name, 'New edit during upload');
  assert.equal((await store.readAll('sync')).length, 1);
  await syncWardrobe(client);
  assert.equal(cloudRows.get('pieces:my-piece').data.name, 'New edit during upload');
  assert.deepEqual(await store.readAll('sync'), []);
});
test('remote updates are applied, and deletion tombstones propagate', async () => {
  const row = cloudRows.get('pieces:my-piece');
  cloudRows.set('pieces:my-piece', { ...row, data: { ...row.data, name: 'Edited on my phone' }, version: crypto.randomUUID(), client_updated_at: Date.now() });
  await syncWardrobe(client);
  assert.equal((await store.getRecord('pieces', piece.id)).name, 'Edited on my phone');
  await store.commit({ remove: { pieces: [piece.id] } });
  await syncWardrobe(client);
  assert.equal(cloudRows.get('pieces:my-piece').deleted, true);
  assert.equal(await store.getRecord('pieces', piece.id), undefined);
});
test('device-specific settings never enter the cloud preferences payload', () => {
  assert.deepEqual(portablePreferences({ currency: 'JPY', hideSamples: true, backupHandle: 'private handle', automaticFileBackup: true, lastExportAt: 123, queuePaused: true }), { hideSamples: true, currency: 'JPY' });
});
test('all wardrobe mutation paths queue account changes, excluding processing jobs', async () => {
  await store.commit({ put: { pieces: [piece] } }); await syncWardrobe(client);
  await store.mutatePieces([piece.id], value => ({ ...value, archived: true }));
  await store.logWear([piece.id], '2025-01-01');
  await store.mutatePreferences({ currency: 'JPY' });
  await store.commit({ put: { outfits: [{ id: 'look', itemIds: [piece.id] }], collections: [{ id: 'weekend', itemIds: [piece.id] }], jobs: [{ id: 'job', state: 'queued' }] } });
  assert.deepEqual((await store.readAll('sync')).map(value => value.kind).sort(), ['collections', 'outfits', 'pieces', 'preferences', 'wears']);
  await syncWardrobe(client);
  assert.equal(cloudRows.get('preferences:preferences').data.currency, 'JPY');
});

test('importing the previous browser wardrobe preserves the old database and its photos', async () => {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('my-closet', 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('pieces', { keyPath: 'id' }); request.result.createObjectStore('settings'); };
    request.onerror = () => reject(request.error); request.onsuccess = () => resolve(request.result);
  });
  await new Promise((resolve, reject) => {
    const tx = db.transaction('pieces', 'readwrite');
    tx.objectStore('pieces').put({ id: 'legacy-piece', name: 'Old piece', section: 'tops', photo: { kind: 'file', blob: new Blob(['full original'], { type: 'image/png' }) } });
    tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
  });
  db.close();
  const legacy = await readLegacyWardrobe();
  assert.equal(legacy.pieces.length, 1);
  assert.equal(await legacy.pieces[0].photos[0].blob.text(), 'full original');
  assert.equal((await readLegacyWardrobe()).pieces.length, 1);
  assert.equal((await store.database()).name, 'my-closet-user-test-owner');
});
