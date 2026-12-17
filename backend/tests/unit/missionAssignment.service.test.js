'use strict';

jest.mock('../../models', () => ({
  Provider: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    update: jest.fn(),
  },
  TradeCategory: {},
  Service: {
    count: jest.fn(),
    update: jest.fn(),
  },
  User: {
    findByPk: jest.fn(),
  },
  Vehicle: {
    count: jest.fn(),
  },
}));

jest.mock('../../src/utils/geoScope', () => ({
  canAccessGeoResource: jest.fn(),
}));

jest.mock('../../src/utils/providerScope', () => ({
  isProviderCountryMatchesMission: jest.fn(),
}));

jest.mock('../../src/services/mobilityCompliance.service', () => ({
  findEligibleVehicleForProvider: jest.fn(),
}));

jest.mock('../../src/services/missionStatus.service', () => ({
  transitionMissionStatus: jest.fn(),
  ACTIVE_STATUSES: ['ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS'],
}));

const { Provider, Service, User, Vehicle } = require('../../models');
const { canAccessGeoResource } = require('../../src/utils/geoScope');
const { isProviderCountryMatchesMission } = require('../../src/utils/providerScope');
const { findEligibleVehicleForProvider } = require('../../src/services/mobilityCompliance.service');
const { transitionMissionStatus } = require('../../src/services/missionStatus.service');
const {
  resolveMissionAssignment,
  releaseMobilityProviderIfEligible,
  findActiveProviderForTradeCategory,
} = require('../../src/services/missionAssignment.service');

function makeService(overrides = {}) {
  return {
    id: 10,
    missionStatus: 'CREATED',
    providerId: null,
    vehicleId: null,
    agentId: null,
    tradeCategoryId: 3,
    requestedVehicleType: null,
    packageType: null,
    ...overrides,
  };
}

