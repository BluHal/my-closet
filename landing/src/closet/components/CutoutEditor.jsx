import { useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { ErrorMessage, useAction } from './Common.jsx';

export default function CutoutEditor({ photo, onSave, onCancel }) {
  const canvas = useRef(null), original = useRef(null), history = useRef([]), drawing = useRef(false), last = useRef(null);
  const [mode, setMode] = useState('erase'), [size, setSize] = useState(28), [ready, setReady] = useState(false), [undoCount, setUndoCount] = useState(0);
  const { busy, error, run, setError } = useAction();
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [source, cutout] = await Promise.all([createImageBitmap(photo.original || photo.blob), createImageBitmap(photo.blob)]);
        if (!active) { source.close(); cutout.close(); return; }
        const factor = Math.min(1, 1536 / Math.max(source.width, source.height));
        const element = canvas.current; element.width = Math.round(source.width * factor); element.height = Math.round(source.height * factor);
        const raw = document.createElement('canvas'); raw.width = element.width; raw.height = element.height;
        raw.getContext('2d').drawImage(source, 0, 0, raw.width, raw.height); original.current = raw;
        const crop = photo.crop;
        element.getContext('2d', { willReadFrequently: true }).drawImage(cutout, crop ? crop.x * element.width : 0, crop ? crop.y * element.height : 0, crop ? crop.width * element.width : element.width, crop ? crop.height * element.height : element.height);
        source.close(); cutout.close(); setReady(true);
      } catch { setError('This photo could not be opened for editing.'); }
    })();
    return () => { active = false; original.current = null; };
  }, [photo, setError]);
  const paint = event => {
    if (!drawing.current || !ready) return;
    const element = canvas.current, rect = element.getBoundingClientRect(), ctx = element.getContext('2d');
    const point = { x: (event.clientX - rect.left) / rect.width * element.width, y: (event.clientY - rect.top) / rect.height * element.height };
    const radius = size / rect.width * element.width / 2;
    const before = last.current || point, steps = Math.max(1, Math.ceil(Math.hypot(point.x - before.x, point.y - before.y) / Math.max(1, radius / 2)));
    for (let step = 1; step <= steps; step++) {
      const x = before.x + (point.x - before.x) * step / steps, y = before.y + (point.y - before.y) * step / steps;
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
      if (mode === 'erase') { ctx.globalCompositeOperation = 'destination-out'; ctx.fill(); }
      else { ctx.clip(); ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(original.current, 0, 0); }
      ctx.restore();
    }
    last.current = point;
  };
  const undo = () => { const image = history.current.pop(); if (image) canvas.current.getContext('2d').putImageData(image, 0, 0); setUndoCount(history.current.length); };
  return <div className="ca-cutout-editor"><p className="ca-sheet-paragraph">Brush over the photo to erase background or restore a detail.</p><div className="ca-brush-tools"><button aria-pressed={mode === 'erase'} onClick={() => setMode('erase')}>Erase</button><button aria-pressed={mode === 'restore'} onClick={() => setMode('restore')}>Restore</button><button disabled={!undoCount} onClick={undo}><Undo2 size={17}/>Undo</button></div><label className="ca-brush-size">Brush size<input type="range" min="6" max="80" value={size} onChange={event => setSize(Number(event.target.value))}/></label><div className="ca-editor-checker"><canvas ref={canvas} aria-label="Photo cutout editor" onPointerDown={event => {
    if (!ready) return; const element = canvas.current; history.current.push(element.getContext('2d').getImageData(0, 0, element.width, element.height)); history.current = history.current.slice(-5); setUndoCount(history.current.length); drawing.current = true; last.current = null; element.setPointerCapture(event.pointerId); paint(event);
  }} onPointerMove={paint} onPointerUp={() => { drawing.current = false; last.current = null; }} onPointerCancel={() => { drawing.current = false; last.current = null; }}/></div><ErrorMessage>{error}</ErrorMessage><div className="ca-form-actions"><button className="ca-text-button" onClick={onCancel}>Cancel</button><button className="ca-primary-button" disabled={!ready || busy} onClick={() => run(async () => { const element = canvas.current, pixels = element.getContext('2d').getImageData(0, 0, element.width, element.height).data;
      let left = element.width, top = element.height, right = -1, bottom = -1;
      for (let y = 0; y < element.height; y++) for (let x = 0; x < element.width; x++) if (pixels[(y * element.width + x) * 4 + 3] > 16) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
      if (right < 0) throw new Error('Keep some of the piece in the photo. Undo the last stroke to bring it back.');
      left = Math.max(0, left - 2); top = Math.max(0, top - 2); right = Math.min(element.width - 1, right + 2); bottom = Math.min(element.height - 1, bottom + 2);
      const trimmed = document.createElement('canvas'); trimmed.width = right - left + 1; trimmed.height = bottom - top + 1;
      trimmed.getContext('2d').drawImage(element, left, top, trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);
      const blob = await new Promise(resolve => trimmed.toBlob(resolve, 'image/png')); if (!blob) throw new Error('The edit could not be saved.');
      await onSave({ blob, trimmed: true, crop: { x: left / element.width, y: top / element.height, width: trimmed.width / element.width, height: trimmed.height / element.height } }); })}>{busy ? 'Saving…' : 'Save cutout'}</button></div></div>;
}
