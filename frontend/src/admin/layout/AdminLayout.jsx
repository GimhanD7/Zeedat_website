import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import { Button, ErrorState, Skeleton, Toaster } from '../../components/ui/index.js';
import { isMockAdminBackend } from '../../services/adminService.js';
import { useAdminStore } from '../../store/adminStore.js';
import { homeHref } from '../../utils/routes.js';
import RecordDrawer from '../components/RecordDrawer.jsx';
import AdminHeader from './AdminHeader.jsx';
import { AdminMenuDrawer, AdminSidebar } from './AdminSidebar.jsx';
import StaffSignIn, { SessionEndedDialog } from './StaffSignIn.jsx';

/**
 * Admin shell, separate from the storefront's MainLayout: skip link, dark
 * collapsible sidebar (a drawer below 1024px), header, sample-data notice and
 * the routed page. It waits for the session so pages know what to show, and
 * asks staff to sign in when there is none.
 */
export default function AdminLayout() {
  const status = useAdminStore(state => state.status);
  const session = useAdminStore(state => state.session);
  const collapsed = useAdminStore(state => state.collapsed);
  const init = useAdminStore(state => state.init);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { init(); }, [init]);
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  function skipToContent(event) {
    event.preventDefault();
    document.getElementById('admin-main')?.focus();
  }

  if (status === 'signed-out' && !isMockAdminBackend) return <StaffSignIn />;
  if (status !== 'ready') return <AdminGateway status={status} onRetry={init} />;
  return (
    <div key={session.user.id} className="ad-app" data-collapsed={collapsed || undefined}>
      <a className="skip-link" href="#admin-main" onClick={skipToContent}>Skip to content</a>
      <AdminSidebar />
      <AdminMenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="ad-app__column">
        <AdminHeader menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} />
        {isMockAdminBackend
          ? <p className="ad-notice"><strong>Sample data.</strong> Nothing here is real. Changes last until you reload the page and never reach the store.</p>
          : session.isSample && <p className="ad-notice"><strong>Sample records.</strong> Products, prices and orders are samples until the store owner marks them as real in Settings. Your changes are saved.</p>}
        <main id="admin-main" className="ad-main" tabIndex={-1}><AppErrorBoundary resetKey={pathname}><Suspense fallback={<PageLoading />}><Outlet /></Suspense></AppErrorBoundary></main>
      </div>
      <RecordDrawer />
      <SessionEndedDialog />
      <Toaster />
    </div>
  );
}

const PageLoading = () => <div className="ad-page" aria-busy="true"><p className="zd-visually-hidden" role="status">Loading the page…</p><Skeleton height="2.5rem" width="14rem" /><Skeleton height="18rem" /></div>;

/** Shown while the session loads and when it could not be checked. */
function AdminGateway({ status, onRetry }) {
  useEffect(() => { document.title = 'ZEEDAT Admin'; }, []);
  if (status === 'loading') {
    return <div className="ad-gateway" aria-busy="true"><p className="zd-visually-hidden" role="status">Opening the admin…</p><Skeleton height="2.5rem" width="14rem" /><Skeleton height="12rem" /></div>;
  }
  return (
    <main className="ad-gateway">
      <ErrorState headingLevel={1} title="The admin could not load"
        actions={<><Button onClick={onRetry}>Try again</Button><Button variant="outline" href={homeHref()}>Go to the store</Button></>}>
        <p>Check your connection and try again.</p>
      </ErrorState>
    </main>
  );
}
