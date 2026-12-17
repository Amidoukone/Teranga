'use strict';

const { Op } = require('sequelize');

jest.mock('../../models', () => ({
  Service: {},
  TradeCategory: {
    findAll: jest.fn(),
  },
}));

jest.mock('../../src/utils/geoScope', () => ({
  applyGeoScopeForModel: jest.fn((where) => ({ ...where, geoScoped: true })),
}));

const { TradeCategory } = require('../../models');
const { applyGeoScopeForModel } = require('../../src/utils/geoScope');
const { resolveServiceAdminListWhere } = require('../../src/services/serviceAdminListQuery.service');

describe('serviceAdminListQuery.service.resolveServiceAdminListWhere', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('throws 400 for an invalid id', async () => {
    await expect(
      resolveServiceAdminListWhere({ actor: { id: 1, role: 'admin' }, query: { id: '-5' } })
    ).rejects.toMatchObject({ status: 400, message: 'Demande invalide' });
  });

  test('filters by an exact, valid id', async () => {
    const where = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: { id: '42' },
    });

    expect(where[Op.and]).toEqual([{ id: 42 }]);
  });

  test('only applies a status/type in the allowed sets', async () => {
    const where = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: { status: 'completed', type: 'errand' },
    });
    expect(where.status).toBe('completed');
    expect(where.type).toBe('errand');

    const whereInvalid = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: { status: 'bogus', type: 'bogus' },
    });
    expect(whereInvalid.status).toBeUndefined();
    expect(whereInvalid.type).toBeUndefined();
  });

  test('unassigned=true adds the agent/provider-not-yet-assigned condition', async () => {
    const where = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: { unassigned: '1' },
    });

    expect(where[Op.and]).toEqual([
      {
        [Op.or]: [
          { executionType: 'agent', agentId: null },
          { executionType: 'provider', providerId: null },
        ],
      },
    ]);
  });

  test('applies propertyId/countryId/regionId filters', async () => {
    const where = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: { propertyId: '5', countryId: '2', regionId: '9' },
    });

    expect(where.propertyId).toBe(5);
    expect(where.countryId).toBe(2);
    expect(where.regionId).toBe(9);
  });

  test('tradeCategorySlug restricts to the matching category ids', async () => {
    TradeCategory.findAll.mockResolvedValue([{ id: 3 }, { id: 4 }]);

    const where = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: { tradeCategorySlug: 'mobilite' },
    });

    expect(where.tradeCategoryId).toEqual({ [Op.in]: [3, 4] });
  });

  test('tradeCategorySlug with no match forces an impossible condition', async () => {
    TradeCategory.findAll.mockResolvedValue([]);

    const where = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: { tradeCategorySlug: 'inconnu' },
    });

    expect(where.tradeCategoryId).toBe(-1);
  });

  test('excludeTradeCategorySlug excludes the matching category ids', async () => {
    TradeCategory.findAll.mockResolvedValue([{ id: 9 }]);

    const where = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: { excludeTradeCategorySlug: 'menage' },
    });

    expect(where[Op.and]).toEqual([
      { [Op.or]: [{ tradeCategoryId: null }, { tradeCategoryId: { [Op.notIn]: [9] } }] },
    ]);
  });

  test('excludeTradeCategorySlug with no matching category adds no condition', async () => {
    TradeCategory.findAll.mockResolvedValue([]);

    const where = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: { excludeTradeCategorySlug: 'inconnu' },
    });

    expect(where[Op.and]).toBeUndefined();
  });

  test('a free-text query searches across title/description/address/contact/client/property fields', async () => {
    const where = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: { q: 'Bamako' },
    });

    expect(where[Op.and][0][Op.or]).toHaveLength(11);
  });

  test('always applies the admin geo scope', async () => {
    const where = await resolveServiceAdminListWhere({
      actor: { id: 1, role: 'admin' },
      query: {},
    });

    expect(applyGeoScopeForModel).toHaveBeenCalledTimes(1);
    expect(where.geoScoped).toBe(true);
  });
});
