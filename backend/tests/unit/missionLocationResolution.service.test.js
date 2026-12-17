'use strict';

jest.mock('../../models', () => ({
  SavedLocation: {
    findOne: jest.fn(),
  },
}));

jest.mock('../../src/services/geocoding.service', () => ({
  geocodeAddress: jest.fn(),
  reverseGeocodeDetails: jest.fn(),
}));

const { SavedLocation } = require('../../models');
const { geocodeAddress, reverseGeocodeDetails } = require('../../src/services/geocoding.service');
const {
  resolveMissionDestination,
  resolveMissionPickup,
} = require('../../src/services/missionLocationResolution.service');

describe('missionLocationResolution.service.resolveMissionDestination', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('uses a saved location when savedLocationId is provided', async () => {
    SavedLocation.findOne.mockResolvedValue({
      address: 'Rue 10, Bamako',
      latitude: '12.65',
      longitude: '-8.0',
    });
    geocodeAddress.mockResolvedValue({ countryIso: 'ML', adminAreaName: 'Bamako' });

    const result = await resolveMissionDestination({
      userId: 1,
      savedLocationId: 7,
      rawAddress: null,
      rawLatitude: null,
      rawLongitude: null,
      selectedCountryId: null,
    });

    expect(SavedLocation.findOne).toHaveBeenCalledWith({
      where: { id: 7, userId: 1 },
    });
    expect(result).toEqual({
      address: 'Rue 10, Bamako',
      latitude: 12.65,
      longitude: -8.0,
      geocodedCountryIso: 'ML',
      geocodedAdminAreaName: 'Bamako',
    });
  });

  test('throws a 404 when the saved location does not exist', async () => {
    SavedLocation.findOne.mockResolvedValue(null);

    await expect(
      resolveMissionDestination({
        userId: 1,
        savedLocationId: 999,
        rawAddress: null,
        rawLatitude: null,
        rawLongitude: null,
        selectedCountryId: null,
      })
    ).rejects.toMatchObject({ status: 404, message: 'Lieu enregistré introuvable' });
  });

  test('geocodes a raw address when no coordinates are provided', async () => {
    geocodeAddress.mockResolvedValue({
      latitude: 5.3,
      longitude: -4.0,
      countryIso: 'CI',
      adminAreaName: 'Abidjan',
    });

    const result = await resolveMissionDestination({
      userId: 1,
      savedLocationId: null,
      rawAddress: '  Plateau, Abidjan  ',
      rawLatitude: null,
      rawLongitude: null,
      selectedCountryId: null,
    });

    expect(geocodeAddress).toHaveBeenCalledWith('Plateau, Abidjan');
    expect(result).toEqual({
      address: 'Plateau, Abidjan',
      latitude: 5.3,
      longitude: -4.0,
      geocodedCountryIso: 'CI',
      geocodedAdminAreaName: 'Abidjan',
    });
  });

  test('throws a 400 when the raw address cannot be geocoded and no coordinates exist', async () => {
    geocodeAddress.mockResolvedValue(null);

    await expect(
      resolveMissionDestination({
        userId: 1,
        savedLocationId: null,
        rawAddress: 'Adresse inexistante',
        rawLatitude: null,
        rawLongitude: null,
        selectedCountryId: null,
      })
    ).rejects.toMatchObject({
      status: 400,
      message: 'Adresse introuvable. Veuillez préciser un lieu plus précis.',
    });
  });

  test('keeps already-provided coordinates when the address geocode fails (non-blocking)', async () => {
    geocodeAddress.mockResolvedValue(null);

    const result = await resolveMissionDestination({
      userId: 1,
      savedLocationId: null,
      rawAddress: 'Un lieu approximatif',
      rawLatitude: 12.6,
      rawLongitude: -8.0,
      selectedCountryId: null,
    });

    expect(result).toEqual({
      address: 'Un lieu approximatif',
      latitude: 12.6,
      longitude: -8.0,
      geocodedCountryIso: null,
      geocodedAdminAreaName: null,
    });
  });

  test('falls back to reverse geocoding when selectedCountryId is provided without an address', async () => {
    reverseGeocodeDetails.mockResolvedValue({ countryIso: 'SN', adminAreaName: 'Dakar' });

    const result = await resolveMissionDestination({
      userId: 1,
      savedLocationId: null,
      rawAddress: null,
      rawLatitude: 14.7,
      rawLongitude: -17.4,
      selectedCountryId: 3,
    });

    expect(reverseGeocodeDetails).toHaveBeenCalledWith(14.7, -17.4);
    expect(result.geocodedCountryIso).toBe('SN');
    expect(result.geocodedAdminAreaName).toBe('Dakar');
  });

  test('throws a 400 when reverse geocoding cannot determine the country', async () => {
    reverseGeocodeDetails.mockResolvedValue(null);

    await expect(
      resolveMissionDestination({
        userId: 1,
        savedLocationId: null,
        rawAddress: null,
        rawLatitude: 14.7,
        rawLongitude: -17.4,
        selectedCountryId: 3,
      })
    ).rejects.toMatchObject({
      status: 400,
      message: 'Impossible de vérifier le pays de cette position.',
    });
  });

  test('returns null coordinates when nothing resolves to a finite lat/lng', async () => {
    const result = await resolveMissionDestination({
      userId: 1,
      savedLocationId: null,
      rawAddress: null,
      rawLatitude: null,
      rawLongitude: null,
      selectedCountryId: null,
    });

    expect(result.latitude).toBeNull();
    expect(result.longitude).toBeNull();
  });
});

