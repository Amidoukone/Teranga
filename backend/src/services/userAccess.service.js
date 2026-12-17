'use strict';

const { Op } = require('sequelize');
const { Country } = require('../../models');
const { getUserGeoScope, isGlobalAdmin } = require('../utils/geoScope');
const { selectedGeo } = require('../utils/selectedGeo');

function toTrimOrNull(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

function isScopedAdmin(user) {
  if (!user || user.role !== 'admin') return false;
  return user.countryId != null || user.regionId != null;
}

function isAdminRole(role) {
  return String(role || '').trim().toLowerCase() === 'admin';
}

async function getCountryIsoById(countryId) {
  if (!countryId) return null;

  const record = await Country.findByPk(countryId, {
    attributes: ['isoCode', 'isActive'],
  });

  if (!record || record.isActive === false) return null;
  return record.isoCode || null;
}

async function canAccessUserByScope(actor, targetUser) {
  if (!actor || actor.role !== 'admin') return false;
  if (!targetUser) return false;

  if (isGlobalAdmin(actor)) return true;

  const actorScope = getUserGeoScope(actor);
  if (actorScope.regionId != null) {
    return String(targetUser.regionId ?? '') === String(actorScope.regionId);
  }
  if (actorScope.countryId != null) {
    if (String(targetUser.countryId ?? '') === String(actorScope.countryId)) {
      return true;
    }

    const actorIso = await getCountryIsoById(actorScope.countryId);
    const targetIso = toTrimOrNull(targetUser.country)?.toUpperCase() || null;
    return Boolean(actorIso && targetIso && actorIso === targetIso);
  }

  return false;
}

function assertGlobalAdminOnly(reqUser, errMessage) {
  if (!isGlobalAdmin(reqUser)) {
    const err = new Error(errMessage || 'Action reservee a un administrateur global');
    err.status = 403;
    throw err;
  }
}

/**
 * Restreint un where Sequelize sur User au perimetre geo de l'acteur (scope
 * admin pays/region), puis applique en plus la selection geo explicite de la
 * requete (filtre ?countryId=/?regionId= cote appelant, independant du scope).
 */
async function scopeUserWhereToActor(actor, where, query = {}) {
  let finalWhere = where;

  if (!isGlobalAdmin(actor)) {
    const scope = getUserGeoScope(actor);

    if (scope.regionId != null) {
      finalWhere = { ...finalWhere, regionId: scope.regionId };
    } else if (scope.countryId != null) {
      const scopeOr = [{ countryId: scope.countryId }];
      const actorIso = await getCountryIsoById(scope.countryId);

      if (actorIso) {
        scopeOr.push({
          [Op.and]: [{ countryId: null }, { regionId: null }, { country: actorIso }],
        });
      }

      const andFilters = Array.isArray(finalWhere[Op.and])
        ? [...finalWhere[Op.and]]
        : [];
      andFilters.push({ [Op.or]: scopeOr });
      finalWhere = { ...finalWhere, [Op.and]: andFilters };
    } else {
      finalWhere = { ...finalWhere, id: 0 };
    }
  }

  const selection = selectedGeo(query);
  const selectionClauses = [];
  if (selection.countryId) {
    const iso = await getCountryIsoById(selection.countryId);
    selectionClauses.push({
      [Op.or]: [
        { countryId: selection.countryId },
        ...(iso ? [{ countryId: null, regionId: null, country: iso }] : []),
      ],
    });
  }
  if (selection.regionId) selectionClauses.push({ regionId: selection.regionId });

  return { [Op.and]: [finalWhere, ...selectionClauses] };
}

module.exports = {
  isScopedAdmin,
  isAdminRole,
  getCountryIsoById,
  canAccessUserByScope,
  assertGlobalAdminOnly,
  scopeUserWhereToActor,
};

