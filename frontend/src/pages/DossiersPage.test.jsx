import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import DossiersPage from './DossiersPage';
import { getProjects } from '../services/projects';
import { getProperties } from '../services/properties';

vi.mock('react-router-dom', () => ({
  Link: ({ children, to, ...props }) => <a href={to} {...props}>{children}</a>,
}), { virtual: true });

vi.mock('react-i18next', () => {
  const t = (key) => key;
  return { useTranslation: () => ({ t }) };
});

vi.mock('../services/projects', () => { const __m = (() => ({ getProjects: vi.fn() }))(); return { ...__m, default: __m }; });
vi.mock('../services/properties', () => ({ getProperties: vi.fn() }));

const mockGeo = { user: { id: 7 }, countryId: null, regionId: null };
vi.mock('../contexts/GeoContext', () => ({ useGeo: () => mockGeo }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => mockGeo }));

describe('DossiersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProjects.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    getProperties.mockResolvedValue([{ id: 10 }]);
  });

  test('groups property and project families without removing their routes', async () => {
    render(<DossiersPage />);

    expect(await screen.findByRole('link', { name: 'dossierHub.properties.action' })).toHaveAttribute(
      'href',
      '/properties'
    );
    expect(screen.getByRole('link', { name: 'dossierHub.projects.action' })).toHaveAttribute(
      'href',
      '/projects'
    );
    expect(screen.getByLabelText('dossierHub.properties.title: 1')).toBeInTheDocument();
    expect(screen.getByLabelText('dossierHub.projects.title: 2')).toBeInTheDocument();
    expect(getProjects).toHaveBeenCalledWith({});
    expect(getProperties).toHaveBeenCalledTimes(1);
  });

  test('offers a retry when the summary cannot be loaded', async () => {
    getProjects.mockRejectedValueOnce(new Error('offline'));
    render(<DossiersPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('dossierHub.loadError');
    fireEvent.click(screen.getByRole('button', { name: 'serviceOrders.retry' }));

    await waitFor(() => expect(getProjects).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('link', { name: 'dossierHub.projects.action' })).toBeInTheDocument();
  });

  test('reloads the counters when the selected territory changes', async () => {
    const { rerender } = render(<DossiersPage />);
    await screen.findByRole('link', { name: 'dossierHub.properties.action' });
    expect(getProjects).toHaveBeenCalledTimes(1);

    getProjects.mockResolvedValue([{ id: 1 }]);
    mockGeo.countryId = 2;
    rerender(<DossiersPage />);

    await waitFor(() => expect(getProjects).toHaveBeenCalledTimes(2));
    expect(await screen.findByLabelText('dossierHub.projects.title: 1')).toBeInTheDocument();
  });
});
