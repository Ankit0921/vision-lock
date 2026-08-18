// Enrolment quality gate. A template built from a bad frame fails forever after,
// so a capture is refused unless the face is single, close, centred and sharp.
export const QUALITY = {
  minScore: 0.7,
  minWidthRatio: 0.22, // face box width vs frame width
  maxWidthRatio: 0.85,
  maxOffCentre: 0.22, // centre drift as a fraction of frame size
  minBrightness: 40,
  maxBrightness: 225,
  minSharpness: 8, // mean absolute laplacian of the face crop
};

export function checkFraming(faces, frameWidth, frameHeight) {
  if (!faces.length) return { ok: false, code: 'no_face', message: 'No face detected. Look at the camera.' };
  if (faces.length > 1) {
    return { ok: false, code: 'multiple_faces', message: `${faces.length} faces in frame. Enrol alone.` };
  }
  const face = faces[0];
  const box = face.box || face.detection?.box;
  const score = face.score ?? face.detection?.score ?? 1;
  if (score < QUALITY.minScore) {
    return { ok: false, code: 'low_confidence', message: 'Face unclear. Improve the lighting.' };
  }

  const widthRatio = box.width / frameWidth;
  if (widthRatio < QUALITY.minWidthRatio) {
    return { ok: false, code: 'too_far', message: 'Too far away. Move closer.' };
  }
  if (widthRatio > QUALITY.maxWidthRatio) {
    return { ok: false, code: 'too_close', message: 'Too close. Move back a little.' };
  }

  const dx = Math.abs(box.x + box.width / 2 - frameWidth / 2) / frameWidth;
  const dy = Math.abs(box.y + box.height / 2 - frameHeight / 2) / frameHeight;
  if (dx > QUALITY.maxOffCentre || dy > QUALITY.maxOffCentre) {
    return { ok: false, code: 'off_centre', message: 'Centre your face in the frame.' };
  }
  return { ok: true, code: 'ok', message: 'Hold still', box };
}

/** Brightness and sharpness of the face crop, straight off a 2D canvas. */
export function checkImageQuality(video, box) {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, box.x, box.y, box.width, box.height, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const grey = new Float32Array(size * size);
  let sum = 0;
  for (let i = 0; i < grey.length; i += 1) {
    const p = i * 4;
    grey[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    sum += grey[i];
  }
  const brightness = sum / grey.length;
  if (brightness < QUALITY.minBrightness) {
    return { ok: false, code: 'too_dark', message: 'Too dark. Find more light.' };
  }
  if (brightness > QUALITY.maxBrightness) {
    return { ok: false, code: 'too_bright', message: 'Overexposed. Reduce the backlight.' };
  }

  // 4-neighbour laplacian; a blurred frame has almost no high-frequency energy
  let edge = 0;
  let count = 0;
  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      const i = y * size + x;
      edge += Math.abs(4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - size] - grey[i + size]);
      count += 1;
    }
  }
  const sharpness = edge / count;
  if (sharpness < QUALITY.minSharpness) {
    return { ok: false, code: 'blurry', message: 'Image is blurry. Hold the camera steady.' };
  }
  return { ok: true, code: 'ok', message: 'Good', brightness, sharpness };
}
