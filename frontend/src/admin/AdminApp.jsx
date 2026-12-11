import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CircleAlert, Database, Eye, EyeOff, LogOut, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react';
import {
  Badge, Button, Cluster, Col, Container, ErrorState, Eyebrow, Grid, Heading, LoadingRegion, Skeleton, Stack, Text, TextField,
} from '../components/ui/index.js';
import { homeHref, adminHref } from '../utils/routes.js';
import {
  getAdminDashboard, getAdminSession, loginAdmin, logoutAdmin, setupFirstAdmin,
} from '../services/adminApi.js';
import './admin.css';

function formatTimestamp(value) {
  if (!value) return 'Never';
  const normalized = String(value).replace(' ', 'T');
  const parsed = new Date(normalized.endsWith('Z') ? normalized : `${normalized}Z`);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleString();
}

function PasswordInput({ id, label, value, onChange, autoComplete, hint, required = true }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="zd-admin__password-row">
      <TextField
        id={id}
        label={label}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={event => onChange(event.target.value)}
        autoComplete={autoComplete}
        hint={hint}
        required={required}
        className="zd-admin__password-input"
      />
      <button
        type="button"
        className="zd-admin__password-toggle"
        aria-label={visible ? 'Hide password' : 'Show password'}
        onClick={() => setVisible(prev => !prev)}
      >
        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  );
}

