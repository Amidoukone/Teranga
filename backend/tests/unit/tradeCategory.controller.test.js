'use strict';

const { Op } = require('sequelize');

jest.mock('../../models', () => ({
  TradeCategory: {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn(),
  },
  Provider: {
    count: jest.fn(),
  },
  Service: {
    count: jest.fn(),
  },
  MissionPricingRule: {
    count: jest.fn(),
  },
  CategoryManagerTradeCategory: {
    count: jest.fn(),
  },
  Country: {
    findByPk: jest.fn(),
  },
  Region: {
    findByPk: jest.fn(),
  },
}));

jest.mock('../../src/utils/geoScope', () => ({
  getUserGeoScope: jest.fn(() => ({ countryId: null, regionId: null })),
  isGlobalAdmin: jest.fn(() => true),
  canAccessGeoResource: jest.fn(() => true),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { TradeCategory, Provider, Service, MissionPricingRule, CategoryManagerTradeCategory, Country, Region } =
  require('../../models');
const { getUserGeoScope, isGlobalAdmin, canAccessGeoResource } = require('../../src/utils/geoScope');
const controller = require('../../src/controllers/tradeCategory.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

describe('tradeCategory.controller.list', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns only global trade categories when no geo scope is given', async () => {
    TradeCategory.findAll.mockResolvedValue([{ id: 1 }]);
    const req = { query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(TradeCategory.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true, [Op.or]: [{ countryId: null }] },
      })
    );
    expect(res.json).toHaveBeenCalledWith({ tradeCategories: [{ id: 1 }] });
  });

  test('includes region-scoped and country-scoped categories matching the given scope', async () => {
    TradeCategory.findAll.mockResolvedValue([]);
    const req = { query: { countryId: '1', regionId: '2' } };
    const res = makeRes();

    await controller.list(req, res);

    expect(TradeCategory.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          isActive: true,
          [Op.or]: [{ countryId: null }, { regionId: 2 }, { countryId: 1, regionId: null }],
        },
      })
    );
  });

  test('falls back to the legacy column set when the schema is not yet migrated', async () => {
    TradeCategory.findAll.mockRejectedValueOnce(
      Object.assign(new Error('bad field'), { original: { code: 'ER_BAD_FIELD_ERROR' } })
    );
    TradeCategory.findAll.mockResolvedValueOnce([{ id: 1, name: 'Mobilité' }]);
    const req = { query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(TradeCategory.findAll).toHaveBeenCalledTimes(2);
    expect(res.json).toHaveBeenCalledWith({ tradeCategories: [{ id: 1, name: 'Mobilité' }] });
  });
});

describe('tradeCategory.controller.listForAdmin', () => {
  beforeEach(() => jest.clearAllMocks());

  test('a global admin sees every trade category without a scope filter', async () => {
    isGlobalAdmin.mockReturnValue(true);
    TradeCategory.findAll.mockResolvedValue([]);
    const req = { user: { role: 'admin' }, query: {} };
    const res = makeRes();

    await controller.listForAdmin(req, res);

    expect(TradeCategory.findAll).toHaveBeenCalledWith(expect.objectContaining({ where: {} }));
  });

  test('a scoped master only sees global and own-scope trade categories', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: 3, regionId: null });
    TradeCategory.findAll.mockResolvedValue([]);
    const req = { user: { role: 'admin', countryId: 3 }, query: {} };
    const res = makeRes();

    await controller.listForAdmin(req, res);

    expect(TradeCategory.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { [Op.or]: [{ countryId: null }, { countryId: 3 }] },
      })
    );
  });
});

