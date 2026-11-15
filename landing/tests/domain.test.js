import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_ITEMS } from '../src/closet/data.js';
import { localDay, validDay, makeWearEntries, normalizePiece, wearStats, sortPieces, searchPieces, suggestOutfits } from '../src/closet/domain.js';

test('wear logging counts local calendar days and rejects impossible/future dates', () => {
  const now = new Date(2025, 0, 2, 0, 5);
  assert.equal(localDay(now), '2025-01-02');
  assert.equal(validDay('2025-02-30'), false);
  assert.equal(validDay('2999-01-01'), false);
  assert.equal(validDay('2024-02-29'), true);
  const first = makeWearEntries(['shirt', 'shirt', 'shoes'], '2025-01-02', []);
  assert.equal(first.length, 2);
  assert.deepEqual(makeWearEntries(['shirt', 'shoes'], '2025-01-02', first), []);
  assert.throws(() => makeWearEntries(['shirt'], '2025-02-30', []));
});
test('wear statistics respect a 30-day period without treating absent logs as history', () => {
  const wears = ['2025-01-31', '2025-01-02', '2025-01-01'].map(date => ({ pieceId: 'shirt', date }));
  assert.equal(wearStats('shirt', wears, 'month', new Date(2025, 0, 31, 12)).count, 2);
  assert.equal(wearStats('shirt', wears).count, 3);
  assert.equal(wearStats('unknown', wears).last, null);
});
test('search combines tags, name and custom section names; sorting handles missing wear history', () => {
  const items = SAMPLE_ITEMS.map(normalizePiece);
  assert.equal(searchPieces(items, 'olive pockets')[0].id, 'sample-4');
  assert.equal(searchPieces(items, 'LÖNG sleeves').length, 2);
  assert.equal(searchPieces(items, 'office', [{ id: 'tops', name: 'Office' }]).length, 4);
  const sorted = sortPieces(items, 'last-worn', [{ pieceId: 'sample-3', date: '2025-01-01' }]);
  assert.equal(sorted[0].id, 'sample-3');
  assert.equal(normalizePiece(SAMPLE_ITEMS[0]).photos.length, 1);
});
test('outfit matching honors anchors, exclusions, archives and cold-day layers', () => {
  const items = SAMPLE_ITEMS.map(normalizePiece);
  const ideas = suggestOutfits(items, [], { weather: 'cold', anchorId: 'sample-0', excludedIds: ['sample-5'] });
  assert.ok(ideas.length > 0);
  for (const idea of ideas) {
    assert.ok(idea.itemIds.includes('sample-0'));
    assert.ok(!idea.itemIds.includes('sample-5'));
    assert.ok(idea.itemIds.some(id => items.find(item => item.id === id).section === 'outerwear'));
  }
  assert.deepEqual(suggestOutfits(items.map(item => ({ ...item, archived: item.id === 'sample-0' })), [], { anchorId: 'sample-0' }), []);
  assert.deepEqual(suggestOutfits(items.filter(item => item.section !== 'outerwear'), [], { weather: 'cold' }), []);
});
test('outfit matching is bounded for a wardrobe of hundreds of pieces', () => {
  const items = Array.from({ length: 600 }, (_, index) => normalizePiece({ ...SAMPLE_ITEMS[index % 16], id: `piece-${index}` }));
  const results = suggestOutfits(items, [], { seed: 999, anchorId: 'piece-4' });
  assert.ok(results.length > 0 && results.length <= 6);
  assert.ok(results.every(result => result.itemIds.includes('piece-4')));
});
