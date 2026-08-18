import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CameraView } from '../components/CameraView.jsx';
import { StatusPill } from '../components/StatusPill.jsx';
import { drawFaceBox } from '../components/DetectionOverlay.js';
import { useCamera } from '../hooks/useCamera.js';
import { useFaceEngine } from '../hooks/useFaceEngine.js';
import { detectFaces, computeDescriptor } from '../vision/faceModel.js';
import { checkFraming, checkImageQuality } from '../vision/quality.js';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';

const REQUIRED_SAMPLES = 3;
const STABLE_FRAMES = 3; // consecutive good frames before a sample is taken
const CHECKS = [
  { label: 'Exactly one face in frame', codes: ['no_face'] },
  { label: 'No second person', codes: ['multiple_faces'] },
  { label: 'Distance', codes: ['too_far', 'too_close'] },
  { label: 'Centred', codes: ['off_centre'] },
  { label: 'Lighting and sharpness', codes: ['too_dark', 'too_bright', 'blurry', 'low_confidence'] },
];

// nothing is ticked until the camera has actually produced a verdict
const checkState = (code, codes) => (codes.includes(code) ? 'fail' : code === 'idle' ? 'pending' : 'pass');

const PROMPTS = ['Look straight ahead', 'Turn your head slightly left', 'Turn your head slightly right'];

export function Enroll() {
  const { user, adopt } = useAuth();
  const navigate = useNavigate();
  const [deviceId, setDeviceId] = useState(null);
  const camera = useCamera({ deviceId });
  const engine = useFaceEngine(true);

  const [samples, setSamples] = useState([]);
  const [quality, setQuality] = useState({ ok: false, code: 'idle', message: 'Enable the camera to begin' });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const boxRef = useRef(null);
  const stableRef = useRef(0);
  const busyRef = useRef(false);
  const cooldownRef = useRef(0);
  const samplesRef = useRef([]);

  const draw = useCallback((ctx, dims) => {
    drawFaceBox(ctx, boxRef.current, {
      ...dims,
      color: quality.ok ? '#39ffc2' : '#ffd166',
      label: quality.message,
    });
  }, [quality.ok, quality.message]);

  useEffect(() => {
    if (!camera.ready || !engine.ready) return undefined;
    let cancelled = false;
    let timer;

    const inspect = async () => {
      const video = camera.videoRef.current;
      if (!cancelled && video?.readyState >= 2 && !busyRef.current) {
        busyRef.current = true;
        try {
          const faces = await detectFaces(video);
          const framing = checkFraming(faces, video.videoWidth, video.videoHeight);
          boxRef.current = framing.box || null;

          let verdict = framing;
          if (framing.ok) verdict = { ...framing, ...checkImageQuality(video, framing.box) };

          if (!cancelled) setQuality(verdict);

          if (verdict.ok && Date.now() > cooldownRef.current) {
            stableRef.current += 1;
            if (stableRef.current >= STABLE_FRAMES && samplesRef.current.length < REQUIRED_SAMPLES) {
              const result = await computeDescriptor(video);
              if (result && !cancelled) {
                samplesRef.current = [...samplesRef.current, result.descriptor];
                setSamples(samplesRef.current);
                stableRef.current = 0;
                cooldownRef.current = Date.now() + 900;
              }
            }
          } else {
            stableRef.current = 0;
          }
        } catch (err) {
          if (!cancelled) setError(err.message);
        } finally {
          busyRef.current = false;
        }
      }
      if (!cancelled) timer = setTimeout(inspect, 250);
    };
    inspect();

    return () => { cancelled = true; clearTimeout(timer); };
  }, [camera.ready, camera.videoRef, engine.ready]);

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const result = await api.enrollFace(samplesRef.current);
      adopt(result);
      camera.stop();
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
      samplesRef.current = [];
      setSamples([]);
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    samplesRef.current = [];
    setSamples([]);
    stableRef.current = 0;
    setError(null);
  };

  const complete = samples.length >= REQUIRED_SAMPLES;

  return (
    <main className="page">
      <header className="page-head">
        <div>
          <h1>Face enrolment</h1>
          <p className="sub">
            {user?.name ? `${user.name}, ` : ''}hold still while three quality-checked samples are captured.
            Only the averaged 128-number template is stored.
          </p>
        </div>
        <StatusPill tone={engine.ready ? 'ok' : 'idle'}>
          {engine.status === 'loading' ? 'Loading face models' : `Face models ${engine.status}`}
        </StatusPill>
      </header>

      <div className="split">
        <CameraView
          videoRef={camera.videoRef}
          state={camera.state}
          error={camera.error}
          onStart={camera.start}
          draw={draw}
          devices={camera.devices}
          deviceId={deviceId}
          onDeviceChange={setDeviceId}
          hud={<StatusPill tone={quality.ok ? 'ok' : 'warn'}>{quality.message}</StatusPill>}
        />

        <aside className="card">
          <h2>Capture progress</h2>
          <p className="sub">{complete ? 'All samples captured' : PROMPTS[samples.length] || PROMPTS[0]}</p>

          <ol className="samples">
            {Array.from({ length: REQUIRED_SAMPLES }).map((_, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={index} className={index < samples.length ? 'done' : ''}>
                <span>{index < samples.length ? 'Captured' : 'Waiting'}</span>
                <small>{PROMPTS[index]}</small>
              </li>
            ))}
          </ol>

          <h3>Quality gate</h3>
          <ul className="checks">
            {CHECKS.map(({ label, codes }) => (
              <li key={label} className={checkState(quality.code, codes)}>{label}</li>
            ))}
          </ul>

          {error && <p className="danger">{error}</p>}

          <div className="row">
            <button className="btn primary" type="button" disabled={!complete || saving} onClick={submit}>
              {saving ? 'Saving template' : 'Finish enrolment'}
            </button>
            <button className="btn ghost" type="button" onClick={reset} disabled={!samples.length}>Restart</button>
          </div>
          <p className="hint">
            Enrolment is refused when no face, several faces, a distant face or a poor-quality frame is seen.
            The server refuses again if the three samples do not agree with each other.
          </p>
        </aside>
      </div>
    </main>
  );
}
