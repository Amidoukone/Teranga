'use strict';

jest.mock('../../models', () => ({
  Country: {},
  Service: {
    findByPk: jest.fn(),
  },
  TradeCategory: {},
}));

jest.mock('../../src/utils/geoScope', () => ({
  canAccessGeoResource: jest.fn(() => true),
}));

jest.mock('../../src/services/mobilityDispatch.service', () => ({
  getMobilityDispatchCandidates: jest.fn(),
}));

jest.mock('../../src/services/missionSafety.service', () => ({
  getMissionStartCode: jest.fn(() => 'START-CODE'),
  resolveAssistancePhone: jest.fn(),
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { Service } = require('../../models');
const { canAccessGeoResource } = require('../../src/utils/geoScope');
const { getMobilityDispatchCandidates } = require('../../src/services/mobilityDispatch.service');
const { getMissionStartCode, resolveAssistancePhone } = require('../../src/services/missionSafety.service');
const controller = require('../../src/controllers/mobilityDispatch.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

function makeService(overrides = {}) {
  return {
    id: 10,
    title: 'Course Dakar',
    missionStatus: 'ASSIGNED',
    providerId: 3,
    vehicleId: 1,
    startAuthorizedAt: null,
    pickupLatitude: '14.7',
    pickupLongitude: '-17.4',
    latitude: null,
    longitude: null,
    tradeCategory: { slug: 'mobilite' },
    country: { isoCode: 'SN' },
    ...overrides,
  };
}

describe('mobilityDispatch.controller.listCandidates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    canAccessGeoResource.mockReturnValue(true);
    getMobilityDispatchCandidates.mockResolvedValue({ candidates: [] });
    resolveAssistancePhone.mockResolvedValue('+221700000000');
  });

  test('returns 404 when the mission does not exist', async () => {
    Service.findByPk.mockResolvedValue(null);
    const req = { params: { id: '10' }, user: { id: 1 }, query: {} };
    const res = makeRes();

    await controller.listCandidates(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when the admin is outside the mission geo scope', async () => {
    Service.findByPk.mockResolvedValue(makeService());
    canAccessGeoResource.mockReturnValue(false);
    const req = { params: { id: '10' }, user: { id: 1 }, query: {} };
    const res = makeRes();

    await controller.listCandidates(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects a mission that is not a mobilite ride', async () => {
    Service.findByPk.mockResolvedValue(makeService({ tradeCategory: { slug: 'livraison' } }));
    const req = { params: { id: '10' }, user: { id: 1 }, query: {} };
    const res = makeRes();

    await controller.listCandidates(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(getMobilityDispatchCandidates).not.toHaveBeenCalled();
  });

  test('includes a start code only when the start has not yet been authorized', async () => {
    Service.findByPk.mockResolvedValue(makeService({ startAuthorizedAt: null }));
    const req = { params: { id: '10' }, user: { id: 1 }, query: {} };
    const res = makeRes();

    await controller.listCandidates(req, res);

    expect(getMissionStartCode).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ mission: expect.objectContaining({ startCode: 'START-CODE' }) })
    );
  });

  test('omits the start code once the ride has already been authorized to start', async () => {
    Service.findByPk.mockResolvedValue(makeService({ startAuthorizedAt: new Date() }));
    const req = { params: { id: '10' }, user: { id: 1 }, query: {} };
    const res = makeRes();

    await controller.listCandidates(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ mission: expect.objectContaining({ startCode: null }) })
    );
  });

  test('returns the dispatch candidates for a valid mobilite ride', async () => {
    const service = makeService();
    Service.findByPk.mockResolvedValue(service);
    getMobilityDispatchCandidates.mockResolvedValue({ candidates: [{ providerId: 9 }] });
    const req = { params: { id: '10' }, user: { id: 1 }, query: { radiusKm: '5', limit: '10' } };
    const res = makeRes();

    await controller.listCandidates(req, res);

    expect(getMobilityDispatchCandidates).toHaveBeenCalledWith(
      expect.objectContaining({ service, countryCode: 'SN', radiusKm: '5', limit: '10' })
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ candidates: [{ providerId: 9 }] })
    );
  });
});
