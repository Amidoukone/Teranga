'use strict';

jest.mock('../../models', () => ({
  MissionPricingRule: {
    findAll: jest.fn(),
    create: jest.fn(),
    findByPk: jest.fn(),
  },
  Country: {},
  Region: {},
  TradeCategory: {
    findByPk: jest.fn(),
  },
}));

jest.mock('../../src/utils/geoScope', () => ({
  isGlobalAdmin: jest.fn(),
  getUserGeoScope: jest.fn(),
  applyGeoScopeForModel: jest.fn(() => ({})),
  canAccessGeoResource: jest.fn(() => true),
}));

jest.mock('../../src/services/executionTerritory.service', () => ({
  resolveExecutionTerritory: jest.fn(),
}));

const { MissionPricingRule, TradeCategory } = require('../../models');
const { isGlobalAdmin, getUserGeoScope, applyGeoScopeForModel, canAccessGeoResource } = require('../../src/utils/geoScope');
const { resolveExecutionTerritory } = require('../../src/services/executionTerritory.service');
const controller = require('../../src/controllers/missionPricingRule.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

describe('missionPricingRule.controller.list', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    applyGeoScopeForModel.mockReturnValue({});
    MissionPricingRule.findAll.mockResolvedValue([]);
  });

  test('rejects an admin with no accessible geo scope', async () => {
    applyGeoScopeForModel.mockReturnValue({ id: 0 });
    const req = { user: { role: 'admin' }, query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(MissionPricingRule.findAll).not.toHaveBeenCalled();
  });

  test('returns the scoped pricing rules', async () => {
    MissionPricingRule.findAll.mockResolvedValue([{ id: 1 }]);
    const req = { user: { role: 'admin' }, query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ pricingRules: [{ id: 1 }] });
  });
});

describe('missionPricingRule.controller.create', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resolveExecutionTerritory.mockResolvedValue({ countryId: 1, regionId: null });
    MissionPricingRule.create.mockResolvedValue({ id: 10 });
    MissionPricingRule.findByPk.mockResolvedValue({ id: 10 });
  });

  test('rejects a scoped master with no geo scope configured', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: null, regionId: null });
    const req = { user: { role: 'admin' }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(MissionPricingRule.create).not.toHaveBeenCalled();
  });

  test('a regionally scoped master can only write to their exact region', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: 1, regionId: 5 });
    const req = { user: { role: 'admin' }, body: { regionId: 999 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(MissionPricingRule.create).toHaveBeenCalledWith(
      expect.objectContaining({ countryId: 1, regionId: 5 })
    );
  });

  test('rejects when no territory can be resolved for the requested scope', async () => {
    isGlobalAdmin.mockReturnValue(true);
    resolveExecutionTerritory.mockResolvedValue({ error: 'Pays introuvable' });
    const req = { user: { role: 'admin' }, body: { countryId: 999 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(MissionPricingRule.create).not.toHaveBeenCalled();
  });

  test('rejects a trade category incompatible with the pricing territory', async () => {
    isGlobalAdmin.mockReturnValue(true);
    resolveExecutionTerritory.mockResolvedValue({ countryId: 1, regionId: null });
    TradeCategory.findByPk.mockResolvedValue({ countryId: 2, regionId: null });
    const req = { user: { role: 'admin' }, body: { countryId: 1, tradeCategoryId: 9 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('requires a base price for a fixed-estimate rule', async () => {
    isGlobalAdmin.mockReturnValue(true);
    const req = { user: { role: 'admin' }, body: { countryId: 1, pricingMode: 'fixed_estimate' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(MissionPricingRule.create).not.toHaveBeenCalled();
  });

  test('rejects a duplicate rule for the exact same scope', async () => {
    isGlobalAdmin.mockReturnValue(true);
    MissionPricingRule.create.mockRejectedValue(
      Object.assign(new Error('dup'), { name: 'SequelizeUniqueConstraintError' })
    );
    const req = { user: { role: 'admin' }, body: { countryId: 1 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('creates the pricing rule for a global admin', async () => {
    isGlobalAdmin.mockReturnValue(true);
    const req = { user: { id: 1, role: 'admin' }, body: { countryId: 1, basePrice: 1000 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(MissionPricingRule.create).toHaveBeenCalledWith(
      expect.objectContaining({ countryId: 1, regionId: null, updatedByUserId: 1 })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });
});

describe('missionPricingRule.controller.update', () => {
  function makeRule(overrides = {}) {
    return {
      id: 10,
      countryId: 1,
      regionId: null,
      tradeCategoryId: null,
      pricingMode: 'per_km',
      isActive: true,
      toJSON() {
        const { toJSON, save, ...rest } = this;
        return rest;
      },
      save: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
    resolveExecutionTerritory.mockResolvedValue({ countryId: 1, regionId: null });
  });

  test('returns 404 when the rule does not exist', async () => {
    MissionPricingRule.findByPk.mockResolvedValue(null);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '10' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when the admin is outside the rule geo scope', async () => {
    MissionPricingRule.findByPk.mockResolvedValueOnce(makeRule());
    canAccessGeoResource.mockReturnValue(false);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '10' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects clearing the base price while keeping fixed_estimate active', async () => {
    const rule = makeRule({ pricingMode: 'fixed_estimate', basePrice: 500 });
    MissionPricingRule.findByPk.mockResolvedValueOnce(rule);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '10' }, body: { basePrice: null } };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(rule.save).not.toHaveBeenCalled();
  });

  test('updates the rule and tracks the author', async () => {
    const rule = makeRule();
    MissionPricingRule.findByPk.mockResolvedValueOnce(rule).mockResolvedValueOnce({ id: 10 });
    const req = { user: { id: 7, role: 'admin' }, params: { id: '10' }, body: { basePrice: 2000 } };
    const res = makeRes();

    await controller.update(req, res);

    expect(rule.basePrice).toBe(2000);
    expect(rule.updatedByUserId).toBe(7);
    expect(rule.save).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });
});

describe('missionPricingRule.controller.remove', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
  });

  test('returns 404 when the rule does not exist', async () => {
    MissionPricingRule.findByPk.mockResolvedValue(null);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '10' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when the admin is outside the rule geo scope', async () => {
    MissionPricingRule.findByPk.mockResolvedValue({ id: 10, save: jest.fn() });
    canAccessGeoResource.mockReturnValue(false);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '10' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('deactivates the rule rather than deleting it', async () => {
    const rule = { id: 10, isActive: true, save: jest.fn().mockResolvedValue(undefined) };
    MissionPricingRule.findByPk.mockResolvedValue(rule);
    const req = { user: { id: 7, role: 'admin' }, params: { id: '10' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(rule.isActive).toBe(false);
    expect(rule.updatedByUserId).toBe(7);
    expect(rule.save).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Règle désactivée' }));
  });
});
