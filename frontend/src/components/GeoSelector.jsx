import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useGeo } from '../contexts/GeoContext';
import { useAuth } from '../contexts/AuthContext';

export default function GeoSelector({ summaryOnly = false, stacked = false, idPrefix = 'geo' }) {
  const { t } = useTranslation();
  const { scopedCountryId, scopedRegionId } = useAuth();
  const {
    countryId,
    regionId,
    countries,
    regions,
    setCountry,
    setRegion,
    loading,
    canSelect,
    geoError,
    retryGeo,
  } = useGeo();

  const countryOptions = useMemo(() => countries || [], [countries]);
  const regionOptions = useMemo(() => regions || [], [regions]);

  if (loading) {
    return (
      <div className="text-xs text-text-muted">{t('geo.loading')}</div>
    );
  }

  // Une panne réseau ne doit jamais se présenter comme "aucun territoire" :
  // on le signale explicitement avec un moyen de réessayer.
  if (geoError && countryOptions.length === 0) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
        <span>{t('geo.loadError')}</span>
        <button type="button" onClick={retryGeo} className="min-h-8 underline">
          {t('geo.retry')}
        </button>
      </div>
    );
  }

  const displayCountryId = canSelect
    ? countryId
    : scopedCountryId ?? countryId;
  const displayRegionId = canSelect
    ? regionId
    : scopedRegionId ?? regionId;

  const selectedCountry = countryOptions.find(
    (c) => String(c.id) === String(displayCountryId)
  );
  const selectedRegion = regionOptions.find(
    (r) => String(r.id) === String(displayRegionId)
  );

  if (summaryOnly) {
    const country = selectedCountry?.name || (displayCountryId ? t('geo.countryId', { id: displayCountryId }) : t('geo.allCountries'));
    const region = displayRegionId ? selectedRegion?.name || t('geo.regionId', { id: displayRegionId }) : '';
    return <span className="block truncate" title={[country, region].filter(Boolean).join(' · ')}>{[country, region].filter(Boolean).join(' · ')}</span>;
  }

  if (!canSelect) {
    const countryLabel = selectedCountry?.name
      ? selectedCountry.name
      : displayCountryId
      ? t('geo.countryId', { id: displayCountryId })
      : t('geo.countryUnknown');
    const regionLabel = selectedRegion?.name
      ? selectedRegion.name
      : t('geo.regionId', { id: displayRegionId });

    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
        <span className="rounded-full border border-border/70 bg-surface-main/70 px-2 py-0.5 text-[10px] uppercase tracking-wide text-text-secondary">
          {t('geo.scope')}
        </span>
        <span className="text-text-muted">
          {countryLabel}
        </span>
        {displayRegionId && (
          <span className="text-text-muted">
            - {regionLabel}
          </span>
        )}
      </div>
    );
  }

  const selectBase =
    "bg-surface-card/90 text-text-primary rounded-lg px-2.5 py-1.5 border border-border/60 " +
    "shadow-sm focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/40";

  const selectDisabled =
    "bg-surface-main/40 text-text-muted border-border/40 cursor-not-allowed";

  return (
    <div className={`${stacked ? 'grid grid-cols-1' : 'flex flex-wrap items-center'} gap-2 text-xs`}>
      <label className={stacked ? 'text-sm font-medium text-text-secondary' : 'sr-only'} htmlFor={`${idPrefix}-country`}>
        {t('geo.countryLabel')}
      </label>
      <select
        id={`${idPrefix}-country`}
        className={`${selectBase} min-h-11 min-w-0 ${stacked ? 'w-full' : ''}`}
        value={countryId || ''}
        onChange={(e) => setCountry(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">{t('geo.allCountries')}</option>
        {countryOptions.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}{c.isActive === false ? ` · ${t('geo.configuring')}` : ''}
          </option>
        ))}
      </select>

      <label className={stacked ? 'text-sm font-medium text-text-secondary' : 'sr-only'} htmlFor={`${idPrefix}-region`}>
        {t('geo.regionLabel')}
      </label>
      <select
        id={`${idPrefix}-region`}
        className={[selectBase, 'min-h-11 min-w-0', stacked ? 'w-full' : '', !countryId ? selectDisabled : ""].join(" ").trim()}
        value={regionId || ''}
        onChange={(e) => setRegion(e.target.value ? Number(e.target.value) : null)}
        disabled={!countryId}
      >
        <option value="">{t('geo.allRegions')}</option>
        {regionOptions.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    </div>
  );
}


