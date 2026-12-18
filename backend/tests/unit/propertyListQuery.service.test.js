'use strict';

const { Op } = require('sequelize');

jest.mock('../../src/utils/geoScope', () => ({
  applyGeoScopeForModel: jest.fn((where) => ({ ...where, geoScoped: true })),
}));

const { applyGeoScopeForModel } = require('../../src/utils/geoScope');
const {
  resolvePropertyListWhere,
  resolvePropertyListByClientWhere,
} = require('../../src/services/propertyListQuery.service');

const Property = {};
const isGlobalAdmin = (actor) => actor.role === 'admin' && actor.isMaster === true;

describe('propertyListQuery.service.resolvePropertyListWhere', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('a global admin can filter by clientId, no ownerId restriction otherwise', () => {
    const actor = { id: 1, role: 'admin', isMaster: true };

    const whereWithClient = resolvePropertyListWhere({ actor, query: { clientId: '42' }, Property, isGlobalAdmin });
    expect(whereWithClient.ownerId).toBe(42);

    const whereWithout = resolvePropertyListWhere({ actor, query: {}, Property, isGlobalAdmin });
    expect(whereWithout.ownerId).toBeUndefined();
  });

  test('a scoped admin can also filter by clientId', () => {
    const actor = { id: 1, role: 'admin', isMaster: false };
    const where = resolvePropertyListWhere({ actor, query: { clientId: '7' }, Property, isGlobalAdmin });
    expect(where.ownerId).toBe(7);
  });

  test('an agent never gets an ownerId filter, even with clientId supplied', () => {
    const actor = { id: 1, role: 'agent' };
    const where = resolvePropertyListWhere({ actor, query: { clientId: '7' }, Property, isGlobalAdmin });
    expect(where.ownerId).toBeUndefined();
  });

  test('a client is always restricted to their own properties, ignoring clientId', () => {
    const actor = { id: 9, role: 'client' };
    const where = resolvePropertyListWhere({ actor, query: { clientId: '7' }, Property, isGlobalAdmin });
    expect(where.ownerId).toBe(9);
  });

  test('applies type/status/city filters and countryId/regionId', () => {
    const actor = { id: 1, role: 'admin', isMaster: true };
    const where = resolvePropertyListWhere({
      actor,
      query: { type: ' villa ', status: 'available', city: 'Dakar', countryId: '3', regionId: '5' },
      Property,
      isGlobalAdmin,
    });

    expect(where.type).toBe('villa');
    expect(where.status).toBe('available');
    expect(where.city).toBe('Dakar');
    expect(where.countryId).toBe(3);
    expect(where.regionId).toBe(5);
  });

  test('a text search adds a multi-field OR clause', () => {
    const actor = { id: 1, role: 'admin', isMaster: true };
    const where = resolvePropertyListWhere({ actor, query: { q: 'villa' }, Property, isGlobalAdmin });

    expect(where[Op.and]).toEqual([
      {
        [Op.or]: [
          { title: { [Op.like]: '%villa%' } },
          { description: { [Op.like]: '%villa%' } },
          { city: { [Op.like]: '%villa%' } },
          { address: { [Op.like]: '%villa%' } },
          { postalCode: { [Op.like]: '%villa%' } },
          { '$owner.firstName$': { [Op.like]: '%villa%' } },
          { '$owner.lastName$': { [Op.like]: '%villa%' } },
          { '$owner.email$': { [Op.like]: '%villa%' } },
        ],
      },
    ]);
  });

  test('always applies the geo scope as the last step', () => {
    const actor = { id: 1, role: 'client' };
    const where = resolvePropertyListWhere({ actor, query: {}, Property, isGlobalAdmin });

    expect(applyGeoScopeForModel).toHaveBeenCalledWith(
      expect.objectContaining({ ownerId: 1 }),
      actor,
      Property,
      { includeClients: true }
    );
    expect(where.geoScoped).toBe(true);
  });
});

describe('propertyListQuery.service.resolvePropertyListByClientWhere', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('throws 400 for a missing/invalid clientId route param', () => {
    const actor = { id: 1, role: 'admin' };

    expect(() =>
      resolvePropertyListByClientWhere({ actor, clientIdParam: undefined, query: {}, Property })
    ).toThrow(expect.objectContaining({ status: 400, message: 'clientId requis' }));

    expect(() =>
      resolvePropertyListByClientWhere({ actor, clientIdParam: 'not-a-number', query: {}, Property })
    ).toThrow(expect.objectContaining({ status: 400 }));
  });

  test('filters by ownerId and optional countryId/regionId', () => {
    const actor = { id: 1, role: 'admin' };
    const where = resolvePropertyListByClientWhere({
      actor,
      clientIdParam: '42',
      query: { countryId: '3', regionId: '5' },
      Property,
    });

    expect(where.ownerId).toBe(42);
    expect(where.countryId).toBe(3);
    expect(where.regionId).toBe(5);
  });

  test('applies the geo scope as the last step', () => {
    const actor = { id: 1, role: 'admin' };
    const where = resolvePropertyListByClientWhere({ actor, clientIdParam: '42', query: {}, Property });

    expect(applyGeoScopeForModel).toHaveBeenCalledWith(
      expect.objectContaining({ ownerId: 42 }),
      actor,
      Property,
      { includeClients: true }
    );
    expect(where.geoScoped).toBe(true);
  });
});
