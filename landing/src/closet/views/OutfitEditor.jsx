import { useState } from 'react';
import { Check } from 'lucide-react';
import Sheet from '../components/Sheet.jsx';
import OutfitCanvas, { initialLayout } from '../components/OutfitCanvas.jsx';
import { ErrorMessage, useAction } from '../components/Common.jsx';
import { uid } from '../domain.js';

export default function OutfitEditor({ data, itemIds, existing, onClose, saveOutfit, choosePieces }) {
  const items = itemIds.map(id => data.pieces.find(item => item.id === id)).filter(Boolean);
  const [name, setName] = useState(existing?.name || ''), [layout, setLayout] = useState(existing?.layout?.length ? existing.layout : initialLayout(items));
  const { run, error, busy } = useAction();
  return <Sheet title={existing ? 'Edit this outfit' : 'Keep this combination'} className="ca-outfit-editor" onClose={onClose}><form onSubmit={event => { event.preventDefault(); run(async () => { if (!name.trim()) throw new Error('Give this outfit a name.'); if (!items.length) throw new Error('Choose at least one piece.'); await saveOutfit({ id: existing?.id || uid(), name: name.trim(), itemIds: items.map(item => item.id), layout, createdAt: existing?.createdAt || Date.now(), updatedAt: Date.now() }); }); }}><label className="ca-single-field">Outfit name<input autoFocus value={name} required maxLength={80} placeholder="Sunday errands, dinner, a good combination…" onChange={event => setName(event.target.value)}/></label><OutfitCanvas items={items} layout={layout} onChange={setLayout} editable/><button type="button" className="ca-text-button" onClick={choosePieces}>Change the pieces</button><ErrorMessage>{error}</ErrorMessage><button className="ca-primary-button ca-full-button" disabled={busy || !items.length} type="submit">Save outfit<Check size={17}/></button></form></Sheet>;
}
