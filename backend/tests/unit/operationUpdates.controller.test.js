'use strict';

jest.mock('../../models', () => ({
  Notification: {
    findOne: jest.fn(),
    destroy: jest.fn(),
  },
  Activity: {
    findOne: jest.fn(),
    destroy: jest.fn(),
  },
  sequelize: {
    transaction: jest.fn(async (fn) => fn({})),
    query: jest.fn(),
  },
}));

jest.mock('../../src/services/operationUpdates.service', () => ({
  listOperationUpdates: jest.fn(),
  findOperationUpdate: jest.fn(),
  updateVersion: jest.fn(),
}));

jest.mock('../../src/services/notification.service', () => ({
  invalidateNotificationSummary: jest.fn(),
}));

const db = require('../../models');
const { listOperationUpdates, findOperationUpdate, updateVersion } = require('../../src/services/operationUpdates.service');
const { invalidateNotificationSummary } = require('../../src/services/notification.service');
const controller = require('../../src/controllers/operationUpdates.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

describe('operationUpdates.controller.list', () => {
  beforeEach(() => jest.clearAllMocks());

  test('delegates to listOperationUpdates for the requesting user', async () => {
    listOperationUpdates.mockResolvedValue({ items: [] });
    const req = { user: { id: 7 }, operationUpdatesQuery: { status: 'unread' } };
    const res = makeRes();

    await controller.list(req, res);

    expect(listOperationUpdates).toHaveBeenCalledWith(db, 7, { status: 'unread' });
    expect(res.json).toHaveBeenCalledWith({ items: [] });
  });
});

describe('operationUpdates.controller.remove', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.Notification.findOne.mockResolvedValue({ id: 1, toJSON: () => ({ id: 1 }) });
    updateVersion.mockReturnValue('expected-version');
  });

  test('returns 404 when the record does not exist for this user', async () => {
    db.Notification.findOne.mockResolvedValue(null);
    const req = { user: { id: 7 }, params: { source: 'notification', id: '1' }, body: { version: 'v' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 409 when the version no longer matches (information changed since the client fetched it)', async () => {
    const req = { user: { id: 7 }, params: { source: 'notification', id: '1' }, body: { version: 'stale-version' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(findOperationUpdate).not.toHaveBeenCalled();
  });

  test('returns 409 when the merged item disappears between the version check and resolution', async () => {
    findOperationUpdate.mockResolvedValue(null);
    const req = { user: { id: 7 }, params: { source: 'notification', id: '1' }, body: { version: 'expected-version' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('deletes both the notification and activity copies of a merged item', async () => {
    findOperationUpdate.mockResolvedValue({ notificationId: 11, activityId: 22 });
    const req = { user: { id: 7 }, params: { source: 'notification', id: '1' }, body: { version: 'expected-version' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(db.Notification.destroy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 11, userId: 7 } })
    );
    expect(db.Activity.destroy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 22, userId: 7 } })
    );
    expect(invalidateNotificationSummary).toHaveBeenCalledWith(7);
    expect(res.json).toHaveBeenCalledWith({ deleted: true });
  });

  test('reads from the Activity model when the source is not notification', async () => {
    db.Activity.findOne.mockResolvedValue({ id: 2, toJSON: () => ({ id: 2 }) });
    findOperationUpdate.mockResolvedValue({ activityId: 2 });
    const req = { user: { id: 7 }, params: { source: 'activity', id: '2' }, body: { version: 'expected-version' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(db.Activity.findOne).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ deleted: true });
  });
});

describe('operationUpdates.controller.cleanup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.Notification.destroy.mockResolvedValue(3);
    db.sequelize.query.mockResolvedValue([{ affectedRows: 2 }]);
  });

  test('sums the deleted notifications and orphaned activity rows', async () => {
    const req = { user: { id: 7 } };
    const res = makeRes();

    await controller.cleanup(req, res);

    expect(db.Notification.destroy).toHaveBeenCalled();
    expect(db.sequelize.query).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ deleted: 5 });
  });
});
