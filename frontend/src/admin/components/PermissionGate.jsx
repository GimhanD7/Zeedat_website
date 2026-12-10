import { can } from '../../config/admin.js';
import { useAdminStore } from '../../store/adminStore.js';
import { EmptyState } from '../../components/ui/index.js';
import AdminPage from './AdminPage.jsx';

/**
 * Shows `children` when the session lists `permission`, otherwise a "no
 * access" page. THIS IS NOT SECURITY: anyone can change JavaScript in their
 * own browser. Private data stays private because the API refuses to send it.
 */
export default function PermissionGate({ permission, children }) {
  const session = useAdminStore(state => state.session);
  if (can(session, permission)) return children;
  return (
    <AdminPage title="No access">
      <EmptyState compact title="Your role can’t open this page">
        <p>You are viewing the admin as {session?.role?.label || 'an unknown role'}. Ask the store owner if you need access.</p>
      </EmptyState>
    </AdminPage>
  );
}
