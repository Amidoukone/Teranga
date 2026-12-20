import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import AdminProvidersPage from './AdminProvidersPage';
import { me } from '../services/auth';
import { listProviders, updateProviderStatus } from '../services/providers';
import { listTradeCategoriesAdmin } from '../services/tradeCategories';
import { notify } from '../utils/notify';

const mockNavigate = vi.fn();

vi.mock(
  'react-router-dom',
  () => ({
    Link: ({ children, to }) => <a href={to}>{children}</a>,
    useNavigate: () => mockNavigate,
  }),
  { virtual: true }
);

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key }),
}));

vi.mock('../utils/role', () => ({
  normalizeRole: (role) => role,
  isMasterUser: () => false,
}));
vi.mock('../services/auth', () => { const __m = (() => ({ me: vi.fn() }))(); return { ...__m, default: __m }; });
vi.mock('../services/users', () => ({ createUser: vi.fn() }));
vi.mock('../services/providers', () => ({
  listProviders: vi.fn(),
  createProvider: vi.fn(),
  updateProviderStatus: vi.fn(),
}));
vi.mock('../services/tradeCategories', () => ({
  listTradeCategoriesAdmin: vi.fn(),
}));
vi.mock('../utils/notify', () => ({
  notify: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  me.mockResolvedValue({ user: { id: 1, role: 'admin' } });
  listTradeCategoriesAdmin.mockResolvedValue([
    { id: 7, slug: 'mobilite', name: 'Mobilite', isActive: true },
  ]);
  listProviders.mockResolvedValue([
    {
      id: 42,
      type: 'independent',
      displayFirstName: 'Awa',
      status: 'probation',
      availabilityStatus: 'offline',
      tradeCategories: [{ id: 7, slug: 'mobilite', name: 'Mobilite' }],
      mobilityCompliance: {
        driverEligible: false,
        hasEligibleVehicle: false,
      },
      user: { email: 'awa@example.test' },
    },
  ]);
});

test('active le compte chauffeur et explique que les courses restent bloquees', async () => {
  updateProviderStatus.mockResolvedValue({
    provider: { id: 42, status: 'active', availabilityStatus: 'offline' },
    mobilityActivation: {
      accountActive: true,
      dispatchReady: false,
      compliance: { driverEligible: false, hasEligibleVehicle: false },
    },
  });

  render(<AdminProvidersPage />);

  expect(
    await screen.findByText('adminProvidersPage.mobilityState.pending')
  ).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'adminProvidersPage.actions.toActive' })
  );

  await waitFor(() =>
    expect(updateProviderStatus).toHaveBeenCalledWith(42, 'active')
  );
  expect(notify.success).toHaveBeenCalledWith(
    'adminProvidersPage.alerts.accountActivatedPendingCompliance'
  );
});
