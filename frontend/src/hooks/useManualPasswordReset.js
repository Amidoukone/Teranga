import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { manualPasswordReset, getManualPasswordResetAudit } from '../services/users';
import { normalizeRole } from '../utils/role';
import { notify } from '../utils/notify';

function extractApiError(err, fallbackMessage) {
  return (
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.message ||
    fallbackMessage
  );
}

/**
 * Panneau de reset manuel de mot de passe (AdminUsersPage) : état (utilisateur cible, formulaire,
 * chargement, journal d'audit) + actions (ouverture avec garde-fou master->admin, fermeture,
 * soumission avec confirmation locale + rechargement du journal). Même comportement et mêmes
 * messages que l'original.
 */
export default function useManualPasswordReset({ isMaster }) {
  const { t } = useTranslation();
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordForm, setResetPasswordForm] = useState({
    newPassword: '',
    confirmPassword: '',
    reason: '',
  });
  const [resetLoading, setResetLoading] = useState(false);
  const [resetAudit, setResetAudit] = useState([]);
  const [resetAuditLoading, setResetAuditLoading] = useState(false);

  async function openResetPanel(u) {
    if (isMaster && normalizeRole(u.role) === 'admin') {
      notify(t('adminUsersPage.alerts.masterCannotResetAdmin'));
      return;
    }

    setResetTarget(u);
    setResetPasswordForm({
      newPassword: '',
      confirmPassword: '',
      reason: '',
    });
    setResetAudit([]);
    setResetAuditLoading(true);

    try {
      const items = await getManualPasswordResetAudit(u.id, 20);
      setResetAudit(Array.isArray(items) ? items : []);
    } catch (err) {
      notify(extractApiError(err, t('adminUsersPage.alerts.resetAuditError')));
      setResetAudit([]);
    } finally {
      setResetAuditLoading(false);
    }
  }

  function closeResetPanel() {
    setResetTarget(null);
    setResetLoading(false);
    setResetAuditLoading(false);
    setResetAudit([]);
    setResetPasswordForm({
      newPassword: '',
      confirmPassword: '',
      reason: '',
    });
  }

  async function submitManualReset(e) {
    e.preventDefault();
    if (!resetTarget) return;

    const newPassword = String(resetPasswordForm.newPassword || '');
    const confirmPassword = String(resetPasswordForm.confirmPassword || '');

    if (newPassword.length < 8) {
      notify(t('adminUsersPage.alerts.resetPasswordMin'));
      return;
    }

    if (newPassword !== confirmPassword) {
      notify(t('adminUsersPage.alerts.resetPasswordMismatch'));
      return;
    }

    setResetLoading(true);
    try {
      await manualPasswordReset(resetTarget.id, {
        newPassword,
        reason: String(resetPasswordForm.reason || '').trim() || null,
        invalidateSessions: true,
      });

      notify(t('adminUsersPage.alerts.resetSuccess'));

      const items = await getManualPasswordResetAudit(resetTarget.id, 20);
      setResetAudit(Array.isArray(items) ? items : []);
      setResetPasswordForm((prev) => ({
        ...prev,
        newPassword: '',
        confirmPassword: '',
      }));
    } catch (err) {
      notify(extractApiError(err, t('adminUsersPage.alerts.submitError')));
    } finally {
      setResetLoading(false);
    }
  }

  return {
    resetTarget,
    resetPasswordForm,
    setResetPasswordForm,
    resetLoading,
    resetAudit,
    resetAuditLoading,
    openResetPanel,
    closeResetPanel,
    submitManualReset,
  };
}
