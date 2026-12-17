'use strict';

const fs = require('fs');
const path = require('path');
const imageKit = require('../helpers/teranga-imagekit');
const logger = require('../utils/logger');
const { resolveUploadsRoot } = require('../utils/uploadsRoot');
const {
  buildMediaStorageDiagnostics,
  isImageKitConfigured,
} = require('../utils/mediaStorageDiagnostics');
const { evaluateLocalMediaFallback } = require('../utils/mediaStoragePolicy');

const MEDIA_STORAGE_ERROR_CODE = 'PROPERTY_MEDIA_STORAGE_UNAVAILABLE';
const PROPERTY_LOCAL_FALLBACK_ENV_VAR = 'PROPERTY_ALLOW_LOCAL_FALLBACK';

/** Indique si ImageKit est configuré (évite les blocages inutiles) */
function isImageKitEnabled() {
  return isImageKitConfigured(process.env);
}

function resolveLocalFallbackPolicy() {
  return evaluateLocalMediaFallback({
    moduleFallbackEnvVar: PROPERTY_LOCAL_FALLBACK_ENV_VAR,
  });
}

function propertyMediaDiagnostics(extra = {}) {
  return buildMediaStorageDiagnostics({
    module: 'property',
    ...extra,
  });
}

function mediaStorageError() {
  const err = new Error(
    'Stockage media indisponible. Configurez IMAGEKIT_* ou UPLOADS_ROOT persistant.'
  );
  err.code = MEDIA_STORAGE_ERROR_CODE;
  return err;
}

function sanitizeBasename(value) {
  return String(value || '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function buildLocalPropertyFileName(originalName = 'file') {
  const base = path.basename(originalName || 'file');
  const ext = path.extname(base || '').toLowerCase();
  const stem = base.slice(0, base.length - ext.length);
  const safeStem = sanitizeBasename(stem) || 'file';
  const safeExt = ext && ext.length <= 10 ? ext : '';
  const salt = Math.random().toString(36).slice(2, 8);
  const timestamp = Date.now();
  return `property_${timestamp}_${salt}_${safeStem}${safeExt}`;
}

async function savePropertyFileLocally(file) {
  if (!file?.buffer) {
    throw new Error('Fichier invalide: buffer absent');
  }

  const uploadsRoot = resolveUploadsRoot();
  const propertiesDir = path.join(uploadsRoot, 'properties');
  await fs.promises.mkdir(propertiesDir, { recursive: true });

  const localName = buildLocalPropertyFileName(file.originalname);
  const absolutePath = path.join(propertiesDir, localName);
  await fs.promises.writeFile(absolutePath, file.buffer);

  return {
    url: `/uploads/properties/${localName}`,
    fileId: null,
  };
}

function isLocalUploadPath(filePath) {
  return typeof filePath === 'string' && /^\/?uploads\//.test(filePath);
}

async function removeLocalUpload(filePath) {
  if (!isLocalUploadPath(filePath)) return;

  const relPath = filePath.replace(/^\/+/, '');
  const uploadsRoot = path.resolve(resolveUploadsRoot());
  const uploadsRelativePath = relPath.replace(/^uploads\/+/i, '');
  const absolutePath = path.resolve(path.join(uploadsRoot, uploadsRelativePath));

  if (
    absolutePath !== uploadsRoot &&
    !absolutePath.startsWith(`${uploadsRoot}${path.sep}`)
  ) {
    logger.warn({ filePath }, 'property.local_file.delete.blocked_path');
    return;
  }

  try {
    await fs.promises.unlink(absolutePath);
  } catch (err) {
    logger.warn(
      { filePath, message: err?.message },
      'property.local_file.delete.failed'
    );
  }
}

function normalizeStoredPhotoItem(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    return { url: value, fileId: null };
  }
  if (typeof value === 'object' && value.url) {
    return { url: String(value.url), fileId: value.fileId || null };
  }
  return null;
}

function normalizeStoredPhotos(value) {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeStoredPhotoItem).filter(Boolean);
}

