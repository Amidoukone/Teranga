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

function toSafeIntLocal(v, fallback = null) {
  if (v === null || v === undefined || v === '') return fallback;
  const n = parseInt(String(v), 10);
  return Number.isNaN(n) ? fallback : n;
}

const PROPERTY_MAX_FILES = Math.max(
  1,
  toSafeIntLocal(process.env.PROPERTY_MAX_FILES, 10) || 10
);

function toStringArray(value) {
  if (Array.isArray(value)) {
    return value
      .map((entry) => String(entry || '').trim())
      .filter(Boolean);
  }

  if (value === undefined || value === null) return [];

  const raw = String(value).trim();
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((entry) => String(entry || '').trim())
        .filter(Boolean);
    }
  } catch {
    // ignore invalid JSON and fallback to raw string format
  }

  return raw
    .split(',')
    .map((entry) => String(entry || '').trim())
    .filter(Boolean);
}

/**
 * Résout le nouvel ensemble de photos d'un bien pour PATCH /properties/:id : remplacement total
 * (`replacePhotos=true`, upload des nouveaux + suppression de tout l'existant) ou ajout/retrait
 * sélectif (upload des nouveaux fichiers + retrait des urls demandées). Retourne `undefined` si
 * rien ne change (l'appelant ne doit alors pas toucher `updates.photos`), ou le tableau final de
 * photos sinon. Même logique et mêmes messages que l'ancien contrôleur inline ; lance une erreur
 * `{status:400}` pour la limite de fichiers dépassée — avant tout upload, donc aucun nettoyage à
 * faire sur ce rejet précis.
 */
async function resolvePropertyPhotosUpdate({ property, body, files }) {
  const replace = String(body?.replacePhotos || '').toLowerCase() === 'true';
  const existingPhotos = normalizeStoredPhotos(property.photos || []);
  const requestedRemovedUrls = new Set(
    toStringArray(
      body?.removePhotos ?? body?.removedPhotos ?? body?.photosToRemove ?? body?.removePhotoUrls
    )
  );
  const photosToRemove = existingPhotos.filter((ph) => requestedRemovedUrls.has(ph.url));
  const keptExistingPhotos = existingPhotos.filter((ph) => !requestedRemovedUrls.has(ph.url));
  const incomingFilesCount = files?.length || 0;

  const maxNewFiles = replace
    ? PROPERTY_MAX_FILES
    : Math.max(0, PROPERTY_MAX_FILES - keptExistingPhotos.length);
  if (incomingFilesCount > maxNewFiles) {
    throw Object.assign(
      new Error(
        replace
          ? `Maximum ${PROPERTY_MAX_FILES} fichiers autorisés par bien`
          : `Limite atteinte: ce bien contient déjà ${keptExistingPhotos.length}/${PROPERTY_MAX_FILES} fichiers`
      ),
      { status: 400 }
    );
  }

  let newPhotos = [];
  if (incomingFilesCount > 0) {
    newPhotos = await uploadPhotosToImageKit(files);
  }

  const photosChanged = replace
    ? incomingFilesCount > 0 || photosToRemove.length > 0
    : photosToRemove.length > 0 || newPhotos.length > 0;

  if (!photosChanged) return undefined;

  if (replace) {
    await deleteImageKitFiles(existingPhotos);
  } else {
    await deleteImageKitFiles(photosToRemove);
  }

  return replace ? newPhotos : [...keptExistingPhotos, ...newPhotos];
}

module.exports = {
  normalizeStoredPhotos,
  uploadPhotosToImageKit,
  deleteImageKitFiles,
  resolvePropertyPhotosUpdate,
};
