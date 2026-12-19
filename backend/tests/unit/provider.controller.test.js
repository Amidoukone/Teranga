'use strict';

jest.mock('../../models', () => ({
  Provider: {
    findByPk: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  ProviderContract: {},
  ProviderLiveLocation: {},
  TradeCategory: {
    findAll: jest.fn(),
  },
  User: {
    findByPk: jest.fn(),
  },
  Vehicle: {
    findAll: jest.fn(),
  },
  Country: {},
  Region: {},
  Service: {
    count: jest.fn(),
  },
  Sequelize: {},
  sequelize: {
    transaction: jest.fn(async (fn) => fn({})),
  },
}));

jest.mock('../../src/utils/providerScope', () => ({
  canManageProvider: jest.fn(),
  getManageableProviderFilter: jest.fn(),
  isProviderInGeoScope: jest.fn(),
}));

jest.mock('../../src/utils/geoScope', () => ({
  isGlobalAdmin: jest.fn(),
  getCountryIdByIso: jest.fn(),
  getUserGeoScope: jest.fn(() => ({ countryId: null, regionId: null })),
}));

jest.mock('../../src/utils/pagination', () => ({
  getPagination: jest.fn(() => ({ limit: 20, offset: 0, page: 1 })),
}));

jest.mock('../../src/services/missionStatus.service', () => ({
  ACTIVE_STATUSES: ['ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS'],
}));

const { Provider, TradeCategory, User, Vehicle, Service } = require('../../models');
const { canManageProvider, isProviderInGeoScope } = require('../../src/utils/providerScope');
const { isGlobalAdmin, getCountryIdByIso } = require('../../src/utils/geoScope');
const controller = require('../../src/controllers/provider.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

function makeTradeCategory(overrides = {}) {
  return { id: 1, name: 'Mobilité', isActive: true, countryId: null, requiresCompany: false, ...overrides };
}

describe('provider.controller.create', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Provider.findOne.mockResolvedValue(null);
    TradeCategory.findAll.mockResolvedValue([makeTradeCategory({ id: 9 })]);
    Provider.create.mockResolvedValue({ id: 42, addTradeCategories: jest.fn().mockResolvedValue(undefined) });
    Provider.findByPk.mockResolvedValue({ id: 42 });
  });

  test('rejects a role that is neither provider nor admin', async () => {
    const req = { user: { id: 1, role: 'client' }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(Provider.findOne).not.toHaveBeenCalled();
  });

  test('rejects an admin request missing userId', async () => {
    const req = { user: { id: 1, role: 'admin' }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('userId requis') })
    );
  });

  test('rejects an admin request targeting an account without the provider role', async () => {
    User.findByPk.mockResolvedValue({ id: 5, role: 'client' });
    const req = { user: { id: 1, role: 'admin' }, body: { userId: 5 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects an admin whose geo scope does not cover the target country', async () => {
    User.findByPk.mockResolvedValue({ id: 5, role: 'provider' });
    isGlobalAdmin.mockReturnValue(false);
    isProviderInGeoScope.mockResolvedValue(false);
    const req = { user: { id: 1, role: 'admin' }, body: { userId: 5, countryCode: 'ML', tradeCategoryIds: [9] } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(Provider.create).not.toHaveBeenCalled();
  });

  test('rejects when a provider profile already exists for the account', async () => {
    Provider.findOne.mockResolvedValue({ id: 7 });
    const req = { user: { id: 1, role: 'provider' }, body: { tradeCategoryIds: [9] } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('rejects invalid or inactive trade category ids', async () => {
    TradeCategory.findAll.mockResolvedValue([makeTradeCategory({ id: 9 })]);
    const req = { user: { id: 1, role: 'provider' }, body: { tradeCategoryIds: [9, 10] } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('filières sont invalides') })
    );
    expect(Provider.create).not.toHaveBeenCalled();
  });

  test('rejects a trade category scoped to a different country than the provider', async () => {
    TradeCategory.findAll.mockResolvedValue([makeTradeCategory({ id: 9, countryId: 2, name: 'Taxi ML' })]);
    getCountryIdByIso.mockResolvedValue(1);
    const req = { user: { id: 1, role: 'provider' }, body: { tradeCategoryIds: [9], countryCode: 'SN' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('réservée à un autre pays') })
    );
  });

  test('rejects a company-only trade category for a non-company provider', async () => {
    TradeCategory.findAll.mockResolvedValue([makeTradeCategory({ id: 9, requiresCompany: true })]);
    const req = { user: { id: 1, role: 'provider' }, body: { tradeCategoryIds: [9], type: 'individual' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('company') })
    );
    expect(Provider.create).not.toHaveBeenCalled();
  });

  test('rejects a company provider missing the RCCM number', async () => {
    const req = { user: { id: 1, role: 'provider' }, body: { tradeCategoryIds: [9], type: 'company' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('RCCM') })
    );
    expect(Provider.create).not.toHaveBeenCalled();
  });

  test('creates a provider profile and attaches the requested trade categories', async () => {
    const created = { id: 42, addTradeCategories: jest.fn().mockResolvedValue(undefined) };
    Provider.create.mockResolvedValue(created);
    const req = {
      user: { id: 1, role: 'provider' },
      body: { tradeCategoryIds: [9], type: 'individual', displayFirstName: 'Awa', phoneNumber: '+221700000000', countryCode: 'SN' },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(Provider.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 1, displayFirstName: 'Awa' }));
    expect(created.addTradeCategories).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
  });
});

