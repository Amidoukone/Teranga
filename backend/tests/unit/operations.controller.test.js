'use strict';

jest.mock('../../models', () => ({
  Service: {
    findAndCountAll: jest.fn(),
  },
  MissionCoordination: {},
  WorkCoordination: {
    findAll: jest.fn(),
    findOne: jest.fn(),
  },
  User: {},
  TradeCategory: {},
  Provider: {},
  Country: {},
  Region: {},
  AgentCapacity: {
    findOrCreate: jest.fn(),
  },
  sequelize: {
    literal: jest.fn(() => 'LITERAL'),
  },
}));

jest.mock('../../src/utils/geoScope', () => ({
  applyGeoScopeForModel: jest.fn((where) => where),
  canAccessGeoResource: jest.fn(() => true),
}));

jest.mock('../../src/utils/pagination', () => ({
  getPagination: jest.fn(() => ({ limit: 25, offset: 0, page: 1 })),
}));

jest.mock('../../src/services/missionCoordination.service', () => ({
  coordinateMission: jest.fn(),
  TERMINAL: ['VALIDATED', 'CLOSED'],
}));

jest.mock('../../src/services/fieldReadiness.service', () => ({
  loadFieldReadiness: jest.fn(),
}));

jest.mock('../../src/services/workCoordination.service', () => ({
  coordinateWork: jest.fn(),
  advanceWork: jest.fn(),
  completionReadiness: jest.fn(),
  modelFor: jest.fn(),
  TERMINAL: { order: ['delivered'], project: ['validated'] },
}));

jest.mock('../../src/services/agentCapacity.service', () => ({
  agentLoad: jest.fn().mockResolvedValue(0),
}));

const db = require('../../models');
const { canAccessGeoResource } = require('../../src/utils/geoScope');
const { coordinateMission } = require('../../src/services/missionCoordination.service');
const { loadFieldReadiness } = require('../../src/services/fieldReadiness.service');
const {
  coordinateWork,
  advanceWork,
  completionReadiness,
  modelFor,
} = require('../../src/services/workCoordination.service');
const controller = require('../../src/controllers/operations.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn(), set: jest.fn() };
  res.status.mockReturnValue(res);
  res.set.mockReturnValue(res);
  return res;
}

describe('operations.controller.list', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.Service.findAndCountAll.mockResolvedValue({ rows: [], count: 0 });
  });

  test('rejects an invalid owner filter', async () => {
    const req = { query: { owner: 'someone-else' }, user: { id: 1 } };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(db.Service.findAndCountAll).not.toHaveBeenCalled();
  });

  test('rejects an invalid id filter', async () => {
    const req = { query: { id: 'abc' }, user: { id: 1 } };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects an invalid countryId filter', async () => {
    const req = { query: { countryId: '-1' }, user: { id: 1 } };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns the mission queue on a valid request', async () => {
    const req = { query: {}, user: { id: 1 } };
    const res = makeRes();

    await controller.list(req, res);

    expect(db.Service.findAndCountAll).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ items: [], pagination: expect.objectContaining({ total: 0 }) })
    );
  });

  test('reports a 503 when the coordination tables are not migrated yet', async () => {
    db.Service.findAndCountAll.mockRejectedValue(
      Object.assign(new Error('no table'), { original: { code: 'ER_NO_SUCH_TABLE' } })
    );
    const req = { query: {}, user: { id: 1 } };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'COORDINATION_MIGRATION_REQUIRED' })
    );
  });
});

