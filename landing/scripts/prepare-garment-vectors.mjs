// Run after changing the prompts or model. An optional local model directory
// allows regeneration from a previously downloaded copy of the pinned revision.
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers';
import { writeFile } from 'node:fs/promises';
import { garments, modelId, revision } from '../src/closet/processing/garments.js';

const source = process.argv[2] || modelId;
const tokenizer = await AutoTokenizer.from_pretrained(source, { revision });
const encoder = await CLIPTextModelWithProjection.from_pretrained(source, { revision, dtype: 'q8' });
const vectors = [];
for (const [, , ...descriptions] of garments) {
  const prompts = descriptions.flatMap(description => [description, `a photo of ${description}`]);
  const inputs = tokenizer(prompts, { padding: 'max_length', truncation: true });
  const { text_embeds } = await encoder(inputs);
  const vector = text_embeds.normalize().mean(0).normalize(2, 0);
  vectors.push(...vector.data);
}
await writeFile(new URL('../src/closet/processing/garments.f32', import.meta.url), new Uint8Array(Float32Array.from(vectors).buffer));
await encoder.dispose();
