'use strict';

jest.mock('../../src/helpers/teranga-imagekit', () => ({
  upload: jest.fn(),
  deleteFile: jest.fn(),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

jest.mock('../../src/utils/mediaStorageDiagnostics', () => ({
  buildMediaStorageDiagnostics: jest.fn(() => ({})),
  isImageKitConfigured: jest.fn(() => false),
}));

jest.mock('../../src/utils/mediaStoragePolicy', () => ({
  evaluateLocalMediaFallback: jest.fn(() => ({ allowLocalFallback: true })),
}));

jest.mock('../../src/utils/uploadsRoot', () => ({
  resolveUploadsRoot: jest.fn(() => '/tmp/uploads'),
}));

jest.mock('fs', () => ({
  promises: {
    mkdir: jest.fn().mockResolvedValue(undefined),
    writeFile: jest.fn().mockResolvedValue(undefined),
    unlink: jest.fn().mockResolvedValue(undefined),
  },
}));

const {
  resolvePropertyPhotosUpdate,
} = require('../../src/services/propertyMedia.service');

function makeFile(name) {
  return { originalname: name, buffer: Buffer.from('x') };
}

describe('propertyMedia.service.resolvePropertyPhotosUpdate', () => {
  const envBackup = process.env.PROPERTY_MAX_FILES;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    process.env.PROPERTY_MAX_FILES = envBackup;
  });

  test('returns undefined (no change) when nothing is added or removed', async () => {
    const result = await resolvePropertyPhotosUpdate({
      property: { photos: [{ url: '/uploads/properties/keep.jpg', fileId: null }] },
      body: {},
      files: [],
    });

    expect(result).toBeUndefined();
  });

  test('selectively removes requested photos and keeps the rest', async () => {
    const result = await resolvePropertyPhotosUpdate({
      property: {
        photos: [
          { url: '/uploads/properties/keep.jpg', fileId: null },
          { url: '/uploads/properties/remove.jpg', fileId: null },
        ],
      },
      body: { removePhotos: JSON.stringify(['/uploads/properties/remove.jpg']) },
      files: [],
    });

    expect(result).toEqual([{ url: '/uploads/properties/keep.jpg', fileId: null }]);
  });

  test('selectively adds new photos alongside the kept existing ones', async () => {
    const result = await resolvePropertyPhotosUpdate({
      property: { photos: [{ url: '/uploads/properties/keep.jpg', fileId: null }] },
      body: {},
      files: [makeFile('new.jpg')],
    });

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ url: '/uploads/properties/keep.jpg', fileId: null });
    expect(result[1].url).toMatch(/^\/uploads\/properties\/property_/);
  });

  test('replace=true with new files discards all existing photos', async () => {
    const result = await resolvePropertyPhotosUpdate({
      property: {
        photos: [
          { url: '/uploads/properties/old1.jpg', fileId: null },
          { url: '/uploads/properties/old2.jpg', fileId: null },
        ],
      },
      body: { replacePhotos: 'true' },
      files: [makeFile('new.jpg')],
    });

    expect(result).toHaveLength(1);
    expect(result[0].url).toMatch(/^\/uploads\/properties\/property_/);
  });

  test('replace=true without any new file and without removal is a no-op', async () => {
    const result = await resolvePropertyPhotosUpdate({
      property: { photos: [{ url: '/uploads/properties/keep.jpg', fileId: null }] },
      body: { replacePhotos: 'true' },
      files: [],
    });

    expect(result).toBeUndefined();
  });

  test('throws 400 when exceeding the remaining slots in selective mode', async () => {
    process.env.PROPERTY_MAX_FILES = '2';
    jest.resetModules();
    const { resolvePropertyPhotosUpdate: freshResolve } = require('../../src/services/propertyMedia.service');

    await expect(
      freshResolve({
        property: {
          photos: [
            { url: '/uploads/properties/a.jpg', fileId: null },
            { url: '/uploads/properties/b.jpg', fileId: null },
          ],
        },
        body: {},
        files: [makeFile('c.jpg')],
      })
    ).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining('Limite atteinte'),
    });
  });

  test('throws 400 when exceeding the absolute limit in replace mode', async () => {
    process.env.PROPERTY_MAX_FILES = '1';
    jest.resetModules();
    const { resolvePropertyPhotosUpdate: freshResolve } = require('../../src/services/propertyMedia.service');

    await expect(
      freshResolve({
        property: { photos: [] },
        body: { replacePhotos: 'true' },
        files: [makeFile('a.jpg'), makeFile('b.jpg')],
      })
    ).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining('Maximum'),
    });
  });
});
