import { createContext, useContext, useEffect, useState } from 'react';
import api, { setToken, clearToken, getToken } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [business, setBusiness] = useState(null);
  const [loading,  setLoading]  = useState(true);

  // On mount, re-hydrate if there's a stored token
  useEffect(() => {
    if (!getToken()) { setLoading(false); return; }
    api.get('/api/business/auth/me')
      .then(({ data }) => setBusiness(data.business))
      .catch(() => { clearToken(); setBusiness(null); })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/api/business/auth/login', { email, password });
    setToken(data.token);
    setBusiness(data.business);
    return data.business;
  };

  const logout = () => {
    clearToken();
    setBusiness(null);
  };

  const refreshBusiness = async () => {
    const { data } = await api.get('/api/business/auth/me');
    setBusiness(data.business);
    return data.business;
  };

  return (
    <AuthContext.Provider value={{ business, setBusiness, loading, login, logout, refreshBusiness }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside <AuthProvider>');
  return ctx;
}
