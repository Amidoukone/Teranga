'use strict';

const { Op } = require('sequelize');
const { User } = require('../../models');
const {
  normalizeEmail,
  isValidEmail,
  normalizePhone,
  isValidPhone,
} = require('../utils/contactIdentity');

const SUPPORTED_LANGS = new Set(['fr', 'en']);

function normalizeLanguage(input) {
  if (input === null || input === undefined) return null;
  const raw = String(input).trim().toLowerCase();
  if (!raw) return null;
  if (raw.startsWith('fr')) return 'fr';
  if (raw.startsWith('en')) return 'en';
  return null;
}

// Copie locale de auth.controller.js#assertUniqueAuthContact (évite un require circulaire
// controller -> service -> controller).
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
 * Résout le `updateData` prêt à passer à `user.update()` pour PATCH /auth/me : normalisation
 * langue/prénom/nom, et email/téléphone avec détection de conflit d'unicité (en excluant
 * l'utilisateur courant). Même ordonnancement et mêmes messages que l'ancien contrôleur inline ;
 * lance une erreur `{status}` pour chaque cas auparavant une réponse HTTP directe dans
 * `exports.updateMe`.
 */
async function resolveProfileUpdate({ user, body }) {
  const updateData = {};

  if (Object.prototype.hasOwnProperty.call(body, 'language')) {
    const nextLanguage = normalizeLanguage(body.language);
    if (!nextLanguage || !SUPPORTED_LANGS.has(nextLanguage)) {
      throw Object.assign(new Error('Langue invalide (fr/en uniquement)'), { status: 400 });
    }
    updateData.language = nextLanguage;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'firstName')) {
    updateData.firstName = String(body.firstName || '').trim() || null;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'lastName')) {
    updateData.lastName = String(body.lastName || '').trim() || null;
  }

  const hasEmail = Object.prototype.hasOwnProperty.call(body, 'email');
  const hasPhone = Object.prototype.hasOwnProperty.call(body, 'phone');
  const nextEmail = hasEmail ? normalizeEmail(body.email) || null : user.email || null;
  const nextPhone = hasPhone ? normalizePhone(body.phone) || null : user.phone || null;

  if (hasEmail && nextEmail && !isValidEmail(nextEmail)) {
    throw Object.assign(new Error('Email invalide'), { status: 400 });
  }
  if (hasPhone && nextPhone && !isValidPhone(nextPhone)) {
    throw Object.assign(new Error('Telephone invalide'), { status: 400 });
  }
  if (hasEmail || hasPhone) {
    if (!nextEmail && !nextPhone) {
      throw Object.assign(new Error('Email ou telephone requis'), { status: 400 });
    }
    const conflict = await assertUniqueAuthContact({
      email: nextEmail,
      phone: nextPhone,
      excludeUserId: user.id,
    });
    if (conflict) {
      throw Object.assign(new Error(conflict), { status: 409 });
    }
    if (hasEmail && nextEmail !== (user.email || null)) {
      updateData.email = nextEmail;
      updateData.emailVerified = false;
    }
    if (hasPhone && nextPhone !== (user.phone || null)) {
      updateData.phone = nextPhone;
      updateData.phoneVerified = false;
    }
  }

  return updateData;
}

module.exports = {
  resolveProfileUpdate,
};
