// Manual browser fixture: npm run dev, then /tests/fixtures/wardrobe-media.html.
// It uses the real rack component without reading or changing the user's wardrobe.
import { createRoot } from 'react-dom/client';
import { Compartment } from '../../src/closet/components/Wardrobe.jsx';
import { normalizePiece } from '../../src/closet/domain.js';
import garmentUrl from '../../../design/test-fixtures/CC0-test-tshirt.jpg';
import '../../src/base.css';
import '../../src/closet/closet.css';
import '../../src/closet/features.css';

const garment = await (await fetch(garmentUrl)).blob();
const wide = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="800" height="240" viewBox="0 0 800 240"><path d="M60 180h630q60 0 60-40v-30H430L270 35H110v85H60Z" fill="#b58452" stroke="#76583d" stroke-width="8"/><path d="M60 180h630q50 0 60-25v40H60Z" fill="#f5ead6"/></svg>'], { type: 'image/svg+xml' });
const items = [
  { id: 'portrait-a', name: 'Portrait photo', color: 'Burgundy', photo: { kind: 'file', blob: garment } },
  { id: 'portrait-b', name: 'Another portrait', color: 'Burgundy', photo: { kind: 'file', blob: garment } },
  { id: 'sample', name: 'Floral piece', color: 'Multicolor', photo: { kind: 'atlas', index: 11 } },
  { id: 'wide', name: 'Wide photo', color: 'Tan', photo: { kind: 'file', blob: wide } },
].map(item => normalizePiece({ ...item, section: 'uncategorized', tags: [] }));
const onOpen = () => {};
createRoot(document.getElementById('root')).render(<div className="closet-app"><main className="ca-main"><h1>Mixed photo check</h1><p>Portrait uploads, a sample cutout, and a wide image.</p><div className="ca-wardrobe" style={{ marginTop: 20 }}><div className="ca-category-stack">{[null, true, false].map(hanging => <Compartment key={String(hanging)} section={{ id: `fixture-${hanging}`, name: hanging === null ? 'Uncategorized' : hanging ? 'Clothes' : 'Objects', hanging }} items={items} preview onSection={onOpen} onOpen={onOpen}/>)}</div></div></main></div>);
