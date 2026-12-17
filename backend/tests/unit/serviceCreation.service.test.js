'use strict';

jest.mock('../../models', () => ({
  Country: {
    findOne: jest.fn(),
  },
  Property: {
    findByPk: jest.fn(),
  },
  TradeCategory: {
    findOne: jest.fn(),
  },
  User: {
    findByPk: jest.fn(),
  },
}));

jest.mock('../../src/utils/geoScope', () => ({
  canAccessGeoResource: jest.fn(),
  getUserGeoScope: jest.fn(),
}));

jest.mock('../../src/services/executionTerritory.service', () => ({
  resolveExecutionTerritory: jest.fn(),
}));

jest.mock('../../src/services/localCatalog.service', () => ({
  isServiceAvailable: jest.fn(),
}));

const { Country, Property, TradeCategory, User } = require('../../models');
const { canAccessGeoResource, getUserGeoScope } = require('../../src/utils/geoScope');
const { resolveExecutionTerritory } = require('../../src/services/executionTerritory.service');
const { isServiceAvailable } = require('../../src/services/localCatalog.service');
const { resolveServiceCreationContext } = require('../../src/services/serviceCreation.service');

function makeAdmin(overrides = {}) {
  return { id: 1, role: 'admin', ...overrides };
}

function makeClient(overrides = {}) {
  return { id: 7, role: 'client', countryId: 2, regionId: null, country: null, ...overrides };
}

