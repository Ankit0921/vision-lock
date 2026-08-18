import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './services/auth.jsx';
import { Nav } from './components/Nav.jsx';
import { Landing } from './pages/Landing.jsx';
import { Login } from './pages/Login.jsx';
import { Register } from './pages/Register.jsx';
import { Enroll } from './pages/Enroll.jsx';
import { Unlock } from './pages/Unlock.jsx';
import { Dashboard } from './pages/Dashboard.jsx';

/**
 * Route guarding is convenience only. Every protected read and write is
 * re-authorised on the server from the bearer token, never from this state.
 */
function RequireSession({ children }) {
  const { user, scope, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="page center"><span className="spinner" /></div>;
  if (!user) return <Navigate to="/unlock" replace state={{ from: location.pathname }} />;
  if (scope !== 'session') return <Navigate to="/enroll" replace />;
  return children;
}

function RequireAccount({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page center"><span className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function App() {
  return (
    <>
      <Nav />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/enroll" element={<RequireAccount><Enroll /></RequireAccount>} />
        <Route path="/unlock" element={<Unlock />} />
        <Route path="/dashboard" element={<RequireSession><Dashboard /></RequireSession>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
