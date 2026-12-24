import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { ApiError, signupRequest, loginRequest, meRequest, updateProfileRequest } from '../api';

const AuthContext = createContext();

const TOKEN_KEY = 'techmart_token';
const profileKey = (userId) => `techmart_profile_${userId}`;

const fromServer = (u) => ({
  id: u.id,
  name: u.full_name,
  email: u.email,
  phone: u.phone || '',
  address: u.address || '',
  apartment: u.apartment || '',
  city: u.city || '',
  region: u.region || '',
  zip: u.postal_code || '',
  country: u.country || '',
  createdAt: u.created_at,
});

const readExtras = (userId) => {
  try { return JSON.parse(localStorage.getItem(profileKey(userId))) || {}; } catch { return {}; }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);
  const [signInHighlighted, setSignInHighlighted] = useState(false);
  const highlightTimer = useRef(null);

  const promptForSignIn = () => {
    toast.error('Authentication required');
    setSignInHighlighted(true);
    clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setSignInHighlighted(false), 1000);
  };

  useEffect(() => () => clearTimeout(highlightTimer.current), []);

  const clearSession = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  const saveSession = async (token, initialServerUser) => {
    let serverUser = initialServerUser;
    const legacyExtras = readExtras(serverUser.id);
    if (Object.keys(legacyExtras).length > 0) {
      try {
        serverUser = await updateProfileRequest({
          full_name: legacyExtras.name || serverUser.full_name,
          phone: legacyExtras.phone || null,
          address: legacyExtras.address || null,
          apartment: legacyExtras.apartment || null,
          city: legacyExtras.city || null,
          region: legacyExtras.region || null,
          postal_code: legacyExtras.zip || null,
          country: legacyExtras.country || null,
        }, token);
        localStorage.removeItem(profileKey(serverUser.id));
      } catch (err) {
        // Keep old local profile details usable if the updated identity service
        // has not been deployed yet; a later login will retry this migration.
        toast.error(`Could not sync saved profile details: ${err.message}`);
      }
    }
    const next = { ...fromServer(serverUser), ...legacyExtras };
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
      .then(async (serverUser) => { if (!cancelled) await saveSession(token, serverUser); })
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

  const updateProfile = async (data) => {
    const serverUser = await updateProfileRequest({
      full_name: data.name,
      phone: data.phone || null,
      address: data.address || null,
      apartment: data.apartment || null,
      city: data.city || null,
      region: data.region || null,
      postal_code: data.zip || null,
      country: data.country || null,
    }, token);
    const missingSavedFields = [
      ['full name', serverUser.full_name],
      ['phone', serverUser.phone],
      ['address', serverUser.address],
      ['apartment', serverUser.apartment],
      ['city', serverUser.city],
      ['state / region', serverUser.region],
      ['postal code', serverUser.postal_code],
      ['country', serverUser.country],
    ].filter(([, value]) => !value);
    if (missingSavedFields.length > 0) {
      throw new Error(
        `The identity service did not confirm these saved fields: ${missingSavedFields.map(([label]) => label).join(', ')}. Rebuild and restart identity-service.`,
      );
    }
    const updated = fromServer(serverUser);
    localStorage.removeItem(profileKey(user.id));
    setUser(updated);
    return updated;
  };

  const logout = () => clearSession();

  return (
    <AuthContext.Provider value={{ user, token, loading, register, login, logout, updateProfile, signInHighlighted, promptForSignIn }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
