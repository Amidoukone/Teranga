import { useEffect, useRef, useState } from 'react';
import useFocusTrap from './useFocusTrap';

/**
 * Etat + actions d'une lightbox d'images (ouverture/fermeture, navigation clavier flèches
 * gauche/droite, boutons prev/next, piège de focus). Généralisation du pattern déjà dupliqué
 * sous des formes voisines dans plusieurs pages (AdminPropertiesPage, AdminProductsPage,
 * OrderDetailPage, ProductDetailPage, TaskEvidencesPage) — seule AdminPropertiesPage.js la
 * consomme pour l'instant, les autres gardent leur propre variante (index dans une liste
 * d'évidences plutôt qu'un tableau d'URLs direct) pour ne pas élargir le périmètre de ce
 * chantier. La fermeture/l'ouverture/la navigation restent inchangées par rapport à l'original.
 */
export default function useImageLightbox() {
  const [lightbox, setLightbox] = useState({ open: false, images: [], index: 0 });
  const lightboxRef = useRef(null);

  function openLightbox(images, index = 0) {
    if (!images || !images.length) return;
    setLightbox({ open: true, images, index });
  }
  function closeLightbox() {
    setLightbox({ open: false, images: [], index: 0 });
  }
  function nextImage() {
    setLightbox((lb) => ({
      ...lb,
      index: (lb.index + 1) % lb.images.length,
    }));
  }
  function prevImage() {
    setLightbox((lb) => ({
      ...lb,
      index: (lb.index - 1 + lb.images.length) % lb.images.length,
    }));
  }

  useEffect(() => {
    if (!lightbox.open) return;

    function onKey(e) {
      if (e.key === 'ArrowRight') nextImage();
      if (e.key === 'ArrowLeft') prevImage();
    }

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightbox.open, lightbox.index]);

  useFocusTrap({
    active: lightbox.open,
    containerRef: lightboxRef,
    onEscape: () => closeLightbox(),
  });

  return { lightbox, lightboxRef, openLightbox, closeLightbox, nextImage, prevImage };
}
