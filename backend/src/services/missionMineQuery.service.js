'use strict';

const { Op, fn, col, where: sqlWhere } = require('sequelize');
const { Provider, TradeCategory } = require('../../models');
const { MISSION_HISTORY_STATUSES } = require('../constants/missionStatus');

async function findProviderForActor(userId) {
  return Provider.findOne({ where: { userId } });
}

/**
 * Construit le `where` Sequelize de GET /api/v1/missions/mine (missions filière de l'agent
 * exécutant/superviseur ou du prestataire connecté). Retourne `null` quand le prestataire
 * connecté n'a pas encore de fiche Provider (l'appelant doit alors répondre une liste vide sans
 * exécuter de requête), et lance une erreur {status:403} pour tout rôle non autorisé. Même
 * logique de filtres que l'ancien contrôleur inline (tradeCategorySlug, view, kind, recherche
 * texte, excludeTradeCategorySlug).
 */
async function resolveMineMissionsWhere({ actor, filters, tradeCategorySlug, excludeTradeCategorySlug }) {
  let where;
  if (actor.role === 'agent') {
    where = { agentId: actor.id, missionStatus: { [Op.ne]: null } };
  } else if (actor.role === 'provider') {
    const provider = await findProviderForActor(actor.id);
    if (!provider) return null;
    where = { providerId: provider.id };
  } else {
    throw Object.assign(new Error('Accès interdit'), { status: 403 });
  }

  if (tradeCategorySlug) {
    const categoryIds = (
      await TradeCategory.findAll({
        where: { slug: tradeCategorySlug },
        attributes: ['id'],
      })
    ).map((category) => category.id);
    where.tradeCategoryId = categoryIds.length ? { [Op.in]: categoryIds } : -1;
  }

  if (filters.view) {
    where[Op.and] = [
      { missionStatus: { [filters.view === 'history' ? Op.in : Op.notIn]: MISSION_HISTORY_STATUSES } },
    ];
  }
  if (filters.view === 'offers') {
    where.missionStatus = 'ASSIGNED';
    where.acceptanceDeadlineAt = { [Op.gte]: new Date() };
  }
  if (filters.kind !== 'all') {
    const slugs =
      filters.kind === 'service'
        ? ['mobilite', 'livraison']
        : [filters.kind === 'taxi' ? 'mobilite' : 'livraison'];
    const categories = await TradeCategory.findAll({ where: { slug: { [Op.in]: slugs } }, attributes: ['id'] });
    const ids = categories.map((category) => category.id);
    const condition =
      filters.kind === 'service'
        ? { [Op.or]: [{ tradeCategoryId: null }, { tradeCategoryId: { [Op.notIn]: ids } }] }
        : { tradeCategoryId: { [Op.in]: ids } };
    where[Op.and] = [...(where[Op.and] || []), condition];
  }
  if (filters.q) {
    // LOCATE treats %, _ and backslashes literally; Sequelize escapes the value.
    const search = ['title', 'description', 'address', 'pickupAddress'].map((field) =>
      sqlWhere(fn('LOCATE', filters.q, col(`Service.${field}`)), { [Op.gt]: 0 })
    );
    const id = Number(filters.q.replace(/^#/, ''));
    if (/^#?[1-9][0-9]*$/.test(filters.q) && Number.isSafeInteger(id)) search.push({ id });
    where[Op.and] = [...(where[Op.and] || []), { [Op.or]: search }];
  }
  if (excludeTradeCategorySlug) {
    const slugs = String(excludeTradeCategorySlug)
      .slice(0, 100)
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    const categories = await TradeCategory.findAll({ where: { slug: { [Op.in]: slugs } }, attributes: ['id'] });
    if (categories.length) {
      where[Op.and] = [
        ...(where[Op.and] || []),
        { tradeCategoryId: { [Op.notIn]: categories.map((category) => category.id) } },
      ];
    }
  }

  return where;
}

module.exports = {
  resolveMineMissionsWhere,
};
