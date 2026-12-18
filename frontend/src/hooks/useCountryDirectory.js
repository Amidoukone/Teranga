import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getCountries, updateCountry, deleteCountry } from '../services/countries';
import { notify } from '../utils/notify';
import { useDeleteConfirm } from './useDeleteConfirm';
import { isUsersDependencyConflict, confirmForceDelete } from '../utils/adminDirectoryDeleteGuards';

/**
 * Liste admin des pays (AdminOnboardingPage) : chargement, édition inline, suppression avec
 * confirmation + repli sur suppression forcée en cas de conflit "utilisateurs encore liés" (409).
 * `onDeleted(countryId)` est appelé de façon synchrone juste après une suppression réussie (avant
 * le rechargement des listes), pour laisser l'appelant réagir — ex: réinitialiser l'état du
 * wizard si le pays supprimé est celui en cours de création — même ordonnancement que l'original.
 * `loadRegions` est injecté par l'appelant car les régions dépendent du pays supprimé (recharger
 * les deux listes après une suppression de pays, comme l'original).
 */
export default function useCountryDirectory({ onDeleted, loadRegions } = {}) {
  const { t } = useTranslation();
  const { confirmDeleteNamed } = useDeleteConfirm();

  const [countries, setCountries] = useState([]);
  const [loadingCountries, setLoadingCountries] = useState(false);
  const [editingCountryId, setEditingCountryId] = useState(null);
  const [countryDraft, setCountryDraft] = useState({
    name: '',
    isoCode: '',
    currency: '',
    defaultLanguage: '',
    timezone: '',
    isActive: true,
    contactPhone: '',
  });

  const countryLookup = useMemo(() => {
    const map = new Map();
    countries.forEach((c) => map.set(String(c.id), c));
    return map;
  }, [countries]);

  async function loadCountries() {
    setLoadingCountries(true);
    try {
      const list = await getCountries({ includeInactive: true });
      setCountries(list);
    } catch (e) {
      console.error('AdminOnboardingPage load countries error:', e);
    } finally {
      setLoadingCountries(false);
    }
  }

  function startEditCountry(country) {
    setEditingCountryId(country.id);
    setCountryDraft({
      name: country.name || '',
      isoCode: country.isoCode || '',
      currency: country.currency || '',
      defaultLanguage: country.defaultLanguage || '',
      timezone: country.timezone || '',
      isActive: Boolean(country.isActive),
      contactPhone: country.contactPhone || '',
    });
  }

  async function saveCountryEdit() {
    if (!editingCountryId) return;
    const original = countryLookup.get(String(editingCountryId));
    const trimmedName = countryDraft.name.trim();
    const trimmedIso = countryDraft.isoCode.trim().toUpperCase();
    const normalizedCurrency = countryDraft.currency.trim().toUpperCase();
    const normalizedLanguage = countryDraft.defaultLanguage.trim().toLowerCase();
    const normalizedTimezone = countryDraft.timezone.trim();
    const activating = countryDraft.isActive && !original?.isActive;

    if (
      trimmedName.length < 2 ||
      !/^[A-Z]{2}$/.test(trimmedIso) ||
      (normalizedCurrency && !/^[A-Z]{3}$/.test(normalizedCurrency)) ||
      (normalizedLanguage && !/^[a-z]{2,3}(-[a-z]{2})?$/.test(normalizedLanguage)) ||
      (activating && (!normalizedCurrency || !normalizedLanguage || !normalizedTimezone))
    ) {
      notify(t('adminOnboardingPage.errors.countryEditValidation'));
      return;
    }

    try {
      const payload = {
        name: trimmedName,
        isoCode: trimmedIso,
        contactPhone: countryDraft.contactPhone.trim(),
      };
      if (normalizedCurrency && normalizedCurrency !== original?.currency) payload.currency = normalizedCurrency;
      if (normalizedLanguage && normalizedLanguage !== original?.defaultLanguage) payload.defaultLanguage = normalizedLanguage;
      if (normalizedTimezone && normalizedTimezone !== original?.timezone) payload.timezone = normalizedTimezone;
      if (countryDraft.isActive !== Boolean(original?.isActive)) payload.isActive = countryDraft.isActive;
      await updateCountry(editingCountryId, payload);
      setEditingCountryId(null);
      await loadCountries();
    } catch (err) {
      const issues = err?.response?.data?.issues;
      notify(
        Array.isArray(issues) && issues.length
          ? issues.map((item) => item.message).join(' ')
          : err?.response?.data?.error || t('adminOnboardingPage.errors.countryEdit')
      );
    }
  }

  async function handleDeleteCountry(country) {
    const confirmed = await confirmDeleteNamed('country', country.name);
    if (!confirmed) return;

    try {
      await deleteCountry(country.id);
      onDeleted?.(country.id);
      await loadCountries();
      await loadRegions?.();
    } catch (err) {
      if (isUsersDependencyConflict(err)) {
        const confirmForce = await confirmForceDelete('country', country.name);
        if (!confirmForce) return;

        try {
          await deleteCountry(country.id, { force: true });
          onDeleted?.(country.id);
          await loadCountries();
          await loadRegions?.();
          return;
        } catch (forceErr) {
          notify(forceErr?.response?.data?.error || t('adminOnboardingPage.errors.countryDelete'));
          return;
        }
      }
      notify(err?.response?.data?.error || t('adminOnboardingPage.errors.countryDelete'));
    }
  }

  return {
    countries,
    loadingCountries,
    editingCountryId,
    setEditingCountryId,
    countryDraft,
    setCountryDraft,
    countryLookup,
    loadCountries,
    startEditCountry,
    saveCountryEdit,
    handleDeleteCountry,
  };
}
