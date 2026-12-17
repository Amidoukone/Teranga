'use strict';

const { Provider, TradeCategory, Vehicle, ExecutorLocation, MissionRating } = require('../../models');
const { getDistanceMatrix } = require('./distanceMatrix.service');
const { getServicePaymentState } = require('./servicePaymentState.service');
const { getCompletionState } = require('./missionCompletion.service');
const {
  getMissionStartCode,
  resolveAssistancePhone,
  serializeOptionalPosition,
} = require('./missionSafety.service');
const logger = require('../utils/logger');

async function findProviderForActor(userId) {
  return Provider.findOne({ where: { userId } });
}

/**
 * Détermine si `actor` peut consulter le suivi (GET .../track) de `service`, et s'il/elle en est
 * l'exécutant réel (`isExecutor`, affiché côté client pour distinguer agent superviseur vs
 * exécutant). Même matrice de rôles que l'ancien contrôleur inline, même message d'erreur unique
 * pour tous les cas de refus ('Accès interdit pour cette mission').
 */
async function resolveMissionTrackingAccess({ service, actor }) {
  // Sous-mission mobilité interne, jamais accessible à un client même via clientId hérité
  // (docs/DEV_SPEC_TERANGA_v5_PHASE2.md §4) — même garde que missionTransition.service.js.
  if (service.parentServiceId && actor.role === 'client') {
    return { allowed: false, isExecutor: false };
  }

  let isExecutor = false;

  if (actor.role === 'client') {
    if (String(service.clientId) !== String(actor.id)) {
      return { allowed: false, isExecutor: false };
    }
  } else if (actor.role === 'agent') {
    if (String(service.agentId) !== String(actor.id)) {
      return { allowed: false, isExecutor: false };
    }
    // Supervision passive (voir missionTransition.service.js) : un agent ne pilote la mission que
    // s'il en est réellement l'exécutant (executionType='agent'), sinon simple lecture superviseur.
    isExecutor = service.executionType === 'agent';
  } else if (actor.role === 'provider') {
    const provider = await findProviderForActor(actor.id);
    if (!provider || String(service.providerId) !== String(provider.id)) {
      return { allowed: false, isExecutor: false };
    }
    isExecutor = true;
  } else {
    return { allowed: false, isExecutor: false };
  }

  return { allowed: true, isExecutor };
}

/**
 * Construit la vue de suivi d'une mission (GET .../track) : position/ETA, catégorisation
 * filière, DTO publics prestataire/véhicule, téléphone d'assistance, note, code de départ visible
 * côté client, et statut de paiement (client uniquement, jamais bloquant). Même calcul et même
 * forme de réponse que l'ancien contrôleur inline (hors `isExecutor`, résolu séparément par
 * `resolveMissionTrackingAccess` et fusionné par l'appelant).
 */
