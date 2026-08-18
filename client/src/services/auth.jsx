import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [scope, setScope] = useState(tokenStore.scope());
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  // the server is the only authority on who you are; a stale token resolves to logged out
  useEffect(() => {
    if (!tokenStore.get()) return;
    api.me()
      .then(({ user: fetched, scope: fetchedScope }) => {
        setUser(fetched);
        setScope(fetchedScope);
      })
      .catch(() => {
        tokenStore.clear();
        setUser(null);
        setScope(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const adopt = useCallback((payload) => {
    tokenStore.set(payload.token, payload.scope);
    setUser(payload.user);
    setScope(payload.scope);
    setLoading(false);
    return payload;
  }, []);

  const lock = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setScope(null);
  }, []);

  const signOutEverywhere = useCallback(async () => {
    await api.logoutAll().catch(() => {});
    lock();
  }, [lock]);

  const value = useMemo(
    () => ({ user, scope, loading, adopt, lock, signOutEverywhere, setUser, unlocked: scope === 'session' }),
    [user, scope, loading, adopt, lock, signOutEverywhere],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
