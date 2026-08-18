import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';

export function SettingsPanel() {
  const { user, setUser, signOutEverywhere, lock } = useAuth();
  const navigate = useNavigate();
  const [threshold, setThreshold] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.health().then(({ threshold: t }) => setThreshold(Math.round(t * 100))).catch(() => {});
  }, []);

  const removeFace = async () => {
    setBusy(true);
    setError(null);
    try {
      const { user: updated } = await api.deleteFace();
      setUser(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <section className="card">
        <h2>Account</h2>
        <dl className="facts">
          <div><dt>Name</dt><dd>{user?.name}</dd></div>
          <div><dt>Email</dt><dd>{user?.email}</dd></div>
          <div><dt>User id</dt><dd className="mono">{user?.id}</dd></div>
          <div><dt>Face enrolled</dt><dd>{user?.faceEnrolled ? new Date(user.faceEnrolledAt).toLocaleString() : 'No'}</dd></div>
          <div><dt>Samples averaged</dt><dd>{user?.faceSampleCount || 0}</dd></div>
          <div><dt>Match threshold</dt><dd>{threshold ? `${threshold}% similarity` : 'loading'}</dd></div>
        </dl>
      </section>

      <section className="card">
        <h2>Biometric data</h2>
        <p className="sub">
          One 128-number template is stored for your account. It is not a photograph and no image of you
          was ever written to disk. Deleting it removes face unlock and leaves the PIN working.
        </p>
        {error && <p className="danger">{error}</p>}
        <div className="row">
          <button className="btn danger" type="button" onClick={removeFace} disabled={busy || !user?.faceEnrolled}>
            Delete my face template
          </button>
          <button className="btn ghost" type="button" onClick={() => navigate('/enroll')}>
            {user?.faceEnrolled ? 'Re-enrol my face' : 'Enrol my face'}
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Sessions</h2>
        <p className="sub">Tokens expire on their own. These end them early.</p>
        <div className="row">
          <button className="btn ghost" type="button" onClick={() => { lock(); navigate('/unlock'); }}>Lock this tab</button>
          <button
            className="btn danger"
            type="button"
            onClick={async () => { await signOutEverywhere(); navigate('/unlock'); }}
          >
            Sign out everywhere
          </button>
        </div>
      </section>
    </div>
  );
}
