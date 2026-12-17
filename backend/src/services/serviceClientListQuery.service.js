'use strict';

const { Op } = require('sequelize');
const { Service, TradeCategory } = require('../../models');
const { SERVICE_STATUSES, SERVICE_TYPES, canonicalizeServiceType } = require('../utils/labels');
const { applyGeoScopeForModel } = require('../utils/geoScope');
const { MISSION_HISTORY_STATUSES } = require('../constants/missionStatus');

const ALLOWED_TYPES = new Set(Object.keys(SERVICE_TYPES));
const ALLOWED_STATUSES = new Set(Object.keys(SERVICE_STATUSES));
const VALID_VIEWS = ['all', 'review', 'ongoing', 'active', 'history'];
const VALID_KINDS = ['all', 'service', 'taxi', 'delivery'];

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
// controller -> service -> controller) : un client est toujours exempté, son `where.clientId`
// restreint déjà strictement à ses propres missions.
function applyServiceGeoScope(where = {}, user) {
  if (user?.role === 'client') return where;
  return applyGeoScopeForModel
    ? applyGeoScopeForModel(where, user, Service, { includeClients: true })
    : where;
}

/**
 * Construit le `where` Sequelize de GET /services (vue client/admin) : scope client
 * (clientId forcé pour un client, filtrable pour un admin), filtres `view`/`kind`/`status`/`type`
 * /`propertyId`/`countryId`/`regionId`/`excludeTradeCategorySlug`, recherche texte, et scope géo
 * admin (`applyServiceGeoScope`, volontairement **non** appliqué à un client — cf. commentaire
 * historique : son `clientId` restreint déjà strictement, y ajouter un filtre géo pourrait au
 * contraire masquer ses propres missions transfrontalières). Même ordonnancement et mêmes
 * messages que l'ancien contrôleur inline ; lance une erreur `{status:400}` pour `view`/`kind`
 * invalides.
 */
async function resolveServiceClientListWhere({ actor, query }) {
  const { clientId } = query || {};
  const view = toTrimOrNull(query?.view);
  if (view && !VALID_VIEWS.includes(view)) {
    throw Object.assign(new Error('Vue de demandes invalide'), { status: 400 });
  }
  const kind = toTrimOrNull(query?.kind);
  if (kind && !VALID_KINDS.includes(kind)) {
    throw Object.assign(new Error('Type de demande invalide'), { status: 400 });
  }
  const q = toTrimOrNull(query?.q);
  const status = toTrimOrNull(query?.status);
  const type = canonicalizeServiceType(query?.type, null);
  const propertyId = toSafeInt(query?.propertyId);
  const countryId = toSafeInt(query?.countryId ?? query?.country_id);
  const regionId = toSafeInt(query?.regionId ?? query?.region_id);
  const excludedTradeCategorySlugs = String(query?.excludeTradeCategorySlug || '')
    .split(',')
    .map((slug) => slug.trim())
    .filter(Boolean);

  let where = {};
  const andWhere = [];

  // Sélectionner les priorités avant pagination, même pour un ancien dossier.
  // Statut partagé (constants/missionStatus.js) : évite une divergence silencieuse avec les
  // autres vues (mission.controller.js, workspaceQueue.service.js, clientRequests.service.js).
  const terminal = MISSION_HISTORY_STATUSES;
  if (view === 'history') {
    andWhere.push({
      [Op.or]: [{ missionStatus: { [Op.in]: terminal } }, { missionStatus: null, status: 'validated' }],
    });
  }
  if (view === 'active') {
    andWhere.push({
      [Op.or]: [
        { missionStatus: { [Op.notIn]: terminal } },
        { missionStatus: null, status: { [Op.ne]: 'validated' } },
      ],
    });
  }
  if (view === 'review') {
    andWhere.push({
      [Op.or]: [{ missionStatus: 'COMPLETED' }, { missionStatus: null, status: 'completed' }],
    });
  }
  if (view === 'ongoing') {
    andWhere.push({
      [Op.or]: [
        { missionStatus: { [Op.notIn]: ['COMPLETED', ...terminal] } },
        { missionStatus: null, status: { [Op.notIn]: ['completed', 'validated'] } },
      ],
    });
  }

  if (kind && kind !== 'all') {
    const categories = await TradeCategory.findAll({
      where: {
        slug: {
          [Op.in]: kind === 'taxi' ? ['mobilite'] : kind === 'delivery' ? ['livraison'] : ['mobilite', 'livraison'],
        },
      },
      attributes: ['id'],
    });
    const ids = categories.map((category) => category.id);
    andWhere.push(
      kind === 'service'
        ? { [Op.or]: [{ tradeCategoryId: null }, { tradeCategoryId: { [Op.notIn]: ids } }] }
        : { tradeCategoryId: { [Op.in]: ids } }
    );
  }

  if (actor.role === 'admin') {
    if (clientId) where.clientId = toSafeInt(clientId);
  } else {
    where.clientId = actor.id;
  }

  if (status && ALLOWED_STATUSES.has(status)) where.status = status;
  if (type && ALLOWED_TYPES.has(type)) where.type = type;
  if (propertyId) where.propertyId = propertyId;
  if (countryId) where.countryId = countryId;
  if (regionId) where.regionId = regionId;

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
    const reference = /^#?([1-9][0-9]*)$/.exec(q);
    const referenceId = reference ? Number(reference[1]) : null;
    andWhere.push({
      [Op.or]: [
        ...(Number.isSafeInteger(referenceId) ? [{ id: referenceId }] : []),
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

  // Le scope géo (applyServiceGeoScope) sert à restreindre un admin/master à SON
  // périmètre quand il liste les services d'autrui. Pour un client, `where.clientId`
  // ci-dessus restreint déjà strictement à ses propres missions : y ajouter un filtre
  // géo dessus n'apporte aucune sécurité supplémentaire et peut au contraire masquer
  // ses propres missions au client si leur pays/région de destination (résolu par
  // géocodage, cf. resolveMissionGeoScope.js) diffère du pays/région de son compte —
  // notamment pour une mission transfrontalière ou une mission dont la région n'a pas
  // pu être résolue avec certitude.
  if (actor.role === 'admin') {
    where = applyServiceGeoScope(where, actor);
  }

  return where;
}

module.exports = {
  resolveServiceClientListWhere,
};
