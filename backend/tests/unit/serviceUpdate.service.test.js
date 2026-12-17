'use strict';

jest.mock('../../models', () => ({
  Task: {
    count: jest.fn(),
  },
  Transaction: {
    count: jest.fn(),
  },
  Property: {
    findByPk: jest.fn(),
  },
  User: {
    findByPk: jest.fn(),
  },
  MissionCoordination: {
    findOne: jest.fn(),
  },
}));

jest.mock('../../src/utils/geoScope', () => ({
  canAccessGeoResource: jest.fn(),
  getCountryIdByIso: jest.fn(),
}));

jest.mock('../../src/services/executionTerritory.service', () => ({
  resolveExecutionTerritory: jest.fn(),
}));

jest.mock('../../src/services/localCatalog.service', () => ({
  isServiceAvailable: jest.fn(),
}));

const { Task, Transaction, Property, User, MissionCoordination } = require('../../models');
const { canAccessGeoResource } = require('../../src/utils/geoScope');
const { resolveExecutionTerritory } = require('../../src/services/executionTerritory.service');
const { isServiceAvailable } = require('../../src/services/localCatalog.service');
const { resolveServiceUpdate } = require('../../src/services/serviceUpdate.service');

function makeService(overrides = {}) {
  return {
    id: 10,
    clientId: 7,
    agentId: null,
    status: 'created',
    type: 'errand',
    currency: 'XOF',
    countryId: 1,
    regionId: null,
    tradeCategoryId: null,
    ...overrides,
  };
}

