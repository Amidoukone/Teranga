'use strict';

const { ExecutorLocation, Provider } = require('../../models');
const { upsertProviderLiveLocation } = require('./providerPresence.service');

async function findProviderForUser(userId) {
  return Provider.findOne({ where: { userId } });
}

/**
 * POST /api/v1/missions/:id/ping-location — détermine quel exécutant (agent superviseur ou
 * prestataire assigné) a le droit de publier sa position sur cette mission. Même matrice de
 * rôles et mêmes messages que l'ancien contrôleur inline.
 */
async function resolveExecutorForLocationPing({ service, actor }) {
  if (actor.role === 'agent') {
    if (String(service.agentId) !== String(actor.id)) {
      throw Object.assign(new Error('Accès interdit'), { status: 403 });
    }
    return { executorType: 'agent', executorId: actor.id };
  }
  if (actor.role === 'provider') {
    const provider = await findProviderForUser(actor.id);
    if (!provider || String(service.providerId) !== String(provider.id)) {
      throw Object.assign(new Error('Accès interdit'), { status: 403 });
    }
    return { executorType: 'provider', executorId: provider.id };
  }
  throw Object.assign(new Error('Accès interdit'), { status: 403 });
}

/**
 * Persiste la position de l'exécutant et, pour un prestataire avec véhicule attaché, met aussi à
 * jour sa position en direct (suivi mobilité live). Même ordonnancement que l'ancien contrôleur
 * inline.
 */
async function recordExecutorLocationPing({
  service,
  executorType,
  executorId,
  latitude,
  longitude,
  accuracyMeters,
  headingDegrees,
}) {
  const location = await ExecutorLocation.create({
    executorType,
    executorId,
    serviceId: service.id,
    latitude,
    longitude,
    recordedAt: new Date(),
  });

  if (executorType === 'provider' && service.vehicleId) {
    await upsertProviderLiveLocation({
      providerId: executorId,
      vehicleId: service.vehicleId,
      latitude,
      longitude,
      accuracyMeters,
      headingDegrees,
    });
  }

  return location;
}

module.exports = {
  resolveExecutorForLocationPing,
  recordExecutorLocationPing,
};