describe('tradeCategory.controller.create', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    TradeCategory.findOne.mockResolvedValue(null);
    TradeCategory.create.mockResolvedValue({ id: 10 });
    TradeCategory.findByPk.mockResolvedValue({ id: 10, name: 'Mobilité' });
  });

  test('rejects a missing name', async () => {
    const req = { user: { role: 'admin' }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(TradeCategory.create).not.toHaveBeenCalled();
  });

  test('rejects a duplicate slug', async () => {
    TradeCategory.findOne.mockResolvedValue({ id: 2 });
    const req = { user: { role: 'admin' }, body: { name: 'Mobilité' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('rejects a global admin request for a nonexistent region', async () => {
    isGlobalAdmin.mockReturnValue(true);
    Region.findByPk.mockResolvedValue(null);
    const req = { user: { role: 'admin' }, body: { name: 'Taxi', regionId: 99 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(TradeCategory.create).not.toHaveBeenCalled();
  });

  test('rejects a region that does not belong to the requested country', async () => {
    isGlobalAdmin.mockReturnValue(true);
    Region.findByPk.mockResolvedValue({ id: 5, countryId: 2 });
    const req = { user: { role: 'admin' }, body: { name: 'Taxi', regionId: 5, countryId: 7 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('a scoped master always inherits their own geo scope, ignoring the payload', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: 4, regionId: 8 });
    const req = { user: { role: 'admin', countryId: 4, regionId: 8 }, body: { name: 'Taxi', countryId: 999, regionId: 111 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(TradeCategory.create).toHaveBeenCalledWith(
      expect.objectContaining({ countryId: 4, regionId: 8 })
    );
  });

  test('creates a global trade category and auto-generates the slug', async () => {
    isGlobalAdmin.mockReturnValue(true);
    const req = { user: { role: 'admin' }, body: { name: 'Déménagement Express' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(TradeCategory.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Déménagement Express', slug: 'demenagement-express', countryId: null, regionId: null })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });
});

describe('tradeCategory.controller.update', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isGlobalAdmin.mockReturnValue(true);
    canAccessGeoResource.mockReturnValue(true);
    TradeCategory.findByPk.mockImplementation(async (id) => {
      if (id === 10) {
        return { id: 10, name: 'Mobilité', slug: 'mobilite', countryId: null, regionId: null, save: jest.fn().mockResolvedValue(undefined) };
      }
      return { id: 10, name: 'Mobilité' };
    });
  });

  test('rejects an invalid id', async () => {
    const req = { user: { role: 'admin' }, params: { id: 'abc' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when the trade category does not exist', async () => {
    TradeCategory.findByPk.mockResolvedValue(null);
    const req = { user: { role: 'admin' }, params: { id: '10' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when a scoped master is outside the trade category geo scope', async () => {
    isGlobalAdmin.mockReturnValue(false);
    canAccessGeoResource.mockReturnValue(false);
    const req = { user: { role: 'admin' }, params: { id: '10' }, body: { name: 'X' } };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects a scoped master trying to change the geo scope', async () => {
    isGlobalAdmin.mockReturnValue(false);
    canAccessGeoResource.mockReturnValue(true);
    const req = { user: { role: 'admin' }, params: { id: '10' }, body: { countryId: 2 } };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects renaming to a slug already used by another trade category', async () => {
    TradeCategory.findOne.mockResolvedValue({ id: 999 });
    const req = { user: { role: 'admin' }, params: { id: '10' }, body: { slug: 'taxi-vip' } };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('a global admin can move the trade category to a new region', async () => {
    Region.findByPk.mockResolvedValue({ id: 6, countryId: 3 });
    const tradeCategory = { id: 10, name: 'Mobilité', slug: 'mobilite', countryId: null, regionId: null, save: jest.fn().mockResolvedValue(undefined) };
    TradeCategory.findByPk.mockResolvedValueOnce(tradeCategory).mockResolvedValueOnce({ id: 10 });
    const req = { user: { role: 'admin' }, params: { id: '10' }, body: { regionId: 6 } };
    const res = makeRes();

    await controller.update(req, res);

    expect(tradeCategory.countryId).toBe(3);
    expect(tradeCategory.regionId).toBe(6);
    expect(tradeCategory.save).toHaveBeenCalled();
  });

  test('updates isActive and persists the change', async () => {
    const tradeCategory = { id: 10, name: 'Mobilité', slug: 'mobilite', countryId: null, regionId: null, isActive: true, save: jest.fn().mockResolvedValue(undefined) };
    TradeCategory.findByPk.mockResolvedValueOnce(tradeCategory).mockResolvedValueOnce({ id: 10 });
    const req = { user: { role: 'admin' }, params: { id: '10' }, body: { isActive: false } };
    const res = makeRes();

    await controller.update(req, res);

    expect(tradeCategory.isActive).toBe(false);
    expect(tradeCategory.save).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ tradeCategory: { id: 10 } }));
  });
});

describe('tradeCategory.controller.remove', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isGlobalAdmin.mockReturnValue(true);
    canAccessGeoResource.mockReturnValue(true);
    Provider.count.mockResolvedValue(0);
    Service.count.mockResolvedValue(0);
    MissionPricingRule.count.mockResolvedValue(0);
    CategoryManagerTradeCategory.count.mockResolvedValue(0);
  });

  test('rejects an invalid id', async () => {
    const req = { user: { role: 'admin' }, params: { id: 'abc' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when the trade category does not exist', async () => {
    TradeCategory.findByPk.mockResolvedValue(null);
    const req = { user: { role: 'admin' }, params: { id: '10' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when a scoped master is outside the trade category geo scope', async () => {
    TradeCategory.findByPk.mockResolvedValue({ id: 10, destroy: jest.fn() });
    isGlobalAdmin.mockReturnValue(false);
    canAccessGeoResource.mockReturnValue(false);
    const req = { user: { role: 'admin' }, params: { id: '10' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('refuses to delete a trade category already in use', async () => {
    TradeCategory.findByPk.mockResolvedValue({ id: 10, destroy: jest.fn() });
    Provider.count.mockResolvedValue(2);
    const req = { user: { role: 'admin' }, params: { id: '10' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('deletes an unused trade category', async () => {
    const destroy = jest.fn().mockResolvedValue(undefined);
    TradeCategory.findByPk.mockResolvedValue({ id: 10, destroy });
    const req = { user: { role: 'admin' }, params: { id: '10' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(destroy).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ success: true });
  });
});
