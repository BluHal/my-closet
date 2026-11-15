import { useState } from 'react';
import { Check, Plus, Pencil, Archive } from 'lucide-react';
import OutfitCanvas from '../components/OutfitCanvas.jsx';
import { DateField, Empty, ErrorMessage, useAction } from '../components/Common.jsx';
import { localDay } from '../domain.js';

export default function OutfitsView({ data, startSelection, log, editOutfit, archiveOutfit }) {
  const [date, setDate] = useState(localDay());
  const { run, error, busy } = useAction();
  const outfits = data.outfits.filter(outfit => !outfit.archived);
  if (!outfits.length) return <Empty title="Keep a good combination." action={() => startSelection('outfit')} label="Choose some pieces">Save the looks you want to wear again.</Empty>;
  return <div><div className="ca-view-tools"><DateField value={date} onChange={setDate}/><button className="ca-primary-button" onClick={() => startSelection('outfit')}><Plus size={18}/>New outfit</button></div><ErrorMessage>{error}</ErrorMessage><div className="ca-outfit-list">{outfits.map(outfit => {
    const pieces = outfit.itemIds.map(id => data.pieces.find(item => item.id === id)).filter(Boolean);
    const active = pieces.filter(item => !item.archived && !item.draft);
    const logged = active.length && active.every(item => data.wears.some(wear => wear.pieceId === item.id && wear.date === date));
    return <article className="ca-outfit-card" key={outfit.id}><OutfitCanvas items={pieces} layout={outfit.layout}/><div className="ca-outfit-caption"><h2>{outfit.name}</h2><p className="ca-muted">{pieces.length} pieces{active.length !== pieces.length ? ' · Includes archived pieces' : ''}</p><div className="ca-inline-actions"><button className="ca-primary-button" disabled={busy || !active.length || Boolean(logged)} onClick={() => run(() => log(active.map(item => item.id), date, outfit.id))}>{logged ? 'Worn on this date' : 'Wore this outfit'}<Check size={17}/></button><button className="ca-icon-button" aria-label={`Edit ${outfit.name}`} onClick={() => editOutfit(outfit)}><Pencil size={18}/></button><button className="ca-icon-button" aria-label={`Archive outfit ${outfit.name}`} disabled={busy} onClick={() => run(() => archiveOutfit(outfit))}><Archive size={18}/></button></div></div></article>;
  })}</div></div>;
}
