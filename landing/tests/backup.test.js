import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';
import { DEFAULT_PREFERENCES, normalizePiece } from '../src/closet/domain.js';
import { prepareBackup, encodeBackup, decodeBackup, mergeBackup } from '../src/closet/backup-codec.js';
const picture = new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], { type: 'image/png' });
const original = new Blob([new Uint8Array([137, 80, 78, 71, 9, 8, 7])], { type: 'image/png' });
const piece = normalizePiece({ id: 'shirt', name: 'My shirt', section: 'tops', color: 'Blue', tags: ['work'], photos: [{ id: 'front', kind: 'file', label: 'Front', blob: picture, original, cutout: true, trimmed: true, crop: { x: .1, y: .2, width: .6, height: .7 } }], updatedAt: 5 });
const state = { pieces: [piece], wears: [{ id: 'shirt|2025-01-01', pieceId: 'shirt', date: '2025-01-01' }], outfits: [{ id: 'look', name: 'Work', itemIds: ['shirt'], layout: [], archived: true }], collections: [{ id: 'work', name: 'Work', itemIds: ['shirt'] }], jobs: [{ id: 'job', pieceId: 'shirt', photoId: 'front', task: 'tag', state: 'processing' }], preferences: { ...DEFAULT_PREFERENCES, currency: 'USD' } };
test('backup roundtrip preserves original photos, cutouts, references and wear dates', async () => {
  const files = await prepareBackup(state), result = decodeBackup(encodeBackup(files));
  assert.equal(result.pieces[0].name, 'My shirt');
  assert.deepEqual(result.pieces[0].photo.crop, piece.photo.crop);
  assert.equal(result.outfits[0].archived, true);
  assert.deepEqual(new Uint8Array(await result.pieces[0].photo.blob.arrayBuffer()), new Uint8Array(await picture.arrayBuffer()));
  assert.deepEqual(new Uint8Array(await result.pieces[0].photo.original.arrayBuffer()), new Uint8Array(await original.arrayBuffer()));
  assert.equal(result.wears[0].date, '2025-01-01');
  assert.equal(result.outfits[0].itemIds[0], 'shirt');
  assert.equal(result.collections[0].itemIds[0], 'shirt');
  assert.equal(result.jobs[0].state, 'queued');
  assert.equal(result.preferences.currency, 'USD');
  assert.ok(files['items.csv'] && files['wear-history.csv']);
});
test('restoring merges by identity, retains newer local edits and never deletes unrelated pieces', () => {
  const other = normalizePiece({ ...piece, id: 'other', name: 'Keep me' });
  const current = { ...state, pieces: [{ ...piece, name: 'Newer local name', updatedAt: 20 }, other] };
  const merged = mergeBackup(current, state);
  assert.equal(merged.pieces.length, 2);
  assert.equal(merged.pieces.find(piece => piece.id === 'shirt').name, 'Newer local name');
  assert.equal(merged.wears.length, 1);
  assert.equal(merged.outfits.length, 1);
});
test('backup validation rejects missing photos, duplicate IDs and unsupported schemas', async () => {
  const files = await prepareBackup(state), raw = JSON.parse(new TextDecoder().decode(files['wardrobe.json']));
  assert.throws(() => decodeBackup(zipSync({ 'wardrobe.json': strToU8(JSON.stringify({ ...raw, version: 99 })) })), /not supported/);
  assert.throws(() => decodeBackup(zipSync({ 'wardrobe.json': strToU8(JSON.stringify(raw)) })), /photo is missing/);
  const duplicate = { ...raw, pieces: [raw.pieces[0], raw.pieces[0]] };
  assert.throws(() => decodeBackup(encodeBackup({ ...files, 'wardrobe.json': strToU8(JSON.stringify(duplicate)) })), /invalid piece/);
  assert.throws(() => decodeBackup(new Uint8Array([1, 2, 3])));
});
test('backup roundtrip preserves which fields may receive queued recognition suggestions', async () => {
  const draft = normalizePiece({ ...piece, draft: true, manual: { name: true, color: false } });
  const result = decodeBackup(encodeBackup(await prepareBackup({ ...state, pieces: [draft] })));
  assert.deepEqual(result.pieces[0].manual, { name: true, color: false });
});
test('oversized exports are rejected before any photo is materialized', async () => {
  let reads = 0;
  const huge = { size: 513 * 1024 * 1024, type: 'image/png', arrayBuffer() { reads++; throw new Error('Photo should not be read'); } };
  const oversized = normalizePiece({ ...piece, photos: [{ ...piece.photo, blob: huge, original: huge }] });
  await assert.rejects(prepareBackup({ ...state, pieces: [oversized] }), /too large/);
  assert.equal(reads, 0);
});
test('restoring supports browser photo formats accepted during import and rejects active markup', async () => {
  const bmp = new Blob(['bitmap bytes'], { type: 'image/bmp' });
  const bitmapPiece = normalizePiece({ ...piece, photos: [{ ...piece.photo, blob: bmp, original: bmp }] });
  const files = await prepareBackup({ ...state, pieces: [bitmapPiece] });
  const result = decodeBackup(encodeBackup(files));
  assert.equal(result.pieces[0].photo.blob.type, 'image/bmp');
  const raw = JSON.parse(new TextDecoder().decode(files['wardrobe.json']));
  for (const type of ['image/svg+xml', 'text/html']) {
    raw.pieces[0].photos[0].type = type;
    assert.throws(() => decodeBackup(encodeBackup({ ...files, 'wardrobe.json': strToU8(JSON.stringify(raw)) })), /unsupported format/);
  }
});
