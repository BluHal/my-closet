import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
export default function closetPWA() {
  let publicDir;
  return {
    configResolved(config) { publicDir = config.publicDir; },
    name: 'my-closet-offline', enforce: 'post',
    async generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter(name => /\.(js|css)$/.test(name) && !name.includes('.worker-'));
      const hash = createHash('sha256');
      for (const name of Object.keys(bundle).sort()) {
        const entry = bundle[name];
        hash.update(name).update('\0').update(entry.type === 'chunk' ? entry.code : entry.source).update('\0');
      }
      // Public assets retain their names between builds, so fingerprint their bytes too.
      const fingerprint = async (directory, prefix = '') => {
        for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
          const name = `${prefix}${entry.name}`, path = join(directory, entry.name);
          if (entry.isDirectory()) await fingerprint(path, `${name}/`);
          else if (entry.isFile()) hash.update(name).update('\0').update(await readFile(path)).update('\0');
        }
      };
      if (publicDir) await fingerprint(publicDir);
      const version = hash.digest('hex').slice(0, 12);
      const urls = ['/app/index.html', '/', '/manifest.webmanifest', '/icon.svg', '/icon-180.png', '/icon-192.png', '/icon-512.png', '/assets/closet-flatlay-atlas-v1.webp', ...files.map(file => `/${file}`)];
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `
const CACHE = 'my-closet-${version}';
const CORE = ${JSON.stringify(urls)};
self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('my-closet-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.headers.has('range')) return;
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && ['/src/', '/@vite/', '/@react-refresh', '/node_modules/'].some(prefix => url.pathname.startsWith(prefix))) return;
  if (url.origin !== self.location.origin && !['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)) return;
  // Precached public files are identical across Origin variants (e.g. module requests).
  const matchCached = request => caches.open(CACHE).then(cache => cache.match(request, { ignoreVary: url.origin === self.location.origin && CORE.includes(url.pathname) }));
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(response => {
      if (response.ok) { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request, copy))); }
      return response;
    }).catch(async () => (await matchCached(event.request)) || (await caches.open(CACHE)).match('/app/index.html')));
    return;
  }
  event.respondWith(matchCached(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (response.ok || response.type === 'opaque') { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request, copy))); }
    return response;
  })));
});
` });
    },
  };
}
