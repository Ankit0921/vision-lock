const MODEL_URL = '/models';
let loading = null;
let detectorOptions = null;
let faceapi = null;

/** Loads detector, landmark and recognition weights once, from our own origin. */
export async function loadFaceModels() {
  if (!loading) {
    loading = (async () => {
      const lib = await import('@vladmandic/face-api');
      await lib.tf.setBackend('webgl').catch(() => lib.tf.setBackend('cpu'));
      await lib.tf.ready();
      await Promise.all([
        lib.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        lib.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        lib.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      detectorOptions = new lib.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
      faceapi = lib;
      return lib;
    })();
  }
  return loading;
}

/**
 * FACE DETECTION only: where are the faces in this frame.
 * Returns every face, so callers can reject frames holding more than one.
 */
export async function detectFaces(input) {
  const lib = await loadFaceModels();
  return lib.detectAllFaces(input, detectorOptions);
}

/**
 * FACE EMBEDDING: detect the single largest face, align it on 68 landmarks and return
 * its 128-D descriptor. The descriptor is what leaves the browser, never the frame.
 */
export async function computeDescriptor(input) {
  const lib = await loadFaceModels();
  const result = await lib
    .detectSingleFace(input, detectorOptions)
    .withFaceLandmarks()
    .withFaceDescriptor();
  if (!result) return null;
  return {
    descriptor: Array.from(result.descriptor),
    box: result.detection.box,
    score: result.detection.score,
  };
}

export const faceRuntime = () => (faceapi ? faceapi.tf.getBackend() : '');
