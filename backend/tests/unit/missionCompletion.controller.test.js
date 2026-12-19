'use strict';

jest.mock('../../models', () => ({
  sequelize: {
    transaction: jest.fn(async (fn) => fn({})),
  },
  Service: {
    findByPk: jest.fn(),
  },
  Provider: {
    findOne: jest.fn(),
  },
  MissionCoordination: {
    findOne: jest.fn(),
  },
  Evidence: {
    create: jest.fn(),
  },
}));

jest.mock('../../src/services/mediaUpload.service', () => ({
  resolveLocalFallbackPolicy: jest.fn(() => ({ allowLocalFallback: true })),
  buildFileName: jest.fn((prefix, name, idx) => `${prefix}-${idx}-${name}`),
  isImageKitEnabled: jest.fn(() => false),
  uploadToImageKitWithRetry: jest.fn(),
  saveFileLocally: jest.fn(),
  guessKind: jest.fn(() => 'other'),
}));

jest.mock('../../src/helpers/teranga-imagekit', () => ({
  upload: jest.fn(),
  deleteFile: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../src/utils/uploadsRoot', () => ({
  resolveUploadsRoot: jest.fn(() => '/tmp/uploads'),
}));

jest.mock('../../src/services/missionCompletion.service', () => ({
  getCompletionState: jest.fn(),
}));

jest.mock('../../src/services/missionCoordination.service', () => ({
  initializeMissionCoordination: jest.fn(),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const db = require('../../models');
const media = require('../../src/services/mediaUpload.service');
const { getCompletionState } = require('../../src/services/missionCompletion.service');
const { initializeMissionCoordination } = require('../../src/services/missionCoordination.service');
const controller = require('../../src/controllers/missionCompletion.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

function makeMission(overrides = {}) {
  return {
    id: 10,
    executionType: 'agent',
    agentId: 1,
    providerId: null,
    missionStatus: 'IN_PROGRESS',
    status: 'in_progress',
    countryId: 1,
    regionId: null,
    ...overrides,
  };
}

function makeOperation(overrides = {}) {
  return {
    completionReport: null,
    update: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

const VALID_REQUEST_KEY = 'a1b2c3d4-valid';

describe('missionCompletion.controller.submit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.MissionCoordination.findOne.mockResolvedValue(makeOperation());
    db.Evidence.create.mockImplementation(async (payload) => ({ id: Math.floor(Math.random() * 10000), ...payload }));
    getCompletionState.mockResolvedValue({ status: 'reported' });
    media.resolveLocalFallbackPolicy.mockReturnValue({ allowLocalFallback: true });
    media.isImageKitEnabled.mockReturnValue(false);
  });

  test('rejects a summary shorter than 20 characters', async () => {
    const req = { params: { id: '10' }, user: { id: 1, role: 'agent' }, body: { summary: 'trop court', requestKey: VALID_REQUEST_KEY }, files: [] };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(db.sequelize.transaction).not.toHaveBeenCalled();
  });

  test('rejects a malformed request key', async () => {
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: '!!!' },
      files: [],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects an invalid evidence kind', async () => {
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY, kind: 'invalid' },
      files: [],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects more than 3 files in a single submission', async () => {
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [{}, {}, {}, {}],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when the mission does not exist', async () => {
    db.Service.findByPk.mockResolvedValue(null);
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects an agent who is not the assigned executor', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission({ agentId: 999 }));
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects a provider whose own profile does not match the assigned provider', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission({ executionType: 'provider', providerId: 5 }));
    db.Provider.findOne.mockResolvedValue({ id: 999 });
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'provider' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('is idempotent when the same request key is resubmitted', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission({ missionStatus: 'COMPLETED' }));
    db.MissionCoordination.findOne.mockResolvedValue(
      makeOperation({ completionReport: { requestKey: VALID_REQUEST_KEY, reporterId: 1, evidenceIds: [] } })
    );
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(db.Evidence.create).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalledWith(409);
    expect(getCompletionState).toHaveBeenCalled();
  });

  test('rejects a completion report submitted outside the execution window', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission({ missionStatus: 'ASSIGNED', status: 'created' }));
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('accepts a legacy mission with no missionStatus but an in_progress legacy status', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission({ missionStatus: null, status: 'in_progress' }));
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).not.toHaveBeenCalledWith(409);
  });

  test('rejects exceeding fifteen total evidence items across submissions', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission());
    db.MissionCoordination.findOne.mockResolvedValue(
      makeOperation({ completionReport: { requestKey: 'previous-key', reporterId: 1, evidenceIds: Array.from({ length: 14 }, (_, i) => i) } })
    );
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [{ originalname: 'a.jpg', buffer: Buffer.from('x'), mimetype: 'image/jpeg', size: 10 }, { originalname: 'b.jpg', buffer: Buffer.from('x'), mimetype: 'image/jpeg', size: 10 }],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(db.Evidence.create).not.toHaveBeenCalled();
  });

  test('rejects a photo whose file is not actually an image', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission());
    media.saveFileLocally.mockResolvedValue({ url: '/elsewhere/doc.pdf', fileId: null });
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY, kind: 'photo' },
      files: [{ originalname: 'doc.pdf', buffer: Buffer.from('x'), mimetype: 'application/pdf', size: 10 }],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(db.Evidence.create).not.toHaveBeenCalled();
  });

  test('returns 503 when durable storage is unavailable and local fallback is disabled', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission());
    media.resolveLocalFallbackPolicy.mockReturnValue({ allowLocalFallback: false });
    media.isImageKitEnabled.mockReturnValue(false);
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [{ originalname: 'a.jpg', buffer: Buffer.from('x'), mimetype: 'image/jpeg', size: 10 }],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(db.Evidence.create).not.toHaveBeenCalled();
  });

  test('initializes mission coordination on the fly when none exists yet', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission());
    db.MissionCoordination.findOne.mockResolvedValue(null);
    const operation = makeOperation();
    initializeMissionCoordination.mockResolvedValue(operation);
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(initializeMissionCoordination).toHaveBeenCalled();
    expect(operation.update).toHaveBeenCalled();
  });

  test('records evidence and the completion report for the assigned agent', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission());
    media.saveFileLocally.mockResolvedValue({ url: '/uploads/mission-completions/a.jpg', fileId: null });
    const operation = makeOperation();
    db.MissionCoordination.findOne.mockResolvedValue(operation);
    const req = {
      params: { id: '10' },
      user: { id: 1, role: 'agent' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY, kind: 'photo' },
      files: [{ originalname: 'a.jpg', buffer: Buffer.from('x'), mimetype: 'image/jpeg', size: 10 }],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(db.Evidence.create).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: 10, uploaderId: 1, kind: 'photo' }),
      expect.anything()
    );
    expect(operation.update).toHaveBeenCalledWith(
      expect.objectContaining({ completionReport: expect.objectContaining({ requestKey: VALID_REQUEST_KEY, reporterId: 1 }) }),
      expect.anything()
    );
    expect(res.json).toHaveBeenCalledWith({ completion: { status: 'reported' } });
  });

  test('records evidence for the assigned provider executor', async () => {
    db.Service.findByPk.mockResolvedValue(makeMission({ executionType: 'provider', providerId: 5, agentId: null }));
    db.Provider.findOne.mockResolvedValue({ id: 5 });
    const req = {
      params: { id: '10' },
      user: { id: 42, role: 'provider' },
      body: { summary: 'Mission terminée sans incident particulier.', requestKey: VALID_REQUEST_KEY },
      files: [],
    };
    const res = makeRes();

    await controller.submit(req, res);

    expect(res.status).not.toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ completion: { status: 'reported' } });
  });
});
