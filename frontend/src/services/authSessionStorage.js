// frontend/src/services/authSessionStorage.js
// Couche stockage/cache pure de services/auth.js : clés localStorage/cookie, lecture/écriture
// du token (nouvelle clé + legacy), du refresh token, du CSRF token et du cache utilisateur. Ne
// fait aucun appel réseau — ça reste dans auth.js (orchestration des flux register/login/me/...).
import { setLanguage, normalizeLanguage } from '../i18n';
import { isCookieAuthMode } from '../config/authStorage';

export const TOKEN_KEY = 'teranga_token';
export const LEGACY_TOKEN_KEYS = ['token']; // compat héritée
export const USER_KEY = 'teranga_user';
export const USER_SYNCED_AT_KEY = 'teranga_user_synced_at';
export const CSRF_TOKEN_KEY = 'teranga_csrf_token';
export const REFRESH_TOKEN_KEY = 'teranga_refresh_token';
export const CSRF_COOKIE = 'teranga_csrf';
export const COOKIE_BEARER_FALLBACK_ACTIVE_KEY = 'teranga_cookie_bearer_fallback_active';
export const COOKIE_BEARER_FALLBACK_RAW = String(
  process.env.REACT_APP_COOKIE_BEARER_FALLBACK || ''
)
  .toLowerCase()
  .trim();
const DEFAULT_ME_CACHE_TTL_MS = 15000;
export const ME_CACHE_TTL_MS = (() => {
  const raw = Number.parseInt(
    String(process.env.REACT_APP_AUTH_ME_CACHE_TTL_MS || ''),
    10
  );
  if (!Number.isFinite(raw) || raw < 0) return DEFAULT_ME_CACHE_TTL_MS;
  return raw;
})();

export function parseBooleanLike(value, fallback = false) {
  if (['1', 'true', 'yes', 'on'].includes(value)) return true;
  if (['0', 'false', 'no', 'off'].includes(value)) return false;
  return fallback;
}

export function isRuntimeCookieBearerFallbackActive() {
  return parseBooleanLike(safeGet(COOKIE_BEARER_FALLBACK_ACTIVE_KEY), false);
}

export function setRuntimeCookieBearerFallbackActive(active) {
  if (active) {
    safeSet(COOKIE_BEARER_FALLBACK_ACTIVE_KEY, '1');
    return;
  }
  safeRemove(COOKIE_BEARER_FALLBACK_ACTIVE_KEY);
}

export function isCookieBearerFallbackEnabled() {
  if (!isCookieAuthMode()) return true;
  return (
    parseBooleanLike(COOKIE_BEARER_FALLBACK_RAW, true) ||
    isRuntimeCookieBearerFallbackActive()
  );
}

export function shouldUseLocalStorage() {
  return !isCookieAuthMode();
}

export function normalizeTokenValue(value) {
  const raw = typeof value === 'string' ? value.trim() : String(value || '').trim();
  if (!raw) return null;
  const lowered = raw.toLowerCase();
  if (lowered === 'null' || lowered === 'undefined') return null;
  return raw;
}

/** Retourne le token depuis le nouveau key OU les anciens (puis migre). */
export function readTokenAny() {
  if (!shouldUseLocalStorage() && !isCookieBearerFallbackEnabled()) return null;
  return readTokenFromStorage();
}

export function readTokenFromStorage() {
 // 1) Nouveau nom (prefere)
  const current = normalizeTokenValue(safeGet(TOKEN_KEY));
  if (current) return current;

  // 2) Anciennes clés (migration)
  for (const k of LEGACY_TOKEN_KEYS) {
    const legacy = normalizeTokenValue(safeGet(k));
    if (legacy) {
      // migration silencieuse
      safeSet(TOKEN_KEY, legacy);
      // On ne supprime pas la legacy tout de suite pour éviter une race condition
      return legacy;
    }
  }
  return null;
}

export function readRefreshToken() {
  return normalizeTokenValue(safeGet(REFRESH_TOKEN_KEY));
}

/** Ecrit le token dans la nouvelle cle + (optionnel) legacy pour compat. */
export function writeTokenAll(token, { keepLegacy = true } = {}) {
  if (isCookieAuthMode() && !isCookieBearerFallbackEnabled()) {
    removeTokenAll();
    return;
  }
  // On stocke aussi en mode cookie pour fallback Bearer (cookies tiers bloqués).
  safeSet(TOKEN_KEY, token);
  if (keepLegacy) {
    for (const k of LEGACY_TOKEN_KEYS) safeSet(k, token);
  }
  if (isCookieAuthMode() && !parseBooleanLike(COOKIE_BEARER_FALLBACK_RAW, true)) {
    setRuntimeCookieBearerFallbackActive(true);
  }
}

