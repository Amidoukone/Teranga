'use strict';

const { Op, fn, col, where: sqlWhere } = require('sequelize');
const { User, Country, Region } = require('../../models');

const COUNTRY_NAME_TO_ISO2 = {
  mali: 'ML',
  'sénégal': 'SN',
  senegal: 'SN',
  "côte d\'ivoire": 'CI',
  'cote d’ivoire': 'CI',
  'cote d ivoire': 'CI',
  'ivory coast': 'CI',
  'burkina faso': 'BF',
  niger: 'NE',
  guinée: 'GN',
  guinee: 'GN',
  ghana: 'GH',
  togo: 'TG',
  benin: 'BJ',
  gabon: 'GA',
  france: 'FR',
  'royaume-uni': 'GB',
  uk: 'GB',
  'united states': 'US',
  usa: 'US',
};

function toSafeInt(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = parseInt(String(v), 10);
  return Number.isNaN(n) ? null : n;
}

function toTrimOrNull(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

function toSafeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    phone: u.phone,
    language: u.language || 'fr',
    country: u.country,
    countryId: u.countryId ?? null,
    regionId: u.regionId ?? null,
    role: u.role,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

/**
 * Normalise country legacy (ISO2)
 * - null/"" => null
 * - "ML" => "ML"
 * - "Mali" => "ML" (mapping)
 * - sinon throw 400
 */
function normalizeCountry(input) {
  if (input == null) return null;
  const raw = String(input).trim();
  if (!raw) return null;

  if (raw.length === 2) return raw.toUpperCase();

  const mapped = COUNTRY_NAME_TO_ISO2[raw.toLowerCase()];
  if (mapped) return mapped;

  const err = new Error(
    'Pays invalide : utilisez un code ISO-2 (ex: ML, FR, SN).'
  );
  err.status = 400;
  throw err;
}

function normalizeLanguage(input) {
  if (input === null || input === undefined) return null;
  const raw = String(input).trim().toLowerCase();
  if (!raw) return null;
  if (raw.startsWith('fr')) return 'fr';
  if (raw.startsWith('en')) return 'en';
  return null;
}

async function ensureUniquePhone(phone, excludeUserId = null) {
  if (!phone) return null;
  const existing = await User.findOne({ where: { phone } });
  if (!existing) return null;
  if (excludeUserId && Number(existing.id) === Number(excludeUserId)) return null;
  return 'Téléphone déjà utilisé';
}

async function findCountryByInput(input) {
  const trimmed = toTrimOrNull(input);
  if (!trimmed) return null;

  const isoCandidate = trimmed.length === 2 ? trimmed.toUpperCase() : null;
  const normalizedName = trimmed.toLowerCase();

  const matches = await Country.findAll({
    where: {
      [Op.or]: [
        isoCandidate ? { isoCode: isoCandidate } : null,
        sqlWhere(fn('LOWER', col('name')), normalizedName),
      ].filter(Boolean),
    },
    limit: 2,
  });

  if (matches.length === 0) {
    const err = new Error(`Pays introuvable pour "${trimmed}"`);
    err.status = 400;
    throw err;
  }

  if (matches.length > 1) {
    const err = new Error(
      `Pays ambigu pour "${trimmed}" (précise le nom exact)`
    );
    err.status = 400;
    throw err;
  }

  return matches[0];
}

async function findRegionByInput(input, codeInput, countryId) {
  const name = toTrimOrNull(input);
  const code = toTrimOrNull(codeInput);
  if (!name && !code) return null;

  const whereParts = [];
  if (name) {
    whereParts.push(sqlWhere(fn('LOWER', col('name')), name.toLowerCase()));
  }
  if (code) whereParts.push({ code: code.toUpperCase() });

  const whereClause = { [Op.or]: whereParts };
  if (countryId) whereClause.countryId = countryId;

  const matches = await Region.findAll({
    where: whereClause,
    limit: 2,
  });

  if (matches.length === 0) {
    const err = new Error(`Région introuvable pour "${name || code}"`);
    err.status = 400;
    throw err;
  }

  if (matches.length > 1) {
    const err = new Error(
      `Région ambiguë pour "${name || code}" (précise le pays ou le code)`
    );
    err.status = 400;
    throw err;
  }

  return matches[0];
}

/**
 * Résout le scope (countryId/regionId) à partir de multiples entrées possibles.
 * - supporte countryId/country_id + regionId/region_id
 * - supporte scopeCountry/scopeRegion (+ alias)
 * - vérifie cohérence région ↔ pays
 * - renvoie aussi hasGeoInput pour savoir si l’utilisateur a tenté un scope
 */
async function resolveGeoScopeInput(body = {}) {
  const rawCountryId = toSafeInt(body?.countryId ?? body?.country_id);
  const rawRegionId = toSafeInt(body?.regionId ?? body?.region_id);

  const scopeCountryInput = toTrimOrNull(
    body?.scopeCountry ??
      body?.countryName ??
      body?.scopeCountryName ??
      body?.countryScope
  );
  const scopeCountryIso = toTrimOrNull(body?.scopeCountryIso ?? body?.countryIso);

  const scopeRegionInput = toTrimOrNull(
    body?.scopeRegion ??
      body?.regionName ??
      body?.scopeRegionName ??
      body?.regionScope
  );
  const scopeRegionCode = toTrimOrNull(body?.scopeRegionCode ?? body?.regionCode);

  let countryId = rawCountryId ?? null;
  let regionId = rawRegionId ?? null;

  const hasGeoInput = Boolean(
    rawCountryId != null ||
      rawRegionId != null ||
      scopeCountryInput ||
      scopeCountryIso ||
      scopeRegionInput ||
      scopeRegionCode
  );

  // 1) Résoudre pays si absent
  if (!countryId && (scopeCountryInput || scopeCountryIso)) {
    const country = await findCountryByInput(scopeCountryIso || scopeCountryInput);
    countryId = country?.id ?? null;
  }

  // 2) Résoudre région si absente
  if (!regionId && (scopeRegionInput || scopeRegionCode)) {
    const region = await findRegionByInput(scopeRegionInput, scopeRegionCode, countryId);
    regionId = region?.id ?? null;

    // Inférer pays depuis région si absent
    if (!countryId) {
      countryId = region?.countryId ?? null;
    }

    // Cohérence région → pays
    if (
      countryId &&
      region?.countryId &&
      String(region.countryId) !== String(countryId)
    ) {
      const err = new Error('La région ne correspond pas au pays fourni');
      err.status = 400;
      throw err;
    }
  }

  // 3) Si regionId donné directement mais pays absent, inférer
  if (regionId && !countryId) {
    const region = await Region.findByPk(regionId);
    if (!region) {
      const err = new Error('Région introuvable');
      err.status = 400;
      throw err;
    }
    countryId = region.countryId ?? null;
  }

  return { countryId, regionId, hasGeoInput };
}

module.exports = {
  toSafeInt,
  toSafeUser,
  normalizeCountry,
  normalizeLanguage,
  ensureUniquePhone,
  resolveGeoScopeInput,
};
