'use strict';

const { Op } = require('sequelize');
const { Service } = require('../../models');
const { SERVICE_STATUSES, SERVICE_TYPES, canonicalizeServiceType } = require('../utils/labels');
const { applyGeoScopeForModel } = require('../utils/geoScope');

const ALLOWED_TYPES = new Set(Object.keys(SERVICE_TYPES));
const ALLOWED_STATUSES = new Set(Object.keys(SERVICE_STATUSES));
const VALID_VIEWS = ['active', 'history'];

function toTrimOrNull(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

function toSafeInt(v, fallback = null) {
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? fallback : n;
}

// Copie locale de service.controller.js#applyServiceGeoScope (évite un require circulaire
// controller -> service -> controller).
function applyServiceGeoScope(where = {}, user) {
  if (user?.role === 'client') return where;
  return applyGeoScopeForModel
    ? applyGeoScopeForModel(where, user, Service, { includeClients: true })
    : where;
}

/**
 * Construit le `where` Sequelize de GET /services/agent (services classiques exécutés par
 * l'agent connecté — les missions filière supervisées utilisent /missions/mine, pas cet
 * endpoint, d'où le `tradeCategoryId: null` forcé). Même ordonnancement et mêmes messages que
 * l'ancien contrôleur inline ; lance une erreur `{status:400}` pour une `view` invalide.
 */
async function resolveServiceAgentListWhere({ actor, query }) {
  const view = toTrimOrNull(query?.view);
  if (view && !VALID_VIEWS.includes(view)) {
    throw Object.assign(new Error('Vue de travail invalide'), { status: 400 });
  }
  const q = toTrimOrNull(query?.q);
  const status = toTrimOrNull(query?.status);
  const type = canonicalizeServiceType(query?.type, null);
  const propertyId = toSafeInt(query?.propertyId);
  const countryId = toSafeInt(query?.countryId ?? query?.country_id);
  const regionId = toSafeInt(query?.regionId ?? query?.region_id);

  // Cette page est reservee aux services classiques executes par un agent.
  // Les missions par filiere supervisees utilisent le suivi /missions/mine.
  let where = {
    agentId: actor.id,
    executionType: 'agent',
    tradeCategoryId: null,
  };
  if (view === 'active') where.status = { [Op.ne]: 'validated' };
  if (view === 'history') where.status = 'validated';
  const andWhere = [];

  if (status && ALLOWED_STATUSES.has(status)) where.status = status;
  if (type && ALLOWED_TYPES.has(type)) where.type = type;
  if (propertyId) where.propertyId = propertyId;
  if (countryId) where.countryId = countryId;
  if (regionId) where.regionId = regionId;

  if (q) {
    const like = { [Op.like]: `%${q}%` };
    andWhere.push({
      [Op.or]: [
        { title: like },
        { description: like },
        { address: like },
        { contactPerson: like },
        { contactPhone: like },
        { '$client.firstName$': like },
        { '$client.lastName$': like },
        { '$client.email$': like },
        { '$property.title$': like },
        { '$property.address$': like },
        { '$property.city$': like },
      ],
    });
  }

  if (andWhere.length > 0) {
    where = { ...where, [Op.and]: andWhere };
  }

  where = applyServiceGeoScope(where, actor);

  return where;
}

module.exports = {
  resolveServiceAgentListWhere,
};
