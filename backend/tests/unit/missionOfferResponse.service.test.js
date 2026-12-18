'use strict';

jest.mock('../../models', () => ({
  Service: {
    update: jest.fn(),
    findByPk: jest.fn(),
  },
  TradeCategory: {
    findByPk: jest.fn(),
  },
  Provider: {
    findOne: jest.fn(),
  },
  sequelize: {
    transaction: jest.fn((fn) => fn({ LOCK: { UPDATE: 'UPDATE' } })),
  },
}));

jest.mock('../../src/services/mobilityCompliance.service', () => ({
  findEligibleVehicleForProvider: jest.fn(),
}));

jest.mock('../../src/services/missionStatus.service', () => ({
  transitionMissionStatus: jest.fn(),
}));

const { Service, TradeCategory, Provider } = require('../../models');
const { findEligibleVehicleForProvider } = require('../../src/services/mobilityCompliance.service');
const { transitionMissionStatus } = require('../../src/services/missionStatus.service');
const { acceptMissionOffer, declineMissionOffer } = require('../../src/services/missionOfferResponse.service');

describe('missionOfferResponse.service.acceptMissionOffer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('rejects an actor who is not the assigned provider', async () => {
    Provider.findOne.mockResolvedValue({ id: 1, status: 'active' });
    const service = { id: 10, providerId: 2, reload: jest.fn() };

    await expect(acceptMissionOffer({ service, actor: { id: 1 } })).rejects.toMatchObject({
      status: 403,
      message: 'Accès interdit',
    });
  });

  test('rejects an inactive provider', async () => {
    Provider.findOne.mockResolvedValue({ id: 1, status: 'suspended' });
    const service = { id: 10, providerId: 1 };

    await expect(acceptMissionOffer({ service, actor: { id: 1 } })).rejects.toMatchObject({
      status: 400,
      message: "Le chauffeur n'est plus actif",
    });
  });

  test('rejects a mission without a pending acceptance window', async () => {
    Provider.findOne.mockResolvedValue({ id: 1, status: 'active' });
    const service = { id: 10, providerId: 1, acceptanceDeadlineAt: null };

    await expect(acceptMissionOffer({ service, actor: { id: 1 } })).rejects.toMatchObject({
      status: 400,
      message: 'Aucune acceptation en attente pour cette mission',
    });
  });

  test('a mobility ride without an attached vehicle is rejected', async () => {
    Provider.findOne.mockResolvedValue({ id: 1, status: 'active' });
    TradeCategory.findByPk.mockResolvedValue({ slug: 'mobilite' });
    const service = { id: 10, providerId: 1, acceptanceDeadlineAt: new Date(), tradeCategoryId: 3, vehicleId: null };

    await expect(acceptMissionOffer({ service, actor: { id: 1 } })).rejects.toMatchObject({
      status: 400,
      message: 'Aucun vehicule conforme attache a cette course',
    });
  });

  test('a mobility ride with a non-eligible vehicle is rejected with complianceIssues', async () => {
    Provider.findOne.mockResolvedValue({ id: 1, status: 'active' });
    TradeCategory.findByPk.mockResolvedValue({ slug: 'mobilite' });
    findEligibleVehicleForProvider.mockResolvedValue({
      vehicle: null,
      driverIssues: ['permis expiré'],
      vehicleIssues: ['assurance expirée'],
    });
    const service = {
      id: 10,
      providerId: 1,
      acceptanceDeadlineAt: new Date(),
      tradeCategoryId: 3,
      vehicleId: 5,
      requestedVehicleType: 'car',
    };

    await expect(acceptMissionOffer({ service, actor: { id: 1 } })).rejects.toMatchObject({
      status: 400,
      complianceIssues: ['permis expiré', 'assurance expirée'],
    });
  });

  test('a non-mobility ride skips the compliance check entirely', async () => {
    Provider.findOne.mockResolvedValue({ id: 1, status: 'active' });
    TradeCategory.findByPk.mockResolvedValue({ slug: 'livraison' });
    Service.update.mockResolvedValue([1]);
    const service = {
      id: 10,
      providerId: 1,
      acceptanceDeadlineAt: new Date(),
      tradeCategoryId: 3,
      reload: jest.fn().mockResolvedValue(undefined),
    };

    await acceptMissionOffer({ service, actor: { id: 1 } });
    expect(findEligibleVehicleForProvider).not.toHaveBeenCalled();
  });

  test('a concurrently reassigned/expired offer is rejected with 409', async () => {
    Provider.findOne.mockResolvedValue({ id: 1, status: 'active' });
    Service.update.mockResolvedValue([0]);
    const service = { id: 10, providerId: 1, acceptanceDeadlineAt: new Date(), tradeCategoryId: null };

    await expect(acceptMissionOffer({ service, actor: { id: 1 } })).rejects.toMatchObject({
      status: 409,
      message: "L'offre a expire ou la course a deja change d'affectation",
    });
  });

  test('a successful acceptance updates then reloads the service', async () => {
    Provider.findOne.mockResolvedValue({ id: 1, status: 'active' });
    Service.update.mockResolvedValue([1]);
    const reload = jest.fn().mockResolvedValue(undefined);
    const service = { id: 10, providerId: 1, acceptanceDeadlineAt: new Date(), tradeCategoryId: null, reload };

    const result = await acceptMissionOffer({ service, actor: { id: 1 } });
    expect(reload).toHaveBeenCalled();
    expect(result).toBe(service);
  });
});

