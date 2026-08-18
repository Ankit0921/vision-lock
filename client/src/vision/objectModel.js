// COCO-SSD is pretrained on the 80 COCO classes. No custom training: a model trained
// here on a handful of webcam frames would be worse at every one of them.
// TensorFlow is imported dynamically so pages that never open a camera never download it.
export const OBJECT_CLASSES = 80;

const cache = new Map();
let backendName = '';
let runtime = null;

async function ensureRuntime() {
  if (!runtime) {
    runtime = (async () => {
      const [tf, cocoSsd] = await Promise.all([
        import('@tensorflow/tfjs'),
        import('@tensorflow-models/coco-ssd'),
      ]);
      try {
        await tf.setBackend('webgl');
      } catch {
        await tf.setBackend('cpu');
      }
      await tf.ready();
      backendName = tf.getBackend();
      return { tf, cocoSsd };
    })();
  }
  return runtime;
}

/**
 * base: 'lite_mobilenet_v2' (fast) | 'mobilenet_v2' (accurate)
 * Loaded once per base and reused for the life of the tab.
 */
export async function loadObjectModel(base = 'lite_mobilenet_v2') {
  const { cocoSsd } = await ensureRuntime();
  if (!cache.has(base)) cache.set(base, cocoSsd.load({ base }));
  return cache.get(base);
}

export const activeBackend = () => backendName;
