import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import closetPWA from '../pwa-plugin.js';

async function generate(publicDir, bundle) {
  const plugin = closetPWA();
  plugin.configResolved?.({ publicDir });
  let source;
  await plugin.generateBundle.call({ emitFile: file => { source = file.source; } }, {}, bundle);
  return source;
}
test('offline cache changes for HTML and public asset changes, and is deterministic', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'closet-pwa-'));
  try {
    await mkdir(join(dir, 'assets'));
    await writeFile(join(dir, 'assets', 'photo.webp'), 'first');
    const bundle = { 'app.js': { type: 'chunk', code: 'export default 1' }, 'app/index.html': { type: 'asset', source: '<title>First</title>' } };
    const initial = await generate(dir, bundle);
    assert.equal(await generate(dir, bundle), initial);
    await writeFile(join(dir, 'assets', 'photo.webp'), 'second');
    assert.notEqual(await generate(dir, bundle), initial);
    const beforeHTML = await generate(dir, bundle);
    bundle['app/index.html'].source = '<title>Second</title>';
    assert.notEqual(await generate(dir, bundle), beforeHTML);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
