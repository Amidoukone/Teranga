import { render, screen, waitFor } from '@testing-library/react';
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

jest.mock('react-router-dom', () => ({
  Link: ({ children, to }) => <a href={to}>{children}</a>,
  useParams: () => ({ id: '14' }),
  useNavigate: () => jest.fn(),
  useLocation: () => mockLocation,
  useSearchParams: () => { const React = require('react'); return React.useState(() => new URLSearchParams()); },
}), { virtual: true });
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: mockTranslate }) }));
jest.mock('../i18n', () => ({ t: (key, options) => options?.defaultValue || key }));
jest.mock('../i18n/useLocale', () => ({ useLocale: () => ({ formatDateTime: (value) => value, formatNumber: String }) }));
jest.mock('../services/auth', () => ({ me: jest.fn(), getAuthHeader: () => mockHeaders }));
jest.mock('../services/services', () => ({ getServiceById: jest.fn() }));
jest.mock('../services/transactions', () => ({ createTransaction: jest.fn(), getTransactionsWithMeta: jest.fn() }));
jest.mock('../services/api', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('../utils/notify', () => ({ notify: jest.fn() }));
jest.mock('../contexts/GeoContext', () => ({ useGeo: () => ({ user: { id: 4 }, countryId: 1 }) }));
jest.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 4 } }) }));

beforeEach(() => {
  jest.clearAllMocks();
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
  userEvent.upload(screen.getByLabelText('financialWorkspace.proof'), new File(['receipt'], 'receipt.pdf', { type: 'application/pdf' }));
  await userEvent.click(screen.getByRole('button', { name: 'financialWorkspace.save' }));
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
  userEvent.upload(screen.getByLabelText('financialWorkspace.proof'), new File(['receipt'], 'receipt.pdf', { type: 'application/pdf' }));
  await userEvent.click(screen.getByRole('button', { name: 'financialWorkspace.save' }));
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
