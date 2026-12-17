'use strict';

const { Op, Sequelize } = require('sequelize');
const { User, Country } = require('../../models');
const { canAccessGeoResource, getUserGeoScope, isGlobalAdmin } = require('../utils/geoScope');

function toSafeInt(v, fallback = null) {
  if (v === null || v === undefined || v === '') return fallback;
  const n = parseInt(String(v), 10);
  return Number.isNaN(n) ? fallback : n;
}

function toTrimOrNull(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

function toScopeFromObj(obj) {
  if (!obj) return { countryId: null, regionId: null };
  return {
    countryId: toSafeInt(obj.countryId ?? obj.country_id, null),
    regionId: toSafeInt(obj.regionId ?? obj.region_id, null),
  };
}

// Copie locale de property.controller.js#canAccessByGeoScope (évite un require circulaire
// controller -> service -> controller).
function canAccessByGeoScope(user, resource) {
  return canAccessGeoResource(resource, user);
}

async function resolveCountryIdFromLegacy(countryValue) {
  const trimmed = toTrimOrNull(countryValue);
  if (!trimmed) return null;

  const isoCandidate = trimmed.length === 2 ? trimmed.toUpperCase() : null;
  const normalizedName = trimmed.toLowerCase();

  const record = await Country.findOne({
    where: {
      isActive: true,
      [Op.or]: [
        isoCandidate ? { isoCode: isoCandidate } : null,
        Sequelize.where(Sequelize.fn('lower', Sequelize.col('name')), normalizedName),
      ].filter(Boolean),
    },
    attributes: ['id'],
  });

  return record ? record.id : null;
}

/**
 * Résout le propriétaire cible d'un bien (POST /properties) : un admin peut créer pour un client
 * (ownerId/clientId ou ownerEmail), sinon le propriétaire est l'acteur lui-même. Même
 * ordonnancement et mêmes messages que l'ancien contrôleur inline ; lance une erreur
 * `{status:400}` pour chaque cas auparavant une réponse HTTP directe. Appelée **avant**
 * l'upload des photos (aucune compensation à faire sur ces rejets).
 */
async function resolvePropertyOwner({ actor, body }) {
  const { ownerId, clientId, ownerEmail } = body || {};

  let targetOwnerId = actor.id;
  let targetOwner = actor;

  if (actor.role === 'admin') {
    const candidateId = toSafeInt(ownerId) || toSafeInt(clientId) || null;

    if (candidateId) {
      const user = await User.findByPk(candidateId);
      if (!user) {
        throw Object.assign(new Error('ownerId/clientId invalide'), { status: 400 });
      }
      if (user.role !== 'client') {
        throw Object.assign(new Error('Le propriétaire doit être un client'), { status: 400 });
      }
      targetOwnerId = user.id;
      targetOwner = user;
    } else if (ownerEmail) {
      const user = await User.findOne({ where: { email: ownerEmail } });
      if (!user || user.role !== 'client') {
        throw Object.assign(new Error('ownerEmail invalide ou non client'), { status: 400 });
      }
      targetOwnerId = user.id;
      targetOwner = user;
    }
  }

  return { targetOwnerId, targetOwner };
}

/**
 * Résout le pays/région final d'un bien à la création, à partir de la saisie admin, du scope du
 * propriétaire cible, ou en dernier recours d'un pays legacy (string) — puis vérifie que l'acteur
 * reste dans son propre scope géo. Même ordonnancement et mêmes messages que l'ancien contrôleur
 * inline ; lance une erreur `{status:403}` pour chaque rejet de scope. Appelée **après** l'upload
 * des photos : à charge de l'appelant de les nettoyer (`deleteImageKitFiles`) sur rejet.
 */
async function resolvePropertyGeoScope({ actor, targetOwner, body }) {
  const { countryId, regionId, country_id, region_id } = body || {};

  const desiredCountryId = toSafeInt(countryId ?? country_id, null);
  const desiredRegionId = toSafeInt(regionId ?? region_id, null);
  const ownerScope = toScopeFromObj(targetOwner);
  let fallbackCountryId = desiredCountryId !== null ? desiredCountryId : ownerScope.countryId;
  const fallbackRegionId = desiredRegionId !== null ? desiredRegionId : ownerScope.regionId;

  if (fallbackCountryId === null && targetOwner?.country) {
    fallbackCountryId = await resolveCountryIdFromLegacy(targetOwner.country);
  }

  let finalCountryId = null;
  let finalRegionId = null;

  if (isGlobalAdmin(actor)) {
    finalCountryId = fallbackCountryId;
    finalRegionId = fallbackRegionId;
  } else if (actor.role === 'admin') {
    const scope = getUserGeoScope ? getUserGeoScope(actor) : { countryId: null, regionId: null };

    // si scope region => on force region (et country optionnel)
    if (scope.regionId) {
      finalRegionId = scope.regionId;
      finalCountryId = scope.countryId ?? fallbackCountryId ?? null;

      if (fallbackRegionId && String(fallbackRegionId) !== String(scope.regionId)) {
        throw Object.assign(new Error('regionId hors scope'), { status: 403 });
      }
      if (scope.countryId && fallbackCountryId && String(fallbackCountryId) !== String(scope.countryId)) {
        throw Object.assign(new Error('countryId hors scope'), { status: 403 });
      }
    } else if (scope.countryId) {
      finalCountryId = scope.countryId;
      finalRegionId = fallbackRegionId ?? null;

      if (fallbackCountryId && String(fallbackCountryId) !== String(scope.countryId)) {
        throw Object.assign(new Error('countryId hors scope'), { status: 403 });
      }
    } else {
      // admin scoped sans scope réel => fallback permissif
      finalCountryId = fallbackCountryId;
      finalRegionId = fallbackRegionId;
    }
  } else {
    finalCountryId = fallbackCountryId;
    finalRegionId = fallbackRegionId;
  }

  if (!isGlobalAdmin(actor)) {
    const targetScope = { countryId: finalCountryId, regionId: finalRegionId };
    if (!canAccessByGeoScope(actor, targetScope)) {
      throw Object.assign(new Error('countryId/regionId hors scope'), { status: 403 });
    }
  }

  return { countryId: finalCountryId, regionId: finalRegionId };
}

/**
 * Résout les champs `countryId`/`regionId` modifiés lors d'une mise à jour de bien (PATCH
 * /properties/:id) : admin global libre, admin scopé limité à son périmètre (région prioritaire
 * sur pays), client/agent jamais autorisés à déplacer le territoire (le bloc entier est ignoré
 * pour eux — la vérification finale de scope porte alors sur le territoire *inchangé* du bien).
 * Vérifie ensuite que l'acteur reste dans son propre scope sur le résultat final. Même
 * ordonnancement et mêmes messages que l'ancien contrôleur inline ; lance une erreur
 * `{status:403}` pour chaque rejet. Retourne seulement les champs réellement modifiés, à fusionner
 * dans `updates` par l'appelant — contrairement à `resolvePropertyGeoScope` (création), pas
 * besoin d'async ici : aucune résolution legacy par nom de pays sur une mise à jour.
 */
function resolvePropertyUpdateGeoScope({ actor, property, body }) {
  const updates = {};
  const isAdminOrMaster = actor.role === 'admin';

  if (isAdminOrMaster) {
    const desiredCountryId = toSafeInt(body?.countryId ?? body?.country_id, null);
    const desiredRegionId = toSafeInt(body?.regionId ?? body?.region_id, null);

    if (isGlobalAdmin(actor)) {
      if (body?.countryId !== undefined || body?.country_id !== undefined) {
        updates.countryId = desiredCountryId;
      }
      if (body?.regionId !== undefined || body?.region_id !== undefined) {
        updates.regionId = desiredRegionId;
      }
    } else {
      const scope = getUserGeoScope ? getUserGeoScope(actor) : { countryId: null, regionId: null };

      // scope région prioritaire
      if (scope.regionId) {
        if (desiredRegionId && String(desiredRegionId) !== String(scope.regionId)) {
          throw Object.assign(new Error('regionId hors scope'), { status: 403 });
        }
        updates.regionId = scope.regionId;
        updates.countryId = scope.countryId ?? desiredCountryId ?? property.countryId ?? null;
      } else if (scope.countryId) {
        if (desiredCountryId && String(desiredCountryId) !== String(scope.countryId)) {
          throw Object.assign(new Error('countryId hors scope'), { status: 403 });
        }
        updates.countryId = scope.countryId;
        if (body?.regionId !== undefined || body?.region_id !== undefined) {
          updates.regionId = desiredRegionId;
        }
      }
    }
  }

  if (!isGlobalAdmin(actor)) {
    const nextScope = {
      countryId: updates.countryId ?? property.countryId,
      regionId: updates.regionId ?? property.regionId,
    };
    if (!canAccessByGeoScope(actor, nextScope)) {
      throw Object.assign(new Error('Mise à jour hors scope géographique'), { status: 403 });
    }
  }

  return updates;
}

module.exports = {
  resolvePropertyOwner,
  resolvePropertyGeoScope,
  resolvePropertyUpdateGeoScope,
};
