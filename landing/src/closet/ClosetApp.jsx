import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Camera, Check, ChevronDown, ChevronRight, ImagePlus, MoreHorizontal, Plus, Search, UserRound, X } from 'lucide-react';
import { commit, getRecord, loadWardrobe, logWear, mutatePiece, mutatePieces, mutatePreferences } from './storage.js';
import { formatDay, isPhotoType, localDay, normalizePiece, searchPieces, sortPieces, splitTags, uid, validDay, wearKey } from './domain.js';
import { Compartment } from './components/Wardrobe.jsx';
import Sheet from './components/Sheet.jsx';
import { Empty, ErrorMessage, PieceList, useAction } from './components/Common.jsx';
import ItemSheet from './views/ItemSheet.jsx';
import OutfitEditor from './views/OutfitEditor.jsx';
import useProcessing, { recoverQueue } from './processing/useProcessing.js';
import { cancelProcessing } from './processing/engine.js';
import './closet.css';
import './features.css';

const TodayView = lazy(() => import('./views/TodayView.jsx'));
const OutfitsView = lazy(() => import('./views/OutfitsView.jsx'));
const IdeasView = lazy(() => import('./views/IdeasView.jsx'));
const ImportsView = lazy(() => import('./views/ImportsView.jsx'));
const CollectionsView = lazy(() => import('./views/CollectionsView.jsx'));
const SettingsView = lazy(() => import('./views/SettingsView.jsx'));
const CameraSheet = lazy(() => import('./views/CameraSheet.jsx'));
const readHash = () => location.hash.slice(1) || 'overview';
const getRoute = hash => {
  const [path, query = ''] = hash.split('?'), params = new URLSearchParams(query);
  const base = ['overview', 'search', 'today', 'outfits', 'collections', 'ideas', 'imports', 'settings', 'archive'].includes(path) || /^(section|collection)\/[\w-]+$/.test(path) ? path : 'overview';
  return { base, params, query: params.get('q') || '', panel: params.get('panel'), piece: params.get('piece'), anchor: params.get('anchor') || '' };
};
function SimpleNameSheet({ title, initial = '', onClose, onSave, children }) {
  const [name, setName] = useState(initial), { run, error, busy } = useAction();
  return <Sheet title={title} onClose={onClose}><form className="ca-edit-form" onSubmit={event => { event.preventDefault(); run(async () => { if (!name.trim()) throw new Error('Give it a name.'); await onSave(name.trim()); }); }}><label>Name<input autoFocus value={name} maxLength={60} required onChange={event => setName(event.target.value)}/></label>{children}<ErrorMessage>{error}</ErrorMessage><button className="ca-primary-button" disabled={busy} type="submit">Save<Check size={18}/></button></form></Sheet>;
}
function BulkSheet({ ids, data, onClose, onSave }) {
  const [section, setSection] = useState(''), [tags, setTags] = useState('');
  const { run, error, busy } = useAction();
  return <Sheet title={`Edit ${ids.length} pieces`} onClose={onClose}><form className="ca-edit-form" onSubmit={event => { event.preventDefault(); run(async () => { if (!section && !splitTags(tags).length) throw new Error('Choose a section or add a tag.'); await onSave(section, splitTags(tags)); }); }}><p className="ca-muted">Existing tags are kept. Only the fields you choose will change.</p><label>Move to section<select value={section} onChange={event => setSection(event.target.value)}><option value="">Keep current sections</option>{data.preferences.sections.map(section => <option key={section.id} value={section.id}>{section.name}</option>)}</select></label><label>Add tags<input value={tags} maxLength={600} placeholder="Separate with commas" onChange={event => setTags(event.target.value)}/></label><ErrorMessage>{error}</ErrorMessage><button className="ca-primary-button" disabled={busy} type="submit">Apply to {ids.length} pieces<Check size={18}/></button></form></Sheet>;
}
export default function ClosetApp({ account = null, onOpenAccount }) {
  const [data, setData] = useState(null), [loadError, setLoadError] = useState(''), [hash, setHash] = useState(readHash), [toast, setToast] = useState(null);
  const [selection, setSelection] = useState(null), [selected, setSelected] = useState(new Set()), [editingOutfit, setEditingOutfit] = useState(null), [editingCollection, setEditingCollection] = useState(null);
  const [busy, setBusy] = useState(false);
  const dataRef = useRef(null), route = getRoute(hash), routeRef = useRef(route), positions = useRef({ overview: 0 }), rackPositions = useRef(new Map()), focusReturn = useRef(null), fileInput = useRef(null), photoTarget = useRef(null), generation = useRef(0), toastTimer = useRef(null), mounted = useRef(true), reloadTimer = useRef(null);
  dataRef.current = data; routeRef.current = route;
  const reload = useCallback(async () => {
    const request = ++generation.current;
    const next = await loadWardrobe();
    if (mounted.current && request === generation.current) {
      const previous = new Map((dataRef.current?.pieces || []).map(piece => [piece.id, piece]));
      next.pieces = next.pieces.map(piece => {
        const old = previous.get(piece.id);
        if (!old) return piece;
        const photos = piece.photos.map(photo => {
          const before = old.photos.find(entry => entry.id === photo.id);
          return before && before.updatedAt === photo.updatedAt && before.blob?.size === photo.blob?.size && before.cutout === photo.cutout && before.label === photo.label ? before : photo;
        });
        return normalizePiece({ ...piece, photos });
      });
      setData(next);
    }
    return next;
  }, []);
  useEffect(() => {
    mounted.current = true;
    (async () => { try { await recoverQueue(); await reload(); } catch (error) { setLoadError(error.message || 'Device storage is unavailable.'); } })();
    document.title = 'Your wardrobe — My Closet';
    const restoration = history.scrollRestoration; history.scrollRestoration = 'manual';
    if (!location.hash) history.replaceState({ closetDepth: 0 }, '', '#overview');
    const routeChanged = () => { positions.current[routeRef.current.base] = scrollY; setHash(readHash()); };
    const dataChanged = () => { clearTimeout(reloadTimer.current); reloadTimer.current = setTimeout(() => reload().catch(error => setLoadError(error.message)), 30); };
    const visibility = () => { if (document.visibilityState === 'visible') reload().catch(() => {}); };
    addEventListener('popstate', routeChanged); addEventListener('hashchange', routeChanged); addEventListener('closet-data-changed', dataChanged); addEventListener('closet-cloud-applied', dataChanged); addEventListener('online', dataChanged); document.addEventListener('visibilitychange', visibility);
    return () => { mounted.current = false; history.scrollRestoration = restoration; removeEventListener('popstate', routeChanged); removeEventListener('hashchange', routeChanged); removeEventListener('closet-data-changed', dataChanged); removeEventListener('closet-cloud-applied', dataChanged); removeEventListener('online', dataChanged); document.removeEventListener('visibilitychange', visibility); clearTimeout(reloadTimer.current); clearTimeout(toastTimer.current); };
  }, [reload]);
  const hasData = Boolean(data);
  const progress = useProcessing(data, reload, route.panel === 'camera');
  const notify = useCallback((text, undo) => { setToast({ text, undo }); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(null), undo ? 10000 : 6000); }, []);
  const act = async action => { try { return await action(); } catch (error) { notify(error.message || 'That could not be saved. Try again.'); } };
  const navigate = useCallback((next, replace = false, modal = false) => {
    positions.current[routeRef.current.base] = scrollY;
    const depth = history.state?.closetDepth || 0;
    history[replace ? 'replaceState' : 'pushState']({ closetDepth: replace ? depth : depth + 1, closetModal: modal }, '', `#${next}`); setHash(next);
  }, []);
  useLayoutEffect(() => {
    if (!hasData) return;
    window.scrollTo({ top: positions.current[route.base] || 0, behavior: 'instant' });
  }, [route.base, hasData]);
  useEffect(() => {
    if (!route.piece && !route.panel && focusReturn.current) {
      const element = focusReturn.current; focusReturn.current = null;
      requestAnimationFrame(() => { if (element.isConnected) element.focus({ preventScroll: true }); });
    }
  }, [route.piece, route.panel]);
  const openModal = (key, value, replace = false) => {
    if (!route.piece && !route.panel) focusReturn.current = document.activeElement;
    const params = new URLSearchParams(route.params); params.delete('piece'); params.delete('panel'); params.set(key, value);
    navigate(`${route.base}?${params}`, replace, true);
  };
  const closeModal = () => {
    if (history.state?.closetModal && (history.state?.closetDepth || 0) > 0) history.back();
    else { const params = new URLSearchParams(route.params); params.delete('piece'); params.delete('panel'); navigate(route.base + (params.size ? `?${params}` : ''), true); }
  };
  const goBack = () => { if ((history.state?.closetDepth || 0) > 0) history.back(); else navigate('overview', true); };
  const savePreferences = async changes => { await mutatePreferences(changes); await reload(); };
  const saveSection = async section => { await mutatePreferences(current => ({ sections: current.sections.some(existing => existing.id === section.id) ? current.sections.map(existing => existing.id === section.id ? { ...section, updatedAt: Date.now() } : existing) : [...current.sections, { ...section, updatedAt: Date.now() }] })); await reload(); };
  const saveItem = async patch => {
    let removed = null;
    const updated = await mutatePiece(patch.id, fresh => {
      const { photoUpdate, removePhotoId, appendPhotos, ...changes } = patch;
      const manual = { ...fresh.manual, ...changes.manual };
      for (const field of ['name', 'color', 'tags', 'section']) if (Object.hasOwn(changes, field)) manual[field] = true;
      let photos = fresh.photos;
      if (photoUpdate) photos = photos.map(photo => photo.id === photoUpdate.id ? { ...photo, ...photoUpdate, updatedAt: Date.now() } : photo);
      if (removePhotoId) { if (photos.length < 2) throw new Error('Keep at least one photo for this piece.'); removed = photos.find(photo => photo.id === removePhotoId); photos = photos.filter(photo => photo.id !== removePhotoId); }
      if (appendPhotos) photos = [...photos, ...appendPhotos.filter(photo => !photos.some(existing => existing.id === photo.id))].slice(0, 50);
      return { ...fresh, ...changes, photos, manual, updatedAt: Date.now() };
    });
    if (!updated) throw new Error('That piece could not be found.');
    await reload();
    if (removed) notify('Photo removed.', () => saveItem({ id: patch.id, appendPhotos: [removed] }));
    else if (Object.hasOwn(patch, 'archived')) notify(patch.archived ? 'Piece put in archive. Its history is kept.' : 'Piece returned to wardrobe.', () => saveItem({ id: patch.id, archived: !patch.archived }));
    return updated;
  };
  const log = async (ids, date, outfitId = null) => {
    const known = new Set(dataRef.current.pieces.map(item => item.id));
    const added = await logWear(ids.filter(id => known.has(id)), date, outfitId);
    await reload();
    notify(added.length ? `Logged ${added.length} ${added.length === 1 ? 'piece' : 'pieces'} for ${date === localDay() ? 'today' : formatDay(date)}.` : 'Already logged on this date.', added.length ? async () => { await commit({ remove: { wears: added.map(wear => wear.id) } }); await reload(); notify('Wear log undone.'); } : null);
    return added;
  };
  const removeWears = async entries => { await commit({ remove: { wears: entries.map(wear => wear.id) } }); await reload(); notify('Wear log removed.', async () => { await commit({ put: { wears: entries } }); await reload(); notify('Wear log restored.'); }); };
  const changeWearDate = async (entry, date) => {
    if (!validDay(date)) throw new Error('Choose today or a valid date in the past.');
    if (date === entry.date) return;
    const duplicate = await getRecord('wears', wearKey(entry.pieceId, date));
    const replacement = duplicate || { ...entry, id: wearKey(entry.pieceId, date), date };
    await commit({ remove: { wears: [entry.id] }, put: { wears: duplicate ? [] : [replacement] } }); await reload();
    notify('Wear date changed.', async () => { await commit({ remove: { wears: duplicate ? [] : [replacement.id] }, put: { wears: [entry] } }); await reload(); notify('Date change undone.'); });
  };
  const startSelection = (type, ids = [], options = {}) => {
    setSelected(new Set(ids)); setSelection({ type, date: options.date || localDay(), returnTo: options.returnTo || (route.base.startsWith('section/') ? route.base : 'overview') });
    setEditingOutfit(options.outfit || null); setEditingCollection(options.collection || null);
    navigate('overview', Boolean(route.panel || route.piece));
  };
  const cancelSelection = () => { const destination = selection?.returnTo || 'overview'; setSelected(new Set()); setSelection(null); setEditingOutfit(null); setEditingCollection(null); navigate(destination, true); };
  const togglePiece = id => { if (!selection) return openModal('piece', id); setSelected(previous => { const next = new Set(previous); next.has(id) ? next.delete(id) : next.add(id); return next; }); };
  const saveOutfit = async outfit => { await commit({ put: { outfits: [outfit] } }); await reload(); setSelection(null); setSelected(new Set()); setEditingOutfit(null); notify('Outfit saved.'); navigate('outfits', true); };
  const completeSelection = () => act(async () => {
    if (!selected.size) return;
    if (selection.type === 'wear') { await log([...selected], selection.date); const destination = selection.returnTo; setSelection(null); setSelected(new Set()); navigate(destination, true); }
    if (selection.type === 'bulk') openModal('panel', 'bulk');
    if (selection.type === 'outfit') { if (selected.size > 12) throw new Error('Choose up to 12 pieces for one outfit.'); openModal('panel', 'save-outfit'); }
    if (selection.type === 'collection') openModal('panel', 'save-collection');
  });
  const bulkSave = async (section, tags) => {
    await mutatePieces([...selected], item => ({ ...item, ...(section ? { section, needsReview: false } : {}), tags: [...new Set([...item.tags, ...tags])].slice(0, 30), manual: { ...item.manual, tags: true, ...(section ? { section: true } : {}) }, updatedAt: Date.now() }));
    await reload(); notify(`${selected.size} pieces updated.`); setSelection(null); setSelected(new Set()); navigate('overview', true);
  };
  const saveCollection = async name => {
    await commit({ put: { collections: [{ id: editingCollection?.id || uid(), name, itemIds: [...selected], updatedAt: Date.now() }] } });
    await reload(); setSelection(null); setSelected(new Set()); setEditingCollection(null); navigate('collections', true); notify('Collection saved.');
  };
  const jobsFor = (piece, photo, tag = true) => [
    ...(dataRef.current.preferences.removeBackground ? ['cutout'] : []),
    ...(tag && dataRef.current.preferences.autoTag ? ['tag'] : []),
  ].map(task => ({ id: uid(), pieceId: piece.id, photoId: photo.id, task, state: 'queued', createdAt: Date.now() }));
  const importPhotos = async (files, targetId = null, stay = false) => {
    const accepted = Array.from(files || []);
    if (!accepted.length) return;
    if (accepted.some(file => !isPhotoType(file.type))) throw new Error('Choose photo files such as JPEG, PNG, WebP, or HEIC.');
    if (accepted.some(file => file.size > 50 * 1024 * 1024)) throw new Error('Choose photos smaller than 50 MB each.');
    const records = [], jobs = [];
    if (targetId) {
      const target = normalizePiece(await getRecord('pieces', targetId));
      if (target.photos.length + accepted.length > 50) throw new Error('A piece can have up to 50 photo views.');
      const photos = accepted.map((file, index) => ({ id: uid(), kind: 'file', blob: file, original: file, label: `View ${target.photos.length + index + 1}` }));
      await saveItem({ id: targetId, appendPhotos: photos });
      photos.forEach(photo => jobs.push(...jobsFor(target, photo, false)));
    } else {
      for (const file of accepted) {
        const photo = { id: uid(), kind: 'file', blob: file, original: file, label: 'Front' };
        const item = normalizePiece({ id: uid(), name: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80) || 'New piece', section: 'uncategorized', color: '', tags: [], photos: [photo], draft: true, sample: false, createdAt: Date.now(), updatedAt: Date.now(), manual: {} });
        records.push(item); jobs.push(...jobsFor(item, photo));
      }
      await commit({ put: { pieces: records, jobs } });
    }
    if (targetId && jobs.length) await commit({ put: { jobs } });
    await reload();
    if (!stay) { if (targetId) notify(`${accepted.length} ${accepted.length === 1 ? 'photo' : 'photos'} added.`); else navigate('imports', Boolean(route.piece || route.panel)); }
  };
  const chooseFiles = targetId => { photoTarget.current = targetId || null; fileInput.current?.click(); };
  const queuePhoto = async (pieceId, photoId, task) => {
    if (dataRef.current.jobs.some(job => job.pieceId === pieceId && job.photoId === photoId && job.task === task && ['queued', 'processing'].includes(job.state))) return notify('This photo is already queued.');
    await commit({ put: { jobs: [{ id: uid(), pieceId, photoId, task, state: 'queued', createdAt: Date.now() }] } }); await reload(); notify('Photo queued for on-device processing.');
  };
  const retry = async job => { await commit({ put: { jobs: [{ ...job, state: 'queued', error: '' }] } }); await reload(); };
  const skip = async job => { await commit({ put: { jobs: [{ ...job, state: 'skipped', error: '' }] } }); await reload(); };
  const finishImports = async ids => { await mutatePieces(ids, item => ({ ...item, draft: false, updatedAt: Date.now() })); await reload(); notify(`${ids.length} ${ids.length === 1 ? 'piece' : 'pieces'} kept in your wardrobe.`); if (!dataRef.current.pieces.some(item => item.draft && !ids.includes(item.id))) navigate('overview'); };
  const groupPhotos = async ids => {
    if (progress) throw new Error('Pause processing before grouping photos.');
    const pieces = ids.map(id => dataRef.current.pieces.find(piece => piece.id === id)).filter(piece => piece?.draft);
    if (pieces.length < 2) throw new Error('Choose at least two new pieces to group.');
    const [first, ...others] = pieces, photos = pieces.flatMap(piece => piece.photos);
    if (photos.length > 50) throw new Error('Choose up to 50 photo views for one piece.');
    const oldIds = new Set(others.map(piece => piece.id));
    const jobs = dataRef.current.jobs.filter(job => oldIds.has(job.pieceId)).map(job => ({ ...job, pieceId: first.id, ...(job.task === 'tag' ? { state: 'skipped' } : job.state === 'processing' ? { state: 'queued' } : {}) }));
    await commit({ put: { pieces: [normalizePiece({ ...first, photos, updatedAt: Date.now() })], jobs }, remove: { pieces: [...oldIds] } }); await reload(); notify('Photos grouped as one piece.');
  };
  const restore = async restored => {
    cancelProcessing();
    await mutatePreferences({ queuePaused: true });
    const { mergeBackup } = await import('./backup.js');
    const current = await loadWardrobe(), merged = mergeBackup(current, restored);
    await commit({ put: { pieces: merged.pieces, wears: merged.wears, outfits: merged.outfits, collections: merged.collections, jobs: merged.jobs }, preferences: merged.preferences }); await reload(); notify('Backup merged. Existing pieces were kept.');
  };
  const automaticFileBackup = Boolean(data?.preferences.automaticFileBackup);
  const backupSignature = data ? JSON.stringify([automaticFileBackup, data.preferences.fileBackupNeedsPermission, data.pieces.map(item => [item.id, item.updatedAt]), data.wears.map(wear => wear.id), data.outfits.map(outfit => [outfit.id, outfit.updatedAt]), data.collections.map(collection => [collection.id, collection.updatedAt]), data.preferences.sections, data.preferences.sorts, data.preferences.currency, data.preferences.hideSamples]) : '';
  useEffect(() => {
    if (!automaticFileBackup) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const handle = await getRecord('settings', 'backupHandle');
        if (!handle || await handle.queryPermission({ mode: 'readwrite' }) !== 'granted') { await mutatePreferences({ fileBackupNeedsPermission: true }); return; }
        const { createBackupBlob } = await import('./backup.js');
        const blob = await createBackupBlob(dataRef.current);
        if (cancelled) return;
        const writer = await handle.createWritable(); await writer.write(blob); await writer.close();
        await mutatePreferences({ lastFileBackupAt: Date.now(), fileBackupNeedsPermission: false });
      } catch { if (!cancelled) await mutatePreferences({ fileBackupNeedsPermission: true }).catch(() => {}); }
    }, 2000);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [backupSignature, automaticFileBackup]);

  if (!data) return <div className="closet-app ca-loading">{loadError ? <div className="ca-empty"><h1>Your wardrobe couldn’t open.</h1><p>{loadError}</p><button className="ca-primary-button" onClick={() => location.reload()}>Try again</button></div> : <span role="status">Opening your wardrobe…</span>}</div>;
  const preferences = data.preferences, sections = preferences.sections;
  const section = route.base.startsWith('section/') ? sections.find(section => section.id === route.base.slice(8)) : null;
  const collection = route.base.startsWith('collection/') ? data.collections.find(collection => collection.id === route.base.slice(11)) : null;
  const available = data.pieces.filter(item => !item.archived && !item.draft && (!preferences.hideSamples || !item.sample));
  const baseItems = collection ? available.filter(item => collection.itemIds.includes(item.id)) : available;
  const visible = route.base === 'search' ? searchPieces(baseItems, route.query, sections) : baseItems;
  const activeItem = data.pieces.find(item => item.id === route.piece);
  const count = section ? available.filter(item => item.section === section.id).length : collection ? baseItems.length : available.length;
  const heading = section?.name || collection?.name || ({ overview: 'Your wardrobe.', search: 'Find a piece.', today: 'Today.', outfits: 'Your outfits.', collections: 'Your collections.', ideas: 'A few ideas.', imports: 'New pieces.', settings: 'Make yourself at home.', archive: 'Your archive.' })[route.base] || 'Your wardrobe.';
  const pending = data.jobs.filter(job => ['queued', 'processing', 'error'].includes(job.state)).length;
  const isRackView = Boolean(section || collection || ['overview', 'search'].includes(route.base));
  const sorted = (items, id) => sortPieces(items, preferences.sorts[id] || 'type', data.wears);
  const menuNavigate = destination => { setSelection(null); setSelected(new Set()); navigate(destination, true); };
  const selectOptions = [{ type: 'wear', name: 'Log what you wore' }, { type: 'bulk', name: 'Edit several pieces' }, { type: 'outfit', name: 'Save an outfit' }, { type: 'collection', name: 'Make a collection' }];
  const saveSuggestion = ids => { setSelected(new Set(ids)); setEditingOutfit(null); setSelection({ type: 'outfit', returnTo: 'ideas', date: localDay() }); openModal('panel', 'save-outfit'); };
  const editOutfit = outfit => { setSelected(new Set(outfit.itemIds)); setEditingOutfit(outfit); openModal('panel', 'save-outfit'); };
  const editCollection = collection => startSelection('collection', collection.itemIds, { collection, returnTo: `collection/${collection.id}` });
  return <div className="closet-app">
    <header className="ca-header"><div className="ca-header-inner"><a className="ca-wordmark" href="#overview" onClick={event => { event.preventDefault(); navigate('overview'); }}>My closet<span>.</span></a><div className="ca-header-actions">{!account && onOpenAccount && <button className="ca-account-entry ca-secondary-button" onClick={onOpenAccount} aria-label="Create account"><UserRound size={18}/><span>Create account</span></button>}{account && <button className="ca-icon-button ca-account-button" aria-label="Your account" title={account.user.email} onClick={() => navigate('settings')}><span aria-hidden="true">{(account.user.user_metadata?.name || account.user.email || '?').slice(0, 1).toUpperCase()}</span></button>}<button className="ca-sections-button" aria-haspopup="dialog" onClick={() => openModal('panel', 'browse')}>Browse<ChevronDown size={18}/></button><button className="ca-desktop-action ca-header-search" onClick={() => navigate('search')}><Search size={19}/>Search</button><button className="ca-primary-button ca-desktop-action" onClick={() => openModal('panel', 'add')}><Plus size={19}/>Add pieces</button></div></div></header>
    <main className={`ca-main ${section ? 'ca-section-main' : ''} ${!isRackView && !selection ? 'ca-task-main' : ''}`} id="closet-main"><div className="ca-page-heading">{route.base !== 'overview' && <button className="ca-back ca-icon-button" aria-label="Back" onClick={goBack}><ArrowLeft size={20}/></button>}<div><h1>{heading}</h1><p>{selection ? `${selected.size} selected · ${selection.type === 'wear' ? `for ${formatDay(selection.date)}` : 'choose pieces below'}` : isRackView ? route.base === 'search' ? route.query.trim() ? `${visible.length} matches across your wardrobe` : 'Search by name, color, or tag.' : `${count} ${count === 1 ? 'piece' : 'pieces'}` : ({ today: 'A little record of what you reach for.', outfits: 'Good combinations, ready to wear again.', collections: 'The same pieces, gathered your way.', ideas: 'A starting point from what you own.', imports: 'Saved originals. A little order, when you’re ready.', settings: 'Your wardrobe, your preferences.', archive: 'Kept safely, with their history.' })[route.base]}</p></div>{route.base === 'overview' && !selection && <button className="ca-today-link" onClick={() => navigate('today')}>Today<ArrowUpRight size={16}/></button>}{isRackView && route.base !== 'overview' && <button className="ca-icon-button ca-heading-more" aria-label="Wardrobe options" onClick={() => openModal('panel', 'options')}><MoreHorizontal size={22}/></button>}</div>
      <ErrorMessage>{loadError}</ErrorMessage>
      {pending > 0 && route.base === 'overview' && !selection && <button className="ca-queue-link" onClick={() => navigate('imports')}><span className="ca-stitch-dot"/>{progress ? progress.phase : `${pending} photo ${pending === 1 ? 'task' : 'tasks'} ${preferences.queuePaused ? 'paused' : 'waiting'}`}<ChevronRight size={16}/></button>}
      {route.base === 'search' && <label className="ca-search-field"><Search size={20}/><input autoFocus type="search" value={route.query} aria-label="Search your wardrobe" placeholder="Try “black”, “work”, or “stripes”" onChange={event => navigate(`search${event.target.value ? `?q=${encodeURIComponent(event.target.value)}` : ''}`, true)}/>{route.query && <button className="ca-icon-button" aria-label="Clear search" onClick={() => navigate('search', true)}><X size={18}/></button>}</label>}
      <Suspense fallback={<p className="ca-view-loading" role="status">Opening…</p>}>
        {isRackView && (section ? available.filter(item => item.section === section.id).length ? <div className="ca-wardrobe ca-focused-wardrobe"><Compartment positions={rackPositions.current} section={section} items={sorted(available.filter(item => item.section === section.id), section.id)} onOpen={togglePiece} selected={selection ? selected : route.piece} selection={Boolean(selection)}/></div> : <Empty title="Room for something new." action={() => openModal('panel', 'add')}>New pieces can find their place here.</Empty> : route.base === 'search' && !route.query.trim() ? <div className="ca-search-invitation"><span className="ca-stitched-label">Names, colors & little details</span><p>“Olive jacket”<br/>“Long sleeves”<br/>“Everyday shoes”</p></div> : !visible.length ? <Empty title={route.base === 'search' ? 'Nothing quite like that.' : 'Make this wardrobe yours.'} action={() => route.base === 'search' ? navigate('search', true) : openModal('panel', 'add')} label={route.base === 'search' ? 'Clear search' : 'Add pieces'}>{route.base === 'search' ? 'Try a different name, color, or tag.' : 'Add photos, or bring pieces into this collection.'}</Empty> : <div className="ca-wardrobe"><div className="ca-category-stack">{sections.map(section => ({ ...section, items: sorted(visible.filter(item => item.section === section.id), section.id) })).filter(section => section.items.length).map(section => <Compartment key={section.id} positions={route.base === 'search' ? undefined : rackPositions.current} section={section} items={section.items} preview={route.base === 'overview' || Boolean(collection)} showHeading={route.base === 'search'} onSection={id => navigate(`section/${id}`)} onOpen={togglePiece} selected={selection ? selected : route.piece} selection={Boolean(selection)}/>)}</div></div>)}
        {route.base === 'today' && <TodayView data={data} onOpen={id => openModal('piece', id)} startSelection={startSelection} removeWears={removeWears}/>}
        {route.base === 'outfits' && <OutfitsView data={data} startSelection={startSelection} log={log} editOutfit={editOutfit} archiveOutfit={async outfit => { await commit({ put: { outfits: [{ ...outfit, archived: true, updatedAt: Date.now() }] } }); await reload(); notify('Outfit archived.', async () => { await commit({ put: { outfits: [{ ...outfit, archived: false, updatedAt: Date.now() }] } }); await reload(); }); }}/>}
        {route.base === 'ideas' && <IdeasView data={data} anchorId={route.anchor} startSelection={startSelection} saveSuggestion={saveSuggestion} log={log} onOpen={id => openModal('piece', id)}/>}
        {route.base === 'imports' && <ImportsView data={data} progress={progress} addPhotos={chooseFiles} saveItem={saveItem} onOpen={id => openModal('piece', id)} savePreferences={savePreferences} retry={retry} skip={skip} finish={finishImports} group={groupPhotos}/>}
        {route.base === 'collections' && <CollectionsView data={data} startSelection={startSelection} openCollection={id => navigate(`collection/${id}`)}/>}
        {route.base === 'settings' && <SettingsView onOpenAccount={onOpenAccount} account={account} data={data} savePreferences={savePreferences} restore={restore} navigate={navigate} saveSection={saveSection} restoreOutfit={async outfit => { await commit({ put: { outfits: [{ ...outfit, archived: false, updatedAt: Date.now() }] } }); await reload(); }} />}
        {route.base === 'archive' && <PieceList items={data.pieces.filter(item => item.archived && (!preferences.hideSamples || !item.sample))} onOpen={id => openModal('piece', id)} empty="Archived pieces will wait here, with their wear history and photos."/>}
      </Suspense>
      {route.base === 'overview' && data.pieces.some(item => item.sample) && !preferences.hideSamples && <p className="ca-preview-note">Example pieces are included. Hide them in Settings when you make this wardrobe your own.</p>}
    </main>
    {selection ? <div className="ca-selection-dock"><button className="ca-text-button" onClick={cancelSelection}>Cancel</button><button className="ca-text-button" onClick={() => openModal('panel', 'selected')}>{selected.size} selected</button><button className="ca-primary-button" disabled={!selected.size || busy} onClick={() => { setBusy(true); Promise.resolve(completeSelection()).finally(() => setBusy(false)); }}>{({ wear: 'Log pieces', bulk: 'Edit pieces', outfit: 'Save outfit', collection: 'Save collection' })[selection.type]}<Check size={17}/></button></div> : isRackView ? <nav className="ca-dock" aria-label="Main actions"><button className={`ca-dock-search ${route.base === 'search' ? 'is-active' : ''}`} aria-label="Search your wardrobe" onClick={() => navigate('search')}><Search size={21}/><span>Search pieces</span></button><button className="ca-primary-button ca-dock-add" onClick={() => openModal('panel', 'add')}><Plus size={21}/>Add</button></nav> : null}
    {toast && <div className="ca-toast" role="status"><Check size={17}/><span>{toast.text}</span>{toast.undo && <button className="ca-text-button" onClick={() => { const undo = toast.undo; setToast(null); act(undo); }}>Undo</button>}<button className="ca-icon-button" aria-label="Dismiss message" onClick={() => setToast(null)}><X size={17}/></button></div>}
    {activeItem && <ItemSheet key={activeItem.id} item={activeItem} data={data} onClose={closeModal} saveItem={saveItem} log={log} removeWears={removeWears} changeWearDate={changeWearDate} addPhotos={chooseFiles} queuePhoto={queuePhoto} recommend={id => navigate(`ideas?anchor=${id}`, true)} selectForOutfit={id => startSelection('outfit', [id])}/>}
    {route.piece && !activeItem && <Sheet title="Piece unavailable" onClose={closeModal}><p>This piece could not be found.</p></Sheet>}
    {route.panel === 'browse' && <Sheet title={selection ? 'Find your pieces' : 'Your closet'} onClose={closeModal}><div className="ca-section-list"><button onClick={() => navigate('search', true)}><span>Search your wardrobe</span><Search size={18}/></button><button onClick={() => navigate('overview', true)}><strong>Your whole wardrobe</strong><span>{available.length}<ChevronRight size={17}/></span></button>{sections.map(section => <button key={section.id} onClick={() => navigate(`section/${section.id}`, true)}><span>{section.name}</span><span>{available.filter(item => item.section === section.id).length}<ChevronRight size={17}/></span></button>)}</div>{!selection && <><div className="ca-menu-links">{!account && onOpenAccount && <button onClick={onOpenAccount}>Create account<ArrowUpRight size={17}/></button>}{[['today', 'Today & wear history'], ['outfits', 'Saved outfits'], ['collections', 'Collections'], ['ideas', 'Outfit ideas'], ['imports', `New pieces${pending ? ` · ${pending} tasks` : ''}`], ['settings', 'Settings & backups']].map(([path, name]) => <button key={path} onClick={() => menuNavigate(path)}>{name}<ArrowUpRight size={17}/></button>)}</div><div className="ca-menu-selection">{selectOptions.map(option => <button className="ca-text-button" key={option.type} onClick={() => startSelection(option.type)}>{option.name}</button>)}</div></>}</Sheet>}
    {route.panel === 'options' && <Sheet title="A little order" onClose={closeModal}><label className="ca-single-field">Sort pieces<select value={preferences.sorts[section?.id || 'tops'] || 'type'} onChange={event => act(() => savePreferences({ sorts: { ...preferences.sorts, ...(section ? { [section.id]: event.target.value } : Object.fromEntries(sections.map(section => [section.id, event.target.value]))) } }))}><option value="type">Name</option><option value="color">Color</option><option value="newest">Recently added</option><option value="last-worn">Recently logged</option><option value="not-recent">Not logged recently</option></select></label><div className="ca-menu-links">{selectOptions.map(option => <button key={option.type} onClick={() => startSelection(option.type)}>{option.name}<ArrowUpRight size={17}/></button>)}{collection && <button onClick={() => editCollection(collection)}>Edit this collection<ArrowUpRight size={17}/></button>}<button onClick={() => menuNavigate('settings')}>Manage sections & preferences<ArrowUpRight size={17}/></button></div></Sheet>}
    {route.panel === 'add' && <Sheet title="A few new favorites." onClose={closeModal}><p className="ca-sheet-paragraph">Your originals are saved first. Background removal and editable tag suggestions run on this device.</p><div className="ca-add-choices"><button onClick={() => openModal('panel', 'camera', true)}><span className="ca-choice-symbol"><Camera size={23}/></span><strong>Take photos</strong><span>Keep the camera open, piece by piece.</span></button><button onClick={() => chooseFiles()}><span className="ca-choice-symbol"><ImagePlus size={23}/></span><strong>Choose photos</strong><span>A whole batch is welcome.</span></button></div><p className="ca-preview-note">Recognition downloads about 155 MB on first use. Choose processing options in Settings.</p></Sheet>}
    {route.panel === 'camera' && <Suspense fallback={null}><CameraSheet onClose={closeModal} onCapture={files => importPhotos(files, null, true)} chooseFiles={() => chooseFiles()} done={() => navigate('imports', true)}/></Suspense>}
    {route.panel === 'selected' && <Sheet title="Your selection" onClose={closeModal}><PieceList items={[...selected].map(id => data.pieces.find(item => item.id === id)).filter(Boolean)} onRemove={id => togglePiece(id)} empty="Choose pieces from your wardrobe."/></Sheet>}
    {route.panel === 'bulk' && <BulkSheet ids={[...selected]} data={data} onClose={closeModal} onSave={bulkSave}/>}
    {route.panel === 'save-outfit' && <OutfitEditor key={editingOutfit?.id || 'new'} data={data} itemIds={[...selected]} existing={editingOutfit} onClose={() => { if (routeRef.current.panel) closeModal(); }} saveOutfit={saveOutfit} choosePieces={() => startSelection('outfit', [...selected], { outfit: editingOutfit, returnTo: 'outfits' })}/>}
    {route.panel === 'save-collection' && <SimpleNameSheet title={editingCollection ? 'Edit collection' : 'Keep these together'} initial={editingCollection?.name} onClose={closeModal} onSave={saveCollection}><p className="ca-muted">{selected.size} pieces. They stay in their usual sections too.</p></SimpleNameSheet>}
    <input ref={fileInput} hidden type="file" accept="image/*" multiple onChange={event => { const files = Array.from(event.target.files || []), target = photoTarget.current; event.target.value = ''; photoTarget.current = null; act(() => importPhotos(files, target)); }}/>
  </div>;
}
