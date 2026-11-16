export const MAX_CLOUD_PHOTO_BYTES = 160 * 1024;

// Only the cloud copy is compressed; the on-device original stays untouched.
export async function compressPhoto(blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    let edge = Math.min(1280, Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < 6; attempt++) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('This browser could not prepare the photo.');
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const result = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', Math.max(.5, .8 - attempt * .06)));
      if (!result) throw new Error('This photo could not be compressed. Try JPEG or PNG.');
      if (result.size <= MAX_CLOUD_PHOTO_BYTES) return result;
      edge *= .8;
    }
    throw new Error('This photo is too large to sync. Choose a smaller image.');
  } finally { bitmap.close(); }
}

export async function photoDigest(blob) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map(value => value.toString(16).padStart(2, '0')).join('');
}