/* ============================================================
   ImageKit Upload
============================================================ */
async function uploadPhotosToImageKit(files = []) {
  if (!files || !files.length) return [];

  const imageKitEnabled = isImageKitEnabled();
  const fallbackPolicy = resolveLocalFallbackPolicy();
  const allowLocalFallback = fallbackPolicy.allowLocalFallback;
  if (!imageKitEnabled) {
    if (!allowLocalFallback) {
      logger.error(
        propertyMediaDiagnostics({
          allowLocalFallback,
          fallbackPolicy,
          moduleFallbackEnvVar: PROPERTY_LOCAL_FALLBACK_ENV_VAR,
        }),
        'property.media_storage.unconfigured.production'
      );
      throw mediaStorageError();
    }
    logger.warn(
      propertyMediaDiagnostics({
        allowLocalFallback,
        fallbackPolicy,
        moduleFallbackEnvVar: PROPERTY_LOCAL_FALLBACK_ENV_VAR,
      }),
      'property.imagekit.disabled.fallback_local'
    );
  }

  const uploads = await Promise.all(
    files.map(async (f) => {
      const ext = path.extname(f.originalname || '').replace('.', '') || 'jpg';

      if (imageKitEnabled) {
        try {
          const uploaded = await imageKit.upload({
            // Buffer provided by multer.memoryStorage()
            file: f.buffer,
            fileName: `prop_${Date.now()}_${Math.round(Math.random() * 1e9)}.${ext}`,
            folder: '/teranga/properties',
          });

          const uploadedUrl =
            uploaded?.url || uploaded?.fileUrl || uploaded?.path || '';

          if (uploadedUrl) {
            return {
              url: uploadedUrl,
              fileId: uploaded?.fileId || null,
            };
          }

          logger.warn(
            propertyMediaDiagnostics({
              fileName: f?.originalname,
              allowLocalFallback,
              fallbackPolicy,
              moduleFallbackEnvVar: PROPERTY_LOCAL_FALLBACK_ENV_VAR,
            }),
            'property.imagekit.upload_missing_url.fallback_local'
          );
        } catch (e) {
          logger.warn(
            propertyMediaDiagnostics({
              err: e,
              fileName: f?.originalname,
              allowLocalFallback,
              fallbackPolicy,
              moduleFallbackEnvVar: PROPERTY_LOCAL_FALLBACK_ENV_VAR,
            }),
            'property.imagekit.upload.failed.fallback_local'
          );
          if (!allowLocalFallback) {
            throw mediaStorageError();
          }
        }
      }

      if (!allowLocalFallback) {
        throw mediaStorageError();
      }

      try {
        const localSaved = await savePropertyFileLocally(f);
        return {
          url: localSaved.url,
          fileId: localSaved.fileId,
        };
      } catch (e) {
        logger.error(
          propertyMediaDiagnostics({
            err: e,
            fileName: f?.originalname,
            allowLocalFallback,
            fallbackPolicy,
            moduleFallbackEnvVar: PROPERTY_LOCAL_FALLBACK_ENV_VAR,
          }),
          'property.local_upload.failed'
        );
        if (!allowLocalFallback) {
          throw mediaStorageError();
        }
        return null;
      }
    })
  );

  return uploads.filter(Boolean);
}

/* ============================================================
   DELETE ImageKit
============================================================ */
async function deleteImageKitFiles(photoObjects = []) {
  const normalized = normalizeStoredPhotos(photoObjects);
  if (!normalized.length) return;

  const imageKitEnabled = isImageKitEnabled();
  if (!imageKitEnabled && normalized.some((p) => p.fileId)) {
    logger.warn(
      'property.imagekit.disabled.remote_delete_skipped'
    );
  }

  for (const p of normalized) {
    if (p.fileId && imageKitEnabled) {
      try {
        await imageKit.deleteFile(p.fileId);
      } catch (e) {
        logger.warn(
          `Warning: unable to delete ImageKit fileId=${p.fileId}`,
          e?.message || e
        );
      }
    }

    if (isLocalUploadPath(p.url)) {
      await removeLocalUpload(p.url);
    }
  }
}

module.exports = {
  normalizeStoredPhotos,
  uploadPhotosToImageKit,
  deleteImageKitFiles,
};
