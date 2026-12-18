import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getRegions, updateRegion, deleteRegion } from '../services/regions';
import { notify } from '../utils/notify';
import { useDeleteConfirm } from './useDeleteConfirm';
import { isUsersDependencyConflict, confirmForceDelete } from '../utils/adminDirectoryDeleteGuards';

/**
 * Liste admin des régions (AdminOnboardingPage) : chargement, édition inline, suppression avec
 * confirmation + repli sur suppression forcée en cas de conflit "utilisateurs encore liés" (409).
 * `onDeleted(regionId)` est appelé de façon synchrone juste après le retrait de la région de
 * `regions`, pour laisser l'appelant retirer la région de ses propres listes dérivées (ex: régions
 * créées pendant le wizard) — même ordonnancement que l'original.
 */
export default function useRegionDirectory({ onDeleted } = {}) {
  const { t } = useTranslation();
  const { confirmDeleteNamed } = useDeleteConfirm();

  const [regions, setRegions] = useState([]);
  const [loadingRegions, setLoadingRegions] = useState(false);
  const [editingRegionId, setEditingRegionId] = useState(null);
  const [regionDraft, setRegionDraft] = useState({
    name: '',
    code: '',
    timezone: '',
    isActive: true,
    contactPhone: '',
  });

  async function loadRegions() {
    setLoadingRegions(true);
    try {
      const list = await getRegions({
        includeInactive: true,
        includeCountry: true,
      });
      setRegions(list);
    } catch (e) {
      console.error('AdminOnboardingPage load regions error:', e);
    } finally {
      setLoadingRegions(false);
    }
  }

  function startEditRegion(region) {
    setEditingRegionId(region.id);
    setRegionDraft({
      name: region.name || '',
      code: region.code || '',
      timezone: region.timezone || '',
      isActive: Boolean(region.isActive),
      contactPhone: region.contactPhone || '',
    });
  }

  async function saveRegionEdit() {
    if (!editingRegionId) return;
    const trimmedName = regionDraft.name.trim();
    const trimmedCode = regionDraft.code.trim().toUpperCase();

    if (trimmedName.length < 2) {
      notify(t('adminOnboardingPage.errors.regionEditValidation'));
      return;
    }

    try {
      await updateRegion(editingRegionId, {
        name: trimmedName,
        code: trimmedCode || null,
        timezone: regionDraft.timezone.trim() || null,
        isActive: regionDraft.isActive,
        contactPhone: regionDraft.contactPhone.trim(),
      });
      setEditingRegionId(null);
      await loadRegions();
    } catch (err) {
      notify(err?.response?.data?.error || t('adminOnboardingPage.errors.regionEdit'));
    }
  }

  async function handleDeleteRegion(region) {
    const confirmed = await confirmDeleteNamed('region', region.name);
    if (!confirmed) return;

    try {
      await deleteRegion(region.id);
      setRegions((prev) => prev.filter((r) => r.id !== region.id));
      onDeleted?.(region.id);
    } catch (err) {
      if (isUsersDependencyConflict(err)) {
        const confirmForce = await confirmForceDelete('region', region.name);
        if (!confirmForce) return;

        try {
          await deleteRegion(region.id, { force: true });
          setRegions((prev) => prev.filter((r) => r.id !== region.id));
          onDeleted?.(region.id);
          return;
        } catch (forceErr) {
          notify(forceErr?.response?.data?.error || t('adminOnboardingPage.errors.regionDelete'));
          return;
        }
      }
      notify(err?.response?.data?.error || t('adminOnboardingPage.errors.regionDelete'));
    }
  }

  return {
    regions,
    loadingRegions,
    editingRegionId,
    setEditingRegionId,
    regionDraft,
    setRegionDraft,
    loadRegions,
    startEditRegion,
    saveRegionEdit,
    handleDeleteRegion,
  };
}
