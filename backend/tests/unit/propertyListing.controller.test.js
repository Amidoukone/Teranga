'use strict';

jest.mock('../../models', () => ({
  PropertyListing: {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn(),
  },
  Country: {},
  Region: {},
  User: {},
}));

jest.mock('../../src/utils/geoScope', () => ({
  isGlobalAdmin: jest.fn(),
  getUserGeoScope: jest.fn(),
  applyGeoScopeForModel: jest.fn(() => ({})),
  canAccessGeoResource: jest.fn(() => true),
}));

jest.mock('../../src/services/mediaUpload.service', () => ({
  isImageKitEnabled: jest.fn(() => false),
  resolveLocalFallbackPolicy: jest.fn(() => ({ allowLocalFallback: true })),
  mediaStorageError: jest.fn((message, code) => Object.assign(new Error(message), { code })),
  buildFileName: jest.fn((prefix, name, idx) => `${prefix}-${idx}-${name}`),
  uploadToImageKitWithRetry: jest.fn(),
  saveFileLocally: jest.fn(),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { PropertyListing } = require('../../models');
const { isGlobalAdmin, getUserGeoScope, applyGeoScopeForModel, canAccessGeoResource } = require('../../src/utils/geoScope');
const mediaUpload = require('../../src/services/mediaUpload.service');
const controller = require('../../src/controllers/propertyListing.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

function makeListing(overrides = {}) {
  return {
    id: 1,
    title: 'Villa',
    type: 'house',
    transactionType: 'rent',
    neighborhood: null,
    city: 'Dakar',
    price: 500000,
    currency: 'XOF',
    description: null,
    photos: [],
    createdAt: new Date('2026-01-01'),
    country: { name: 'Sénégal', contactPhone: '+221700000000' },
    region: null,
    toJSON() {
      const { toJSON, update, destroy, ...rest } = this;
      return rest;
    },
    update: jest.fn().mockResolvedValue(undefined),
    destroy: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('propertyListing.controller.list', () => {
  beforeEach(() => jest.clearAllMocks());

  test('only exposes available listings as a public DTO', async () => {
    PropertyListing.findAll.mockResolvedValue([makeListing()]);
    const req = { query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(PropertyListing.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: 'available' } })
    );
    expect(res.json).toHaveBeenCalledWith({
      listings: [expect.objectContaining({ contactPhone: '+221700000000', country: 'Sénégal' })],
    });
  });

  test('falls back to the country contact phone when the region has none', async () => {
    PropertyListing.findAll.mockResolvedValue([
      makeListing({ region: { contactPhone: null }, country: { name: 'Mali', contactPhone: '+22370000000' } }),
    ]);
    const req = { query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.json).toHaveBeenCalledWith({
      listings: [expect.objectContaining({ contactPhone: '+22370000000' })],
    });
  });
});

describe('propertyListing.controller.getOne', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns 404 when the listing is not available', async () => {
    PropertyListing.findOne.mockResolvedValue(null);
    const req = { params: { id: '1' } };
    const res = makeRes();

    await controller.getOne(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns the public DTO for an available listing', async () => {
    PropertyListing.findOne.mockResolvedValue(makeListing());
    const req = { params: { id: '1' } };
    const res = makeRes();

    await controller.getOne(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ listing: expect.objectContaining({ id: 1 }) })
    );
  });
});

describe('propertyListing.controller.listForAdmin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    applyGeoScopeForModel.mockReturnValue({});
    PropertyListing.findAll.mockResolvedValue([]);
  });

  test('rejects an admin with no accessible geo scope', async () => {
    applyGeoScopeForModel.mockReturnValue({ id: 0 });
    const req = { user: { role: 'admin' }, query: {} };
    const res = makeRes();

    await controller.listForAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(PropertyListing.findAll).not.toHaveBeenCalled();
  });

  test('returns every status when the status filter is absent', async () => {
    const req = { user: { role: 'admin' }, query: {} };
    const res = makeRes();

    await controller.listForAdmin(req, res);

    expect(PropertyListing.findAll).toHaveBeenCalled();
  });
});

