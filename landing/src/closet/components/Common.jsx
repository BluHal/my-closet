import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { PiecePhoto } from './Wardrobe.jsx';
import { localDay } from '../domain.js';

export function useAction() {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const run = async action => {
    if (busy) return;
    const focused = document.activeElement;
    setBusy(true); setError('');
    try { return await action(); } catch (error) { setError(error.message || 'That could not be saved. Try again.'); }
    finally { setBusy(false); requestAnimationFrame(() => { if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true }); }); }
  };
  return { busy, error, run, setError };
}
export function ErrorMessage({ children }) { return children ? <p className="ca-error" role="alert">{children}</p> : null; }
export function Empty({ title, children, action, label = 'Add pieces' }) {
  return <div className="ca-empty"><h2>{title}</h2><p>{children}</p>{action && <button className="ca-primary-button" onClick={action}>{label}<Plus size={18}/></button>}</div>;
}
export function DateField({ value, onChange, label = 'Date worn' }) {
  return <label className="ca-date-field"><span>{label}</span><input type="date" value={value} max={localDay()} onChange={event => onChange(event.target.value)}/></label>;
}
export function PieceList({ items, onOpen, onRemove, empty = 'No pieces here yet.' }) {
  if (!items.length) return <p className="ca-muted ca-list-empty">{empty}</p>;
  return <div className="ca-piece-list">{items.map(item => <div className="ca-piece-row" key={item.id}><button className="ca-row-open" onClick={() => onOpen?.(item.id)} disabled={!onOpen}><PiecePhoto item={item}/><span><strong>{item.name}</strong><small>{item.color || 'Color not set'}{item.archived ? ' · Archived' : ''}</small></span></button>{onRemove && <button className="ca-icon-button" aria-label={`Remove ${item.name}`} onClick={() => onRemove(item.id)}><X size={18}/></button>}</div>)}</div>;
}
