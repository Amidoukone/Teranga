'use strict';

jest.mock('../../models', () => ({
  Service: {
    findByPk: jest.fn(),
  },
  Task: {},
  Transaction: {},
  User: {
    findByPk: jest.fn(),
  },
  Property: {},
  Country: {},
  TradeCategory: {
    findByPk: jest.fn(),
  },
  Provider: {},
  Sequelize: {},
  sequelize: {
    transaction: jest.fn(async (fn) => fn({})),
  },
  MissionCoordination: {},
}));

jest.mock('../../src/services/serviceNotification.service', () => ({
  notifyServiceCreated: jest.fn(async () => {}),
  notifyServiceAssigned: jest.fn(async () => {}),
  notifyServiceStatusUpdate: jest.fn(async () => {}),
}));

jest.mock('../../src/utils/geoScope', () => ({
  applyGeoScopeForModel: jest.fn((where) => where),
  canAccessGeoResource: jest.fn(() => true),
  getUserGeoScope: jest.fn(() => ({ countryId: null, regionId: null })),
  getCountryIdByIso: jest.fn(async () => null),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { Service, User, TradeCategory, sequelize } = require('../../models');
const { canAccessGeoResource, getCountryIdByIso } = require('../../src/utils/geoScope');
const { notifyServiceAssigned } = require('../../src/services/serviceNotification.service');
const controller = require('../../src/controllers/service.controller');

function makeRes() {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
}

function makeService(overrides = {}) {
  const service = {
    id: 10,
    status: 'created',
    agentId: null,
    tradeCategoryId: null,
    countryId: 1,
    regionId: null,
    clientId: 7,
    update: jest.fn().mockResolvedValue(undefined),
    reload: jest.fn(),
    destroy: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  service.reload.mockResolvedValue({ ...service, toJSON: () => ({ ...service }) });
  return service;
}

describe('service.controller.assignAgent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sequelize.transaction.mockImplementation(async (fn) => fn({}));
    canAccessGeoResource.mockReturnValue(true);
  });

  test('rejects a non-admin requester with 403', async () => {
    const req = { user: { id: 1, role: 'agent' }, body: { serviceId: 10, agentId: 2 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(Service.findByPk).not.toHaveBeenCalled();
  });

  test('rejects a request missing serviceId or agentId', async () => {
    const req = { user: { id: 1, role: 'admin' }, body: { serviceId: 10 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when the service does not exist', async () => {
    Service.findByPk.mockResolvedValue(null);
    const req = { user: { id: 1, role: 'admin' }, body: { serviceId: 10, agentId: 2 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('refuses assigning a taxi/delivery service to a plain agent', async () => {
    Service.findByPk.mockResolvedValue(makeService({ tradeCategoryId: 5 }));
    TradeCategory.findByPk.mockResolvedValue({ slug: 'mobilite' });
    const req = { user: { id: 1, role: 'admin' }, body: { serviceId: 10, agentId: 2 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('chauffeur ou livreur') })
    );
  });

  test('returns 403 when the service is out of the admin geo scope', async () => {
    Service.findByPk.mockResolvedValue(makeService());
    canAccessGeoResource.mockReturnValue(false);
    const req = { user: { id: 1, role: 'admin', countryId: 2 }, body: { serviceId: 10, agentId: 2 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('hors scope') })
    );
  });

  test('refuses assigning an already completed/validated service', async () => {
    Service.findByPk.mockResolvedValue(makeService({ status: 'completed' }));
    const req = { user: { id: 1, role: 'admin' }, body: { serviceId: 10, agentId: 2 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects an agentId that does not resolve to an agent-role user', async () => {
    Service.findByPk.mockResolvedValue(makeService());
    User.findByPk.mockResolvedValue({ id: 2, role: 'client' });
    const req = { user: { id: 1, role: 'admin' }, body: { serviceId: 10, agentId: 2 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining("n'est pas un agent") })
    );
  });

  test('returns 403 when the agent is out of the service geo scope (no legacy fallback)', async () => {
    Service.findByPk.mockResolvedValue(makeService());
    User.findByPk.mockResolvedValue({ id: 2, role: 'agent', country: null, countryId: null });
    // Le check "service dans le scope de l'admin" (resource=service, actor=admin) doit passer ;
    // seul le check "agent dans le scope du service" (resource=service, actor=agent) doit echouer.
    canAccessGeoResource.mockImplementation((_resource, actor) => actor.role === 'admin');
    const req = { user: { id: 1, role: 'admin' }, body: { serviceId: 10, agentId: 2 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('Agent hors scope') })
    );
  });

  test('blocks reassigning an in-progress service to a different agent', async () => {
    Service.findByPk.mockResolvedValue(makeService({ status: 'in_progress', agentId: 99 }));
    User.findByPk.mockResolvedValue({ id: 2, role: 'agent' });
    const req = { user: { id: 1, role: 'admin' }, body: { serviceId: 10, agentId: 2 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('assigns the agent, notifies, and returns the updated service', async () => {
    const service = makeService();
    Service.findByPk.mockResolvedValue(service);
    User.findByPk.mockResolvedValue({ id: 2, role: 'agent' });
    const req = { user: { id: 1, role: 'admin' }, body: { serviceId: 10, agentId: 2 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(service.update).toHaveBeenCalledWith(
      expect.objectContaining({ agentId: 2 }),
      expect.anything()
    );
    expect(notifyServiceAssigned).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 1 })
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Agent assigné' })
    );
  });

  test('allows a legacy agent (ISO country, no countryId) when it matches the service country', async () => {
    const service = makeService();
    Service.findByPk.mockResolvedValue(service);
    User.findByPk.mockResolvedValue({ id: 2, role: 'agent', country: 'ml', countryId: null });
    canAccessGeoResource.mockImplementation((_resource, actor) => actor.role === 'admin');
    getCountryIdByIso.mockResolvedValue(1);
    const req = { user: { id: 1, role: 'admin' }, body: { serviceId: 10, agentId: 2 } };
    const res = makeRes();

    await controller.assignAgent(req, res);

    expect(getCountryIdByIso).toHaveBeenCalledWith('ML');
    expect(service.update).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalledWith(403);
  });
});

describe('service.controller.deleteService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
  });

  test('returns 404 when the service does not exist', async () => {
    Service.findByPk.mockResolvedValue(null);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '10' } };
    const res = makeRes();

    await controller.deleteService(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects a client who does not own the service', async () => {
    Service.findByPk.mockResolvedValue(makeService({ clientId: 999 }));
    const req = { user: { id: 7, role: 'client' }, params: { id: '10' } };
    const res = makeRes();

    await controller.deleteService(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('allows the owning client to delete their own service', async () => {
    const service = makeService({ clientId: 7 });
    Service.findByPk.mockResolvedValue(service);
    const req = { user: { id: 7, role: 'client' }, params: { id: '10' } };
    const res = makeRes();

    await controller.deleteService(req, res);

    expect(service.destroy).toHaveBeenCalledTimes(1);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('supprimé') })
    );
  });

  test('returns 403 when an admin is out of the service geo scope', async () => {
    const service = makeService();
    Service.findByPk.mockResolvedValue(service);
    canAccessGeoResource.mockReturnValue(false);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '10' } };
    const res = makeRes();

    await controller.deleteService(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(service.destroy).not.toHaveBeenCalled();
  });

  test('allows a global admin in scope to delete the service', async () => {
    const service = makeService();
    Service.findByPk.mockResolvedValue(service);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '10' } };
    const res = makeRes();

    await controller.deleteService(req, res);

    expect(service.destroy).toHaveBeenCalledTimes(1);
  });
});
