'use strict';

const { Op } = require('sequelize');
const { applyGeoScopeForModel } = require('../utils/geoScope');

function toSafeInt(v, fallback = null) {
  if (v === null || v === undefined || v === '') return fallback;
  const n = parseInt(String(v), 10);
  return Number.isNaN(n) ? fallback : n;
}

/**
 * Construit le `where` Sequelize de GET /properties (vue client/admin/agent) : filtres
 * type/status/city, recherche texte multi-champs, ACL (admin global : tout + filtre clientId
 * optionnel ; admin scopé : tout + filtre clientId optionnel, scope appliqué plus bas ; agent :
 * lecture scope seule, pas de filtre ownerId ; client : uniquement ses biens), filtres
 * countryId/regionId, puis scope géo strict (admin scopé/agent/client). Même ordonnancement et
 * mêmes résultats que l'ancien contrôleur inline.
 */
function resolvePropertyListWhere({ actor, query, Property, isGlobalAdmin }) {
  const { clientId, q } = query || {};
  const countryId = toSafeInt(query?.countryId ?? query?.country_id, null);
  const regionId = toSafeInt(query?.regionId ?? query?.region_id, null);

  const where = {};
  const whereAnd = [];
  for (const field of ['type', 'status', 'city']) {
    if (query[field]) where[field] = String(query[field]).trim();
  }

  if (q) {
    const like = { [Op.like]: `%${q}%` };
    whereAnd.push({
      [Op.or]: [
        { title: like },
        { description: like },
        { city: like },
        { address: like },
        { postalCode: like },
        { '$owner.firstName$': like },
        { '$owner.lastName$': like },
        { '$owner.email$': like },
      ],
    });
  }

  if (isGlobalAdmin(actor)) {
    if (clientId) where.ownerId = toSafeInt(clientId);
  } else if (actor.role === 'admin') {
    if (clientId) where.ownerId = toSafeInt(clientId);
  } else if (actor.role === 'agent') {
    // lecture seulement + scope (pas de filtre ownerId)
  } else if (actor.role === 'client') {
    where.ownerId = actor.id;
  }

  if (countryId) where.countryId = countryId;
  if (regionId) where.regionId = regionId;

  let finalWhere = whereAnd.length
    ? { ...where, [Op.and]: whereAnd }
    : where;

  finalWhere = applyGeoScopeForModel
    ? applyGeoScopeForModel(finalWhere, actor, Property, { includeClients: true })
    : finalWhere;

  return finalWhere;
}

/**
 * Construit le `where` Sequelize de GET /properties/by-client/:id (admin/master) : valide le
 * `clientId` (route param), filtre countryId/regionId, puis scope géo strict
 * (admin scopé/client). Même ordonnancement et mêmes messages que l'ancien contrôleur inline ;
 * lance une erreur `{status:400}` pour un `clientId` manquant/invalide.
 */
function resolvePropertyListByClientWhere({ actor, clientIdParam, query, Property }) {
  const cid = toSafeInt(clientIdParam);
  if (!cid) {
    throw Object.assign(new Error('clientId requis'), { status: 400 });
  }

  const countryId = toSafeInt(query?.countryId ?? query?.country_id, null);
  const regionId = toSafeInt(query?.regionId ?? query?.region_id, null);

  let where = { ownerId: cid };
  if (countryId) where.countryId = countryId;
  if (regionId) where.regionId = regionId;

  where = applyGeoScopeForModel
    ? applyGeoScopeForModel(where, actor, Property, { includeClients: true })
    : where;

  return where;
}

module.exports = {
  resolvePropertyListWhere,
  resolvePropertyListByClientWhere,
};
