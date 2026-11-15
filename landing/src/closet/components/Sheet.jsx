import { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Sheet({ title, children, onClose, className = '' }) {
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

