'use strict';

jest.mock('../../models', () => ({
  Notification: {
    findAndCountAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    destroy: jest.fn(),
  },
  User: {},
}));

jest.mock('../../src/services/operationUpdates.service', () => ({
  readOperationNotice: jest.fn(),
}));

jest.mock('../../src/services/notification.service', () => ({
  getNotificationSummary: jest.fn(),
  invalidateNotificationSummary: jest.fn(),
}));

jest.mock('../../src/utils/pagination', () => ({
  getPagination: jest.fn(() => ({ limit: 20, offset: 0, page: 1 })),
}));

const { Notification } = require('../../models');
const { readOperationNotice } = require('../../src/services/operationUpdates.service');
const { getNotificationSummary, invalidateNotificationSummary } = require('../../src/services/notification.service');
const controller = require('../../src/controllers/notification.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

describe('notification.controller.list', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Notification.findAndCountAll.mockResolvedValue({ rows: [], count: 0 });
  });

  test('rejects an unauthenticated request', async () => {
    const req = { user: null, query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('applies valid filters and ignores invalid values', async () => {
    const req = {
      user: { id: 7 },
      query: { status: 'unread', progress: 'bogus', entityType: 'service' },
    };
    const res = makeRes();

    await controller.list(req, res);

    expect(Notification.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 7, status: 'unread', entityType: 'service' } })
    );
  });

  test('returns the paginated notifications', async () => {
    Notification.findAndCountAll.mockResolvedValue({
      rows: [{ id: 1, toJSON: () => ({ id: 1 }) }],
      count: 1,
    });
    const req = { user: { id: 7 }, query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ notifications: [{ id: 1 }], pagination: expect.objectContaining({ total: 1 }) })
    );
  });
});

describe('notification.controller.summary', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects an unauthenticated request', async () => {
    const req = { user: null };
    const res = makeRes();

    await controller.summary(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('returns the notification summary for the authenticated user', async () => {
    getNotificationSummary.mockResolvedValue({ unread: 3 });
    const req = { user: { id: 7 } };
    const res = makeRes();

    await controller.summary(req, res);

    expect(getNotificationSummary).toHaveBeenCalledWith(7);
    expect(res.json).toHaveBeenCalledWith({ unread: 3 });
  });
});

describe('notification.controller.markRead', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects an unauthenticated request', async () => {
    const req = { user: null, params: {}, body: {} };
    const res = makeRes();

    await controller.markRead(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('rejects an invalid id', async () => {
    const req = { user: { id: 7 }, params: { id: 'abc' }, body: {} };
    const res = makeRes();

    await controller.markRead(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects a malformed operation-notice version reference', async () => {
    const req = { user: { id: 7 }, params: { id: '1' }, body: { version: 'not-a-hash' } };
    const res = makeRes();

    await controller.markRead(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(readOperationNotice).not.toHaveBeenCalled();
  });

  test('reads an operation notice by version and invalidates the summary cache', async () => {
    const version = 'a'.repeat(64);
    readOperationNotice.mockResolvedValue({ toJSON: () => ({ id: 1, read: true }) });
    const req = { user: { id: 7 }, params: { id: '1' }, body: { version } };
    const res = makeRes();

    await controller.markRead(req, res);

    expect(readOperationNotice).toHaveBeenCalledWith(expect.anything(), 7, 1, version);
    expect(invalidateNotificationSummary).toHaveBeenCalledWith(7);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ notification: { id: 1, read: true } })
    );
  });

  test('returns 404 when the notification does not belong to the user', async () => {
    Notification.findOne.mockResolvedValue(null);
    const req = { user: { id: 7 }, params: { id: '1' }, body: {} };
    const res = makeRes();

    await controller.markRead(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('marks an unread notification as read', async () => {
    const notif = {
      status: 'unread',
      update: jest.fn().mockResolvedValue(undefined),
      toJSON: () => ({ id: 1, status: 'read' }),
    };
    Notification.findOne.mockResolvedValue(notif);
    const req = { user: { id: 7 }, params: { id: '1' }, body: {} };
    const res = makeRes();

    await controller.markRead(req, res);

    expect(notif.update).toHaveBeenCalledWith(
      { status: 'read', readAt: expect.any(Date) },
      { silent: true }
    );
    expect(invalidateNotificationSummary).toHaveBeenCalledWith(7);
  });

  test('does not re-persist a notification that is already read', async () => {
    const notif = { status: 'read', update: jest.fn(), toJSON: () => ({ id: 1, status: 'read' }) };
    Notification.findOne.mockResolvedValue(notif);
    const req = { user: { id: 7 }, params: { id: '1' }, body: {} };
    const res = makeRes();

    await controller.markRead(req, res);

    expect(notif.update).not.toHaveBeenCalled();
  });
});

describe('notification.controller.markAllRead', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects an unauthenticated request', async () => {
    const req = { user: null };
    const res = makeRes();

    await controller.markAllRead(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('marks every unread notification as read for the user', async () => {
    Notification.update.mockResolvedValue([4]);
    const req = { user: { id: 7 } };
    const res = makeRes();

    await controller.markAllRead(req, res);

    expect(Notification.update).toHaveBeenCalledWith(
      { status: 'read', readAt: expect.any(Date) },
      { where: { userId: 7, status: 'unread' }, silent: true }
    );
    expect(invalidateNotificationSummary).toHaveBeenCalledWith(7);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ updated: 4 }));
  });
});

describe('notification.controller.removeOne', () => {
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
    Notification.destroy.mockResolvedValue(0);
    const req = { user: { id: 7 }, params: { id: '1' } };
    const res = makeRes();

    await controller.removeOne(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('deletes a notification owned by the user', async () => {
    Notification.destroy.mockResolvedValue(1);
    const req = { user: { id: 7 }, params: { id: '1' } };
    const res = makeRes();

    await controller.removeOne(req, res);

    expect(Notification.destroy).toHaveBeenCalledWith({ where: { id: 1, userId: 7 } });
    expect(invalidateNotificationSummary).toHaveBeenCalledWith(7);
  });
});

describe('notification.controller.cleanup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Notification.destroy.mockResolvedValue(0);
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
    expect(Notification.destroy).not.toHaveBeenCalled();
  });

  test('allows a full wipe when all=1 is explicit', async () => {
    Notification.destroy.mockResolvedValue(12);
    const req = { user: { id: 7 }, query: { all: '1' } };
    const res = makeRes();

    await controller.cleanup(req, res);

    expect(Notification.destroy).toHaveBeenCalledWith({ where: { userId: 7 } });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ deleted: 12 }));
  });

  test('cleans up only notifications read before a given date when filtered', async () => {
    Notification.destroy.mockResolvedValue(3);
    const req = { user: { id: 7 }, query: { status: 'read', before: '2026-01-01' } };
    const res = makeRes();

    await controller.cleanup(req, res);

    expect(Notification.destroy).toHaveBeenCalledWith({
      where: { userId: 7, status: 'read', createdAt: { [require('sequelize').Op.lt]: expect.any(Date) } },
    });
    expect(invalidateNotificationSummary).toHaveBeenCalledWith(7);
  });
});
