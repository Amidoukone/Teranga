import { confirmAction } from './confirm';

/**
 * Garde-fous partagés entre la gestion des pays et des régions sur AdminOnboardingPage : détecte
 * un conflit "encore lié à des utilisateurs" (409) renvoyé par le backend, et demande confirmation
 * avant une suppression forcée (détache les utilisateurs non-admin concernés).
 */
export function isUsersDependencyConflict(err) {
  const status = err?.response?.status;
  const message = String(err?.response?.data?.error || '').toLowerCase();
  return status === 409 && (message.includes('utilisateurs') || message.includes('users'));
}

export async function confirmForceDelete(scope, name) {
  if (scope === 'country') {
    return confirmAction({
      message: `Le pays "${name}" est encore lie a des utilisateurs. Forcer la suppression va detacher les utilisateurs non-admin de ce pays. Continuer ?`,
      danger: true,
    });
  }

  return confirmAction({
    message: `La region "${name}" est encore liee a des utilisateurs. Forcer la suppression va detacher ces utilisateurs de la region. Continuer ?`,
    danger: true,
  });
}
