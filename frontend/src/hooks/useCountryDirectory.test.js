import { act, renderHook } from '@testing-library/react';
import useCountryDirectory from './useCountryDirectory';
import { getCountries, updateCountry, deleteCountry } from '../services/countries';
import { notify } from '../utils/notify';
import { confirmAction } from '../utils/confirm';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('../services/countries', () => { const __m = (() => ({
  getCountries: vi.fn(),
  updateCountry: vi.fn(),
  deleteCountry: vi.fn(),
}))(); return { ...__m, default: __m }; });
vi.mock('../utils/notify', () => ({ notify: vi.fn() }));
vi.mock('../utils/confirm', () => ({ confirmAction: vi.fn() }));

let mockConfirmDeleteNamed;
vi.mock('./useDeleteConfirm', () => ({
  useDeleteConfirm: () => ({ confirmDeleteNamed: (...args) => mockConfirmDeleteNamed(...args) }),
}));

const SAMPLE_COUNTRY = {
  id: 1,
  name: 'Mali',
  isoCode: 'ML',
  currency: 'XOF',
  defaultLanguage: 'fr',
  timezone: 'Africa/Bamako',
  isActive: true,
};

describe('useCountryDirectory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConfirmDeleteNamed = vi.fn().mockResolvedValue(true);
    getCountries.mockResolvedValue([SAMPLE_COUNTRY]);
  });

  test('loadCountries populates the list', async () => {
    const { result } = renderHook(() => useCountryDirectory());

    await act(async () => {
      await result.current.loadCountries();
    });

    expect(result.current.countries).toEqual([SAMPLE_COUNTRY]);
    expect(result.current.loadingCountries).toBe(false);
  });

  test('startEditCountry seeds the draft from the given country', () => {
    const { result } = renderHook(() => useCountryDirectory());

    act(() => result.current.startEditCountry(SAMPLE_COUNTRY));

    expect(result.current.editingCountryId).toBe(1);
    expect(result.current.countryDraft).toEqual({
      name: 'Mali',
      isoCode: 'ML',
      currency: 'XOF',
      defaultLanguage: 'fr',
      timezone: 'Africa/Bamako',
      isActive: true,
      contactPhone: '',
    });
  });

  test('saveCountryEdit rejects an invalid ISO code without calling the API', async () => {
    const { result } = renderHook(() => useCountryDirectory());
    await act(async () => {
      await result.current.loadCountries();
    });
    act(() => result.current.startEditCountry(SAMPLE_COUNTRY));
    act(() => result.current.setCountryDraft((d) => ({ ...d, isoCode: 'x' })));

    await act(async () => {
      await result.current.saveCountryEdit();
    });

    expect(notify).toHaveBeenCalledWith('adminOnboardingPage.errors.countryEditValidation');
    expect(updateCountry).not.toHaveBeenCalled();
  });

  test('saveCountryEdit only sends fields that actually changed from the original', async () => {
    const { result } = renderHook(() => useCountryDirectory());
    await act(async () => {
      await result.current.loadCountries();
    });
    act(() => result.current.startEditCountry(SAMPLE_COUNTRY));
    act(() => result.current.setCountryDraft((d) => ({ ...d, name: 'Mali 2' })));
    updateCountry.mockResolvedValue({});

    await act(async () => {
      await result.current.saveCountryEdit();
    });

    expect(updateCountry).toHaveBeenCalledWith(1, {
      name: 'Mali 2',
      isoCode: 'ML',
      contactPhone: '',
    });
    expect(result.current.editingCountryId).toBeNull();
  });

  test('handleDeleteCountry does nothing without confirmation', async () => {
    mockConfirmDeleteNamed.mockResolvedValue(false);
    const { result } = renderHook(() => useCountryDirectory());

    await act(async () => {
      await result.current.handleDeleteCountry(SAMPLE_COUNTRY);
    });

    expect(deleteCountry).not.toHaveBeenCalled();
  });

  test('a successful deletion notifies onDeleted before reloading countries and regions', async () => {
    const onDeleted = vi.fn();
    const loadRegions = vi.fn().mockResolvedValue(undefined);
    deleteCountry.mockResolvedValue({});
    const { result } = renderHook(() => useCountryDirectory({ onDeleted, loadRegions }));

    await act(async () => {
      await result.current.handleDeleteCountry(SAMPLE_COUNTRY);
    });

    expect(deleteCountry).toHaveBeenCalledWith(1);
    expect(onDeleted).toHaveBeenCalledWith(1);
    expect(loadRegions).toHaveBeenCalled();
    expect(getCountries).toHaveBeenCalled();
  });

  test('a 409 users-dependency conflict offers a forced delete, which then succeeds', async () => {
    const onDeleted = vi.fn();
    deleteCountry.mockRejectedValueOnce({
      response: { status: 409, data: { error: 'Encore lié à des utilisateurs' } },
    });
    deleteCountry.mockResolvedValueOnce({});
    confirmAction.mockResolvedValue(true);
    const { result } = renderHook(() => useCountryDirectory({ onDeleted }));

    await act(async () => {
      await result.current.handleDeleteCountry(SAMPLE_COUNTRY);
    });

    expect(confirmAction).toHaveBeenCalled();
    expect(deleteCountry).toHaveBeenLastCalledWith(1, { force: true });
    expect(onDeleted).toHaveBeenCalledWith(1);
  });

  test('declining the forced delete confirmation stops without a second API call', async () => {
    deleteCountry.mockRejectedValueOnce({
      response: { status: 409, data: { error: 'Encore lié à des utilisateurs' } },
    });
    confirmAction.mockResolvedValue(false);
    const { result } = renderHook(() => useCountryDirectory());

    await act(async () => {
      await result.current.handleDeleteCountry(SAMPLE_COUNTRY);
    });

    expect(deleteCountry).toHaveBeenCalledTimes(1);
  });

  test('a non-conflict delete error just notifies, without offering a forced retry', async () => {
    deleteCountry.mockRejectedValue({ response: { status: 500, data: { error: 'boom' } } });
    const { result } = renderHook(() => useCountryDirectory());

    await act(async () => {
      await result.current.handleDeleteCountry(SAMPLE_COUNTRY);
    });

    expect(confirmAction).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith('boom');
  });
});
