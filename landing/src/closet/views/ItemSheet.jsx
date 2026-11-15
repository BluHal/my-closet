import { useEffect, useRef, useState } from 'react';
import { Archive, ArrowUpRight, Check, ChevronLeft, ChevronRight, ImagePlus, Undo2 } from 'lucide-react';
import Sheet from '../components/Sheet.jsx';
import { PiecePhoto } from '../components/Wardrobe.jsx';
import { DateField, ErrorMessage, useAction } from '../components/Common.jsx';
import CutoutEditor from '../components/CutoutEditor.jsx';
import { formatDay, localDay, money, splitTags, wearStats } from '../domain.js';

export default function ItemSheet({ item, data, onClose, saveItem, log, removeWears, changeWearDate, addPhotos, queuePhoto, recommend, selectForOutfit }) {
  const [editing, setEditing] = useState(false), [draft, setDraft] = useState(item), [tags, setTags] = useState(item.tags.join(', '));
  const [date, setDate] = useState(localDay()), [showHistory, setShowHistory] = useState(false), [activeIndex, setActiveIndex] = useState(0), [original, setOriginal] = useState(false), [fixing, setFixing] = useState(false);
  const gallery = useRef(null), editButton = useRef(null), wasEditing = useRef(false);
  const { busy, error, run } = useAction();
  const photos = item.photos, photo = photos[Math.min(activeIndex, photos.length - 1)], stats = wearStats(item.id, data.wears);
  const selectedWear = data.wears.find(wear => wear.pieceId === item.id && wear.date === date);
  const section = data.preferences.sections.find(section => section.id === item.section);
  useEffect(() => { if (wasEditing.current && !editing) editButton.current?.focus({ preventScroll: true }); wasEditing.current = editing; }, [editing]);
  const choosePhoto = index => { setOriginal(false); setActiveIndex(index); gallery.current?.scrollTo({ left: index * gallery.current.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); };
  const save = event => {
    event.preventDefault();
    run(async () => {
      if (!draft.name.trim()) throw new Error('Give this piece a name.');
      const price = draft.price === '' || draft.price == null ? null : Number(draft.price);
      if (price !== null && (!Number.isFinite(price) || price < 0)) throw new Error('Enter a valid purchase price.');
      await saveItem({ id: item.id, section: draft.section, notes: draft.notes, excludedFromSuggestions: draft.excludedFromSuggestions, name: draft.name.trim(), color: draft.color.trim(), price, tags: splitTags(tags), manual: { name: true, color: true, tags: true, section: true } });
      setEditing(false);
    });
  };
  return <Sheet title={fixing ? 'A little touch-up' : editing ? 'Edit this piece' : 'A closer look'} onClose={onClose} className="ca-piece-sheet">
    {fixing ? <CutoutEditor photo={photo} onCancel={() => setFixing(false)} onSave={async result => { await saveItem({ id: item.id, photoUpdate: { id: photo.id, ...result, cutout: true } }); setFixing(false); }}/>
      : editing ? <form className="ca-edit-form" onSubmit={save}>
        <label>Name<input autoFocus value={draft.name} maxLength={80} required onChange={event => setDraft({ ...draft, name: event.target.value })}/></label>
        <label>Section<select value={draft.section} onChange={event => setDraft({ ...draft, section: event.target.value })}>{data.preferences.sections.map(section => <option key={section.id} value={section.id}>{section.name}</option>)}</select></label>
        <label>Color<input value={draft.color} maxLength={40} onChange={event => setDraft({ ...draft, color: event.target.value })}/></label>
        <label>Tags<span className="ca-field-hint">Separate with commas, such as work, winter, favorite</span><input aria-label="Tags" value={tags} maxLength={600} onChange={event => setTags(event.target.value)}/></label>
        <label>Purchase price · {data.preferences.currency}<input type="number" min="0" step="0.01" value={draft.price ?? ''} placeholder="Optional" onChange={event => setDraft({ ...draft, price: event.target.value })}/></label>
        <label>Notes<textarea value={draft.notes || ''} rows={3} maxLength={2000} placeholder="Fit, care, or anything you want to remember" onChange={event => setDraft({ ...draft, notes: event.target.value })}/></label>
        <label className="ca-checkbox-label"><input type="checkbox" checked={Boolean(draft.excludedFromSuggestions)} onChange={event => setDraft({ ...draft, excludedFromSuggestions: event.target.checked })}/>Leave out of outfit suggestions</label>
        <ErrorMessage>{error}</ErrorMessage><div className="ca-form-actions"><button className="ca-primary-button" disabled={busy} type="submit">Save changes<Check size={18}/></button><button className="ca-text-button" type="button" onClick={() => setEditing(false)}>Back to the piece</button></div>
      </form> : <>
        <div ref={gallery} className="ca-detail-gallery" onScroll={event => { const element = event.currentTarget; const next = Math.round(element.scrollLeft / element.clientWidth); if (next !== activeIndex) { setActiveIndex(next); setOriginal(false); } }}>{photos.map((entry, index) => <div key={entry.id} className="ca-detail-slide"><div className="ca-quick-photo"><PiecePhoto item={{ ...item, photo: original && index === activeIndex && entry.original ? { ...entry, blob: entry.original } : entry }}/></div></div>)}</div>
        {photos.length > 1 && <div className="ca-gallery-controls"><button className="ca-icon-button" aria-label="Previous photo" disabled={!activeIndex} onClick={() => choosePhoto(activeIndex - 1)}><ChevronLeft size={19}/></button><span>{photo.label || 'Photo'} · {activeIndex + 1} of {photos.length}</span><button className="ca-icon-button" aria-label="Next photo" disabled={activeIndex === photos.length - 1} onClick={() => choosePhoto(activeIndex + 1)}><ChevronRight size={19}/></button></div>}
        <div className="ca-piece-info"><h3>{item.name}</h3><p>{item.color || 'Color not set'}</p><div className="ca-piece-tags"><span className="ca-stitched-label">{section?.name || 'Uncategorized'}</span>{item.tags.map(tag => <span key={tag}>{tag}</span>)}{item.needsReview && <span>Check section</span>}</div>
          <button className="ca-primary-button" disabled={busy} onClick={() => run(() => selectedWear ? removeWears([selectedWear]) : log([item.id], date))}>{selectedWear ? <>Worn {date === localDay() ? 'today' : formatDay(date)} · Undo<Undo2 size={18}/></> : <>Wore {date === localDay() ? 'today' : formatDay(date)}<Check size={18}/></>}</button>
          <div className="ca-wear-date"><DateField value={date} onChange={setDate}/></div>
          <div className="ca-wear-summary"><span><strong>{stats.count}</strong> logged {stats.count === 1 ? 'day' : 'days'}</span><span>Last logged<br/><strong>{formatDay(stats.last)}</strong></span>{item.price != null && stats.count > 0 && <span>Cost per logged wear<br/><strong>{money(item.price / stats.count, data.preferences.currency)}</strong></span>}</div>
          <button className="ca-text-button" onClick={() => setShowHistory(!showHistory)}>{showHistory ? 'Hide wear history' : 'View wear history'}</button>
          {showHistory && <div className="ca-wear-history">{stats.dates.length ? stats.dates.map(day => { const entry = data.wears.find(wear => wear.pieceId === item.id && wear.date === day); return <div key={day}><label><span className="ca-sr-only">Change wear date {day}</span><input aria-label={`Change wear date ${day}`} type="date" value={day} max={localDay()} disabled={busy} onChange={event => run(() => changeWearDate(entry, event.target.value))}/></label><button className="ca-text-button" disabled={busy} onClick={() => run(() => removeWears([entry]))}>Remove</button></div>; }) : <p className="ca-muted">No logged days yet.</p>}</div>}
          {item.notes && <p className="ca-item-notes">{item.notes}</p>}
          <div className="ca-item-actions"><button ref={editButton} className="ca-secondary-button" onClick={() => { setDraft(item); setTags(item.tags.join(', ')); setEditing(true); }}>Edit details<ArrowUpRight size={17}/></button><button className="ca-secondary-button" onClick={() => addPhotos(item.id)}>Add another photo<ImagePlus size={17}/></button><button className="ca-secondary-button" onClick={() => selectForOutfit(item.id)}>Build an outfit<ArrowUpRight size={17}/></button><button className="ca-secondary-button" onClick={() => recommend(item.id)}>What goes with this?<ArrowUpRight size={17}/></button></div>
          {photo.kind === 'file' && <details className="ca-photo-options"><summary>Photo options</summary><div className="ca-inline-actions">{photo.original && <button className="ca-text-button" onClick={() => setOriginal(!original)}>{original ? 'Show cutout' : 'Show original'}</button>}<button className="ca-text-button" onClick={() => setFixing(true)}>Fix cutout</button><button className="ca-text-button" disabled={busy} onClick={() => run(() => queuePhoto(item.id, photo.id, 'cutout'))}>Retry background removal</button><button className="ca-text-button" disabled={busy} onClick={() => run(() => queuePhoto(item.id, photo.id, 'tag'))}>Suggest category & tags</button>{photo.id !== item.coverId && <button className="ca-text-button" disabled={busy} onClick={() => run(() => saveItem({ id: item.id, coverId: photo.id }))}>Use as wardrobe photo</button>}</div><label className="ca-photo-label">Photo label<input key={photo.id} maxLength={60} defaultValue={photo.label || ''} placeholder="Front, back, detail…" onBlur={event => { if (event.target.value !== photo.label) run(() => saveItem({ id: item.id, photoUpdate: { id: photo.id, label: event.target.value.slice(0, 60) } })); }}/></label>{photos.length > 1 && <button className="ca-text-button" disabled={busy} onClick={() => run(async () => { await saveItem({ id: item.id, removePhotoId: photo.id }); setActiveIndex(0); gallery.current?.scrollTo({ left: 0 }); })}>Remove this photo</button>}</details>}
          <button className="ca-text-button ca-archive-action" disabled={busy} onClick={() => run(async () => { await saveItem({ id: item.id, archived: !item.archived }); onClose(); })}><Archive size={16}/>{item.archived ? 'Return to wardrobe' : 'Put in archive'}</button><ErrorMessage>{error}</ErrorMessage>
        </div>
      </>}
  </Sheet>;
}