describe('serviceUpdate.service.resolveServiceUpdate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
  });

  test('throws 400 for an invalid type', async () => {
    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService(),
        body: { type: 'not-a-type' },
      })
    ).rejects.toMatchObject({ status: 400, message: 'Type de service invalide' });
  });

  test('throws 400 for an invalid status', async () => {
    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService(),
        body: { status: 'not-a-status' },
      })
    ).rejects.toMatchObject({ status: 400, message: 'Statut de service invalide' });
  });

  test('throws 409 when a coordination record exists and the status actually changes', async () => {
    MissionCoordination.findOne.mockResolvedValue({ id: 99 });

    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService({ status: 'created' }),
        body: { status: 'in_progress' },
      })
    ).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('démarrage'),
    });
  });

  test('allows a status "change" to the same value even with a coordination record', async () => {
    MissionCoordination.findOne.mockResolvedValue({ id: 99 });

    const updates = await resolveServiceUpdate({
      actor: { id: 1, role: 'admin' },
      service: makeService({ status: 'created' }),
      body: { status: 'created' },
    });

    expect(updates.status).toBe('created');
  });

  test('normalizes a comma-decimal budget', async () => {
    const updates = await resolveServiceUpdate({
      actor: { id: 1, role: 'admin' },
      service: makeService(),
      body: { budget: '1 234,5'.replace(' ', '') },
    });

    expect(updates.budget).toBe(1234.5);
  });

  test('throws 400 when the new property does not exist', async () => {
    Property.findByPk.mockResolvedValue(null);

    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService(),
        body: { propertyId: 55 },
      })
    ).rejects.toMatchObject({ status: 400, message: 'Bien immobilier introuvable' });
  });

  test('throws 403 when the new property does not belong to the service client', async () => {
    Property.findByPk.mockResolvedValue({ id: 55, ownerId: 999, countryId: 1, regionId: null });

    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService({ clientId: 7 }),
        body: { propertyId: 55 },
      })
    ).rejects.toMatchObject({
      status: 403,
      message: "Ce bien n'appartient pas à l'utilisateur connecté",
    });
  });

  test('clears propertyId when given a falsy value', async () => {
    const updates = await resolveServiceUpdate({
      actor: { id: 1, role: 'admin' },
      service: makeService(),
      body: { propertyId: 0 },
    });

    expect(updates.propertyId).toBeNull();
    expect(Property.findByPk).not.toHaveBeenCalled();
  });

  test('adopts the new property territory when owned by the right client', async () => {
    Property.findByPk.mockResolvedValue({ id: 55, ownerId: 7, countryId: 3, regionId: 9 });
    resolveExecutionTerritory.mockResolvedValue({ countryId: 3 });
    isServiceAvailable.mockResolvedValue(true);

    const updates = await resolveServiceUpdate({
      actor: { id: 1, role: 'admin' },
      service: makeService({ clientId: 7, countryId: 1, regionId: null }),
      body: { propertyId: 55 },
    });

    expect(updates.propertyId).toBe(55);
    expect(updates.countryId).toBe(3);
    expect(updates.regionId).toBe(9);
  });

  test('throws 403 when the actor is outside the resulting geo scope', async () => {
    canAccessGeoResource.mockReturnValue(false);

    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService(),
        body: { title: 'Nouveau titre' },
      })
    ).rejects.toMatchObject({ status: 403, message: 'Mise à jour hors scope géographique' });
  });

  test('throws 409 when moving the territory of a service that already started', async () => {
    Property.findByPk.mockResolvedValue({ id: 55, ownerId: 7, countryId: 3, regionId: null });

    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService({ clientId: 7, status: 'in_progress', countryId: 1 }),
        body: { propertyId: 55 },
      })
    ).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('périmètre ne peut plus être déplacé'),
    });
  });

  test('throws 409 when moving the territory of a service that already has history (tasks/transactions)', async () => {
    Property.findByPk.mockResolvedValue({ id: 55, ownerId: 7, countryId: 3, regionId: null });
    Task.count.mockResolvedValue(1);
    Transaction.count.mockResolvedValue(0);

    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService({ clientId: 7, status: 'created', countryId: 1 }),
        body: { propertyId: 55 },
      })
    ).rejects.toMatchObject({ status: 409 });
  });

  test('throws 400 when the new territory cannot be resolved', async () => {
    Property.findByPk.mockResolvedValue({ id: 55, ownerId: 7, countryId: 3, regionId: null });
    Task.count.mockResolvedValue(0);
    Transaction.count.mockResolvedValue(0);
    resolveExecutionTerritory.mockResolvedValue({ error: 'Pays introuvable' });

    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService({ clientId: 7, status: 'created', countryId: 1 }),
        body: { propertyId: 55 },
      })
    ).rejects.toMatchObject({ status: 400, message: 'Pays introuvable' });
  });

  test('throws 409 when the assigned agent no longer covers the new territory', async () => {
    Property.findByPk.mockResolvedValue({ id: 55, ownerId: 7, countryId: 3, regionId: null });
    Task.count.mockResolvedValue(0);
    Transaction.count.mockResolvedValue(0);
    resolveExecutionTerritory.mockResolvedValue({ countryId: 3 });
    User.findByPk.mockResolvedValue({ id: 2, role: 'agent', country: null, countryId: null });
    canAccessGeoResource.mockImplementation((_resource, actor) => actor?.role !== 'agent');
    isServiceAvailable.mockResolvedValue(true);

    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService({ clientId: 7, status: 'created', countryId: 1, agentId: 2 }),
        body: { propertyId: 55 },
      })
    ).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('ne couvre pas le nouveau périmètre'),
    });
  });

  test('throws 409 when the local catalog does not offer the service for the new type', async () => {
    isServiceAvailable.mockResolvedValue(false);

    await expect(
      resolveServiceUpdate({
        actor: { id: 1, role: 'admin' },
        service: makeService({ type: 'errand' }),
        body: { type: 'other' },
      })
    ).rejects.toMatchObject({
      status: 409,
      message: 'Service indisponible dans le catalogue local actif',
    });
  });

  test('resolves a minimal happy path without touching territory/catalog checks', async () => {
    const updates = await resolveServiceUpdate({
      actor: { id: 1, role: 'admin' },
      service: makeService(),
      body: { title: 'Nouveau titre' },
    });

    expect(updates).toEqual({ title: 'Nouveau titre' });
    expect(resolveExecutionTerritory).not.toHaveBeenCalled();
    expect(isServiceAvailable).not.toHaveBeenCalled();
  });
});
