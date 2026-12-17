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
const { resolveServiceClientListWhere } = require('../../src/services/serviceClientListQuery.service');

describe('serviceClientListQuery.service.resolveServiceClientListWhere', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('throws 400 for an invalid view', async () => {
    await expect(
      resolveServiceClientListWhere({ actor: { id: 1, role: 'client' }, query: { view: 'bogus' } })
    ).rejects.toMatchObject({ status: 400, message: 'Vue de demandes invalide' });
  });

  test('throws 400 for an invalid kind', async () => {
    await expect(
      resolveServiceClientListWhere({ actor: { id: 1, role: 'client' }, query: { kind: 'bogus' } })
    ).rejects.toMatchObject({ status: 400, message: 'Type de demande invalide' });
  });

  test('forces clientId to the actor for a client and skips the geo scope', async () => {
    const where = await resolveServiceClientListWhere({
      actor: { id: 7, role: 'client' },
      query: {},
    });

    expect(where.clientId).toBe(7);
    expect(applyGeoScopeForModel).not.toHaveBeenCalled();
  });

  test('an admin without clientId does not filter by client', async () => {
    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: {},
    });

    expect(where.clientId).toBeUndefined();
  });

  test('an admin with clientId filters by that client', async () => {
    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { clientId: '42' },
    });

    expect(where.clientId).toBe(42);
  });

  test('applies the admin geo scope but never for a client', async () => {
    await resolveServiceClientListWhere({ actor: { id: 1, role: 'admin' }, query: {} });
    expect(applyGeoScopeForModel).toHaveBeenCalledTimes(1);

    jest.clearAllMocks();
    await resolveServiceClientListWhere({ actor: { id: 7, role: 'client' }, query: {} });
    expect(applyGeoScopeForModel).not.toHaveBeenCalled();
  });

  test('view=history adds the history condition', async () => {
    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { view: 'history' },
    });

    expect(where[Op.and]).toHaveLength(1);
    expect(where[Op.and][0][Op.or][0].missionStatus[Op.in]).toBeDefined();
  });

  test('view=active adds the active condition', async () => {
    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { view: 'active' },
    });

    expect(where[Op.and][0][Op.or][0].missionStatus[Op.notIn]).toBeDefined();
  });

  test('view=review and view=ongoing also add a condition', async () => {
    const reviewWhere = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { view: 'review' },
    });
    expect(reviewWhere[Op.and]).toHaveLength(1);

    const ongoingWhere = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { view: 'ongoing' },
    });
    expect(ongoingWhere[Op.and]).toHaveLength(1);
  });

  test('kind=taxi restricts to the mobilité category', async () => {
    TradeCategory.findAll.mockResolvedValue([{ id: 3 }]);

    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { kind: 'taxi' },
    });

    expect(TradeCategory.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: { [Op.in]: ['mobilite'] } } })
    );
    expect(where[Op.and]).toEqual([{ tradeCategoryId: { [Op.in]: [3] } }]);
  });

  test('kind=service excludes mobilité/livraison categories (or null)', async () => {
    TradeCategory.findAll.mockResolvedValue([{ id: 3 }, { id: 4 }]);

    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { kind: 'service' },
    });

    expect(where[Op.and]).toEqual([
      { [Op.or]: [{ tradeCategoryId: null }, { tradeCategoryId: { [Op.notIn]: [3, 4] } }] },
    ]);
  });

  test('only applies a status/type in the allowed sets', async () => {
    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { status: 'completed', type: 'errand' },
    });

    expect(where.status).toBe('completed');
    expect(where.type).toBe('errand');

    const whereInvalid = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { status: 'bogus-status', type: 'bogus-type' },
    });

    expect(whereInvalid.status).toBeUndefined();
    expect(whereInvalid.type).toBeUndefined();
  });

  test('applies propertyId/countryId/regionId filters', async () => {
    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { propertyId: '5', countryId: '2', regionId: '9' },
    });

    expect(where.propertyId).toBe(5);
    expect(where.countryId).toBe(2);
    expect(where.regionId).toBe(9);
  });

  test('excludeTradeCategorySlug adds a notIn condition when categories match', async () => {
    TradeCategory.findAll.mockResolvedValue([{ id: 9 }]);

    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { excludeTradeCategorySlug: 'menage' },
    });

    expect(where[Op.and]).toEqual([
      { [Op.or]: [{ tradeCategoryId: null }, { tradeCategoryId: { [Op.notIn]: [9] } }] },
    ]);
  });

  test('excludeTradeCategorySlug with no matching category adds no condition', async () => {
    TradeCategory.findAll.mockResolvedValue([]);

    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { excludeTradeCategorySlug: 'inconnu' },
    });

    expect(where[Op.and]).toBeUndefined();
  });

  test('a numeric free-text query also matches the service id directly', async () => {
    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { q: '#42' },
    });

    expect(where[Op.and][0][Op.or]).toContainEqual({ id: 42 });
  });

  test('a free-text query searches across title/description/address/contact/client/property fields', async () => {
    const where = await resolveServiceClientListWhere({
      actor: { id: 1, role: 'admin' },
      query: { q: 'Bamako' },
    });

    expect(where[Op.and][0][Op.or]).toHaveLength(11);
  });
});
