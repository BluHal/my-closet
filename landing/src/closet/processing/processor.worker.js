import * as ort from 'onnxruntime-web/wasm';

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = `${self.location.origin}/runtime/cutout/`;
let cutoutSession;
let classifier;
const labels = [
  ['a t-shirt', 'tops', 'T-shirt'], ['a button-up shirt', 'tops', 'Shirt'], ['a blouse', 'tops', 'Blouse'], ['a knitted sweater', 'tops', 'Knitwear'], ['a sleeveless top', 'tops', 'Sleeveless'],
  ['a coat', 'outerwear', 'Coat'], ['a denim jacket', 'outerwear', 'Denim jacket'], ['a casual jacket', 'outerwear', 'Jacket'], ['a blazer', 'outerwear', 'Blazer'], ['a cardigan', 'outerwear', 'Cardigan'],
  ['a pair of jeans', 'bottoms', 'Jeans'], ['a pair of trousers', 'bottoms', 'Trousers'], ['a skirt', 'bottoms', 'Skirt'], ['a pair of shorts', 'bottoms', 'Shorts'],
  ['a dress', 'one-pieces', 'Dress'], ['a jumpsuit', 'one-pieces', 'Jumpsuit'],
  ['a pair of sneakers', 'shoes', 'Sneakers'], ['a pair of boots', 'shoes', 'Boots'], ['a pair of sandals', 'shoes', 'Sandals'], ['a pair of loafers', 'shoes', 'Loafers'], ['a pair of high heels', 'shoes', 'Heels'],
  ['a handbag or tote bag', 'bags', 'Bag'], ['a backpack', 'bags', 'Backpack'],
  ['a belt', 'accessories', 'Belt'], ['a scarf', 'accessories', 'Scarf'], ['a hat', 'accessories', 'Hat'], ['jewelry', 'accessories', 'Jewelry'], ['sunglasses', 'accessories', 'Sunglasses'],
  ['a person wearing several clothes', 'uncategorized', 'Clothing photo'], ['a table or chair', 'uncategorized', 'New piece'], ['a plate of food', 'uncategorized', 'New piece'], ['an outdoor landscape', 'uncategorized', 'New piece'],
];
function progress(id, phase, percent) { self.postMessage({ id, progress: { phase, percent } }); }
async function bitmap(blob) {
  if (!self.OffscreenCanvas || !self.createImageBitmap) throw new Error('Photo processing is not supported by this browser. Keep the original photo or use a newer browser.');
  try { return await createImageBitmap(blob); } catch { throw new Error('This photo could not be opened. Try a JPEG, PNG, or WebP photo.'); }
}
async function removeBackground(blob, id) {
  progress(id, 'Loading the cutout model', 5);
  if (!cutoutSession) cutoutSession = await ort.InferenceSession.create(`${self.location.origin}/models/u2netp.onnx`, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  const image = await bitmap(blob);
  const canvas = new OffscreenCanvas(320, 320);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 320, 320); ctx.drawImage(image, 0, 0, 320, 320);
  const pixels = ctx.getImageData(0, 0, 320, 320).data;
  const values = new Float32Array(3 * 320 * 320);
  const mean = [.485, .456, .406], std = [.229, .224, .225];
  let maximum = 1;
  for (let i = 0; i < pixels.length; i += 4) maximum = Math.max(maximum, pixels[i], pixels[i + 1], pixels[i + 2]);
  for (let i = 0; i < 320 * 320; i++) for (let channel = 0; channel < 3; channel++) values[channel * 320 * 320 + i] = (pixels[i * 4 + channel] / maximum - mean[channel]) / std[channel];
  progress(id, 'Removing the background', 30);
  const outputs = await cutoutSession.run({ [cutoutSession.inputNames[0]]: new ort.Tensor('float32', values, [1, 3, 320, 320]) });
  const mask = outputs[cutoutSession.outputNames[0]].data;
  let low = Infinity, high = -Infinity;
  for (const value of mask) { low = Math.min(low, value); high = Math.max(high, value); }
  if (high - low < .00001) { image.close(); throw new Error('A clear foreground could not be found. Keep the original or try a simpler background.'); }
  const rgba = new Uint8ClampedArray(320 * 320 * 4);
  let foreground = 0;
  for (let i = 0; i < mask.length; i++) {
    const alpha = Math.round((mask[i] - low) / (high - low) * 255);
    rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = 255; rgba[i * 4 + 3] = alpha;
    if (alpha > 128) foreground++;
  }
  if (foreground < 300) { image.close(); throw new Error('The cutout looks empty. Keep the original or retry with another photo.'); }
  ctx.putImageData(new ImageData(rgba, 320, 320), 0, 0);
  const scale = Math.min(1, 2048 / Math.max(image.width, image.height));
  const output = new OffscreenCanvas(Math.round(image.width * scale), Math.round(image.height * scale));
  const out = output.getContext('2d');
  out.drawImage(image, 0, 0, output.width, output.height); out.globalCompositeOperation = 'destination-in'; out.drawImage(canvas, 0, 0, output.width, output.height);
  image.close();
  progress(id, 'Saving the cutout', 95);
  let left = 319, top = 319, right = 0, bottom = 0;
  for (let y = 0; y < 320; y++) for (let x = 0; x < 320; x++) if (rgba[(y * 320 + x) * 4 + 3] > 48) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  left = Math.max(0, left - 3); top = Math.max(0, top - 3); right = Math.min(319, right + 3); bottom = Math.min(319, bottom + 3);
  const x = Math.floor(left / 320 * output.width), y = Math.floor(top / 320 * output.height);
  const width = Math.max(1, Math.ceil((right - left + 1) / 320 * output.width)), height = Math.max(1, Math.ceil((bottom - top + 1) / 320 * output.height));
  const trimmed = new OffscreenCanvas(width, height); trimmed.getContext('2d').drawImage(output, x, y, width, height, 0, 0, width, height);
  return { blob: await trimmed.convertToBlob({ type: 'image/png' }), trimmed: true, crop: { x: x / output.width, y: y / output.height, width: width / output.width, height: height / output.height } };
}
async function dominantColor(blob) {
  const image = await bitmap(blob); const canvas = new OffscreenCanvas(48, 48); const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, 48, 48); image.close();
  const data = ctx.getImageData(0, 0, 48, 48).data, counts = new Map();
  const colors = [['Black', [32, 31, 30]], ['White', [239, 237, 230]], ['Cream', [218, 208, 181]], ['Gray', [135, 135, 133]], ['Navy', [35, 48, 73]], ['Blue', [75, 111, 153]], ['Brown', [111, 75, 48]], ['Olive', [104, 112, 67]], ['Green', [59, 120, 75]], ['Rust', [159, 74, 43]], ['Red', [180, 46, 49]], ['Pink', [208, 140, 158]], ['Purple', [123, 83, 145]], ['Yellow', [216, 183, 61]], ['Orange', [220, 126, 49]]];
  for (let y = 8; y < 40; y++) for (let x = 8; x < 40; x++) {
    const i = (y * 48 + x) * 4; if (data[i + 3] < 160) continue;
    const best = colors.reduce((a, color) => { const distance = color[1].reduce((sum, channel, n) => sum + (channel - data[i + n]) ** 2, 0); return distance < a.distance ? { label: color[0], distance } : a; }, { distance: Infinity });
    counts.set(best.label, (counts.get(best.label) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}
async function categorize(blob, id) {
  progress(id, 'Loading recognition model · first download about 155 MB', 2);
  if (!classifier) {
    const { pipeline, env } = await import('@huggingface/transformers');
    env.allowLocalModels = false;
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.wasmPaths = `${self.location.origin}/runtime/recognition/`;
    classifier = await pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', { device: 'wasm', dtype: 'q8', progress_callback: event => {
      if (event.status === 'progress') progress(id, 'Downloading recognition model', Math.min(75, Math.round(event.progress * .75)));
    } });
  }
  progress(id, 'Recognizing this piece', 80);
  const image = await bitmap(blob), preview = new OffscreenCanvas(512, 512), ctx = preview.getContext('2d');
  ctx.fillStyle = '#f8f6f0'; ctx.fillRect(0, 0, 512, 512);
  const factor = 470 / Math.max(image.width, image.height);
  ctx.drawImage(image, (512 - image.width * factor) / 2, (512 - image.height * factor) / 2, image.width * factor, image.height * factor); image.close();
  const url = URL.createObjectURL(await preview.convertToBlob({ type: 'image/jpeg', quality: .92 }));
  let scores;
  try { scores = await classifier(url, labels.map(label => label[0]), { hypothesis_template: 'a photo of {}' }); }
  finally { URL.revokeObjectURL(url); }
  const totals = new Map();
  for (const score of scores) { const section = labels.find(label => label[0] === score.label)[1]; totals.set(section, (totals.get(section) || 0) + score.score); }
  const ranked = [...totals].sort((a, b) => b[1] - a[1]);
  const bestType = scores.find(score => labels.find(label => label[0] === score.label)[1] === ranked[0][0]);
  const winner = labels.find(label => label[0] === bestType.label);
  const needsReview = winner[1] === 'uncategorized' || ranked[0][1] < .45 || ranked[0][1] < ranked[1][1] * 1.35;
  return { suggestion: { name: winner[2], section: needsReview ? 'uncategorized' : winner[1], tags: winner[1] === 'uncategorized' ? [] : [winner[2]], color: await dominantColor(blob), needsReview, score: scores[0].score } };
}
self.onmessage = async event => {
  const { id, task, blob } = event.data;
  try {
    const result = task === 'cutout' ? await removeBackground(blob, id) : await categorize(blob, id);
    self.postMessage({ id, result });
  } catch (error) {
    console.warn('On-device photo processing:', error);
    const message = /backend|fetch|wasm|network|imported module/i.test(error.message || '')
      ? 'The on-device model could not load. Check your connection and retry. Your original photo is saved.'
      : /memory|out of bounds/i.test(error.message || '')
      ? 'This device could not finish the model. Pause processing and keep the original, or try again on a computer.'
      : error.message || 'Photo processing stopped. You can retry or keep the original.';
    self.postMessage({ id, error: message });
  }
};