describe('missionAssignment.service.resolveMissionAssignment — agent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('throws 400 when agentId does not resolve to an agent user', async () => {
    User.findByPk.mockResolvedValue({ id: 5, role: 'client' });

    await expect(
      resolveMissionAssignment({
        service: makeService(),
        tradeCategory: null,
        isMobility: false,
        isDriverOnlyMission: false,
        isPickupRequiredCategory: false,
        agentId: 5,
        providerId: undefined,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({ status: 400, message: "agentId invalide : ce n'est pas un agent" });
  });

  test('throws 403 when the agent is out of the mission geo scope', async () => {
    User.findByPk.mockResolvedValue({ id: 5, role: 'agent' });
    canAccessGeoResource.mockReturnValue(false);

    await expect(
      resolveMissionAssignment({
        service: makeService(),
        tradeCategory: null,
        isMobility: false,
        isDriverOnlyMission: false,
        isPickupRequiredCategory: false,
        agentId: 5,
        providerId: undefined,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({ status: 403, message: 'Agent hors scope géographique' });
  });

  test('assigns a valid agent and flags shouldNotify', async () => {
    User.findByPk.mockResolvedValue({ id: 5, role: 'agent' });
    canAccessGeoResource.mockReturnValue(true);

    const result = await resolveMissionAssignment({
      service: makeService(),
      tradeCategory: null,
      isMobility: false,
      isDriverOnlyMission: false,
      isPickupRequiredCategory: false,
      agentId: 5,
      providerId: undefined,
      vehicleId: undefined,
      actorId: 1,
    });

    expect(result.directUpdates).toEqual({ agentId: 5 });
    expect(result.shouldNotify).toBe(true);
    expect(result.reservedMobilityProviderId).toBeNull();
  });

  test('clears the agent when agentId is null', async () => {
    const result = await resolveMissionAssignment({
      service: makeService({ agentId: 7 }),
      tradeCategory: null,
      isMobility: false,
      isDriverOnlyMission: false,
      isPickupRequiredCategory: false,
      agentId: null,
      providerId: undefined,
      vehicleId: undefined,
      actorId: 1,
    });

    expect(result.directUpdates).toEqual({ agentId: null });
    expect(result.shouldNotify).toBe(true);
    expect(User.findByPk).not.toHaveBeenCalled();
  });
});

describe('missionAssignment.service.resolveMissionAssignment — provider deassignment', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('clears an orphaned vehicle when deassigning from CREATED/SEARCHING_EXECUTOR', async () => {
    const service = makeService({ missionStatus: 'SEARCHING_EXECUTOR', vehicleId: 9, providerId: 4 });

    const result = await resolveMissionAssignment({
      service,
      tradeCategory: { slug: 'mobilite' },
      isMobility: true,
      isDriverOnlyMission: true,
      isPickupRequiredCategory: true,
      agentId: undefined,
      providerId: null,
      vehicleId: undefined,
      actorId: 1,
    });

    expect(result.directUpdates).toEqual({ vehicleId: null });
    expect(result.shouldNotify).toBe(true);
    expect(result.mobilityProviderToRelease).toBe(4);
    expect(transitionMissionStatus).not.toHaveBeenCalled();
  });

  test('transitions back to SEARCHING_EXECUTOR when deassigning from ASSIGNED/EN_ROUTE', async () => {
    const service = makeService({ missionStatus: 'ASSIGNED', providerId: 4 });
    transitionMissionStatus.mockResolvedValue({ ...service, missionStatus: 'SEARCHING_EXECUTOR' });

    const result = await resolveMissionAssignment({
      service,
      tradeCategory: { slug: 'mobilite' },
      isMobility: true,
      isDriverOnlyMission: true,
      isPickupRequiredCategory: true,
      agentId: undefined,
      providerId: null,
      vehicleId: undefined,
      actorId: 1,
    });

    expect(transitionMissionStatus).toHaveBeenCalledWith(
      expect.objectContaining({ toStatus: 'SEARCHING_EXECUTOR', actorType: 'admin', actorId: 1 })
    );
    expect(result.directUpdates).toEqual({});
    expect(result.service.missionStatus).toBe('SEARCHING_EXECUTOR');
  });

  test('throws 400 when deassigning from a non-deassignable state', async () => {
    const service = makeService({ missionStatus: 'ON_SITE', providerId: 4 });

    await expect(
      resolveMissionAssignment({
        service,
        tradeCategory: { slug: 'mobilite' },
        isMobility: true,
        isDriverOnlyMission: true,
        isPickupRequiredCategory: true,
        agentId: undefined,
        providerId: null,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({
      status: 400,
      message: 'Impossible de désassigner à ce stade, réassignez directement un autre prestataire',
    });
  });
});

describe('missionAssignment.service.resolveMissionAssignment — provider assignment (non-mobility)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('throws 400 when no active provider covers the trade category', async () => {
    Provider.findOne.mockResolvedValue(null);

    await expect(
      resolveMissionAssignment({
        service: makeService({ tradeCategoryId: 3 }),
        tradeCategory: { slug: 'menage' },
        isMobility: false,
        isDriverOnlyMission: false,
        isPickupRequiredCategory: false,
        agentId: undefined,
        providerId: 8,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({
      status: 400,
      message: 'Prestataire invalide, inactif, ou ne couvrant pas cette filière',
    });
  });

  test('throws 400 when the provider does not cover the mission country', async () => {
    Provider.findOne.mockResolvedValue({ id: 8, availabilityStatus: 'available' });
    isProviderCountryMatchesMission.mockResolvedValue(false);

    await expect(
      resolveMissionAssignment({
        service: makeService(),
        tradeCategory: { slug: 'menage' },
        isMobility: false,
        isDriverOnlyMission: false,
        isPickupRequiredCategory: false,
        agentId: undefined,
        providerId: 8,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({
      status: 400,
      message: 'Ce prestataire ne couvre pas le pays de destination de cette mission',
    });
  });

  test('throws 400 for a bulky livraison package without a car', async () => {
    Provider.findOne.mockResolvedValue({ id: 8, availabilityStatus: 'available' });
    isProviderCountryMatchesMission.mockResolvedValue(true);
    Vehicle.count.mockResolvedValue(0);

    await expect(
      resolveMissionAssignment({
        service: makeService({ packageType: 'bulky' }),
        tradeCategory: { slug: 'livraison' },
        isMobility: false,
        isDriverOnlyMission: true,
        isPickupRequiredCategory: true,
        agentId: undefined,
        providerId: 8,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({
      status: 400,
      message: 'Un véhicule adapté est requis pour un colis volumineux',
    });
  });

  test('assigns a non-mobility provider from CREATED without any reservation', async () => {
    Provider.findOne.mockResolvedValue({ id: 8, availabilityStatus: 'available' });
    isProviderCountryMatchesMission.mockResolvedValue(true);
    const service = makeService({ missionStatus: 'CREATED' });
    transitionMissionStatus
      .mockResolvedValueOnce({ ...service, missionStatus: 'SEARCHING_EXECUTOR' })
      .mockResolvedValueOnce({ ...service, missionStatus: 'ASSIGNED', providerId: 8 });

    const result = await resolveMissionAssignment({
      service,
      tradeCategory: { slug: 'menage' },
      isMobility: false,
      isDriverOnlyMission: false,
      isPickupRequiredCategory: false,
      agentId: undefined,
      providerId: 8,
      vehicleId: undefined,
      actorId: 1,
    });

    expect(Provider.update).not.toHaveBeenCalled();
    expect(result.reservedMobilityProviderId).toBeNull();
    expect(transitionMissionStatus).toHaveBeenCalledTimes(2);
    expect(result.service.missionStatus).toBe('ASSIGNED');
    expect(result.shouldNotify).toBe(true);
  });
});

describe('missionAssignment.service.resolveMissionAssignment — provider assignment (mobilité)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('throws 400 when the driver is not available', async () => {
    Provider.findOne.mockResolvedValue({ id: 8, availabilityStatus: 'busy' });
    isProviderCountryMatchesMission.mockResolvedValue(true);

    await expect(
      resolveMissionAssignment({
        service: makeService({ missionStatus: 'SEARCHING_EXECUTOR' }),
        tradeCategory: { slug: 'mobilite' },
        isMobility: true,
        isDriverOnlyMission: true,
        isPickupRequiredCategory: true,
        agentId: undefined,
        providerId: 8,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({ status: 400, message: "Ce chauffeur n'est plus disponible" });
  });

  test('throws 400 with complianceIssues when no eligible vehicle is found', async () => {
    Provider.findOne.mockResolvedValue({ id: 8, availabilityStatus: 'available' });
    isProviderCountryMatchesMission.mockResolvedValue(true);
    findEligibleVehicleForProvider.mockResolvedValue({
      vehicle: null,
      driverIssues: ['permis expiré'],
      vehicleIssues: ['assurance manquante'],
    });

    await expect(
      resolveMissionAssignment({
        service: makeService({ missionStatus: 'SEARCHING_EXECUTOR' }),
        tradeCategory: { slug: 'mobilite' },
        isMobility: true,
        isDriverOnlyMission: true,
        isPickupRequiredCategory: true,
        agentId: undefined,
        providerId: 8,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({
      status: 400,
      complianceIssues: ['permis expiré', 'assurance manquante'],
    });
  });

  test('throws 409 when the driver already has an active mission', async () => {
    Provider.findOne.mockResolvedValue({ id: 8, availabilityStatus: 'available' });
    isProviderCountryMatchesMission.mockResolvedValue(true);
    findEligibleVehicleForProvider.mockResolvedValue({ vehicle: { id: 55 } });
    Service.count.mockResolvedValue(1);

    await expect(
      resolveMissionAssignment({
        service: makeService({ missionStatus: 'SEARCHING_EXECUTOR' }),
        tradeCategory: { slug: 'mobilite' },
        isMobility: true,
        isDriverOnlyMission: true,
        isPickupRequiredCategory: true,
        agentId: undefined,
        providerId: 8,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({ status: 409, message: 'Ce chauffeur a deja une course en cours' });
  });

  test('throws 409 when the optimistic reservation loses the race', async () => {
    Provider.findOne.mockResolvedValue({ id: 8, availabilityStatus: 'available' });
    isProviderCountryMatchesMission.mockResolvedValue(true);
    findEligibleVehicleForProvider.mockResolvedValue({ vehicle: { id: 55 } });
    Service.count.mockResolvedValue(0);
    Provider.update.mockResolvedValue([0]);

    await expect(
      resolveMissionAssignment({
        service: makeService({ missionStatus: 'SEARCHING_EXECUTOR' }),
        tradeCategory: { slug: 'mobilite' },
        isMobility: true,
        isDriverOnlyMission: true,
        isPickupRequiredCategory: true,
        agentId: undefined,
        providerId: 8,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({ status: 409, message: "Ce chauffeur vient d'etre reserve" });
  });

  test('reserves the driver and assigns from SEARCHING_EXECUTOR, setting the acceptance window', async () => {
    Provider.findOne.mockResolvedValue({ id: 8, availabilityStatus: 'available' });
    isProviderCountryMatchesMission.mockResolvedValue(true);
    findEligibleVehicleForProvider.mockResolvedValue({ vehicle: { id: 55 } });
    Service.count.mockResolvedValue(0);
    Provider.update.mockResolvedValue([1]);
    const service = makeService({ missionStatus: 'SEARCHING_EXECUTOR' });
    transitionMissionStatus.mockResolvedValue({ ...service, missionStatus: 'ASSIGNED', providerId: 8, vehicleId: 55 });

    const result = await resolveMissionAssignment({
      service,
      tradeCategory: { slug: 'mobilite' },
      isMobility: true,
      isDriverOnlyMission: true,
      isPickupRequiredCategory: true,
      agentId: undefined,
      providerId: 8,
      vehicleId: undefined,
      actorId: 1,
    });

    expect(result.reservedMobilityProviderId).toBe(8);
    expect(transitionMissionStatus).toHaveBeenCalledTimes(1);
    expect(transitionMissionStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        toStatus: 'ASSIGNED',
        extraFields: expect.objectContaining({
          providerId: 8,
          vehicleId: 55,
          acceptanceDeadlineAt: expect.any(Date),
        }),
      })
    );
    expect(result.service.missionStatus).toBe('ASSIGNED');
  });

  test('reassigns a driver mid-mission via directUpdates with a mobilityAssignmentGuard, without a state transition', async () => {
    Provider.findOne.mockResolvedValue({ id: 9, availabilityStatus: 'available' });
    isProviderCountryMatchesMission.mockResolvedValue(true);
    findEligibleVehicleForProvider.mockResolvedValue({ vehicle: { id: 56 } });
    Service.count.mockResolvedValue(0);
    Provider.update.mockResolvedValue([1]);
    const service = makeService({ missionStatus: 'EN_ROUTE', providerId: 8 });

    const result = await resolveMissionAssignment({
      service,
      tradeCategory: { slug: 'mobilite' },
      isMobility: true,
      isDriverOnlyMission: true,
      isPickupRequiredCategory: true,
      agentId: undefined,
      providerId: 9,
      vehicleId: undefined,
      actorId: 1,
    });

    expect(transitionMissionStatus).not.toHaveBeenCalled();
    expect(result.directUpdates).toEqual(
      expect.objectContaining({ providerId: 9, vehicleId: 56 })
    );
    expect(result.mobilityAssignmentGuard).toEqual({ providerId: 8, missionStatus: 'EN_ROUTE' });
    expect(result.mobilityProviderToRelease).toBe(8);
    expect(result.reservedMobilityProviderId).toBe(9);
  });

  test('attaches reservedMobilityProviderId to the error when the transition fails after reservation', async () => {
    Provider.findOne.mockResolvedValue({ id: 8, availabilityStatus: 'available' });
    isProviderCountryMatchesMission.mockResolvedValue(true);
    findEligibleVehicleForProvider.mockResolvedValue({ vehicle: { id: 55 } });
    Service.count.mockResolvedValue(0);
    Provider.update.mockResolvedValue([1]);
    transitionMissionStatus.mockRejectedValue(new Error('db write failed'));

    await expect(
      resolveMissionAssignment({
        service: makeService({ missionStatus: 'SEARCHING_EXECUTOR' }),
        tradeCategory: { slug: 'mobilite' },
        isMobility: true,
        isDriverOnlyMission: true,
        isPickupRequiredCategory: true,
        agentId: undefined,
        providerId: 8,
        vehicleId: undefined,
        actorId: 1,
      })
    ).rejects.toMatchObject({ message: 'db write failed', reservedMobilityProviderId: 8 });
  });
});

describe('missionAssignment.service — releaseMobilityProviderIfEligible / findActiveProviderForTradeCategory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns false immediately when providerId is falsy', async () => {
    expect(await releaseMobilityProviderIfEligible(null)).toBe(false);
    expect(Provider.findByPk).not.toHaveBeenCalled();
  });

  test('returns false when the provider still has an active mission', async () => {
    Provider.findByPk.mockResolvedValue({ id: 8, status: 'active', tradeCategories: [{ slug: 'mobilite' }] });
    Service.count.mockResolvedValue(1);

    expect(await releaseMobilityProviderIfEligible(8)).toBe(false);
    expect(Provider.update).not.toHaveBeenCalled();
  });

  test('marks the provider available again when eligible and no active mission remains', async () => {
    Provider.findByPk.mockResolvedValue({ id: 8, status: 'active', tradeCategories: [{ slug: 'mobilite' }] });
    Service.count.mockResolvedValue(0);
    findEligibleVehicleForProvider.mockResolvedValue({ vehicle: { id: 55 } });
    Provider.update.mockResolvedValue([1]);

    expect(await releaseMobilityProviderIfEligible(8)).toBe(true);
    expect(Provider.update).toHaveBeenCalledWith(
      { availabilityStatus: 'available' },
      { where: { id: 8, availabilityStatus: 'busy' } }
    );
  });

  test('findActiveProviderForTradeCategory queries an active provider covering the given trade category', async () => {
    Provider.findOne.mockResolvedValue({ id: 8 });

    const result = await findActiveProviderForTradeCategory(8, 3);

    expect(result).toEqual({ id: 8 });
    expect(Provider.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 8, status: 'active' } })
    );
  });
});
