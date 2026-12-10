import { useState } from 'react';
import { useParams } from 'react-router';
import { Button, ChoiceGroup, Select, TextArea } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { APPROVAL_LABELS, canCancelRepair, canQuote, needsWorkSummary, nextRepairStep } from '../../../config/adminOperations.js';
import { isRepairOpen, repairStageLabel, TIME_PREFERENCES } from '../../../config/care.js';
import { getRepair, repairAction, repairPhotoUrl } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { formatCalendarDate, formatShortDateTime } from '../../../utils/dates.js';
import { adminHref } from '../../../utils/routes.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import AuditTrail from '../../components/AuditTrail.jsx';
import { Facts, repairTone, Status } from '../../components/Bits.jsx';
import Panel from '../../components/Panel.jsx';
import RecordState from '../../components/RecordState.jsx';
import Timeline from '../../components/Timeline.jsx';
import useRecord from '../../hooks/useRecord.js';
import QuotationPanel from './QuotationPanel.jsx';

const BACK = { href: adminHref('repairs'), label: 'Repairs' };
const timeLabel = value => TIME_PREFERENCES.find(item => item.value === value)?.label;
const CHANNELS = ['Phone', 'Email', 'WhatsApp', 'In person'];

/** Holds the fields of one action. Mounted fresh each time the dialog opens. */
function RepairDialog({ repair, action, next: upcoming, onClose, run }) {
  const [next] = useState(upcoming); // the record moves on before the dialog has closed
  const [form, setForm] = useState({ technicianId: repair.technicianId || '', text: '', summary: '', note: '', reason: '', approved: '', channel: '' });
  const set = changes => setForm(current => ({ ...current, ...changes }));
  const field = name => ({ id: `repair-${name}`, value: form[name], onChange: event => set({ [name]: event.target.value }) });
  const common = { open: true, onClose };
  switch (action) {
    case 'assign': return (
      <ActionDialog {...common} title="Assign a technician" confirmLabel="Assign technician" cancelLabel="Cancel" onConfirm={() => run('assign', { technicianId: form.technicianId }, 'Technician assigned')}>
        {({ errors }) => <Select label="Technician" error={errors.technicianId} {...field('technicianId')} options={[{ value: '', label: 'Choose a technician' }, ...repair.technicians.map(item => ({ value: item.id, label: item.name }))]} />}
      </ActionDialog>
    );
    case 'note': return (
      <ActionDialog {...common} size="md" title="Add an inspection note" confirmLabel="Add note" cancelLabel="Cancel" onConfirm={() => run('note', { text: form.text }, 'Note added')}>
        {({ errors }) => <TextArea label="What did you find?" rows={5} maxLength={1000} error={errors.note} hint="For staff only, and it can’t be edited later. Never write passwords or PINs here." {...field('text')} />}
      </ActionDialog>
    );
    case 'reply': return (
      <ActionDialog {...common} title="Record the customer’s reply" confirmLabel="Record reply" cancelLabel="Cancel"
        onConfirm={async () => {
          if (!form.approved) throw new Error('Choose what the customer said.');
          await run('reply', { approved: form.approved === 'yes', channel: form.channel }, 'Reply recorded');
        }}>
        {({ errors }) => (
          <>
            <ChoiceGroup legend="Did the customer approve the quotation?" name="approved" value={form.approved} onChange={approved => set({ approved })}
              options={[{ value: 'yes', label: 'Yes, go ahead' }, { value: 'no', label: 'No, return the device' }]} />
            <Select label="How did they reply?" error={errors.channel} {...field('channel')} options={[{ value: '', label: 'Choose one' }, ...CHANNELS]} />
          </>
        )}
      </ActionDialog>
    );
    case 'cancel': return (
      <ActionDialog {...common} danger title={`Cancel request ${repair.reference}?`} confirmLabel="Cancel request" cancelLabel="Keep request" onConfirm={() => run('cancel', { reason: form.reason }, 'Request cancelled')}>
        {({ errors }) => (
          <>
            <p>This can’t be undone. The customer sees that the request was cancelled, with your reason.</p>
            <TextArea label="Reason" rows={2} maxLength={300} error={errors.reason} {...field('reason')} />
          </>
        )}
      </ActionDialog>
    );
    default: return (
      <ActionDialog {...common} title={`Move to “${next.label}”?`} confirmLabel="Change stage" onConfirm={() => run('advance', { summary: form.summary, note: form.note }, `Request is now at “${next.label}”`)}>
        {({ errors }) => (
          <>
            <p>The customer sees this stage when they track the repair. It can’t be moved back.</p>
            {needsWorkSummary(repair, next.stage) && <TextArea label="Work completed" rows={3} maxLength={1000} error={errors.summary} hint="Kept as the service record for this device." {...field('summary')} />}
            <TextArea label="Note for the history" optional rows={2} maxLength={300} {...field('note')} />
          </>
        )}
      </ActionDialog>
    );
  }
}