describe('missionOfferResponse.service.declineMissionOffer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('rejects an actor with no Provider row at all', async () => {
    Provider.findOne.mockResolvedValue(null);
    await expect(declineMissionOffer({ missionId: 10, actor: { id: 1 } })).rejects.toMatchObject({
      status: 403,
      message: 'Accès interdit',
    });
    expect(Service.findByPk).not.toHaveBeenCalled();
  });

  test('throws 404 when the mission does not exist', async () => {
    Provider.findOne.mockResolvedValue({ id: 1 });
    Service.findByPk.mockResolvedValue(null);
    await expect(declineMissionOffer({ missionId: 10, actor: { id: 1 } })).rejects.toMatchObject({ status: 404 });
  });

  test('rejects a provider not assigned to this mission', async () => {
    Provider.findOne.mockResolvedValue({ id: 1 });
    Service.findByPk.mockResolvedValue({ providerId: 2 });
    await expect(declineMissionOffer({ missionId: 10, actor: { id: 1 } })).rejects.toMatchObject({ status: 403 });
  });

  test('rejects an offer that already expired or was answered', async () => {
    Provider.findOne.mockResolvedValue({ id: 1 });
    Service.findByPk.mockResolvedValue({
      providerId: 1,
      missionStatus: 'ASSIGNED',
      acceptanceDeadlineAt: new Date(Date.now() - 1000),
    });
    await expect(declineMissionOffer({ missionId: 10, actor: { id: 1 } })).rejects.toMatchObject({ status: 409 });
  });

  test('rejects when the mission is no longer in ASSIGNED status', async () => {
    Provider.findOne.mockResolvedValue({ id: 1 });
    Service.findByPk.mockResolvedValue({
      providerId: 1,
      missionStatus: 'EN_ROUTE',
      acceptanceDeadlineAt: new Date(Date.now() + 100000),
    });
    await expect(declineMissionOffer({ missionId: 10, actor: { id: 1 } })).rejects.toMatchObject({ status: 409 });
  });

  test('a valid decline transitions the mission back to SEARCHING_EXECUTOR', async () => {
    Provider.findOne.mockResolvedValue({ id: 1 });
    const service = {
      providerId: 1,
      missionStatus: 'ASSIGNED',
      acceptanceDeadlineAt: new Date(Date.now() + 100000),
    };
    Service.findByPk.mockResolvedValue(service);
    transitionMissionStatus.mockResolvedValue({ id: 10, countryId: 3, regionId: 4 });

    const result = await declineMissionOffer({ missionId: 10, actor: { id: 1 } });

    expect(transitionMissionStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        service,
        toStatus: 'SEARCHING_EXECUTOR',
        actorType: 'provider',
        actorId: 1,
        extraFields: { providerId: null, vehicleId: null, acceptanceDeadlineAt: null },
      })
    );
    expect(result).toEqual({ updated: { id: 10, countryId: 3, regionId: 4 }, providerId: 1 });
  });
});
