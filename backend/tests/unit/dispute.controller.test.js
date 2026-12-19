'use strict';

jest.mock('../../models', () => ({
  Service: {
    findByPk: jest.fn(),
  },
  MissionDispute: {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
  },
  Provider: {
    increment: jest.fn().mockResolvedValue(undefined),
  },
  sequelize: {
    transaction: jest.fn(async (fn) => fn({})),
  },
}));

jest.mock('../../src/services/missionStatus.service', () => ({
  transitionMissionStatus: jest.fn(),
}));

jest.mock('../../src/utils/geoScope', () => ({
  canAccessGeoResource: jest.fn(() => true),
}));

jest.mock('../../src/services/notification.service', () => ({
  getAdminRecipientIds: jest.fn().mockResolvedValue([]),
}));

jest.mock('../../src/services/activity.service', () => ({
  emitEvent: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../src/services/providerBadge.service', () => ({
  recalcProviderBadge: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { Service, MissionDispute, Provider } = require('../../models');
const { transitionMissionStatus } = require('../../src/services/missionStatus.service');
const { canAccessGeoResource } = require('../../src/utils/geoScope');
const { getAdminRecipientIds } = require('../../src/services/notification.service');
const { emitEvent } = require('../../src/services/activity.service');
const { recalcProviderBadge } = require('../../src/services/providerBadge.service');
const controller = require('../../src/controllers/dispute.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

function makeService(overrides = {}) {
  return {
    id: 10,
    clientId: 7,
    providerId: 3,
    countryId: 1,
    regionId: null,
    missionStatus: 'COMPLETED',
    ...overrides,
  };
}

describe('dispute.controller.list', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
  });

  test('defaults to active disputes (open/investigating) when no status is given', async () => {
    MissionDispute.findAll.mockResolvedValue([]);
    const req = { query: {}, user: { role: 'admin' } };
    const res = makeRes();

    await controller.list(req, res);

    expect(MissionDispute.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: { [require('sequelize').Op.in]: ['open', 'investigating'] } } })
    );
  });

  test('rejects an invalid serviceId filter', async () => {
    const req = { query: { serviceId: 'abc' }, user: { role: 'admin' } };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(MissionDispute.findAll).not.toHaveBeenCalled();
  });

  test('filters out disputes whose mission is outside the admin geo scope', async () => {
    const inScope = { service: makeService({ id: 1 }) };
    const outOfScope = { service: makeService({ id: 2 }) };
    MissionDispute.findAll.mockResolvedValue([inScope, outOfScope]);
    canAccessGeoResource.mockImplementation((service) => service.id === 1);
    const req = { query: {}, user: { role: 'admin' } };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.json).toHaveBeenCalledWith({ disputes: [inScope] });
  });
});

