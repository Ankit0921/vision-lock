import { useEffect, useRef } from 'react';

/**
 * Video surface plus an overlay canvas kept in the video's own pixel space, so
 * boxes returned by the models land exactly where the model saw them.
 */
export function CameraView({
  videoRef, state, error, onStart, draw, mirrored = true, devices = [], deviceId, onDeviceChange, hud,
}) {
  const canvasRef = useRef(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    let frame;
    const render = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.videoWidth) {
        if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
        if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        drawRef.current?.(ctx, { width: canvas.width, height: canvas.height });
      }
      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [videoRef]);

  return (
    <div className={`camera ${mirrored ? 'is-mirrored' : ''}`} data-state={state}>
      <video ref={videoRef} playsInline muted autoPlay />
      <canvas ref={canvasRef} />

      {state !== 'ready' && (
        <div className="camera-veil">
          {state === 'idle' && (
            <>
              <div className="camera-icon" aria-hidden="true" />
              <p>Camera is off</p>
              <button type="button" className="btn" onClick={onStart}>Enable camera</button>
              <small>The video never leaves this browser.</small>
            </>
          )}
          {state === 'requesting' && (<><span className="spinner" /><p>Waiting for camera permission</p></>)}
          {(state === 'denied' || state === 'error' || state === 'unsupported') && (
            <>
              <p className="danger">{error}</p>
              <button type="button" className="btn" onClick={onStart}>Try again</button>
            </>
          )}
        </div>
      )}

      {hud && state === 'ready' && <div className="camera-hud">{hud}</div>}

      {state === 'ready' && devices.length > 1 && (
        <select
          className="camera-picker"
          value={deviceId || ''}
          onChange={(event) => onDeviceChange?.(event.target.value)}
        >
          {devices.map((device, index) => (
            <option key={device.deviceId} value={device.deviceId}>
              {device.label || `Camera ${index + 1}`}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
