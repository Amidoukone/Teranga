'use strict';

const { Op } = require('sequelize');

jest.mock('../../models', () => ({
  Category: {
    findOne: jest.fn(),
    findAndCountAll: jest.fn(),
    create: jest.fn(),
  },
  Product: {},
}));

jest.mock('../../src/utils/geoScope', () => ({
  isGlobalAdmin: jest.fn(() => true),
}));

jest.mock('../../src/utils/pagination', () => ({
  getPagination: jest.fn(() => ({ limit: 20, offset: 0, page: 1 })),
}));

const { Category } = require('../../models');
const { isGlobalAdmin } = require('../../src/utils/geoScope');
const controller = require('../../src/controllers/category.controller');

function makeRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

function makeCategory(overrides = {}) {
  return {
    id: 1,
    name: 'Électronique',
    slug: 'electronique',
    isActive: true,
    toJSON() {
      const { toJSON, save, destroy, ...rest } = this;
      return rest;
    },
    save: jest.fn().mockResolvedValue(undefined),
    destroy: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('category.controller.create', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isGlobalAdmin.mockReturnValue(true);
    Category.findOne.mockResolvedValue(null);
  });

  test('rejects a non-admin requester', async () => {
    const req = { user: { role: 'agent' }, body: { name: 'Mode' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(Category.create).not.toHaveBeenCalled();
  });

  test('rejects a scoped (non-global) admin', async () => {
    isGlobalAdmin.mockReturnValue(false);
    const req = { user: { role: 'admin' }, body: { name: 'Mode' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects a missing name', async () => {
    const req = { user: { role: 'admin' }, body: {} };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('is idempotent on an existing slug and returns existed:true', async () => {
    Category.findOne.mockResolvedValue(makeCategory());
    const req = { user: { role: 'admin' }, body: { name: 'Électronique' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ existed: true }));
    expect(Category.create).not.toHaveBeenCalled();
  });

  test('creates a category active by default', async () => {
    Category.create.mockResolvedValue(makeCategory());
    const req = { user: { role: 'admin' }, body: { name: 'Mode' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(Category.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Mode', slug: 'mode', isActive: true })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('creates an inactive category when status is inactive', async () => {
    Category.create.mockResolvedValue(makeCategory({ isActive: false }));
    const req = { user: { role: 'admin' }, body: { name: 'Mode', status: 'inactive' } };
    const res = makeRes();

    await controller.create(req, res);

    expect(Category.create).toHaveBeenCalledWith(expect.objectContaining({ isActive: false }));
  });
});

describe('category.controller.list', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Category.findAndCountAll.mockResolvedValue({ rows: [makeCategory()], count: 1 });
  });

  test('rejects a role that cannot read categories', async () => {
    const req = { user: { role: 'provider' }, query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(Category.findAndCountAll).not.toHaveBeenCalled();
  });

  test('applies the search and status filters', async () => {
    const req = { user: { role: 'client' }, query: { q: 'mode', status: 'active' } };
    const res = makeRes();

    await controller.list(req, res);

    expect(Category.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ isActive: true, [Op.or]: expect.any(Array) }),
      })
    );
  });

  test('returns paginated categories with labels', async () => {
    const req = { user: { role: 'client' }, query: {} };
    const res = makeRes();

    await controller.list(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        categories: [expect.objectContaining({ status: 'active', statusLabel: expect.any(String) })],
      })
    );
  });
});

describe('category.controller.detail', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects a role that cannot read categories', async () => {
    const req = { user: { role: 'provider' }, params: { id: '1' } };
    const res = makeRes();

    await controller.detail(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects an invalid id', async () => {
    const req = { user: { role: 'client' }, params: { id: 'abc' } };
    const res = makeRes();

    await controller.detail(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when the category does not exist', async () => {
    Category.findOne.mockResolvedValue(null);
    const req = { user: { role: 'client' }, params: { id: '1' } };
    const res = makeRes();

    await controller.detail(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('returns the category with its labels', async () => {
    Category.findOne.mockResolvedValue(makeCategory());
    const req = { user: { role: 'client' }, params: { id: '1' } };
    const res = makeRes();

    await controller.detail(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ category: expect.objectContaining({ status: 'active' }) })
    );
  });
});

describe('category.controller.update', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isGlobalAdmin.mockReturnValue(true);
  });

  test('rejects a non-write-capable requester', async () => {
    const req = { user: { role: 'agent' }, params: { id: '1' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects an invalid id', async () => {
    const req = { user: { role: 'admin' }, params: { id: 'abc' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when the category does not exist', async () => {
    Category.findOne.mockResolvedValue(null);
    const req = { user: { role: 'admin' }, params: { id: '1' }, body: {} };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('rejects clearing the name to empty', async () => {
    Category.findOne.mockResolvedValueOnce(makeCategory());
    const req = { user: { role: 'admin' }, params: { id: '1' }, body: { name: '   ' } };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('rejects a slug already used by another category', async () => {
    const cat = makeCategory();
    Category.findOne.mockResolvedValueOnce(cat).mockResolvedValueOnce(makeCategory({ id: 2 }));
    const req = { user: { role: 'admin' }, params: { id: '1' }, body: { slug: 'taken' } };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(cat.save).not.toHaveBeenCalled();
  });

  test('rejects an invalid status value', async () => {
    Category.findOne.mockResolvedValueOnce(makeCategory());
    const req = { user: { role: 'admin' }, params: { id: '1' }, body: { status: 'archived' } };
    const res = makeRes();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('updates name, description and status', async () => {
    const cat = makeCategory();
    Category.findOne.mockResolvedValueOnce(cat).mockResolvedValueOnce(null);
    const req = {
      user: { role: 'admin' },
      params: { id: '1' },
      body: { name: 'Nouveau nom', description: 'desc', status: 'inactive' },
    };
    const res = makeRes();

    await controller.update(req, res);

    expect(cat.name).toBe('Nouveau nom');
    expect(cat.slug).toBe('nouveau-nom');
    expect(cat.description).toBe('desc');
    expect(cat.isActive).toBe(false);
    expect(cat.save).toHaveBeenCalled();
  });
});

describe('category.controller.remove', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isGlobalAdmin.mockReturnValue(true);
  });

  test('rejects a non-write-capable requester', async () => {
    const req = { user: { role: 'agent' }, params: { id: '1' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects an invalid id', async () => {
    const req = { user: { role: 'admin' }, params: { id: 'abc' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when the category does not exist', async () => {
    Category.findOne.mockResolvedValue(null);
    const req = { user: { role: 'admin' }, params: { id: '1' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('refuses to delete a category with associated products', async () => {
    Category.findOne.mockResolvedValue(makeCategory({ products: [{ id: 9 }] }));
    const req = { user: { role: 'admin' }, params: { id: '1' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('deletes a category with no associated products', async () => {
    const cat = makeCategory({ products: [] });
    Category.findOne.mockResolvedValue(cat);
    const req = { user: { role: 'admin' }, params: { id: '1' } };
    const res = makeRes();

    await controller.remove(req, res);

    expect(cat.destroy).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ message: 'Catégorie supprimée' });
  });
});
