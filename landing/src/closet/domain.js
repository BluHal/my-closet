import { SECTIONS } from './data.js';

export const DEFAULT_PREFERENCES = {
  sections: SECTIONS, sorts: {}, hideSamples: false, queuePaused: false,
  removeBackground: true, autoTag: true, currency: 'EUR', lastExportAt: null,
};
// Photo MIME types are preserved even when decoding depends on the browser.
export const isPhotoType = type => /^image\/[a-z0-9.+-]+$/i.test(type || '') && !/svg/i.test(type);
export const uid = () => crypto.randomUUID();
export const localDay = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
export function validDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d && value <= localDay();
}
export const wearKey = (pieceId, date) => `${pieceId}|${date}`;
export const splitTags = text => [...new Set(text.split(',').map(tag => tag.trim()).filter(Boolean))].slice(0, 30);
export function normalizePiece(item) {
  const fallback = { ...item.photo, id: item.photo?.id || `photo-${item.id}`, label: 'Front' };
  const photos = item.photos?.length ? item.photos : [fallback];
  const coverId = photos.some(photo => photo.id === item.coverId) ? item.coverId : photos[0].id;
  return { ...item, tags: item.tags || [], photos, coverId, photo: photos.find(photo => photo.id === coverId), archived: Boolean(item.archived), draft: Boolean(item.draft), manual: item.manual || {}, createdAt: item.createdAt || 0, updatedAt: item.updatedAt || 0 };
}
export function wearStats(pieceId, wears, period = 'all', now = new Date()) {
  const cutoff = new Date(now); cutoff.setHours(12, 0, 0, 0);
  if (period === 'month') cutoff.setDate(cutoff.getDate() - 29);
  if (period === 'year') cutoff.setFullYear(cutoff.getFullYear() - 1);
  const start = period === 'all' ? '0000-00-00' : localDay(cutoff);
  const dates = [...new Set(wears.filter(wear => wear.pieceId === pieceId && wear.date >= start).map(wear => wear.date))].sort().reverse();
  return { count: dates.length, last: dates[0] || null, dates };
}
export function makeWearEntries(ids, date, existing, outfitId = null) {
  if (!validDay(date)) throw new Error('Choose today or a valid date in the past.');
  const known = new Set(existing.map(wear => wear.id));
  return [...new Set(ids)].filter(id => !known.has(wearKey(id, date))).map(pieceId => ({ id: wearKey(pieceId, date), pieceId, date, outfitId, createdAt: Date.now() }));
}
export function searchPieces(items, query, sections = SECTIONS) {
  const normalize = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  return items.filter(item => {
    const text = normalize([item.name, item.color, sections.find(section => section.id === item.section)?.name, ...(item.tags || []), item.notes].join(' '));
    return words.every(word => text.includes(word));
  });
}
export function sortPieces(items, order = 'type', wears = []) {
  const copy = [...items];
  const last = new Map();
  for (const wear of wears) if (wear.date > (last.get(wear.pieceId) || '')) last.set(wear.pieceId, wear.date);
  const name = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });
  const compare = order === 'color' ? (a, b) => (a.color || '').localeCompare(b.color || '') || name(a, b)
    : order === 'newest' ? (a, b) => b.createdAt - a.createdAt || name(a, b)
    : order === 'last-worn' ? (a, b) => (last.get(b.id) || '').localeCompare(last.get(a.id) || '') || name(a, b)
    : order === 'not-recent' ? (a, b) => (last.get(a.id) || '').localeCompare(last.get(b.id) || '') || name(a, b)
    : name;
  return copy.sort(compare);
}
export const formatDay = date => date ? new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not logged yet';
export function money(amount, currency = 'EUR') {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
}

const neutral = /black|white|ecru|cream|grey|gray|navy|brown|beige|camel|cognac|off-white/i;
export function suggestOutfits(items, wears, { weather = 'mild', occasion = 'casual', anchorId = '', excludedIds = [], seed = 0 } = {}) {
  const candidates = items.filter(item => !item.archived && !item.draft && !item.excludedFromSuggestions && !excludedIds.includes(item.id));
  const anchor = candidates.find(item => item.id === anchorId);
  if (anchorId && !anchor) return [];
  const bySection = id => {
    const all = candidates.filter(item => item.section === id);
    if (all.length <= 24) return all;
    const start = Math.abs(seed) % all.length;
    const picked = Array.from({ length: 24 }, (_, offset) => all[(start + offset) % all.length]);
    if (anchor?.section === id && !picked.some(item => item.id === anchor.id)) picked[0] = anchor;
    return picked;
  };
  const bases = [
    ...bySection('one-pieces').map(item => [item]),
    ...bySection('tops').flatMap(top => bySection('bottoms').map(bottom => [top, bottom])),
  ];
  const shoes = bySection('shoes');
  if (!bases.length || !shoes.length) return [];
  const jackets = bySection('outerwear');
  const bags = bySection('bags');
  const last = new Map();
  wears.forEach(wear => { if (wear.date > (last.get(wear.pieceId) || '')) last.set(wear.pieceId, wear.date); });
  const result = [];
  let position = 0;
  combinations: for (const base of bases) for (const shoe of shoes) {
    const layers = weather === 'cold' ? jackets : [null, ...(weather === 'mild' ? jackets : [])];
    for (const layer of layers) {
      const pieces = [...base, shoe, ...(layer ? [layer] : [])];
      if (anchor?.section === 'bags') pieces.push(anchor);
      else if (anchor?.section === 'accessories') pieces.push(anchor);
      else if (bags.length) pieces.push(bags[(position + seed) % bags.length]);
      if (anchor && !pieces.some(item => item.id === anchor.id)) continue;
      const text = pieces.map(item => [item.name, ...(item.tags || [])].join(' ')).join(' ').toLowerCase();
      let score = pieces.reduce((sum, item) => sum + (neutral.test(item.color) ? 1 : 0) + (!last.has(item.id) ? .4 : 0), 0);
      if (text.includes(occasion)) score += 3;
      if (weather === 'warm' && /wool|winter|thermal/.test(text)) score -= 6;
      if (weather === 'cold' && /linen|shorts|sandal/.test(text)) score -= 5;
      const hue = new Set(pieces.map(item => (item.color || '').toLowerCase()).filter(color => color && !neutral.test(color)));
      score -= Math.max(0, hue.size - 2) * 2;
      const key = pieces.map(item => item.id).sort().join('|');
      const variation = [...key].reduce((n, character) => (n * 31 + character.charCodeAt(0)) >>> 0, seed + 1) % 997 / 997;
      result.push({ id: key, itemIds: pieces.map(item => item.id), score: score + variation, reason: `${weather === 'cold' ? 'An extra layer for cold days.' : weather === 'warm' ? 'A lighter combination for warm days.' : 'A combination for mild days.'} ${text.includes(occasion) ? `Includes pieces tagged for ${occasion}.` : 'Uses pieces from your wardrobe.'}` });
      if (++position > 12000) break combinations;
    }
  }
  return [...new Map(result.sort((a, b) => b.score - a.score).map(result => [result.id, result])).values()].slice(0, 6);
}
