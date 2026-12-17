"use strict";

const {
  Service,
  User,
  Property,
  Country,
  TradeCategory,
  Provider,
  sequelize,
} = require("../../models");
const { Op } = require("sequelize");
const {
  SERVICE_STATUSES,
  SERVICE_TYPES,
  CURRENCY_LABELS,
  canonicalizeServiceType,
  getLabel,
} = require("../utils/labels");
const {
  notifyServiceCreated,
  notifyServiceAssigned,
  notifyServiceStatusUpdate,
} = require("../services/serviceNotification.service");

// 🌍 GeoScope utils (strict)
const {
  applyGeoScopeForModel,
  canAccessGeoResource,
} = require("../utils/geoScope");
const { getPagination } = require("../utils/pagination");
const { getCompletionState, assertCompletionReady } = require('../services/missionCompletion.service');
const { resolveAssistancePhone } = require('../services/missionSafety.service');
const { getServicePaymentState } = require('../services/servicePaymentState.service');
const { createTrackedResource } = require('../services/trackedCreation.service');
const logger = require('../utils/logger');
const { normalizeCurrency } = require('../utils/currency');
const { resolveServiceCreationContext } = require('../services/serviceCreation.service');
const { resolveServiceUpdate } = require('../services/serviceUpdate.service');
const { resolveServiceClientListWhere } = require('../services/serviceClientListQuery.service');
const { resolveServiceAdminListWhere } = require('../services/serviceAdminListQuery.service');
const { resolveServiceAgentListWhere } = require('../services/serviceAgentListQuery.service');
const { assignAgentToService } = require('../services/serviceAgentAssignment.service');

