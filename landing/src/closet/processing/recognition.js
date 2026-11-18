import { garments } from './garments.js';

export function matchGarment(image, vectors) {
  if (vectors.length !== garments.length * image.length) throw new Error('Recognition labels could not be loaded.');
  const norm = Math.hypot(...image);
  const ranked = garments.map(([section, name], index) => {
    let dot = 0;
    for (let i = 0; i < image.length; i++) dot += image[i] * vectors[index * image.length + i];
    return { section, name, similarity: norm ? dot / norm : 0 };
  }).sort((a, b) => b.similarity - a.similarity);
  const best = ranked[0];
  const rival = ranked.find(candidate => candidate.section !== best.section);
  // Compare the strongest individual matches across sections. Extra garment
  // names in a section must not accumulate votes for that section.
  const needsReview = best.section === 'uncategorized' || best.similarity < .18 || best.similarity - rival.similarity < .012;
  const score = 1 / ranked.reduce((sum, item) => sum + Math.exp(100 * (item.similarity - best.similarity)), 0);
  return { section: needsReview ? 'uncategorized' : best.section, name: needsReview ? 'New piece' : best.name, tags: needsReview ? [] : [best.name], needsReview, score };
}
