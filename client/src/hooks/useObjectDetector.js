import { useEffect, useRef, useState } from 'react';
import { loadObjectModel, activeBackend } from '../vision/objectModel.js';

/**
 * Runs COCO-SSD on the video element on a timer, not on every frame. Inference is
 * async and never overlaps itself, so the preview stays smooth while it works.
 */
export function useObjectDetector(videoRef, {
  enabled = true,
  base = 'lite_mobilenet_v2',
  minScore = 0.5,
  intervalMs = 150,
  maxObjects = 12,
} = {}) {
  const [detections, setDetections] = useState([]);
  const [status, setStatus] = useState('idle'); // idle | loading | running | error
  const [error, setError] = useState(null);
  const [fps, setFps] = useState(0);
  const latest = useRef([]);

  useEffect(() => {
    if (!enabled) {
      setStatus('idle');
      setDetections([]);
      latest.current = [];
      return undefined;
    }

    let cancelled = false;
    let timer = null;
    let inFlight = false;
    let lastAt = 0;

    (async () => {
      setStatus('loading');
      let model;
      try {
        model = await loadObjectModel(base);
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          setError(`Object model failed to load: ${err.message}`);
        }
        return;
      }
      if (cancelled) return;
      setStatus('running');

      const tick = async () => {
        const video = videoRef.current;
        if (!cancelled && video?.readyState >= 2 && !inFlight) {
          inFlight = true;
          try {
            const raw = await model.detect(video, maxObjects);
            if (!cancelled) {
              const kept = raw
                .filter((d) => d.score >= minScore)
                .map((d) => ({ label: d.class, score: d.score, bbox: d.bbox }));
              latest.current = kept;
              setDetections(kept);
              const now = performance.now();
              if (lastAt) setFps(Math.round(1000 / (now - lastAt)));
              lastAt = now;
            }
          } catch (err) {
            if (!cancelled) {
              setStatus('error');
              setError(err.message);
            }
          } finally {
            inFlight = false;
          }
        }
        if (!cancelled) timer = setTimeout(tick, intervalMs);
      };
      tick();
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, base, minScore, intervalMs, maxObjects, videoRef]);

  return { detections, status, error, fps, backend: activeBackend() };
}
