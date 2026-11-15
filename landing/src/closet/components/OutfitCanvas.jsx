import { useRef, useState } from 'react';
import { PiecePhoto } from './Wardrobe.jsx';

export function initialLayout(items) {
  const columns = items.length <= 4 ? 2 : 3;
  const size = 100 / Math.max(columns, Math.ceil(items.length / columns));
  return items.map((item, index) => ({ id: item.id, x: index % columns * size, y: Math.floor(index / columns) * size, width: size }));
}
export default function OutfitCanvas({ items, layout, onChange, editable = false }) {
  const canvas = useRef(null), drag = useRef(null), [active, setActive] = useState(null);
  const positions = items.map((item, index) => layout?.find(position => position.id === item.id) || initialLayout(items)[index]);
  const clamp = (value, width) => Math.max(0, Math.min(100 - width, value));
  const change = (id, changes) => onChange?.(positions.map(position => position.id === id ? { ...position, ...changes } : position));
  return <><div ref={canvas} className={`ca-outfit-canvas ${editable ? 'is-editable' : ''}`} aria-label={editable ? 'Arrange outfit pieces' : 'Outfit preview'}>{items.map((item, index) => {
    const position = positions[index];
    const style = { left: `${position.x}%`, top: `${position.y}%`, width: `${position.width}%`, zIndex: active === item.id ? 10 : index + 1 };
    return editable ? <button type="button" key={item.id} className={`ca-outfit-part ${active === item.id ? 'is-active' : ''}`} style={style} aria-label={`Arrange ${item.name}`} onPointerDown={event => { setActive(item.id); event.currentTarget.setPointerCapture(event.pointerId); drag.current = { id: item.id, x: event.clientX, y: event.clientY, start: position }; }} onPointerMove={event => {
      if (drag.current?.id !== item.id) return;
      const rect = canvas.current.getBoundingClientRect(), before = drag.current;
      change(item.id, { x: clamp(before.start.x + (event.clientX - before.x) / rect.width * 100, position.width), y: clamp(before.start.y + (event.clientY - before.y) / rect.height * 100, position.width) });
    }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onKeyDown={event => {
      const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (!directions[event.key]) return; event.preventDefault(); setActive(item.id); const amount = event.shiftKey ? 5 : 1; change(item.id, { x: clamp(position.x + directions[event.key][0] * amount, position.width), y: clamp(position.y + directions[event.key][1] * amount, position.width) });
    }}><PiecePhoto item={item}/></button> : <div className="ca-outfit-part" key={item.id} style={style}><PiecePhoto item={item}/></div>;
  })}</div>{editable && <div className="ca-layout-controls"><p className="ca-muted">Drag a piece to arrange it. Keyboard arrows work too.</p>{active && <label>Size of {items.find(item => item.id === active)?.name}<input type="range" min="18" max="65" value={positions.find(position => position.id === active)?.width || 33} onChange={event => { const position = positions.find(position => position.id === active); const width = Number(event.target.value); change(active, { width, x: clamp(position.x, width), y: clamp(position.y, width) }); }}/></label>}</div>}</>;
}
