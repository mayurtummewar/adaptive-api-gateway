import React, { createContext, useContext, useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { ApiError, signupRequest, loginRequest, meRequest } from '../api';

const AuthContext = createContext();

const TOKEN_KEY = 'techmart_token';
const profileKey = (userId) => `techmart_profile_${userId}`;

// The server owns identity (id, name, email). Profile extras such as phone and
// address are not stored server-side yet, so they stay in this browser, per user.
const fromServer = (u) => ({ id: u.id, name: u.full_name, email: u.email, createdAt: u.created_at });

const readExtras = (userId) => {
  try { return JSON.parse(localStorage.getItem(profileKey(userId))) || {}; } catch { return {}; }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);

  const clearSession = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  const saveSession = (token, serverUser) => {
    const next = { ...readExtras(serverUser.id), ...fromServer(serverUser) };
    localStorage.setItem(TOKEN_KEY, token);
    setToken(token);
    setUser(next);
    return next;
  };

  // Restore the session by asking the server whether the stored token is still valid.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    meRequest(token)
      .then((serverUser) => { if (!cancelled) saveSession(token, serverUser); })
      .catch((err) => {
        if (cancelled) return;
        // Only a 401 means the token is bad. Any other failure (server down, gateway
        // 429/503) leaves the user signed out of the UI but keeps the token for retry.
        if (err instanceof ApiError && err.status === 401) clearSession();
        else toast.error(err.message);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const register = async (name, email, password) => {
    const { access_token, user: serverUser } = await signupRequest(name.trim(), email.trim(), password);
    return saveSession(access_token, serverUser);
  };

  const login = async (email, password) => {
    const { access_token, user: serverUser } = await loginRequest(email.trim(), password);
    return saveSession(access_token, serverUser);
  };

  // Browser-only for now: nothing here is sent to the backend. The name always
  // comes from the server, so a name edit lasts until the next page load.
  const updateProfile = (data) => {
    const { password: _p, id: _i, email: _e, createdAt: _c, name: _n, ...extras } = data;
    localStorage.setItem(profileKey(user.id), JSON.stringify({ ...readExtras(user.id), ...extras }));
    const updated = { ...user, ...extras, ...(data.name ? { name: data.name } : {}) };
    setUser(updated);
    return updated;
  };

  const logout = () => clearSession();

  return (
    <AuthContext.Provider value={{ user, token, loading, register, login, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
