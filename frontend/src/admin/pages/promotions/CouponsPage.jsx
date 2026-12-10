import { useState } from 'react';
import { Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, Select, TextField, toast } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { COUPON_TYPES } from '../../../config/content.js';
import { deleteCoupon, listCoupons, saveCoupon, setCouponStatus } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { emptyCoupon } from '../../../utils/content.js';
import { formatCalendarDate } from '../../../utils/dates.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import { Status } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import { ListState } from '../../components/ListControls.jsx';
import { money, number } from '../../format.js';
import useAdminData from '../../hooks/useAdminData.js';
import { PromotionNav } from './CampaignPages.jsx';

const STATES = { active: ['Active', 'done'], scheduled: ['Scheduled', 'active'], paused: ['Paused', 'idle'], ended: ['Ended', 'idle'], 'used-up': ['Limit reached', 'stopped'] };
const discountOf = coupon => (coupon.type === 'percent' ? `${coupon.value}%${coupon.maxDiscount ? `, up to ${money(coupon.maxDiscount)}` : ''}` : money(coupon.value));
const datesOf = coupon => [coupon.startsOn && `From ${formatCalendarDate(coupon.startsOn)}`, coupon.endsOn && `until ${formatCalendarDate(coupon.endsOn)}`].filter(Boolean).join(' ') || 'No dates';

/** Discount codes. The server decides whether a code applies to an order; nothing here changes a price. */
export default function CouponsPage() {
  const { data, error, loading, reload } = useAdminData(signal => listCoupons(signal), []);
  const manage = can(useAdminStore(state => state.session), 'promotions.manage');
  const [editing, setEditing] = useState(null);
  const [action, setAction] = useState(null); // { kind: 'status' | 'delete', coupon }
  const coupon = action?.coupon;
  return (
    <AdminPage title="Coupons" description="Codes that customers enter at checkout." actions={manage && <Button size="sm" iconStart={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing(emptyCoupon())}>Add coupon</Button>}>
      <PromotionNav />
      <ListState data={data && { total: data.length }} error={error} loading={loading} reload={reload} noun="coupon">
        <DataTable caption="Coupons" rows={data || []} emptyText="No coupons yet." columns={[
          { key: 'code', header: 'Code', primary: true, sortable: true, render: row => <><strong>{row.code}</strong>{row.description && <span className="ad-block ad-muted">{row.description}</span>}</> },
          { key: 'value', header: 'Discount', render: discountOf },
          { key: 'minSubtotal', header: 'Minimum order', wide: true, render: row => (row.minSubtotal ? money(row.minSubtotal) : 'None') },
          { key: 'startsOn', header: 'Dates', wide: true, render: datesOf },
          { key: 'used', header: 'Used', align: 'end', render: row => `${number(row.used)}${row.usageLimit ? ` of ${number(row.usageLimit)}` : ''}` },
          { key: 'state', header: 'Status', render: row => <Status tone={STATES[row.state][1]}>{STATES[row.state][0]}</Status> },
          ...(manage ? [{ key: 'actions', header: 'Actions', render: row => (
            <span className="ad-row-actions">
              <IconButton label={`Edit ${row.code}`} icon={<Pencil size={16} />} onClick={() => setEditing(row)} />
              <IconButton label={`${row.status === 'active' ? 'Pause' : 'Turn on'} ${row.code}`} icon={row.status === 'active' ? <Pause size={16} /> : <Play size={16} />} onClick={() => setAction({ kind: 'status', coupon: row })} />
              <IconButton label={`Delete ${row.code}`} icon={<Trash2 size={16} />} onClick={() => setAction({ kind: 'delete', coupon: row })} />
            </span>
          ) }] : []),
        ]} />
      </ListState>
      {editing && <CouponDialog key={editing.id || 'new'} coupon={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      <ActionDialog open={action?.kind === 'status'} onClose={() => setAction(null)} title={`${coupon?.status === 'active' ? 'Pause' : 'Turn on'} ${coupon?.code}?`} confirmLabel={coupon?.status === 'active' ? 'Pause coupon' : 'Turn on coupon'}
        onConfirm={async () => { await setCouponStatus(coupon.id, coupon.status === 'active' ? 'paused' : 'active', { version: coupon.version }); toast.success(coupon.status === 'active' ? 'Coupon paused' : 'Coupon turned on', { message: coupon.code }); reload(); }}>
        <p>{coupon?.status === 'active' ? 'Customers can no longer use it. Orders already placed keep their discount.' : 'Customers can use it at checkout, within its dates and limits.'}</p>
      </ActionDialog>
      <ActionDialog open={action?.kind === 'delete'} onClose={() => setAction(null)} danger title={`Delete ${coupon?.code}?`} confirmLabel="Delete coupon" onConfirm={async () => { await deleteCoupon(coupon.id); toast.success('Coupon deleted', { message: coupon.code }); reload(); }}>
        <p>{coupon?.used ? 'It has been used on orders, so it can only be paused.' : 'No order has used it. This can’t be undone.'}</p>
      </ActionDialog>
    </AdminPage>
  );
}

function CouponDialog({ coupon, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({ ...coupon }));
  return (
    <ActionDialog open size="md" onClose={onClose} title={coupon.id ? `Edit ${coupon.code}` : 'Add coupon'} confirmLabel="Save coupon" cancelLabel="Cancel"
      onConfirm={async () => { const saved = await saveCoupon(form); toast.success('Coupon saved', { message: saved.code }); onSaved(); }}>
      {({ errors }) => {
        const field = (key, props) => ({ id: `coupon-${key}`, value: form[key] ?? '', error: errors[key], autoComplete: 'off', onChange: event => setForm({ ...form, [key]: event.target.value }), ...props });
        return (
          <>
            <div className="ad-form__row">
              <TextField label="Code" maxLength={24} hint="Letters, numbers and dashes. Customers can type it in any case." {...field('code')} />
              <TextField label="Note for staff" optional maxLength={120} {...field('description')} />
            </div>
            <div className="ad-form__row">
              <Select label="Kind" options={COUPON_TYPES} {...field('type')} />
              <TextField label={form.type === 'percent' ? 'Percentage' : 'Amount in LKR'} inputMode="decimal" {...field('value')} />
              {form.type === 'percent' && <TextField label="Largest discount in LKR" optional inputMode="decimal" {...field('maxDiscount')} />}
            </div>
            <TextField label="Minimum order in LKR" optional inputMode="decimal" hint="Products only, before delivery." {...field('minSubtotal')} />
            <div className="ad-form__row">
              <TextField type="date" label="Starts on" optional {...field('startsOn')} />
              <TextField type="date" label="Last day" optional {...field('endsOn')} />
            </div>
            <div className="ad-form__row">
              <TextField label="Total uses" optional inputMode="numeric" hint="Empty means no limit." {...field('usageLimit')} />
              <TextField label="Uses per customer" optional inputMode="numeric" hint="Counted by account, or by email for guests." {...field('perCustomerLimit')} />
            </div>
          </>
        );
      }}
    </ActionDialog>
  );
}
