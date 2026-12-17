'use strict';

const { Op } = require('sequelize');
const { Service, TradeCategory } = require('../../models');
const { SERVICE_STATUSES, SERVICE_TYPES, canonicalizeServiceType } = require('../utils/labels');
const { applyGeoScopeForModel } = require('../utils/geoScope');

const ALLOWED_TYPES = new Set(Object.keys(SERVICE_TYPES));
const ALLOWED_STATUSES = new Set(Object.keys(SERVICE_STATUSES));

function toTrimOrNull(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

function toSafeInt(v, fallback = null) {
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? fallback : n;
}

function isTrue(x) {
  if (typeof x === 'string') return x === '1' || x.toLowerCase() === 'true';
  return !!x;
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
 * Construit le `where` Sequelize de GET /services/all (vue admin, toutes les demandes) :
 * recherche par id exact, filtres statut/type/bien/pays/région/non-assigné/filière (incluse ou
 * exclue), recherche texte multi-champs, et scope géo admin. Même ordonnancement et mêmes
 * messages que l'ancien contrôleur inline ; lance une erreur `{status:400}` pour un `id` invalide.
 */
async function resolveServiceAdminListWhere({ actor, query }) {
  const status = (query?.status || '').trim();
  const unassigned = isTrue(query?.unassigned);
  const q = (query?.q || '').trim();
  const type = canonicalizeServiceType(query?.type, null);
  const propertyId = toSafeInt(query?.propertyId);
  const countryId = toSafeInt(query?.countryId ?? query?.country_id);
  const regionId = toSafeInt(query?.regionId ?? query?.region_id);
  const excludedTradeCategorySlugs = String(query?.excludeTradeCategorySlug || '')
    .split(',')
    .map((slug) => slug.trim())
    .filter(Boolean);
  const tradeCategorySlug = toTrimOrNull(query?.tradeCategorySlug);

  let where = {};
  const andWhere = [];
  if (query?.id) {
    const id = Number(query.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw Object.assign(new Error('Demande invalide'), { status: 400 });
    }
    andWhere.push({ id });
  }

  if (status && ALLOWED_STATUSES.has(status)) where.status = status;
  if (unassigned) {
    andWhere.push({
      [Op.or]: [
        { executionType: 'agent', agentId: null },
        { executionType: 'provider', providerId: null },
      ],
    });
  }
  if (type && ALLOWED_TYPES.has(type)) where.type = type;
  if (propertyId) where.propertyId = propertyId;
  if (countryId) where.countryId = countryId;
  if (regionId) where.regionId = regionId;

  if (tradeCategorySlug) {
    const categoryIds = (
      await TradeCategory.findAll({
        where: { slug: tradeCategorySlug },
        attributes: ['id'],
      })
    ).map((category) => category.id);
    where.tradeCategoryId = categoryIds.length ? { [Op.in]: categoryIds } : -1;
  }

  if (excludedTradeCategorySlugs.length) {
    const excludedCategoryIds = (
      await TradeCategory.findAll({
        where: { slug: { [Op.in]: excludedTradeCategorySlugs } },
        attributes: ['id'],
      })
    ).map((category) => category.id);
    if (excludedCategoryIds.length) {
      andWhere.push({
        [Op.or]: [{ tradeCategoryId: null }, { tradeCategoryId: { [Op.notIn]: excludedCategoryIds } }],
      });
    }
  }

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
  resolveServiceAdminListWhere,
};
