import { useGeo } from '../contexts/GeoContext';
import { useAuth } from '../contexts/AuthContext';
import { territoryContact } from '../utils/territoryContact';

export default function useTerritorySupport() {
  const { user } = useAuth();
  const { countryId: geoCountryId, regionId: geoRegionId, countries, regions } = useGeo();
  const countryId = geoCountryId || user?.countryId;
  const regionId = geoRegionId || (String(countryId) === String(user?.countryId) ? user?.regionId : null);
  return territoryContact({
    country: countries?.find((country) => String(country.id) === String(countryId)),
    region: regions?.find((region) => String(region.id) === String(regionId)),
  });
}
