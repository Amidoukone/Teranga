'use strict';

jest.mock('../../models', () => ({
  Provider: {
    findOne: jest.fn(),
  },
  Service: {
    findOne: jest.fn(),
    create: jest.fn(),
  },
  TradeCategory: {
    findOne: jest.fn(),
  },
}));

jest.mock('../../src/services/missionStatus.service', () => ({
  transitionMissionStatus: jest.fn(),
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

const { Provider, Service, TradeCategory } = require('../../models');
const { transitionMissionStatus } = require('../../src/services/missionStatus.service');
const { getAdminRecipientIds } = require('../../src/services/notification.service');
const { emitEvent } = require('../../src/services/activity.service');
const {
  resolveLogisticsRequestExecutor,
  createOrReuseLogisticsRequest,
} = require('../../src/services/missionLogisticsRequest.service');

function makeParentService(overrides = {}) {
  return {
    id: 1,
    clientId: 42,
    agentId: null,
    providerId: null,
    executionType: 'provider',
    address: 'Adresse mère',
    latitude: '5.3',
    longitude: '-4.0',
    countryId: 2,
    regionId: 7,
    ...overrides,
  };
}

describe('missionLogisticsRequest.service.resolveLogisticsRequestExecutor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('an agent executor (executionType=agent) is recognized', async () => {
    const result = await resolveLogisticsRequestExecutor({
      parentService: makeParentService({ executionType: 'agent', agentId: 5 }),
      actor: { id: 5, role: 'agent' },
    });

    expect(result).toBe(true);
  });

  test('a supervising agent (executionType=provider) is not an executor', async () => {
    const result = await resolveLogisticsRequestExecutor({
      parentService: makeParentService({ executionType: 'provider', agentId: 5 }),
      actor: { id: 5, role: 'agent' },
    });

    expect(result).toBe(false);
  });

  test('an agent not matching the mission agentId is not an executor', async () => {
    const result = await resolveLogisticsRequestExecutor({
      parentService: makeParentService({ executionType: 'agent', agentId: 5 }),
      actor: { id: 99, role: 'agent' },
    });

    expect(result).toBe(false);
  });

  test('the assigned provider is recognized as executor', async () => {
    Provider.findOne.mockResolvedValue({ id: 8 });

    const result = await resolveLogisticsRequestExecutor({
      parentService: makeParentService({ providerId: 8 }),
      actor: { id: 123, role: 'provider' },
    });

    expect(result).toBe(true);
  });

  test('a provider not matching the assigned provider is not an executor', async () => {
    Provider.findOne.mockResolvedValue({ id: 9 });

    const result = await resolveLogisticsRequestExecutor({
      parentService: makeParentService({ providerId: 8 }),
      actor: { id: 123, role: 'provider' },
    });

    expect(result).toBe(false);
  });

  test('a provider actor with no provider record is not an executor', async () => {
    Provider.findOne.mockResolvedValue(null);

    const result = await resolveLogisticsRequestExecutor({
      parentService: makeParentService({ providerId: 8 }),
      actor: { id: 123, role: 'provider' },
    });

    expect(result).toBe(false);
  });

  test('a client is never an executor', async () => {
    const result = await resolveLogisticsRequestExecutor({
      parentService: makeParentService({ clientId: 42 }),
      actor: { id: 42, role: 'client' },
    });

    expect(result).toBe(false);
  });
});

describe('missionLogisticsRequest.service.createOrReuseLogisticsRequest', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('reuses an existing active sub-mission without creating a new one', async () => {
    const existing = { id: 99 };
    Service.findOne.mockResolvedValue(existing);

    const result = await createOrReuseLogisticsRequest({
      parentService: makeParentService(),
      actorId: 5,
      latitude: 1,
      longitude: 1,
      address: 'Retrait',
    });

    expect(result).toEqual({ mission: existing, created: false });
    expect(Service.create).not.toHaveBeenCalled();
    expect(TradeCategory.findOne).not.toHaveBeenCalled();
  });

  test('throws 503 when the mobilité trade category is unavailable', async () => {
    Service.findOne.mockResolvedValue(null);
    TradeCategory.findOne.mockResolvedValue(null);

    await expect(
      createOrReuseLogisticsRequest({
        parentService: makeParentService(),
        actorId: 5,
        latitude: 1,
        longitude: 1,
        address: 'Retrait',
      })
    ).rejects.toMatchObject({ status: 503, message: 'Filière Mobilité indisponible pour le moment' });

    expect(Service.create).not.toHaveBeenCalled();
  });

  test('creates the sub-mission, activates it, and notifies the admins', async () => {
    Service.findOne.mockResolvedValue(null);
    TradeCategory.findOne.mockResolvedValue({ id: 11 });
    const childService = { id: 200 };
    Service.create.mockResolvedValue(childService);
    const activated = { id: 200, missionStatus: 'SEARCHING_EXECUTOR' };
    transitionMissionStatus.mockResolvedValue(activated);
    getAdminRecipientIds.mockResolvedValue([1, 2]);

    const parentService = makeParentService();
    const result = await createOrReuseLogisticsRequest({
      parentService,
      actorId: 5,
      latitude: 12.1,
      longitude: -7.2,
      address: 'Point de retrait',
    });

    expect(Service.create).toHaveBeenCalledWith(
      expect.objectContaining({
        clientId: parentService.clientId,
        createdById: 5,
        parentServiceId: parentService.id,
        pickupAddress: 'Point de retrait',
        pickupLatitude: 12.1,
        pickupLongitude: -7.2,
        tradeCategoryId: 11,
        executionType: 'provider',
        missionStatus: 'CREATED',
      })
    );
    expect(transitionMissionStatus).toHaveBeenCalledWith(
      expect.objectContaining({ service: childService, toStatus: 'SEARCHING_EXECUTOR', actorType: 'system' })
    );
    expect(emitEvent).toHaveBeenCalledWith(
      expect.objectContaining({ recipients: [1, 2], actorId: 5, entityId: 200 })
    );
    expect(result).toEqual({ mission: activated, created: true });
  });

  test('does not notify when there is no admin recipient for the territory', async () => {
    Service.findOne.mockResolvedValue(null);
    TradeCategory.findOne.mockResolvedValue({ id: 11 });
    Service.create.mockResolvedValue({ id: 200 });
    transitionMissionStatus.mockResolvedValue({ id: 200 });
    getAdminRecipientIds.mockResolvedValue([]);

    await createOrReuseLogisticsRequest({
      parentService: makeParentService(),
      actorId: 5,
      latitude: 1,
      longitude: 1,
      address: 'Retrait',
    });

    expect(emitEvent).not.toHaveBeenCalled();
  });

  test('still returns the activated mission when the notification fails', async () => {
    Service.findOne.mockResolvedValue(null);
    TradeCategory.findOne.mockResolvedValue({ id: 11 });
    Service.create.mockResolvedValue({ id: 200 });
    const activated = { id: 200 };
    transitionMissionStatus.mockResolvedValue(activated);
    getAdminRecipientIds.mockRejectedValue(new Error('notification service down'));

    const result = await createOrReuseLogisticsRequest({
      parentService: makeParentService(),
      actorId: 5,
      latitude: 1,
      longitude: 1,
      address: 'Retrait',
    });

    expect(result).toEqual({ mission: activated, created: true });
  });
});
