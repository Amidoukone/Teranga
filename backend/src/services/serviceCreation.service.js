'use strict';

const { Op, Sequelize } = require('sequelize');
const { Country, Property, TradeCategory, User } = require('../../models');
const { SERVICE_TYPES, canonicalizeServiceType } = require('../utils/labels');
const { canAccessGeoResource, getUserGeoScope } = require('../utils/geoScope');
const { resolveExecutionTerritory } = require('./executionTerritory.service');
const { isServiceAvailable } = require('./localCatalog.service');

const ALLOWED_TYPES = new Set(Object.keys(SERVICE_TYPES));

function toTrimOrNull(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

function toSafeInt(v, fallback = null) {
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? fallback : n;
}

// Copie locale de service.controller.js#canAccessByGeoScope (évite un require circulaire
// controller -> service -> controller) : un client est toujours autorisé ici, la propriété
// réelle de la ressource est vérifiée par les ACL métier appelantes, pas par le scope géo.
function canAccessByGeoScope(user, resource) {
  if (user?.role === 'client') return true;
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
 * Résout tout le contexte de création d'un service classique (POST /services) : validation
 * filière/type/titre, résolution du bien et de son propriétaire, résolution du client cible
 * (admin vs auto-client), résolution pays/région (bien > saisie admin > scope client > legacy),
 * vérification du scope géo de l'acteur, et disponibilité catalogue local. Même ordonnancement
 * et mêmes messages d'erreur que l'ancien contrôleur inline ; lance une erreur `{status}` pour
 * chaque cas auparavant une réponse HTTP directe.
 */
async function resolveServiceCreationContext({ actor, body }) {
  const { type, title, clientId, countryId, regionId, executionType, tradeCategoryId } = body || {};
  const propertyId = toSafeInt(body?.propertyId);

  // 🛠️ Teranga Pro (Lot 2, docs/DEV_SPEC_TERANGA_v3.md section 3.2) : colonnes
  // additives posées au Lot 1, câblées ici. Optionnelles, rétro-compatibles —
  // une création sans ces champs se comporte exactement comme avant.
  const normalizedExecutionType = ['agent', 'provider'].includes(executionType) ? executionType : 'agent';
  const safeTradeCategoryId = toSafeInt(tradeCategoryId);
  let tradeCategory = null;
  if (safeTradeCategoryId) {
    tradeCategory = await TradeCategory.findOne({
      where: { id: safeTradeCategoryId, isActive: true },
    });
    if (!tradeCategory) {
      throw Object.assign(new Error('Filière invalide ou inactive'), { status: 400 });
    }
  }

  const normalizedType = canonicalizeServiceType(type, null);
  if (!normalizedType || !ALLOWED_TYPES.has(normalizedType)) {
    throw Object.assign(new Error('Type de service invalide'), { status: 400 });
  }

  const trimmedTitle = String(title || '').trim();
  if (!trimmedTitle) {
    throw Object.assign(new Error('Titre requis'), { status: 400 });
  }

  let property = null;
  if (propertyId) {
    property = await Property.findByPk(propertyId);
    if (!property) {
      throw Object.assign(new Error('Bien immobilier introuvable'), { status: 400 });
    }
  }

  let targetClientId = actor.id;
  let targetClient = actor;

  if (actor.role === 'admin') {
    const parsedClientId = toSafeInt(clientId);
    if (!parsedClientId) {
      throw Object.assign(new Error('clientId requis pour un admin'), { status: 400 });
    }

    const user = await User.findByPk(parsedClientId);
    if (!user || user.role !== 'client') {
      throw Object.assign(new Error('clientId invalide (doit être un client)'), { status: 400 });
    }

    targetClientId = user.id;
    targetClient = user;

    if (property && String(property.ownerId) !== String(targetClientId)) {
      throw Object.assign(
        new Error("Le bien sélectionné n'appartient pas au client choisi"),
        { status: 400 }
      );
    }
  } else if (property && String(property.ownerId) !== String(actor.id)) {
    throw Object.assign(
      new Error("Ce bien n'appartient pas à l'utilisateur connecté"),
      { status: 403 }
    );
  }

  const clientScope = getUserGeoScope
    ? getUserGeoScope(targetClient)
    : {
        countryId: toSafeInt(targetClient?.countryId),
        regionId: toSafeInt(targetClient?.regionId),
      };

  const desiredCountryId = toSafeInt(countryId);
  const desiredRegionId = toSafeInt(regionId);

  let resolvedCountryId =
    property?.countryId ??
    (actor.role === 'admin' ? desiredCountryId ?? clientScope.countryId ?? null : clientScope.countryId ?? null);

  let resolvedRegionId =
    property?.regionId ??
    (actor.role === 'admin' ? desiredRegionId ?? clientScope.regionId ?? null : clientScope.regionId ?? null);

  if (resolvedCountryId === null && targetClient?.country) {
    resolvedCountryId = await resolveCountryIdFromLegacy(targetClient.country);
  }
  if (!property?.regionId && !desiredRegionId && String(resolvedCountryId) !== String(clientScope.countryId)) {
    resolvedRegionId = null;
  }

  const territory = await resolveExecutionTerritory(resolvedCountryId, resolvedRegionId);
  if (territory.error) {
    throw Object.assign(new Error(territory.error), { status: 400 });
  }
  resolvedCountryId = territory.countryId;

  if (!canAccessByGeoScope(actor, { countryId: resolvedCountryId, regionId: resolvedRegionId })) {
    throw Object.assign(new Error('Création hors scope géographique'), { status: 403 });
  }

  const executionCountry = territory.country;

  if (
    !(await isServiceAvailable({
      countryId: resolvedCountryId,
      regionId: resolvedRegionId,
      tradeCategoryId: tradeCategory?.id,
      serviceType: normalizedType,
    }))
  ) {
    throw Object.assign(
      new Error('Service indisponible dans le catalogue local actif'),
      { status: 409 }
    );
  }

  return {
    propertyId,
    type: normalizedType,
    title: trimmedTitle,
    tradeCategory,
    normalizedExecutionType,
    targetClientId,
    resolvedCountryId,
    resolvedRegionId,
    executionCountry,
  };
}

module.exports = {
  resolveServiceCreationContext,
};
