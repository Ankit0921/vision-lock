import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../services/auth.jsx';

export function Nav() {
  const { user, unlocked, lock } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="nav">
      <Link to="/" className="brand">
        <span className="brand-mark" aria-hidden="true" />
        <span>Vision<b>Lock</b></span>
      </Link>

      <nav className="nav-links">
        {unlocked && <NavLink to="/dashboard">Dashboard</NavLink>}
        {!user && <NavLink to="/register">Create account</NavLink>}
        {!user && <NavLink to="/login">Sign in</NavLink>}
        {user && (
          <button
            type="button"
            className="btn ghost small"
            onClick={() => { lock(); navigate('/unlock'); }}
          >
            Lock
          </button>
        )}
      </nav>
    </header>
  );
}
