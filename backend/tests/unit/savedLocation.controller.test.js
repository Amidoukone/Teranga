'use strict';

jest.mock('../../models', () => ({
  SavedLocation: {
    findAll: jest.fn(),
    create: jest.fn(),
    findByPk: jest.fn(),
  },
}));

const { SavedLocation } = require('../../models');
const controller = require('../../src/controllers/savedLocation.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

describe('savedLocation.controller.list', () => {
  beforeEach(() => jest.clearAllMocks());

  test('only returns locations owned by the requesting user', async () => {
    SavedLocation.findAll.mockResolvedValue([{ id: 1 }]);
    const req = { user: { id: 7 } };
    const res = makeRes();

    await controller.list(req, res);

    expect(SavedLocation.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 7 } })
    );
    expect(res.json).toHaveBeenCalledWith({ savedLocations: [{ id: 1 }] });
  });
});

describe('savedLocation.controller.create', () => {
  beforeEach(() => jest.clearAllMocks());

  test('trims the address and scopes the location to the requesting user', async () => {
    SavedLocation.create.mockResolvedValue({ id: 1 });
    const req = { user: { id: 7 }, body: { label: 'Maison', address: '  Rue 10  ', latitude: 14.7, longitude: -17.4 } };
    const res = makeRes();

    await controller.create(req, res);

    expect(SavedLocation.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 7, label: 'Maison', address: 'Rue 10' })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });
});

describe('savedLocation.controller.remove', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns 404 when the location does not exist', async () => {
    SavedLocation.findByPk.mockResolvedValue(null);
    const req = { user: { id: 7 }, params: { id: '1' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects a user who does not own the saved location', async () => {
    SavedLocation.findByPk.mockResolvedValue({ id: 1, userId: 999, destroy: jest.fn() });
    const req = { user: { id: 7 }, params: { id: '1' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('deletes a saved location owned by the requesting user', async () => {
    const location = { id: 1, userId: 7, destroy: jest.fn().mockResolvedValue(undefined) };
    SavedLocation.findByPk.mockResolvedValue(location);
    const req = { user: { id: 7 }, params: { id: '1' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(location.destroy).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Lieu supprimé' }));
  });
});
