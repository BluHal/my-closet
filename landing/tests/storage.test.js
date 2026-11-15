import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
const events = new EventTarget(); globalThis.window = events;
const picture = new Blob(['original photo'], { type: 'image/png' });
const old = { id: 'existing-user-piece', name: 'My existing piece', section: 'tops', color: 'Blue', tags: ['keep-me'], photo: { kind: 'file', blob: picture } };
await new Promise((resolve, reject) => {
  const request = indexedDB.open('my-closet', 1);
  request.onupgradeneeded = () => { request.result.createObjectStore('pieces', { keyPath: 'id' }); request.result.createObjectStore('settings'); };
  request.onsuccess = () => { const db = request.result, tx = db.transaction(['pieces', 'settings'], 'readwrite'); tx.objectStore('pieces').put(old); tx.objectStore('settings').put(true, 'initialized'); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error); };
});
const store = await import('../src/closet/storage.js');
test('upgrading the existing wardrobe preserves user records and photos', async () => {
  const state = await store.loadWardrobe();
  assert.equal(state.pieces.length, 1);
  assert.equal(state.pieces[0].name, old.name);
  assert.equal(state.pieces[0].photos.length, 1);
  assert.equal(await state.pieces[0].photo.blob.text(), 'original photo');
  assert.equal(state.pieces[0].tags[0], 'keep-me');
  assert.deepEqual(state.wears, []);
});
test('concurrent wear logging stays idempotent and survives reloading', async () => {
  const results = await Promise.all([store.logWear([old.id, old.id], '2025-01-01'), store.logWear([old.id], '2025-01-01')]);
  assert.equal(results.flat().length, 1);
  assert.equal((await store.loadWardrobe()).wears.length, 1);
  await assert.rejects(store.logWear([old.id], '2999-01-01'));
});
test('background completion and manual changes do not overwrite each other', async () => {
  await store.mutatePiece(old.id, piece => ({ ...piece, name: 'Chosen by owner', manual: { name: true } }));
  await store.mutatePiece(old.id, piece => ({ ...piece, name: piece.manual.name ? piece.name : 'Suggested by model', photos: piece.photos.map(photo => ({ ...photo, blob: new Blob(['cutout'], { type: 'image/png' }), original: photo.blob, cutout: true })) }), { id: 'job1', state: 'done' });
  await store.mutatePieces([old.id], piece => ({ ...piece, tags: [...piece.tags, 'winter'], archived: true }));
  const state = await store.loadWardrobe();
  assert.equal(state.pieces[0].name, 'Chosen by owner');
  assert.equal(await state.pieces[0].photo.blob.text(), 'cutout');
  assert.equal(await state.pieces[0].photo.original.text(), 'original photo');
  assert.ok(state.pieces[0].archived);
  assert.ok(state.pieces[0].tags.includes('keep-me') && state.pieces[0].tags.includes('winter'));
  assert.equal(state.wears.length, 1);
});
test('preference updates preserve concurrent unrelated settings', async () => {
  await Promise.all([store.mutatePreferences({ currency: 'JPY' }), store.mutatePreferences({ hideSamples: true })]);
  const state = await store.loadWardrobe();
  assert.equal(state.preferences.currency, 'JPY');
  assert.equal(state.preferences.hideSamples, true);
});
test('a synchronous write error rolls back every record in the transaction', async () => {
  await assert.rejects(store.commit({ put: { pieces: [
    { ...old, id: 'must-not-be-partially-saved' },
    { ...old, id: 'cannot-clone', invalid: () => {} },
  ] } }), { name: 'DataCloneError' });
  assert.equal(await store.getRecord('pieces', 'must-not-be-partially-saved'), undefined);
});
