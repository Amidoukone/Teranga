'use strict';

const { Op } = require('sequelize');
const { Provider, TradeCategory, Service, User, Vehicle } = require('../../models');
const { canAccessGeoResource } = require('../utils/geoScope');
const { isProviderCountryMatchesMission } = require('../utils/providerScope');
const { findEligibleVehicleForProvider } = require('./mobilityCompliance.service');
const { transitionMissionStatus, ACTIVE_STATUSES } = require('./missionStatus.service');

// Filières nécessitant un point de départ distinct de la destination — copie locale de la
// constante de mission.controller.js (évite un require circulaire controller -> service ->
// controller). Seul `releaseMobilityProviderIfEligible` en a besoin en interne.
const PICKUP_REQUIRED_SLUGS = ['livraison', 'mobilite'];

const DEFAULT_ACCEPTANCE_WINDOW_SECONDS = 5 * 60;
const MIN_ACCEPTANCE_WINDOW_SECONDS = 2 * 60;
const MAX_ACCEPTANCE_WINDOW_SECONDS = 15 * 60;

function getAcceptanceWindowSeconds() {
  const configured = Number(process.env.MISSION_ACCEPTANCE_WINDOW_SECONDS);
  if (
    !Number.isFinite(configured) ||
    configured < MIN_ACCEPTANCE_WINDOW_SECONDS ||
    configured > MAX_ACCEPTANCE_WINDOW_SECONDS
  ) {
    return DEFAULT_ACCEPTANCE_WINDOW_SECONDS;
  }
  return Math.round(configured);
}

async function findActiveProviderForTradeCategory(providerId, tradeCategoryId) {
  return Provider.findOne({
    where: { id: providerId, status: 'active' },
    include: [
      {
        model: TradeCategory,
        as: 'tradeCategories',
        where: { id: tradeCategoryId },
        required: true,
        attributes: [],
      },
    ],
  });
}

async function releaseMobilityProviderIfEligible(providerId) {
  if (!providerId) return false;
  const provider = await Provider.findByPk(providerId, {
    include: [{ model: TradeCategory, as: 'tradeCategories', attributes: ['slug'], through: { attributes: [] } }],
  });
  if (!provider) return false;
  const activeMissionCount = await Service.count({
    where: { providerId, missionStatus: { [Op.in]: ACTIVE_STATUSES } },
  });
  if (activeMissionCount) return false;
  const transport =
    !Array.isArray(provider.tradeCategories) ||
    provider.tradeCategories.some((category) => PICKUP_REQUIRED_SLUGS.includes(category.slug));
  const eligibility =
    provider.status === 'active' && transport
      ? await findEligibleVehicleForProvider({ provider, requestedVehicleType: null })
      : { vehicle: null };
  const availabilityStatus =
    provider.status === 'active' && (!transport || eligibility.vehicle) ? 'available' : 'offline';
  const [released] = await Provider.update(
    { availabilityStatus },
    { where: { id: provider.id, availabilityStatus: 'busy' } }
  );
  return released === 1;
}

/**
 * Résout l'assignation/réassignation/désassignation agent+prestataire d'une mission
 * (POST .../assign) : même logique et même ordonnancement que l'ancien contrôleur inline,
 * y compris la réservation optimiste du prestataire mobilité (`Provider.update` conditionnel).
 *
 * Si une erreur survient APRÈS la réservation (ex. transition d'état en échec), l'erreur
 * levée porte `reservedMobilityProviderId` pour que l'appelant puisse quand même libérer la
 * réservation — un échec survenant *après* le retour de cette fonction (ex. phase de
 * persistance du contrôleur) reste à la charge de l'appelant via la valeur déjà retournée.
 */
