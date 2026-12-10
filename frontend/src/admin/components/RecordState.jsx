import { Button, EmptyState, ErrorState, Skeleton } from '../../components/ui/index.js';
import AdminPage from './AdminPage.jsx';

/** Loading, not-found and error states of a detail page. Render it while there is no record. */
export default function RecordState({ error, reload, back, noun }) {
  if (!error) return <div className="ad-page" aria-busy="true"><p className="zd-visually-hidden" role="status">Loading the {noun}…</p><Skeleton height="2.5rem" width="18rem" /><Skeleton height="24rem" /></div>;
  const missing = error.status === 404;
  return (
    <AdminPage title={missing ? `No such ${noun}` : 'Could not load'} back={back}>
      {missing ? <EmptyState compact title={`There is no ${noun} at this address`}><p>Check the link, or search the list.</p></EmptyState>
        : <ErrorState compact title={`The ${noun} could not load`} actions={<Button size="sm" onClick={reload}>Try again</Button>}><p>{error.message}</p></ErrorState>}
    </AdminPage>
  );
}