describe('propertyListing.controller.create', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isGlobalAdmin.mockReturnValue(true);
    PropertyListing.create.mockResolvedValue({ id: 10 });
  });

  test('rejects a scoped master with no geo scope configured', async () => {
    isGlobalAdmin.mockReturnValue(false);
    getUserGeoScope.mockReturnValue({ countryId: null, regionId: null });
    const req = { user: { role: 'admin' }, body: {}, files: [] };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(PropertyListing.create).not.toHaveBeenCalled();
  });

  test('returns 503 when photo storage is unavailable with no local fallback', async () => {
    mediaUpload.isImageKitEnabled.mockReturnValue(true);
    mediaUpload.resolveLocalFallbackPolicy.mockReturnValue({ allowLocalFallback: false });
    mediaUpload.uploadToImageKitWithRetry.mockRejectedValue(new Error('imagekit down'));
    const req = {
      user: { role: 'admin' },
      body: { title: 'Villa', countryId: 1 },
      files: [{ originalname: 'photo.jpg', buffer: Buffer.from('x') }],
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(PropertyListing.create).not.toHaveBeenCalled();
  });

  test('creates a listing without photos', async () => {
    const req = {
      user: { id: 1, role: 'admin' },
      body: { title: 'Villa', countryId: 1, city: 'Dakar', price: 1000 },
      files: [],
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(PropertyListing.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Villa', countryId: 1, createdBy: 1, photos: [] })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('uploads to ImageKit when enabled and attaches the resulting photo URLs', async () => {
    mediaUpload.isImageKitEnabled.mockReturnValue(true);
    mediaUpload.uploadToImageKitWithRetry.mockResolvedValue({ url: 'https://cdn/img.jpg', fileId: 'fid' });
    const req = {
      user: { id: 1, role: 'admin' },
      body: { title: 'Villa', countryId: 1 },
      files: [{ originalname: 'photo.jpg', buffer: Buffer.from('x') }],
    };
    const res = makeRes();

    await controller.create(req, res);

    expect(PropertyListing.create).toHaveBeenCalledWith(
      expect.objectContaining({ photos: [{ url: 'https://cdn/img.jpg', fileId: 'fid' }] })
    );
  });
});

describe('propertyListing.controller.update', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
    mediaUpload.isImageKitEnabled.mockReturnValue(false);
    mediaUpload.resolveLocalFallbackPolicy.mockReturnValue({ allowLocalFallback: true });
  });

  test('returns 404 when the listing does not exist', async () => {
    PropertyListing.findByPk.mockResolvedValue(null);
    const req = { params: { id: '1' }, body: {}, files: [] };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when the admin is outside the listing geo scope', async () => {
    PropertyListing.findByPk.mockResolvedValue(makeListing());
    canAccessGeoResource.mockReturnValue(false);
    const req = { params: { id: '1' }, body: {}, files: [] };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('updates only the provided fields and replaces photos entirely when new files are sent', async () => {
    const listing = makeListing();
    PropertyListing.findByPk.mockResolvedValue(listing);
    mediaUpload.saveFileLocally.mockResolvedValue({ url: '/uploads/new.jpg', fileId: null });
    const req = {
      params: { id: '1' },
      body: { title: 'Villa rénovée', price: '' },
      files: [{ originalname: 'new.jpg', buffer: Buffer.from('x') }],
    };
    const res = makeRes();

    await controller.update(req, res);

    expect(listing.update).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Villa rénovée',
        price: null,
        photos: [{ url: '/uploads/new.jpg', fileId: null }],
      })
    );
    expect(res.json).toHaveBeenCalledWith({ listing });
  });
});

describe('propertyListing.controller.remove', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
  });

  test('returns 404 when the listing does not exist', async () => {
    PropertyListing.findByPk.mockResolvedValue(null);
    const req = { params: { id: '1' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when the admin is outside the listing geo scope', async () => {
    PropertyListing.findByPk.mockResolvedValue(makeListing());
    canAccessGeoResource.mockReturnValue(false);
    const req = { params: { id: '1' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('deletes the listing', async () => {
    const listing = makeListing();
    PropertyListing.findByPk.mockResolvedValue(listing);
    const req = { params: { id: '1' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(listing.destroy).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ message: 'Annonce supprimée' });
  });
});
