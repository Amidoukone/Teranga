// backend/src/middleware/uploadEvidence.middleware.js
"use strict";

const multer = require("multer");
const path = require("path");

function toInt(value, fallback) {
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const MAX_FILES = toInt(process.env.EVIDENCE_MAX_FILES, 20);
const MAX_FILE_SIZE_MB = toInt(process.env.EVIDENCE_MAX_FILE_MB, 10);
// Plafond agrégé par requête, nettement sous le pire cas (MAX_FILES * MAX_FILE_SIZE_MB)
// pour limiter la RAM consommée par un seul envoi (stockage en mémoire).
const MAX_TOTAL_MB = toInt(process.env.EVIDENCE_MAX_TOTAL_MB, 60);
// Garde-fou process-wide : borne le nombre d'uploads en cours de traitement
// simultanément, pour éviter qu'une rafale de requêtes concurrentes n'épuise
// la mémoire du process (chaque fichier est bufferisé en RAM).
const MAX_CONCURRENT_UPLOADS = toInt(process.env.EVIDENCE_MAX_CONCURRENT_UPLOADS, 15);
let inFlightUploads = 0;

/* ============================================================
   📌 NOUVEAU — MEMORY STORAGE (ImageKit Ready)
   → Les fichiers arrivent dans file.buffer au lieu du disque
============================================================ */
const storage = multer.memoryStorage();

/* ============================================================
   🔒 Extensions & mimetypes autorisés (identique à ta version)
============================================================ */
const ALLOWED_EXTS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
]);

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "application/pdf",
  "application/x-pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

const fileFilter = (_req, file, cb) => {
  const ext = (path.extname(file.originalname) || "").toLowerCase();
  const okExt = ALLOWED_EXTS.has(ext);
  const mime = (file.mimetype || "").toLowerCase();
  const okMime =
    !mime ||
    ALLOWED_MIMES.has(mime) ||
    mime === "application/octet-stream" ||
    mime === "binary/octet-stream";

  if (!okExt || !okMime) {
    return cb(
      new Error(
        "Type de fichier non supporté. Autorisés: jpg, jpeg, png, pdf, doc, docx, xls, xlsx."
      ),
      false
    );
  }
  cb(null, true);
};

/* ============================================================
   🔧 Base multer version mémoire
============================================================ */
const baseMulter = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_MB * 1024 * 1024, // Mo -> bytes
    files: MAX_FILES,
  },
});

/* ============================================================
   🔏 Vérification de signature binaire (magic bytes)
   → fileFilter ne voit que l'extension/mimetype déclarés par le
   client (falsifiables). Une fois le buffer en mémoire (après
   multer), on vérifie que le contenu réel correspond au type
   annoncé, pour empêcher un exécutable/HTML renommé en .pdf par ex.
============================================================ */
const SIGNATURES = {
  ".jpg": [[0xff, 0xd8, 0xff]],
  ".jpeg": [[0xff, 0xd8, 0xff]],
  ".png": [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ".pdf": [[0x25, 0x50, 0x44, 0x46]], // %PDF
  // .doc/.xls (format binaire OLE2) partagent le même en-tête de conteneur.
  ".doc": [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]],
  ".xls": [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]],
  // .docx/.xlsx (OOXML) sont des archives ZIP.
  ".docx": [
    [0x50, 0x4b, 0x03, 0x04],
    [0x50, 0x4b, 0x05, 0x06],
    [0x50, 0x4b, 0x07, 0x08],
  ],
  ".xlsx": [
    [0x50, 0x4b, 0x03, 0x04],
    [0x50, 0x4b, 0x05, 0x06],
    [0x50, 0x4b, 0x07, 0x08],
  ],
};

function matchesSignature(buffer, ext) {
  const candidates = SIGNATURES[ext];
  if (!candidates || !buffer) return false;
  return candidates.some((sig) =>
    sig.every((byte, index) => buffer[index] === byte)
  );
}

function collectUploadedFiles(req) {
  const files = [];
  if (Array.isArray(req.files)) {
    files.push(...req.files);
  } else if (req.files && typeof req.files === "object") {
    for (const fieldFiles of Object.values(req.files)) {
      if (Array.isArray(fieldFiles)) files.push(...fieldFiles);
    }
  }
  if (req.file) files.push(req.file);
  return files;
}

function verifyUploadedFiles(req, res, next) {
  const files = collectUploadedFiles(req);

  const totalBytes = files.reduce((sum, file) => sum + (file.buffer?.length || 0), 0);
  if (totalBytes > MAX_TOTAL_MB * 1024 * 1024) {
    return res.status(413).json({
      error: `Taille totale des fichiers trop importante (max ${MAX_TOTAL_MB} Mo par envoi).`,
    });
  }

  for (const file of files) {
    const ext = (path.extname(file.originalname) || "").toLowerCase();
    if (!matchesSignature(file.buffer, ext)) {
      return res.status(400).json({
        error: `Fichier invalide : le contenu de "${file.originalname}" ne correspond pas au type attendu.`,
      });
    }
  }
  return next();
}

function withSignatureCheck(multerMiddleware) {
  return function runUploadThenVerify(req, res, next) {
    if (inFlightUploads >= MAX_CONCURRENT_UPLOADS) {
      return res.status(503).json({
        error: "Trop d'envois de fichiers en cours, veuillez réessayer dans quelques instants.",
      });
    }

    inFlightUploads += 1;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      inFlightUploads = Math.max(0, inFlightUploads - 1);
    };
    res.once("finish", release);
    res.once("close", release);

    multerMiddleware(req, res, (err) => {
      if (err) return next(err);
      return verifyUploadedFiles(req, res, next);
    });
  };
}

/* ============================================================
   🤝 Compat multi-champs (front & legacy)
   → On garde EXACTEMENT la même logique que ton fichier original
============================================================ */
const MULTI_FIELDS = [
  { name: "files", maxCount: MAX_FILES }, // nouveau front
  { name: "proofFile", maxCount: MAX_FILES }, // legacy
  { name: "proof", maxCount: MAX_FILES }, // legacy
];

/* Middleware smart : accepte n’importe laquelle des variantes */
function smartFieldsMiddleware() {
  return withSignatureCheck(baseMulter.fields(MULTI_FIELDS));
}

/* ============================================================
   🔁 API compatible Multer : single / array / fields / any
============================================================ */
function singleCompat() {
  return smartFieldsMiddleware();
}

function arrayFiles(max = MAX_FILES) {
  return withSignatureCheck(baseMulter.array("files", max));
}

function fieldsNative(fields) {
  return withSignatureCheck(baseMulter.fields(fields));
}

function anyNative() {
  return withSignatureCheck(baseMulter.any());
}

function anyCompat() {
  return smartFieldsMiddleware();
}

/* ============================================================
   🧩 EXPORT
   → FULL backward compatibility
   → Tout fonctionne comme avant
============================================================ */
const upload = Object.assign(
  function defaultMiddleware(req, res, next) {
    return smartFieldsMiddleware()(req, res, next);
  },
  {
    single: singleCompat,
    array: arrayFiles,
    fields: fieldsNative,
    any: anyNative,
    anyCompat,
    _multer: baseMulter,
    _fields: MULTI_FIELDS,
  }
);

module.exports = upload;
