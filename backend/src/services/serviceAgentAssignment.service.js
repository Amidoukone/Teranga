'use strict';

const { Service, TradeCategory, User, Property } = require('../../models');
const { canAccessGeoResource, getCountryIdByIso } = require('../utils/geoScope');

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
 * Affecte un agent à un service classique (POST /services/assign-agent), à l'intérieur d'une
 * transaction déjà ouverte par l'appelant (verrou sur la ligne `Service`, cf. `lock: true`,
 * nécessaire pour éviter une double affectation concurrente). Mêmes vérifications et mêmes
 * messages que l'ancien contrôleur inline : filière taxi/livraison réservée aux chauffeurs/
 * livreurs, scope géo du service et de l'agent, statut terminal, réaffectation d'un service déjà
 * démarré. Lance une erreur `{status}` pour chaque cas, à charge de l'appelant de la traduire en
 * réponse HTTP.
 */
async function assignAgentToService({ actor, serviceId, agentId, transaction }) {
  const service = await Service.findByPk(serviceId, { transaction, lock: true });
  if (!service) {
    throw Object.assign(new Error('Service introuvable'), { status: 404 });
  }

  const tradeCategory = service.tradeCategoryId
    ? await TradeCategory.findByPk(service.tradeCategoryId, { attributes: ['slug'], transaction })
    : null;
  if (['mobilite', 'livraison'].includes(tradeCategory?.slug)) {
    throw Object.assign(
      new Error(
        'Les courses taxi et les livraisons doivent etre affectees uniquement a un chauffeur ou livreur'
      ),
      { status: 400 }
    );
  }

  // 🔐 Scope géographique (strict)
  if (!canAccessByGeoScope(actor, service)) {
    throw Object.assign(new Error('Service hors scope géographique'), { status: 403 });
  }

  if (['completed', 'validated'].includes(service.status)) {
    throw Object.assign(new Error("Impossible d'assigner un service terminé/validé"), { status: 400 });
  }

  const agent = await User.findByPk(agentId, { transaction });
  if (!agent || agent.role !== 'agent') {
    throw Object.assign(new Error("agentId invalide : ce n'est pas un agent"), { status: 400 });
  }

  if (!(await canAssignAgentByGeoScope(service, agent))) {
    throw Object.assign(new Error('Agent hors scope géographique'), { status: 403 });
  }

  if (service.status !== 'created' && String(service.agentId) !== String(agent.id)) {
    throw Object.assign(
      new Error('Un service commencé doit être repris par le responsable avant réaffectation'),
      { status: 409 }
    );
  }
  await service.update({ agentId: agent.id, status: service.status }, { transaction });

  return service.reload({
    include: [
      { model: User, as: 'client', attributes: ['id', 'firstName', 'lastName', 'email'] },
      { model: User, as: 'creator', attributes: ['id', 'firstName', 'lastName', 'email'] },
      { model: User, as: 'agent', attributes: ['id', 'firstName', 'lastName', 'email'] },
      { model: Property, as: 'property', attributes: ['id', 'title', 'city'] },
    ],
    transaction,
  });
}

module.exports = {
  assignAgentToService,
};
