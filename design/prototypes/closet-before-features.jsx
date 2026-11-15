import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, ImagePlus, MoveHorizontal, Plus, Search, X } from 'lucide-react';
import { SECTIONS, SAMPLE_ITEMS, matches } from './data';
import { loadPieces, savePieces } from './storage';
import './closet.css';

const readHash = () => window.location.hash.slice(1) || 'overview';
function parseHash(hash) {
  const [path, query = ''] = hash.split('?');
  const params = new URLSearchParams(query);
  const section = path.startsWith('section/') ? SECTIONS.find(item => item.id === path.slice(8)) : null;
  return { base: section ? `section/${section.id}` : path === 'search' ? 'search' : 'overview', section, query: params.get('q') || '', piece: params.get('piece'), panel: params.get('panel') };
}

function PiecePhoto({ item, className = '' }) {
  const source = useMemo(() => item.photo.kind === 'file' ? URL.createObjectURL(item.photo.blob) : null, [item.photo]);
  useEffect(() => () => { if (source) URL.revokeObjectURL(source); }, [source]);
  if (source) return <span className={`ca-photo ca-user-photo ${className}`}><img src={source} alt={item.name} loading="lazy" decoding="async"/></span>;
  const { index } = item.photo;
  // Compensate for the sample cutouts' transparent space below shelf objects.
  const shelfOffset = [9.56, 6.62, 5.39, 17.66][index - 12] || 0;
  return <span className={`ca-photo ca-atlas-photo ${className}`} role="img" aria-label={item.name} style={{ '--photo-x': `${(index % 4) * 100 / 3}%`, '--photo-y': `${Math.floor(index / 4) * 100 / 3}%`, '--shelf-offset': `${shelfOffset}%` }}/>;
}

function Piece({ item, onOpen, selected, showLabel = true }) {
  return <button type="button" className={`ca-piece ${selected ? 'is-selected' : ''}`} onClick={() => onOpen(item.id)} aria-label={`${item.name}, ${item.color || 'color not set'}`} aria-haspopup="dialog" data-piece-id={item.id}>
    <span className="ca-piece-visual"><PiecePhoto item={item}/></span><span className={`ca-ticket ${showLabel ? '' : 'ca-ticket-outside'}`}><span><span>{item.name}</span></span><small>{item.color || 'Color not set'}</small></span>
  </button>;
}