describe('operations.controller.capacity', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects a non-agent requester', async () => {
    const req = { user: { role: 'admin' }, method: 'GET', body: {} };
    const res = makeRes();

    await controller.capacity(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(db.AgentCapacity.findOrCreate).not.toHaveBeenCalled();
  });

  test('returns the current capacity without mutation on GET', async () => {
    const capacity = {
      toJSON: () => ({ available: true, availableUntil: null }),
      update: jest.fn(),
    };
    db.AgentCapacity.findOrCreate.mockResolvedValue([capacity]);
    const req = { user: { id: 1, role: 'agent' }, method: 'GET', body: {} };
    const res = makeRes();

    await controller.capacity(req, res);

    expect(capacity.update).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ capacity: expect.objectContaining({ available: false }) })
    );
  });

  test('sets an expiry window when going available via PATCH', async () => {
    const capacity = {
      toJSON: () => ({ available: true, availableUntil: new Date(Date.now() + 60 * 60000).toISOString() }),
      update: jest.fn().mockResolvedValue(undefined),
    };
    db.AgentCapacity.findOrCreate.mockResolvedValue([capacity]);
    const req = { user: { id: 1, role: 'agent' }, method: 'PATCH', body: { available: true, availableMinutes: 30 } };
    const res = makeRes();

    await controller.capacity(req, res);

    expect(capacity.update).toHaveBeenCalledWith(
      expect.objectContaining({ available: true, availableUntil: expect.any(Date) })
    );
  });

  test('reports availability as expired once the window has elapsed', async () => {
    const capacity = {
      toJSON: () => ({ available: true, availableUntil: new Date(Date.now() - 1000).toISOString() }),
      update: jest.fn(),
    };
    db.AgentCapacity.findOrCreate.mockResolvedValue([capacity]);
    const req = { user: { id: 1, role: 'agent' }, method: 'GET', body: {} };
    const res = makeRes();

    await controller.capacity(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        capacity: expect.objectContaining({ available: false, availabilityExpired: true }),
      })
    );
  });
});

describe('operations.controller.mine', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects a non-agent requester', async () => {
    const req = { user: { role: 'client' } };
    const res = makeRes();

    await controller.mine(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('filters out operations whose resource no longer exists or is out of scope', async () => {
    const visible = { entityType: 'order', entityId: 1 };
    const missing = { entityType: 'order', entityId: 2 };
    const outOfScope = { entityType: 'order', entityId: 3 };
    db.WorkCoordination.findAll.mockResolvedValue([visible, missing, outOfScope]);
    const orderModel = {
      findByPk: jest.fn((id) => {
        if (id === 1) return Promise.resolve({ id: 1, status: 'in_progress', toJSON: () => ({ id: 1 }) });
        if (id === 2) return Promise.resolve(null);
        return Promise.resolve({ id: 3, status: 'in_progress', toJSON: () => ({ id: 3 }) });
      }),
    };
    modelFor.mockReturnValue(orderModel);
    canAccessGeoResource.mockImplementation((resource) => resource.id !== 3);
    const req = { user: { id: 1, role: 'agent' } };
    const res = makeRes();

    await controller.mine(req, res);

    expect(res.json).toHaveBeenCalledWith({
      items: [expect.objectContaining({ id: 1, entityType: 'order' })],
    });
  });

  test('excludes a project operation when the resource agent does not match the requester', async () => {
    db.WorkCoordination.findAll.mockResolvedValue([{ entityType: 'project', entityId: 1 }]);
    modelFor.mockReturnValue({
      findByPk: jest.fn().mockResolvedValue({ id: 1, agentId: 999, status: 'in_progress', toJSON: () => ({ id: 1 }) }),
    });
    const req = { user: { id: 1, role: 'agent' } };
    const res = makeRes();

    await controller.mine(req, res);

    expect(res.json).toHaveBeenCalledWith({ items: [] });
  });
});

describe('operations.controller.advance', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects an invalid identifier', async () => {
    const req = { params: { type: 'order', id: 'abc' }, user: {}, body: {} };
    const res = makeRes();

    await controller.advance(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(advanceWork).not.toHaveBeenCalled();
  });

  test('delegates to advanceWork with the resolved id', async () => {
    advanceWork.mockResolvedValue({ id: 5, status: 'shipped' });
    const req = { params: { type: 'order', id: '5' }, user: { id: 1 }, body: { note: 'ok' } };
    const res = makeRes();

    await controller.advance(req, res);

    expect(advanceWork).toHaveBeenCalledWith('order', 5, req.user, { note: 'ok' });
    expect(res.json).toHaveBeenCalledWith({ resource: { id: 5, status: 'shipped' } });
  });
});