describe('serviceCreation.service.resolveServiceCreationContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getUserGeoScope.mockReturnValue({ countryId: 2, regionId: null });
    canAccessGeoResource.mockReturnValue(true);
    resolveExecutionTerritory.mockResolvedValue({ countryId: 2, country: { currency: 'XOF' } });
    isServiceAvailable.mockResolvedValue(true);
  });

  test('throws 400 for an invalid/inactive trade category', async () => {
    TradeCategory.findOne.mockResolvedValue(null);

    await expect(
      resolveServiceCreationContext({
        actor: makeClient(),
        body: { type: 'errand', title: 'Titre', tradeCategoryId: 99 },
      })
    ).rejects.toMatchObject({ status: 400, message: 'Filière invalide ou inactive' });
  });

  test('throws 400 for an invalid service type', async () => {
    await expect(
      resolveServiceCreationContext({
        actor: makeClient(),
        body: { type: 'not-a-real-type', title: 'Titre' },
      })
    ).rejects.toMatchObject({ status: 400, message: 'Type de service invalide' });
  });

  test('throws 400 when the title is empty', async () => {
    await expect(
      resolveServiceCreationContext({
        actor: makeClient(),
        body: { type: 'errand', title: '   ' },
      })
    ).rejects.toMatchObject({ status: 400, message: 'Titre requis' });
  });

  test('throws 400 when the referenced property does not exist', async () => {
    Property.findByPk.mockResolvedValue(null);

    await expect(
      resolveServiceCreationContext({
        actor: makeClient(),
        body: { type: 'errand', title: 'Titre', propertyId: 55 },
      })
    ).rejects.toMatchObject({ status: 400, message: 'Bien immobilier introuvable' });
  });

  test('throws 400 when an admin omits clientId', async () => {
    await expect(
      resolveServiceCreationContext({
        actor: makeAdmin(),
        body: { type: 'errand', title: 'Titre' },
      })
    ).rejects.toMatchObject({ status: 400, message: 'clientId requis pour un admin' });
  });

  test('throws 400 when clientId does not resolve to a client-role user', async () => {
    User.findByPk.mockResolvedValue({ id: 9, role: 'agent' });

    await expect(
      resolveServiceCreationContext({
        actor: makeAdmin(),
        body: { type: 'errand', title: 'Titre', clientId: 9 },
      })
    ).rejects.toMatchObject({ status: 400, message: 'clientId invalide (doit être un client)' });
  });

  test('throws 400 when an admin assigns a property that belongs to another client', async () => {
    User.findByPk.mockResolvedValue(makeClient({ id: 9 }));
    Property.findByPk.mockResolvedValue({ id: 55, ownerId: 123, countryId: null, regionId: null });

    await expect(
      resolveServiceCreationContext({
        actor: makeAdmin(),
        body: { type: 'errand', title: 'Titre', clientId: 9, propertyId: 55 },
      })
    ).rejects.toMatchObject({
      status: 400,
      message: "Le bien sélectionné n'appartient pas au client choisi",
    });
  });

  test('throws 403 when a non-admin uses a property they do not own', async () => {
    Property.findByPk.mockResolvedValue({ id: 55, ownerId: 999, countryId: null, regionId: null });

    await expect(
      resolveServiceCreationContext({
        actor: makeClient({ id: 7 }),
        body: { type: 'errand', title: 'Titre', propertyId: 55 },
      })
    ).rejects.toMatchObject({
      status: 403,
      message: "Ce bien n'appartient pas à l'utilisateur connecté",
    });
  });

  test('throws 400 when the territory cannot be resolved', async () => {
    resolveExecutionTerritory.mockResolvedValue({ error: 'Pays introuvable' });

    await expect(
      resolveServiceCreationContext({
        actor: makeClient(),
        body: { type: 'errand', title: 'Titre' },
      })
    ).rejects.toMatchObject({ status: 400, message: 'Pays introuvable' });
  });

  test('throws 403 when the actor is outside the resolved geo scope', async () => {
    canAccessGeoResource.mockReturnValue(false);

    await expect(
      resolveServiceCreationContext({
        actor: makeAdmin(),
        body: { type: 'errand', title: 'Titre', clientId: 9, countryId: 3 },
      })
    ).rejects.toMatchObject({ status: 403, message: 'Création hors scope géographique' });
  });

  test('throws 409 when the local catalog does not offer this service', async () => {
    isServiceAvailable.mockResolvedValue(false);

    await expect(
      resolveServiceCreationContext({
        actor: makeClient(),
        body: { type: 'errand', title: 'Titre' },
      })
    ).rejects.toMatchObject({
      status: 409,
      message: 'Service indisponible dans le catalogue local actif',
    });
  });

  test('resolves a happy path for a self-service client without a property', async () => {
    const context = await resolveServiceCreationContext({
      actor: makeClient({ id: 7 }),
      body: { type: 'errand', title: '  Nettoyage  ' },
    });

    expect(context).toMatchObject({
      propertyId: null,
      type: 'errand',
      title: 'Nettoyage',
      tradeCategory: null,
      normalizedExecutionType: 'agent',
      targetClientId: 7,
      resolvedCountryId: 2,
      executionCountry: { currency: 'XOF' },
    });
  });

  test('derives the target client and its property/geo scope when an admin creates on behalf of a client', async () => {
    const client = makeClient({ id: 9, countryId: 4, regionId: 11 });
    User.findByPk.mockResolvedValue(client);
    getUserGeoScope.mockReturnValue({ countryId: 4, regionId: 11 });
    resolveExecutionTerritory.mockResolvedValue({ countryId: 4, country: { currency: 'XOF' } });

    const context = await resolveServiceCreationContext({
      actor: makeAdmin(),
      body: { type: 'errand', title: 'Titre', clientId: 9 },
    });

    expect(context.targetClientId).toBe(9);
    expect(context.resolvedCountryId).toBe(4);
  });

  test('falls back to legacy country resolution when no modern scope is available', async () => {
    getUserGeoScope.mockReturnValue({ countryId: null, regionId: null });
    resolveExecutionTerritory.mockResolvedValue({ countryId: 6, country: { currency: 'XOF' } });
    Country.findOne.mockResolvedValue({ id: 6 });

    await resolveServiceCreationContext({
      actor: makeClient({ countryId: null, country: 'ML' }),
      body: { type: 'errand', title: 'Titre' },
    });

    expect(Country.findOne).toHaveBeenCalled();
  });

  test('a mobilité trade category produces missionStatus=CREATED semantics via a non-null tradeCategory', async () => {
    TradeCategory.findOne.mockResolvedValue({ id: 3, slug: 'mobilite' });

    const context = await resolveServiceCreationContext({
      actor: makeClient(),
      body: { type: 'errand', title: 'Titre', tradeCategoryId: 3, executionType: 'provider' },
    });

    expect(context.tradeCategory).toEqual({ id: 3, slug: 'mobilite' });
    expect(context.normalizedExecutionType).toBe('provider');
  });
});
