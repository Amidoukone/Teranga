import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getLocalUser, getToken, hasSessionHint } from '../services/auth';
import { normalizeRole } from '../utils/role';
import { isCookieAuthMode } from '../config/authStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getLocalUser());
  const [token, setToken] = useState(getToken());

  useEffect(() => {
    function syncAuthState() {
      setUser(getLocalUser());
      setToken(getToken());
    }

    if (typeof window === 'undefined') return () => {};

    window.addEventListener('storage', syncAuthState);
    window.addEventListener('teranga_auth_changed', syncAuthState);

    return () => {
      window.removeEventListener('storage', syncAuthState);
      window.removeEventListener('teranga_auth_changed', syncAuthState);
    };
  }, []);

  const role = normalizeRole(user?.role);
  const isAuthenticated = isCookieAuthMode()
    ? Boolean(user) || hasSessionHint()
    : Boolean(token);
  const isAdmin = role === 'admin';
  const scopedCountryId = user?.countryId ?? null;
  const scopedRegionId = user?.regionId ?? null;
  const isScopedAdmin = isAdmin && (scopedCountryId != null || scopedRegionId != null);

  const value = useMemo(
    () => ({
      user,
      token,
      role,
      isAuthenticated,
      isAdmin,
      scopedCountryId,
      scopedRegionId,
      isScopedAdmin,
    }),
    [user, token, role, isAuthenticated, isAdmin, scopedCountryId, scopedRegionId, isScopedAdmin]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
