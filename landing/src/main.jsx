import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './base.css';

const Page = window.location.pathname.startsWith('/app')
  ? lazy(() => import('./closet/cloud/AccountApp.jsx'))
  : lazy(() => import('./App.jsx'));

createRoot(document.getElementById('root')).render(<Suspense fallback={<div className="opening-closet" role="status">Opening your wardrobe…</div>}><Page/></Suspense>);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {}));
}
