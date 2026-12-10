import { useEffect } from 'react';
import { Navigate, NavLink, useLocation, useNavigate } from 'react-router';
import { Heart, LayoutDashboard, LogOut, MapPin, Package, ShieldCheck, UserRound, Wrench } from 'lucide-react';
import { Button, Container, ErrorState, Eyebrow, Skeleton } from '../ui/index.js';
import { ACCOUNT_SECTIONS } from '../../config/account.js';
import { displayName, useAuthStore } from '../../store/authStore.js';
import { toast } from '../../store/toastStore.js';
import useSeo from '../../hooks/useSeo.js';
import { homeHref } from '../../utils/routes.js';

const ICONS = { layout: LayoutDashboard, package: Package, wrench: Wrench, heart: Heart, 'map-pin': MapPin, user: UserRound, shield: ShieldCheck };

/** Sets the document title and focuses the page heading (#page-title) on arrival. `seoPage`: the page's key in the CMS search settings, if any. */
export function usePageTitle(title, seoPage = null) {
  useSeo(seoPage, title);
  useEffect(() => { document.getElementById('page-title')?.focus({ preventScroll: true }); }, [title]);
}

/**
 * Route guard: waits for the session check, then renders the page or sends
 * the visitor to sign in with ?next= so they come back here afterwards.
 */
export function RequireAuth({ children }) {
  const status = useAuthStore(state => state.status);
  const init = useAuthStore(state => state.init);
  const location = useLocation();
  useEffect(() => { init(); }, [init]);
  if (status === 'unknown' || status === 'loading') {
    return (
      <Container className="ac-loading" aria-busy="true">
        <p className="zd-visually-hidden" role="status">Checking your sign-in…</p>
        <Skeleton height="2.5rem" width="16rem" /><Skeleton height="12rem" />
      </Container>
    );
  }
  if (status === 'unavailable') {
    return (
      <Container className="ac-loading">
        <h1 className="zd-visually-hidden" id="page-title" tabIndex={-1}>Your account</h1>
        <ErrorState title="We couldn’t open your account" headingLevel={2} actions={<Button onClick={init}>Try again</Button>}>Check your connection and try again.</ErrorState>
      </Container>
    );
  }
  if (status !== 'signed-in') {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/account/sign-in?next=${encodeURIComponent(next)}`} replace />;
  }
  return children;
}

/** Sends signed-in visitors away from sign-in/register pages. */
export function RedirectIfSignedIn({ to = '/account', children }) {
  const status = useAuthStore(state => state.status);
  const init = useAuthStore(state => state.init);
  useEffect(() => { init(); }, [init]);
  if (status === 'signed-in') return <Navigate to={to} replace />;
  return children;
}

function AccountNav({ onSignOut, compact = false }) {
  return (
    <nav className={compact ? 'ac-nav ac-nav--compact' : 'ac-nav'} aria-label="Account">
      <ul>
        {ACCOUNT_SECTIONS.map(section => {
          const Icon = ICONS[section.icon];
          return (
            <li key={section.id}>
              <NavLink to={`/account${section.path ? `/${section.path}` : ''}`} end={section.id === 'overview'}
                className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
                <Icon size={18} aria-hidden="true" /><span>{section.label}</span>
              </NavLink>
            </li>
          );
        })}
        {!compact && (
          <li className="ac-nav__signout">
            <button type="button" onClick={onSignOut}><LogOut size={18} aria-hidden="true" /><span>Sign out</span></button>
          </li>
        )}
      </ul>
    </nav>
  );
}

/**
 * Dashboard frame: sidebar navigation from 1024px, a compact scrollable
 * section bar on smaller screens, and the page content.
 */
export function AccountLayout({ title, eyebrow, description, actions, children }) {
  const user = useAuthStore(state => state.user);
  const navigate = useNavigate();
  usePageTitle(title);

  async function signOut() {
    try {
      await useAuthStore.getState().signOut();
      toast.info('Signed out', { message: 'See you next time.' });
      navigate('/');
    } catch {
      toast.error('You’re still signed in', { message: 'We couldn’t reach ZEEDAT to sign you out. Try again.' });
    }
  }

  return (
    <div className="ac-page">
      <Container>
        <div className="ac-dashboard">
          <aside className="ac-sidebar">
            <div className="ac-sidebar__user">
              <span className="ac-avatar" aria-hidden="true">{(user?.firstName || '?').slice(0, 1)}{(user?.lastName || '').slice(0, 1)}</span>
              <div>
                <p className="ac-sidebar__name">{displayName(user)}</p>
                <p className="ac-sidebar__email">{user?.email}</p>
              </div>
            </div>
            <AccountNav onSignOut={signOut} />
          </aside>

          <div className="ac-content">
            <AccountNav compact onSignOut={signOut} />
            <header className="ac-head">
              <div>
                {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
                <h1 className="ac-head__title" id="page-title" tabIndex={-1}>{title}</h1>
                {description && <p className="ac-head__lede">{description}</p>}
              </div>
              {actions && <div className="ac-head__actions">{actions}</div>}
            </header>
            {children}
            <button type="button" className="ac-signout-mobile" onClick={signOut}><LogOut size={18} aria-hidden="true" />Sign out</button>
          </div>
        </div>
      </Container>
    </div>
  );
}

/** Centred card for sign-in, registration and password pages. */
export function AuthCard({ title, description, children, footer }) {
  usePageTitle(title);
  return (
    <div className="ac-auth">
      <Container>
        <div className="ac-auth__card">
          <a className="ac-auth__home" href={homeHref()}>ZEEDAT</a>
          <h1 className="ac-auth__title" id="page-title" tabIndex={-1}>{title}</h1>
          {description && <p className="ac-auth__lede">{description}</p>}
          {children}
          {footer && <div className="ac-auth__footer">{footer}</div>}
        </div>
      </Container>
    </div>
  );
}
