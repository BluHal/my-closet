import { useEffect, useRef, useState } from 'react';
import { commit, getRecord, readAll, mutatePiece } from '../storage.js';
import { normalizePiece } from '../domain.js';
import { processPhoto, cancelProcessing } from './engine.js';

export default function useProcessing(data, reload, hold = false) {
  const running = useRef(false), alive = useRef(true), paused = useRef(true);
  const lastPhoto = useRef(null);
  const [progress, setProgress] = useState(null);
  paused.current = (data?.preferences.queuePaused ?? true) || hold;
  useEffect(() => { alive.current = true; return () => { alive.current = false; cancelProcessing(); }; }, []);
  useEffect(() => { if (paused.current) cancelProcessing(); }, [data?.preferences.queuePaused, hold]);
  useEffect(() => {
    if (!data || running.current || paused.current) return;
    const queued = data.jobs.filter(job => job.state === 'queued').sort((a, b) => a.createdAt - b.createdAt);
    const first = queued.find(job => job.photoId === lastPhoto.current) || queued[0];
    if (!first) return;
    // Finish the oldest photo before starting background removal on later ones.
    const next = queued.find(job => job.photoId === first.photoId && job.pieceId === first.pieceId && job.task === 'cutout') || first;
    lastPhoto.current = next.photoId;
    running.current = true;
    (async () => {
      try {
        await commit({ put: { jobs: [{ ...next, state: 'processing', error: '' }] } });
        const piece = await getRecord('pieces', next.pieceId);
        const photo = piece?.photos?.find(photo => photo.id === next.photoId);
        if (!photo?.blob) { await commit({ remove: { jobs: [next.id] } }); return; }
        setProgress({ id: next.id, pieceId: piece.id, phase: 'Starting', percent: 0 });
        if (paused.current) throw new DOMException('Processing paused.', 'AbortError');
        const result = await processPhoto(next.task, next.task === 'cutout' ? photo.original || photo.blob : photo.blob, value => { if (alive.current) setProgress({ id: next.id, pieceId: piece.id, ...value }); });
        await mutatePiece(piece.id, fresh => {
          if (!fresh.photos.some(photo => photo.id === next.photoId)) return fresh;
          let updated = normalizePiece(fresh);
          if (result.blob) updated = normalizePiece({ ...updated, photos: updated.photos.map(photo => photo.id === next.photoId ? { ...photo, blob: result.blob, cutout: true, trimmed: Boolean(result.trimmed), crop: result.crop || null, updatedAt: Date.now() } : photo), updatedAt: Date.now() });
          if (result.suggestion) {
            const suggestion = result.suggestion;
            updated = { ...updated, suggestion, needsReview: suggestion.needsReview, updatedAt: Date.now() };
            for (const field of ['name', 'color', 'section']) if (!fresh.manual?.[field]) updated[field] = suggestion[field];
            if (!fresh.manual?.tags) updated.tags = [...new Set([...updated.tags, ...suggestion.tags])];
          }
          return updated;
        }, { ...next, state: 'done', finishedAt: Date.now(), error: '' });
      } catch (error) {
        await commit({ put: { jobs: [{ ...next, state: error.name === 'AbortError' ? 'queued' : 'error', error: error.name === 'AbortError' ? '' : error.message }] } }).catch(() => {});
      } finally {
        running.current = false;
        if (alive.current) { setProgress(null); await reload(); }
      }
    })();
  }, [data, reload, hold]);
  return progress;
}
export async function recoverQueue() {
  const jobs = await readAll('jobs');
  const interrupted = jobs.filter(job => job.state === 'processing');
  if (interrupted.length) await commit({ put: { jobs: interrupted.map(job => ({ ...job, state: 'queued' })) } });
}
