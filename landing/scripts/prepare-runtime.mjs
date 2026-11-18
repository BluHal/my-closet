import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { copyFile, mkdir } from 'node:fs/promises';

const require = createRequire(import.meta.url);
const source = resolve(dirname(require.resolve('onnxruntime-web')), '../dist');
const destination = resolve(import.meta.dirname, '../public/runtime/cutout');
await mkdir(destination, { recursive: true });
for (const file of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) {
  await copyFile(resolve(source, file), resolve(destination, file));
}
