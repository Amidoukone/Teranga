'use strict';

jest.mock('../../models', () => ({
  User: {
    findByPk: jest.fn(),
    findOne: jest.fn(),
  },
  Country: {
    findOne: jest.fn(),
  },
}));

jest.mock('../../src/utils/geoScope', () => ({
  canAccessGeoResource: jest.fn(),
  getUserGeoScope: jest.fn(),
  isGlobalAdmin: jest.fn(),
}));

const { User, Country } = require('../../models');
const { canAccessGeoResource, getUserGeoScope, isGlobalAdmin } = require('../../src/utils/geoScope');
const {
  resolvePropertyOwner,
  resolvePropertyGeoScope,
} = require('../../src/services/propertyOwnership.service');

describe('propertyOwnership.service.resolvePropertyOwner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('a non-admin actor always owns the property themselves', async () => {
    const actor = { id: 7, role: 'client' };
    const result = await resolvePropertyOwner({ actor, body: { ownerId: 99 } });

    expect(result).toEqual({ targetOwnerId: 7, targetOwner: actor });
    expect(User.findByPk).not.toHaveBeenCalled();
  });

  test('an admin without ownerId/clientId/ownerEmail creates for themselves', async () => {
    const actor = { id: 1, role: 'admin' };
    const result = await resolvePropertyOwner({ actor, body: {} });

    expect(result).toEqual({ targetOwnerId: 1, targetOwner: actor });
  });

  test('throws 400 when the given ownerId/clientId does not resolve to a user', async () => {
    User.findByPk.mockResolvedValue(null);

    await expect(
      resolvePropertyOwner({ actor: { id: 1, role: 'admin' }, body: { ownerId: 99 } })
    ).rejects.toMatchObject({ status: 400, message: 'ownerId/clientId invalide' });
  });

  test('throws 400 when the resolved user is not a client', async () => {
    User.findByPk.mockResolvedValue({ id: 99, role: 'agent' });

    await expect(
      resolvePropertyOwner({ actor: { id: 1, role: 'admin' }, body: { ownerId: 99 } })
    ).rejects.toMatchObject({ status: 400, message: 'Le propriétaire doit être un client' });
  });

  test('resolves the target owner from a valid ownerId', async () => {
    const owner = { id: 99, role: 'client' };
    User.findByPk.mockResolvedValue(owner);

    const result = await resolvePropertyOwner({ actor: { id: 1, role: 'admin' }, body: { ownerId: 99 } });

    expect(result).toEqual({ targetOwnerId: 99, targetOwner: owner });
  });

  test('throws 400 when ownerEmail does not resolve to a client', async () => {
    User.findOne.mockResolvedValue(null);

    await expect(
      resolvePropertyOwner({ actor: { id: 1, role: 'admin' }, body: { ownerEmail: 'x@test.local' } })
    ).rejects.toMatchObject({ status: 400, message: 'ownerEmail invalide ou non client' });
  });

  test('resolves the target owner from a valid ownerEmail', async () => {
    const owner = { id: 55, role: 'client', email: 'x@test.local' };
    User.findOne.mockResolvedValue(owner);

    const result = await resolvePropertyOwner({
      actor: { id: 1, role: 'admin' },
      body: { ownerEmail: 'x@test.local' },
    });

    expect(result).toEqual({ targetOwnerId: 55, targetOwner: owner });
  });
});

describe('propertyOwnership.service.resolvePropertyGeoScope', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
  });

  test('a global admin can set the territory freely, no scope check', async () => {
    isGlobalAdmin.mockReturnValue(true);

    const result = await resolvePropertyGeoScope({
      actor: { id: 1, role: 'admin' },
      targetOwner: { countryId: null, regionId: null },
      body: { countryId: 3, regionId: 9 },
    });

    expect(result).toEqual({ countryId: 3, regionId: 9 });
    expect(canAccessGeoResource).not.toHaveBeenCalled();
  });

  test('a region-scoped admin has the region forced and infers the country', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: 2, regionId: 9 });

    const result = await resolvePropertyGeoScope({
      actor: { id: 1, role: 'admin' },
      targetOwner: {},
      body: {},
    });

    expect(result).toEqual({ countryId: 2, regionId: 9 });
  });

  test('a region-scoped admin is rejected when submitting a mismatched regionId', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: 2, regionId: 9 });

    await expect(
      resolvePropertyGeoScope({
        actor: { id: 1, role: 'admin' },
        targetOwner: {},
        body: { regionId: 11 },
      })
    ).rejects.toMatchObject({ status: 403, message: 'regionId hors scope' });
  });

  test('a region-scoped admin is rejected when submitting a mismatched countryId', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: 2, regionId: 9 });

    await expect(
      resolvePropertyGeoScope({
        actor: { id: 1, role: 'admin' },
        targetOwner: {},
        body: { countryId: 5 },
      })
    ).rejects.toMatchObject({ status: 403, message: 'countryId hors scope' });
  });

  test('a country-scoped admin is rejected when submitting a mismatched countryId', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: 2, regionId: null });

    await expect(
      resolvePropertyGeoScope({
        actor: { id: 1, role: 'admin' },
        targetOwner: {},
        body: { countryId: 5 },
      })
    ).rejects.toMatchObject({ status: 403, message: 'countryId hors scope' });
  });

  test('a country-scoped admin can set the region freely within their country', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: 2, regionId: null });

    const result = await resolvePropertyGeoScope({
      actor: { id: 1, role: 'admin' },
      targetOwner: {},
      body: { countryId: 2, regionId: 7 },
    });

    expect(result).toEqual({ countryId: 2, regionId: 7 });
  });

  test('an admin with no real scope falls back permissively to the owner scope', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: null, regionId: null });

    const result = await resolvePropertyGeoScope({
      actor: { id: 1, role: 'admin' },
      targetOwner: { countryId: 4, regionId: 12 },
      body: {},
    });

    expect(result).toEqual({ countryId: 4, regionId: 12 });
  });

  test('a non-admin actor uses the owner scope and is still geo-checked at the end', async () => {
    isGlobalAdmin.mockReturnValue(false);

    const result = await resolvePropertyGeoScope({
      actor: { id: 7, role: 'client' },
      targetOwner: { countryId: 2, regionId: null },
      body: {},
    });

    expect(result).toEqual({ countryId: 2, regionId: null });
    expect(canAccessGeoResource).toHaveBeenCalledWith({ countryId: 2, regionId: null }, { id: 7, role: 'client' });
  });

  test('throws 403 when the final scope check fails for a non-global-admin', async () => {
    isGlobalAdmin.mockReturnValue(false);
    canAccessGeoResource.mockReturnValue(false);

    await expect(
      resolvePropertyGeoScope({
        actor: { id: 7, role: 'client' },
        targetOwner: { countryId: 2, regionId: null },
        body: {},
      })
    ).rejects.toMatchObject({ status: 403, message: 'countryId/regionId hors scope' });
  });

  test('falls back to legacy country resolution when nothing else resolves a country', async () => {
    isGlobalAdmin.mockReturnValue(true);
    Country.findOne.mockResolvedValue({ id: 6 });

    const result = await resolvePropertyGeoScope({
      actor: { id: 1, role: 'admin' },
      targetOwner: { countryId: null, regionId: null, country: 'Mali' },
      body: {},
    });

    expect(Country.findOne).toHaveBeenCalled();
    expect(result.countryId).toBe(6);
  });
});
