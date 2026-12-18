import { act, fireEvent, renderHook } from '@testing-library/react';
import useImageLightbox from './useImageLightbox';

describe('useImageLightbox', () => {
  test('starts closed with no images', () => {
    const { result } = renderHook(() => useImageLightbox());
    expect(result.current.lightbox).toEqual({ open: false, images: [], index: 0 });
  });

  test('openLightbox with an empty/missing image list is a no-op', () => {
    const { result } = renderHook(() => useImageLightbox());

    act(() => result.current.openLightbox([], 0));
    expect(result.current.lightbox.open).toBe(false);

    act(() => result.current.openLightbox(undefined, 0));
    expect(result.current.lightbox.open).toBe(false);
  });

  test('openLightbox opens at the given index', () => {
    const { result } = renderHook(() => useImageLightbox());

    act(() => result.current.openLightbox(['a.jpg', 'b.jpg', 'c.jpg'], 1));

    expect(result.current.lightbox).toEqual({
      open: true,
      images: ['a.jpg', 'b.jpg', 'c.jpg'],
      index: 1,
    });
  });

  test('closeLightbox resets to the initial state', () => {
    const { result } = renderHook(() => useImageLightbox());

    act(() => result.current.openLightbox(['a.jpg', 'b.jpg'], 1));
    act(() => result.current.closeLightbox());

    expect(result.current.lightbox).toEqual({ open: false, images: [], index: 0 });
  });

  test('nextImage/prevImage wrap around the image list', () => {
    const { result } = renderHook(() => useImageLightbox());
    act(() => result.current.openLightbox(['a.jpg', 'b.jpg', 'c.jpg'], 2));

    act(() => result.current.nextImage());
    expect(result.current.lightbox.index).toBe(0);

    act(() => result.current.prevImage());
    expect(result.current.lightbox.index).toBe(2);
  });

  test('ArrowRight/ArrowLeft navigate while open, and are ignored while closed', () => {
    const { result } = renderHook(() => useImageLightbox());

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(result.current.lightbox.index).toBe(0);

    act(() => result.current.openLightbox(['a.jpg', 'b.jpg', 'c.jpg'], 0));

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(result.current.lightbox.index).toBe(1);

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(result.current.lightbox.index).toBe(0);
  });
});