describe('missionLocationResolution.service.resolveMissionPickup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns nulls when no pickup is provided and it is not required', async () => {
    const result = await resolveMissionPickup({
      rawPickupAddress: null,
      rawPickupLatitude: null,
      rawPickupLongitude: null,
      required: false,
    });

    expect(result).toEqual({ pickupAddress: null, pickupLatitude: null, pickupLongitude: null });
    expect(geocodeAddress).not.toHaveBeenCalled();
  });

  test('throws a 400 when no pickup is provided but it is required', async () => {
    await expect(
      resolveMissionPickup({
        rawPickupAddress: null,
        rawPickupLatitude: null,
        rawPickupLongitude: null,
        required: true,
      })
    ).rejects.toMatchObject({
      status: 400,
      message: 'Le point de départ est obligatoire pour cette filière',
    });
  });

  test('geocodes the pickup address when coordinates are missing', async () => {
    geocodeAddress.mockResolvedValue({ latitude: 12.6, longitude: -8.0 });

    const result = await resolveMissionPickup({
      rawPickupAddress: 'Marché central',
      rawPickupLatitude: null,
      rawPickupLongitude: null,
      required: true,
    });

    expect(geocodeAddress).toHaveBeenCalledWith('Marché central');
    expect(result).toEqual({
      pickupAddress: 'Marché central',
      pickupLatitude: 12.6,
      pickupLongitude: -8.0,
    });
  });

  test('throws a 400 when the pickup address cannot be geocoded', async () => {
    geocodeAddress.mockResolvedValue(null);

    await expect(
      resolveMissionPickup({
        rawPickupAddress: 'Adresse inconnue',
        rawPickupLatitude: null,
        rawPickupLongitude: null,
        required: true,
      })
    ).rejects.toMatchObject({
      status: 400,
      message: 'Adresse de retrait introuvable. Veuillez préciser un lieu plus précis.',
    });
  });

  test('does not geocode when pickup coordinates are already provided', async () => {
    const result = await resolveMissionPickup({
      rawPickupAddress: 'Marché central',
      rawPickupLatitude: 12.6,
      rawPickupLongitude: -8.0,
      required: true,
    });

    expect(geocodeAddress).not.toHaveBeenCalled();
    expect(result).toEqual({
      pickupAddress: 'Marché central',
      pickupLatitude: 12.6,
      pickupLongitude: -8.0,
    });
  });
});
