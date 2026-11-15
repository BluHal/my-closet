import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { copyFile, mkdir } from 'node:fs/promises';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '..');
const transformersRoot = resolve(dirname(require.resolve('@huggingface/transformers')), '..');
const recognitionRequire = createRequire(resolve(transformersRoot, 'package.json'));
const runtimes = [
  ['cutout', resolve(dirname(require.resolve('onnxruntime-web')), '..'), ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']],
  ['recognition', resolve(dirname(recognitionRequire.resolve('onnxruntime-web')), '..'), ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm']],
];
for (const [name, source, files] of runtimes) {
  const destination = resolve(root, 'public/runtime', name);
  await mkdir(destination, { recursive: true });
  for (const file of files) await copyFile(resolve(source, 'dist', file), resolve(destination, file));
}
