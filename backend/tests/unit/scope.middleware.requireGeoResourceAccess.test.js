'use strict';

const { requireGeoResourceAccess } = require('../../src/middleware/scope.middleware');

function buildRes() {
  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('requireGeoResourceAccess', () => {
  test('rejects unauthenticated requests with 401', async () => {
    const middleware = requireGeoResourceAccess(async () => ({ id: 1 }));
    const req = { user: null };
    const res = buildRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 404 when the resource does not exist', async () => {
    const middleware = requireGeoResourceAccess(async () => null);
    const req = { user: { role: 'admin', countryId: null, regionId: null } };
    const res = buildRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(res.statusCode).toBe(404);
    expect(next).not.toHaveBeenCalled();
  });

  test('rejects a scoped admin whose region does not match the resource', async () => {
    const resource = { id: 5, countryId: 10, regionId: 20 };
    const middleware = requireGeoResourceAccess(async () => resource);
    const req = { user: { role: 'admin', countryId: 10, regionId: 99 } };
    const res = buildRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  test('allows a global admin and attaches the loaded resource to req', async () => {
    const resource = { id: 5, countryId: 10, regionId: 20 };
    const middleware = requireGeoResourceAccess(async () => resource);
    const req = { user: { role: 'admin', countryId: null, regionId: null } };
    const res = buildRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.scopedResource).toBe(resource);
  });

  test('supports a custom resourceKey', async () => {
    const resource = { id: 5, countryId: 10, regionId: 20 };
    const middleware = requireGeoResourceAccess(async () => resource, {
      resourceKey: 'franchise',
    });
    const req = { user: { role: 'admin', countryId: null, regionId: null } };
    const res = buildRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(req.franchise).toBe(resource);
    expect(req.scopedResource).toBeUndefined();
  });

  test('forwards loadResource errors to next()', async () => {
    const boom = new Error('db down');
    const middleware = requireGeoResourceAccess(async () => {
      throw boom;
    });
    const req = { user: { role: 'admin', countryId: null, regionId: null } };
    const res = buildRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledWith(boom);
  });
});