describe('dispute.controller.create', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    MissionDispute.create.mockResolvedValue({ id: 99, openedBy: 7 });
  });

  test('returns 404 when the mission does not exist', async () => {
    Service.findByPk.mockResolvedValue(null);
    const req = { params: { id: '10' }, user: { id: 7 }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects a client who does not own the mission', async () => {
    Service.findByPk.mockResolvedValue(makeService({ clientId: 999 }));
    const req = { params: { id: '10' }, user: { id: 7 }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects opening a dispute on a mission that is not COMPLETED', async () => {
    Service.findByPk.mockResolvedValue(makeService({ missionStatus: 'IN_PROGRESS' }));
    const req = { params: { id: '10' }, user: { id: 7 }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(transitionMissionStatus).not.toHaveBeenCalled();
  });

  test('opens the dispute, transitions the mission, and notifies the client and masters', async () => {
    const service = makeService();
    Service.findByPk.mockResolvedValue(service);
    transitionMissionStatus.mockResolvedValue({ ...service, status: 'DISPUTED' });
    getAdminRecipientIds.mockResolvedValue([101, 102]);
    const req = {
      params: { id: '10' },
      user: { id: 7 },
      body: { reason: 'colis_abime', description: 'Le colis est arrivé cassé' },
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(transitionMissionStatus).toHaveBeenCalledWith(
      expect.objectContaining({ toStatus: 'DISPUTED', actorType: 'client' })
    );
    expect(MissionDispute.create).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: 10, openedBy: 7, reason: 'colis_abime' }),
      expect.anything()
    );
    expect(emitEvent).toHaveBeenCalledWith(expect.objectContaining({ action: 'dispute_opened', recipients: [7] }));
    expect(emitEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'dispute_opened', recipients: [101, 102] })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('still returns 201 when the acknowledgment notification fails', async () => {
    const service = makeService();
    Service.findByPk.mockResolvedValue(service);
    transitionMissionStatus.mockResolvedValue({ ...service, status: 'DISPUTED' });
    emitEvent.mockRejectedValueOnce(new Error('notif down'));
    const req = { params: { id: '10' }, user: { id: 7 }, body: { reason: 'x', description: 'y' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
  });
});

describe('dispute.controller.update', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
  });

  function makeDispute(overrides = {}) {
    return {
      id: 5,
      status: 'open',
      openedBy: 7,
      firstContactAt: null,
      update: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    };
  }

  test('returns 404 when the mission does not exist', async () => {
    Service.findByPk.mockResolvedValue(null);
    const req = { params: { id: '10', disputeId: '5' }, user: { id: 1, role: 'admin' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when the admin is outside the mission geo scope', async () => {
    Service.findByPk.mockResolvedValue(makeService());
    canAccessGeoResource.mockReturnValue(false);
    const req = { params: { id: '10', disputeId: '5' }, user: { id: 1, role: 'admin' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('returns 404 when the dispute does not exist for this mission', async () => {
    Service.findByPk.mockResolvedValue(makeService());
    MissionDispute.findOne.mockResolvedValue(null);
    const req = { params: { id: '10', disputeId: '5' }, user: { id: 1, role: 'admin' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects updating an already-resolved dispute', async () => {
    Service.findByPk.mockResolvedValue(makeService());
    MissionDispute.findOne.mockResolvedValue(makeDispute({ status: 'resolved' }));
    const req = { params: { id: '10', disputeId: '5' }, user: { id: 1, role: 'admin' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('marks the first contact without resolving or transitioning the mission', async () => {
    Service.findByPk.mockResolvedValue(makeService());
    const dispute = makeDispute();
    MissionDispute.findOne.mockResolvedValue(dispute);
    const req = { params: { id: '10', disputeId: '5' }, user: { id: 1, role: 'admin' }, body: { status: 'investigating' } };
    const res = makeRes();

    await controller.update(req, res);

    expect(dispute.update).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'investigating', handledBy: 1 })
    );
    expect(transitionMissionStatus).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('resolves with a refund, transitions the mission, and increments the provider dispute counter', async () => {
    const service = makeService();
    Service.findByPk.mockResolvedValue(service);
    const dispute = makeDispute();
    MissionDispute.findOne.mockResolvedValue(dispute);
    transitionMissionStatus.mockResolvedValue({ ...service, status: 'RESOLVED_REFUND' });
    const req = {
      params: { id: '10', disputeId: '5' },
      user: { id: 1, role: 'admin' },
      body: { resolution: 'refund', resolutionNotes: 'Remboursé intégralement' },
    };
    const res = makeRes();

    await controller.update(req, res);

    expect(transitionMissionStatus).toHaveBeenCalledWith(
      expect.objectContaining({ toStatus: 'RESOLVED_REFUND' })
    );
    expect(dispute.update).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'resolved', resolution: 'refund' }),
      expect.anything()
    );
    expect(Provider.increment).toHaveBeenCalledWith('disputesAgainstCount', { by: 1, where: { id: 3 } });
    expect(recalcProviderBadge).toHaveBeenCalledWith(3);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('resolves as closed without penalizing the provider but still recalculates the badge', async () => {
    const service = makeService();
    Service.findByPk.mockResolvedValue(service);
    const dispute = makeDispute();
    MissionDispute.findOne.mockResolvedValue(dispute);
    transitionMissionStatus.mockResolvedValue({ ...service, status: 'RESOLVED_CLOSED' });
    const req = {
      params: { id: '10', disputeId: '5' },
      user: { id: 1, role: 'admin' },
      body: { resolution: 'closed', resolutionNotes: 'Litige non fondé' },
    };
    const res = makeRes();

    await controller.update(req, res);

    expect(Provider.increment).not.toHaveBeenCalled();
    expect(recalcProviderBadge).toHaveBeenCalledWith(3);
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
