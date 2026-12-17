'use strict';

const bcrypt = require('bcrypt');
const { Op, fn, col, where: sqlWhere } = require('sequelize');
const { User, Country, Region, Franchise } = require('../../models');
const { normalizeEmail, normalizePhone } = require('../utils/contactIdentity');

function toSafeInt(value) {
  if (value === null || value === undefined) return null;
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeLanguage(input) {
  if (input === null || input === undefined) return null;
  const raw = String(input).trim().toLowerCase();
  if (!raw) return null;
  if (raw.startsWith('fr')) return 'fr';
  if (raw.startsWith('en')) return 'en';
  return null;
}

// Copie locale de auth.controller.js#assertUniqueAuthContact (évite un require circulaire
// controller -> service -> controller) : utilisée aussi directement par exports.register.
async function assertUniqueAuthContact({ email, phone, excludeUserId = null }) {
  const checks = [];
  if (email) checks.push({ email });
  if (phone) checks.push({ phone });
  if (!checks.length) return null;

  const whereClause = checks.length === 1 ? checks[0] : { [Op.or]: checks };
  const existing = await User.findOne({ where: whereClause });
  if (!existing) return null;
  if (excludeUserId && Number(existing.id) === Number(excludeUserId)) {
    return null;
  }

  if (email && existing.email === email) return 'Email deja utilise';
  if (phone && existing.phone === phone) return 'Telephone deja utilise';
  return 'Identifiant deja utilise';
}

/**
 * Résout le scope géo (countryId/regionId/countryIso) d'une inscription à partir d'une région,
 * d'un pays (ISO2 ou nom), ou des deux — même ordonnancement et mêmes messages que l'ancien
 * contrôleur inline. Retourne `{ error }` plutôt que de lancer, pour laisser l'appelant décider
 * du statut HTTP (certains appelants externes à auth.controller.js consomment déjà cette forme).
 */
async function resolveGeoScope({ country, countryId, regionId }) {
  const resolved = {
    countryId: toSafeInt(countryId),
    regionId: toSafeInt(regionId),
    countryIso: null,
  };

  let resolvedRegion = null;
  if (resolved.regionId) {
    resolvedRegion = await Region.findByPk(resolved.regionId, {
      attributes: ['id', 'countryId', 'isActive'],
    });
    if (!resolvedRegion || resolvedRegion.isActive === false) {
      return { error: 'Région inconnue' };
    }
    if (resolved.countryId && resolvedRegion.countryId !== resolved.countryId) {
      return { error: 'Région non rattachée au pays sélectionné' };
    }
    if (!resolved.countryId) {
      resolved.countryId = resolvedRegion.countryId;
    }
  }

  const trimmedCountry = String(country || '').trim();
  if (!resolved.countryId && trimmedCountry) {
    const isoCandidate = trimmedCountry.toUpperCase();
    let countryRecord = null;
    if (/^[A-Z]{2}$/.test(isoCandidate)) {
      countryRecord = await Country.findOne({
        where: { isoCode: isoCandidate, isActive: true },
        attributes: ['id', 'isoCode'],
      });
    }

    if (!countryRecord) {
      const lowerName = trimmedCountry.toLowerCase();
      countryRecord = await Country.findOne({
        where: sqlWhere(fn('lower', col('name')), lowerName),
        attributes: ['id', 'isoCode', 'isActive'],
      });
      if (countryRecord && !countryRecord.isActive) {
        countryRecord = null;
      }
    }

    if (!countryRecord) {
      return { error: 'Pays invalide ou non supporté' };
    }

    resolved.countryId = countryRecord.id;
    resolved.countryIso = countryRecord.isoCode || isoCandidate;
  }

  if (resolved.countryId && !resolved.countryIso) {
    const record = await Country.findByPk(resolved.countryId, {
      attributes: ['id', 'isoCode', 'isActive'],
    });
    if (!record || record.isActive === false) {
      return { error: 'Pays invalide ou non supporté' };
    }
    resolved.countryIso = record.isoCode;
  }

  return resolved;
}

/**
 * Un pays est "couvert" (inscription autorisée) s'il a un master actif (franchise MASTER
 * active, ou un admin scope pays/région dessus) — même logique que l'ancien contrôleur inline.
 */
async function countryHasActiveMaster(countryId) {
  if (!countryId) return false;
  const franchiseCount = await Franchise.count({
    where: {
      countryId,
      type: 'MASTER',
      status: 'active',
    },
  });
  if (franchiseCount > 0) return true;

  const directScopedAdminCount = await User.count({
    where: {
      role: 'admin',
      countryId,
    },
  });
  if (directScopedAdminCount > 0) return true;

  const regions = await Region.findAll({
    where: { countryId },
    attributes: ['id'],
  });
  if (!regions.length) return false;

  const regionIds = regions.map((r) => toSafeInt(r?.id)).filter((id) => id !== null);
  if (!regionIds.length) return false;

  const regionalScopedAdminCount = await User.count({
    where: {
      role: 'admin',
      regionId: { [Op.in]: regionIds },
    },
  });
  return regionalScopedAdminCount > 0;
}

/**
 * Persistance canonique d'un compte client pour tous les points d'entrée (docs/DEV_SPEC_TERANGA).
 * Les contrôleurs gardent leur logique métier (mot de passe ou PIN), mais utilisent tous les
 * mêmes normalisations, rôle et scope géographique. Lance une erreur `{status:400}` pour chaque
 * cas auparavant une réponse HTTP directe dans `exports.register`.
 */
async function createClientUser({
  email,
  phone,
  password,
  firstName,
  lastName,
  country,
  countryId,
  regionId,
  language,
}) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = normalizePhone(phone);
  const normalizedPassword = typeof password === 'string' ? password.trim() : '';

  const contactConflict = await assertUniqueAuthContact({
    email: normalizedEmail,
    phone: normalizedPhone,
  });
  if (contactConflict) {
    const error = new Error(contactConflict);
    error.status = 400;
    throw error;
  }

  const geoScope = await resolveGeoScope({ country, countryId, regionId });
  if (geoScope?.error) {
    const error = new Error(geoScope.error);
    error.status = 400;
    throw error;
  }

  if (!(await countryHasActiveMaster(geoScope.countryId))) {
    const error = new Error(
      'Nos services ne sont pas disponibles pour le moment dans ce pays.'
    );
    error.status = 400;
    throw error;
  }

  const countrySettings = await Country.findByPk(geoScope.countryId, {
    attributes: ['defaultLanguage'],
  });
  const accountLanguage =
    normalizeLanguage(language) || normalizeLanguage(countrySettings?.defaultLanguage) || 'fr';

  const user = await User.create({
    email: normalizedEmail || null,
    passwordHash: await bcrypt.hash(normalizedPassword, 10),
    firstName: String(firstName || '').trim() || null,
    lastName: String(lastName || '').trim() || null,
    phone: normalizedPhone || null,
    country: geoScope.countryIso || null,
    countryId: geoScope.countryId ?? null,
    regionId: geoScope.regionId ?? null,
    language: accountLanguage,
    role: 'client',
  });

  return { user, geoScope };
}

module.exports = {
  resolveGeoScope,
  countryHasActiveMaster,
  createClientUser,
};
