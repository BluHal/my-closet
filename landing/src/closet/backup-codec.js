import { strToU8, strFromU8, zipSync, unzipSync } from 'fflate';
import { DEFAULT_PREFERENCES, isPhotoType, normalizePiece, validDay, wearKey } from './domain.js';

const MAX_BYTES = 512 * 1024 * 1024;
const isText = (value, max = 200) => typeof value === 'string' && value.length <= max;
const safeId = value => isText(value, 160) && value.length > 0 && !/[\u0000-\u001f]/.test(value);
function csv(rows) {
  return rows.map(row => row.map(value => {
    let text = String(value ?? '');
    if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n');
}
export async function prepareBackup(snapshot) {
  let photoBytes = 0, photoFiles = 0;
  if (snapshot.pieces.length > 10000) throw new Error('This wardrobe has too many pieces for a single backup (10,000 limit).');
  for (const piece of snapshot.pieces) for (const photo of piece.photos) if (photo.kind === 'file') {
    photoBytes += photo.blob.size;
    photoFiles++;
    if (photo.original && photo.original !== photo.blob) { photoBytes += photo.original.size; photoFiles++; }
  }
  if (photoBytes > MAX_BYTES - 10 * 1024 * 1024) throw new Error('This wardrobe is too large for a single backup on this device (512 MB limit).');
  if (photoFiles > 19997) throw new Error('This wardrobe has too many photo files for a single backup.');
  const files = {};
  const pieces = [];
  for (const piece of snapshot.pieces) {
    const photos = [];
    for (const photo of piece.photos) {
      const record = { id: photo.id, kind: photo.kind, label: photo.label || 'Photo', index: photo.index, cutout: Boolean(photo.cutout), trimmed: Boolean(photo.trimmed), crop: photo.crop || null, updatedAt: photo.updatedAt || 0 };
      if (photo.kind === 'file') {
        const base = `photos/${encodeURIComponent(piece.id)}/${encodeURIComponent(photo.id)}`;
        record.path = `${base}/image`;
        record.type = photo.blob.type;
        files[record.path] = new Uint8Array(await photo.blob.arrayBuffer());
        if (photo.original && photo.original !== photo.blob) {
          record.originalPath = `${base}/original`;
          record.originalType = photo.original.type;
          files[record.originalPath] = new Uint8Array(await photo.original.arrayBuffer());
        }
      }
      photos.push(record);
    }
    const { photo, ...metadata } = piece;
    pieces.push({ ...metadata, photos });
  }
  const { sections, sorts, currency, hideSamples } = snapshot.preferences;
  if (Object.values(files).reduce((sum, file) => sum + file.byteLength, 0) > MAX_BYTES - 10 * 1024 * 1024) throw new Error('This wardrobe is too large for a single backup on this device (512 MB limit).');
  const manifest = { format: 'my-closet', version: 1, exportedAt: new Date().toISOString(), pieces, wears: snapshot.wears, outfits: snapshot.outfits, collections: snapshot.collections, jobs: snapshot.jobs || [], preferences: { sections, sorts, currency, hideSamples } };
  files['wardrobe.json'] = strToU8(JSON.stringify(manifest));
  if (files['wardrobe.json'].byteLength > 8 * 1024 * 1024) throw new Error('This wardrobe has too much metadata for a single backup (8 MB limit).');
  files['items.csv'] = strToU8(csv([['ID', 'Name', 'Section', 'Color', 'Tags', 'Purchase price', 'Currency', 'Archived'], ...pieces.map(piece => [piece.id, piece.name, sections.find(section => section.id === piece.section)?.name || piece.section, piece.color, piece.tags.join(', '), piece.price, currency, piece.archived])]));
  files['wear-history.csv'] = strToU8(csv([['Piece ID', 'Date', 'Outfit ID'], ...snapshot.wears.map(wear => [wear.pieceId, wear.date, wear.outfitId])]));
  return files;
}
export function encodeBackup(files) {
  return zipSync(files, { level: 0 });
}
export function decodeBackup(bytes) {
  if (bytes.byteLength > MAX_BYTES) throw new Error('This backup is too large. Use a backup smaller than 512 MB.');
  let total = 0;
  let count = 0;
  const files = unzipSync(bytes, { filter: entry => {
    if (++count > 20000 || (total += entry.originalSize) > MAX_BYTES || entry.originalSize > MAX_BYTES) throw new Error('This backup is too large to restore safely on this device.');
    if (entry.name.includes('..') || entry.name.startsWith('/') || entry.name.includes('\\')) throw new Error('This backup contains an invalid file path.');
    return entry.name === 'wardrobe.json' || entry.name.startsWith('photos/');
  } });
  if (!files['wardrobe.json'] || files['wardrobe.json'].length > 8 * 1024 * 1024) throw new Error('This is not a My Closet backup.');
  let manifest;
  try { manifest = JSON.parse(strFromU8(files['wardrobe.json'])); } catch { throw new Error('The backup information is damaged.'); }
  if (manifest.format !== 'my-closet' || manifest.version !== 1 || !Array.isArray(manifest.pieces) || manifest.pieces.length > 10000) throw new Error('This backup format is not supported.');
  const getImage = (path, type) => {
    if (!isText(path, 600) || !files[path] || !isPhotoType(type)) throw new Error('A photo is missing or has an unsupported format.');
    return new Blob([files[path]], { type });
  };
  const ids = new Set();
  const pieces = manifest.pieces.map(piece => {
    if (!safeId(piece.id) || ids.has(piece.id) || !isText(piece.name, 80) || !piece.name.trim() || !safeId(piece.section) || !Array.isArray(piece.photos) || !piece.photos.length || piece.photos.length > 50) throw new Error('The backup contains an invalid piece.');
    ids.add(piece.id);
    const photoIds = new Set();
    const photos = piece.photos.map(photo => {
      if (!safeId(photo.id) || photoIds.has(photo.id)) throw new Error('The backup contains an invalid photo.');
      photoIds.add(photo.id);
      if (photo.kind === 'atlas' && Number.isInteger(photo.index) && photo.index >= 0 && photo.index < 16) return { id: photo.id, kind: 'atlas', index: photo.index, label: String(photo.label || 'Front').slice(0, 60) };
      if (photo.kind !== 'file') throw new Error('Unsupported photo in backup.');
      const blob = getImage(photo.path, photo.type);
      const crop = photo.crop && ['x', 'y', 'width', 'height'].every(key => Number.isFinite(photo.crop[key]) && photo.crop[key] >= 0 && photo.crop[key] <= 1) && photo.crop.width > 0 && photo.crop.height > 0 ? photo.crop : null;
      return { id: photo.id, kind: 'file', label: String(photo.label || 'Photo').slice(0, 60), blob, original: photo.originalPath ? getImage(photo.originalPath, photo.originalType) : blob, cutout: Boolean(photo.cutout), trimmed: Boolean(photo.trimmed), crop, updatedAt: photo.updatedAt || 0 };
    });
    return normalizePiece({ id: piece.id, name: piece.name.trim(), section: piece.section, color: String(piece.color || '').slice(0, 40), tags: Array.isArray(piece.tags) ? piece.tags.filter(tag => isText(tag, 80)).slice(0, 30) : [], notes: String(piece.notes || '').slice(0, 2000), price: Number.isFinite(piece.price) && piece.price >= 0 ? piece.price : null, archived: Boolean(piece.archived), draft: Boolean(piece.draft), sample: Boolean(piece.sample), excludedFromSuggestions: Boolean(piece.excludedFromSuggestions), photos, coverId: piece.coverId, manual: Object.fromEntries(['name', 'section', 'tags', 'color'].filter(field => typeof piece.manual?.[field] === 'boolean').map(field => [field, piece.manual[field]])), createdAt: Number(piece.createdAt) || 0, updatedAt: Number(piece.updatedAt) || 0 });
  });
  const wears = (Array.isArray(manifest.wears) ? manifest.wears : []).filter(wear => ids.has(wear.pieceId) && validDay(wear.date)).map(wear => ({ id: wearKey(wear.pieceId, wear.date), pieceId: wear.pieceId, date: wear.date, outfitId: safeId(wear.outfitId) ? wear.outfitId : null, createdAt: Number(wear.createdAt) || 0 }));
  const outfits = (Array.isArray(manifest.outfits) ? manifest.outfits : []).filter(outfit => safeId(outfit.id) && isText(outfit.name, 80) && Array.isArray(outfit.itemIds)).map(outfit => ({ id: outfit.id, name: outfit.name, archived: Boolean(outfit.archived), itemIds: [...new Set(outfit.itemIds.filter(id => ids.has(id)))], layout: Array.isArray(outfit.layout) ? outfit.layout.filter(position => ids.has(position.id)).map(position => ({ id: position.id, x: Math.max(0, Math.min(80, Number(position.x) || 0)), y: Math.max(0, Math.min(80, Number(position.y) || 0)), width: Math.max(15, Math.min(70, Number(position.width) || 38)) })) : [], createdAt: Number(outfit.createdAt) || 0, updatedAt: Number(outfit.updatedAt) || 0 }));
  const collections = (Array.isArray(manifest.collections) ? manifest.collections : []).filter(collection => safeId(collection.id) && isText(collection.name, 60) && Array.isArray(collection.itemIds)).map(collection => ({ id: collection.id, name: collection.name, itemIds: [...new Set(collection.itemIds.filter(id => ids.has(id)))], updatedAt: Number(collection.updatedAt) || 0 }));
  const sections = (manifest.preferences?.sections || []).filter(section => safeId(section.id) && isText(section.name, 40)).map(section => ({ id: section.id, name: section.name, hanging: section.hanging === null ? null : Boolean(section.hanging), updatedAt: Number(section.updatedAt) || 0 }));
  const known = new Set(sections.map(section => section.id));
  for (const section of DEFAULT_PREFERENCES.sections) if (!known.has(section.id)) sections.push(section);
  for (const piece of pieces) if (!sections.some(section => section.id === piece.section)) piece.section = 'uncategorized';
  const currency = /^[A-Z]{3}$/.test(manifest.preferences?.currency || '') ? manifest.preferences.currency : 'EUR';
  const jobs = (Array.isArray(manifest.jobs) ? manifest.jobs : []).filter(job => safeId(job.id) && ids.has(job.pieceId) && ['cutout', 'tag'].includes(job.task) && pieces.find(piece => piece.id === job.pieceId).photos.some(photo => photo.id === job.photoId)).map(job => ({ id: job.id, pieceId: job.pieceId, photoId: job.photoId, task: job.task, state: ['done', 'skipped', 'error'].includes(job.state) ? job.state : 'queued', error: String(job.error || '').slice(0, 1000), createdAt: Number(job.createdAt) || 0 }));
  const sorts = Object.fromEntries(Object.entries(manifest.preferences?.sorts || {}).filter(([key, value]) => sections.some(section => section.id === key) && ['type', 'color', 'newest', 'last-worn', 'not-recent'].includes(value)));
  return { pieces, jobs, wears: [...new Map(wears.map(wear => [wear.id, wear])).values()], outfits, collections, preferences: { sections, currency, sorts, hideSamples: Boolean(manifest.preferences?.hideSamples) }, exportedAt: manifest.exportedAt };
}
export function mergeBackup(current, restored) {
  const merge = (existing, incoming) => {
    const map = new Map(existing.map(record => [record.id, record]));
    for (const record of incoming) if (!map.has(record.id) || (record.updatedAt || record.createdAt || 0) > (map.get(record.id).updatedAt || map.get(record.id).createdAt || 0)) {
      const old = map.get(record.id);
      map.set(record.id, old?.photos ? normalizePiece({ ...record, photos: [...new Map([...old.photos, ...record.photos].map(photo => [photo.id, photo])).values()] }) : record);
    }
    return [...map.values()];
  };
  const sections = merge(current.preferences.sections, restored.preferences.sections);
  return { pieces: merge(current.pieces, restored.pieces), wears: merge(current.wears, restored.wears), outfits: merge(current.outfits, restored.outfits), collections: merge(current.collections, restored.collections), jobs: merge(current.jobs || [], restored.jobs || []), preferences: { ...current.preferences, ...restored.preferences, sorts: { ...current.preferences.sorts, ...restored.preferences.sorts }, sections } };
}
