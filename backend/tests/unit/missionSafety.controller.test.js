'use strict';

jest.mock('../../models', () => ({
  ExecutorLocation: {
    findOne: jest.fn(),
  },
  MissionRating: {
    create: jest.fn(),
    findOne: jest.fn(),
  },
  MissionShareToken: {
    update: jest.fn(),
  },
  Provider: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    update: jest.fn(),
  },
  Service: {
    findByPk: jest.fn(),
  },
  TradeCategory: {
    findByPk: jest.fn(),
  },
  Vehicle: {
    findByPk: jest.fn(),
  },
  sequelize: {
    transaction: jest.fn(async (fn) => fn({})),
  },
}));

jest.mock('../../src/services/missionStatus.service', () => ({
  transitionMissionStatus: jest.fn(),
}));

jest.mock('../../src/services/serviceNotification.service', () => ({
  notifyServiceStatusUpdate: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../src/services/providerBadge.service', () => ({
  recalcProviderBadge: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../src/services/missionSafety.service', () => ({
  createMissionShareToken: jest.fn(),
  findValidMissionShareToken: jest.fn(),
  getMissionStartCode: jest.fn(),
  isStartCodeValid: jest.fn(),
  resolveAssistancePhone: jest.fn(),
  serializeOptionalPosition: jest.fn(),
}));

