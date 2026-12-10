import { useState } from 'react';
import { Pause, Pencil, Play, Plus } from 'lucide-react';
import { Button, IconButton, Select, TextField, toast } from '../../../components/ui/index.js';
import { PERMISSION_LABELS } from '../../../config/admin.js';
import { listStaff, saveStaff, setStaffStatus } from '../../../services/adminService.js';
import { formatShortDateTime } from '../../../utils/dates.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import { Status } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import { ListState } from '../../components/ListControls.jsx';
import Panel from '../../components/Panel.jsx';
import useAdminData from '../../hooks/useAdminData.js';

const EMPTY = { email: '', firstName: '', lastName: '', role: '' };

/** Who can sign in to the admin, and what each role allows. The server applies the roles and keeps at least one person who can manage staff. */
export default function StaffPage() {
  const { data, error, loading, reload } = useAdminData(signal => listStaff(signal), []);
  const [editing, setEditing] = useState(null);
  const [changing, setChanging] = useState(null);
  return (
    <AdminPage title="Staff and roles" description="Who can sign in here, and what they can see and change."
      actions={data && <Button size="sm" iconStart={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing(EMPTY)}>Add staff</Button>}>
      <ListState data={data && { total: data.staff.length }} error={error} loading={loading} reload={reload} noun="staff account">
        <DataTable caption="Staff accounts" rows={data?.staff || []} emptyText="No staff accounts yet." columns={[
          { key: 'name', header: 'Name', primary: true, sortable: true, render: row => <><strong>{row.name}</strong>{row.isYou && ' (you)'}<span className="ad-block ad-muted">{row.email}</span></> },
          { key: 'roleLabel', header: 'Role', sortable: true },
          { key: 'lastSignInAt', header: 'Last sign-in', sortable: true, render: row => formatShortDateTime(row.lastSignInAt) || (row.hasPassword ? 'Never' : 'Password not set yet') },
          { key: 'status', header: 'Account', render: row => <Status tone={row.status === 'active' ? 'done' : 'stopped'}>{row.status === 'active' ? 'Active' : 'Suspended'}</Status> },
          { key: 'actions', header: 'Actions', render: row => (
            <span className="ad-row-actions">
              <IconButton label={`Edit ${row.name}`} icon={<Pencil size={16} />} onClick={() => setEditing(row)} />
              {!row.isYou && <IconButton label={`${row.status === 'active' ? 'Suspend' : 'Make active'} ${row.name}`} icon={row.status === 'active' ? <Pause size={16} /> : <Play size={16} />} onClick={() => setChanging(row)} />}
            </span>
          ) },
        ]} />
      </ListState>
      {data && (
        <Panel className="ad-roles" title="What each role can do" description="Proposed roles, to be confirmed by the store owner.">
          {data.roles.map(role => (
            <details key={role.id}>
              <summary>{role.label}</summary>
              <ul>{role.permissions.map(permission => <li key={permission}>{PERMISSION_LABELS[permission] || permission}</li>)}</ul>
            </details>
          ))}
        </Panel>
      )}
      {editing && <StaffDialog key={editing.id || 'new'} staff={editing} roles={data.roles} onClose={() => setEditing(null)} onSaved={reload} />}
      {changing && <StatusDialog key={changing.id} staff={changing} onClose={() => setChanging(null)} onSaved={reload} />}
    </AdminPage>
  );
}

function StaffDialog({ staff, roles, onClose, onSaved }) {
  const [form, setForm] = useState({ ...EMPTY, id: staff.id, version: staff.version, email: staff.email, firstName: staff.firstName, lastName: staff.lastName, role: staff.role });
  return (
    <ActionDialog open onClose={onClose} title={staff.id ? `Edit ${staff.name}` : 'Add staff'} confirmLabel={staff.id ? 'Save account' : 'Add account'} cancelLabel="Cancel"
      onConfirm={async () => { await saveStaff(form); toast.success(staff.id ? 'Account saved' : 'Account added', { message: form.email }); onSaved(); }}>
      {({ errors }) => {
        const field = name => ({ id: `account-${name}`, value: form[name], error: errors[name], autoComplete: 'off', onChange: event => setForm({ ...form, [name]: event.target.value }) });
        return (
          <>
            {!staff.id && <p>We email a link for choosing a password. Give people only the access their work needs.</p>}
            <TextField label="First name" maxLength={80} {...field('firstName')} />
            <TextField label="Last name" optional maxLength={80} {...field('lastName')} />
            <TextField label="Email" type="email" inputMode="email" maxLength={254} {...field('email')} />
            <Select label="Role" options={[{ value: '', label: 'Choose a role' }, ...roles.map(role => ({ value: role.id, label: role.label }))]} disabled={staff.isYou} hint={staff.isYou ? 'You can’t change your own role.' : undefined} {...field('role')} />
          </>
        );
      }}
    </ActionDialog>
  );
}

function StatusDialog({ staff, onClose, onSaved }) {
  const suspend = staff.status === 'active';
  return (
    <ActionDialog open onClose={onClose} danger={suspend} title={suspend ? `Suspend ${staff.name}?` : `Make ${staff.name} active again?`} confirmLabel={suspend ? 'Suspend account' : 'Make active'}
      onConfirm={async () => { await setStaffStatus(staff.id, suspend ? 'suspended' : 'active', { version: staff.version }); toast.success(suspend ? 'Account suspended' : 'Account is active', { message: staff.name }); onSaved(); }}>
      <p>{suspend ? 'They are signed out everywhere and can’t sign in. Their past work keeps their name.' : 'They can sign in again with the same role and password.'}</p>
    </ActionDialog>
  );
}
