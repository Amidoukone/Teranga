import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import LocationStep from './LocationStep';
import { reverseGeocodeLocation } from '../../../services/missions';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('../../../services/missions', () => ({ reverseGeocodeLocation: vi.fn() }));
vi.mock('../MissionLocationMap', () => { const __m = (() => () => <div data-testid="location-map" />)(); return { ...__m, default: __m }; });
vi.mock('../LocationAutocompleteInput', () => { const __m = (() => (props) => <input id={props.id} value={props.value || ''} onChange={(event) => props.onChange(event.target.value)} />)(); return { ...__m, default: __m }; });

test('maps stay unloaded until requested and selecting a map is optional', async () => {
  render(<LocationStep address="" pickupAddress="" requiresPickup onAddressChange={vi.fn()} onPickupAddressChange={vi.fn()} />);
  expect(screen.queryByTestId('location-map')).not.toBeInTheDocument();
  expect(screen.getByLabelText('missionCreation.location.pickupAddressLabel')).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'missionCreation.location.showMap' })[0]);
  expect(await screen.findByTestId('location-map')).toBeInTheDocument();
});

test('GPS coordinates survive a failed reverse geocoding request', async () => {
  reverseGeocodeLocation.mockRejectedValueOnce(new Error('Network unavailable'));
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
    getCurrentPosition: (success) => success({ coords: { latitude: 12.63, longitude: -8 } }),
  } });
  const onCurrentLocationResolved = vi.fn();
  render(<LocationStep address="" onAddressChange={vi.fn()} onCurrentLocationResolved={onCurrentLocationResolved} />);
  fireEvent.click(screen.getByRole('button', { name: 'missionCreation.location.useCurrentLocation' }));
  await waitFor(() => expect(onCurrentLocationResolved).toHaveBeenCalledWith({ latitude: 12.63, longitude: -8, address: null }));
  expect(screen.getByRole('button', { name: 'missionCreation.location.useCurrentLocation' })).toBeEnabled();
});
