'use strict';

const { Op } = require('sequelize');

jest.mock('../../models', () => ({
  Provider: {
    findOne: jest.fn(),
  },
  TradeCategory: {
    findAll: jest.fn(),
  },
}));

const { Provider, TradeCategory } = require('../../models');
const { resolveMineMissionsWhere } = require('../../src/services/missionMineQuery.service');

function baseFilters(overrides = {}) {
  return { view: null, kind: 'all', q: null, ...overrides };
}

describe('missionMineQuery.service.resolveMineMissionsWhere', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('scopes an agent to their own missions with a non-null missionStatus', async () => {
    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters(),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(where).toEqual({ agentId: 5, missionStatus: { [Op.ne]: null } });
  });

  test('returns null when the connected provider has no Provider record', async () => {
    Provider.findOne.mockResolvedValue(null);

    const where = await resolveMineMissionsWhere({
      actor: { id: 123, role: 'provider' },
      filters: baseFilters(),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(where).toBeNull();
  });

  test('scopes a provider to their own providerId', async () => {
    Provider.findOne.mockResolvedValue({ id: 8 });

    const where = await resolveMineMissionsWhere({
      actor: { id: 123, role: 'provider' },
      filters: baseFilters(),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(where).toEqual({ providerId: 8 });
  });

  test('throws 403 for a role that cannot access this endpoint', async () => {
    await expect(
      resolveMineMissionsWhere({
        actor: { id: 1, role: 'client' },
        filters: baseFilters(),
        tradeCategorySlug: '',
        excludeTradeCategorySlug: '',
      })
    ).rejects.toMatchObject({ status: 403, message: 'Accès interdit' });
  });

  test('filters by tradeCategorySlug when matching categories exist', async () => {
    TradeCategory.findAll.mockResolvedValue([{ id: 3 }, { id: 4 }]);

    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters(),
      tradeCategorySlug: 'mobilite',
      excludeTradeCategorySlug: '',
    });

    expect(where.tradeCategoryId).toEqual({ [Op.in]: [3, 4] });
  });

  test('forces an impossible match when tradeCategorySlug resolves to no category', async () => {
    TradeCategory.findAll.mockResolvedValue([]);

    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters(),
      tradeCategorySlug: 'inconnu',
      excludeTradeCategorySlug: '',
    });

    expect(where.tradeCategoryId).toBe(-1);
  });

  test('view=history includes only the history statuses', async () => {
    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters({ view: 'history' }),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(where[Op.and][0].missionStatus[Op.in]).toBeDefined();
  });

  test('view=active excludes the history statuses', async () => {
    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters({ view: 'active' }),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(where[Op.and][0].missionStatus[Op.notIn]).toBeDefined();
  });

  test('view=offers forces ASSIGNED missions with a still-open acceptance window', async () => {
    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters({ view: 'offers' }),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(where.missionStatus).toBe('ASSIGNED');
    expect(where.acceptanceDeadlineAt[Op.gte]).toBeInstanceOf(Date);
  });

  test('kind=taxi restricts to mobilité category ids', async () => {
    TradeCategory.findAll.mockResolvedValue([{ id: 3 }]);

    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters({ kind: 'taxi' }),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(TradeCategory.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: { [Op.in]: ['mobilite'] } } })
    );
    expect(where[Op.and]).toEqual([{ tradeCategoryId: { [Op.in]: [3] } }]);
  });

  test('kind=service excludes mobilité/livraison category ids (or null)', async () => {
    TradeCategory.findAll.mockResolvedValue([{ id: 3 }, { id: 4 }]);

    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters({ kind: 'service' }),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(where[Op.and]).toEqual([
      { [Op.or]: [{ tradeCategoryId: null }, { tradeCategoryId: { [Op.notIn]: [3, 4] } }] },
    ]);
  });

  test('kind=all does not add any category condition', async () => {
    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters({ kind: 'all' }),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(where[Op.and]).toBeUndefined();
    expect(TradeCategory.findAll).not.toHaveBeenCalled();
  });

  test('a free-text search adds an Op.or clause over the searchable fields', async () => {
    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters({ q: 'Bamako' }),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(where[Op.and]).toHaveLength(1);
    expect(where[Op.and][0][Op.or]).toHaveLength(4);
  });

  test('a numeric-looking query also matches the mission id directly', async () => {
    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters({ q: '#42' }),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: '',
    });

    expect(where[Op.and][0][Op.or]).toHaveLength(5);
    expect(where[Op.and][0][Op.or]).toContainEqual({ id: 42 });
  });

  test('excludeTradeCategorySlug excludes the resolved category ids', async () => {
    TradeCategory.findAll.mockResolvedValue([{ id: 9 }]);

    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters(),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: 'menage',
    });

    expect(where[Op.and]).toEqual([{ tradeCategoryId: { [Op.notIn]: [9] } }]);
  });

  test('excludeTradeCategorySlug with no matching category adds no condition', async () => {
    TradeCategory.findAll.mockResolvedValue([]);

    const where = await resolveMineMissionsWhere({
      actor: { id: 5, role: 'agent' },
      filters: baseFilters(),
      tradeCategorySlug: '',
      excludeTradeCategorySlug: 'inconnu',
    });

    expect(where[Op.and]).toBeUndefined();
  });
});
