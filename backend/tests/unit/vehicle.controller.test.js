'use strict';

jest.mock('../../models', () => ({
  Provider: {
    findByPk: jest.fn(),
  },
  Service: {
    count: jest.fn(),
  },
  Vehicle: {
    findAll: jest.fn(),
    findOne: jest.fn(),
    build: jest.fn(),
  },
}));

jest.mock('../../src/utils/providerScope', () => ({
  canManageProvider: jest.fn(),
}));

const { Provider, Service, Vehicle } = require('../../models');
const { canManageProvider } = require('../../src/utils/providerScope');
const controller = require('../../src/controllers/vehicle.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

function compliantVehicleFields() {
  return {
    insuranceExpiresAt: null,
    inspectionExpiresAt: null,
    hasPassengerHelmet: true,
  };
}

describe('vehicle.controller.list', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns 404 when the provider does not exist', async () => {
    Provider.findByPk.mockResolvedValue(null);
    const req = { params: { id: '5' }, user: { id: 1 } };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when the requester cannot manage this provider', async () => {
    Provider.findByPk.mockResolvedValue({ id: 5 });
    canManageProvider.mockResolvedValue(false);
    const req = { params: { id: '5' }, user: { id: 1 } };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('returns the provider vehicles', async () => {
    Provider.findByPk.mockResolvedValue({ id: 5 });
    canManageProvider.mockResolvedValue(true);
    Vehicle.findAll.mockResolvedValue([{ id: 1 }]);
    const req = { params: { id: '5' }, user: { id: 1 } };
    const res = makeRes();

    await controller.list(req, res);

    expect(Vehicle.findAll).toHaveBeenCalledWith(expect.objectContaining({ where: { providerId: 5 } }));
    expect(res.json).toHaveBeenCalledWith({ vehicles: [{ id: 1 }] });
  });
});

describe('vehicle.controller.create', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Provider.findByPk.mockResolvedValue({ id: 5 });
    canManageProvider.mockResolvedValue(true);
  });

  test('returns 404 when the provider does not exist', async () => {
    Provider.findByPk.mockResolvedValue(null);
    const req = { params: { id: '5' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(Vehicle.build).not.toHaveBeenCalled();
  });

  test('returns 403 when the requester cannot manage this provider', async () => {
    canManageProvider.mockResolvedValue(false);
    const req = { params: { id: '5' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects an active vehicle with compliance issues', async () => {
    const candidate = { status: 'active', vehicleType: 'motorcycle', hasPassengerHelmet: false, save: jest.fn() };
    Vehicle.build.mockReturnValue(candidate);
    const req = { params: { id: '5' }, user: { id: 1 }, body: { status: 'active', plateNumber: 'ab-123' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(candidate.save).not.toHaveBeenCalled();
  });

  test('normalizes the plate number to uppercase and creates a pending vehicle without compliance checks', async () => {
    const candidate = { status: 'pending', vehicleType: 'motorcycle', save: jest.fn().mockResolvedValue(undefined) };
    Vehicle.build.mockReturnValue(candidate);
    const req = { params: { id: '5' }, user: { id: 1 }, body: { status: 'pending', plateNumber: ' ab-123 ' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(Vehicle.build).toHaveBeenCalledWith(
      expect.objectContaining({ plateNumber: 'AB-123', providerId: 5 })
    );
    expect(candidate.save).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('creates an active vehicle that passes compliance', async () => {
    const candidate = {
      status: 'active',
      vehicleType: 'car',
      ...compliantVehicleFields(),
      save: jest.fn().mockResolvedValue(undefined),
    };
    Vehicle.build.mockReturnValue(candidate);
    const req = { params: { id: '5' }, user: { id: 1 }, body: { status: 'active' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(candidate.save).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('returns 409 on a duplicate plate for the same provider', async () => {
    const candidate = {
      status: 'pending',
      save: jest.fn().mockRejectedValue(Object.assign(new Error('dup'), { name: 'SequelizeUniqueConstraintError' })),
    };
    Vehicle.build.mockReturnValue(candidate);
    const req = { params: { id: '5' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });
});

describe('vehicle.controller.update', () => {
  function makeVehicle(overrides = {}) {
    const vehicle = {
      id: 2,
      status: 'pending',
      vehicleType: 'car',
      ...compliantVehicleFields(),
      set(payload) {
        Object.assign(this, payload);
      },
      save: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    };
    return vehicle;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    Provider.findByPk.mockResolvedValue({ id: 5 });
    canManageProvider.mockResolvedValue(true);
    Service.count.mockResolvedValue(0);
  });

  test('returns 404 when the provider does not exist', async () => {
    Provider.findByPk.mockResolvedValue(null);
    const req = { params: { id: '5', vehicleId: '2' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns 403 when the requester cannot manage this provider', async () => {
    canManageProvider.mockResolvedValue(false);
    const req = { params: { id: '5', vehicleId: '2' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('returns 404 when the vehicle does not belong to this provider', async () => {
    Vehicle.findOne.mockResolvedValue(null);
    const req = { params: { id: '5', vehicleId: '2' }, user: { id: 1 }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects activating a vehicle with compliance issues', async () => {
    const vehicle = makeVehicle({ insuranceExpiresAt: '2020-01-01' });
    Vehicle.findOne.mockResolvedValue(vehicle);
    const req = { params: { id: '5', vehicleId: '2' }, user: { id: 1 }, body: { status: 'active' } };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(vehicle.save).not.toHaveBeenCalled();
  });

  test('refuses to suspend a vehicle currently attached to an active mission', async () => {
    const vehicle = makeVehicle({ status: 'active' });
    Vehicle.findOne.mockResolvedValue(vehicle);
    Service.count.mockResolvedValue(1);
    const req = { params: { id: '5', vehicleId: '2' }, user: { id: 1 }, body: { status: 'suspended' } };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(vehicle.save).not.toHaveBeenCalled();
  });

  test('suspends a vehicle with no active mission assignment', async () => {
    const vehicle = makeVehicle({ status: 'active' });
    Vehicle.findOne.mockResolvedValue(vehicle);
    Service.count.mockResolvedValue(0);
    const req = { params: { id: '5', vehicleId: '2' }, user: { id: 1 }, body: { status: 'suspended' } };
    const res = makeRes();

    await controller.update(req, res);

    expect(vehicle.status).toBe('suspended');
    expect(vehicle.save).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ vehicle });
  });

  test('returns 409 on a duplicate plate when updating', async () => {
    const vehicle = makeVehicle({
      save: jest.fn().mockRejectedValue(Object.assign(new Error('dup'), { name: 'SequelizeUniqueConstraintError' })),
    });
    Vehicle.findOne.mockResolvedValue(vehicle);
    const req = { params: { id: '5', vehicleId: '2' }, user: { id: 1 }, body: { plateNumber: 'taken' } };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });
});
