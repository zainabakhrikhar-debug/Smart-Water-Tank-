import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setOnUnauthorized, setToken } from '../services/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!getToken());

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    setOnUnauthorized(logout);
    if (getToken()) api('/auth/me').then(setUser).catch(() => {}).finally(() => setReady(true));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = user?.preferences?.theme || 'clair';
  }, [user]);

  const login = async (username, password) => {
    const data = await api('/auth/login', { method: 'POST', body: { username, password } });
    setToken(data.token);
    setUser(data.user);
  };

  if (!ready) return <p className="center">Chargement…</p>;
  return <AuthContext.Provider value={{ user, setUser, login, logout, isAdmin: user?.role === 'ADMIN' }}>{children}</AuthContext.Provider>;
}
