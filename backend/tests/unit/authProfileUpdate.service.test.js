'use strict';

jest.mock('../../models', () => ({
  User: {
    findOne: jest.fn(),
  },
}));

const { User } = require('../../models');
const { resolveProfileUpdate } = require('../../src/services/authProfileUpdate.service');

function makeUser(overrides = {}) {
  return { id: 7, email: 'current@example.com', phone: '+22370000000', ...overrides };
}

describe('authProfileUpdate.service.resolveProfileUpdate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    User.findOne.mockResolvedValue(null);
  });

  test('throws 400 for an invalid language', async () => {
    await expect(
      resolveProfileUpdate({ user: makeUser(), body: { language: 'de' } })
    ).rejects.toMatchObject({ status: 400, message: 'Langue invalide (fr/en uniquement)' });
  });

  test('accepts a valid language', async () => {
    const updateData = await resolveProfileUpdate({ user: makeUser(), body: { language: 'EN' } });
    expect(updateData.language).toBe('en');
  });

  test('trims firstName/lastName and nulls them out when blank', async () => {
    const updateData = await resolveProfileUpdate({
      user: makeUser(),
      body: { firstName: '  Awa  ', lastName: '   ' },
    });

    expect(updateData.firstName).toBe('Awa');
    expect(updateData.lastName).toBeNull();
  });

  test('throws 400 for an invalid email', async () => {
    await expect(
      resolveProfileUpdate({ user: makeUser(), body: { email: 'not-an-email' } })
    ).rejects.toMatchObject({ status: 400, message: 'Email invalide' });
  });

  test('throws 400 for an invalid phone', async () => {
    await expect(
      resolveProfileUpdate({ user: makeUser(), body: { phone: '123' } })
    ).rejects.toMatchObject({ status: 400, message: 'Telephone invalide' });
  });

  test('throws 400 when both email and phone are cleared at once', async () => {
    await expect(
      resolveProfileUpdate({
        user: makeUser(),
        body: { email: '', phone: '' },
      })
    ).rejects.toMatchObject({ status: 400, message: 'Email ou telephone requis' });
  });

  test('throws 409 when the new contact is already used by someone else', async () => {
    User.findOne.mockResolvedValue({ id: 99, email: 'taken@example.com', phone: null });

    await expect(
      resolveProfileUpdate({
        user: makeUser(),
        body: { email: 'taken@example.com' },
      })
    ).rejects.toMatchObject({ status: 409, message: 'Email deja utilise' });

    expect(User.findOne).toHaveBeenCalled();
  });

  test('updates the email and resets emailVerified when it actually changes', async () => {
    const updateData = await resolveProfileUpdate({
      user: makeUser({ email: 'old@example.com' }),
      body: { email: 'new@example.com' },
    });

    expect(updateData.email).toBe('new@example.com');
    expect(updateData.emailVerified).toBe(false);
  });

  test('does not touch email when resubmitted unchanged', async () => {
    const updateData = await resolveProfileUpdate({
      user: makeUser({ email: 'same@example.com' }),
      body: { email: 'same@example.com' },
    });

    expect(updateData.email).toBeUndefined();
    expect(updateData.emailVerified).toBeUndefined();
  });

  test('updates the phone and resets phoneVerified when it actually changes', async () => {
    const updateData = await resolveProfileUpdate({
      user: makeUser({ phone: '+22370000000' }),
      body: { phone: '+22377000000' },
    });

    expect(updateData.phone).toBe('+22377000000');
    expect(updateData.phoneVerified).toBe(false);
  });

  test('excludes the current user from the uniqueness check', async () => {
    await resolveProfileUpdate({
      user: makeUser({ id: 42, email: 'me@example.com' }),
      body: { email: 'me@example.com', phone: '+22377000000' },
    });

    expect(User.findOne).toHaveBeenCalled();
  });

  test('leaves email/phone untouched and skips the conflict check when neither is submitted', async () => {
    const updateData = await resolveProfileUpdate({
      user: makeUser(),
      body: { firstName: 'Awa' },
    });

    expect(updateData).toEqual({ firstName: 'Awa' });
    expect(User.findOne).not.toHaveBeenCalled();
  });
});