async function resolveMissionAssignment({
  service,
  tradeCategory,
  isMobility,
  isDriverOnlyMission,
  isPickupRequiredCategory,
  agentId,
  providerId,
  vehicleId,
  actorId,
}) {
  let directUpdates = isDriverOnlyMission && service.agentId ? { agentId: null } : {};
  let shouldNotify = false;
  let mobilityProviderToRelease = null;
  let mobilityAssignmentGuard = null;
  let reservedMobilityProviderId = null;

  try {
    // --- Agent superviseur : réservé aux filières hors Taxi/Livraison. ---
    if (agentId !== undefined) {
      if (agentId === null) {
        directUpdates.agentId = null;
      } else {
        const agent = await User.findByPk(agentId);
        if (!agent || agent.role !== 'agent') {
          throw Object.assign(new Error("agentId invalide : ce n'est pas un agent"), { status: 400 });
        }
        if (!canAccessGeoResource(service, agent)) {
          throw Object.assign(new Error('Agent hors scope géographique'), { status: 403 });
        }
        directUpdates.agentId = agent.id;
      }
      shouldNotify = true;
    }

    // --- Prestataire : exécutant, pilote la machine à états. ---
    if (providerId !== undefined) {
      if (providerId === null) {
        mobilityProviderToRelease = isMobility ? service.providerId : null;
        if (['CREATED', 'SEARCHING_EXECUTOR'].includes(service.missionStatus)) {
          // Deja sans prestataire : supprimer aussi un eventuel vehicule devenu orphelin.
          if (service.vehicleId) {
            directUpdates.vehicleId = null;
            shouldNotify = true;
          }
        } else if (['ASSIGNED', 'EN_ROUTE'].includes(service.missionStatus)) {
          service = await transitionMissionStatus({
            service,
            toStatus: 'SEARCHING_EXECUTOR',
            actorType: 'admin',
            actorId,
            extraFields: { providerId: null, vehicleId: null, ...directUpdates },
          });
          directUpdates = {};
          shouldNotify = true;
        } else {
          throw Object.assign(
            new Error('Impossible de désassigner à ce stade, réassignez directement un autre prestataire'),
            { status: 400 }
          );
        }
      } else {
        const provider = await findActiveProviderForTradeCategory(providerId, service.tradeCategoryId);
        if (!provider) {
          throw Object.assign(
            new Error('Prestataire invalide, inactif, ou ne couvrant pas cette filière'),
            { status: 400 }
          );
        }

        // Couverture géographique : indépendant du scope de l'admin qui assigne (un admin
        // global n'a pas de restriction de scope, cf. isGlobalAdmin) — c'est le prestataire qui
        // doit couvrir le PAYS de destination réel de la mission, jamais l'inverse.
        if (!(await isProviderCountryMatchesMission(service, provider))) {
          throw Object.assign(
            new Error('Ce prestataire ne couvre pas le pays de destination de cette mission'),
            { status: 400 }
          );
        }
        if (tradeCategory?.slug === 'livraison' && service.packageType === 'bulky') {
          const hasCar = await Vehicle.count({
            where: { providerId: provider.id, status: 'active', vehicleType: 'car' },
          });
          if (!hasCar) {
            throw Object.assign(
              new Error('Un véhicule adapté est requis pour un colis volumineux'),
              { status: 400 }
            );
          }
        }
        if (isMobility && service.providerId && String(service.providerId) !== String(provider.id)) {
          mobilityProviderToRelease = service.providerId;
        }

        let assignedVehicle = null;
        if (isMobility) {
          const canAssignFromCurrentState = [
            'CREATED',
            'SEARCHING_EXECUTOR',
            'ASSIGNED',
            'EN_ROUTE',
            'ON_SITE',
            'IN_PROGRESS',
          ].includes(service.missionStatus);
          if (!canAssignFromCurrentState) {
            throw Object.assign(
              new Error('Cette mission ne peut pas etre (re)assignee dans son etat actuel'),
              { status: 400 }
            );
          }
          if (provider.availabilityStatus !== 'available') {
            throw Object.assign(new Error("Ce chauffeur n'est plus disponible"), { status: 400 });
          }
          const eligibility = await findEligibleVehicleForProvider({
            provider,
            requestedVehicleType: service.requestedVehicleType || 'motorcycle',
            vehicleId: vehicleId || null,
          });
          if (!eligibility.vehicle) {
            const issues = [...eligibility.driverIssues, ...eligibility.vehicleIssues];
            throw Object.assign(new Error(`Chauffeur ou vehicule non conforme : ${issues.join(', ')}`), {
              status: 400,
              complianceIssues: issues,
            });
          }
          assignedVehicle = eligibility.vehicle;

          const activeMissionCount = await Service.count({
            where: {
              id: { [Op.ne]: service.id },
              providerId: provider.id,
              missionStatus: { [Op.in]: ACTIVE_STATUSES },
            },
          });
          if (activeMissionCount > 0) {
            throw Object.assign(new Error('Ce chauffeur a deja une course en cours'), { status: 409 });
          }
          const [reserved] = await Provider.update(
            { availabilityStatus: 'busy' },
            { where: { id: provider.id, status: 'active', availabilityStatus: 'available' } }
          );
          if (reserved !== 1) {
            throw Object.assign(new Error("Ce chauffeur vient d'etre reserve"), { status: 409 });
          }
          reservedMobilityProviderId = provider.id;
        }

        // Fenêtre d'acceptation (docs/DEV_SPEC_TERANGA_v5_PHASE2.md §5.2) — uniquement filière
        // Mobilité, NULL partout ailleurs (comportement inchangé pour les autres filières).
        let acceptanceDeadlineAt = null;
        if (service.tradeCategoryId) {
          // Dispatch partagé (docs/DEV_SPEC_TERANGA_v6_PHASE3.md §3) : la fenêtre d'acceptation
          // n'est pas spécifique à Mobilité, seule cette condition la limitait artificiellement.
          if (isPickupRequiredCategory) {
            acceptanceDeadlineAt = new Date(Date.now() + getAcceptanceWindowSeconds() * 1000);
          }
        }

        if (['CREATED', 'SEARCHING_EXECUTOR'].includes(service.missionStatus)) {
          if (service.missionStatus === 'CREATED') {
            service = await transitionMissionStatus({
              service,
              toStatus: 'SEARCHING_EXECUTOR',
              actorType: 'system',
              actorId: null,
            });
          }
          service = await transitionMissionStatus({
            service,
            toStatus: 'ASSIGNED',
            actorType: 'admin',
            actorId,
            extraFields: {
              providerId: provider.id,
              vehicleId: assignedVehicle?.id || null,
              acceptanceDeadlineAt,
              ...directUpdates,
            },
          });
          directUpdates = {};
        } else if (['ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS'].includes(service.missionStatus)) {
          // Réassignation vers un autre exécutant : pas de transition d'état, un nouvel exécutant
          // prend la suite immédiatement.
          directUpdates.providerId = provider.id;
          directUpdates.vehicleId = assignedVehicle?.id || null;
          directUpdates.acceptanceDeadlineAt = acceptanceDeadlineAt;
          if (isMobility) {
            mobilityAssignmentGuard = {
              providerId: service.providerId,
              missionStatus: service.missionStatus,
            };
          }
        } else {
          throw Object.assign(new Error('Cette mission ne peut pas être (ré)assignée dans son état actuel'), {
            status: 400,
          });
        }
        shouldNotify = true;
      }
    }

    return {
      service,
      directUpdates,
      shouldNotify,
      mobilityProviderToRelease,
      mobilityAssignmentGuard,
      reservedMobilityProviderId,
    };
  } catch (err) {
    if (reservedMobilityProviderId) {
      err.reservedMobilityProviderId = reservedMobilityProviderId;
    }
    throw err;
  }
}

module.exports = {
  findActiveProviderForTradeCategory,
  releaseMobilityProviderIfEligible,
  resolveMissionAssignment,
};
