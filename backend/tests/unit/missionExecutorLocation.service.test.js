'use strict';

jest.mock('../../models', () => ({
  ExecutorLocation: {
    create: jest.fn(),
  },
  Provider: {
    findOne: jest.fn(),
  },
}));

jest.mock('../../src/services/providerPresence.service', () => ({
  upsertProviderLiveLocation: jest.fn(),
}));

const { ExecutorLocation, Provider } = require('../../models');
const { upsertProviderLiveLocation } = require('../../src/services/providerPresence.service');
const {
  resolveExecutorForLocationPing,
  recordExecutorLocationPing,
} = require('../../src/services/missionExecutorLocation.service');

describe('missionExecutorLocation.service.resolveExecutorForLocationPing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('an agent supervising the mission resolves as agent executor', async () => {
    const service = { agentId: 5 };
    const result = await resolveExecutorForLocationPing({ service, actor: { id: 5, role: 'agent' } });
    expect(result).toEqual({ executorType: 'agent', executorId: 5 });
  });

  test('an agent not supervising the mission is rejected', async () => {
    const service = { agentId: 5 };
    await expect(
      resolveExecutorForLocationPing({ service, actor: { id: 9, role: 'agent' } })
    ).rejects.toMatchObject({ status: 403, message: 'Accès interdit' });
  });

  test('the assigned provider resolves as provider executor', async () => {
    Provider.findOne.mockResolvedValue({ id: 42 });
    const service = { providerId: 42 };
    const result = await resolveExecutorForLocationPing({ service, actor: { id: 7, role: 'provider' } });
    expect(result).toEqual({ executorType: 'provider', executorId: 42 });
    expect(Provider.findOne).toHaveBeenCalledWith({ where: { userId: 7 } });
  });

  test('a provider without a matching Provider row is rejected', async () => {
    Provider.findOne.mockResolvedValue(null);
    await expect(
      resolveExecutorForLocationPing({ service: { providerId: 42 }, actor: { id: 7, role: 'provider' } })
    ).rejects.toMatchObject({ status: 403 });
  });

  test('a provider not assigned to this mission is rejected', async () => {
    Provider.findOne.mockResolvedValue({ id: 99 });
    await expect(
      resolveExecutorForLocationPing({ service: { providerId: 42 }, actor: { id: 7, role: 'provider' } })
    ).rejects.toMatchObject({ status: 403 });
  });

  test('any other role is rejected', async () => {
    await expect(
      resolveExecutorForLocationPing({ service: {}, actor: { id: 1, role: 'client' } })
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe('missionExecutorLocation.service.recordExecutorLocationPing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ExecutorLocation.create.mockResolvedValue({ id: 1 });
  });

  test('persists the ping for an agent, without touching live location', async () => {
    const service = { id: 10, vehicleId: null };
    const location = await recordExecutorLocationPing({
      service,
      executorType: 'agent',
      executorId: 5,
      latitude: 1,
      longitude: 2,
    });

    expect(location).toEqual({ id: 1 });
    expect(ExecutorLocation.create).toHaveBeenCalledWith(
      expect.objectContaining({ executorType: 'agent', executorId: 5, serviceId: 10, latitude: 1, longitude: 2 })
    );
    expect(upsertProviderLiveLocation).not.toHaveBeenCalled();
  });

  test('a provider with a vehicle attached also updates the live location', async () => {
    const service = { id: 10, vehicleId: 3 };
    await recordExecutorLocationPing({
      service,
      executorType: 'provider',
      executorId: 42,
      latitude: 1,
      longitude: 2,
      accuracyMeters: 5,
      headingDegrees: 90,
    });

    expect(upsertProviderLiveLocation).toHaveBeenCalledWith({
      providerId: 42,
      vehicleId: 3,
      latitude: 1,
      longitude: 2,
      accuracyMeters: 5,
      headingDegrees: 90,
    });
  });

  test('a provider without a vehicle attached does not update the live location', async () => {
    const service = { id: 10, vehicleId: null };
    await recordExecutorLocationPing({ service, executorType: 'provider', executorId: 42, latitude: 1, longitude: 2 });
    expect(upsertProviderLiveLocation).not.toHaveBeenCalled();
  });
});