function Rail({ items, hanging, onOpen, selected, label, positions, positionKey }) {
  const viewport = useRef(null);
  const logicalPosition = useRef(positions?.get(positionKey) || 0);
  const measuredWidth = useRef(0);
  const [range, setRange] = useState({ first: 0, last: 0, overflow: items.length > 1, atStart: true, atEnd: items.length <= 1 });

  const update = useCallback(() => {
    const element = viewport.current;
    if (!element || !element.clientWidth) return;
    const width = element.clientWidth;
    const piece = element.querySelector('.ca-piece');
    const step = piece.getBoundingClientRect().width;
    const inset = piece.offsetLeft;
    const left = Math.max(0, element.scrollLeft);
    const capacity = Math.max(1, Math.round((width - inset * 2) / step));
    const first = Math.max(0, Math.min(items.length - capacity, Math.round(left / step)));
    if (measuredWidth.current === width) {
      logicalPosition.current = left / step;
      positions?.set(positionKey, logicalPosition.current);
    }
    const next = {
      first,
      last: Math.min(items.length - 1, first + capacity - 1),
      overflow: element.scrollWidth > width + 2,
      atStart: left < 2,
      atEnd: element.scrollWidth - width - left < 2,
    };
    setRange(current => Object.keys(next).every(key => current[key] === next[key]) ? current : next);
  }, [items.length, positions, positionKey]);

  useLayoutEffect(() => {
    const element = viewport.current;
    logicalPosition.current = positions?.get(positionKey) || 0;
    const resize = () => {
      measuredWidth.current = element.clientWidth;
      element.scrollLeft = logicalPosition.current * element.querySelector('.ca-piece').getBoundingClientRect().width;
      update();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [update]);

  const move = direction => {
    const element = viewport.current;
    const step = element.querySelector('.ca-piece').getBoundingClientRect().width;
    const next = (direction > 0 ? Math.floor(element.scrollLeft / step + .01) + 1 : Math.ceil(element.scrollLeft / step - .01) - 1) * step;
    element.scrollTo({ left: next, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  return <div className={`ca-rail ${hanging ? 'ca-hanging' : hanging === false ? 'ca-on-shelf' : 'ca-neutral'} ${range.overflow ? 'ca-continuous-rack' : ''}`}>
    {hanging && <div className="ca-brass-rail" aria-hidden="true"/>}
    <div ref={viewport} className="ca-rack-window" role="region" aria-label={`${label} rack`} tabIndex={range.overflow ? 0 : undefined} onScroll={update} onKeyDown={event => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); move(event.key === 'ArrowRight' ? 1 : -1); }
    }}>
      <div className="ca-rail-pieces">{items.map((item, index) => <Piece key={item.id} item={item} onOpen={onOpen} selected={selected === item.id} showLabel={index >= range.first && index <= range.last}/>)}</div>
    </div>
    {range.overflow && <div className="ca-rack-footer"><span className="ca-swipe-cue"><MoveHorizontal size={16}/>Swipe to explore</span><span className="ca-rack-range" aria-label={`Pieces ${range.first + 1} to ${range.last + 1} of ${items.length}`}>{range.first === range.last ? range.first + 1 : `${range.first + 1}–${range.last + 1}`} of {items.length}</span><div className="ca-rack-arrows"><button type="button" className="ca-icon-button" aria-label={`Previous pieces in ${label}`} disabled={range.atStart} onClick={() => move(-1)}><ChevronLeft size={19}/></button><button type="button" className="ca-icon-button" aria-label={`Next pieces in ${label}`} disabled={range.atEnd} onClick={() => move(1)}><ChevronRight size={19}/></button></div></div>}
    {hanging !== null && <div className="ca-wood-ledge" aria-hidden="true"/>}
  </div>;
}

function Compartment({ section, items, preview, showHeading = false, onSection, onOpen, selected, positions }) {
  return <section className="ca-compartment" aria-labelledby={`section-${section.id}`}>
    <div className="ca-compartment-heading">{preview ? <button type="button" onClick={() => onSection(section.id)}><h2 id={`section-${section.id}`}>{section.name}</h2><span>{items.length} {items.length === 1 ? 'piece' : 'pieces'}<ChevronRight size={16}/></span></button> : <h2 id={`section-${section.id}`} className={showHeading ? 'ca-search-group-title' : 'ca-sr-only'}>{section.name}</h2>}</div>
    <div className="ca-rails"><Rail items={items} hanging={section.hanging} onOpen={onOpen} selected={selected} label={section.name} positions={positions} positionKey={section.id}/></div>
  </section>;
}

function Sheet({ title, children, onClose, className = '' }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => { document.body.style.overflow = previousOverflow; if (dialog.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className={`ca-sheet ${className}`} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }} aria-labelledby="ca-sheet-title">
    <div className="ca-sheet-content"><div className="ca-sheet-grip" aria-hidden="true"/><header className="ca-sheet-header"><h2 id="ca-sheet-title">{title}</h2><button type="button" className="ca-icon-button" onClick={onClose} aria-label="Close"><X size={21}/></button></header>{children}</div>
  </dialog>;
}

function PieceSheet({ item, onClose, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item);
  const [tagText, setTagText] = useState(item.tags.join(', '));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const editButton = useRef(null);
  const wasEditing = useRef(false);
  useLayoutEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus({ preventScroll: true });
    wasEditing.current = editing;
  }, [editing]);
  const save = async event => {
    event.preventDefault();
    if (!draft.name.trim()) return setError('Give this piece a name.');
    setSaving(true); setError('');
    try { await onSave({ ...draft, name: draft.name.trim(), color: draft.color.trim(), tags: [...new Set(tagText.split(',').map(tag => tag.trim()).filter(Boolean))].slice(0, 10) }); setEditing(false); }
    catch { setError('Your changes could not be saved. Try again.'); }
    finally { setSaving(false); }
  };
  const section = SECTIONS.find(section => section.id === item.section);
  return <Sheet title={editing ? 'Edit this piece' : 'A closer look'} onClose={onClose} className="ca-piece-sheet">
    {editing ? <form className="ca-edit-form" onSubmit={save}><label>Name<input autoFocus value={draft.name} maxLength={80} onChange={event => setDraft({ ...draft, name: event.target.value })} required/></label><label>Section<select value={draft.section} onChange={event => setDraft({ ...draft, section: event.target.value })}>{SECTIONS.map(section => <option key={section.id} value={section.id}>{section.name}</option>)}</select></label><label>Color<input value={draft.color} maxLength={40} onChange={event => setDraft({ ...draft, color: event.target.value })}/></label><label>Tags<span className="ca-field-hint">Separate them with commas</span><input aria-label="Tags" value={tagText} maxLength={180} onChange={event => setTagText(event.target.value)}/></label>{error && <p className="ca-error" role="alert">{error}</p>}<div className="ca-form-actions"><button className="ca-primary-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Save changes'}<Check size={17}/></button><button className="ca-text-button" type="button" onClick={() => setEditing(false)}>Back to the piece</button></div></form> : <>
      <div className="ca-quick-photo"><PiecePhoto item={item}/></div><div className="ca-piece-info"><h3>{item.name}</h3><p>{item.color || 'Color not set'}</p><div className="ca-piece-tags"><span className="ca-stitched-label">{section?.name || 'Uncategorized'}</span>{item.tags.map(tag => <span key={tag}>{tag}</span>)}</div><button ref={editButton} type="button" className="ca-primary-button" onClick={() => { setDraft(item); setTagText(item.tags.join(', ')); setError(''); setEditing(true); }}>{item.section === 'uncategorized' ? 'Choose a section' : 'Edit details'}<ArrowUpRight size={17}/></button></div>
    </>}
  </Sheet>;
}

