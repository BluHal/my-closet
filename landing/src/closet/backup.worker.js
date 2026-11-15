import { encodeBackup, decodeBackup } from './backup-codec.js';
self.onmessage = event => {
  try { const result = event.data.task === 'encode' ? encodeBackup(event.data.payload) : decodeBackup(event.data.payload); self.postMessage({ result }, result instanceof Uint8Array ? [result.buffer] : []); }
  catch (error) { self.postMessage({ error: error.message }); }
};