export function writeRefreshToken(token) {
  const normalized = normalizeTokenValue(token);
  if (!normalized) {
    safeRemove(REFRESH_TOKEN_KEY);
    return;
  }
  safeSet(REFRESH_TOKEN_KEY, normalized);
  if (isCookieAuthMode() && !parseBooleanLike(COOKIE_BEARER_FALLBACK_RAW, true)) {
    setRuntimeCookieBearerFallbackActive(true);
  }
}

/** Supprime le token de toutes les clés. */
export function removeTokenAll() {
  safeRemove(TOKEN_KEY);
  for (const k of LEGACY_TOKEN_KEYS) safeRemove(k);
  safeRemove(REFRESH_TOKEN_KEY);
  setRuntimeCookieBearerFallbackActive(false);
}

export function writeCsrfToken(token) {
  if (!token) return;
  safeSet(CSRF_TOKEN_KEY, token);
}

export function clearCsrfToken() {
  safeRemove(CSRF_TOKEN_KEY);
}

export function syncCsrfToken(data) {
  const token = normalizeTokenValue(data?.csrfToken);
  if (token) writeCsrfToken(token);
}

export function readCachedUserSyncedAt() {
  const raw = safeGet(USER_SYNCED_AT_KEY);
  const parsed = Number.parseInt(String(raw || ''), 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function resolveMeCacheTtlMs(value) {
  if (value === undefined || value === null || value === '') {
    return ME_CACHE_TTL_MS;
  }
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed) || parsed < 0) return ME_CACHE_TTL_MS;
  return parsed;
}

export function readFreshCachedUser(maxAgeMs = ME_CACHE_TTL_MS) {
  const user = readCachedUser();
  if (!user) return null;
  if (maxAgeMs <= 0) return null;

  const syncedAt = readCachedUserSyncedAt();
  if (!syncedAt) return null;
  if (Date.now() - syncedAt > maxAgeMs) return null;

  return user;
}

export function hasSessionForMeCache() {
  if (isCookieAuthMode()) {
    return (
      Boolean(readCachedUser()) ||
      hasCookieSessionHint() ||
      Boolean(readTokenAny()) ||
      Boolean(readRefreshToken())
    );
  }
  return Boolean(readTokenAny()) || Boolean(readRefreshToken()) || hasCookie(CSRF_COOKIE);
}

/** Acces localStorage safe (evite exceptions quota, disabled, SSR...) */
export function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function safeSet(key, val) {
  try {
    const normalized =
      key === TOKEN_KEY ||
      key === REFRESH_TOKEN_KEY ||
      LEGACY_TOKEN_KEYS.includes(key)
      ? normalizeTokenValue(val)
      : val;
    if (normalized == null) {
      localStorage.removeItem(key);
      return;
    }
    localStorage.setItem(key, normalized);
  } catch {
    // noop
  }
}
export function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // noop
  }
}

export function hasCookie(name) {
  if (typeof document === 'undefined') return false;
  return document.cookie.split(';').some((c) => c.trim().startsWith(`${name}=`));
}

export function hasCookieSessionHint() {
  return hasCookie(CSRF_COOKIE) || Boolean(safeGet(CSRF_TOKEN_KEY));
}

export function clearCookie(name) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; Max-Age=0; path=/`;
}

export function notifyAuthChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('teranga_auth_changed'));
  }
}

export function readCachedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function writeCachedUser(user, options = {}) {
  const verifiedAt =
    options?.verifiedAt === undefined
      ? user
        ? Date.now()
        : null
      : options.verifiedAt;
  try {
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      if (verifiedAt !== null && verifiedAt !== undefined) {
        localStorage.setItem(USER_SYNCED_AT_KEY, String(verifiedAt));
      } else {
        localStorage.removeItem(USER_SYNCED_AT_KEY);
      }
    } else {
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(USER_SYNCED_AT_KEY);
    }
    notifyAuthChange();
  } catch {
    // noop
  }
}

export function syncLanguageFromUser(user) {
  const lang = normalizeLanguage(user?.language);
  if (lang) setLanguage(lang);
}

export function shouldRequestSessionFallbackCapability() {
  return isCookieAuthMode() && !parseBooleanLike(COOKIE_BEARER_FALLBACK_RAW, true);
}
