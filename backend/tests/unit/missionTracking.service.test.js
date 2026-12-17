'use strict';

jest.mock('../../models', () => ({
  Provider: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
  },
  TradeCategory: {
    findByPk: jest.fn(),
  },
  Vehicle: {
    findByPk: jest.fn(),
  },
  ExecutorLocation: {
    findOne: jest.fn(),
  },
  MissionRating: {
    findOne: jest.fn(),
  },
}));

jest.mock('../../src/services/distanceMatrix.service', () => ({
  getDistanceMatrix: jest.fn(),
}));

jest.mock('../../src/services/servicePaymentState.service', () => ({
  getServicePaymentState: jest.fn(),
}));

jest.mock('../../src/services/missionCompletion.service', () => ({
  getCompletionState: jest.fn(),
}));

jest.mock('../../src/services/missionSafety.service', () => ({
  getMissionStartCode: jest.fn(() => 'START-CODE'),
  resolveAssistancePhone: jest.fn(),
  serializeOptionalPosition: jest.fn(),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { Provider, TradeCategory, Vehicle, ExecutorLocation, MissionRating } = require('../../models');
const { getDistanceMatrix } = require('../../src/services/distanceMatrix.service');
const { getServicePaymentState } = require('../../src/services/servicePaymentState.service');
const { getCompletionState } = require('../../src/services/missionCompletion.service');
const { resolveAssistancePhone, serializeOptionalPosition } = require('../../src/services/missionSafety.service');
const {
  resolveMissionTrackingAccess,
  buildMissionTrackingView,
} = require('../../src/services/missionTracking.service');

function makeService(overrides = {}) {
  return {
    id: 1,
    clientId: 42,
    agentId: null,
    providerId: null,
    vehicleId: null,
    executionType: 'provider',
    parentServiceId: null,
    tradeCategoryId: null,
    missionStatus: 'ASSIGNED',
    latitude: '5.3',
    longitude: '-4.0',
    pickupLatitude: null,
    pickupLongitude: null,
    startAuthorizedAt: null,
    budget: 1000,
    currency: 'XOF',
    title: 'Mission',
    status: 'in_progress',
    address: 'Adresse',
    startAuthorizationMethod: null,
    packageHandling: null,
    collectedAmount: null,
    pickupAddress: null,
    requestedVehicleType: null,
    packageType: null,
    recipientName: null,
    recipientPhone: null,
    acceptanceDeadlineAt: null,
    ...overrides,
  };
}

describe('missionTracking.service.resolveMissionTrackingAccess', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('a client is always denied on an internal sub-mission, even if clientId matches', async () => {
    const result = await resolveMissionTrackingAccess({
      service: makeService({ parentServiceId: 7, clientId: 42 }),
      actor: { id: 42, role: 'client' },
    });

    expect(result).toEqual({ allowed: false, isExecutor: false });
  });

  test('the owning client is allowed, not flagged as executor', async () => {
    const result = await resolveMissionTrackingAccess({
      service: makeService({ clientId: 42 }),
      actor: { id: 42, role: 'client' },
    });

    expect(result).toEqual({ allowed: true, isExecutor: false });
  });

  test('a client who does not own the mission is denied', async () => {
    const result = await resolveMissionTrackingAccess({
      service: makeService({ clientId: 42 }),
      actor: { id: 99, role: 'client' },
    });

    expect(result.allowed).toBe(false);
  });

  test('an agent executor (executionType=agent) is allowed and flagged as executor', async () => {
    const result = await resolveMissionTrackingAccess({
      service: makeService({ agentId: 5, executionType: 'agent' }),
      actor: { id: 5, role: 'agent' },
    });

    expect(result).toEqual({ allowed: true, isExecutor: true });
  });

  test('a supervising agent (executionType=provider) is allowed but not flagged as executor', async () => {
    const result = await resolveMissionTrackingAccess({
      service: makeService({ agentId: 5, executionType: 'provider' }),
      actor: { id: 5, role: 'agent' },
    });

    expect(result).toEqual({ allowed: true, isExecutor: false });
  });

  test('an agent not assigned to the mission is denied', async () => {
    const result = await resolveMissionTrackingAccess({
      service: makeService({ agentId: 5 }),
      actor: { id: 99, role: 'agent' },
    });

    expect(result.allowed).toBe(false);
  });

  test('the assigned provider is allowed and flagged as executor', async () => {
    Provider.findOne.mockResolvedValue({ id: 8 });

    const result = await resolveMissionTrackingAccess({
      service: makeService({ providerId: 8 }),
      actor: { id: 123, role: 'provider' },
    });

    expect(result).toEqual({ allowed: true, isExecutor: true });
  });

  test('a provider actor with no provider record is denied', async () => {
    Provider.findOne.mockResolvedValue(null);

    const result = await resolveMissionTrackingAccess({
      service: makeService({ providerId: 8 }),
      actor: { id: 123, role: 'provider' },
    });

    expect(result.allowed).toBe(false);
  });

  test('a provider not matching the assigned provider is denied', async () => {
    Provider.findOne.mockResolvedValue({ id: 9 });

    const result = await resolveMissionTrackingAccess({
      service: makeService({ providerId: 8 }),
      actor: { id: 123, role: 'provider' },
    });

    expect(result.allowed).toBe(false);
  });

  test('an unrecognized role is denied', async () => {
    const result = await resolveMissionTrackingAccess({
      service: makeService(),
      actor: { id: 1, role: 'guest' },
    });

    expect(result.allowed).toBe(false);
  });
});

describe('missionTracking.service.buildMissionTrackingView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ExecutorLocation.findOne.mockResolvedValue(null);
    serializeOptionalPosition.mockReturnValue(null);
    MissionRating.findOne.mockResolvedValue(null);
    resolveAssistancePhone.mockResolvedValue('+223 00 00 00 00');
    getCompletionState.mockResolvedValue({ ready: true });
    getServicePaymentState.mockResolvedValue(null);
  });

  test('computes ETA toward the pickup point while heading there (ASSIGNED/EN_ROUTE)', async () => {
    serializeOptionalPosition.mockReturnValue({ latitude: 1, longitude: 1, isStale: false });
    getDistanceMatrix.mockResolvedValue({ rows: [[{ status: 'OK', durationSeconds: 600 }]] });

    const result = await buildMissionTrackingView({
      service: makeService({ missionStatus: 'ASSIGNED', pickupLatitude: '5.4', pickupLongitude: '-4.1' }),
      actor: { id: 42, role: 'client' },
      skipEta: false,
    });

    expect(getDistanceMatrix).toHaveBeenCalledWith(
      [{ lat: 1, lng: 1 }],
      [{ lat: 5.4, lng: -4.1 }]
    );
    expect(result.etaMinutes).toBe(10);
  });

  test('computes ETA toward the destination when not heading to a pickup point', async () => {
    serializeOptionalPosition.mockReturnValue({ latitude: 1, longitude: 1, isStale: false });
    getDistanceMatrix.mockResolvedValue({ rows: [[{ status: 'OK', durationSeconds: 120 }]] });

    const result = await buildMissionTrackingView({
      service: makeService({ missionStatus: 'IN_PROGRESS' }),
      actor: { id: 42, role: 'client' },
      skipEta: false,
    });

    expect(getDistanceMatrix).toHaveBeenCalledWith([{ lat: 1, lng: 1 }], [{ lat: 5.3, lng: -4 }]);
    expect(result.etaMinutes).toBe(2);
  });

  test('skips the ETA call when skipEta is true', async () => {
    serializeOptionalPosition.mockReturnValue({ latitude: 1, longitude: 1, isStale: false });

    const result = await buildMissionTrackingView({
      service: makeService({ missionStatus: 'IN_PROGRESS' }),
      actor: { id: 42, role: 'client' },
      skipEta: true,
    });

    expect(getDistanceMatrix).not.toHaveBeenCalled();
    expect(result.etaMinutes).toBeNull();
  });

  test('skips the ETA call when the position is stale', async () => {
    serializeOptionalPosition.mockReturnValue({ latitude: 1, longitude: 1, isStale: true });

    await buildMissionTrackingView({
      service: makeService({ missionStatus: 'IN_PROGRESS' }),
      actor: { id: 42, role: 'client' },
      skipEta: false,
    });

    expect(getDistanceMatrix).not.toHaveBeenCalled();
  });

  test('skips the ETA call when no target coordinates are finite', async () => {
    serializeOptionalPosition.mockReturnValue({ latitude: 1, longitude: 1, isStale: false });

    await buildMissionTrackingView({
      service: makeService({ missionStatus: 'IN_PROGRESS', latitude: undefined, longitude: undefined }),
      actor: { id: 42, role: 'client' },
      skipEta: false,
    });

    expect(getDistanceMatrix).not.toHaveBeenCalled();
  });

  test('includes the plate in the provider DTO for a mobilité mission without an assigned vehicle', async () => {
    TradeCategory.findByPk.mockResolvedValue({ slug: 'mobilite' });
    const toPublicDTO = jest.fn(() => ({ id: 8 }));
    Provider.findByPk.mockResolvedValue({ toPublicDTO });

    await buildMissionTrackingView({
      service: makeService({ tradeCategoryId: 3, providerId: 8, vehicleId: null }),
      actor: { id: 42, role: 'client' },
      skipEta: true,
    });

    expect(toPublicDTO).toHaveBeenCalledWith({ includePlate: true });
  });

  test('hides the plate once a specific vehicle is assigned', async () => {
    TradeCategory.findByPk.mockResolvedValue({ slug: 'mobilite' });
    const toPublicDTO = jest.fn(() => ({ id: 8 }));
    Provider.findByPk.mockResolvedValue({ toPublicDTO });
    const vehicleToPublicDTO = jest.fn(() => ({ id: 55 }));
    Vehicle.findByPk.mockResolvedValue({ toPublicDTO: vehicleToPublicDTO });

    const result = await buildMissionTrackingView({
      service: makeService({ tradeCategoryId: 3, providerId: 8, vehicleId: 55 }),
      actor: { id: 42, role: 'client' },
      skipEta: true,
    });

    expect(toPublicDTO).toHaveBeenCalledWith({ includePlate: false });
    expect(result.vehicle).toEqual({ id: 55 });
  });

  test('does not build a vehicle DTO outside mobilité', async () => {
    TradeCategory.findByPk.mockResolvedValue({ slug: 'menage' });

    const result = await buildMissionTrackingView({
      service: makeService({ tradeCategoryId: 3, vehicleId: 55 }),
      actor: { id: 42, role: 'client' },
      skipEta: true,
    });

    expect(Vehicle.findByPk).not.toHaveBeenCalled();
    expect(result.vehicle).toBeNull();
  });

  test('exposes the start code to the client when the mission is not yet start-authorized', async () => {
    TradeCategory.findByPk.mockResolvedValue({ slug: 'mobilite' });

    const result = await buildMissionTrackingView({
      service: makeService({
        tradeCategoryId: 3,
        missionStatus: 'SEARCHING_EXECUTOR',
        startAuthorizedAt: null,
      }),
      actor: { id: 42, role: 'client' },
      skipEta: true,
    });

    expect(result.startCode).toBe('START-CODE');
  });

  test('hides the start code once the mission is start-authorized', async () => {
    TradeCategory.findByPk.mockResolvedValue({ slug: 'mobilite' });

    const result = await buildMissionTrackingView({
      service: makeService({
        tradeCategoryId: 3,
        missionStatus: 'SEARCHING_EXECUTOR',
        startAuthorizedAt: new Date(),
      }),
      actor: { id: 42, role: 'client' },
      skipEta: true,
    });

    expect(result.startCode).toBeNull();
  });

  test('fetches the payment state only for the client role', async () => {
    getServicePaymentState.mockResolvedValue({ paid: true });

    const result = await buildMissionTrackingView({
      service: makeService(),
      actor: { id: 42, role: 'client' },
      skipEta: true,
    });

    expect(result.paymentState).toEqual({ paid: true });

    const providerResult = await buildMissionTrackingView({
      service: makeService(),
      actor: { id: 8, role: 'provider' },
      skipEta: true,
    });

    expect(getServicePaymentState).toHaveBeenCalledTimes(1);
    expect(providerResult.paymentState).toBeNull();
  });

  test('swallows payment state failures and returns null instead of throwing', async () => {
    getServicePaymentState.mockRejectedValue(new Error('payment service down'));

    const result = await buildMissionTrackingView({
      service: makeService(),
      actor: { id: 42, role: 'client' },
      skipEta: true,
    });

    expect(result.paymentState).toBeNull();
  });

  test('builds a null destination when the coordinates are not finite', async () => {
    const result = await buildMissionTrackingView({
      service: makeService({ latitude: undefined, longitude: undefined }),
      actor: { id: 42, role: 'client' },
      skipEta: true,
    });

    expect(result.destination).toBeNull();
  });

  test('builds the destination object from finite coordinates', async () => {
    const result = await buildMissionTrackingView({
      service: makeService({ latitude: '5.3', longitude: '-4.0', address: 'Plateau' }),
      actor: { id: 42, role: 'client' },
      skipEta: true,
    });

    expect(result.destination).toEqual({ latitude: 5.3, longitude: -4, address: 'Plateau' });
  });
});
