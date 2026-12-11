import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { TOKEN_KEY } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY));

  const logout = useCallback(() => { localStorage.removeItem(TOKEN_KEY); disconnectSocket(); setUser(null); }, []);

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api.get('/auth/me').then((u) => { setUser(u); connectSocket(); }).catch(() => logout()).finally(() => setLoading(false));
  }, [logout]);

  useEffect(() => { window.addEventListener('qs:logout', logout); return () => window.removeEventListener('qs:logout', logout); }, [logout]);

  const acceptSession = useCallback(({ user: u, token }) => { localStorage.setItem(TOKEN_KEY, token); setUser(u); connectSocket(); return u; }, []);
  const login = useCallback(async (email, password) => acceptSession(await api.post('/auth/login', { email, password })), [acceptSession]);
  const register = useCallback(async (payload) => acceptSession(await api.post('/auth/register', payload)), [acceptSession]);

  const value = useMemo(() => ({ user, loading, login, register, logout, setUser }), [user, loading, login, register, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
