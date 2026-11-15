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
