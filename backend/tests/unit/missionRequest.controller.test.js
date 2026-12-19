'use strict';

jest.mock('bcrypt', () => ({ compare: jest.fn() }));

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
  reverseGeocode: jest.fn(),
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

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

jest.mock('../../src/controllers/auth.controller', () => ({
  signAccess: jest.fn(() => 'access-token'),
  issueRefreshToken: jest.fn().mockResolvedValue({ rawToken: 'refresh-token', maxAge: 123 }),
  issueCsrfToken: jest.fn(() => 'csrf-token'),
  setAuthCookies: jest.fn(),
  toAuthUser: jest.fn((user) => ({ id: user.id, role: user.role })),
  countryHasActiveMaster: jest.fn().mockResolvedValue(true),
  resolveGeoScope: jest.fn(),
  rotateRecoveryCodes: jest.fn().mockResolvedValue([]),
  parseDurationToMs: jest.fn(() => 900000),
  ACCESS_EXPIRES: '15m',
  createClientUser: jest.fn(),
}));

const bcrypt = require('bcrypt');
const { Service, User, TradeCategory } = require('../../models');
const { geocodeAddress, reverseGeocode } = require('../../src/services/geocoding.service');
const { estimateMission } = require('../../src/services/priceEstimate.service');
const { isServiceAvailable } = require('../../src/services/localCatalog.service');
const { resolveMissionGeoScope } = require('../../src/utils/resolveMissionGeoScope');
const { countryHasActiveMaster, resolveGeoScope, createClientUser } = require('../../src/controllers/auth.controller');
const controller = require('../../src/controllers/missionRequest.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

describe('missionRequest.controller.reverseGeocodeLocation', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects out-of-range coordinates', async () => {
    const req = { query: { latitude: '95', longitude: '0' } };
    const res = makeRes();

    await controller.reverseGeocodeLocation(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(reverseGeocode).not.toHaveBeenCalled();
  });

  test('returns the reverse-geocoded address for valid coordinates', async () => {
    reverseGeocode.mockResolvedValue('Dakar, Sénégal');
    const req = { query: { latitude: '14.7', longitude: '-17.4' } };
    const res = makeRes();

    await controller.reverseGeocodeLocation(req, res);

    expect(res.json).toHaveBeenCalledWith({ address: 'Dakar, Sénégal' });
  });
});

describe('missionRequest.controller.estimate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resolveMissionGeoScope.mockResolvedValue({ countryId: 1, regionId: null });
    isServiceAvailable.mockResolvedValue(true);
    estimateMission.mockResolvedValue({ basePrice: 1000, currency: 'XOF' });
  });

  test('rejects an invalid or inactive trade category', async () => {
    TradeCategory.findOne.mockResolvedValue(null);
    const req = { body: { tradeCategoryId: 99 } };
    const res = makeRes();

    await controller.estimate(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('requires both pickup and destination on the map for a mobilite estimate', async () => {
    TradeCategory.findOne.mockResolvedValue({ id: 1, slug: 'mobilite' });
    const req = { body: { tradeCategoryId: 1 } };
    const res = makeRes();

    await controller.estimate(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('carte') })
    );
  });

  test('rejects when the resolved geo scope does not match the requested country', async () => {
    TradeCategory.findOne.mockResolvedValue({ id: 1, slug: 'depannage' });
    resolveMissionGeoScope.mockResolvedValue({ countryId: 2, regionId: null });
    const req = { body: { tradeCategoryId: 1, countryId: 1, address: 'Abidjan' } };
    const res = makeRes();

    await controller.estimate(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('pays choisi') })
    );
  });

  test('rejects when the service is not available in the resolved scope', async () => {
    TradeCategory.findOne.mockResolvedValue({ id: 1, slug: 'depannage' });
    isServiceAvailable.mockResolvedValue(false);
    const req = { body: { tradeCategoryId: 1, address: 'Abidjan' } };
    const res = makeRes();

    await controller.estimate(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('returns the estimate with pickup and destination for a valid request', async () => {
    TradeCategory.findOne.mockResolvedValue({ id: 1, slug: 'depannage' });
    const req = { body: { tradeCategoryId: 1, latitude: '5.3', longitude: '-4.0' } };
    const res = makeRes();

    await controller.estimate(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        estimate: expect.objectContaining({ basePrice: 1000 }),
        destination: expect.objectContaining({ latitude: 5.3, longitude: -4.0 }),
      })
    );
  });
});

