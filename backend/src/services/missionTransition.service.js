'use strict';

const { Provider, TradeCategory } = require('../../models');
const { canAccessGeoResource } = require('../utils/geoScope');
const { transitionMissionStatus } = require('./missionStatus.service');
const { releaseMobilityProviderIfEligible } = require('./missionAssignment.service');
const { recalcProviderBadge } = require('./providerBadge.service');
const { getAdminRecipientIds } = require('./notification.service');
const { emitEvent } = require('./activity.service');
const logger = require('../utils/logger');

// Transitions que le client propriétaire peut déclencher lui-même (section 2).
const CLIENT_TRIGGERABLE = ['CANCELLED_BY_CLIENT', 'VALIDATED'];
// Transitions que l'exécutant assigné (agent ou prestataire) peut déclencher (section 2).
const EXECUTOR_TRIGGERABLE = ['EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'COMPLETED'];
// Transitions gérées exclusivement par le parcours de litige structuré
// (docs/DEV_SPEC_TERANGA_v4_PHASE0.md §2) — jamais via le PATCH générique, même pour un admin,
// pour qu'une résolution ne puisse jamais se faire sans motif/preuve (ouverture) ou sans
// justification écrite (résolution). Voir dispute.controller.js.
const DISPUTE_MANAGED_STATUSES = ['DISPUTED', 'RESOLVED_REFUND', 'RESOLVED_REDO', 'RESOLVED_CLOSED'];

async function findProviderForActor(userId) {
  return Provider.findOne({ where: { userId } });
}

/**
 * Détermine si `actor` peut déclencher la transition `toStatus` sur `service`
 * (PATCH .../status) — même matrice de rôles que l'ancien contrôleur inline.
 * Peut lancer une erreur {status:400} pour le cas prestataire avec fenêtre
 * d'acceptation encore ouverte (doit d'abord passer par POST .../accept).
 */
async function resolveMissionTransitionAuthorization({ service, actor, toStatus }) {
  const actorType = actor.role;

  // Sous-mission mobilité interne (docs/DEV_SPEC_TERANGA_v5_PHASE2.md §4) : clientId n'est
  // qu'une association technique héritée de la mission mère, jamais un vrai droit d'accès —
  // un client ne doit jamais pouvoir agir sur une sous-mission qui lui est invisible, même si
  // ce clientId hérité satisferait autrement la branche "client" ci-dessous.
  if (service.parentServiceId && actor.role === 'client') {
    return { allowed: false, actorType };
  }

  let allowed = false;

  if (actor.role === 'admin') {
    allowed = !DISPUTE_MANAGED_STATUSES.includes(toStatus) && canAccessGeoResource(service, actor);
  } else if (actor.role === 'client') {
    allowed = String(service.clientId) === String(actor.id) && CLIENT_TRIGGERABLE.includes(toStatus);
  } else if (actor.role === 'agent') {
    // Supervision passive (voir missionAssignment.service.js) : un agent posé comme superviseur
    // sur une mission filière (executionType='provider') ne pilote jamais la machine à états —
    // seul le prestataire assigné le peut. Un agent ne déclenche des transitions que sur les
    // missions dont il est réellement l'exécutant (executionType='agent').
    allowed =
      service.executionType === 'agent' &&
      String(service.agentId) === String(actor.id) &&
      EXECUTOR_TRIGGERABLE.includes(toStatus);
  } else if (actor.role === 'provider') {
    const provider = await findProviderForActor(actor.id);
    allowed =
      Boolean(provider) &&
      String(service.providerId) === String(provider.id) &&
      EXECUTOR_TRIGGERABLE.includes(toStatus);
    // Fenêtre d'acceptation en attente (docs/DEV_SPEC_TERANGA_v5_PHASE2.md §5.2) : le
    // prestataire doit confirmer via /accept avant de pouvoir faire progresser la mission.
    if (allowed && service.acceptanceDeadlineAt) {
      throw Object.assign(
        new Error("Confirmez d'abord la course (voir POST .../accept) avant de la faire progresser"),
        { status: 400 }
      );
    }
  }

  return { allowed, actorType };
}

/**
 * Effets de bord déclenchés après une transition de statut réussie (PATCH .../status) : cascade
 * de clôture des sous-missions internes, réconciliation cash livraison, réputation/badge
 * prestataire, libération du chauffeur mobilité. Tous non-bloquants sauf la cascade de clôture
 * (qui fait elle-même partie du "statut final" retourné à l'appelant). Retourne l'instance
 * `service` éventuellement recascadée (ex. COMPLETED -> VALIDATED pour une sous-mission).
 */
async function applyPostTransitionEffects({ toStatus, updated, rawCollectedAmount, actorId }) {
  // Clôture automatique des sous-missions mobilité interne à la confirmation de dépose
  // (docs/DEV_SPEC_TERANGA_v5_PHASE2.md §4.3) — pas de client à faire valider. La réputation du
  // chauffeur (bloc ci-dessous) ne s'applique volontairement pas ici : `toStatus` reste
  // 'COMPLETED', pas 'VALIDATED' — un déplacement interne n'est pas une mission client à
  // valoriser dans le compteur public.
  if (toStatus === 'COMPLETED' && updated.parentServiceId) {
    updated = await transitionMissionStatus({
      service: updated,
      toStatus: 'VALIDATED',
      actorType: 'system',
      actorId: null,
    });
  }

  // Réconciliation cash à la remise, filière livraison uniquement (docs/DEV_SPEC_TERANGA_v6_PHASE3.md
  // §5) — `toStatus` (pas `updated.missionStatus`, qui peut avoir été recascadé ci-dessus) est la
  // transition réellement demandée par l'exécutant. Jamais bloquant : un écart notifie le master,
  // rien de plus.
  if (toStatus === 'COMPLETED' && rawCollectedAmount != null && !updated.parentServiceId) {
    const collectedAmount = Number(rawCollectedAmount);
    if (Number.isFinite(collectedAmount)) {
      try {
        const tradeCategory = updated.tradeCategoryId
          ? await TradeCategory.findByPk(updated.tradeCategoryId, { attributes: ['slug'] })
          : null;
        if (tradeCategory?.slug === 'livraison') {
          const budget = updated.budget != null ? Number(updated.budget) : null;
          if (budget != null && Math.abs(collectedAmount - budget) > 1) {
            const masters = await getAdminRecipientIds({
              countryId: updated.countryId,
              regionId: updated.regionId,
            });
            if (masters.length > 0) {
              await emitEvent({
                recipients: masters,
                actorId,
                entityType: 'service',
                entityId: updated.id,
                action: 'status_updated',
                title: 'Écart de montant collecté',
                message: `Mission #${updated.id} : montant collecté (${collectedAmount}) différent du montant attendu (${budget}).`,
                countryId: updated.countryId,
                regionId: updated.regionId,
                notificationMode: 'create',
              });
            }
          }
        }
      } catch (err) {
        logger.warn('Réconciliation cash échouée:', err?.message || err);
      }
    }
  }

  // Réputation (docs/DEV_SPEC_TERANGA_v4_PHASE0.md §3.2) — VALIDATED est le signal de succès
  // fiable (le client confirme), contrairement à CLOSED qui n'est pas systématiquement atteint
  // dans ce système ; completedMissionsCount n'était incrémenté nulle part avant ce lot.
  if (updated.providerId && ['VALIDATED', 'CLOSED'].includes(toStatus)) {
    try {
      if (toStatus === 'VALIDATED') {
        await Provider.increment('completedMissionsCount', {
          by: 1,
          where: { id: updated.providerId },
        });
      }
      await recalcProviderBadge(updated.providerId);
    } catch (err) {
      logger.warn('Mise à jour réputation prestataire échouée:', err?.message || err);
    }
  }

  if (updated.providerId && ['COMPLETED', 'CANCELLED_BY_CLIENT'].includes(toStatus)) {
    await releaseMobilityProviderIfEligible(updated.providerId);
  }

  return updated;
}

module.exports = {
  resolveMissionTransitionAuthorization,
  applyPostTransitionEffects,
};
