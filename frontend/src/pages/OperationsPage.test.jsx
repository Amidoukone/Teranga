import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OperationsPage from './OperationsPage';
import { assignClassicAgent, getAssignableAgents, getFieldReadiness, getOperatingCatalog, getOperations, updateCoordination, updateOperatingOffer } from '../services/operations';
let mockScope = { countryId: 1, regionId: null };
const mockTranslate = (key) => key;
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: mockTranslate, i18n: { language: 'fr' } }) }));
vi.mock('react-router-dom', () => ({ Link: ({ children, to, ...props }) => <a href={to} {...props}>{children}</a> }), { virtual: true });
vi.mock('../contexts/GeoContext', () => ({ useGeo: () => mockScope }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({}) }));
vi.mock('../services/auth', () => { const __m = (() => ({ getLocalUser: () => ({ id: 10, role: 'admin' }) }))(); return { ...__m, default: __m }; });
vi.mock('../services/operations', () => ({ assignClassicAgent: vi.fn(), getAssignableAgents: vi.fn(), getFieldReadiness: vi.fn(), getOperatingCatalog: vi.fn(), getOperations: vi.fn(), updateCoordination: vi.fn(), updateOperatingOffer: vi.fn() }));
const view = () => <OperationsPage initialEntityType="service" />;
beforeEach(() => {
  vi.resetAllMocks(); mockScope = { countryId: 1, regionId: null };
  getOperations.mockResolvedValue({ items: [], pagination: { total: 0 } });
  getOperatingCatalog.mockResolvedValue([]);
  getAssignableAgents.mockResolvedValue([]);
  getFieldReadiness.mockResolvedValue({ ready: false, issues: [{ code: 'ASSISTANCE_MISSING', message: 'Assistance à renseigner' }] });
  updateCoordination.mockResolvedValue({}); updateOperatingOffer.mockResolvedValue({});
  assignClassicAgent.mockResolvedValue({});
});

test('switching to orders uses the typed coordination API even when identifiers overlap', async () => {
  getOperations.mockImplementation(({ entityType }) => Promise.resolve({ items: [{ id: 3, title: entityType === 'order' ? 'Commande locale' : 'Service local', status: 'created' }], pagination: { total: 1 } }));
  render(view());
  await screen.findByText(/Service local/);
  fireEvent.change(screen.getByLabelText('operations.entityType'), { target: { value: 'order' } });
  await screen.findByText(/Commande locale/);
  userEvent.click(screen.getByRole('button', { name: 'operations.takeOwnership' }));
  await waitFor(() => expect(updateCoordination).toHaveBeenCalledWith(3, { ownerUserId: 10 }, 'order'));
});

test('changing only a deadline preserves an active automatic search', async () => {
  getOperations.mockResolvedValue({ items: [{ id: 8, title: 'Commande en recherche', status: 'created', coordination: { mode: 'automatic', state: 'waiting', executorUserId: null, policy: { stageMinutes: 60 } } }], pagination: { total: 1 } });
  render(view());
  fireEvent.change(await screen.findByLabelText('operations.entityType'), { target: { value: 'order' } });
  fireEvent.click(await screen.findByText('coordinationWorkspace.assignmentOptions'));
  fireEvent.click(screen.getByRole('button', { name: 'operationsCenter.adjustAssignment' }));
  fireEvent.change(await screen.findByLabelText('operations.sla'), { target: { value: '120' } });
  userEvent.click(screen.getByRole('button', { name: 'operations.save' }));
  await waitFor(() => expect(updateCoordination).toHaveBeenCalledWith(8, { policy: { stageMinutes: 120 } }, 'order'));
});
test('the queue displays preparation blockers and lets the operator take responsibility', async () => {
  getOperations.mockResolvedValue({ items: [{ id: 3, title: 'Vérifier une livraison', executionType: 'provider', missionStatus: 'CREATED' }], pagination: { total: 1 } });
  render(view());
  expect(await screen.findByText('Assistance à renseigner')).toBeInTheDocument();
  userEvent.click(await screen.findByRole('button', { name: 'operations.takeOwnership' }));
  await waitFor(() => expect(updateCoordination).toHaveBeenCalledWith(3, { ownerUserId: 10 }));
});

