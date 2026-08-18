import { useEffect, useState } from 'react';
import { loadFaceModels } from '../vision/faceModel.js';

/** Loads the face weights once per tab and reports progress to the UI. */
export function useFaceEngine(enabled = true) {
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    setStatus('loading');
    loadFaceModels()
      .then(() => !cancelled && setStatus('ready'))
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        setError(`Face models failed to load: ${err.message}`);
      });
    return () => { cancelled = true; };
  }, [enabled]);

  return { status, error, ready: status === 'ready' };
}
