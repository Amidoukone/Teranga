'use strict';

const { Op } = require('sequelize');
const { Provider, Service, TradeCategory } = require('../../models');
const { transitionMissionStatus } = require('./missionStatus.service');
const { getAdminRecipientIds } = require('./notification.service');
const { emitEvent } = require('./activity.service');
const logger = require('../utils/logger');

async function findProviderForActor(userId) {
  return Provider.findOne({ where: { userId } });
}

/**
 * Détermine si `actor` est bien l'exécutant réel de `parentService` (agent exécutant ou
 * prestataire assigné) — seul un exécutant peut demander un déplacement interne (POST
 * .../logistics-request), jamais un agent superviseur ni le client.
 */
async function resolveLogisticsRequestExecutor({ parentService, actor }) {
  if (actor.role === 'agent') {
    return (
      parentService.executionType === 'agent' && String(parentService.agentId) === String(actor.id)
    );
  }
  if (actor.role === 'provider') {
    const provider = await findProviderForActor(actor.id);
    return Boolean(provider) && String(parentService.providerId) === String(provider.id);
  }
  return false;
}

/**
 * Crée (ou réutilise) la sous-mission filière Mobilité "déplacement interne" d'une mission mère
 * (docs/DEV_SPEC_TERANGA_v5_PHASE2.md §4.2) : idempotent (une seule sous-mission active à la fois),
 * invisible du client (clientId hérité = association technique uniquement). Lance une erreur
 * {status:503} si la filière Mobilité n'est pas configurée/active. Ne bloque jamais la mission
 * mère si la notification échoue ensuite (§4.4).
 */
async function createOrReuseLogisticsRequest({ parentService, actorId, latitude, longitude, address }) {
  // Une seule sous-mission logistique active à la fois par mission mère — évite les doublons
  // en cas de double-clic, pas une vraie règle métier au-delà de ça.
  const existingActive = await Service.findOne({
    where: {
      parentServiceId: parentService.id,
      missionStatus: { [Op.notIn]: ['VALIDATED', 'CLOSED', 'CANCELLED_BY_CLIENT', 'NO_EXECUTOR_FOUND'] },
    },
  });
  if (existingActive) {
    return { mission: existingActive, created: false };
  }

  const mobiliteCategory = await TradeCategory.findOne({
    where: { slug: 'mobilite', isActive: true },
  });
  if (!mobiliteCategory) {
    throw Object.assign(new Error('Filière Mobilité indisponible pour le moment'), { status: 503 });
  }

  const childService = await Service.create({
    clientId: parentService.clientId,
    agentId: null,
    createdById: actorId,
    propertyId: null,
    parentServiceId: parentService.id,
    type: 'other',
    title: `Déplacement — mission #${parentService.id}`,
    address: parentService.address,
    latitude: parentService.latitude,
    longitude: parentService.longitude,
    pickupAddress: address || null,
    pickupLatitude: latitude,
    pickupLongitude: longitude,
    status: 'created',
    countryId: parentService.countryId,
    regionId: parentService.regionId,
    executionType: 'provider',
    tradeCategoryId: mobiliteCategory.id,
    missionStatus: 'CREATED',
  });

  const activated = await transitionMissionStatus({
    service: childService,
    toStatus: 'SEARCHING_EXECUTOR',
    actorType: 'system',
    actorId: null,
  });

  try {
    const masters = await getAdminRecipientIds({
      countryId: parentService.countryId,
      regionId: parentService.regionId,
    });
    if (masters.length > 0) {
      await emitEvent({
        recipients: masters,
        actorId,
        entityType: 'service',
        entityId: activated.id,
        action: 'created',
        title: 'Déplacement interne demandé',
        message: `Un exécutant demande un transport pour la mission #${parentService.id}.`,
        metadata: { parentServiceId: parentService.id },
        countryId: parentService.countryId,
        regionId: parentService.regionId,
        notificationMode: 'create',
      });
    }
  } catch (err) {
    logger.warn('Notification demande logistique échouée:', err?.message || err);
  }

  return { mission: activated, created: true };
}

module.exports = {
  resolveLogisticsRequestExecutor,
  createOrReuseLogisticsRequest,
};