test('readiness distinguishes technical configuration from automatic offering coverage', async () => {
  getFieldReadiness.mockResolvedValue({ ready: true, activeOffers: 7, automation: { enabledOffers: 2, manualOffers: 5, availableAgents: 1 }, issues: [] });
  render(view());
  expect(await screen.findByText('operations.configurationReady')).toBeInTheDocument();
  expect(screen.getByText('operations.automationCoverage')).toBeInTheDocument();
});
test('a late response from the old territory cannot replace the new queue', async () => {
  let resolveOld;
  getOperations.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }));
  const { rerender } = render(view());
  await waitFor(() => expect(getOperations).toHaveBeenCalledTimes(1));
  mockScope = { countryId: 2, regionId: null };
  getOperations.mockResolvedValue({ items: [{ id: 2, title: 'Demande du second pays' }], pagination: { total: 1 } });
  rerender(view());
  expect(await screen.findByText(/Demande du second pays/)).toBeInTheDocument();
  await act(async () => resolveOld({ items: [{ id: 1, title: 'Ancienne demande' }], pagination: { total: 1 } }));
  expect(screen.queryByText(/Ancienne demande/)).not.toBeInTheDocument();
});
test('an operator can configure the local outcome, deadline, evidence and automatic search', async () => {
  getOperatingCatalog.mockResolvedValue([{ id: 7, definition: { name: 'Vérification', legacyTradeCategoryId: 3 }, territory: { name: 'Zone pilote' }, offering: { slaMinutes: 60, providerRules: { serviceOutcome: 'Compte rendu détaillé pour le client', coordination: { enabled: false } } } }]);
  render(view());
  userEvent.click(screen.getByText('operations.catalog'));
  const enabled = await screen.findByRole('checkbox', { name: 'operations.enableAutomatic' });
  userEvent.click(enabled);
  fireEvent.change(screen.getByLabelText('operations.sla'), { target: { value: '90' } });
  userEvent.click(screen.getByRole('checkbox', { name: 'operations.evidence.document' }));
  userEvent.click(screen.getByRole('button', { name: 'operations.save' }));
  await waitFor(() => expect(updateOperatingOffer).toHaveBeenCalledWith(7, expect.objectContaining({ slaMinutes: 90, providerRules: expect.objectContaining({ requiredEvidenceTypes: ['document'], coordination: expect.objectContaining({ enabled: true }) }) })));
});

test('an incomplete offering can be suspended without submitting blank required settings', async () => {
  getOperatingCatalog.mockResolvedValue([{ id: 1, definition: { name: 'Electricity', legacyTradeCategoryId: 3 }, territory: { name: 'Mali' }, offering: { isActive: true, slaMinutes: null, providerRules: null } }]);
  render(view());
  userEvent.click(screen.getByText('operations.catalog'));
  userEvent.click(await screen.findByRole('button', { name: 'operations.suspendOffer' }));
  await waitFor(() => expect(updateOperatingOffer).toHaveBeenCalledWith(1, { isActive: false }));
  expect(await screen.findByText('operations.offerSuspended')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'operations.reopenOffer' })).toBeInTheDocument();
  expect(screen.getByLabelText('operations.outcome')).toHaveValue('');
});

test('reopening a suspended offering preserves its execution settings', async () => {
  getOperatingCatalog.mockResolvedValue([{ id: 1, definition: { name: 'Electricity', legacyTradeCategoryId: 3 }, territory: { name: 'Mali' }, offering: { isActive: false, slaMinutes: 120, providerRules: { serviceOutcome: 'Intervention and report agreed with the client' } } }]);
  render(view());
  userEvent.click(screen.getByText('operations.catalog'));
  userEvent.click(await screen.findByRole('button', { name: 'operations.reopenOffer' }));
  await waitFor(() => expect(updateOperatingOffer).toHaveBeenCalledWith(1, { isActive: true }));
  expect(await screen.findByText('operations.offerReopened')).toBeInTheDocument();
  expect(screen.getByLabelText('operations.sla')).toHaveValue(120);
});

test('a failed suspension preserves the current availability and displays the error', async () => {
  getOperatingCatalog.mockResolvedValue([{ id: 1, definition: { name: 'Electricity' }, territory: { name: 'Mali' }, offering: { isActive: true } }]);
  updateOperatingOffer.mockRejectedValue({ response: { data: { error: 'Offer outside your territory' } } });
  render(view());
  userEvent.click(screen.getByText('operations.catalog'));
  userEvent.click(await screen.findByRole('button', { name: 'operations.suspendOffer' }));
  expect(await screen.findByText('Offer outside your territory')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'operations.suspendOffer' })).toBeEnabled();
});

test('the shared queue preserves entity types when all three requests have the same identifier', async () => {
  getOperations.mockImplementation(async ({ entityType }) => ({ items: [{ id: 3, title: `Dossier ${entityType}`, status: 'created', coordination: { state: entityType === 'project' ? 'escalated' : 'waiting' } }], pagination: { total: 1 } }));
  render(<OperationsPage />);
  const project = await screen.findByRole('article', { name: /Dossier project/ });
  expect(screen.getByRole('link', { name: /Dossier service/ })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Dossier order/ })).toBeInTheDocument();
  userEvent.click(within(project).getByRole('button', { name: 'operations.takeOwnership' }));
  await waitFor(() => expect(updateCoordination).toHaveBeenCalledWith(3, { ownerUserId: 10 }, 'project'));
});

test('a failed request family does not hide other families from the shared queue', async () => {
  getOperations.mockImplementation(({ entityType }) => entityType === 'order' ? Promise.reject(new Error('Network failure')) : Promise.resolve({ items: [{ id: 1, title: `Dossier ${entityType}` }], pagination: { total: 1 } }));
  render(<OperationsPage />);
  expect(await screen.findByText('operationsOverview.partial')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Dossier service/ })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Dossier project/ })).toBeInTheDocument();
});

