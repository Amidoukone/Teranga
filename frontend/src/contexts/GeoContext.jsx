import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getCountries } from '../services/countries';
import { getRegions } from '../services/regions';
import { getGeoSelection, setGeoSelection } from '../services/geo';
import { useAuth } from './AuthContext';

const GeoContext = createContext(null);

// GeoProvider delegue l'etat d'authentification (user/token/role/scope admin) a
// AuthContext : il ne gere plus que la selection geographique (pays/region) et
// le chargement des listes pays/region qui en dependent. `useGeo()` garde la
// meme forme de retour (user/isAuthenticated inclus) pour ne pas casser les ~28
// consommateurs existants, mais une vraie reduction des re-renders demanderait
// de migrer ces consommateurs vers useAuth()/useGeo() separement (non fait ici,
// cf. docs/AUDIT_GLOBAL_SECURITE_ARCHITECTURE_2026-12-06.md).
export function GeoProvider({ children }) {
  const { user, isAuthenticated, isAdmin, isScopedAdmin, scopedCountryId, scopedRegionId } = useAuth();
  const initial = getGeoSelection();
  const [countryId, setCountryId] = useState(initial.countryId);
  const [regionId, setRegionId] = useState(initial.regionId);
  const [countries, setCountries] = useState([]);
  const [regions, setRegions] = useState([]);
  const [geoError, setGeoError] = useState(false);
  const [geoAttempt, setGeoAttempt] = useState(0);
  const regionRequest = useRef(0);
  const [loading, setLoading] = useState(true);
  const canSelect = isAdmin && !isScopedAdmin;
  const regionSourceCountryId = useMemo(() => {
    if (canSelect) return countryId;
    if (isScopedAdmin) return scopedCountryId ?? countryId;
    return user?.countryId ?? countryId;
  }, [canSelect, countryId, isScopedAdmin, scopedCountryId, user?.countryId]);

  const clearSelection = useCallback(() => {
    setCountryId(null);
    setRegionId(null);
    setGeoSelection({ countryId: null, regionId: null });
  }, []);

  const refreshRegions = useCallback(async (nextCountryId) => {
    const request = ++regionRequest.current;
    setRegions([]);
    if (!nextCountryId || !isAuthenticated) {
      setRegions([]);
      setRegionId(null);
      return;
    }
    try {
      const list = await getRegions({ countryId: nextCountryId });
      if (request === regionRequest.current) {
        setRegions((list || []).filter((region) => String(region.countryId ?? region.country_id) === String(nextCountryId)));
        setGeoError(false);
      }
    } catch (e) {
      console.error('GeoContext load regions error:', e);
      if (request === regionRequest.current) {
        // Une panne réseau ne doit jamais ressembler silencieusement à "aucune
        // région dans ce pays" : l'utilisateur doit pouvoir distinguer les deux.
        setRegions([]);
        setGeoError(true);
      }
    }
  }, [isAuthenticated]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isAuthenticated) {
        if (active) {
          setCountries([]);
          setRegions([]);
          clearSelection();
          setLoading(false);
        }
        return;
      }
      if (active) setLoading(true);
      try {
        const list = await getCountries(canSelect ? { includeInactive: true } : {});
        if (active) { setCountries(list || []); setGeoError(false); }
      } catch (e) {
        // Une panne réseau ne doit jamais ressembler silencieusement à "aucun
        // pays configuré" : l'utilisateur doit pouvoir distinguer les deux et
        // réessayer plutôt que de voir le sélecteur de territoire se vider.
        if (active) { setCountries([]); setGeoError(true); }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [clearSelection, isAuthenticated, canSelect, scopedCountryId, scopedRegionId, geoAttempt]);

  useEffect(() => {
    if (!isAuthenticated) return;

    if (isScopedAdmin) {
      setCountryId(scopedCountryId);
      setRegionId(scopedRegionId);
      setGeoSelection({ countryId: scopedCountryId, regionId: scopedRegionId });
      return;
    }

    if (!isAdmin) {
      clearSelection();
    }
  }, [
    clearSelection,
    isAdmin,
    isAuthenticated,
    isScopedAdmin,
    scopedCountryId,
    scopedRegionId,
  ]);

  useEffect(() => {
    refreshRegions(regionSourceCountryId);
    return () => { regionRequest.current += 1; };
  }, [regionSourceCountryId, refreshRegions, geoAttempt]);

  const retryGeo = useCallback(() => setGeoAttempt((value) => value + 1), []);

  useEffect(() => {
    setGeoSelection({ countryId, regionId });
  }, [countryId, regionId]);

  const setCountry = useCallback((next) => {
    if (!canSelect) return;
    // Persist before routes remount and issue their first request for the new country.
    regionRequest.current += 1;
    setRegions([]);
    setGeoSelection({ countryId: next || null, regionId: null });
    setCountryId(next || null);
    setRegionId(null);
  }, [canSelect]);

  const setRegion = useCallback((next) => {
    if (!canSelect) return;
    if (next && !regions.some((region) => String(region.id) === String(next) && String(region.countryId ?? region.country_id) === String(countryId))) return;
    setGeoSelection({ countryId, regionId: next || null });
    setRegionId(next || null);
  }, [canSelect, countryId, regions]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated,
      countryId,
      regionId,
      countries,
      regions,
      scopedCountryId,
      scopedRegionId,
      setCountry,
      setRegion,
      loading,
      canSelect,
      isScopedAdmin,
      geoError,
      retryGeo,
    }),
    [
      user,
      isAuthenticated,
      countryId,
      regionId,
      countries,
      regions,
      scopedCountryId,
      scopedRegionId,
      setCountry,
      setRegion,
      loading,
      canSelect,
      geoError,
      retryGeo,
      isScopedAdmin,
    ]
  );

  return <GeoContext.Provider value={value}>{children}</GeoContext.Provider>;
}

export function useGeo() {
  const ctx = useContext(GeoContext);
  if (!ctx) {
    throw new Error('useGeo must be used within GeoProvider');
  }
  return ctx;
}
