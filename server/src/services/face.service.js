import { config } from '../config.js';

const { faceDescriptorLength: DIM, faceMatchThreshold } = config;

/** Validates a raw descriptor coming off the wire. */
export function parseDescriptor(input) {
  if (!Array.isArray(input) || input.length !== DIM) return null;
  const out = new Array(DIM);
  for (let i = 0; i < DIM; i += 1) {
    const v = Number(input[i]);
    if (!Number.isFinite(v) || Math.abs(v) > 10) return null;
    out[i] = v;
  }
  return normalise(out);
}

/** L2-normalise so cosine similarity is a plain dot product. */
export function normalise(vec) {
  let sum = 0;
  for (const v of vec) sum += v * v;
  const norm = Math.sqrt(sum);
  if (!norm) return null;
  return vec.map((v) => v / norm);
}

/** Mean of several samples, re-normalised. Averaging cancels per-frame noise. */
export function averageDescriptors(list) {
  const acc = new Array(DIM).fill(0);
  for (const d of list) for (let i = 0; i < DIM; i += 1) acc[i] += d[i];
  return normalise(acc.map((v) => v / list.length));
}

/** Cosine similarity of two unit vectors, in [-1, 1]. */
export function similarity(a, b) {
  let dot = 0;
  for (let i = 0; i < DIM; i += 1) dot += a[i] * b[i];
  return dot;
}

/** Similarity as a 0..100 display number. Never inflated: it is the raw score. */
export function similarityPercent(score) {
  return Math.round(Math.max(0, Math.min(1, score)) * 100);
}

export function isMatch(score, threshold = faceMatchThreshold) {
  return score >= threshold;
}
