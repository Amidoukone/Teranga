import { render, screen } from '@testing-library/react';

import AdminPhoneOrderPage from './AdminPhoneOrderPage';
import { getTradeCategories } from '../services/missionRequests';

vi.mock('react-router-dom', () => ({
  Link: ({ children, to, ...props }) => <a href={to} {...props}>{children}</a>,
  useLocation: () => ({ pathname: '/admin/phone-orders' }),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
}), { virtual: true });
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('../contexts/GeoContext', () => ({
  useGeo: () => ({ countryId: 1, countries: [], canSelect: false, setCountry: vi.fn(), loading: false }),
}));
vi.mock('../services/missionRequests', () => ({ getTradeCategories: vi.fn() }));
vi.mock('../services/missions', () => ({ createPhoneOrder: vi.fn(), getTaxiDispatchQueue: vi.fn() }));
vi.mock('../features/mission-creation/CategoryPicker', () => { const __m = (() => ({ tradeCategories }) => (
  <div>{tradeCategories.map((item) => <span key={item.slug}>{item.slug}</span>)}</div>
))(); return { ...__m, default: __m }; });
vi.mock('../features/mission-creation/LocationAutocompleteInput', () => { const __m = (() => () => null)(); return { ...__m, default: __m }; });
vi.mock('../features/mission-creation/MissionLocationMap', () => { const __m = (() => () => null)(); return { ...__m, default: __m }; });
vi.mock('../features/mobility/MobilityDispatchPanel', () => { const __m = (() => () => null)(); return { ...__m, default: __m }; });

test('la commande Services par appel masque Taxi et Livraison', async () => {
  getTradeCategories.mockResolvedValue([
    { id: 1, slug: 'mobilite', name: 'Mobilité' },
    { id: 2, slug: 'livraison', name: 'Livraison' },
    { id: 3, slug: 'plomberie', name: 'Plomberie' },
  ]);

  render(<AdminPhoneOrderPage />);

  expect(await screen.findByRole('heading', { name: 'servicePhoneOrder.title' })).toBeInTheDocument();
  expect(await screen.findByText('plomberie')).toBeInTheDocument();
  expect(screen.queryByText('mobilite')).not.toBeInTheDocument();
  expect(screen.queryByText('livraison')).not.toBeInTheDocument();
});
