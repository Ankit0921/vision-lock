import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';
import { PinPad } from '../components/PinPad.jsx';

export function Login() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { adopt } = useAuth();
  const navigate = useNavigate();

  const submit = async (pin) => {
    setError(null);
    setBusy(true);
    try {
      const result = await api.login({ email, pin });
      adopt(result);
      navigate(result.scope === 'session' ? '/dashboard' : '/enroll');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page narrow">
      <h1>Sign in</h1>
      <p className="sub">Email and PIN. Face unlock lives on the lock screen.</p>

      <div className="card">
        <label>
          <span>Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <PinPad length={4} onSubmit={submit} disabled={busy || !email} label="Enter your PIN" />
        {error && <p className="danger">{error}</p>}
        <p className="center-text">
          <Link to="/unlock">Use face unlock</Link> or <Link to="/register">create an account</Link>
        </p>
      </div>
    </main>
  );
}
