import { render, screen, waitFor } from '@testing-library/react';
import { getSession, RequireAuth, RequireRole, PublicOnly } from './routeGuards';
import { getToken, getLocalUser, hasSessionHint, me } from './services/auth';
import { isCookieAuthMode } from './config/authStorage';

let mockLocationValue = { pathname: '/protected', state: undefined };

vi.mock('react-router-dom', () => ({
  useLocation: () => mockLocationValue,
  Navigate: ({ to, replace }) => (
    <div
      data-testid="navigate"
      data-to={typeof to === 'string' ? to : JSON.stringify(to)}
      data-replace={String(Boolean(replace))}
    />
  ),
}), { virtual: true });

vi.mock('./services/auth', () => { const __m = (() => ({
  getToken: vi.fn(),
  getLocalUser: vi.fn(),
  hasSessionHint: vi.fn(),
  me: vi.fn(),
}))(); return { ...__m, default: __m }; });
vi.mock('./config/authStorage', () => ({ isCookieAuthMode: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  mockLocationValue = { pathname: '/protected', state: undefined };
});

describe('getSession', () => {
  test('no token/no user: no session, role defaults to client', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue(null);
    getLocalUser.mockReturnValue(null);

    const session = getSession();

    expect(session.hasSession).toBe(false);
    expect(session.role).toBe('client');
    expect(session.isMaster).toBe(false);
  });

  test('bearer mode: a token means a session even without a cached user', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue(null);

    expect(getSession().hasSession).toBe(true);
  });

  test('cookie mode: a cached user counts as a session even without a token', () => {
    isCookieAuthMode.mockReturnValue(true);
    getToken.mockReturnValue(null);
    getLocalUser.mockReturnValue({ role: 'admin' });
    hasSessionHint.mockReturnValue(false);

    expect(getSession().hasSession).toBe(true);
  });

  test('cookie mode: no cached user falls back to hasSessionHint', () => {
    isCookieAuthMode.mockReturnValue(true);
    getToken.mockReturnValue(null);
    getLocalUser.mockReturnValue(null);
    hasSessionHint.mockReturnValue(true);

    expect(getSession().hasSession).toBe(true);
  });

  test('an admin scoped to a country is a MASTER', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue({ role: 'admin', countryId: 3 });

    const session = getSession();
    expect(session.isAdmin).toBe(true);
    expect(session.isMaster).toBe(true);
  });

  test('a global admin (no countryId/regionId) is not a MASTER', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue({ role: 'admin' });

    expect(getSession().isMaster).toBe(false);
  });
});

describe('RequireAuth', () => {
  test('redirects to /login without a session', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue(null);
    getLocalUser.mockReturnValue(null);

    render(<RequireAuth><div>SECRET</div></RequireAuth>);

    expect(screen.getByTestId('navigate')).toHaveAttribute('data-to', '/login');
    expect(screen.queryByText('SECRET')).not.toBeInTheDocument();
  });

  test('renders children with an active session', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue({ role: 'client' });

    render(<RequireAuth><div>SECRET</div></RequireAuth>);

    expect(screen.getByText('SECRET')).toBeInTheDocument();
    expect(screen.queryByTestId('navigate')).not.toBeInTheDocument();
  });
});

describe('RequireRole', () => {
  test('redirects to /login without a session, regardless of allow', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue(null);
    getLocalUser.mockReturnValue(null);

    render(<RequireRole allow={['admin']}><div>SECRET</div></RequireRole>);

    expect(screen.getByTestId('navigate')).toHaveAttribute('data-to', '/login');
  });

  test('redirects to /operations when the role is not in allow', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue({ role: 'client' });

    render(<RequireRole allow={['admin']}><div>SECRET</div></RequireRole>);

    expect(screen.getByTestId('navigate')).toHaveAttribute('data-to', '/operations');
  });

  test('renders children when the role is in allow', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue({ role: 'admin' });

    render(<RequireRole allow={['admin']}><div>SECRET</div></RequireRole>);

    expect(screen.getByText('SECRET')).toBeInTheDocument();
  });

  test('an empty allow list lets any authenticated role through', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue({ role: 'client' });

    render(<RequireRole allow={[]}><div>SECRET</div></RequireRole>);

    expect(screen.getByText('SECRET')).toBeInTheDocument();
  });

  test('a MASTER (admin scoped to a country) still passes allow=["admin"]', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue({ role: 'admin', countryId: 3 });

    render(<RequireRole allow={['admin']}><div>SECRET</div></RequireRole>);

    expect(screen.getByText('SECRET')).toBeInTheDocument();
  });
});

describe('PublicOnly', () => {
  test('without any session hint, renders children immediately without calling /auth/me', () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue(null);
    getLocalUser.mockReturnValue(null);

    render(<PublicOnly><div>LOGIN FORM</div></PublicOnly>);

    expect(screen.getByText('LOGIN FORM')).toBeInTheDocument();
    expect(me).not.toHaveBeenCalled();
  });

  test('a confirmed authenticated session redirects away from the public page', async () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue({ role: 'client' });
    me.mockResolvedValue({ user: { id: 1 } });

    render(<PublicOnly><div>LOGIN FORM</div></PublicOnly>);

    await waitFor(() => expect(screen.getByTestId('navigate')).toHaveAttribute('data-to', '/operations'));
  });

  test('an offline /auth/me response does not count as a confirmed session', async () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue({ role: 'client' });
    me.mockResolvedValue({ user: { id: 1 }, offline: true });

    render(<PublicOnly><div>LOGIN FORM</div></PublicOnly>);

    expect(await screen.findByText('LOGIN FORM')).toBeInTheDocument();
  });

  test('a /auth/me failure falls back to allowing the public page', async () => {
    isCookieAuthMode.mockReturnValue(false);
    getToken.mockReturnValue('abc');
    getLocalUser.mockReturnValue({ role: 'client' });
    me.mockRejectedValue(new Error('network'));

    render(<PublicOnly><div>LOGIN FORM</div></PublicOnly>);

    expect(await screen.findByText('LOGIN FORM')).toBeInTheDocument();
  });
});
