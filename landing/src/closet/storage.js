import { SAMPLE_ITEMS } from './data.js';
import { DEFAULT_PREFERENCES, normalizePiece, makeWearEntries } from './domain.js';

let connection;
let userScope = null;
export const CLOUD_STORES = ['pieces', 'wears', 'outfits', 'collections'];
export function configureStorage(userId) {
  if (connection) throw new Error('Open a fresh page before switching accounts.');
  userScope = userId || null;
}
export const storageUser = () => userScope;
const trackedStores = stores => userScope ? [...new Set([...stores, 'sync'])] : stores;
function track(tx, kind, recordId, deleted = false) {
  if (!userScope || (!CLOUD_STORES.includes(kind) && kind !== 'preferences')) return;
  tx.objectStore('sync').put({ id: `${kind}:${recordId}`, kind, recordId, deleted, changedAt: Date.now(), token: crypto.randomUUID() });
}
const STORES = ['pieces', 'wears', 'outfits', 'collections', 'jobs', 'settings'];
export function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open(userScope ? `my-closet-user-${userScope}` : 'my-closet', userScope ? 1 : 2);
    request.onupgradeneeded = () => {
      for (const store of (userScope ? [...STORES, 'sync', 'cloud'] : STORES)) if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store, ['settings', 'cloud'].includes(store) ? undefined : { keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = null; };
      resolve(db);
    };
    request.onerror = () => { connection = null; reject(request.error); };
    request.onblocked = () => { connection = null; reject(new Error('Close other wardrobe tabs and try again.')); };
  });
  return connection;
}
export async function commit({ put = {}, remove = {}, preferences } = {}) {
  const db = await database();
  const stores = [...new Set([...Object.keys(put), ...Object.keys(remove), ...(preferences ? ['settings'] : [])])];
  if (!stores.length) return;
  await new Promise((resolve, reject) => {
    const tx = db.transaction(trackedStores(stores), 'readwrite');
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('Your changes could not be saved.'));
    tx.onabort = () => reject(tx.error || new Error('Saving was interrupted.'));
    try {
      for (const [store, records] of Object.entries(put)) for (const record of records) { tx.objectStore(store).put(record); track(tx, store, record.id); }
      for (const [store, ids] of Object.entries(remove)) for (const id of ids) { tx.objectStore(store).delete(id); track(tx, store, id, true); }
      if (preferences) { tx.objectStore('settings').put(preferences, 'preferences'); track(tx, 'preferences', 'preferences'); }
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
  window.dispatchEvent(new Event('closet-data-changed'));
}
export async function readAll(store) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function getRecord(store, id) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function loadWardrobe() {
  const db = await database();
  const initialized = await getRecord('settings', 'initialized');
  if (!initialized) await new Promise((resolve, reject) => {
    const tx = db.transaction(['pieces', 'settings'], 'readwrite');
    (userScope ? [] : SAMPLE_ITEMS).map(normalizePiece).forEach(item => tx.objectStore('pieces').put(item));
    tx.objectStore('settings').put(true, 'initialized');
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  const [pieces, wears, outfits, collections, jobs, saved] = await Promise.all([readAll('pieces'), readAll('wears'), readAll('outfits'), readAll('collections'), readAll('jobs'), getRecord('settings', 'preferences')]);
  return { pieces: pieces.map(normalizePiece), wears, outfits, collections, jobs, preferences: { ...DEFAULT_PREFERENCES, ...(userScope ? { hideSamples: true } : {}), ...saved, sections: saved?.sections?.length ? saved.sections : DEFAULT_PREFERENCES.sections } };
}
export async function logWear(ids, date, outfitId = null) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(trackedStores(['wears']), 'readwrite');
    const store = tx.objectStore('wears');
    const request = store.getAll();
    let added = [];
    request.onsuccess = () => {
      try { added = makeWearEntries(ids, date, request.result, outfitId); added.forEach(entry => { store.put(entry); track(tx, 'wears', entry.id); }); }
      catch (error) { reject(error); tx.abort(); }
    };
    tx.oncomplete = () => { window.dispatchEvent(new Event('closet-data-changed')); resolve(added); };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Choose a valid date.'));
  });
}

export async function mutatePiece(id, transform, finishedJob) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(trackedStores(finishedJob ? ['pieces', 'jobs'] : ['pieces']), 'readwrite');
    let updated = null;
    const request = tx.objectStore('pieces').get(id);
    request.onsuccess = () => {
      try {
        if (request.result) {
          updated = normalizePiece(transform(normalizePiece(request.result)));
          tx.objectStore('pieces').put(updated); track(tx, 'pieces', id);
        }
        if (finishedJob) tx.objectStore('jobs').put(finishedJob);
      } catch (error) { reject(error); tx.abort(); }
    };
    tx.oncomplete = () => { window.dispatchEvent(new Event('closet-data-changed')); resolve(updated); };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Your change could not be saved.'));
  });
}

export async function mutatePreferences(change) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(trackedStores(['settings']), 'readwrite');
    let next;
    const request = tx.objectStore('settings').get('preferences');
    request.onsuccess = () => {
      try { const current = { ...DEFAULT_PREFERENCES, ...(userScope ? { hideSamples: true } : {}), ...request.result }; next = { ...current, ...(typeof change === 'function' ? change(current) : change) }; tx.objectStore('settings').put(next, 'preferences'); track(tx, 'preferences', 'preferences'); }
      catch (error) { reject(error); tx.abort(); }
    };
    tx.oncomplete = () => { window.dispatchEvent(new Event('closet-data-changed')); resolve(next); };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('The preference could not be saved.'));
  });
}

export async function mutatePieces(ids, change) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(trackedStores(['pieces']), 'readwrite'), updated = [];
    for (const id of new Set(ids)) {
      const request = tx.objectStore('pieces').get(id);
      request.onsuccess = () => {
        try { if (request.result) { const next = normalizePiece(change(normalizePiece(request.result))); updated.push(next); tx.objectStore('pieces').put(next); track(tx, 'pieces', id); } }
        catch (error) { reject(error); tx.abort(); }
      };
    }
    tx.oncomplete = () => { window.dispatchEvent(new Event('closet-data-changed')); resolve(updated); };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('The selected pieces could not be saved.'));
  });
}
