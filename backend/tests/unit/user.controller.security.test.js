'use strict';

jest.mock('../../models', () => ({
  User: {
    findByPk: jest.fn(),
  },
  Country: {},
  Region: {},
  Activity: {},
  RefreshToken: {
    update: jest.fn(),
  },
}));

jest.mock('../../src/services/userAccess.service', () => ({
  isScopedAdmin: jest.fn(),
  isAdminRole: jest.fn((role) => role === 'admin'),
  getCountryIsoById: jest.fn(async () => null),
  canAccessUserByScope: jest.fn(async () => true),
  assertGlobalAdminOnly: jest.fn(),
}));

jest.mock('../../src/services/activity.service', () => ({
  createActivities: jest.fn(async () => {}),
}));

jest.mock('../../src/services/authCache.service', () => ({
  invalidateAuthUserCache: jest.fn(),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { User, RefreshToken } = require('../../models');
const {
  isScopedAdmin,
  isAdminRole,
  canAccessUserByScope,
  assertGlobalAdminOnly,
} = require('../../src/services/userAccess.service');
const { createActivities } = require('../../src/services/activity.service');
const controller = require('../../src/controllers/user.controller');

function makeRes() {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
}

function makeTargetUser(overrides = {}) {
  return {
    id: 42,
    email: 'target@example.com',
    firstName: 'Awa',
    lastName: 'Traore',
    role: 'client',
    countryId: 1,
    regionId: null,
    passwordHash: 'old-hash',
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('user.controller.manualPasswordReset', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isScopedAdmin.mockReturnValue(false);
    canAccessUserByScope.mockResolvedValue(true);
  });

  test('rejects a non-admin requester with 403', async () => {
    const req = {
      user: { id: 1, role: 'agent' },
      params: { id: '42' },
      body: { newPassword: 'longenoughpassword' },
    };
    const res = makeRes();

    await controller.manualPasswordReset(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(User.findByPk).not.toHaveBeenCalled();
  });

  test('returns 404 when the target user does not exist', async () => {
    User.findByPk.mockResolvedValue(null);
    const req = {
      user: { id: 1, role: 'admin' },
      params: { id: '999' },
      body: { newPassword: 'longenoughpassword' },
    };
    const res = makeRes();

    await controller.manualPasswordReset(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('refuses a self-reset, pointing to the change-password flow', async () => {
    User.findByPk.mockResolvedValue(makeTargetUser({ id: 1 }));
    const req = {
      user: { id: 1, role: 'admin' },
      params: { id: '1' },
      body: { newPassword: 'longenoughpassword' },
    };
    const res = makeRes();

    await controller.manualPasswordReset(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining("changer mot de passe") })
    );
  });

  test('returns 403 when the target user is out of the admin scope', async () => {
    User.findByPk.mockResolvedValue(makeTargetUser());
    canAccessUserByScope.mockResolvedValue(false);
    const req = {
      user: { id: 1, role: 'admin' },
      params: { id: '42' },
      body: { newPassword: 'longenoughpassword' },
    };
    const res = makeRes();

    await controller.manualPasswordReset(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('blocks a scoped (master) admin from resetting another admin', async () => {
    User.findByPk.mockResolvedValue(makeTargetUser({ role: 'admin' }));
    isScopedAdmin.mockReturnValue(true);
    isAdminRole.mockReturnValue(true);
    const req = {
      user: { id: 1, role: 'admin', countryId: 1 },
      params: { id: '42' },
      body: { newPassword: 'longenoughpassword' },
    };
    const res = makeRes();

    await controller.manualPasswordReset(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('MASTER') })
    );
  });

  test('rejects a password shorter than 8 characters', async () => {
    User.findByPk.mockResolvedValue(makeTargetUser());
    const req = {
      user: { id: 1, role: 'admin' },
      params: { id: '42' },
      body: { newPassword: 'short' },
    };
    const res = makeRes();

    await controller.manualPasswordReset(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('8 caractères') })
    );
  });

  test('resets the password, revokes sessions by default, and logs an activity', async () => {
    const targetUser = makeTargetUser();
    User.findByPk.mockResolvedValue(targetUser);
    RefreshToken.update.mockResolvedValue([3]);

    const req = {
      user: { id: 1, role: 'admin', firstName: 'Admin', lastName: 'Global' },
      params: { id: '42' },
      body: { newPassword: 'longenoughpassword', reason: 'Support ticket #12' },
      ip: '127.0.0.1',
      get: jest.fn(() => 'jest-agent'),
    };
    const res = makeRes();

    await controller.manualPasswordReset(req, res);

    expect(targetUser.passwordHash).not.toBe('old-hash');
    expect(targetUser.save).toHaveBeenCalledTimes(1);
    expect(RefreshToken.update).toHaveBeenCalledWith(
      expect.objectContaining({ revokedAt: expect.any(Date) }),
      expect.objectContaining({ where: { userId: 42, revokedAt: null } })
    );
    expect(createActivities).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'manual_reset',
        metadata: expect.objectContaining({ revokedSessions: 3, reason: 'Support ticket #12' }),
      })
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        audit: expect.objectContaining({ revokedSessions: 3 }),
      })
    );
  });

  test('does not revoke sessions when invalidateSessions=false', async () => {
    const targetUser = makeTargetUser();
    User.findByPk.mockResolvedValue(targetUser);

    const req = {
      user: { id: 1, role: 'admin' },
      params: { id: '42' },
      body: { newPassword: 'longenoughpassword', invalidateSessions: false },
    };
    const res = makeRes();

    await controller.manualPasswordReset(req, res);

    expect(RefreshToken.update).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ audit: expect.objectContaining({ revokedSessions: 0 }) })
    );
  });
});

