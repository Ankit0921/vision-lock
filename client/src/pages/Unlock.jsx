import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CameraView } from '../components/CameraView.jsx';
import { StatusPill, Meter } from '../components/StatusPill.jsx';
import { drawFaceBox } from '../components/DetectionOverlay.js';
import { PinPad } from '../components/PinPad.jsx';
import { useCamera } from '../hooks/useCamera.js';
import { useFaceEngine } from '../hooks/useFaceEngine.js';
import { detectFaces, computeDescriptor } from '../vision/faceModel.js';
import { checkFraming } from '../vision/quality.js';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';

const ATTEMPT_GAP_MS = 2500; // the server rate limits hard, so do not grind it
const DENIALS_BEFORE_PIN = 3;

/**
 * Simulated lock screen for this web application. It unlocks this app and nothing
 * else: no device, no operating system, no phone.
 */
export function Unlock() {
  const navigate = useNavigate();
  const { adopt } = useAuth();
  const camera = useCamera();
  const engine = useFaceEngine(true);

  const [mode, setMode] = useState('face'); // face | pin
  const [result, setResult] = useState(null); // { recognized, match, threshold, name }
  const [message, setMessage] = useState('Face the camera to unlock');
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const boxRef = useRef(null);
  const lastAttempt = useRef(0);
  const denials = useRef(0);
  const inFlight = useRef(false);
  const stopped = useRef(false);

  const draw = useCallback((ctx, dims) => {
    const tone = result?.recognized ? '#39ffc2' : result ? '#ff6b6b' : '#7aa2ff';
    drawFaceBox(ctx, boxRef.current, { ...dims, color: tone, label: result?.recognized ? result.name : '' });
  }, [result]);

  const succeed = useCallback((payload, name, match) => {
    stopped.current = true;
    setResult({ recognized: true, match, threshold: payload.threshold, name });
    setMessage('Verification successful');
    setTimeout(() => {
      adopt(payload);
      camera.stop();
      navigate('/dashboard');
    }, 1100);
  }, [adopt, camera, navigate]);

  useEffect(() => {
    if (mode !== 'face' || !camera.ready || !engine.ready) return undefined;
    let cancelled = false;
    let timer;

    const scan = async () => {
      const video = camera.videoRef.current;
      if (!cancelled && !stopped.current && video?.readyState >= 2 && !inFlight.current) {
        inFlight.current = true;
        try {
          const faces = await detectFaces(video);
          const framing = checkFraming(faces, video.videoWidth, video.videoHeight);
          boxRef.current = framing.box || null;

          if (!framing.ok) {
            setMessage(framing.message);
          } else if (Date.now() - lastAttempt.current > ATTEMPT_GAP_MS) {
            lastAttempt.current = Date.now();
            setMessage('Matching against enrolled faces');
            const probe = await computeDescriptor(video);
            if (probe && !cancelled) {
              try {
                const payload = await api.identifyFace(probe.descriptor);
                succeed(payload, payload.user.name, payload.match);
              } catch (err) {
                denials.current += 1;
                const body = err.body || {};
                setResult({ recognized: false, match: body.match ?? 0, threshold: body.threshold ?? 85 });
                setMessage(err.status === 429 ? err.message : 'Unknown person. Access denied.');
                if (denials.current >= DENIALS_BEFORE_PIN || err.status === 429) setMode('pin');
              }
            }
          }
        } catch (err) {
          if (!cancelled) setError(err.message);
        } finally {
          inFlight.current = false;
        }
      }
      if (!cancelled) timer = setTimeout(scan, 400);
    };
    scan();

    return () => { cancelled = true; clearTimeout(timer); };
  }, [mode, camera.ready, camera.videoRef, engine.ready, succeed]);

  const unlockWithPin = async (pin) => {
    setError(null);
    setBusy(true);
    try {
      const payload = await api.login({ email, pin });
      adopt(payload);
      camera.stop();
      navigate(payload.scope === 'session' ? '/dashboard' : '/enroll');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const state = result?.recognized ? 'unlocked' : result ? 'denied' : 'locked';

  return (
    <main className="page lockscreen">
      <div className={`lockplate state-${state}`}>
        <div className="lock-head">
          <span className={`lock-icon ${state}`} aria-hidden="true" />
          <h1>{state === 'unlocked' ? 'Unlocked' : state === 'denied' ? 'Access denied' : 'Locked'}</h1>
          <p className="sub">{message}</p>
        </div>

        {mode === 'face' ? (
          <>
            <CameraView
              videoRef={camera.videoRef}
              state={camera.state}
              error={camera.error}
              onStart={camera.start}
              draw={draw}
              hud={<StatusPill tone={engine.ready ? 'ok' : 'idle'}>{engine.ready ? 'Face engine ready' : 'Loading face engine'}</StatusPill>}
            />
            {result && (
              <div className="verdict">
                <Meter label="Similarity" value={result.match} threshold={result.threshold} />
                <p className={result.recognized ? 'ok' : 'danger'}>
                  {result.recognized
                    ? `Face recognised. User: ${result.name}. Status: Recognized.`
                    : 'Unknown person. Access denied.'}
                </p>
              </div>
            )}
            <button type="button" className="btn ghost wide" onClick={() => { camera.stop(); setMode('pin'); }}>
              Use PIN instead
            </button>
          </>
        ) : (
          <div className="pin-mode">
            <label>
              <span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </label>
            <PinPad length={4} onSubmit={unlockWithPin} disabled={busy || !email} label="Enter your PIN to unlock" />
            {error && <p className="danger">{error}</p>}
            <button
              type="button"
              className="btn ghost wide"
              onClick={() => { denials.current = 0; setResult(null); setMode('face'); }}
            >
              Back to face unlock
            </button>
          </div>
        )}

        <p className="fineprint">
          Simulated lock screen for this web application. No device, operating system or Face ID is involved.
          New here? <Link to="/register">Create an account</Link>.
        </p>
      </div>
    </main>
  );
}
