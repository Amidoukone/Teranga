'use strict';

const { Op } = require('sequelize');
const { Service, TradeCategory, Provider, sequelize } = require('../../models');
const { findEligibleVehicleForProvider } = require('./mobilityCompliance.service');
const { transitionMissionStatus } = require('./missionStatus.service');

async function findProviderForUser(userId) {
  return Provider.findOne({ where: { userId } });
}

/**
 * POST /api/v1/missions/:id/accept — le prestataire assigné confirme la course dans la fenêtre
 * d'acceptation (docs/DEV_SPEC_TERANGA_v5_PHASE2.md §5.2) : vérifie que le prestataire assigné est
 * bien l'acteur, qu'il est actif, que l'offre n'est pas déjà expirée, puis (filière mobilité) la
 * conformité véhicule/chauffeur, avant de lever la fenêtre d'acceptation via une mise à jour
 * optimiste (protège contre une réaffectation concurrente). Même ordonnancement et mêmes
 * messages que l'ancien contrôleur inline.
 */
async function acceptMissionOffer({ service, actor }) {
  const provider = await findProviderForUser(actor.id);
  if (!provider || String(service.providerId) !== String(provider.id)) {
    throw Object.assign(new Error('Accès interdit'), { status: 403 });
  }
  if (provider.status !== 'active') {
    throw Object.assign(new Error("Le chauffeur n'est plus actif"), { status: 400 });
  }
  if (!service.acceptanceDeadlineAt) {
    throw Object.assign(new Error('Aucune acceptation en attente pour cette mission'), { status: 400 });
  }

  const tradeCategory = service.tradeCategoryId
    ? await TradeCategory.findByPk(service.tradeCategoryId, { attributes: ['slug'] })
    : null;
  if (tradeCategory?.slug === 'mobilite') {
    if (!service.vehicleId) {
      throw Object.assign(new Error('Aucun vehicule conforme attache a cette course'), { status: 400 });
    }
    const eligibility = await findEligibleVehicleForProvider({
      provider,
      requestedVehicleType: service.requestedVehicleType || 'motorcycle',
      vehicleId: service.vehicleId,
    });
    if (!eligibility.vehicle) {
      const issues = [...eligibility.driverIssues, ...eligibility.vehicleIssues];
      throw Object.assign(
        new Error(`La conformite doit etre retablie avant d'accepter : ${issues.join(', ')}`),
        { status: 400, complianceIssues: issues }
      );
    }
  }

  const [accepted] = await Service.update(
    { acceptanceDeadlineAt: null },
    {
      where: {
        id: service.id,
        providerId: provider.id,
        missionStatus: 'ASSIGNED',
        acceptanceDeadlineAt: { [Op.gte]: new Date() },
      },
    }
  );
  if (accepted !== 1) {
    throw Object.assign(new Error("L'offre a expire ou la course a deja change d'affectation"), { status: 409 });
  }
  await service.reload();
  return service;
}

/**
 * POST /api/v1/missions/:id/decline — le prestataire assigné refuse (docs/DEV_SPEC_TERANGA_v5_PHASE2.md
 * §5.2) : verrouille la ligne, vérifie que le prestataire assigné est bien l'acteur et que la
 * fenêtre d'acceptation est toujours ouverte, puis retourne à SEARCHING_EXECUTOR. Même
 * ordonnancement et mêmes messages que l'ancien contrôleur inline. La libération du prestataire
 * mobilité et la notification des masters restent décidées par l'appelant (effets de bord hors
 * transaction).
 */
async function declineMissionOffer({ missionId, actor }) {
  const provider = await findProviderForUser(actor.id);
  if (!provider) throw Object.assign(new Error('Accès interdit'), { status: 403 });

  const updated = await sequelize.transaction(async (transaction) => {
    const service = await Service.findByPk(missionId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!service) throw Object.assign(new Error('Mission introuvable'), { status: 404 });
    if (String(service.providerId) !== String(provider.id)) {
      throw Object.assign(new Error('Accès interdit'), { status: 403 });
    }
    if (
      service.missionStatus !== 'ASSIGNED' ||
      !service.acceptanceDeadlineAt ||
      new Date(service.acceptanceDeadlineAt).getTime() < Date.now()
    ) {
      throw Object.assign(
        new Error('Cette offre a expiré ou a déjà reçu une réponse. Actualisez sa prise en charge.'),
        { status: 409 }
      );
    }
    return transitionMissionStatus({
      service,
      transaction,
      toStatus: 'SEARCHING_EXECUTOR',
      actorType: 'provider',
      actorId: actor.id,
      extraFields: { providerId: null, vehicleId: null, acceptanceDeadlineAt: null },
    });
  });

  return { updated, providerId: provider.id };
}

module.exports = {
  acceptMissionOffer,
  declineMissionOffer,
};
