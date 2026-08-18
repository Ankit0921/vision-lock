import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../services/auth.jsx';

const PIN_RULE = /^\d{4,6}$/;

export function Register() {
  const [form, setForm] = useState({ name: '', email: '', pin: '', confirm: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { adopt } = useAuth();
  const navigate = useNavigate();

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    if (!PIN_RULE.test(form.pin)) return setError('PIN must be 4 to 6 digits.');
    if (form.pin !== form.confirm) return setError('The two PINs do not match.');

    setBusy(true);
    try {
      const result = await api.register({ name: form.name, email: form.email, pin: form.pin });
      adopt(result);
      navigate('/enroll');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <main className="page narrow">
      <h1>Create your account</h1>
      <p className="sub">Step 1 of 2. Face enrolment comes next.</p>

      <form className="card form" onSubmit={submit}>
        <label>
          <span>Name</span>
          <input value={form.name} onChange={set('name')} required minLength={2} maxLength={60} autoComplete="name" />
        </label>
        <label>
          <span>Email</span>
          <input type="email" value={form.email} onChange={set('email')} required autoComplete="email" />
        </label>
        <div className="grid-2">
          <label>
            <span>PIN, 4 to 6 digits</span>
            <input
              type="password" inputMode="numeric" pattern="\d{4,6}" value={form.pin}
              onChange={set('pin')} required autoComplete="new-password"
            />
          </label>
          <label>
            <span>Confirm PIN</span>
            <input
              type="password" inputMode="numeric" pattern="\d{4,6}" value={form.confirm}
              onChange={set('confirm')} required autoComplete="new-password"
            />
          </label>
        </div>
        <p className="hint">
          The PIN is hashed with scrypt on the server. It is never stored, logged or transmitted in plain text.
          Repeated digits and straight runs are rejected.
        </p>
        {error && <p className="danger">{error}</p>}
        <button className="btn primary wide" type="submit" disabled={busy}>
          {busy ? 'Creating account' : 'Continue to face enrolment'}
        </button>
        <p className="center-text">Already have an account? <Link to="/login">Sign in</Link></p>
      </form>
    </main>
  );
}
