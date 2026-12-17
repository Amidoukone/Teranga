'use strict';

const { Task, Transaction, Property, User, MissionCoordination } = require('../../models');
const { SERVICE_STATUSES, SERVICE_TYPES, canonicalizeServiceType } = require('../utils/labels');
const { canAccessGeoResource, getCountryIdByIso } = require('../utils/geoScope');
const { normalizeCurrency } = require('../utils/currency');
const { resolveExecutionTerritory } = require('./executionTerritory.service');
const { isServiceAvailable } = require('./localCatalog.service');

const ALLOWED_TYPES = new Set(Object.keys(SERVICE_TYPES));
const ALLOWED_STATUSES = new Set(Object.keys(SERVICE_STATUSES));

const UPDATABLE_FIELDS = [
  'title',
  'description',
  'contactPerson',
  'contactPhone',
  'address',
  'budget',
  'currency',
  'status',
  'type',
  'propertyId',
];

function toNullableNumber(v) {
  if (v === '' || v === undefined || v === null) return null;
  const normalized = String(v).trim().replace(',', '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

function toTrimOrNull(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

function toSafeInt(v, fallback = null) {
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? fallback : n;
}

// Copies locales de service.controller.js (évitent un require circulaire controller -> service
// -> controller) : un client est toujours autorisé ici, la propriété réelle de la ressource est
// vérifiée par les ACL métier appelantes, pas par le scope géo.
function canAccessByGeoScope(user, resource) {
  if (user?.role === 'client') return true;
  return canAccessGeoResource(resource, user);
}

async function canAssignAgentByGeoScope(service, agent) {
  if (!service || !agent) return false;

  // Cas moderne (countryId/regionId renseignés)
  if (canAccessGeoResource(service, agent)) return true;

  // Compat legacy: certains agents n'ont pas encore countryId/regionId,
  // mais ont un ISO dans `country` (ex: "SN").
  const agentCountryIso = toTrimOrNull(agent?.country)?.toUpperCase() || null;
  const serviceCountryId = toSafeInt(service?.countryId);
  const serviceRegionId = toSafeInt(service?.regionId);

  // Si le service est scoped à une région, on reste strict (pas d'inférence legacy fiable).
  if (serviceRegionId) return false;
  if (!serviceCountryId || !agentCountryIso) return false;

  const agentCountryId = await getCountryIdByIso(agentCountryIso);
  if (!agentCountryId) return false;

  return String(agentCountryId) === String(serviceCountryId);
}

/**
 * Résout le `updates` prêt à passer à `service.update()` pour PATCH /services/:id : normalisation
 * des champs modifiables (type/statut/budget/devise/bien), recalcul du périmètre géo si le bien
 * change, blocage du déplacement de périmètre une fois le service démarré ou son historique
 * créé, vérification de couverture de l'agent affecté, et disponibilité catalogue local. Même
 * ordonnancement et mêmes messages que l'ancien contrôleur inline ; lance une erreur `{status}`
 * pour chaque cas auparavant une réponse HTTP directe.
 */
async function resolveServiceUpdate({ actor, service, body }) {
  const updates = {};
  for (const field of UPDATABLE_FIELDS) {
    if (field in (body || {})) updates[field] = body[field];
  }

  if ('type' in updates) {
    const normalizedType = canonicalizeServiceType(updates.type, null);
    if (!normalizedType || !ALLOWED_TYPES.has(normalizedType)) {
      throw Object.assign(new Error('Type de service invalide'), { status: 400 });
    }
    updates.type = normalizedType;
  }

  if ('status' in updates) {
    const nextStatus = toTrimOrNull(updates.status);
    if (!nextStatus || !ALLOWED_STATUSES.has(nextStatus)) {
      throw Object.assign(new Error('Statut de service invalide'), { status: 400 });
    }
    const coordination = MissionCoordination
      ? await MissionCoordination.findOne({ where: { serviceId: service.id } })
      : null;
    if (coordination && nextStatus !== service.status) {
      throw Object.assign(
        new Error(
          'Utilisez les actions de démarrage, de compte rendu et de validation du service pour changer son étape.'
        ),
        { status: 409 }
      );
    }
    updates.status = nextStatus;
  }

  if ('budget' in updates) {
    updates.budget = toNullableNumber(updates.budget);
  }

  if ('currency' in updates) {
    updates.currency = normalizeCurrency(updates.currency, service.currency || 'XOF');
  }

  if ('propertyId' in updates) {
    const newPid = toSafeInt(updates.propertyId);
    if (!newPid) {
      updates.propertyId = null;
    } else {
      const property = await Property.findByPk(newPid);
      if (!property) {
        throw Object.assign(new Error('Bien immobilier introuvable'), { status: 400 });
      }
      if (String(property.ownerId) !== String(service.clientId)) {
        throw Object.assign(
          new Error("Ce bien n'appartient pas à l'utilisateur connecté"),
          { status: 403 }
        );
      }
      updates.propertyId = newPid;
      updates.countryId = property.countryId ?? service.countryId;
      updates.regionId =
        property.regionId ??
        (String(updates.countryId) === String(service.countryId) ? service.regionId : null);
    }
  }

  const nextScope = {
    countryId: updates.countryId !== undefined ? updates.countryId : service.countryId,
    regionId: updates.regionId !== undefined ? updates.regionId : service.regionId,
  };

  if (!canAccessByGeoScope(actor, nextScope)) {
    throw Object.assign(new Error('Mise à jour hors scope géographique'), { status: 403 });
  }

  const territoryChanged =
    String(nextScope.countryId ?? '') !== String(service.countryId ?? '') ||
    String(nextScope.regionId ?? '') !== String(service.regionId ?? '');

  if (territoryChanged) {
    const history = await Promise.all([
      Task.count({ where: { serviceId: service.id } }),
      Transaction.count({ where: { serviceId: service.id } }),
    ]);
    if (service.status !== 'created' || history.some(Boolean)) {
      throw Object.assign(
        new Error(
          'Le périmètre ne peut plus être déplacé après le début du service ou la création de son historique'
        ),
        { status: 409 }
      );
    }
    const territory = await resolveExecutionTerritory(nextScope.countryId, nextScope.regionId);
    if (territory.error) {
      throw Object.assign(new Error(territory.error), { status: 400 });
    }
    updates.countryId = territory.countryId;
    if (service.agentId) {
      const agent = await User.findByPk(service.agentId);
      if (!(await canAssignAgentByGeoScope(nextScope, agent))) {
        throw Object.assign(
          new Error('L’agent affecté ne couvre pas le nouveau périmètre du service'),
          { status: 409 }
        );
      }
    }
  }

  if (territoryChanged || (updates.type !== undefined && updates.type !== service.type)) {
    if (
      !(await isServiceAvailable({
        ...nextScope,
        tradeCategoryId: service.tradeCategoryId,
        serviceType: updates.type || service.type,
      }))
    ) {
      throw Object.assign(
        new Error('Service indisponible dans le catalogue local actif'),
        { status: 409 }
      );
    }
  }

  return updates;
}

module.exports = {
  resolveServiceUpdate,
};