describe('provider.controller.updateStatus', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canManageProvider.mockResolvedValue(true);
  });

  function makeProvider(overrides = {}) {
    return {
      id: 5,
      status: 'pending',
      availabilityStatus: 'offline',
      tradeCategories: [],
      save: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    };
  }

  test('returns 404 when the provider does not exist', async () => {
    Provider.findByPk.mockResolvedValue(null);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '5' }, body: { status: 'probation' } };
    const res = makeRes();

    await controller.updateStatus(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when the requester cannot manage this provider', async () => {
    Provider.findByPk.mockResolvedValue(makeProvider());
    canManageProvider.mockResolvedValue(false);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '5' }, body: { status: 'probation' } };
    const res = makeRes();

    await controller.updateStatus(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects an invalid status transition', async () => {
    Provider.findByPk.mockResolvedValue(makeProvider({ status: 'pending' }));
    const req = { user: { id: 1, role: 'admin' }, params: { id: '5' }, body: { status: 'active' } };
    const res = makeRes();

    await controller.updateStatus(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('Transition invalide') })
    );
  });

  test('applies a valid transition for a provider outside the mobilite trade category', async () => {
    const provider = makeProvider({ status: 'pending', tradeCategories: [{ slug: 'demenagement' }] });
    Provider.findByPk.mockResolvedValue(provider);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '5' }, body: { status: 'probation' } };
    const res = makeRes();

    await controller.updateStatus(req, res);

    expect(provider.status).toBe('probation');
    expect(provider.save).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.not.objectContaining({ mobilityActivation: expect.anything() })
    );
  });

  test('activates a mobilite provider with a fully compliant driver and vehicle', async () => {
    const provider = makeProvider({
      status: 'probation',
      tradeCategories: [{ slug: 'mobilite' }],
      profilePhotoUrl: 'x',
      driverLicenseNumber: '123',
      driverLicenseDocumentUrl: 'x',
      driverLicenseVerified: true,
      driverLicenseExpiresAt: '2099-01-01',
      identityDocumentUrl: 'x',
      identityDocumentVerified: true,
      vehicles: [{ id: 1, vehicleType: 'car', status: 'active' }],
    });
    Provider.findByPk.mockResolvedValue(provider);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '5' }, body: { status: 'active' } };
    const res = makeRes();

    await controller.updateStatus(req, res);

    expect(provider.availabilityStatus).toBe('offline');
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        mobilityActivation: expect.objectContaining({ accountActive: true, dispatchReady: true }),
      })
    );
  });

  test('activates a mobilite provider but reports dispatchReady false when compliance is incomplete', async () => {
    const provider = makeProvider({ status: 'probation', tradeCategories: [{ slug: 'mobilite' }], vehicles: [] });
    Provider.findByPk.mockResolvedValue(provider);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '5' }, body: { status: 'active' } };
    const res = makeRes();

    await controller.updateStatus(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        mobilityActivation: expect.objectContaining({ accountActive: true, dispatchReady: false }),
      })
    );
  });
});