async function buildMissionTrackingView({ service, actor, skipEta }) {
  const location = await ExecutorLocation.findOne({
    where: { serviceId: service.id },
    order: [['recordedAt', 'DESC']],
  });

  const position = serializeOptionalPosition(location);
  let etaMinutes = null;
  const destLat = Number(service.latitude);
  const destLng = Number(service.longitude);
  const pickupLat = Number(service.pickupLatitude);
  const pickupLng = Number(service.pickupLongitude);
  const headingToPickup = ['ASSIGNED', 'EN_ROUTE'].includes(service.missionStatus);
  const etaTarget =
    headingToPickup && Number.isFinite(pickupLat) && Number.isFinite(pickupLng)
      ? { lat: pickupLat, lng: pickupLng }
      : Number.isFinite(destLat) && Number.isFinite(destLng)
      ? { lat: destLat, lng: destLng }
      : null;

  if (!skipEta && position && !position.isStale && etaTarget) {
    const result = await getDistanceMatrix(
      [{ lat: position.latitude, lng: position.longitude }],
      [etaTarget]
    );
    const element = result?.rows?.[0]?.[0];
    if (element?.status === 'OK' && element.durationSeconds != null) {
      etaMinutes = Math.round(element.durationSeconds / 60);
    }
  }

  // Slug filière — sert uniquement à l'affichage conditionnel côté client (ex. réconciliation
  // cash livraison §5, plaque visible Mobilité §2 — docs/DEV_SPEC_TERANGA_v7_PHASE4.md), jamais
  // à une règle de permission.
  let tradeCategorySlug = null;
  if (service.tradeCategoryId) {
    const tradeCategoryRecord = await TradeCategory.findByPk(service.tradeCategoryId, {
      attributes: ['slug'],
    });
    tradeCategorySlug = tradeCategoryRecord?.slug || null;
  }

  // Réputation visible (docs/DEV_SPEC_TERANGA_v4_PHASE0.md §3.1) — signal de réassurance montré
  // au moment où le client sait qui est affecté, pas un outil de sélection (l'affectation reste
  // manuelle, admin/master). toPublicDTO() garantit l'anonymisation (jamais phone/email/legal_name).
  // Plaque visible uniquement pour Teranga Taxi (docs/DEV_SPEC_TERANGA_v7_PHASE4.md §2) — le
  // client attend physiquement un véhicule identifiable, contrairement aux autres filières.
  let provider = null;
  let vehicle = null;
  if (service.providerId) {
    const providerRecord = await Provider.findByPk(service.providerId);
    provider = providerRecord
      ? providerRecord.toPublicDTO({
          includePlate: tradeCategorySlug === 'mobilite' && !service.vehicleId,
        })
      : null;
  }
  if (tradeCategorySlug === 'mobilite' && service.vehicleId) {
    const vehicleRecord = await Vehicle.findByPk(service.vehicleId);
    vehicle = vehicleRecord ? vehicleRecord.toPublicDTO() : null;
  }

  const [assistancePhone, rating] = await Promise.all([
    resolveAssistancePhone(service),
    MissionRating.findOne({
      where: { serviceId: service.id },
      attributes: ['id', 'score', 'comment', 'createdAt'],
    }),
  ]);
  const canSeeStartCode =
    actor.role === 'client' &&
    tradeCategorySlug === 'mobilite' &&
    !service.startAuthorizedAt &&
    ['CREATED', 'SEARCHING_EXECUTOR', 'ASSIGNED', 'EN_ROUTE', 'ON_SITE'].includes(
      service.missionStatus
    );

  const paymentState =
    actor.role === 'client'
      ? await getServicePaymentState(service).catch((error) => {
          logger.warn({ err: error, serviceId: service.id }, 'mission.paymentState.unavailable');
          return null;
        })
      : null;

  return {
    tradeCategorySlug,
    paymentState,
    missionStatus: service.missionStatus,
    completion: await getCompletionState(service),
    status: service.status,
    title: service.title,
    budget: service.budget,
    currency: service.currency,
    executionType: service.executionType,
    viewerRole: actor.role,
    parentServiceId: service.parentServiceId || null,
    acceptanceDeadlineAt: service.acceptanceDeadlineAt || null,
    realtimeTrackingRequired: false,
    assistancePhone,
    startCode: canSeeStartCode ? getMissionStartCode(service) : null,
    startAuthorizedAt: service.startAuthorizedAt || null,
    startAuthorizationMethod: service.startAuthorizationMethod || null,
    rating: rating || null,
    provider,
    vehicle,
    pickupAddress: service.pickupAddress || null,
    requestedVehicleType: service.requestedVehicleType || null,
    packageType: service.packageType || null,
    recipientName: service.recipientName || null,
    recipientPhone: service.recipientPhone || null,
    packageHandling: Array.isArray(service.packageHandling) ? service.packageHandling : [],
    collectedAmount: service.collectedAmount ?? null,
    pickupLatitude: service.pickupLatitude != null ? Number(service.pickupLatitude) : null,
    pickupLongitude: service.pickupLongitude != null ? Number(service.pickupLongitude) : null,
    destination:
      Number.isFinite(destLat) && Number.isFinite(destLng)
        ? { latitude: destLat, longitude: destLng, address: service.address }
        : null,
    position,
    etaMinutes,
  };
}

module.exports = {
  resolveMissionTrackingAccess,
  buildMissionTrackingView,
};
