import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Owns the MediaStream lifecycle. The stream is live only while a page needs it
 * and every track is stopped on unmount, so the camera light never lingers.
 */
export function useCamera({ facingMode = 'user', deviceId = null } = {}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [state, setState] = useState('idle'); // idle | requesting | ready | denied | error | unsupported
  const [error, setError] = useState(null);
  const [devices, setDevices] = useState([]);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setState('idle');
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('unsupported');
      setError('This browser cannot open a camera. Camera access also needs HTTPS or localhost.');
      return null;
    }
    setState('requesting');
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      // labels are only populated once permission is granted
      navigator.mediaDevices.enumerateDevices()
        .then((list) => setDevices(list.filter((d) => d.kind === 'videoinput')))
        .catch(() => {});
      setState('ready');
      return stream;
    } catch (err) {
      const denied = err.name === 'NotAllowedError' || err.name === 'SecurityError';
      setState(denied ? 'denied' : 'error');
      setError(
        denied
          ? 'Camera permission was refused. Allow it in the browser address bar, then retry.'
          : err.name === 'NotFoundError'
            ? 'No camera was found on this device.'
            : err.message,
      );
      return null;
    }
  }, [facingMode, deviceId]);

  useEffect(() => stop, [stop]);

  return { videoRef, state, error, devices, start, stop, ready: state === 'ready' };
}
