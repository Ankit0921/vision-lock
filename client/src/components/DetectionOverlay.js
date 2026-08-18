// Canvas drawing for the live feed. Kept out of React: boxes redraw every animation
// frame and re-rendering a component that often would cost far more than it is worth.

const COLORS = ['#39ffc2', '#ffd166', '#7aa2ff', '#ff7ab6', '#b0ff5c', '#ffa25c'];
const colorFor = (label) => {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) hash = (hash * 31 + label.charCodeAt(i)) % 997;
  return COLORS[hash % COLORS.length];
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawDetections(ctx, detections, { width, height }) {
  ctx.clearRect(0, 0, width, height);
  const scale = Math.max(1, width / 640);
  ctx.lineWidth = 2 * scale;
  ctx.font = `600 ${13 * scale}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textBaseline = 'middle';

  for (const { label, score, bbox } of detections) {
    const [x, y, w, h] = bbox;
    const color = colorFor(label);

    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 * scale;
    roundRect(ctx, x, y, w, h, 8 * scale);
    ctx.stroke();
    ctx.shadowBlur = 0;

    const text = `${label.toUpperCase()}  ${Math.round(score * 100)}%`;
    const padding = 8 * scale;
    const textWidth = ctx.measureText(text).width;
    const boxHeight = 24 * scale;
    const labelY = y > boxHeight + 4 ? y - boxHeight - 4 * scale : y + 4 * scale;

    ctx.fillStyle = 'rgba(6, 10, 14, 0.82)';
    roundRect(ctx, x, labelY, textWidth + padding * 2, boxHeight, 6 * scale);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1 * scale;
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.fillText(text, x + padding, labelY + boxHeight / 2);
    ctx.lineWidth = 2 * scale;
  }
}

export function drawFaceBox(ctx, box, { width, height, color = '#39ffc2', label = '' }) {
  ctx.clearRect(0, 0, width, height);
  if (!box) return;
  const scale = Math.max(1, width / 640);
  const corner = Math.min(box.width, box.height) * 0.22;

  ctx.strokeStyle = color;
  ctx.lineWidth = 3 * scale;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14 * scale;
  // corner brackets read as a scanner, a full rectangle reads as a photo crop
  const marks = [
    [box.x, box.y, 1, 1], [box.x + box.width, box.y, -1, 1],
    [box.x, box.y + box.height, 1, -1], [box.x + box.width, box.y + box.height, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of marks) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * corner, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * corner);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  if (label) {
    ctx.font = `600 ${13 * scale}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textBaseline = 'middle';
    const padding = 8 * scale;
    const textWidth = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(6, 10, 14, 0.82)';
    ctx.beginPath();
    ctx.roundRect(box.x, box.y + box.height + 6 * scale, textWidth + padding * 2, 24 * scale, 6 * scale);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillText(label, box.x + padding, box.y + box.height + 18 * scale);
  }
}