export default function ClosetApp() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState('');
  const [hash, setHash] = useState(readHash);
  const [toast, setToast] = useState('');
  const [drafts, setDrafts] = useState([]);
  const [saving, setSaving] = useState(false);
  const [importError, setImportError] = useState('');
  const route = parseHash(hash);
  const routeRef = useRef(route);
  const positions = useRef({ overview: 0 });
  const rackPositions = useRef(new Map());
  const focusReturn = useRef(null);
  const libraryInput = useRef(null);
  const cameraInput = useRef(null);
  const searchInput = useRef(null);
  const toastTimer = useRef(null);
  routeRef.current = route;

  useEffect(() => {
    let alive = true;
    loadPieces().then(items => { if (alive) setItems(items); }).catch(() => { if (alive) { setItems(SAMPLE_ITEMS); setStorageError('Device storage is unavailable. You can browse the sample wardrobe, but changes cannot be saved.'); } }).finally(() => { if (alive) setLoading(false); });
    document.title = 'Your wardrobe — My Closet';
    const previousRestoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    if (!window.location.hash) history.replaceState({ closetDepth: 0 }, '', '#overview');
    const changed = () => { positions.current[routeRef.current.base] = window.scrollY; setHash(readHash()); };
    window.addEventListener('popstate', changed);
    window.addEventListener('hashchange', changed);
    return () => { alive = false; history.scrollRestoration = previousRestoration; window.removeEventListener('popstate', changed); window.removeEventListener('hashchange', changed); clearTimeout(toastTimer.current); };
  }, []);

  const navigate = useCallback((next, replace = false) => {
    positions.current[routeRef.current.base] = window.scrollY;
    const depth = history.state?.closetDepth || 0;
    history[replace ? 'replaceState' : 'pushState']({ closetDepth: replace ? depth : depth + 1 }, '', `#${next}`);
    setHash(next);
  }, []);

  useLayoutEffect(() => {
    if (loading) return;
    window.scrollTo({ top: positions.current[route.base] || 0, behavior: 'instant' });
    if (route.base === 'search') searchInput.current?.focus();
  }, [route.base, loading]);

  useEffect(() => {
    if (!route.piece && !route.panel && focusReturn.current) {
      const element = focusReturn.current;
      focusReturn.current = null;
      requestAnimationFrame(() => { if (element.isConnected) element.focus({ preventScroll: true }); });
    }
  }, [route.piece, route.panel]);

  const notify = text => { setToast(text); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 5000); };
  const goBack = () => { if ((history.state?.closetDepth || 0) > 0) history.back(); else navigate('overview', true); };
  const closeSheet = () => {
    if ((history.state?.closetDepth || 0) > 0) history.back();
    else { const params = new URLSearchParams(); if (route.query) params.set('q', route.query); navigate(route.base + (params.size ? `?${params}` : ''), true); }
  };
  const openSheet = (key, value) => {
    focusReturn.current = document.activeElement;
    const params = new URLSearchParams(); if (route.query) params.set('q', route.query); params.set(key, value);
    navigate(`${route.base}?${params}`);
  };
  const openPiece = id => openSheet('piece', id);
  const openSection = id => navigate(`section/${id}`);
  const saveItem = async item => {
    if (storageError) throw new Error(storageError);
    await savePieces([item]);
    setItems(previous => previous.map(piece => piece.id === item.id ? item : piece));
    notify('Changes saved.');
  };

  const importPhotos = fileList => {
    const files = Array.from(fileList || []).filter(file => file.type.startsWith('image/'));
    if (!files.length) return;
    const pieces = files.map(file => ({ id: crypto.randomUUID(), name: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80) || 'New piece', color: '', section: 'uncategorized', tags: [], photo: { kind: 'file', blob: file }, sample: false, createdAt: Date.now() }));
    setDrafts(previous => [...previous, ...pieces]); setImportError('');
    const params = new URLSearchParams(); if (route.query) params.set('q', route.query); params.set('panel', 'review');
    navigate(`${route.base}?${params}`, true);
    if (libraryInput.current) libraryInput.current.value = '';
    if (cameraInput.current) cameraInput.current.value = '';
  };
  const saveDrafts = async () => {
    setSaving(true); setImportError('');
    try {
      if (storageError) throw new Error(storageError);
      await savePieces(drafts);
      setItems(previous => [...drafts, ...previous]);
      notify(`${drafts.length} ${drafts.length === 1 ? 'piece' : 'pieces'} added.`);
      const section = drafts.every(item => item.section === drafts[0]?.section) ? drafts[0].section : null;
      setDrafts([]); navigate(section ? `section/${section}` : 'overview', true);
    } catch { setImportError('These photos could not be saved on this device. Your batch is still here. Try again.'); }
    finally { setSaving(false); }
  };

  const activeItem = items.find(item => item.id === route.piece);
  const searchResults = route.query.trim() ? items.filter(item => matches(item, route.query)) : [];
  const visibleSections = SECTIONS.map(section => ({ ...section, items: (route.base === 'search' ? searchResults : items).filter(item => item.section === section.id) }));
  const sectionItems = items.filter(item => item.section === route.section?.id);
  const heading = route.section ? route.section.name : route.base === 'search' ? 'Find a piece.' : 'Your wardrobe.';

  if (loading) return <div className="closet-app ca-loading" role="status">Opening your wardrobe…</div>;

  return <div className="closet-app">
    <header className="ca-header"><div className="ca-header-inner">
      <a className="ca-wordmark" href="#overview" onClick={event => { event.preventDefault(); navigate('overview'); }}>My closet<span>.</span></a>
      <div className="ca-header-actions">
        <button type="button" className="ca-sections-button" aria-haspopup="dialog" onClick={() => openSheet('panel', 'sections')}>Sections<ChevronDown size={18}/></button>
        <button type="button" className="ca-desktop-action ca-header-search" onClick={() => route.base === 'search' ? searchInput.current?.focus() : navigate('search')}><Search size={19}/>Search</button>
        <button type="button" className="ca-primary-button ca-desktop-action" onClick={() => openSheet('panel', drafts.length ? 'review' : 'add')}><Plus size={19}/>Add pieces</button>
      </div>
    </div></header>
    <main className={`ca-main ${route.section ? 'ca-section-main' : ''}`} id="closet-main">
      <div className="ca-page-heading">
        {route.base !== 'overview' && <button type="button" className="ca-back ca-icon-button" aria-label="Back" onClick={goBack}><ArrowLeft size={20}/></button>}
        <div><h1>{heading}</h1><p>{route.base === 'search' ? route.query.trim() ? `${searchResults.length} ${searchResults.length === 1 ? 'match' : 'matches'} across your wardrobe` : 'Search by name, color, or tag.' : `${route.section ? sectionItems.length : items.length} ${(route.section ? sectionItems.length : items.length) === 1 ? 'piece' : 'pieces'}`}</p></div></div>
      {storageError && <p className="ca-storage-notice" role="alert">{storageError}</p>}
      {route.base === 'search' && <label className="ca-search-field"><Search size={21}/><input ref={searchInput} type="search" value={route.query} placeholder="Try “black” or “stripes”" aria-label="Search your wardrobe" onChange={event => { const params = new URLSearchParams(); if (event.target.value) params.set('q', event.target.value); navigate(`search${params.size ? `?${params}` : ''}`, true); }}/>{route.query && <button type="button" className="ca-icon-button" aria-label="Clear search" onClick={() => { navigate('search', true); searchInput.current?.focus(); }}><X size={18}/></button>}</label>}

      {route.section ? sectionItems.length ? <div className="ca-wardrobe ca-focused-wardrobe"><Compartment positions={rackPositions.current} section={route.section} items={sectionItems} onOpen={openPiece} selected={route.piece}/></div> : <div className="ca-empty"><h2>Room for something new.</h2><p>New pieces can find their place here.</p><button type="button" className="ca-primary-button" onClick={() => openSheet('panel', drafts.length ? 'review' : 'add')}>Add pieces<Plus size={17}/></button></div> : route.base === 'search' && !route.query.trim() ? <div className="ca-search-invitation"><span className="ca-stitched-label">Names, colors & little details</span><p>“Olive jacket”<br/>“Long sleeves”<br/>“Everyday shoes”</p></div> : route.base === 'search' && !searchResults.length ? <div className="ca-empty"><h2>Nothing quite like that.</h2><p>Try a different name, color, or tag.</p><button type="button" className="ca-text-button" onClick={() => { navigate('search', true); searchInput.current?.focus(); }}>Clear the search</button></div> : <div className={`ca-wardrobe ${route.base === 'search' ? 'ca-search-wardrobe' : ''}`}><div className="ca-category-stack">{visibleSections.filter(section => section.items.length).map(section => <Compartment key={section.id} positions={route.base === 'search' ? undefined : rackPositions.current} section={section} items={section.items} preview={route.base === 'overview'} showHeading={route.base === 'search'} onSection={openSection} onOpen={openPiece} selected={route.piece}/>)}</div></div>}

      <p className="ca-preview-note">Sample wardrobe for this design review. Photos you add stay on this device.</p>
    </main>
    <nav className="ca-dock" aria-label="Main actions"><button type="button" aria-label="Search your wardrobe" className={`ca-dock-search ${route.base === 'search' ? 'is-active' : ''}`} onClick={() => route.base === 'search' ? searchInput.current?.focus() : navigate('search')}><Search size={21}/><span>Search pieces</span></button><button type="button" className="ca-primary-button ca-dock-add" onClick={() => openSheet('panel', drafts.length ? 'review' : 'add')}><Plus size={21}/><span>Add</span></button></nav>
    {toast && <div className="ca-toast" role="status"><Check size={17}/><span>{toast}</span><button type="button" className="ca-icon-button" aria-label="Dismiss message" onClick={() => setToast('')}><X size={17}/></button></div>}

    {activeItem && <PieceSheet key={activeItem.id} item={activeItem} onClose={closeSheet} onSave={saveItem}/>}
    {route.piece && !activeItem && <Sheet title="Piece unavailable" onClose={closeSheet}><p className="ca-sheet-paragraph">This piece is no longer in this wardrobe.</p><button type="button" className="ca-primary-button" onClick={closeSheet}>Back to the wardrobe</button></Sheet>}
    {route.panel === 'sections' && <Sheet title="Your sections" onClose={closeSheet} className="ca-sections-sheet"><div className="ca-section-list"><button type="button" onClick={() => navigate('overview', true)}><strong>Your whole wardrobe</strong><span>{items.length}<ChevronRight size={17}/></span></button>{SECTIONS.map(section => <button type="button" key={section.id} onClick={() => navigate(`section/${section.id}`, true)}><span>{section.name}</span><span>{items.filter(item => item.section === section.id).length}<ChevronRight size={17}/></span></button>)}</div></Sheet>}
    {route.panel === 'add' && <Sheet title="A few new favorites." onClose={closeSheet}><p className="ca-sheet-paragraph">Take a photo or bring in a batch.</p><div className="ca-add-choices"><button type="button" onClick={() => cameraInput.current?.click()}><span className="ca-choice-symbol"><Camera size={23}/></span><strong>Take a photo</strong><span>One piece at a time.</span></button><button type="button" onClick={() => libraryInput.current?.click()}><span className="ca-choice-symbol"><ImagePlus size={23}/></span><strong>Choose photos</strong><span>A whole batch is welcome.</span></button></div></Sheet>}
    {route.panel === 'review' && <Sheet title="Review your pieces" onClose={closeSheet} className="ca-review-sheet"><p className="ca-sheet-paragraph">Give each piece a name and a section. You can leave it uncategorized.</p><div className="ca-draft-list">{drafts.map((draft, index) => <div className="ca-draft" key={draft.id}><PiecePhoto item={draft}/><div><label><span className="ca-sr-only">Name for photo {index + 1}</span><input value={draft.name} maxLength={80} aria-label={`Name for photo ${index + 1}`} onChange={event => setDrafts(previous => previous.map(item => item.id === draft.id ? { ...item, name: event.target.value } : item))}/></label><label><span className="ca-sr-only">Section for photo {index + 1}</span><select aria-label={`Section for photo ${index + 1}`} value={draft.section} onChange={event => setDrafts(previous => previous.map(item => item.id === draft.id ? { ...item, section: event.target.value } : item))}>{SECTIONS.map(section => <option key={section.id} value={section.id}>{section.name}</option>)}</select></label></div><button type="button" className="ca-icon-button" aria-label={`Remove photo ${index + 1}`} onClick={() => setDrafts(previous => previous.filter(item => item.id !== draft.id))}><X size={18}/></button></div>)}</div>{!drafts.length && <p className="ca-sheet-paragraph">No photos waiting here.</p>}{importError && <p className="ca-error" role="alert">{importError}</p>}<div className="ca-form-actions"><button type="button" className="ca-text-button" onClick={() => libraryInput.current?.click()}><Plus size={17}/>More photos</button><button type="button" className="ca-primary-button" disabled={saving || !drafts.length || drafts.some(item => !item.name.trim())} onClick={saveDrafts}>{saving ? 'Saving…' : `Save ${drafts.length} ${drafts.length === 1 ? 'piece' : 'pieces'}`}<Check size={17}/></button></div></Sheet>}
    <input className="ca-hidden-input" ref={libraryInput} type="file" accept="image/*" multiple onChange={event => importPhotos(event.target.files)}/><input className="ca-hidden-input" ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={event => importPhotos(event.target.files)}/>
  </div>;
}