test('taking responsibility does not disable an automatic search', async () => {
  getOperations.mockResolvedValue({ items: [{ id: 9, title: 'Recherche en cours', status: 'created', coordination: { mode: 'automatic', state: 'waiting' } }], pagination: { total: 1 } });
  render(view());
  userEvent.click(await screen.findByRole('button', { name: 'operations.takeOwnership' }));
  await waitFor(() => expect(updateCoordination).toHaveBeenCalledWith(9, { ownerUserId: 10 }));
});

test('a classic service can be assigned directly without loading setup panels', async () => {
  getOperations.mockResolvedValue({ items: [{ id: 7, title: 'Document à retirer', status: 'created', executionType: 'agent', countryId: 1, coordination: { mode: 'automatic' } }], pagination: { total: 1 } });
  getAssignableAgents.mockResolvedValue([{ id: 42, firstName: 'Awa', countryId: 1 }, { id: 43, firstName: 'Autre pays', countryId: 2 }]);
  render(<OperationsPage embedded initialEntityType="service" />);
  await screen.findByText('Document à retirer');
  expect(getOperatingCatalog).not.toHaveBeenCalled(); expect(getFieldReadiness).not.toHaveBeenCalled(); expect(getAssignableAgents).not.toHaveBeenCalled();
  userEvent.click(screen.getByText('coordinationWorkspace.assignmentOptions'));
  userEvent.click(screen.getByRole('button', { name: 'operations.assignManually' }));
  const agents = await screen.findByRole('combobox', { name: 'operations.executor' });
  await waitFor(() => expect(agents).toBeEnabled());
  expect(within(agents).queryByRole('option', { name: 'Autre pays' })).not.toBeInTheDocument();
  fireEvent.change(agents, { target: { value: '42' } });
  userEvent.click(screen.getByRole('button', { name: 'operations.save' }));
  await waitFor(() => expect(assignClassicAgent).toHaveBeenCalledWith(7, 42));
});

test('the current agent remains selected when absent from the list and an edited deadline survives refresh', async () => {
  getOperations.mockResolvedValue({ items: [{ id: 7, title: 'Commande affectée', status: 'created', countryId: 1, coordination: { executorUserId: 999, policy: { stageMinutes: 60 } } }], pagination: { total: 1 } });
  render(<OperationsPage initialEntityType="order" />);
  userEvent.click(await screen.findByText('coordinationWorkspace.assignmentOptions'));
  userEvent.click(screen.getByRole('button', { name: 'operationsCenter.adjustAssignment' }));
  const agents = await screen.findByRole('combobox', { name: 'operations.executor' });
  expect(agents).toHaveValue('999');
  fireEvent.change(screen.getByLabelText('operations.sla'), { target: { value: '240' } });
  await act(async () => window.dispatchEvent(new Event('online')));
  expect(screen.getByLabelText('operations.sla')).toHaveValue(240);
  getOperations.mockResolvedValue({ items: [{ id: 7, title: 'Commande affectée', status: 'created', countryId: 1, coordination: { executorUserId: 888, policy: { stageMinutes: 60 } } }], pagination: { total: 1 } });
  await act(async () => window.dispatchEvent(new Event('online')));
  expect(await screen.findByRole('alert')).toHaveTextContent('coordinationWorkspace.assignmentChanged');
  expect(screen.getByRole('button', { name: 'operations.save' })).toBeDisabled();
  userEvent.click(screen.getByRole('button', { name: 'coordinationWorkspace.reviewAssignment' }));
  expect(screen.getByLabelText('operations.sla')).toHaveValue(240);
  expect(agents).toHaveValue('888');
});

test('mine and search filters are sent to all request families', async () => {
  render(<OperationsPage />);
  await screen.findByText('operationsOverview.limit');
  userEvent.click(screen.getByRole('button', { name: 'coordinationWorkspace.viewsLabel.mine' }));
  fireEvent.change(screen.getByLabelText('coordinationWorkspace.search'), { target: { value: '#18' } });
  userEvent.click(screen.getByRole('button', { name: 'requestWorkspace.find' }));
  await waitFor(() => expect(getOperations).toHaveBeenCalledWith(expect.objectContaining({ entityType: 'order', owner: 'me', q: '#18' })));
});

test('offline refresh retains the queue while forbidden access clears it', async () => {
  getOperations.mockResolvedValue({ items: [{ id: 7, title: 'Demande conservée', status: 'created' }], pagination: { total: 1 } });
  render(view()); await screen.findByText('Demande conservée');
  getOperations.mockRejectedValueOnce(new Error('Offline'));
  userEvent.click(screen.getByRole('button', { name: 'operations.refresh' }));
  await screen.findByRole('alert'); expect(screen.getByText('Demande conservée')).toBeInTheDocument();
  getOperations.mockRejectedValueOnce({ response: { status: 403 } });
  userEvent.click(screen.getByRole('button', { name: 'operations.refresh' }));
  await waitFor(() => expect(screen.queryByText('Demande conservée')).not.toBeInTheDocument());
});
