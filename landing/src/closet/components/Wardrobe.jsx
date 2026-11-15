import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MoveHorizontal } from 'lucide-react';

// Visible garment bounds in the 1254px demo atlas, excluding transparent padding.
const SAMPLE_PHOTO_BOUNDS = [
  [34, 53, 248, 254], [349, 46, 243, 266], [659, 54, 250, 250], [1001, 52, 194, 257],
  [23, 350, 271, 268], [333, 351, 278, 265], [681, 342, 208, 283], [968, 363, 258, 255],
  [74, 654, 167, 286], [372, 650, 199, 287], [670, 657, 228, 280], [1017, 648, 166, 292],
  [44, 996, 229, 226], [357, 985, 226, 250], [658, 962, 247, 276], [967, 1029, 258, 161],
];

export function PiecePhoto({ item, className = '' }) {
  const source = useMemo(() => item.photo.kind === 'file' ? URL.createObjectURL(item.photo.blob) : null, [item.photo]);
  useEffect(() => () => { if (source) URL.revokeObjectURL(source); }, [source]);
  if (source) return <span className={`ca-photo ca-user-photo ${className}`}><img src={source} alt={item.name} loading="lazy" decoding="async"/></span>;
  const [x, y, width, height] = SAMPLE_PHOTO_BOUNDS[item.photo.index] || SAMPLE_PHOTO_BOUNDS[0];
  const longest = Math.max(width, height);
  return <span className={`ca-photo ca-atlas-photo ${className}`} role="img" aria-label={item.name}><span className="ca-atlas-cutout" aria-hidden="true" style={{ width: `${width / longest * 100}%`, height: `${height / longest * 100}%`, backgroundSize: `${1254 / width * 100}% ${1254 / height * 100}%`, backgroundPosition: `${x / (1254 - width) * 100}% ${y / (1254 - height) * 100}%` }}/></span>;
}

function Piece({ item, onOpen, selected, selection, showLabel = true }) {
  return <button type="button" className={`ca-piece ${selected ? 'is-selected' : ''}`} onClick={() => onOpen(item.id)} aria-label={`${item.name}, ${item.color || 'color not set'}`} aria-haspopup={selection ? undefined : "dialog"} aria-pressed={selection ? Boolean(selected) : undefined} data-piece-id={item.id}>
    <span className="ca-piece-visual"><PiecePhoto item={item}/></span><span className={`ca-ticket ${showLabel ? '' : 'ca-ticket-outside'}`}><span><span>{item.name}</span></span><small>{selection && selected ? "Selected" : item.color || "Color not set"}</small></span>
  </button>;
}

function Rail({ items, hanging, onOpen, selected, selection, label, positions, positionKey }) {
  const viewport = useRef(null);
  const logicalPosition = useRef(positions?.get(positionKey) || 0);
  const measuredWidth = useRef(0);
  const [range, setRange] = useState({ first: 0, last: 0, overflow: items.length > 1, atStart: true, atEnd: items.length <= 1 });

  const update = useCallback(() => {
    const element = viewport.current;
    if (!element || !element.clientWidth) return;
    const width = element.clientWidth;
    const piece = element.querySelector('.ca-piece');
    if (!piece) return;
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
  }, [update, positions, positionKey]);

  const move = direction => {
    const element = viewport.current;
    const step = element.querySelector('.ca-piece').getBoundingClientRect().width;
    const next = (direction > 0 ? Math.floor(element.scrollLeft / step + .01) + 1 : Math.ceil(element.scrollLeft / step - .01) - 1) * step;
    element.scrollTo({ left: next, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  return <div className={`ca-rail ${hanging ? 'ca-garments' : hanging === false ? 'ca-on-shelf' : 'ca-neutral'} ${range.overflow ? 'ca-continuous-rack' : ''}`}>
    <div ref={viewport} className="ca-rack-window" role="region" aria-label={`${label} rack`} tabIndex={range.overflow ? 0 : undefined} onScroll={update} onKeyDown={event => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); move(event.key === 'ArrowRight' ? 1 : -1); }
    }}>
      <div className="ca-rail-pieces">{items.map((item, index) => <Piece key={item.id} item={item} onOpen={onOpen} selected={selection ? selected.has(item.id) : selected === item.id} selection={selection} showLabel={index >= range.first && index <= range.last}/>)}</div>
    </div>
    {range.overflow && <div className="ca-rack-footer"><span className="ca-swipe-cue"><MoveHorizontal size={16}/>Swipe to explore</span><span className="ca-rack-range" aria-label={`Pieces ${range.first + 1} to ${range.last + 1} of ${items.length}`}>{range.first === range.last ? range.first + 1 : `${range.first + 1}–${range.last + 1}`} of {items.length}</span><div className="ca-rack-arrows"><button type="button" className="ca-icon-button" aria-label={`Previous pieces in ${label}`} disabled={range.atStart} onClick={() => move(-1)}><ChevronLeft size={19}/></button><button type="button" className="ca-icon-button" aria-label={`Next pieces in ${label}`} disabled={range.atEnd} onClick={() => move(1)}><ChevronRight size={19}/></button></div></div>}
    {hanging !== null && <div className="ca-wood-ledge" aria-hidden="true"/>}
  </div>;
}

export function Compartment({ section, items, preview, showHeading = false, onSection, onOpen, selected, selection, positions }) {
  return <section className="ca-compartment" aria-labelledby={`section-${section.id}`}>
    <div className="ca-compartment-heading">{preview ? <button type="button" onClick={() => onSection(section.id)}><h2 id={`section-${section.id}`}>{section.name}</h2><span>{items.length} {items.length === 1 ? 'piece' : 'pieces'}<ChevronRight size={16}/></span></button> : <h2 id={`section-${section.id}`} className={showHeading ? 'ca-search-group-title' : 'ca-sr-only'}>{section.name}</h2>}</div>
    <div className="ca-rails"><Rail items={items} hanging={section.hanging} onOpen={onOpen} selected={selected} selection={selection} label={section.name} positions={positions} positionKey={section.id}/></div>
  </section>;
}

