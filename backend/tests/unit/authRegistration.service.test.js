'use strict';

jest.mock('bcrypt', () => ({
  hash: jest.fn(async () => 'hashed-password'),
}));

jest.mock('../../models', () => ({
  User: {
    findOne: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
  },
  Country: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
  },
  Region: {
    findByPk: jest.fn(),
    findAll: jest.fn(),
  },
  Franchise: {
    count: jest.fn(),
  },
}));

const bcrypt = require('bcrypt');
const { User, Country, Region, Franchise } = require('../../models');
const {
  resolveGeoScope,
  countryHasActiveMaster,
  createClientUser,
} = require('../../src/services/authRegistration.service');

describe('authRegistration.service.resolveGeoScope', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns an error when the given region does not exist or is inactive', async () => {
    Region.findByPk.mockResolvedValue(null);

    const result = await resolveGeoScope({ regionId: 99 });

    expect(result).toEqual({ error: 'Région inconnue' });
  });

  test('returns an error when the region does not belong to the given country', async () => {
    Region.findByPk.mockResolvedValue({ id: 5, countryId: 2, isActive: true });

    const result = await resolveGeoScope({ countryId: 3, regionId: 5 });

    expect(result).toEqual({ error: 'Région non rattachée au pays sélectionné' });
  });

  test('infers the country from the region when no country is given', async () => {
    Region.findByPk.mockResolvedValue({ id: 5, countryId: 2, isActive: true });
    Country.findByPk.mockResolvedValue({ id: 2, isoCode: 'ML', isActive: true });

    const result = await resolveGeoScope({ regionId: 5 });

    expect(result.countryId).toBe(2);
    expect(result.countryIso).toBe('ML');
  });

  test('resolves a country given as a 2-letter ISO code', async () => {
    Country.findOne.mockResolvedValue({ id: 3, isoCode: 'SN' });

    const result = await resolveGeoScope({ country: 'sn' });

    expect(Country.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isoCode: 'SN', isActive: true } })
    );
    expect(result.countryId).toBe(3);
    expect(result.countryIso).toBe('SN');
  });

  test('resolves a country given by its full name (not a 2-letter code)', async () => {
    Country.findOne.mockResolvedValue({ id: 4, isoCode: 'CI', isActive: true });

    const result = await resolveGeoScope({ country: 'Côte d’Ivoire' });

    expect(Country.findOne).toHaveBeenCalledTimes(1);
    expect(result.countryId).toBe(4);
  });

  test('returns an error when the country cannot be resolved at all', async () => {
    Country.findOne.mockResolvedValue(null);

    const result = await resolveGeoScope({ country: 'Atlantide' });

    expect(result).toEqual({ error: 'Pays invalide ou non supporté' });
  });

  test('returns an error when a directly given countryId is invalid or inactive', async () => {
    Country.findByPk.mockResolvedValue(null);

    const result = await resolveGeoScope({ countryId: 7 });

    expect(result).toEqual({ error: 'Pays invalide ou non supporté' });
  });
});

describe('authRegistration.service.countryHasActiveMaster', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns false without a countryId', async () => {
    expect(await countryHasActiveMaster(null)).toBe(false);
    expect(Franchise.count).not.toHaveBeenCalled();
  });

  test('returns true when an active MASTER franchise covers the country', async () => {
    Franchise.count.mockResolvedValue(1);

    expect(await countryHasActiveMaster(3)).toBe(true);
  });

  test('returns true when a directly scoped admin covers the country', async () => {
    Franchise.count.mockResolvedValue(0);
    User.count.mockResolvedValueOnce(1);

    expect(await countryHasActiveMaster(3)).toBe(true);
  });

  test('returns true when a regionally scoped admin covers one of the country regions', async () => {
    Franchise.count.mockResolvedValue(0);
    User.count.mockResolvedValueOnce(0).mockResolvedValueOnce(1);
    Region.findAll.mockResolvedValue([{ id: 10 }, { id: 11 }]);

    expect(await countryHasActiveMaster(3)).toBe(true);
  });

  test('returns false when no master coverage exists anywhere', async () => {
    Franchise.count.mockResolvedValue(0);
    User.count.mockResolvedValue(0);
    Region.findAll.mockResolvedValue([]);

    expect(await countryHasActiveMaster(3)).toBe(false);
  });
});

describe('authRegistration.service.createClientUser', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    User.findOne.mockResolvedValue(null);
    Franchise.count.mockResolvedValue(1);
  });

  test('throws 400 when the email/phone is already used', async () => {
    User.findOne.mockResolvedValue({ id: 1, email: 'taken@example.com', phone: null });

    await expect(
      createClientUser({
        email: 'taken@example.com',
        password: 'Password123!',
        countryId: 3,
      })
    ).rejects.toMatchObject({ status: 400 });
  });

  test('throws 400 when the geo scope cannot be resolved', async () => {
    await expect(
      createClientUser({
        email: 'new@example.com',
        password: 'Password123!',
        country: 'Atlantide',
      })
    ).rejects.toMatchObject({ status: 400, message: 'Pays invalide ou non supporté' });
  });

  test('throws 400 (no active master) when no country is given at all', async () => {
    await expect(
      createClientUser({
        email: 'new@example.com',
        password: 'Password123!',
      })
    ).rejects.toMatchObject({
      status: 400,
      message: 'Nos services ne sont pas disponibles pour le moment dans ce pays.',
    });
  });

  test('throws 400 when the country has no active master', async () => {
    Franchise.count.mockResolvedValue(0);
    Country.findByPk.mockResolvedValue({ id: 3, isoCode: 'ML', isActive: true, defaultLanguage: 'fr' });

    await expect(
      createClientUser({
        email: 'new@example.com',
        password: 'Password123!',
        countryId: 3,
      })
    ).rejects.toMatchObject({
      status: 400,
      message: 'Nos services ne sont pas disponibles pour le moment dans ce pays.',
    });
  });

  test('creates the user with the hashed password and the country default language', async () => {
    Country.findByPk.mockResolvedValue({ id: 3, isoCode: 'GH', isActive: true, defaultLanguage: 'en' });
    User.create.mockImplementation(async (values) => ({ id: 42, ...values }));

    const { user } = await createClientUser({
      email: 'ghana@example.com',
      password: '  Password123!  ',
      firstName: 'Ama',
      countryId: 3,
    });

    expect(bcrypt.hash).toHaveBeenCalledWith('Password123!', 10);
    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ghana@example.com',
        passwordHash: 'hashed-password',
        role: 'client',
        countryId: 3,
        language: 'en',
      })
    );
    expect(user.id).toBe(42);
  });

  test('an explicit language overrides the country default', async () => {
    Country.findByPk.mockResolvedValue({ id: 3, isoCode: 'GH', isActive: true, defaultLanguage: 'en' });
    User.create.mockImplementation(async (values) => ({ id: 43, ...values }));

    await createClientUser({
      email: 'ghana-fr@example.com',
      password: 'Password123!',
      countryId: 3,
      language: 'fr',
    });

    expect(User.create).toHaveBeenCalledWith(expect.objectContaining({ language: 'fr' }));
  });
});
