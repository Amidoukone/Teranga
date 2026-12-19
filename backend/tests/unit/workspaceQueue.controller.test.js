'use strict';

jest.mock('../../models', () => ({}));

jest.mock('../../src/services/workspaceQueue.service', () => ({
  listWorkspace: jest.fn(),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { listWorkspace } = require('../../src/services/workspaceQueue.service');
const controller = require('../../src/controllers/workspaceQueue.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn(), set: jest.fn() };
  res.status.mockReturnValue(res);
  res.set.mockReturnValue(res);
  return res;
}

describe('workspaceQueue.controller.list', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects a role with no workspace access', async () => {
    const req = { user: { role: 'category_manager' }, workspaceQuery: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(listWorkspace).not.toHaveBeenCalled();
  });

  test('returns the workspace queue with a no-store cache header', async () => {
    listWorkspace.mockResolvedValue({ items: [] });
    const req = { user: { id: 1, role: 'agent' }, workspaceQuery: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(res.json).toHaveBeenCalledWith({ items: [] });
  });

  test('returns 503 when the workspace query fails', async () => {
    listWorkspace.mockRejectedValue(new Error('db down'));
    const req = { user: { id: 1, role: 'agent' }, workspaceQuery: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'WORKSPACE_UNAVAILABLE' }));
  });
});
