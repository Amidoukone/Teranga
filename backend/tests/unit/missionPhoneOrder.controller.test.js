'use strict';

jest.mock('../../models', () => ({
  Service: {
    create: jest.fn(),
    findByPk: jest.fn(),
  },
  User: {
    findOne: jest.fn(),
  },
  Property: {},
  TradeCategory: {
    findOne: jest.fn(),
  },
}));

jest.mock('../../src/services/serviceNotification.service', () => ({
  notifyServiceCreated: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../src/services/geocoding.service', () => ({
  geocodeAddress: jest.fn(),
}));

jest.mock('../../src/services/priceEstimate.service', () => ({
  estimateMission: jest.fn(),
}));

jest.mock('../../src/services/localCatalog.service', () => ({
  isServiceAvailable: jest.fn(),
}));

jest.mock('../../src/services/missionSafety.service', () => ({
  getMissionStartCode: jest.fn(() => 'START-CODE'),
}));

jest.mock('../../src/utils/resolveMissionGeoScope', () => ({
  resolveMissionGeoScope: jest.fn(),
}));

jest.mock('../../src/utils/deliveryDetails', () => ({
  resolveDeliveryDetails: jest.fn(() => ({})),
}));

jest.mock('../../src/utils/geoScope', () => ({
  isGlobalAdmin: jest.fn(),
  canAccessGeoResource: jest.fn(() => true),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

jest.mock('../../src/controllers/auth.controller', () => ({
  resolveGeoScope: jest.fn(),
  countryHasActiveMaster: jest.fn().mockResolvedValue(true),
  rotateRecoveryCodes: jest.fn().mockResolvedValue([]),
  createClientUser: jest.fn(),
}));

jest.mock('../../src/controllers/mission.controller', () => ({
  PICKUP_REQUIRED_SLUGS: ['livraison', 'mobilite'],
}));

const { Service, User, TradeCategory } = require('../../models');
const { geocodeAddress } = require('../../src/services/geocoding.service');
const { estimateMission } = require('../../src/services/priceEstimate.service');
const { isServiceAvailable } = require('../../src/services/localCatalog.service');
const { resolveMissionGeoScope } = require('../../src/utils/resolveMissionGeoScope');
const { isGlobalAdmin, canAccessGeoResource } = require('../../src/utils/geoScope');
const { resolveGeoScope, countryHasActiveMaster, createClientUser } = require('../../src/controllers/auth.controller');
const controller = require('../../src/controllers/missionPhoneOrder.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

function existingClient(overrides = {}) {
  return {
    id: 7,
    role: 'client',
    phone: '+2250700000000',
    countryId: 1,
    regionId: null,
    firstName: 'Awa',
    ...overrides,
  };
}

describe('missionPhoneOrder.controller.create', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isGlobalAdmin.mockReturnValue(true);
    canAccessGeoResource.mockReturnValue(true);
    resolveMissionGeoScope.mockResolvedValue({ countryId: 1, regionId: null });
    isServiceAvailable.mockResolvedValue(true);
    estimateMission.mockResolvedValue({ basePrice: 5000, currency: 'XOF' });
    Service.create.mockResolvedValue({ id: 55 });
    Service.findByPk.mockResolvedValue({ id: 55 });
  });

  test('rejects an invalid phone number', async () => {
    const req = { user: { id: 1, role: 'admin' }, body: { phone: '123', title: 'Course' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(User.findOne).not.toHaveBeenCalled();
  });

  test('rejects a scoped master operating outside their own country', async () => {
    isGlobalAdmin.mockReturnValue(false);
    const req = {
      user: { id: 1, role: 'admin', countryId: 2 },
      body: { phone: '+2250700000000', title: 'Course', countryId: 5 },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(User.findOne).not.toHaveBeenCalled();
  });

  test('rejects an invalid or inactive trade category', async () => {
    TradeCategory.findOne.mockResolvedValue(null);
    const req = {
      user: { id: 1, role: 'admin' },
      body: { phone: '+2250700000000', title: 'Course', requestKind: 'trade_category', tradeCategoryId: 99 },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects a mobilite/livraison order missing pickup or destination', async () => {
    TradeCategory.findOne.mockResolvedValue({ id: 1, slug: 'mobilite' });
    const req = {
      user: { id: 1, role: 'admin' },
      body: { phone: '+2250700000000', title: 'Course', requestKind: 'trade_category', tradeCategoryId: 1 },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('obligatoires') })
    );
  });

  test('rejects a phone already tied to a non-client account', async () => {
    User.findOne.mockResolvedValue({ id: 3, role: 'provider' });
    const req = { user: { id: 1, role: 'admin' }, body: { phone: '+2250700000000', title: 'Course' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('does not require a PIN for an existing client account (operator-trusted channel)', async () => {
    User.findOne.mockResolvedValue(existingClient());
    const req = {
      user: { id: 1, role: 'admin' },
      body: { phone: '+2250700000000', title: 'Course', latitude: '5.3', longitude: '-4.0' },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).not.toHaveBeenCalledWith(401);
    expect(Service.create).toHaveBeenCalled();
  });

  test('rejects a new account when the geo scope cannot be resolved', async () => {
    User.findOne.mockResolvedValue(null);
    resolveGeoScope.mockResolvedValue({ error: 'Pays invalide' });
    const req = { user: { id: 1, role: 'admin' }, body: { phone: '+2250799999999', title: 'Course', countryId: 1 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects a new account in a country without an active master', async () => {
    User.findOne.mockResolvedValue(null);
    resolveGeoScope.mockResolvedValue({ countryId: 2 });
    countryHasActiveMaster.mockResolvedValue(false);
    const req = { user: { id: 1, role: 'admin' }, body: { phone: '+2250799999999', title: 'Course', countryId: 2 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(createClientUser).not.toHaveBeenCalled();
  });

  test('rejects an unresolvable destination address', async () => {
    User.findOne.mockResolvedValue(existingClient());
    geocodeAddress.mockResolvedValue(null);
    const req = { user: { id: 1, role: 'admin' }, body: { phone: '+2250700000000', title: 'Course', address: 'Adresse inconnue' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('Adresse introuvable') })
    );
  });

  test('rejects when the resolved scope does not match the requested country', async () => {
    User.findOne.mockResolvedValue(existingClient());
    resolveMissionGeoScope.mockResolvedValue({ countryId: 9, regionId: null });
    const req = {
      user: { id: 1, role: 'admin' },
      body: { phone: '+2250700000000', title: 'Course', countryId: 1, latitude: '5.3', longitude: '-4.0' },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('pays choisi') })
    );
  });

  test('rejects an operator acting outside their own geo resource scope', async () => {
    User.findOne.mockResolvedValue(existingClient());
    canAccessGeoResource.mockReturnValue(false);
    const req = {
      user: { id: 1, role: 'admin' },
      body: { phone: '+2250700000000', title: 'Course', latitude: '5.3', longitude: '-4.0' },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(Service.create).not.toHaveBeenCalled();
  });

  test('rejects when the service is not available in the resolved scope', async () => {
    User.findOne.mockResolvedValue(existingClient());
    isServiceAvailable.mockResolvedValue(false);
    const req = {
      user: { id: 1, role: 'admin' },
      body: { phone: '+2250700000000', title: 'Course', latitude: '5.3', longitude: '-4.0' },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(Service.create).not.toHaveBeenCalled();
  });

  test('registers the mission for an existing client without opening a client session', async () => {
    const user = existingClient();
    User.findOne.mockResolvedValue(user);
    const req = {
      user: { id: 42, role: 'admin' },
      body: {
        phone: '+2250700000000',
        title: 'Course test',
        serviceType: 'demenagement',
        latitude: '5.3',
        longitude: '-4.0',
      },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(Service.create).toHaveBeenCalledWith(
      expect.objectContaining({ clientId: user.id, createdById: 42, contactPhone: '+2250700000000' })
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Course enregistrée', isNewAccount: false })
    );
  });

  test('creates a new account inline and returns the generated PIN to the operator', async () => {
    User.findOne.mockResolvedValue(null);
    resolveGeoScope.mockResolvedValue({ countryId: 1 });
    countryHasActiveMaster.mockResolvedValue(true);
    createClientUser.mockResolvedValue({ user: { id: 88, firstName: 'Fatou', countryId: 1, regionId: null } });
    const req = {
      user: { id: 42, role: 'admin' },
      body: {
        phone: '+2250799999999',
        title: 'Course test',
        firstName: 'Fatou',
        countryId: 1,
        serviceType: 'demenagement',
        latitude: '5.3',
        longitude: '-4.0',
      },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ isNewAccount: true, generatedPin: expect.any(String) })
    );
  });
});
