import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import AgentServicesPage from './AgentServicesPage';
import { getAgentServices, startService } from '../services/services';

vi.mock('../features/mission-tracking/AgentCoordinationPanel', () => { const __m = (() => () => null)(); return { ...__m, default: __m }; });
vi.mock('react-router-dom', () => ({
  Link: ({ children, to, ...props }) => <a href={to} {...props}>{children}</a>,
}), { virtual: true });
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('../services/services', () => ({
  completeService: vi.fn(),
  getAgentServices: vi.fn(),
  startService: vi.fn(),
}));
vi.mock('../i18n/useLocale', () => ({
  useLocale: () => ({ formatDate: (value) => value, formatNumber: (value) => String(value) }),
}));

describe('AgentServicesPage simplifiée', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAgentServices.mockResolvedValue({ items: [
      {
        id: 9,
        title: 'Récupérer un document',
        type: 'administrative',
        status: 'created',
        client: { firstName: 'Awa', phone: '+22370000000' },
      },
    ], pagination: { total: 1 } });
    startService.mockResolvedValue({ id: 9, status: 'in_progress' });
  });

  test('démarre le service avec le bouton principal', async () => {
    render(<AgentServicesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'serviceTracking.actions.start' }));
    await waitFor(() => expect(startService).toHaveBeenCalledWith(9));
  });

  test('ouvre la remise au client et charge toutes les pages sans mélanger les archives', async () => {
    getAgentServices.mockResolvedValue({ items: [{ id: 9, title: 'Document à remettre', status: 'in_progress' }], pagination: { total: 26 } });
    render(<AgentServicesPage />);
    expect(await screen.findByRole('link', { name: 'completion.prepare' })).toHaveAttribute('href', '/services/9#completion-report');
    userEvent.click(screen.getByRole('button', { name: 'operations.next' }));
    await waitFor(() => expect(getAgentServices).toHaveBeenCalledWith({ view: 'active', offset: 25, limit: 25 }, { withPagination: true }));
    userEvent.click(screen.getByRole('button', { name: 'fieldWorkspace.showHistory' }));
    await waitFor(() => expect(getAgentServices).toHaveBeenCalledWith({ view: 'history', offset: 0, limit: 25 }, { withPagination: true }));
  });

  test('a completed intervention has one case link and keeps contact actions secondary', async () => {
    getAgentServices.mockResolvedValue({ items: [{ id: 9, title: 'Résultat remis', status: 'completed', client: { phone: '+22370000000' } }], pagination: { total: 1 } });
    render(<AgentServicesPage />);
    expect(await screen.findByRole('link', { name: 'serviceOrders.view' })).toHaveAttribute('href', '/services/9');
    expect(screen.queryByRole('link', { name: 'serviceAgent.details' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'serviceTracking.actions.call', hidden: true })).not.toBeVisible();
    expect(screen.getByRole('link', { name: 'nav.home' })).toHaveAttribute('href', '/operations');
  });
});
