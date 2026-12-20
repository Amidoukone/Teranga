import { act, renderHook } from '@testing-library/react';
import useRegionDirectory from './useRegionDirectory';
import { getRegions, updateRegion, deleteRegion } from '../services/regions';
import { notify } from '../utils/notify';
import { confirmAction } from '../utils/confirm';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('../services/regions', () => { const __m = (() => ({
  getRegions: vi.fn(),
  updateRegion: vi.fn(),
  deleteRegion: vi.fn(),
}))(); return { ...__m, default: __m }; });
vi.mock('../utils/notify', () => ({ notify: vi.fn() }));
vi.mock('../utils/confirm', () => ({ confirmAction: vi.fn() }));

let mockConfirmDeleteNamed;
vi.mock('./useDeleteConfirm', () => ({
  useDeleteConfirm: () => ({ confirmDeleteNamed: (...args) => mockConfirmDeleteNamed(...args) }),
}));

const SAMPLE_REGION = {
  id: 10,
  name: 'Bamako',
  code: 'BKO',
  timezone: 'Africa/Bamako',
  isActive: true,
  countryId: 1,
};

describe('useRegionDirectory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConfirmDeleteNamed = vi.fn().mockResolvedValue(true);
    getRegions.mockResolvedValue([SAMPLE_REGION]);
  });

  test('loadRegions populates the list', async () => {
    const { result } = renderHook(() => useRegionDirectory());

    await act(async () => {
      await result.current.loadRegions();
    });

    expect(result.current.regions).toEqual([SAMPLE_REGION]);
    expect(result.current.loadingRegions).toBe(false);
  });

  test('startEditRegion seeds the draft from the given region', () => {
    const { result } = renderHook(() => useRegionDirectory());

    act(() => result.current.startEditRegion(SAMPLE_REGION));

    expect(result.current.editingRegionId).toBe(10);
    expect(result.current.regionDraft).toEqual({
      name: 'Bamako',
      code: 'BKO',
      timezone: 'Africa/Bamako',
      isActive: true,
      contactPhone: '',
    });
  });

  test('saveRegionEdit rejects a too-short name without calling the API', async () => {
    const { result } = renderHook(() => useRegionDirectory());
    act(() => result.current.startEditRegion(SAMPLE_REGION));
    act(() => result.current.setRegionDraft((d) => ({ ...d, name: 'B' })));

    await act(async () => {
      await result.current.saveRegionEdit();
    });

    expect(notify).toHaveBeenCalledWith('adminOnboardingPage.errors.regionEditValidation');
    expect(updateRegion).not.toHaveBeenCalled();
  });

  test('saveRegionEdit updates then reloads and stops editing', async () => {
    const { result } = renderHook(() => useRegionDirectory());
    act(() => result.current.startEditRegion(SAMPLE_REGION));
    updateRegion.mockResolvedValue({});

    await act(async () => {
      await result.current.saveRegionEdit();
    });

    expect(updateRegion).toHaveBeenCalledWith(10, {
      name: 'Bamako',
      code: 'BKO',
      timezone: 'Africa/Bamako',
      isActive: true,
      contactPhone: '',
    });
    expect(result.current.editingRegionId).toBeNull();
  });

  test('handleDeleteRegion does nothing without confirmation', async () => {
    mockConfirmDeleteNamed.mockResolvedValue(false);
    const { result } = renderHook(() => useRegionDirectory());

    await act(async () => {
      await result.current.handleDeleteRegion(SAMPLE_REGION);
    });

    expect(deleteRegion).not.toHaveBeenCalled();
  });

  test('a successful deletion removes the region locally and notifies onDeleted', async () => {
    const onDeleted = vi.fn();
    deleteRegion.mockResolvedValue({});
    const { result } = renderHook(() => useRegionDirectory({ onDeleted }));
    await act(async () => {
      await result.current.loadRegions();
    });

    await act(async () => {
      await result.current.handleDeleteRegion(SAMPLE_REGION);
    });

    expect(deleteRegion).toHaveBeenCalledWith(10);
    expect(result.current.regions).toEqual([]);
    expect(onDeleted).toHaveBeenCalledWith(10);
  });

  test('a 409 users-dependency conflict offers a forced delete, which then succeeds', async () => {
    const onDeleted = vi.fn();
    deleteRegion.mockRejectedValueOnce({
      response: { status: 409, data: { error: 'Encore liée à des utilisateurs' } },
    });
    deleteRegion.mockResolvedValueOnce({});
    confirmAction.mockResolvedValue(true);
    const { result } = renderHook(() => useRegionDirectory({ onDeleted }));
    await act(async () => {
      await result.current.loadRegions();
    });

    await act(async () => {
      await result.current.handleDeleteRegion(SAMPLE_REGION);
    });

    expect(confirmAction).toHaveBeenCalled();
    expect(deleteRegion).toHaveBeenLastCalledWith(10, { force: true });
    expect(onDeleted).toHaveBeenCalledWith(10);
  });

  test('a non-conflict delete error just notifies, without offering a forced retry', async () => {
    deleteRegion.mockRejectedValue({ response: { status: 500, data: { error: 'boom' } } });
    const { result } = renderHook(() => useRegionDirectory());

    await act(async () => {
      await result.current.handleDeleteRegion(SAMPLE_REGION);
    });

    expect(confirmAction).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith('boom');
  });
});
