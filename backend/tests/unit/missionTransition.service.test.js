'use strict';

jest.mock('../../models', () => ({
  Provider: {
    findOne: jest.fn(),
    increment: jest.fn(),
  },
  TradeCategory: {
    findByPk: jest.fn(),
  },
}));

jest.mock('../../src/utils/geoScope', () => ({
  canAccessGeoResource: jest.fn(),
}));

jest.mock('../../src/services/missionStatus.service', () => ({
  transitionMissionStatus: jest.fn(),
}));

jest.mock('../../src/services/missionAssignment.service', () => ({
  releaseMobilityProviderIfEligible: jest.fn(),
}));

jest.mock('../../src/services/providerBadge.service', () => ({
  recalcProviderBadge: jest.fn(),
}));

jest.mock('../../src/services/notification.service', () => ({
  getAdminRecipientIds: jest.fn(),
}));

jest.mock('../../src/services/activity.service', () => ({
  emitEvent: jest.fn(),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { Provider, TradeCategory } = require('../../models');
const { canAccessGeoResource } = require('../../src/utils/geoScope');
const { transitionMissionStatus } = require('../../src/services/missionStatus.service');
const { releaseMobilityProviderIfEligible } = require('../../src/services/missionAssignment.service');
const { recalcProviderBadge } = require('../../src/services/providerBadge.service');
const { getAdminRecipientIds } = require('../../src/services/notification.service');
const { emitEvent } = require('../../src/services/activity.service');
const {
  resolveMissionTransitionAuthorization,
  applyPostTransitionEffects,
} = require('../../src/services/missionTransition.service');

describe('missionTransition.service.resolveMissionTransitionAuthorization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('admin is allowed for a non-dispute status when in geo scope', async () => {
    canAccessGeoResource.mockReturnValue(true);

    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1 },
      actor: { id: 1, role: 'admin' },
      toStatus: 'ASSIGNED',
    });

    expect(result).toEqual({ allowed: true, actorType: 'admin' });
  });

  test('admin is never allowed for dispute-managed statuses, even with geo access', async () => {
    canAccessGeoResource.mockReturnValue(true);

    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1 },
      actor: { id: 1, role: 'admin' },
      toStatus: 'DISPUTED',
    });

    expect(result.allowed).toBe(false);
  });

  test('admin is not allowed outside their geo scope', async () => {
    canAccessGeoResource.mockReturnValue(false);

    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1 },
      actor: { id: 1, role: 'admin' },
      toStatus: 'ASSIGNED',
    });

    expect(result.allowed).toBe(false);
  });

  test('a client can validate their own mission', async () => {
    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1, clientId: 42 },
      actor: { id: 42, role: 'client' },
      toStatus: 'VALIDATED',
    });

    expect(result).toEqual({ allowed: true, actorType: 'client' });
  });

  test('a client cannot act on a mission that is not theirs', async () => {
    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1, clientId: 42 },
      actor: { id: 99, role: 'client' },
      toStatus: 'VALIDATED',
    });

    expect(result.allowed).toBe(false);
  });

  test('a client cannot trigger a non client-triggerable status', async () => {
    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1, clientId: 42 },
      actor: { id: 42, role: 'client' },
      toStatus: 'IN_PROGRESS',
    });

    expect(result.allowed).toBe(false);
  });

  test('a client is always blocked on an internal sub-mission, even if clientId matches', async () => {
    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1, clientId: 42, parentServiceId: 7 },
      actor: { id: 42, role: 'client' },
      toStatus: 'VALIDATED',
    });

    expect(result).toEqual({ allowed: false, actorType: 'client' });
  });

  test('an agent executor can progress their own mission', async () => {
    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1, executionType: 'agent', agentId: 5 },
      actor: { id: 5, role: 'agent' },
      toStatus: 'EN_ROUTE',
    });

    expect(result.allowed).toBe(true);
  });

  test('a supervising agent (executionType provider) cannot drive the state machine', async () => {
    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1, executionType: 'provider', agentId: 5 },
      actor: { id: 5, role: 'agent' },
      toStatus: 'EN_ROUTE',
    });

    expect(result.allowed).toBe(false);
  });

  test('a provider executor can progress their assigned mission', async () => {
    Provider.findOne.mockResolvedValue({ id: 8 });

    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1, providerId: 8 },
      actor: { id: 123, role: 'provider' },
      toStatus: 'ON_SITE',
    });

    expect(result.allowed).toBe(true);
  });

  test('a provider with no provider record is not allowed', async () => {
    Provider.findOne.mockResolvedValue(null);

    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1, providerId: 8 },
      actor: { id: 123, role: 'provider' },
      toStatus: 'ON_SITE',
    });

    expect(result.allowed).toBe(false);
  });

  test('throws 400 when the provider is otherwise allowed but the acceptance window is still open', async () => {
    Provider.findOne.mockResolvedValue({ id: 8 });

    await expect(
      resolveMissionTransitionAuthorization({
        service: { id: 1, providerId: 8, acceptanceDeadlineAt: new Date(Date.now() + 60000) },
        actor: { id: 123, role: 'provider' },
        toStatus: 'EN_ROUTE',
      })
    ).rejects.toMatchObject({
      status: 400,
      message: "Confirmez d'abord la course (voir POST .../accept) avant de la faire progresser",
    });
  });

  test('an unrecognized role is never allowed', async () => {
    const result = await resolveMissionTransitionAuthorization({
      service: { id: 1 },
      actor: { id: 1, role: 'guest' },
      toStatus: 'VALIDATED',
    });

    expect(result.allowed).toBe(false);
  });
});