describe('provider.controller.updateMyAvailability', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Service.count.mockResolvedValue(0);
    Provider.update.mockResolvedValue([1]);
  });

  function makeProvider(overrides = {}) {
    const provider = {
      id: 5,
      status: 'active',
      availabilityStatus: 'offline',
      tradeCategories: [{ slug: 'mobilite' }],
      reload: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    };
    return provider;
  }

  test('returns 404 when the requester has no provider profile', async () => {
    Provider.findOne.mockResolvedValue(null);
    const req = { user: { id: 1 }, body: { availabilityStatus: 'offline' } };
    const res = makeRes();

    await controller.updateMyAvailability(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('refuses to change availability while a mobility service is active', async () => {
    Provider.findOne.mockResolvedValue(makeProvider());
    Service.count.mockResolvedValue(1);
    const req = { user: { id: 1 }, body: { availabilityStatus: 'offline' } };
    const res = makeRes();

    await controller.updateMyAvailability(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(Provider.update).not.toHaveBeenCalled();
  });

  test('rejects going available when the driver account is not active', async () => {
    Provider.findOne.mockResolvedValue(makeProvider({ status: 'probation' }));
    const req = { user: { id: 1 }, body: { availabilityStatus: 'available' } };
    const res = makeRes();

    await controller.updateMyAvailability(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Provider.update).not.toHaveBeenCalled();
  });

  test('rejects going available when driver/vehicle compliance is incomplete', async () => {
    Provider.findOne.mockResolvedValue(makeProvider());
    Vehicle.findAll.mockResolvedValue([]);
    const req = { user: { id: 1 }, body: { availabilityStatus: 'available' } };
    const res = makeRes();

    await controller.updateMyAvailability(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ complianceIssues: expect.any(Array) })
    );
    expect(Provider.update).not.toHaveBeenCalled();
  });

  test('allows a non-mobility provider to change availability without compliance checks', async () => {
    const provider = makeProvider({ tradeCategories: [{ slug: 'demenagement' }], status: 'pending' });
    Provider.findOne.mockResolvedValue(provider);
    const req = { user: { id: 1 }, body: { availabilityStatus: 'available' } };
    const res = makeRes();

    await controller.updateMyAvailability(req, res);

    expect(Provider.update).toHaveBeenCalled();
    expect(Vehicle.findAll).not.toHaveBeenCalled();
  });

  test('sets availability to available with a compliant driver and vehicle', async () => {
    const provider = makeProvider({
      profilePhotoUrl: 'x',
      driverLicenseNumber: '123',
      driverLicenseDocumentUrl: 'x',
      driverLicenseVerified: true,
      driverLicenseExpiresAt: '2099-01-01',
      identityDocumentUrl: 'x',
      identityDocumentVerified: true,
    });
    Provider.findOne.mockResolvedValue(provider);
    Vehicle.findAll.mockResolvedValue([{ id: 1, vehicleType: 'car', status: 'active', updatedAt: new Date() }]);
    const req = { user: { id: 1 }, body: { availabilityStatus: 'available' } };
    const res = makeRes();

    await controller.updateMyAvailability(req, res);

    expect(Provider.update).toHaveBeenCalledWith(
      { availabilityStatus: 'available' },
      expect.objectContaining({ where: expect.objectContaining({ id: 5 }) })
    );
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ provider }));
  });

  test('returns 409 when another request changed availability concurrently', async () => {
    const provider = makeProvider({ tradeCategories: [{ slug: 'demenagement' }], status: 'pending' });
    provider.reload.mockImplementation(async () => {
      provider.availabilityStatus = 'busy';
    });
    Provider.findOne.mockResolvedValue(provider);
    Provider.update.mockResolvedValue([0]);
    const req = { user: { id: 1 }, body: { availabilityStatus: 'available' } };
    const res = makeRes();

    await controller.updateMyAvailability(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });
});
