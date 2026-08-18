// Downloads the face-api weights into client/public/models so inference is
// fully local and the app works offline after first load.
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = 'https://raw.githubusercontent.com/vladmandic/face-api/master/model';
const OUT = fileURLToPath(new URL('../client/public/models/', import.meta.url));

const FILES = [
  'tiny_face_detector_model-weights_manifest.json',
  'tiny_face_detector_model.bin',
  'face_landmark_68_model-weights_manifest.json',
  'face_landmark_68_model.bin',
  'face_recognition_model-weights_manifest.json',
  'face_recognition_model.bin',
];

await mkdir(OUT, { recursive: true });

for (const file of FILES) {
  const target = OUT + file;
  const existing = await stat(target).catch(() => null);
  if (existing?.size) {
    console.log(`skip  ${file} (${(existing.size / 1024).toFixed(0)} KB)`);
    continue;
  }
  const res = await fetch(`${BASE}/${file}`);
  if (!res.ok) throw new Error(`${file}: ${res.status} ${res.statusText}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(target, buf);
  console.log(`saved ${file} (${(buf.length / 1024).toFixed(0)} KB)`);
}
console.log('face models ready in client/public/models');