describe('operations.controller.updateWork', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects an invalid identifier', async () => {
    const req = { params: { type: 'order', id: 'abc' }, body: {}, user: {} };
    const res = makeRes();

    await controller.updateWork(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(coordinateWork).not.toHaveBeenCalled();
  });

  test('delegates to coordinateWork with the configure payload and actor', async () => {
    coordinateWork.mockResolvedValue({ id: 5, state: 'open' });
    const req = { params: { type: 'order', id: '5' }, body: { ownerUserId: 2 }, user: { id: 1 } };
    const res = makeRes();

    await controller.updateWork(req, res);

    expect(coordinateWork).toHaveBeenCalledWith('order', 5, { configure: { ownerUserId: 2 }, actor: req.user });
  });
});

describe('operations.controller.update', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects an invalid mission identifier', async () => {
    const req = { params: { id: 'abc' }, body: {}, user: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(coordinateMission).not.toHaveBeenCalled();
  });

  test('delegates to coordinateMission', async () => {
    coordinateMission.mockResolvedValue({ id: 5 });
    const req = { params: { id: '5' }, body: { ownerUserId: 2 }, user: { id: 1 } };
    const res = makeRes();

    await controller.update(req, res);

    expect(coordinateMission).toHaveBeenCalledWith(5, { configure: { ownerUserId: 2 }, actor: req.user });
  });
});

describe('operations.controller.detailWork', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects an invalid identifier', async () => {
    const req = { params: { type: 'order', id: 'abc' }, user: {} };
    const res = makeRes();

    await controller.detailWork(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when the resource does not exist', async () => {
    modelFor.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    const req = { params: { type: 'order', id: '5' }, user: { id: 1, role: 'admin' } };
    const res = makeRes();

    await controller.detailWork(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects a requester who neither owns nor is staff on the resource', async () => {
    modelFor.mockReturnValue({
      findByPk: jest.fn().mockResolvedValue({ id: 5, clientId: 999, toJSON: () => ({ id: 5 }) }),
    });
    db.WorkCoordination.findOne.mockResolvedValue(null);
    const req = { params: { type: 'order', id: '5' }, user: { id: 1, role: 'client' } };
    const res = makeRes();

    await controller.detailWork(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('allows the owning client without computing staff readiness', async () => {
    modelFor.mockReturnValue({
      findByPk: jest.fn().mockResolvedValue({ id: 5, clientId: 1, status: 'shipped', toJSON: () => ({ id: 5 }) }),
    });
    db.WorkCoordination.findOne.mockResolvedValue(null);
    const req = { params: { type: 'order', id: '5' }, user: { id: 1, role: 'client' } };
    const res = makeRes();

    await controller.detailWork(req, res);

    expect(completionReadiness).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ canAdvance: false, canValidate: false })
    );
  });

  test('computes readiness for staff when the resource is in a terminal-adjacent state', async () => {
    modelFor.mockReturnValue({
      findByPk: jest.fn().mockResolvedValue({ id: 5, clientId: 999, status: 'shipped', toJSON: () => ({ id: 5 }) }),
    });
    db.WorkCoordination.findOne.mockResolvedValue({ executorUserId: 1 });
    completionReadiness.mockResolvedValue({ ready: true });
    const req = { params: { type: 'order', id: '5' }, user: { id: 1, role: 'agent' } };
    const res = makeRes();

    await controller.detailWork(req, res);

    expect(completionReadiness).toHaveBeenCalledWith('order', 5, req.user);
    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'no-store');
  });
});

describe('operations.controller.readiness', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
  });

  test('requires a country to be chosen', async () => {
    const req = { query: {}, user: { countryId: null, regionId: null } };
    const res = makeRes();

    await controller.readiness(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects a country outside the requester geo scope', async () => {
    canAccessGeoResource.mockReturnValue(false);
    const req = { query: { countryId: '2' }, user: { countryId: 1, regionId: null } };
    const res = makeRes();

    await controller.readiness(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('returns the field readiness for the resolved scope', async () => {
    loadFieldReadiness.mockResolvedValue({ ready: true, issues: [] });
    const req = { query: { countryId: '1' }, user: { countryId: 1, regionId: null } };
    const res = makeRes();

    await controller.readiness(req, res);

    expect(loadFieldReadiness).toHaveBeenCalledWith(db, { countryId: 1, regionId: null });
    expect(res.json).toHaveBeenCalledWith({ ready: true, issues: [] });
  });
});
