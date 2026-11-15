let worker, pending, counter = 0;
export function processPhoto(task, blob, onProgress) {
  if (pending) return Promise.reject(new Error('A photo is already being processed.'));
  worker ||= new Worker(new URL('./processor.worker.js', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    const id = ++counter;
    pending = { resolve, reject };
    worker.onmessage = event => {
      if (event.data.id !== id) return;
      if (event.data.progress) return onProgress?.(event.data.progress);
      pending = null;
      event.data.error ? reject(new Error(event.data.error)) : resolve(event.data.result);
    };
    worker.onerror = event => { pending = null; worker?.terminate(); worker = null; reject(new Error(event.message || 'This device could not process the photo. Retry or keep the original.')); };
    try { worker.postMessage({ id, task, blob }); }
    catch (error) { pending = null; worker.terminate(); worker = null; reject(error); }
  });
}
export function cancelProcessing() {
  worker?.terminate(); worker = null;
  pending?.reject(new DOMException('Processing paused.', 'AbortError')); pending = null;
}
