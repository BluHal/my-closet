import test from 'node:test';
import assert from 'node:assert/strict';
import { processPhoto, cancelProcessing } from '../src/closet/processing/engine.js';

test('a failed worker submission releases the queue so the next photo can run', async () => {
  const previous = globalThis.Worker;
  let fail = true, terminations = 0;
  globalThis.Worker = class {
    postMessage({ id }) {
      if (fail) { fail = false; throw new DOMException('Cannot send photo', 'DataCloneError'); }
      queueMicrotask(() => this.onmessage({ data: { id, result: { ok: true } } }));
    }
    terminate() { terminations++; }
  };
  try {
    await assert.rejects(processPhoto('cutout', new Blob()), { name: 'DataCloneError' });
    assert.deepEqual(await processPhoto('cutout', new Blob()), { ok: true });
    assert.equal(terminations, 1);
  } finally { cancelProcessing(); globalThis.Worker = previous; }
});

test('garment vectors match the catalogue and ambiguous sections require review', async () => {
  const { readFile } = await import('node:fs/promises');
  const { garments } = await import('../src/closet/processing/garments.js');
  const { matchGarment } = await import('../src/closet/processing/recognition.js');
  const file = await readFile(new URL('../src/closet/processing/garments.f32', import.meta.url));
  const vectors = new Float32Array(file.buffer, file.byteOffset, file.length / 4);
  assert.equal(vectors.length, garments.length * 512);
  for (let i = 0; i < garments.length; i++) {
    const row = vectors.subarray(i * 512, (i + 1) * 512);
    assert.ok(Math.abs(Math.hypot(...row) - 1) < .00001);
    assert.equal(matchGarment(row, vectors).section, garments[i][0]);
  }
  const empty = matchGarment(new Float32Array(512), vectors);
  assert.equal(empty.needsReview, true);
  assert.deepEqual(empty.tags, []);

  const scores = Float32Array.from(garments, ([section]) => section === 'tops' ? .50 : section === 'shoes' ? .505 : 0);
  assert.equal(matchGarment([1], scores).section, 'uncategorized');
  scores[garments.findIndex(([section]) => section === 'shoes')] = .6;
  assert.equal(matchGarment([1], scores).section, 'shoes');
});
