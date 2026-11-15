import { prepareBackup } from './backup-codec.js';
export { mergeBackup } from './backup-codec.js';
const MAX_BYTES = 512 * 1024 * 1024;
function workerTask(task, payload) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./backup.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = event => { worker.terminate(); event.data.error ? reject(new Error(event.data.error)) : resolve(event.data.result); };
    worker.onerror = () => { worker.terminate(); reject(new Error('The backup could not be processed on this device.')); };
    const buffers = task === 'encode' ? Object.values(payload).map(file => file.buffer) : [payload.buffer];
    try { worker.postMessage({ task, payload }, [...new Set(buffers)]); }
    catch (error) { worker.terminate(); reject(error); }
  });
}
export const createBackupBlob = async snapshot => new Blob([await workerTask('encode', await prepareBackup(snapshot))], { type: 'application/zip' });
export const inspectBackupFile = async file => {
  if (file.size > MAX_BYTES) throw new Error('Choose a My Closet backup smaller than 512 MB.');
  return workerTask('decode', new Uint8Array(await file.arrayBuffer()));
};
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
