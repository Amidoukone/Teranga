'use strict';

const express = require('express');
const request = require('supertest');
const uploadEvidence = require('../../src/middleware/uploadEvidence.middleware');

function buildApp() {
  const app = express();
  app.post('/upload', uploadEvidence.any(), (req, res) => {
    res.status(201).json({ ok: true, files: req.files.map((f) => f.originalname) });
  });
  app.use((err, _req, res, _next) => {
    res.status(400).json({ error: err.message });
  });
  return app;
}

describe('uploadEvidence signature check', () => {
  test('accepts a PDF whose content matches its extension', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/upload')
      .attach('files', Buffer.from('%PDF-1.4 fake-but-correct-header'), {
        filename: 'rapport.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(201);
    expect(res.body.files).toEqual(['rapport.pdf']);
  });

  test('accepts a PNG with a full valid signature', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/upload')
      .attach(
        'files',
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xaa]),
        { filename: 'photo.png', contentType: 'image/png' }
      );

    expect(res.status).toBe(201);
  });

  test('rejects a file renamed to .pdf whose content is not a real PDF', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/upload')
      .attach('files', Buffer.from('MZ-this-is-actually-an-executable'), {
        filename: 'facture.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/facture\.pdf/);
  });

  test('rejects a truncated/invalid PNG signature', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/upload')
      .attach('files', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'photo.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(400);
  });

  test('accepts a DOCX (ZIP-based OOXML) with a valid local file header', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/upload')
      .attach('files', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x01, 0x02]), {
        filename: 'devis.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });

    expect(res.status).toBe(201);
  });
});

describe('uploadEvidence aggregate size limit', () => {
  const ORIGINAL_ENV = process.env.EVIDENCE_MAX_TOTAL_MB;

  afterEach(() => {
    process.env.EVIDENCE_MAX_TOTAL_MB = ORIGINAL_ENV;
    jest.resetModules();
  });

  test('rejects a request whose combined file size exceeds EVIDENCE_MAX_TOTAL_MB', async () => {
    process.env.EVIDENCE_MAX_TOTAL_MB = '1';
    jest.resetModules();
    // eslint-disable-next-line global-require
    const scopedUploadEvidence = require('../../src/middleware/uploadEvidence.middleware');

    const app = express();
    app.post('/upload', scopedUploadEvidence.any(), (req, res) => {
      res.status(201).json({ ok: true });
    });
    app.use((err, _req, res, _next) => {
      res.status(400).json({ error: err.message });
    });

    const oversizedPdf = Buffer.concat([
      Buffer.from('%PDF-1.4 '),
      Buffer.alloc(2 * 1024 * 1024, 'a'),
    ]);

    const res = await request(app)
      .post('/upload')
      .attach('files', oversizedPdf, { filename: 'gros.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(413);
    expect(res.body.error).toMatch(/Mo par envoi/);
  });
});
