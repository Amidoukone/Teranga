import { useCallback, useEffect, useRef, useState } from 'react';
import { getLocalUser, getToken, hasSessionHint } from '../services/auth';
import { getNotificationSummary } from '../services/notifications';
import { isCookieAuthMode } from '../config/authStorage';

const NOTIFICATION_SUMMARY_POLL_MS = (() => {
  const raw = Number.parseInt(
    String(process.env.REACT_APP_NOTIFICATION_SUMMARY_POLL_MS || ''),
    10
  );
  if (!Number.isFinite(raw) || raw < 15000) return 60000;
  return raw;
})();

function isDocumentVisible() {
  return typeof document === 'undefined' || document.visibilityState === 'visible';
}

/**
 * Polling du résumé de notifications (non lues + par statut de progression) pour la topbar
 * (NavBar) : charge à l'arrivée et sur changement de route (`routeKey`), en focus/visibilité/
 * intervalle régulier tant qu'un utilisateur est connecté, et sur l'événement global
 * `notifications:refresh`. Dédoublonne les réponses tardives via un compteur de requête,
 * s'arrête silencieusement au démontage. Même ordonnancement et mêmes gardes (session active via
 * cookie ou Bearer) que l'original de NavBar.js.
 */
export default function useNotificationSummaryPolling({ user, routeKey }) {
  const [notificationSummary, setNotificationSummary] = useState({
    unread: 0,
    byProgress: {},
  });
  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);

  const loadNotificationSummary = useCallback(async (options = {}) => {
    const requestId = ++requestIdRef.current;
    const hasSession = isCookieAuthMode()
      ? Boolean(getLocalUser()) || hasSessionHint()
      : Boolean(getToken());
    if (!user || !hasSession) {
      if (mountedRef.current) setNotificationSummary({ unread: 0, byProgress: {} });
      return;
    }
    try {
      const data = await getNotificationSummary(options);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setNotificationSummary({
        unread: data?.unread ?? 0,
        byProgress: data?.byProgress || {},
      });
    } catch (e) {
      const status = e?.response?.status;
      const isTimeout = e?.code === 'ECONNABORTED';
      const isNetwork = !e?.response;
      if (status !== 401 && !isTimeout && !isNetwork) {
        console.error('NavBar notifications summary error:', e);
      }
      if (mountedRef.current && requestId === requestIdRef.current) {
        setNotificationSummary((prev) => prev || { unread: 0, byProgress: {} });
      }
    }
  }, [user]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    loadNotificationSummary();
  }, [user, routeKey, loadNotificationSummary]);

  useEffect(() => {
    if (!user) return undefined;
    function refreshIfVisible() {
      if (!isDocumentVisible()) return;
      loadNotificationSummary();
    }

    const interval = setInterval(refreshIfVisible, NOTIFICATION_SUMMARY_POLL_MS);

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', refreshIfVisible);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', refreshIfVisible);
    }

    return () => {
      clearInterval(interval);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', refreshIfVisible);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', refreshIfVisible);
      }
    };
  }, [user, loadNotificationSummary]);

  useEffect(() => {
    function onRefresh() {
      loadNotificationSummary({ force: true });
    }
    window.addEventListener('notifications:refresh', onRefresh);
    return () => window.removeEventListener('notifications:refresh', onRefresh);
  }, [loadNotificationSummary]);

  return {
    notificationSummary,
    unreadCount: notificationSummary?.unread || 0,
  };
}
