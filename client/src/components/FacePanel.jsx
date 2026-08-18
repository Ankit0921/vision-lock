import { useCallback, useRef, useState } from 'react';
import { CameraView } from './CameraView.jsx';
import { StatusPill, Meter } from './StatusPill.jsx';
import { drawFaceBox } from './DetectionOverlay.js';
import { useCamera } from '../hooks/useCamera.js';
import { useFaceEngine } from '../hooks/useFaceEngine.js';
import { detectFaces, computeDescriptor } from '../vision/faceModel.js';
import { checkFraming } from '../vision/quality.js';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';

/**
 * FACE VERIFICATION, 1:1. The claim is the signed-in identity in the token, and the
 * comparison happens on the server. The browser only supplies the live descriptor.
 */
export function FacePanel() {
  const { user } = useAuth();
  const camera = useCamera();
  const engine = useFaceEngine(true);
  const [verdict, setVerdict] = useState(null);
  const [message, setMessage] = useState('Press verify with your face in frame');
  const [busy, setBusy] = useState(false);
  const boxRef = useRef(null);

  const draw = useCallback((ctx, dims) => {
    drawFaceBox(ctx, boxRef.current, {
      ...dims,
      color: verdict?.recognized ? '#39ffc2' : verdict ? '#ff6b6b' : '#7aa2ff',
    });
  }, [verdict]);

  const verify = async () => {
    const video = camera.videoRef.current;
    if (!video) return;
    setBusy(true);
    setVerdict(null);
    try {
      const faces = await detectFaces(video);
      const framing = checkFraming(faces, video.videoWidth, video.videoHeight);
      boxRef.current = framing.box || null;
      if (!framing.ok) {
        setMessage(framing.message);
        return;
      }
      const probe = await computeDescriptor(video);
      if (!probe) {
        setMessage('Could not read a face from that frame');
        return;
      }
      const result = await api.verifyFace(probe.descriptor);
      setVerdict(result);
      setMessage(result.recognized
        ? `Face detected. User: ${result.user.name}. Match: ${result.match}%. Status: Recognized.`
        : `Face detected. Match: ${result.match}%, below the ${result.threshold}% threshold. Status: Unknown.`);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="split">
      <CameraView
        videoRef={camera.videoRef}
        state={camera.state}
        error={camera.error}
        onStart={camera.start}
        draw={draw}
        hud={<StatusPill tone={engine.ready ? 'ok' : 'idle'}>{engine.ready ? 'Face engine ready' : 'Loading face engine'}</StatusPill>}
      />

      <aside className="card">
        <h2>Face verification</h2>
        <p className="sub">One to one, against the template enrolled for {user?.name}.</p>
        <p className={verdict?.recognized ? 'ok' : verdict ? 'danger' : 'sub'}>{message}</p>

        {verdict && <Meter label="Similarity" value={verdict.match} threshold={verdict.threshold} />}

        <button className="btn primary wide" type="button" onClick={verify} disabled={!camera.ready || !engine.ready || busy}>
          {busy ? 'Comparing' : 'Verify my face'}
        </button>

        <dl className="facts">
          <div><dt>Detection</dt><dd>Finding faces in the frame, in this browser</dd></div>
          <div><dt>Recognition</dt><dd>One to many, matching a face against every enrolled template</dd></div>
          <div><dt>Verification</dt><dd>One to one, confirming a claimed identity, which is this panel</dd></div>
        </dl>
        <p className="hint">
          A result below the configured threshold is reported as unknown. The threshold is a server setting,
          not something this page can talk it out of.
        </p>
      </aside>
    </div>
  );
}