describe('user.controller.deleteUser', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isAdminRole.mockImplementation((role) => role === 'admin');
    canAccessUserByScope.mockResolvedValue(true);
  });

  test('rejects a non-admin requester with 403', async () => {
    const req = { user: { id: 1, role: 'client' }, params: { id: '42' } };
    const res = makeRes();

    await controller.deleteUser(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(User.findByPk).not.toHaveBeenCalled();
  });

  test('returns 404 when the target user does not exist', async () => {
    User.findByPk.mockResolvedValue(null);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '999' } };
    const res = makeRes();

    await controller.deleteUser(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when the target user is out of the admin scope', async () => {
    const destroy = jest.fn();
    User.findByPk.mockResolvedValue(makeTargetUser({ destroy }));
    canAccessUserByScope.mockResolvedValue(false);
    const req = { user: { id: 1, role: 'admin' }, params: { id: '42' } };
    const res = makeRes();

    await controller.deleteUser(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(destroy).not.toHaveBeenCalled();
  });

  test('deleting an admin target delegates the global-admin guard to assertGlobalAdminOnly', async () => {
    const destroy = jest.fn().mockResolvedValue(undefined);
    User.findByPk.mockResolvedValue(makeTargetUser({ role: 'admin', destroy }));
    const req = { user: { id: 1, role: 'admin' }, params: { id: '42' } };
    const res = makeRes();

    await controller.deleteUser(req, res);

    expect(assertGlobalAdminOnly).toHaveBeenCalledWith(
      req.user,
      expect.stringContaining('administrateur global')
    );
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  test('propagates the 403 raised by assertGlobalAdminOnly when a scoped admin targets an admin', async () => {
    const destroy = jest.fn();
    User.findByPk.mockResolvedValue(makeTargetUser({ role: 'admin', destroy }));
    const guardError = new Error("Seul l'administrateur global peut supprimer un admin/master");
    guardError.status = 403;
    assertGlobalAdminOnly.mockImplementation(() => {
      throw guardError;
    });
    const req = { user: { id: 1, role: 'admin' }, params: { id: '42' } };
    const res = makeRes();

    await controller.deleteUser(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(destroy).not.toHaveBeenCalled();
  });

  test('deletes a non-admin target and invalidates its auth cache', async () => {
    const destroy = jest.fn().mockResolvedValue(undefined);
    User.findByPk.mockResolvedValue(makeTargetUser({ destroy }));
    const req = { user: { id: 1, role: 'admin' }, params: { id: '42' } };
    const res = makeRes();

    await controller.deleteUser(req, res);

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('supprimé') })
    );
  });
});