jest.mock('../../src/utils/geoScope', () => ({
  canAccessGeoResource: jest.fn(() => true),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { ExecutorLocation, MissionRating, MissionShareToken, Provider, Service, TradeCategory, Vehicle } =
  require('../../models');
const { transitionMissionStatus } = require('../../src/services/missionStatus.service');
const {
  createMissionShareToken,
  findValidMissionShareToken,
  isStartCodeValid,
  resolveAssistancePhone,
  serializeOptionalPosition,
} = require('../../src/services/missionSafety.service');
const { canAccessGeoResource } = require('../../src/utils/geoScope');
const controller = require('../../src/controllers/missionSafety.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn(), send: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

function makeMobilityService(overrides = {}) {
  return {
    id: 10,
    clientId: 7,
    providerId: 3,
    tradeCategoryId: 1,
    missionStatus: 'ON_SITE',
    startAuthorizedAt: null,
    parentServiceId: null,
    ...overrides,
  };
}

describe('missionSafety.controller.verifyStartCode', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    TradeCategory.findByPk.mockResolvedValue({ slug: 'mobilite' });
  });

  test('returns 404 when the mission does not exist', async () => {
    Service.findByPk.mockResolvedValue(null);
    const req = { params: { id: '10' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.verifyStartCode(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects a mission that is not a mobilite ride', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService());
    TradeCategory.findByPk.mockResolvedValue({ slug: 'livraison' });
    const req = { params: { id: '10' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.verifyStartCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects a provider who does not own this ride', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ providerId: 3 }));
    Provider.findOne.mockResolvedValue({ id: 99 });
    const req = { params: { id: '10' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.verifyStartCode(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects verification before the driver has arrived on site', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ providerId: 3, missionStatus: 'EN_ROUTE' }));
    Provider.findOne.mockResolvedValue({ id: 3 });
    const req = { params: { id: '10' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.verifyStartCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects when the ride has already been authorized to start', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ providerId: 3, startAuthorizedAt: new Date() }));
    Provider.findOne.mockResolvedValue({ id: 3 });
    const req = { params: { id: '10' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.verifyStartCode(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('rejects an incorrect start code', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ providerId: 3 }));
    Provider.findOne.mockResolvedValue({ id: 3 });
    isStartCodeValid.mockReturnValue(false);
    const req = { params: { id: '10' }, user: { id: 1 }, body: { code: '0000' } };
    const res = makeRes();

    await controller.verifyStartCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(transitionMissionStatus).not.toHaveBeenCalled();
  });

  test('transitions the mission to IN_PROGRESS with a correct code', async () => {
    const service = makeMobilityService({ providerId: 3 });
    Service.findByPk.mockResolvedValue(service);
    Provider.findOne.mockResolvedValue({ id: 3 });
    isStartCodeValid.mockReturnValue(true);
    transitionMissionStatus.mockResolvedValue({ ...service, status: 'IN_PROGRESS' });
    const req = { params: { id: '10' }, user: { id: 1 }, body: { code: '1234' } };
    const res = makeRes();

    await controller.verifyStartCode(req, res);

    expect(transitionMissionStatus).toHaveBeenCalledWith(
      expect.objectContaining({ toStatus: 'IN_PROGRESS', actorType: 'provider' })
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });
});

describe('missionSafety.controller.overrideStart', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    TradeCategory.findByPk.mockResolvedValue({ slug: 'mobilite' });
    canAccessGeoResource.mockReturnValue(true);
  });

  test('returns 403 when the admin is outside the mission geo scope', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService());
    canAccessGeoResource.mockReturnValue(false);
    const req = { params: { id: '10' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.overrideStart(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects an override before the driver has arrived on site', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ missionStatus: 'EN_ROUTE' }));
    const req = { params: { id: '10' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.overrideStart(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects an override when no driver is assigned', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ providerId: null }));
    const req = { params: { id: '10' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.overrideStart(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('authorizes the start and records the admin override reason', async () => {
    const service = makeMobilityService();
    Service.findByPk.mockResolvedValue(service);
    transitionMissionStatus.mockResolvedValue({ ...service, status: 'IN_PROGRESS' });
    const req = { params: { id: '10' }, user: { id: 1 }, body: { reason: 'Client injoignable' } };
    const res = makeRes();

    await controller.overrideStart(req, res);

    expect(transitionMissionStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        toStatus: 'IN_PROGRESS',
        actorType: 'admin',
        extraFields: expect.objectContaining({ startOverrideReason: 'Client injoignable' }),
      })
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });
});

describe('missionSafety.controller.createShare', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns 404 when the mission does not exist', async () => {
    Service.findByPk.mockResolvedValue(null);
    const req = { params: { id: '10' }, user: { id: 7 }, body: {} };
    const res = makeRes();

    await controller.createShare(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects a client who does not own the mission', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ clientId: 999 }));
    const req = { params: { id: '10' }, user: { id: 7 }, body: {} };
    const res = makeRes();

    await controller.createShare(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects sharing a sub-mission', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ parentServiceId: 1 }));
    const req = { params: { id: '10' }, user: { id: 7 }, body: {} };
    const res = makeRes();

    await controller.createShare(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('creates a share token for the owning client', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService());
    createMissionShareToken.mockResolvedValue({ token: 'tok123', record: { expiresAt: '2026-01-01' } });
    const req = { params: { id: '10' }, user: { id: 7 }, body: { ttlHours: 6 } };
    const res = makeRes();

    await controller.createShare(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ token: 'tok123', path: '/ride-share/tok123', expiresAt: '2026-01-01' })
    );
  });
});

describe('missionSafety.controller.revokeShare', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns 404 when the mission does not exist', async () => {
    Service.findByPk.mockResolvedValue(null);
    const req = { params: { id: '10' }, user: { id: 7 } };
    const res = makeRes();

    await controller.revokeShare(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects a client who does not own the mission', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ clientId: 999 }));
    const req = { params: { id: '10' }, user: { id: 7 } };
    const res = makeRes();

    await controller.revokeShare(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('revokes every active share token for the mission', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService());
    const req = { params: { id: '10' }, user: { id: 7 } };
    const res = makeRes();

    await controller.revokeShare(req, res);

    expect(MissionShareToken.update).toHaveBeenCalledWith(
      { revokedAt: expect.any(Date) },
      { where: { serviceId: 10, revokedAt: null } }
    );
    expect(res.status).toHaveBeenCalledWith(204);
  });
});

describe('missionSafety.controller.getShared', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    TradeCategory.findByPk.mockResolvedValue({ slug: 'mobilite' });
    Provider.findByPk.mockResolvedValue(null);
    Vehicle.findByPk.mockResolvedValue(null);
    ExecutorLocation.findOne.mockResolvedValue(null);
    resolveAssistancePhone.mockResolvedValue(null);
    serializeOptionalPosition.mockReturnValue(null);
  });

  test('returns 404 for an invalid or expired token', async () => {
    findValidMissionShareToken.mockResolvedValue(null);
    const req = { params: { token: 'bad' } };
    const res = makeRes();

    await controller.getShared(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 404 when the shared mission is a sub-mission', async () => {
    findValidMissionShareToken.mockResolvedValue({ serviceId: 10, update: jest.fn(), expiresAt: '2026-01-01' });
    Service.findByPk.mockResolvedValue(makeMobilityService({ parentServiceId: 1 }));
    const req = { params: { token: 'tok' } };
    const res = makeRes();

    await controller.getShared(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns the public tracking view for a valid share token', async () => {
    const share = { serviceId: 10, update: jest.fn().mockResolvedValue(undefined), expiresAt: '2026-01-01' };
    findValidMissionShareToken.mockResolvedValue(share);
    Service.findByPk.mockResolvedValue(makeMobilityService({ title: 'Course Dakar' }));
    const req = { params: { token: 'tok' } };
    const res = makeRes();

    await controller.getShared(req, res);

    expect(share.update).toHaveBeenCalledWith({ lastAccessedAt: expect.any(Date) });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ mission: expect.objectContaining({ id: 10, title: 'Course Dakar' }) })
    );
  });
});

describe('missionSafety.controller.createRating', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    MissionRating.findOne.mockResolvedValue({ average: 4.5 });
  });

  test('returns 404 when the mission does not exist', async () => {
    Service.findByPk.mockResolvedValue(null);
    const req = { params: { id: '10' }, user: { id: 7 }, body: {} };
    const res = makeRes();

    await controller.createRating(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects a client who does not own the mission', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ clientId: 999, missionStatus: 'COMPLETED' }));
    const req = { params: { id: '10' }, user: { id: 7 }, body: {} };
    const res = makeRes();

    await controller.createRating(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects rating a mission with no assigned provider', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ providerId: null, missionStatus: 'COMPLETED' }));
    const req = { params: { id: '10' }, user: { id: 7 }, body: { score: 5 } };
    const res = makeRes();

    await controller.createRating(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects rating a mission that is not yet in a rateable status', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ missionStatus: 'IN_PROGRESS' }));
    const req = { params: { id: '10' }, user: { id: 7 }, body: { score: 5 } };
    const res = makeRes();

    await controller.createRating(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 409 when the mission has already been rated', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ missionStatus: 'COMPLETED' }));
    MissionRating.create.mockRejectedValue(
      Object.assign(new Error('dup'), { name: 'SequelizeUniqueConstraintError' })
    );
    const req = { params: { id: '10' }, user: { id: 7 }, body: { score: 5 } };
    const res = makeRes();

    await controller.createRating(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('creates the rating and recomputes the provider average', async () => {
    Service.findByPk.mockResolvedValue(makeMobilityService({ missionStatus: 'COMPLETED' }));
    MissionRating.create.mockResolvedValue({ id: 1, score: 5 });
    const req = { params: { id: '10' }, user: { id: 7 }, body: { score: 5, comment: 'Top' } };
    const res = makeRes();

    await controller.createRating(req, res);

    expect(Provider.update).toHaveBeenCalledWith(
      { averageRating: '4.50' },
      expect.objectContaining({ where: { id: 3 } })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });
});