/* ============================================================
   🔧 Helpers généraux
============================================================ */
function toNullableNumber(v) {
  if (v === "" || v === undefined || v === null) return null;
  const normalized = String(v).trim().replace(",", ".");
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

function buildServiceOrder(sort) {
  if (!sort) return [["createdAt", "DESC"], ["id", "DESC"]];
  const raw = String(sort);
  const desc = raw.startsWith("-");
  const key = desc ? raw.slice(1) : raw;
  const dir = desc ? "DESC" : "ASC";

  switch (key) {
    case "createdAt":
      return [["createdAt", dir], ["id", dir]];
    case "title":
      return [["title", dir], ["id", dir]];
    default:
      return [["createdAt", "DESC"], ["id", "DESC"]];
  }
}

function canAccessByGeoScope(user, resource) {
  if (user?.role === 'client') return true; // Propriété vérifiée par les ACL métier.
  return canAccessGeoResource(resource, user);
}

function applyServiceGeoScope(where = {}, user) {
  if (user?.role === 'client') return where;
  return applyGeoScopeForModel
    ? applyGeoScopeForModel(where, user, Service, { includeClients: true })
    : where;
}

const ALLOWED_TYPES = new Set(Object.keys(SERVICE_TYPES));
const ALLOWED_STATUSES = new Set(Object.keys(SERVICE_STATUSES));

/* ============================================================
   🏷️ Labels FR
============================================================ */
function addLabels(service) {
  if (!service) return null;
  const s = service.toJSON ? service.toJSON() : service;
  const normalizedType = canonicalizeServiceType(s.type, s.type);
  const normalizedCurrency = normalizeCurrency(s.currency, "XOF");
  return {
    ...s,
    type: normalizedType,
    currency: normalizedCurrency,
    statusLabel: getLabel(s.status, SERVICE_STATUSES),
    typeLabel: getLabel(normalizedType, SERVICE_TYPES),
    currencyLabel: getLabel(normalizedCurrency, CURRENCY_LABELS),
  };
}

/* ============================================================
   🟢 CRÉER UN SERVICE
   - multi-pays SAFE
   - admin global / admin scoped OK
============================================================ */
exports.create = async (req, res, next) => {
  try {
    const { description, contactPerson, contactPhone, address, budget, currency } = req.body || {};

    const context = await resolveServiceCreationContext({ actor: req.user, body: req.body });
    const {
      propertyId,
      type,
      title,
      tradeCategory,
      normalizedExecutionType,
      targetClientId,
      resolvedCountryId,
      resolvedRegionId,
      executionCountry,
    } = context;

    const service = await createTrackedResource(req, Service, {
      clientId: targetClientId,
      agentId: null,
      createdById: req.user.id,
      propertyId: propertyId || null,
      type,
      title,
      description: toTrimOrNull(description),
      contactPerson: toTrimOrNull(contactPerson),
      contactPhone: toTrimOrNull(contactPhone),
      address: toTrimOrNull(address),
      budget: toNullableNumber(budget),
      currency: normalizeCurrency(currency, executionCountry?.currency || "XOF"),
      status: "created",
      countryId: resolvedCountryId,
      regionId: resolvedRegionId,
      executionType: normalizedExecutionType,
      tradeCategoryId: tradeCategory ? tradeCategory.id : null,
      // Additive uniquement pour le nouveau flux (0.6.b) : une filière
      // sélectionnée signale explicitement une mission Teranga Pro.
      missionStatus: tradeCategory ? "CREATED" : null,
    });

    const full = await Service.findByPk(service.id, {
      include: [
        { model: User, as: "creator", attributes: ["id", "firstName", "lastName", "email"] },
        { model: User, as: "agent", attributes: ["id", "firstName", "lastName", "email"] },
        { model: User, as: "client", attributes: ["id", "firstName", "lastName", "email"] },
        { model: Property, as: "property", attributes: ["id", "title", "city", "address", "photos"] },
      ],
    });

    await notifyServiceCreated({
      actorId: req.user.id,
      service,
      fullService: full,
      targetClientId,
      countryId: resolvedCountryId,
      regionId: resolvedRegionId,
    });

    return res.status(201).json({
      message: "Service créé",
      service: addLabels(full),
    });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    return next(e);
  }
};

/* ============================================================
   📄 LISTE DES SERVICES CLIENT / ADMIN
============================================================ */
exports.listClient = async (req, res, next) => {
  try {
    const { limit, offset, page } = getPagination(req, 25, 100);
    const sort = toTrimOrNull(req.query?.sort);

    const where = await resolveServiceClientListWhere({ actor: req.user, query: req.query });

    const { rows, count } = await Service.findAndCountAll({
      where,
      include: [
        {
          model: User,
          as: "client",
          attributes: ["id", "firstName", "lastName", "email", "phone", "country"],
        },
        { model: User, as: "creator", attributes: ["id", "firstName", "lastName", "email"] },
        { model: User, as: "agent", attributes: ["id", "firstName", "lastName", "email"] },
        {
          model: Provider,
          as: "provider",
          attributes: [
            "id",
            "displayFirstName",
            "averageRating",
            "completedMissionsCount",
            "badgeCertified",
            "profilePhotoUrl",
          ],
        },
        { model: TradeCategory, as: "tradeCategory", attributes: ["id", "name", "slug"] },
        { model: Property, as: "property", attributes: ["id", "title", "city", "address", "photos"] },
      ],
      order: buildServiceOrder(sort),
      limit,
      offset,
      distinct: true,
    });

    return res.json({
      services: rows.map(addLabels),
      pagination: { page, limit, offset, total: count, count },
    });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    return next(e);
  }
};

/* ============================================================
   🧾 LISTE TOUTES LES DEMANDES (ADMIN)
============================================================ */
exports.listAll = async (req, res, next) => {
  try {
    if (req.user.role !== "admin")
      return res.status(403).json({ error: "Accès interdit" });

    const { limit, offset, page } = getPagination(req, 25, 100);
    const sort = toTrimOrNull(req.query?.sort);

    const where = await resolveServiceAdminListWhere({ actor: req.user, query: req.query });

    const { rows, count } = await Service.findAndCountAll({
      where,
      include: [
        {
          model: User,
          as: "client",
          attributes: ["id", "firstName", "lastName", "email", "country"],
        },
        { model: User, as: "creator", attributes: ["id", "firstName", "lastName", "email"] },
        { model: User, as: "agent", attributes: ["id", "firstName", "lastName", "email"] },
        { model: Property, as: "property", attributes: ["id", "title", "city", "address"] },
        // Pays de destination réel de la mission (résolu par géocodage à la création,
        // cf. resolveMissionGeoScope.js) — permet au frontend de ne proposer, dans le
        // sélecteur de prestataire d'une mission filière, que les prestataires couvrant
        // effectivement ce pays (voir AdminServicesPage.js / mission.controller.js assign()
        // qui applique la même règle côté backend).
        { model: Country, as: "country", attributes: ["id", "isoCode", "name"] },
        { model: TradeCategory, as: "tradeCategory", attributes: ["id", "name", "slug"] },
      ],
      order: buildServiceOrder(sort),
      limit,
      offset,
      distinct: true,
    });

    return res.json({
      services: rows.map(addLabels),
      pagination: { page, limit, offset, total: count, count },
    });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    return next(e);
  }
};

/* ============================================================
   👔 ADMIN ASSIGNE UN AGENT
============================================================ */
exports.assignAgent = async (req, res, next) => {
  try {
    if (req.user.role !== "admin")
      return res.status(403).json({ error: "Accès interdit" });

    const serviceId = toSafeInt(req.body?.serviceId);
    const agentId = toSafeInt(req.body?.agentId);

    if (!serviceId || !agentId)
      return res
        .status(400)
        .json({ error: "serviceId et agentId requis" });

    const result = await sequelize.transaction((t) =>
      assignAgentToService({ actor: req.user, serviceId, agentId, transaction: t })
    );

    await notifyServiceAssigned({
      actorId: req.user.id,
      service: result,
    });

    return res.json({
      message: "Agent assigné",
      service: addLabels(result),
    });
  } catch (e) {
    const status = e.status || 500;
    logger.error({ err: e }, "service.assign_agent.failed");
    return res.status(status).json({ error: e.message });
  }
};

/* ============================================================
   ✏️ MISE À JOUR D’UN SERVICE
   - admin scoped SAFE
============================================================ */
exports.updateService = async (req, res, next) => {
  try {
    const id = toSafeInt(req.params.id);
    const service = await Service.findByPk(id);

    if (!service)
      return res.status(404).json({ error: "Service introuvable" });

    if (req.user.role !== "admin" && service.clientId !== req.user.id) {
      return res
        .status(403)
        .json({ error: "Non autorisé à modifier ce service" });
    }

    // 🔐 Scope géographique (strict)
    if (!canAccessByGeoScope(req.user, service)) {
      return res
        .status(403)
        .json({ error: "Service hors scope géographique" });
    }

    if (req.user.role !== "admin" && Object.prototype.hasOwnProperty.call(req.body || {}, "status")) {
      return res.status(403).json({
        error: "Utilisez l'action de confirmation prevue pour changer le statut",
      });
    }

    const updates = await resolveServiceUpdate({ actor: req.user, service, body: req.body });

    const previousStatus = service.status;
    await service.update(updates);

    if (updates.status && updates.status !== previousStatus) {
      await notifyServiceStatusUpdate({
        actorId: req.user.id,
        service,
        title: "Statut service mis à jour",
        status: updates.status,
      });
    }

    const full = await Service.findByPk(id, {
      include: [
        {
          model: User,
          as: "client",
          attributes: ["id", "firstName", "lastName", "email"],
        },
        {
          model: User,
          as: "creator",
          attributes: ["id", "firstName", "lastName", "email"],
        },
        {
          model: User,
          as: "agent",
          attributes: ["id", "firstName", "lastName", "email"],
        },
        {
          model: Property,
          as: "property",
          attributes: ["id", "title", "city", "address"],
        },
      ],
    });

    return res.json({
      message: "Service mis à jour",
      service: addLabels(full),
    });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    return next(e);
  }
};

/* ============================================================
   ❌ SUPPRESSION D’UN SERVICE
============================================================ */
exports.deleteService = async (req, res, next) => {
  try {
    const id = toSafeInt(req.params.id);
    const service = await Service.findByPk(id);

    if (!service)
      return res.status(404).json({ error: "Service introuvable" });

    if (req.user.role !== "admin" && req.user.id !== service.clientId)
      return res.status(403).json({ error: "Non autorisé" });

    if (!canAccessByGeoScope(req.user, service)) {
      return res
        .status(403)
        .json({ error: "Service hors scope géographique" });
    }

    await service.destroy();

    return res.json({ message: "Service supprimé" });
  } catch (e) {
    return next(e);
  }
};

/* ============================================================
   🧑‍🔧 LISTE DES SERVICES ASSIGNÉS À UN AGENT
============================================================ */
exports.listAgent = async (req, res, next) => {
  try {
    const { limit, offset, page } = getPagination(req, 25, 100);
    const sort = toTrimOrNull(req.query?.sort);

    const where = await resolveServiceAgentListWhere({ actor: req.user, query: req.query });

    const { rows, count } = await Service.findAndCountAll({
      where,
      include: [
        {
          model: User,
          as: "client",
          attributes: ["id", "firstName", "lastName", "email", "phone", "country"],
        },
        {
          model: User,
          as: "creator",
          attributes: ["id", "firstName", "lastName", "email"],
        },
        {
          model: Property,
          as: "property",
          attributes: ["id", "title", "city", "address", "photos"],
        },
      ],
      order: buildServiceOrder(sort),
      limit,
      offset,
      distinct: true,
    });

    return res.json({
      services: rows.map(addLabels),
      pagination: { page, limit, offset, total: count, count },
    });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    return next(e);
  }
};

/* ============================================================
   🚀 AGENT DÉMARRE UN SERVICE
============================================================ */
exports.startService = async (req, res, next) => {
  try {
    const id = toSafeInt(req.params.id);
    const service = await sequelize.transaction(async (transaction) => {
      const current = await Service.findByPk(id, { transaction, lock: true });
      if (!current) throw Object.assign(new Error('Service introuvable'), { status: 404 });
      if (!canAccessByGeoScope(req.user, current) || String(current.agentId) !== String(req.user.id)) throw Object.assign(new Error('Affectation expirée ou service hors de votre périmètre'), { status: 403 });
      if (current.missionStatus || current.executionType !== 'agent' || current.tradeCategoryId) throw Object.assign(new Error('Utilisez le suivi de mission pour ce service'), { status: 400 });
      if (current.status !== 'created') throw Object.assign(new Error('Impossible de démarrer : service déjà démarré ou terminé'), { status: 400 });
      await current.update({ status: 'in_progress' }, { transaction });
      return current;
    });

    await notifyServiceStatusUpdate({
      actorId: req.user.id,
      service,
      title: "Service demarre",
      status: "in_progress",
    });

    return res.json({
      message: "Service démarré",
      service: addLabels(service),
    });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    return next(e);
  }
};

/* ============================================================
   ✅ AGENT TERMINE UN SERVICE
============================================================ */
exports.completeService = async (req, res, next) => {
  try {
    const id = toSafeInt(req.params.id);
    const service = await sequelize.transaction(async (transaction) => {
      const current = await Service.findByPk(id, { transaction, lock: true });
      if (!current) throw Object.assign(new Error('Service introuvable'), { status: 404 });
      if (!canAccessByGeoScope(req.user, current) || String(current.agentId) !== String(req.user.id)) throw Object.assign(new Error('Affectation expirée ou service hors de votre périmètre'), { status: 403 });
      if (current.missionStatus || current.executionType !== 'agent' || current.tradeCategoryId) throw Object.assign(new Error('Utilisez le suivi de mission pour ce service'), { status: 400 });
      if (current.status !== 'in_progress') throw Object.assign(new Error('Service non démarré ou déjà terminé'), { status: 400 });
      await assertCompletionReady(current, { transaction });
      await current.update({ status: 'completed' }, { transaction });
      return current;
    });

    await notifyServiceStatusUpdate({
      actorId: req.user.id,
      service,
      title: "Service termine",
      status: "completed",
    });

    return res.json({
      message: "Service terminé",
      service: addLabels(service),
    });
  } catch (e) {
    logger.error({ err: e }, "service.complete.failed");
    return res.status(e.status || 500).json({
      error: e.status ? e.message : "Erreur lors de la finalisation du service",
    });
  }
};

/* ============================================================
   CLIENT CONFIRME LA FIN DU SERVICE
   Le bouton dedie evite de laisser le frontend modifier librement
   le statut et garantit la transition completed -> validated.
============================================================ */
exports.validateService = async (req, res, next) => {
  try {
    const id = toSafeInt(req.params.id);
    const service = await sequelize.transaction(async (transaction) => {
      const current = await Service.findByPk(id, { transaction, lock: true });
      if (!current) throw Object.assign(new Error('Service introuvable'), { status: 404 });
      if (String(current.clientId) !== String(req.user.id)) throw Object.assign(new Error('Non autorisé'), { status: 403 });
      if (current.missionStatus || current.executionType !== 'agent' || current.tradeCategoryId) throw Object.assign(new Error('Utilisez le suivi de mission pour confirmer ce service'), { status: 400 });
      if (current.status !== 'completed') throw Object.assign(new Error('Le service doit être terminé avant confirmation'), { status: 400 });
      await current.update({ status: 'validated' }, { transaction });
      return current;
    });
    await notifyServiceStatusUpdate({
      actorId: req.user.id,
      service,
      title: "Service valide par le client",
      status: "validated",
    });

    return res.json({
      message: "Service valide",
      service: addLabels(service),
    });
  } catch (e) {
    logger.error({ err: e }, "service.validate.failed");
    return res.status(e.status || 500).json({ error: e.status ? e.message : "Erreur lors de la validation du service" });
  }
};

/* ============================================================
   🔎 DÉTAIL D'UN SERVICE — client propriétaire, agent assigné, ou admin (scope géo).
   Utilisé par le clic sur une notification/activité de type "service" (voir
   serviceNotification.service.js) pour ouvrir le service lui-même plutôt que ses tâches,
   puisque tous les services n'ont pas forcément de tâches associées.
============================================================ */
exports.getById = async (req, res, next) => {
  try {
    const id = toSafeInt(req.params.id);
    const service = await Service.findByPk(id, {
      include: [
        { model: User, as: "client", attributes: ["id", "firstName", "lastName", "email", "phone"] },
        { model: User, as: "agent", attributes: ["id", "firstName", "lastName", "email", "phone"] },
        { model: Property, as: "property", attributes: ["id", "title", "city", "address"] },
      ],
    });

    if (!service) return res.status(404).json({ error: "Service introuvable" });

    if (req.user.role === "admin") {
      if (!canAccessByGeoScope(req.user, service)) {
        return res.status(403).json({ error: "Service hors scope géographique" });
      }
    } else if (req.user.role === "client") {
      if (service.clientId !== req.user.id) {
        return res.status(403).json({ error: "Non autorisé" });
      }
    } else if (req.user.role === "agent") {
      if (service.agentId !== req.user.id || !canAccessByGeoScope(req.user, service)) {
        return res.status(403).json({ error: "Non autorisé" });
      }
    } else {
      return res.status(403).json({ error: "Non autorisé" });
    }

    const [completion, assistancePhone, paymentState] = await Promise.all([
      getCompletionState(service), resolveAssistancePhone(service),
      getServicePaymentState(service).catch((error) => { logger.warn({ err: error, serviceId: id }, 'service.paymentState.unavailable'); return null; }),
    ]);
    return res.json({ service: { ...addLabels(service), completion, assistancePhone, paymentState } });
  } catch (e) {
    return next(e);
  }
};