function FirstAdminSetupForm({ csrfToken, onSuccess, onRefresh }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (password.length < 10) {
      setError('Password must be at least 10 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await setupFirstAdmin({ name, email, password, setupToken }, csrfToken);
      onSuccess(result);
    } catch (err) {
      setError(err.message || 'Unable to create owner account.');
      if (err.code === 'CSRF_INVALID') onRefresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="zd-admin__auth-wrap">
      <div className="zd-admin__card">
        <div className="zd-admin__card-head zd-tone-dark">
          <Stack gap="var(--space-2)">
            <Eyebrow>First-time setup</Eyebrow>
            <Heading as="h1" id="page-title" size="h2" tabIndex={-1}>Create owner account</Heading>
            <Text variant="small">
              This one-time screen creates the first ZEEDAT administrator and permanently locks setup once saved.
            </Text>
          </Stack>
        </div>
        <div className="zd-admin__card-body zd-tone-light">
          <form onSubmit={handleSubmit}>
            <Stack gap="var(--space-4)">
              {error && (
                <div className="zd-admin__alert" role="alert">
                  <CircleAlert size={18} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
              <TextField
                id="setup-name"
                label="Full name"
                value={name}
                onChange={event => setName(event.target.value)}
                autoComplete="name"
                required
              />
              <TextField
                id="setup-email"
                label="Admin email"
                type="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
              <PasswordInput
                id="setup-password"
                label="Password"
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                hint="Minimum 10 characters."
              />
              <PasswordInput
                id="setup-confirm"
                label="Confirm password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
              />
              <PasswordInput
                id="setup-token"
                label="One-time setup token"
                value={setupToken}
                onChange={setSetupToken}
                autoComplete="off"
                hint="Matches ADMIN_SETUP_TOKEN in public_html/backend/.env."
              />
              <Button type="submit" variant="primary" size="lg" block loading={submitting}>
                Create owner account
              </Button>
            </Stack>
          </form>
        </div>
      </div>
    </div>
  );
}

function AdminLoginForm({ csrfToken, onSuccess, onRefresh }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await loginAdmin({ email, password }, csrfToken);
      onSuccess(result);
    } catch (err) {
      setError(err.message || 'Sign-in failed.');
      if (err.code === 'CSRF_INVALID') onRefresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="zd-admin__auth-wrap">
      <div className="zd-admin__card">
        <div className="zd-admin__card-head zd-tone-dark">
          <Stack gap="var(--space-2)">
            <Eyebrow>ZEEDAT Operations</Eyebrow>
            <Heading as="h1" id="page-title" size="h2" tabIndex={-1}>Admin sign in</Heading>
            <Text variant="small">
              Sign in with your administrator email and password to access the ZEEDAT dashboard.
            </Text>
          </Stack>
        </div>
        <div className="zd-admin__card-body zd-tone-light">
          <form onSubmit={handleSubmit}>
            <Stack gap="var(--space-4)">
              {error && (
                <div className="zd-admin__alert" role="alert">
                  <CircleAlert size={18} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
              <TextField
                id="admin-email"
                label="Email address"
                type="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                autoComplete="username"
                required
              />
              <PasswordInput
                id="admin-password"
                label="Password"
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
              />
              <Button type="submit" variant="primary" size="lg" block loading={submitting}>
                Sign in
              </Button>
            </Stack>
          </form>
        </div>
      </div>
    </div>
  );
}

function AdminDashboardView({ dashboard, loading, onReload }) {
  if (loading && !dashboard) {
    return (
      <LoadingRegion loading label="Loading admin dashboard">
        <Stack gap="var(--space-6)">
          <Skeleton height="2.5rem" width="18rem" />
          <Grid>
            <Col span={12} md={4}><Skeleton height="7rem" /></Col>
            <Col span={12} md={4}><Skeleton height="7rem" /></Col>
            <Col span={12} md={4}><Skeleton height="7rem" /></Col>
          </Grid>
        </Stack>
      </LoadingRegion>
    );
  }

  if (!dashboard) return null;
  const { admin, admins = [], system = {}, modules = [] } = dashboard;

  return (
    <Stack gap="var(--space-8)">
      <div className="zd-admin__header-row">
        <Stack gap="var(--space-2)">
          <Eyebrow>ZEEDAT Control Panel</Eyebrow>
          <Heading as="h1" id="page-title" size="h1" tabIndex={-1}>
            Welcome, {admin.name}
          </Heading>
          <Text variant="small">
            Signed in as {admin.email} · Role: {admin.role} · Last login: {formatTimestamp(admin.lastLoginAt)}
          </Text>
        </Stack>
        <Button variant="secondary" iconStart={<RefreshCw size={16} aria-hidden="true" />} onClick={onReload} loading={loading}>
          Refresh status
        </Button>
      </div>

      {system.setupTokenStillActive && (
        <div className="zd-admin__notice" role="status">
          <ShieldCheck size={20} aria-hidden="true" />
          <div>
            <strong>Security reminder:</strong> Your owner account is active. Remove{' '}
            <code>ADMIN_SETUP_TOKEN</code> from <code>public_html/backend/.env</code> in cPanel File Manager.
          </div>
        </div>
      )}

      <Grid>
        <Col span={12} md={6} lg={3}>
          <div className="zd-admin__panel">
            <div className="zd-admin__stat-label">API status</div>
            <div className="zd-admin__stat-value">{system.apiStatus === 'ok' ? 'Online' : 'Check'}</div>
            <Text variant="caption">Environment: {system.environment || 'production'}</Text>
          </div>
        </Col>
        <Col span={12} md={6} lg={3}>
          <div className="zd-admin__panel">
            <div className="zd-admin__stat-label">Database</div>
            <div className="zd-admin__stat-value">{system.databaseStatus === 'connected' ? 'Connected' : 'Offline'}</div>
            <Text variant="caption">{system.databaseVersion || 'MySQL / MariaDB'}</Text>
          </div>
        </Col>
        <Col span={12} md={6} lg={3}>
          <div className="zd-admin__panel">
            <div className="zd-admin__stat-label">PHP runtime</div>
            <div className="zd-admin__stat-value">{system.phpVersion || '8.x'}</div>
            <Text variant="caption">Session auth · HttpOnly cookie</Text>
          </div>
        </Col>
        <Col span={12} md={6} lg={3}>
          <div className="zd-admin__panel">
            <div className="zd-admin__stat-label">Admin accounts</div>
            <div className="zd-admin__stat-value">{admins.length}</div>
            <Text variant="caption">Stored in MySQL admin_users</Text>
          </div>
        </Col>
      </Grid>

      <Grid>
        <Col span={12} lg={7}>
          <div className="zd-admin__panel">
            <Stack gap="var(--space-4)">
              <div className="zd-admin__header-row">
                <Heading as="h2" size="h3">Administrator accounts</Heading>
                <Badge variant="neutral">{admins.length} total</Badge>
              </div>
              <div className="zd-admin__table-wrap">
                <table className="zd-admin__table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Last login</th>
                    </tr>
                  </thead>
                  <tbody>
                    {admins.map(account => (
                      <tr key={account.id}>
                        <td><strong>{account.name}</strong></td>
                        <td>{account.email}</td>
                        <td><Badge variant="outline">{account.role}</Badge></td>
                        <td>
                          <Badge variant={account.isActive ? 'accent' : 'neutral'} status>
                            {account.isActive ? 'Active' : 'Disabled'}
                          </Badge>
                        </td>
                        <td>{formatTimestamp(account.lastLoginAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Stack>
          </div>
        </Col>

        <Col span={12} lg={5}>
          <div className="zd-admin__panel">
            <Stack gap="var(--space-4)">
              <Heading as="h2" size="h3">Platform modules</Heading>
              <Text variant="small">
                Live module readiness. Catalog, repair bookings, and orders appear here once their database modules are enabled.
              </Text>
              <ul className="zd-admin__module-list">
                {modules.map(item => (
                  <li key={item.name} className="zd-admin__module-item">
                    <span>{item.name}</span>
                    <Badge variant={item.status === 'active' ? 'dark' : 'outline'} status={item.status === 'active'}>
                      {item.status === 'active' ? 'Active' : 'Planned'}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Stack>
          </div>
        </Col>
      </Grid>
    </Stack>
  );
}

export default function AdminApp() {
  const [sessionState, setSessionState] = useState({
    loading: true,
    status: 'loading',
    authenticated: false,
    admin: null,
    setupEnabled: false,
    csrfToken: '',
    error: '',
  });
  const [dashboard, setDashboard] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const data = await getAdminDashboard();
      setDashboard(data);
    } catch (err) {
      if (err.status === 401) {
        setDashboard(null);
        setSessionState(prev => ({ ...prev, authenticated: false, admin: null, status: 'unauthenticated' }));
      }
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  const loadSession = useCallback(async () => {
    setSessionState(prev => ({ ...prev, loading: true, error: '' }));
    try {
      const data = await getAdminSession();
      setSessionState({
        loading: false,
        status: data.status || (data.authenticated ? 'authenticated' : 'unauthenticated'),
        authenticated: Boolean(data.authenticated),
        admin: data.admin || null,
        setupEnabled: Boolean(data.setupEnabled),
        csrfToken: data.csrfToken || '',
        error: '',
      });
      if (data.authenticated) {
        loadDashboard();
      } else {
        setDashboard(null);
      }
    } catch (err) {
      setSessionState(prev => ({
        ...prev,
        loading: false,
        status: 'error',
        error: err.message || 'Could not reach the ZEEDAT API.',
      }));
    }
  }, [loadDashboard]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  function handleAuthSuccess(result) {
    setSessionState({
      loading: false,
      status: 'authenticated',
      authenticated: true,
      admin: result.admin,
      setupEnabled: false,
      csrfToken: result.csrfToken || '',
      error: '',
    });
    loadDashboard();
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const result = await logoutAdmin(sessionState.csrfToken);
      setDashboard(null);
      setSessionState({
        loading: false,
        status: 'unauthenticated',
        authenticated: false,
        admin: null,
        setupEnabled: false,
        csrfToken: result.csrfToken || '',
        error: '',
      });
    } catch {
      await loadSession();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="zd-admin zd-tone-light">
      <header className="zd-admin__bar zd-tone-dark">
        <Container className="zd-admin__bar-inner">
          <a href={adminHref()} className="zd-admin__brand" aria-label="ZEEDAT Admin">
            <img src="/logo/zeedat-original.png" alt="ZEEDAT" className="zd-admin__logo" />
            <span className="zd-admin__wordmark">ZEEDAT</span>
            <span className="zd-admin__tag">Admin</span>
          </a>

          <Cluster gap="var(--space-3)">
            {sessionState.authenticated && sessionState.admin && (
              <Badge variant="dark">
                <UserCheck size={14} aria-hidden="true" /> {sessionState.admin.email}
              </Badge>
            )}
            <Button href={homeHref()} variant="outline" size="sm" iconStart={<ArrowLeft size={16} aria-hidden="true" />}>
              Storefront
            </Button>
            {sessionState.authenticated && (
              <Button variant="primary" size="sm" iconStart={<LogOut size={16} aria-hidden="true" />} onClick={handleSignOut} loading={signingOut}>
                Sign out
              </Button>
            )}
          </Cluster>
        </Container>
      </header>

      <main className="zd-admin__main" id="main">
        <Container>
          {sessionState.loading ? (
            <LoadingRegion loading label="Checking administrator session">
              <div className="zd-admin__auth-wrap">
                <Stack gap="var(--space-4)">
                  <Skeleton height="3rem" />
                  <Skeleton height="16rem" />
                </Stack>
              </div>
            </LoadingRegion>
          ) : sessionState.status === 'error' ? (
            <ErrorState
              title="Cannot reach ZEEDAT API"
              actions={<Button variant="primary" onClick={loadSession}>Retry</Button>}
            >
              {sessionState.error}
            </ErrorState>
          ) : sessionState.status === 'db_not_configured' || sessionState.status === 'db_unavailable' ? (
            <div className="zd-admin__auth-wrap">
              <div className="zd-admin__panel">
                <Stack gap="var(--space-4)">
                  <Cluster gap="var(--space-2)">
                    <Database size={20} aria-hidden="true" />
                    <Heading as="h1" id="page-title" size="h3" tabIndex={-1}>Database setup required</Heading>
                  </Cluster>
                  <Text variant="small">
                    {sessionState.status === 'db_not_configured'
                      ? 'Database credentials are not configured yet in public_html/backend/.env.'
                      : 'Could not connect to MySQL with the current credentials in public_html/backend/.env.'}
                  </Text>
                  <pre className="zd-admin__code">
{`APP_ENV=production
DB_HOST=localhost
DB_PORT=3306
DB_DATABASE=your_database_name
DB_USERNAME=your_database_user
DB_PASSWORD='your_database_password'
ADMIN_SETUP_TOKEN='choose-a-one-time-setup-code'`}
                  </pre>
                  <Button variant="primary" onClick={loadSession}>Check connection again</Button>
                </Stack>
              </div>
            </div>
          ) : sessionState.status === 'needs_setup' && !sessionState.setupEnabled ? (
            <div className="zd-admin__auth-wrap">
              <div className="zd-admin__panel">
                <Stack gap="var(--space-4)">
                  <Heading as="h1" id="page-title" size="h3" tabIndex={-1}>Enable first-time admin setup</Heading>
                  <Text variant="small">
                    MySQL is connected, and no administrator exists yet. To create your first owner account securely,
                    add a one-time <code>ADMIN_SETUP_TOKEN</code> line to <code>public_html/backend/.env</code> in
                    cPanel File Manager, then click Refresh below.
                  </Text>
                  <pre className="zd-admin__code">ADMIN_SETUP_TOKEN='your-one-time-secret-code'</pre>
                  <Button variant="primary" onClick={loadSession}>Refresh</Button>
                </Stack>
              </div>
            </div>
          ) : sessionState.status === 'needs_setup' && sessionState.setupEnabled ? (
            <FirstAdminSetupForm
              csrfToken={sessionState.csrfToken}
              onSuccess={handleAuthSuccess}
              onRefresh={loadSession}
            />
          ) : sessionState.authenticated ? (
            <AdminDashboardView dashboard={dashboard} loading={dashboardLoading} onReload={loadDashboard} />
          ) : (
            <AdminLoginForm
              csrfToken={sessionState.csrfToken}
              onSuccess={handleAuthSuccess}
              onRefresh={loadSession}
            />
          )}
        </Container>
      </main>
    </div>
  );
}
