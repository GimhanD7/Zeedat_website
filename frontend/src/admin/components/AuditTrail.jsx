import { can } from '../../config/admin.js';
import { listAudit } from '../../services/adminService.js';
import { useAdminStore } from '../../store/adminStore.js';
import { formatShortDateTime } from '../../utils/dates.js';
import useAdminData from '../hooks/useAdminData.js';
import Panel from './Panel.jsx';

/** Staff actions on one record. `version` reloads it after a change. The server writes the log; this only reads it. */
export default function AuditTrail({ type, id, version }) {
  const session = useAdminStore(state => state.session);
  return can(session, 'audit.view') ? <Entries type={type} id={id} version={version} /> : null;
}

function Entries({ type, id, version }) {
  const { data, error } = useAdminData(signal => listAudit({ type, id }, signal), [type, id, version]);
  return (
    <Panel title="Audit log" description="Who changed this record, and why">
      {error ? <p className="ad-empty">The audit log could not load.</p> : !data?.length ? <p className="ad-empty">No changes by staff yet.</p> : (
        <ol className="ad-log">
          {data.map(entry => (
            <li key={entry.id}>
              <p><strong>{entry.summary}</strong></p>
              {entry.reason && <p>Reason: {entry.reason}</p>}
              <p className="ad-muted">{entry.actor}, {entry.role} · <time dateTime={entry.at}>{formatShortDateTime(entry.at)}</time></p>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