describe('missionRequest.controller.create', () => {
  function existingClient(overrides = {}) {
    return {
      id: 7,
      role: 'client',
      phone: '+2250700000000',
      passwordHash: 'hash',
      countryId: 1,
      regionId: null,
      firstName: 'Awa',
      language: 'fr',
      ...overrides,
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    resolveMissionGeoScope.mockResolvedValue({ countryId: 1, regionId: null });
    isServiceAvailable.mockResolvedValue(true);
    estimateMission.mockResolvedValue({ basePrice: 5000, currency: 'XOF' });
    Service.create.mockResolvedValue({ id: 55 });
    Service.findByPk.mockResolvedValue({ id: 55 });
  });

  test('rejects an invalid phone number', async () => {
    const req = { body: { phone: '123', title: 'Course' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(User.findOne).not.toHaveBeenCalled();
  });

  test('rejects an invalid or inactive trade category for a trade_category request', async () => {
    TradeCategory.findOne.mockResolvedValue(null);
    const req = {
      body: { phone: '+2250700000000', title: 'Course', requestKind: 'trade_category', tradeCategoryId: 99 },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects a mobilite/livraison request missing pickup or destination', async () => {
    TradeCategory.findOne.mockResolvedValue({ id: 1, slug: 'mobilite' });
    const req = {
      body: {
        phone: '+2250700000000',
        title: 'Course',
        requestKind: 'trade_category',
        tradeCategoryId: 1,
      },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('obligatoires') })
    );
    expect(User.findOne).not.toHaveBeenCalled();
  });

  test('rejects a phone already tied to a non-client account', async () => {
    User.findOne.mockResolvedValue({ id: 3, role: 'agent' });
    const req = { body: { phone: '+2250700000000', title: 'Course' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('requires a PIN when the phone already has a client account', async () => {
    User.findOne.mockResolvedValue(existingClient());
    const req = { body: { phone: '+2250700000000', title: 'Course' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'PIN_REQUIRED' }));
  });

  test('rejects an incorrect PIN for an existing account without logging in silently', async () => {
    User.findOne.mockResolvedValue(existingClient());
    bcrypt.compare.mockResolvedValue(false);
    const req = { body: { phone: '+2250700000000', title: 'Course', pin: '000000' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(Service.create).not.toHaveBeenCalled();
  });

  test('rejects a new account when the geo scope cannot be resolved', async () => {
    User.findOne.mockResolvedValue(null);
    resolveGeoScope.mockResolvedValue({ error: 'Pays invalide' });
    const req = { body: { phone: '+2250799999999', title: 'Course', countryId: 999 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects a new account in a country without an active master', async () => {
    User.findOne.mockResolvedValue(null);
    resolveGeoScope.mockResolvedValue({ countryId: 2 });
    countryHasActiveMaster.mockResolvedValue(false);
    const req = { body: { phone: '+2250799999999', title: 'Course', countryId: 2 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('pas disponibles') })
    );
    expect(createClientUser).not.toHaveBeenCalled();
  });

  test('rejects an unresolvable destination address', async () => {
    User.findOne.mockResolvedValue(existingClient());
    bcrypt.compare.mockResolvedValue(true);
    geocodeAddress.mockResolvedValue(null);
    const req = { body: { phone: '+2250700000000', title: 'Course', pin: '1234', address: 'Adresse inconnue' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('Adresse introuvable') })
    );
  });

  test('rejects when the service is not available in the resolved scope', async () => {
    User.findOne.mockResolvedValue(existingClient());
    bcrypt.compare.mockResolvedValue(true);
    isServiceAvailable.mockResolvedValue(false);
    const req = {
      body: { phone: '+2250700000000', title: 'Course', pin: '1234', latitude: '5.3', longitude: '-4.0' },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(Service.create).not.toHaveBeenCalled();
  });

  test('returns 409 without leaking internals on a concurrent duplicate-phone race', async () => {
    User.findOne.mockResolvedValue(null);
    resolveGeoScope.mockResolvedValue({ countryId: 1 });
    countryHasActiveMaster.mockResolvedValue(true);
    createClientUser.mockRejectedValue(
      Object.assign(new Error('Duplicate'), { name: 'SequelizeUniqueConstraintError' })
    );
    const req = {
      body: {
        phone: '+2250799999999',
        title: 'Course',
        countryId: 1,
        latitude: '5.3',
        longitude: '-4.0',
      },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'PHONE_JUST_REGISTERED' }));
  });

  test('creates the service for an existing client with a valid PIN and sets auth cookies', async () => {
    const user = existingClient();
    User.findOne.mockResolvedValue(user);
    bcrypt.compare.mockResolvedValue(true);
    const req = {
      body: {
        phone: '+2250700000000',
        title: 'Course test',
        pin: '1234',
        serviceType: 'demenagement',
        latitude: '5.3',
        longitude: '-4.0',
      },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(Service.create).toHaveBeenCalledWith(
      expect.objectContaining({ clientId: user.id, contactPhone: '+2250700000000' })
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Demande envoyée', token: 'access-token' })
    );
  });
});
