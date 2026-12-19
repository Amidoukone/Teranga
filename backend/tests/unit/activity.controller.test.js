'use strict';

jest.mock('../../models', () => ({
  Activity: {
    findAndCountAll: jest.fn(),
    destroy: jest.fn(),
  },
  User: {},
}));

jest.mock('../../src/utils/pagination', () => ({
  getPagination: jest.fn(() => ({ limit: 20, offset: 0, page: 1 })),
}));

const { Activity } = require('../../models');
const controller = require('../../src/controllers/activity.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

describe('activity.controller.list', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Activity.findAndCountAll.mockResolvedValue({ rows: [], count: 0 });
  });

  test('rejects an unauthenticated request', async () => {
    const req = { user: null, query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(Activity.findAndCountAll).not.toHaveBeenCalled();
  });

  test('scopes the query to the requesting user and applies filters', async () => {
    const req = { user: { id: 7 }, query: { entityType: 'service', action: 'created' } };
    const res = makeRes();

    await controller.list(req, res);

    expect(Activity.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 7, entityType: 'service', action: 'created' } })
    );
  });

  test('applies a date range filter', async () => {
    const req = { user: { id: 7 }, query: { from: '2026-01-01', to: '2026-02-01' } };
    const res = makeRes();

    await controller.list(req, res);

    expect(Activity.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          createdAt: { [require('sequelize').Op.gte]: expect.any(Date), [require('sequelize').Op.lte]: expect.any(Date) },
        }),
      })
    );
  });

  test('returns the paginated activities', async () => {
    Activity.findAndCountAll.mockResolvedValue({ rows: [{ id: 1, toJSON: () => ({ id: 1 }) }], count: 1 });
    const req = { user: { id: 7 }, query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ activities: [{ id: 1 }], pagination: expect.objectContaining({ total: 1 }) })
    );
  });
});

describe('activity.controller.removeOne', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects an unauthenticated request', async () => {
    const req = { user: null, params: {} };
    const res = makeRes();

    await controller.removeOne(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('rejects an invalid id', async () => {
    const req = { user: { id: 7 }, params: { id: 'abc' } };
    const res = makeRes();

    await controller.removeOne(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when nothing was deleted for this user', async () => {
    Activity.destroy.mockResolvedValue(0);
    const req = { user: { id: 7 }, params: { id: '1' } };
    const res = makeRes();

    await controller.removeOne(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('deletes an activity owned by the user', async () => {
    Activity.destroy.mockResolvedValue(1);
    const req = { user: { id: 7 }, params: { id: '1' } };
    const res = makeRes();

    await controller.removeOne(req, res);

    expect(Activity.destroy).toHaveBeenCalledWith({ where: { id: 1, userId: 7 } });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ deleted: 1 }));
  });
});

describe('activity.controller.cleanup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Activity.destroy.mockResolvedValue(0);
  });

  test('rejects an unauthenticated request', async () => {
    const req = { user: null, query: {} };
    const res = makeRes();

    await controller.cleanup(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('refuses an unscoped cleanup with no filter and no all flag', async () => {
    const req = { user: { id: 7 }, query: {} };
    const res = makeRes();

    await controller.cleanup(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Activity.destroy).not.toHaveBeenCalled();
  });

  test('allows a full wipe when all=1 is explicit', async () => {
    Activity.destroy.mockResolvedValue(9);
    const req = { user: { id: 7 }, query: { all: 'true' } };
    const res = makeRes();

    await controller.cleanup(req, res);

    expect(Activity.destroy).toHaveBeenCalledWith({ where: { userId: 7 } });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ deleted: 9 }));
  });

  test('cleans up only activities recorded before a given date when filtered', async () => {
    Activity.destroy.mockResolvedValue(3);
    const req = { user: { id: 7 }, query: { entityType: 'service', before: '2026-01-01' } };
    const res = makeRes();

    await controller.cleanup(req, res);

    expect(Activity.destroy).toHaveBeenCalledWith({
      where: {
        userId: 7,
        entityType: 'service',
        createdAt: { [require('sequelize').Op.lt]: expect.any(Date) },
      },
    });
  });
});
