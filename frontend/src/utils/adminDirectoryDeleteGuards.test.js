import { isUsersDependencyConflict, confirmForceDelete } from './adminDirectoryDeleteGuards';
import { confirmAction } from './confirm';

jest.mock('./confirm', () => ({ confirmAction: jest.fn() }));

describe('isUsersDependencyConflict', () => {
  test('true for a 409 mentioning utilisateurs', () => {
    expect(
      isUsersDependencyConflict({ response: { status: 409, data: { error: 'Encore lié à des utilisateurs' } } })
    ).toBe(true);
  });

  test('true for a 409 mentioning users (case-insensitive)', () => {
    expect(
      isUsersDependencyConflict({ response: { status: 409, data: { error: 'Still linked to USERS' } } })
    ).toBe(true);
  });

  test('false for a 409 unrelated to users', () => {
    expect(
      isUsersDependencyConflict({ response: { status: 409, data: { error: 'Conflit de version' } } })
    ).toBe(false);
  });

  test('false for a non-409 status even if mentioning users', () => {
    expect(
      isUsersDependencyConflict({ response: { status: 500, data: { error: 'users error' } } })
    ).toBe(false);
  });

  test('false without a response at all', () => {
    expect(isUsersDependencyConflict({})).toBe(false);
  });
});

describe('confirmForceDelete', () => {
  beforeEach(() => jest.clearAllMocks());

  test('asks a country-specific message for scope "country"', async () => {
    confirmAction.mockResolvedValue(true);
    await confirmForceDelete('country', 'Mali');

    expect(confirmAction).toHaveBeenCalledWith(
      expect.objectContaining({ danger: true, message: expect.stringContaining('pays "Mali"') })
    );
  });

  test('asks a region-specific message for any other scope', async () => {
    confirmAction.mockResolvedValue(true);
    await confirmForceDelete('region', 'Bamako');

    expect(confirmAction).toHaveBeenCalledWith(
      expect.objectContaining({ danger: true, message: expect.stringContaining('region "Bamako"') })
    );
  });
});
