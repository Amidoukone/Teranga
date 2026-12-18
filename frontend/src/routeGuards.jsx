// Gardes d'accès pour <Routes> dans App.js : résolution de session (`getSession`), exigence
// d'authentification (`RequireAuth`), exigence de rôle (`RequireRole`), et blocage des pages
// publiques pour un utilisateur déjà connecté (`PublicOnly`, avec vérification serveur via
// /auth/me car le cache local peut être stale). Un MASTER (admin + countryId/regionId) passe
// toujours comme "admin" pour `RequireRole`. Le backend reste la seule autorité réelle — ceci
// n'est qu'une défense en profondeur côté UI.
import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getToken, getLocalUser, hasSessionHint, me } from './services/auth';
import { normalizeRole } from './utils/role';
import { loginDestination } from './utils/loginDestination';
import { isCookieAuthMode } from './config/authStorage';

export function getSession() {
  const token = getToken();
  const user = getLocalUser();

  const hasSession = isCookieAuthMode()
    ? Boolean(user) || hasSessionHint()
    : Boolean(token);

  const role = normalizeRole(user?.role);
  const isAdmin = role === 'admin';
  const isAgent = role === 'agent';
  const isClient = role === 'client';

  const isMaster = Boolean(isAdmin && (user?.countryId || user?.regionId));

  return { token, user, hasSession, role, isAdmin, isAgent, isClient, isMaster };
}

export function RequireAuth({ children }) {
  const location = useLocation();
  const { hasSession } = getSession();

  if (!hasSession) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}

/**
 * RequireRole:
 * - IMPORTANT: un MASTER doit passer comme "admin" => allow=['admin'] reste correct
 */
export function RequireRole({ allow = [], children }) {
  const location = useLocation();
  const { hasSession, role } = getSession();

  if (!hasSession) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allow.length === 0) return children;

  const normalizedAllow = Array.isArray(allow)
    ? allow.map((r) => normalizeRole(r))
    : [];

  if (normalizedAllow.includes(role)) {
    return children;
  }

  return <Navigate to="/operations" replace />;
}

export function PublicOnly({ children }) {
  const location = useLocation();
  const { token, user, hasSession } = getSession();
  const userKey = user?.id || user?.email || '';
  const sessionKey = isCookieAuthMode() ? (userKey || 'cookie') : (token || '');
  const [checked, setChecked] = useState(() => !hasSession);
  const [allow, setAllow] = useState(() => !hasSession);

  useEffect(() => {
    let active = true;

    async function check() {
      if (!sessionKey) {
        if (active) {
          setAllow(true);
          setChecked(true);
        }
        return;
      }

      try {
        const res = await me();
        if (!active) return;
        const isAuthed = Boolean(res?.user) && !res?.offline;
        setAllow(!isAuthed);
      } catch {
        if (active) setAllow(true);
      } finally {
        if (active) setChecked(true);
      }
    }

    check();
    return () => {
      active = false;
    };
  }, [sessionKey]);

  if (!checked) return null;
  if (!allow) return <Navigate to={loginDestination(location.state?.from)} replace />;
  return children;
}
