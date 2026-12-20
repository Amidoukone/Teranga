import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProjectDetailPage from './ProjectDetailPage';
import { getProjectById, getProjectPhases, getProjectDocuments } from '../services/projects';
import { getAllTransactions } from '../services/transactions';
import { me } from '../services/auth';

const mockTranslate = (key) => key;
const mockNavigate = vi.fn();

vi.mock('../features/projects/ProjectManagement', () => { const __m = (() => () => null)(); return { ...__m, default: __m }; });
vi.mock('../features/mission-tracking/WorkProgressPanel', () => { const __m = (() => () => null)(); return { ...__m, default: __m }; });
vi.mock('../features/finance/FinancialWorkspace', () => { const __m = (() => ({ kind, reference, embedded }) => <p data-testid="project-payments">{`${kind}:${reference}:${embedded}`}</p>)(); return { ...__m, default: __m }; });
vi.mock('react-router-dom', () => ({ Link: ({ to, children }) => <a href={to}>{children}</a>, useLocation: () => ({}), useNavigate: () => mockNavigate, useParams: () => ({ id: '14' }) }), { virtual: true });
vi.mock('../contexts/GeoContext', () => ({ useGeo: () => ({ user: { id: 1, role: 'admin' } }) }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'admin' } }) }));
vi.mock('../features/service-workspace/ProjectTasksPanel', () => { const __m = (() => () => null)(); return { ...__m, default: __m }; });
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: mockTranslate }) }));
vi.mock('../i18n', () => { const __m = (() => ({ t: (key, values) => values?.defaultValue || key }))(); return { ...__m, default: __m }; });
vi.mock('../i18n/useLocale', () => ({ useLocale: () => ({ formatNumber: String, formatDate: String, formatDateTime: String }) }));
vi.mock('../hooks/useDeleteConfirm', () => ({ useDeleteConfirm: () => ({ confirmDelete: vi.fn() }) }));
vi.mock('../services/auth', () => { const __m = (() => ({ me: vi.fn() }))(); return { ...__m, default: __m }; });
vi.mock('../services/projects', () => { const __m = (() => ({ getProjectById: vi.fn(), getProjectPhases: vi.fn(), getProjectDocuments: vi.fn() }))(); return { ...__m, default: __m }; });
vi.mock('../services/transactions', () => { const __m = (() => ({ getAllTransactions: vi.fn(), createTransaction: vi.fn() }))(); return { ...__m, default: __m }; });
vi.mock('../utils/notify', () => ({ notify: vi.fn() }));

test('a project displays separate currency balances and opens the common financial workspace', async () => {
  me.mockResolvedValue({ user: { id: 1, role: 'admin' } });
  getProjectById.mockResolvedValue({ id: 14, title: 'Projet Accra', countryId: 2, currency: 'GHS', budget: 500, type: 'autre', status: 'created' });
  getProjectPhases.mockResolvedValue([]);
  getProjectDocuments.mockResolvedValue([]);
  getAllTransactions.mockResolvedValue([
    { id: 1, type: 'revenue', amount: 100, currency: 'GHS' },
    { id: 2, type: 'expense', amount: 2000, currency: 'GNF' },
  ]);
  render(<ProjectDetailPage />);
  await userEvent.click(await screen.findByText('dossier.finance', { selector: 'summary' }));
  expect(getAllTransactions).toHaveBeenCalledWith({ projectId: '14', countryId: 2, regionId: null });
  expect(within(screen.getByRole('group', { name: 'GHS' })).getAllByText('100 GHS')).toHaveLength(2);
  expect(within(screen.getByRole('group', { name: 'GNF' })).getByText('-2000 GNF')).toBeInTheDocument();
  expect(await screen.findByTestId('project-payments')).toHaveTextContent('project:14:true');
  expect(screen.queryByRole('link', { name: 'financialWorkspace.title' })).not.toBeInTheDocument();
});
