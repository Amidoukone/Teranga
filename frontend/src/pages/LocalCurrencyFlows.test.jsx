import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ServiceTransactionsPage from './ServiceTransactionsPage';
import ServiceTasksPage from './ServiceTasksPage';
import { me } from '../services/auth';
import { getServiceById } from '../services/services';
import { createTransaction, getTransactionsWithMeta } from '../services/transactions';
import api from '../services/api';

const mockTranslate = (key) => key;
const mockHeaders = {};
const mockLocation = { pathname: '/services/14/transactions', search: '', state: null };

vi.mock('react-router-dom', () => ({
  Link: ({ children, to }) => <a href={to}>{children}</a>,
  useParams: () => ({ id: '14' }),
  useNavigate: () => vi.fn(),
  useLocation: () => mockLocation,
  useSearchParams: () => useState(() => new URLSearchParams()),
}), { virtual: true });
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: mockTranslate }) }));
vi.mock('../i18n', () => { const __m = (() => ({ t: (key, options) => options?.defaultValue || key }))(); return { ...__m, default: __m }; });
vi.mock('../i18n/useLocale', () => ({ useLocale: () => ({ formatDateTime: (value) => value, formatNumber: String }) }));
vi.mock('../services/auth', () => { const __m = (() => ({ me: vi.fn(), getAuthHeader: () => mockHeaders }))(); return { ...__m, default: __m }; });
vi.mock('../services/services', () => ({ getServiceById: vi.fn() }));
vi.mock('../services/transactions', () => { const __m = (() => ({ createTransaction: vi.fn(), getTransactionsWithMeta: vi.fn() }))(); return { ...__m, default: __m }; });
vi.mock('../services/api', () => { const __m = (() => ({ get: vi.fn(), post: vi.fn() }))(); return { ...__m, default: __m }; });
vi.mock('../utils/notify', () => ({ notify: vi.fn() }));
vi.mock('../contexts/GeoContext', () => ({ useGeo: () => ({ user: { id: 4 }, countryId: 1 }) }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 4 } }) }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  me.mockResolvedValue({ user: { id: 4, role: 'admin' } });
  getServiceById.mockResolvedValue({ id: 14, title: 'Service Accra', type: 'errand', currency: 'GHS' });
  getTransactionsWithMeta.mockResolvedValue({ items: [], pagination: { total: 0 } });
  createTransaction.mockResolvedValue({ id: 8 });
  api.get.mockResolvedValue({ data: { tasks: [] } });
  api.post.mockResolvedValue({ data: { task: { id: 8 } } });
});

test('service transactions display the local currency and keep it as the default after submission', async () => {
  render(<ServiceTransactionsPage />);
  await userEvent.click(await screen.findByRole('button', { name: 'financialWorkspace.add' }));
  const inherited = await screen.findByRole('option', { name: 'financialWorkspace.inheritedCurrency (GHS)' });
  expect(inherited.selected).toBe(true);
  await userEvent.type(screen.getByRole('textbox', { name: 'financialWorkspace.amount' }), '500');
  await userEvent.upload(screen.getByLabelText('financialWorkspace.proof'), new File(['receipt'], 'receipt.pdf', { type: 'application/pdf' }));
  fireEvent.submit(screen.getByRole('form', { name: 'financialWorkspace.add' }));
  await waitFor(() => expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ serviceId: 14, amount: '500', currency: undefined })));
  await screen.findByText('financialWorkspace.saved');
  await userEvent.click(screen.getByRole('button', { name: 'financialWorkspace.add' }));
  expect(screen.getByRole('option', { name: 'financialWorkspace.inheritedCurrency (GHS)' }).selected).toBe(true);
});

test('a service transaction can explicitly select a country currency absent from the historical labels', async () => {
  render(<ServiceTransactionsPage />);
  await userEvent.click(await screen.findByRole('button', { name: 'financialWorkspace.add' }));
  await screen.findByRole('option', { name: 'financialWorkspace.inheritedCurrency (GHS)' });
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'financialWorkspace.currency' }), 'GHS');
  await userEvent.type(screen.getByRole('textbox', { name: 'financialWorkspace.amount' }), '500');
  await userEvent.upload(screen.getByLabelText('financialWorkspace.proof'), new File(['receipt'], 'receipt.pdf', { type: 'application/pdf' }));
  fireEvent.submit(screen.getByRole('form', { name: 'financialWorkspace.add' }));
  await waitFor(() => expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ currency: 'GHS' })));
});

test('tasks use the service currency without fetching all services or substituting XOF', async () => {
  api.get.mockResolvedValue({ data: { tasks: [], pagination: { total: 0 }, canCreate: true, viewer: { id: 4, role: 'admin' }, serviceContext: { id: 14, title: 'Service Accra', currency: 'GHS' } } });
  render(<ServiceTasksPage />);
  await userEvent.click(await screen.findByRole('button', { name: 'serviceSteps.add' }));
  const inherited = await screen.findByRole('option', { name: 'common.currencyFromService (GHS)', hidden: true });
  expect(inherited.selected).toBe(true);
  expect(api.get).toHaveBeenCalledWith('/tasks/service/14', expect.objectContaining({ params: { workspace: true, page: 1, limit: 20 } }));
  expect(api.get).not.toHaveBeenCalledWith('/services/me', expect.anything());
  await userEvent.type(screen.getByLabelText('serviceSteps.name'), 'Contrôle du document');
  const submit = screen.getByRole('button', { name: 'serviceSteps.create' });
  await userEvent.click(submit);
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/tasks', expect.objectContaining({ serviceId: 14, currency: undefined }), expect.anything()));
  await userEvent.click(await screen.findByRole('button', { name: 'serviceSteps.add' }));
  expect(screen.getByRole('option', { name: 'common.currencyFromService (GHS)', hidden: true }).selected).toBe(true);
});
