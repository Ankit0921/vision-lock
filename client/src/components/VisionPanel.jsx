import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CameraView } from './CameraView.jsx';
import { StatusPill } from './StatusPill.jsx';
import { drawDetections } from './DetectionOverlay.js';
import { useCamera } from '../hooks/useCamera.js';
import { useObjectDetector } from '../hooks/useObjectDetector.js';
import { respondTo, UNKNOWN_OBJECT } from '../utils/personality.js';
import { speak, speechSupported, stopSpeaking } from '../utils/speech.js';
import { api } from '../services/api.js';

export function VisionPanel() {
  const [deviceId, setDeviceId] = useState(null);
  const [settings, setSettings] = useState({
    base: 'lite_mobilenet_v2',
    minScore: 0.5,
    intervalMs: 150,
    speech: false,
    saveHistory: false,
  });
  const camera = useCamera({ deviceId });
  const detector = useObjectDetector(camera.videoRef, {
    enabled: camera.ready,
    base: settings.base,
    minScore: settings.minScore,
    intervalMs: settings.intervalMs,
  });

  const [remark, setRemark] = useState(null);
  const lastLabel = useRef(null);
  const detectionsRef = useRef([]);
  detectionsRef.current = detector.detections;

  const draw = useCallback((ctx, dims) => drawDetections(ctx, detectionsRef.current, dims), []);

  const top = useMemo(
    () => detector.detections.reduce((best, d) => (!best || d.score > best.score ? d : best), null),
    [detector.detections],
  );

  // the personality layer reacts to a change of subject, not to every frame
  useEffect(() => {
    if (!top) {
      lastLabel.current = null;
      return;
    }
    if (top.label === lastLabel.current) return;
    lastLabel.current = top.label;

    const line = respondTo(top.label);
    setRemark({ label: top.label, score: top.score, line });
    if (settings.speech && speechSupported()) speak(line);
    if (settings.saveHistory) {
      api.saveDetections([{ objectName: top.label, confidence: Number(top.score.toFixed(4)) }]).catch(() => {});
    }
  }, [top, settings.speech, settings.saveHistory]);

  useEffect(() => stopSpeaking, []);

  const set = (key) => (event) => {
    const { type, value, checked } = event.target;
    setSettings((s) => ({ ...s, [key]: type === 'checkbox' ? checked : (type === 'range' ? Number(value) : value) }));
  };

  return (
    <div className="split">
      <CameraView
        videoRef={camera.videoRef}
        state={camera.state}
        error={camera.error}
        onStart={camera.start}
        draw={draw}
        mirrored={false}
        devices={camera.devices}
        deviceId={deviceId}
        onDeviceChange={setDeviceId}
        hud={(
          <>
            <StatusPill tone={detector.status === 'running' ? 'ok' : 'idle'}>
              {detector.status === 'loading' ? 'Loading detector' : `COCO-SSD ${detector.status}`}
            </StatusPill>
            <StatusPill tone="idle">{detector.backend || 'cpu'}</StatusPill>
            <StatusPill tone="idle">{detector.fps} fps</StatusPill>
          </>
        )}
      />

      <aside className="stack">
        <section className="card">
          <h2>Detected right now</h2>
          {detector.error && <p className="danger">{detector.error}</p>}
          {!detector.detections.length ? (
            <p className="empty">{camera.ready ? UNKNOWN_OBJECT : 'Camera is off'}</p>
          ) : (
            <ul className="detections">
              {detector.detections.map((d) => (
                <li key={`${d.label}-${d.bbox.join()}`}>
                  <span>{d.label}</span>
                  <b>{Math.round(d.score * 100)}%</b>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">
            Nothing above the confidence threshold is reported as {UNKNOWN_OBJECT.toLowerCase()}.
            Labels come from the 80 COCO classes the model was actually trained on, nothing is invented.
          </p>
        </section>

        {remark && (
          <section className="card remark">
            <h2>Response</h2>
            <p className="remark-object">{remark.label} <em>{Math.round(remark.score * 100)}%</em></p>
            <p className="remark-line">{remark.line}</p>
            <button
              type="button"
              className="btn ghost small"
              disabled={!speechSupported()}
              onClick={() => speak(remark.line, { force: true })}
            >
              {speechSupported() ? 'Speak it' : 'Speech not supported here'}
            </button>
          </section>
        )}

        <section className="card">
          <h2>Detector settings</h2>
          <label className="inline">
            <span>Model</span>
            <select value={settings.base} onChange={set('base')}>
              <option value="lite_mobilenet_v2">Fast, lite MobileNet v2</option>
              <option value="mobilenet_v2">Accurate, MobileNet v2</option>
            </select>
          </label>
          <label className="inline">
            <span>Confidence threshold, {Math.round(settings.minScore * 100)}%</span>
            <input type="range" min="0.2" max="0.9" step="0.05" value={settings.minScore} onChange={set('minScore')} />
          </label>
          <label className="inline">
            <span>Inference every {settings.intervalMs} ms</span>
            <input type="range" min="60" max="600" step="20" value={settings.intervalMs} onChange={set('intervalMs')} />
          </label>
          <label className="inline switch">
            <input type="checkbox" checked={settings.speech} onChange={set('speech')} />
            <span>Speak the response out loud</span>
          </label>
          <label className="inline switch">
            <input type="checkbox" checked={settings.saveHistory} onChange={set('saveHistory')} />
            <span>Save detection history, labels and scores only</span>
          </label>
        </section>
      </aside>
    </div>
  );
}
