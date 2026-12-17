'use strict';

const { Op } = require('sequelize');

jest.mock('../../models', () => ({
  Service: {},
}));

jest.mock('../../src/utils/geoScope', () => ({
  applyGeoScopeForModel: jest.fn((where) => ({ ...where, geoScoped: true })),
}));

const { applyGeoScopeForModel } = require('../../src/utils/geoScope');
const { resolveServiceAgentListWhere } = require('../../src/services/serviceAgentListQuery.service');

describe('serviceAgentListQuery.service.resolveServiceAgentListWhere', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('throws 400 for an invalid view', async () => {
    await expect(
      resolveServiceAgentListWhere({ actor: { id: 5, role: 'agent' }, query: { view: 'bogus' } })
    ).rejects.toMatchObject({ status: 400, message: 'Vue de travail invalide' });
  });

  test('always scopes to the connected agent and classic (non-trade-category) services', async () => {
    const where = await resolveServiceAgentListWhere({
      actor: { id: 5, role: 'agent' },
      query: {},
    });

    expect(where.agentId).toBe(5);
    expect(where.executionType).toBe('agent');
    expect(where.tradeCategoryId).toBeNull();
  });

  test('view=active excludes already-validated services', async () => {
    const where = await resolveServiceAgentListWhere({
      actor: { id: 5, role: 'agent' },
      query: { view: 'active' },
    });

    expect(where.status).toEqual({ [Op.ne]: 'validated' });
  });

  test('view=history keeps only validated services', async () => {
    const where = await resolveServiceAgentListWhere({
      actor: { id: 5, role: 'agent' },
      query: { view: 'history' },
    });

    expect(where.status).toBe('validated');
  });

  test('an explicit status filter overrides the view-derived status', async () => {
    const where = await resolveServiceAgentListWhere({
      actor: { id: 5, role: 'agent' },
      query: { view: 'active', status: 'completed' },
    });

    expect(where.status).toBe('completed');
  });

  test('an invalid status is ignored (keeps the view-derived status)', async () => {
    const where = await resolveServiceAgentListWhere({
      actor: { id: 5, role: 'agent' },
      query: { view: 'history', status: 'bogus' },
    });

    expect(where.status).toBe('validated');
  });

  test('applies type/propertyId/countryId/regionId filters', async () => {
    const where = await resolveServiceAgentListWhere({
      actor: { id: 5, role: 'agent' },
      query: { type: 'errand', propertyId: '3', countryId: '1', regionId: '2' },
    });

    expect(where.type).toBe('errand');
    expect(where.propertyId).toBe(3);
    expect(where.countryId).toBe(1);
    expect(where.regionId).toBe(2);
  });

  test('a free-text query searches across title/description/address/contact/client/property fields', async () => {
    const where = await resolveServiceAgentListWhere({
      actor: { id: 5, role: 'agent' },
      query: { q: 'Bamako' },
    });

    expect(where[Op.and][0][Op.or]).toHaveLength(11);
  });

  test('always applies the geo scope', async () => {
    const where = await resolveServiceAgentListWhere({
      actor: { id: 5, role: 'agent' },
      query: {},
    });

    expect(applyGeoScopeForModel).toHaveBeenCalledTimes(1);
    expect(where.geoScoped).toBe(true);
  });
});
