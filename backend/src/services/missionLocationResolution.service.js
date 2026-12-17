'use strict';

const { SavedLocation } = require('../../models');
const { geocodeAddress, reverseGeocodeDetails } = require('./geocoding.service');

/**
 * Résout l'adresse/les coordonnées de destination à la création d'une mission :
 * lieu enregistré (prioritaire) > adresse brute (géocodage bloquant si aucune
 * coordonnée n'est déjà fournie) > coordonnées déjà fournies (géocodage best-effort,
 * uniquement pour en déduire pays/région). Lance une erreur `{status}` sur les cas
 * qui répondaient jusqu'ici directement en 404/400 dans le contrôleur.
 */
async function resolveMissionDestination({
  userId,
  savedLocationId,
  rawAddress,
  rawLatitude,
  rawLongitude,
  selectedCountryId,
}) {
  let trimmedAddress = rawAddress ? String(rawAddress).trim() : null;
  let latitude = rawLatitude != null ? Number(rawLatitude) : null;
  let longitude = rawLongitude != null ? Number(rawLongitude) : null;

  if (savedLocationId) {
    const savedLocation = await SavedLocation.findOne({
      where: { id: savedLocationId, userId },
    });
    if (!savedLocation) {
      const err = new Error('Lieu enregistré introuvable');
      err.status = 404;
      throw err;
    }
    trimmedAddress = savedLocation.address;
    latitude = Number(savedLocation.latitude);
    longitude = Number(savedLocation.longitude);
  }

  // Pays/région de destination (géocodés, best-effort) : la mission est routée/tarifée selon
  // où elle a réellement lieu, pas selon le compte du client (correction transfrontalière —
  // un client à Bamako doit pouvoir demander une mission à Abidjan). Sans biais vers le pays
  // du compte, contrairement à l'ancien comportement.
  let geocodedCountryIso = null;
  let geocodedAdminAreaName = null;
  const hadCoordinatesAlready = Number.isFinite(latitude) && Number.isFinite(longitude);

  if (trimmedAddress && !hadCoordinatesAlready) {
    // Coordonnées dérivées quand un lieu est fourni sans être déjà résolues côté client
    // (dette 0.5, même règle que missionRequest.controller.js) : géocodage serveur, 400 si
    // l'adresse ne résout à rien — jamais de mission avec une adresse saisie mais des
    // coordonnées nulles.
    const geocoded = await geocodeAddress(trimmedAddress);
    if (!geocoded || !Number.isFinite(geocoded.latitude) || !Number.isFinite(geocoded.longitude)) {
      const err = new Error('Adresse introuvable. Veuillez préciser un lieu plus précis.');
      err.status = 400;
      throw err;
    }
    latitude = geocoded.latitude;
    longitude = geocoded.longitude;
    geocodedCountryIso = geocoded.countryIso;
    geocodedAdminAreaName = geocoded.adminAreaName;
  } else if (trimmedAddress) {
    // Coordonnées déjà résolues (lieu enregistré ou fournies par le client) : géocodage
    // uniquement pour en déduire le pays/région, jamais bloquant ici puisqu'on a déjà des
    // coordonnées valides.
    const geocoded = await geocodeAddress(trimmedAddress);
    if (geocoded) {
      geocodedCountryIso = geocoded.countryIso;
      geocodedAdminAreaName = geocoded.adminAreaName;
    }
  }

  if (selectedCountryId && !geocodedCountryIso &&
    Number.isFinite(latitude) && Number.isFinite(longitude)) {
    const details = await reverseGeocodeDetails(latitude, longitude);
    if (!details?.countryIso) {
      const err = new Error('Impossible de vérifier le pays de cette position.');
      err.status = 400;
      throw err;
    }
    geocodedCountryIso = details.countryIso;
    geocodedAdminAreaName = details.adminAreaName;
  }

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    latitude = null;
    longitude = null;
  }

  return {
    address: trimmedAddress,
    latitude,
    longitude,
    geocodedCountryIso,
    geocodedAdminAreaName,
  };
}

/**
 * Résout l'adresse/les coordonnées de retrait (pickup) à la création d'une mission —
 * obligatoire pour les filières dont le slug est dans `requiredSlugs` (livraison, mobilité).
 * Ne pilote jamais le pays/région de la mission (c'est la destination qui le fait) : c'est
 * uniquement une seconde position, jamais géocodée pour en dériver un scope.
 */
async function resolveMissionPickup({
  rawPickupAddress,
  rawPickupLatitude,
  rawPickupLongitude,
  required,
}) {
  let pickupAddress = rawPickupAddress ? String(rawPickupAddress).trim() : null;
  let pickupLatitude = rawPickupLatitude != null ? Number(rawPickupLatitude) : null;
  let pickupLongitude = rawPickupLongitude != null ? Number(rawPickupLongitude) : null;

  if (pickupAddress && (!Number.isFinite(pickupLatitude) || !Number.isFinite(pickupLongitude))) {
    const geocodedPickup = await geocodeAddress(pickupAddress);
    if (!geocodedPickup || !Number.isFinite(geocodedPickup.latitude) || !Number.isFinite(geocodedPickup.longitude)) {
      const err = new Error('Adresse de retrait introuvable. Veuillez préciser un lieu plus précis.');
      err.status = 400;
      throw err;
    }
    pickupLatitude = geocodedPickup.latitude;
    pickupLongitude = geocodedPickup.longitude;
  }

  if (!Number.isFinite(pickupLatitude) || !Number.isFinite(pickupLongitude)) {
    pickupLatitude = null;
    pickupLongitude = null;
    pickupAddress = pickupAddress || null;
  }

  if (required && !pickupAddress && (pickupLatitude === null || pickupLongitude === null)) {
    const err = new Error('Le point de départ est obligatoire pour cette filière');
    err.status = 400;
    throw err;
  }

  return { pickupAddress, pickupLatitude, pickupLongitude };
}

module.exports = {
  resolveMissionDestination,
  resolveMissionPickup,
};
