import { act, renderHook } from '@testing-library/react';
import useManualPasswordReset from './useManualPasswordReset';
import { manualPasswordReset, getManualPasswordResetAudit } from '../services/users';
import { notify } from '../utils/notify';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock('../services/users', () => ({
  manualPasswordReset: jest.fn(),
  getManualPasswordResetAudit: jest.fn(),
}));
jest.mock('../utils/notify', () => ({ notify: jest.fn() }));
jest.mock('../utils/role', () => ({ normalizeRole: (role) => role }));

describe('useManualPasswordReset', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getManualPasswordResetAudit.mockResolvedValue([]);
  });

  test('a global admin opening the panel for a client loads the audit log', async () => {
    const { result } = renderHook(() => useManualPasswordReset({ isMaster: false }));
    getManualPasswordResetAudit.mockResolvedValue([{ id: 1 }]);

    await act(async () => {
      await result.current.openResetPanel({ id: 42, role: 'client' });
    });

    expect(result.current.resetTarget).toEqual({ id: 42, role: 'client' });
    expect(result.current.resetAudit).toEqual([{ id: 1 }]);
    expect(getManualPasswordResetAudit).toHaveBeenCalledWith(42, 20);
    expect(notify).not.toHaveBeenCalled();
  });

  test('a master is blocked from opening the panel for an admin target', async () => {
    const { result } = renderHook(() => useManualPasswordReset({ isMaster: true }));

    await act(async () => {
      await result.current.openResetPanel({ id: 42, role: 'admin' });
    });

    expect(result.current.resetTarget).toBeNull();
    expect(notify).toHaveBeenCalledWith('adminUsersPage.alerts.masterCannotResetAdmin');
    expect(getManualPasswordResetAudit).not.toHaveBeenCalled();
  });

  test('a master can still open the panel for a non-admin target', async () => {
    const { result } = renderHook(() => useManualPasswordReset({ isMaster: true }));

    await act(async () => {
      await result.current.openResetPanel({ id: 42, role: 'client' });
    });

    expect(result.current.resetTarget).toEqual({ id: 42, role: 'client' });
  });

  test('closeResetPanel resets all state back to its initial shape', async () => {
    const { result } = renderHook(() => useManualPasswordReset({ isMaster: false }));
    getManualPasswordResetAudit.mockResolvedValue([{ id: 1 }]);

    await act(async () => {
      await result.current.openResetPanel({ id: 42, role: 'client' });
    });
    act(() => result.current.closeResetPanel());

    expect(result.current.resetTarget).toBeNull();
    expect(result.current.resetAudit).toEqual([]);
    expect(result.current.resetPasswordForm).toEqual({
      newPassword: '',
      confirmPassword: '',
      reason: '',
    });
  });

  test('submitManualReset rejects a password shorter than 8 characters, without calling the API', async () => {
    const { result } = renderHook(() => useManualPasswordReset({ isMaster: false }));
    await act(async () => {
      await result.current.openResetPanel({ id: 42, role: 'client' });
    });
    act(() => result.current.setResetPasswordForm({ newPassword: 'short', confirmPassword: 'short', reason: '' }));

    await act(async () => {
      await result.current.submitManualReset({ preventDefault: () => {} });
    });

    expect(notify).toHaveBeenCalledWith('adminUsersPage.alerts.resetPasswordMin');
    expect(manualPasswordReset).not.toHaveBeenCalled();
  });

  test('submitManualReset rejects mismatched confirmation, without calling the API', async () => {
    const { result } = renderHook(() => useManualPasswordReset({ isMaster: false }));
    await act(async () => {
      await result.current.openResetPanel({ id: 42, role: 'client' });
    });
    act(() =>
      result.current.setResetPasswordForm({
        newPassword: 'longenough',
        confirmPassword: 'different',
        reason: '',
      })
    );

    await act(async () => {
      await result.current.submitManualReset({ preventDefault: () => {} });
    });

    expect(notify).toHaveBeenCalledWith('adminUsersPage.alerts.resetPasswordMismatch');
    expect(manualPasswordReset).not.toHaveBeenCalled();
  });

  test('submitManualReset is a no-op without a resetTarget', async () => {
    const { result } = renderHook(() => useManualPasswordReset({ isMaster: false }));

    await act(async () => {
      await result.current.submitManualReset({ preventDefault: () => {} });
    });

    expect(manualPasswordReset).not.toHaveBeenCalled();
  });

  test('a valid submission resets the password, reloads the audit log, and clears the password fields', async () => {
    const { result } = renderHook(() => useManualPasswordReset({ isMaster: false }));
    await act(async () => {
      await result.current.openResetPanel({ id: 42, role: 'client' });
    });
    act(() =>
      result.current.setResetPasswordForm({
        newPassword: 'longenough',
        confirmPassword: 'longenough',
        reason: 'forgot',
      })
    );
    getManualPasswordResetAudit.mockResolvedValue([{ id: 2 }]);

    await act(async () => {
      await result.current.submitManualReset({ preventDefault: () => {} });
    });

    expect(manualPasswordReset).toHaveBeenCalledWith(42, {
      newPassword: 'longenough',
      reason: 'forgot',
      invalidateSessions: true,
    });
    expect(notify).toHaveBeenCalledWith('adminUsersPage.alerts.resetSuccess');
    expect(result.current.resetAudit).toEqual([{ id: 2 }]);
    expect(result.current.resetPasswordForm).toEqual({
      newPassword: '',
      confirmPassword: '',
      reason: 'forgot',
    });
    expect(result.current.resetLoading).toBe(false);
  });

  test('a failed submission notifies the extracted API error and stops loading', async () => {
    const { result } = renderHook(() => useManualPasswordReset({ isMaster: false }));
    await act(async () => {
      await result.current.openResetPanel({ id: 42, role: 'client' });
    });
    act(() =>
      result.current.setResetPasswordForm({
        newPassword: 'longenough',
        confirmPassword: 'longenough',
        reason: '',
      })
    );
    manualPasswordReset.mockRejectedValue({ response: { data: { error: 'boom' } } });

    await act(async () => {
      await result.current.submitManualReset({ preventDefault: () => {} });
    });

    expect(notify).toHaveBeenCalledWith('boom');
    expect(result.current.resetLoading).toBe(false);
  });
});