describe('missionTransition.service.applyPostTransitionEffects', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('cascades COMPLETED to VALIDATED for an internal sub-mission', async () => {
    const updatedSub = { id: 2, parentServiceId: 1, providerId: null, missionStatus: 'COMPLETED' };
    transitionMissionStatus.mockResolvedValue({ ...updatedSub, missionStatus: 'VALIDATED' });

    const result = await applyPostTransitionEffects({
      toStatus: 'COMPLETED',
      updated: updatedSub,
      rawCollectedAmount: null,
      actorId: 1,
    });

    expect(transitionMissionStatus).toHaveBeenCalledWith(
      expect.objectContaining({ toStatus: 'VALIDATED', actorType: 'system', actorId: null })
    );
    expect(result.missionStatus).toBe('VALIDATED');
  });

  test('does not notify masters when the collected amount matches the budget', async () => {
    TradeCategory.findByPk.mockResolvedValue({ slug: 'livraison' });
    const updated = { id: 3, budget: 1000, countryId: 1, regionId: null, providerId: null, tradeCategoryId: 9 };

    await applyPostTransitionEffects({
      toStatus: 'COMPLETED',
      updated,
      rawCollectedAmount: 1000.5,
      actorId: 1,
    });

    expect(getAdminRecipientIds).not.toHaveBeenCalled();
    expect(emitEvent).not.toHaveBeenCalled();
  });

  test('notifies masters when the collected amount differs from the budget on a livraison mission', async () => {
    TradeCategory.findByPk.mockResolvedValue({ slug: 'livraison' });
    getAdminRecipientIds.mockResolvedValue([1, 2]);
    const updated = { id: 3, budget: 1000, countryId: 1, regionId: null, providerId: null, tradeCategoryId: 9 };

    await applyPostTransitionEffects({
      toStatus: 'COMPLETED',
      updated,
      rawCollectedAmount: 500,
      actorId: 7,
    });

    expect(emitEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        recipients: [1, 2],
        actorId: 7,
        action: 'status_updated',
        entityId: 3,
      })
    );
  });

  test('does not notify when no mismatch exists outside livraison', async () => {
    TradeCategory.findByPk.mockResolvedValue({ slug: 'menage' });
    const updated = { id: 3, budget: 1000, countryId: 1, regionId: null, providerId: null, tradeCategoryId: 9 };

    await applyPostTransitionEffects({
      toStatus: 'COMPLETED',
      updated,
      rawCollectedAmount: 500,
      actorId: 1,
    });

    expect(emitEvent).not.toHaveBeenCalled();
  });

  test('does not notify when no admin recipient exists for the territory', async () => {
    TradeCategory.findByPk.mockResolvedValue({ slug: 'livraison' });
    getAdminRecipientIds.mockResolvedValue([]);
    const updated = { id: 3, budget: 1000, countryId: 1, regionId: null, providerId: null, tradeCategoryId: 9 };

    await applyPostTransitionEffects({
      toStatus: 'COMPLETED',
      updated,
      rawCollectedAmount: 500,
      actorId: 1,
    });

    expect(emitEvent).not.toHaveBeenCalled();
  });

  test('swallows cash reconciliation failures without throwing', async () => {
    TradeCategory.findByPk.mockRejectedValue(new Error('db down'));
    const updated = { id: 3, budget: 1000, countryId: 1, regionId: null, providerId: null, tradeCategoryId: 9 };

    await expect(
      applyPostTransitionEffects({
        toStatus: 'COMPLETED',
        updated,
        rawCollectedAmount: 500,
        actorId: 1,
      })
    ).resolves.toBe(updated);
  });

  test('increments completedMissionsCount and recalculates the badge on VALIDATED', async () => {
    const updated = { id: 4, providerId: 8 };

    await applyPostTransitionEffects({ toStatus: 'VALIDATED', updated, rawCollectedAmount: null, actorId: 1 });

    expect(Provider.increment).toHaveBeenCalledWith('completedMissionsCount', { by: 1, where: { id: 8 } });
    expect(recalcProviderBadge).toHaveBeenCalledWith(8);
  });

  test('recalculates the badge on CLOSED without incrementing completedMissionsCount', async () => {
    const updated = { id: 4, providerId: 8 };

    await applyPostTransitionEffects({ toStatus: 'CLOSED', updated, rawCollectedAmount: null, actorId: 1 });

    expect(Provider.increment).not.toHaveBeenCalled();
    expect(recalcProviderBadge).toHaveBeenCalledWith(8);
  });

  test('swallows reputation update failures without throwing', async () => {
    const updated = { id: 4, providerId: 8 };
    recalcProviderBadge.mockRejectedValue(new Error('badge service down'));

    await expect(
      applyPostTransitionEffects({ toStatus: 'VALIDATED', updated, rawCollectedAmount: null, actorId: 1 })
    ).resolves.toBe(updated);
  });

  test('releases the mobility provider on COMPLETED', async () => {
    const updated = { id: 4, providerId: 8 };

    await applyPostTransitionEffects({ toStatus: 'COMPLETED', updated, rawCollectedAmount: null, actorId: 1 });

    expect(releaseMobilityProviderIfEligible).toHaveBeenCalledWith(8);
  });

  test('releases the mobility provider on CANCELLED_BY_CLIENT', async () => {
    const updated = { id: 4, providerId: 8 };

    await applyPostTransitionEffects({
      toStatus: 'CANCELLED_BY_CLIENT',
      updated,
      rawCollectedAmount: null,
      actorId: 1,
    });

    expect(releaseMobilityProviderIfEligible).toHaveBeenCalledWith(8);
  });

  test('does not release the provider for other statuses', async () => {
    const updated = { id: 4, providerId: 8 };

    await applyPostTransitionEffects({ toStatus: 'EN_ROUTE', updated, rawCollectedAmount: null, actorId: 1 });

    expect(releaseMobilityProviderIfEligible).not.toHaveBeenCalled();
  });
});
