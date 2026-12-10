import { Button, EmptyState } from '../../components/ui/index.js';
import { adminHref } from '../../utils/routes.js';
import AdminPage from '../components/AdminPage.jsx';

export default function AdminNotFoundPage() {
  return (
    <AdminPage title="Page not found">
      <EmptyState compact title="There is no admin page at this address" actions={<Button variant="outline" size="sm" href={adminHref()}>Back to the dashboard</Button>} />
    </AdminPage>
  );
}