export default function RepairPage() {
  const { reference } = useParams();
  const session = useAdminStore(state => state.session);
  const { record: repair, error, reload, act, dialog, open, close } = useRecord(signal => getRepair(reference, signal), [reference]);
  if (error || !repair) return <RecordState error={error} reload={reload} back={BACK} noun="request" />;

  const manage = can(session, 'repairs.manage');
  const isOpen = isRepairOpen(repair.status);
  const next = nextRepairStep(repair);
  const { contact } = repair;
  const run = (action, body, message) => act(version => repairAction(reference, action, { ...body, version }), message);
  const waiting = repair.status === 'customer-approval' && repair.approval === 'waiting';

  return (
    <AdminPage title={repair.reference} back={BACK} description={`Received ${formatShortDateTime(repair.createdAt)}`}
      actions={manage && next && !next.blocked && <Button size="sm" onClick={() => open('advance')}>Move to {next.label.toLowerCase()}</Button>}>
      {manage && next?.blocked && <p className="ad-next"><strong>Next stage: {next.label}.</strong> {next.blocked}</p>}
      <div className="ad-columns">
        <div className="ad-columns__main">
          <Panel title="Device">
            <Facts items={[['Device', repair.device], ['Type', repair.deviceType], ['Serial or IMEI', repair.serial], ['Problem', repair.topic], ['Customer’s description', repair.issue],
              repair.appointment?.date && ['Requested visit', [formatCalendarDate(repair.appointment.date), repair.appointment.alternativeDate && `or ${formatCalendarDate(repair.appointment.alternativeDate)}`, timeLabel(repair.appointment.time)].filter(Boolean).join(', ')],
            ]} />
          </Panel>
          {repair.attachments?.length > 0 && (
            <Panel title="Photos from the customer" description="Private. Open one to see it full size.">
              <ul className="ad-photos">
                {repair.attachments.map((photo, index) => (
                  <li key={photo.id}><a href={repairPhotoUrl(repair.reference, photo.id)} target="_blank" rel="noreferrer"><img src={repairPhotoUrl(repair.reference, photo.id)} alt={`Photo ${index + 1} of the device, sent by the customer (opens in a new tab)`} loading="lazy" /></a></li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel title="Inspection notes" description="Only staff see these." actions={manage && isOpen && <Button size="sm" variant="outline" onClick={() => open('note')}>Add note</Button>}>
            {repair.notes.length ? (
              <ol className="ad-log">
                {[...repair.notes].reverse().map(note => <li key={note.id}><p className="ad-prose">{note.text}</p><p className="ad-muted">{note.by} · <time dateTime={note.at}>{formatShortDateTime(note.at)}</time></p></li>)}
              </ol>
            ) : <p className="ad-empty">No notes yet.</p>}
          </Panel>
          <QuotationPanel key={repair.reference} repair={repair} editable={manage && canQuote(repair)} run={run} />
          {repair.completion && (
            <Panel title="Service record">
              <div className="ad-log">
                <p className="ad-prose">{repair.completion.summary}</p>
                <p className="ad-muted">{repair.completion.by} · <time dateTime={repair.completion.at}>{formatShortDateTime(repair.completion.at)}</time></p>
              </div>
            </Panel>
          )}
          <Panel title="Service history" description="Completed work for this customer in the last 12 months.">
            {repair.previous.length ? (
              <ol className="ad-log">
                {repair.previous.map(item => (
                  <li key={item.reference}>
                    <p><a className="ad-link" href={adminHref('repairs', item.reference)}>{item.reference}</a> · {item.device}</p>
                    <p>{item.completion.summary}</p>
                    <p className="ad-muted">{item.completion.by} · <time dateTime={item.completion.at}>{formatShortDateTime(item.completion.at)}</time></p>
                  </li>
                ))}
              </ol>
            ) : <p className="ad-empty">No earlier repairs.</p>}
          </Panel>
        </div>
        <div className="ad-columns__side">
          <Panel title="Progress">
            <Facts items={[
              ['Stage', <Status tone={repairTone(repair.status)}>{repair.statusLabel}</Status>],
              ['Technician', repair.technician || <span className="ad-muted">Not assigned</span>],
              ['Customer approval', APPROVAL_LABELS[repair.approval]],
              repair.reply && ['Reply recorded', `${repair.reply.channel}, ${formatShortDateTime(repair.reply.at)}, by ${repair.reply.by}`],
            ]} />
            {manage && isOpen && (
              <div className="ad-inline">
                {waiting && <Button size="sm" onClick={() => open('reply')}>Record customer’s reply</Button>}
                <Button size="sm" variant="outline" onClick={() => open('assign')}>{repair.technicianId ? 'Change technician' : 'Assign technician'}</Button>
                {canCancelRepair(repair) && <Button size="sm" variant="outline" onClick={() => open('cancel')}>Cancel request</Button>}
              </div>
            )}
          </Panel>
          <Panel title="Customer">
            <Facts items={[['Name', can(session, 'customers.view') ? <a className="ad-link" href={adminHref('customers', contact.id)}>{contact.name}</a> : contact.name], ['Email', contact.email], ['Phone', contact.phone]]} />
          </Panel>
          <Panel title="Status history" description="The customer sees these stages."><Timeline entries={repair.history} labelOf={repairStageLabel} /></Panel>
          <AuditTrail type="repair" id={reference} version={repair.version} />
        </div>
      </div>
      {dialog && <RepairDialog key={dialog} action={dialog} repair={repair} next={next} onClose={close} run={run} />}
    </AdminPage>
  );
}
