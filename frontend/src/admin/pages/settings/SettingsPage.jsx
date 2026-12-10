import { useState } from 'react';
import { Button, Checkbox, ErrorState, Skeleton, toast } from '../../../components/ui/index.js';
import { getStoreSettings, saveStoreSettings } from '../../../services/adminService.js';
import { adminHref } from '../../../utils/routes.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import AuditTrail from '../../components/AuditTrail.jsx';
import Panel from '../../components/Panel.jsx';
import useAdminData from '../../hooks/useAdminData.js';
import useUnsavedGuard from '../../hooks/useUnsavedGuard.jsx';

/** Store switches: whether orders are accepted, the ways to pay, and whether the records are samples. */
export default function SettingsPage() {
  const { data, error, reload } = useAdminData(signal => getStoreSettings(signal), []);
  return (
    <AdminPage title="Settings" description="How the store takes orders.">
      {error ? <ErrorState compact title="The settings could not load" actions={<Button size="sm" onClick={reload}>Try again</Button>}><p>{error.message}</p></ErrorState>
        : data ? <SettingsForm initial={data} /> : <div aria-busy="true"><p className="zd-visually-hidden" role="status">Loading settings…</p><Skeleton height="16rem" /></div>}
    </AdminPage>
  );
}

function SettingsForm({ initial }) {
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const guard = useUnsavedGuard(dirty);
  const set = changes => setForm(current => ({ ...current, ...changes }));
  const pay = (id, on) => set({ paymentMethods: form.availableMethods.map(method => method.id).filter(item => (item === id ? on : form.paymentMethods.includes(item))) });
  async function save() {
    const next = await saveStoreSettings({ acceptingOrders: form.acceptingOrders, paymentMethods: form.paymentMethods, sampleData: form.sampleData, version: form.version });
    setSaved(next);
    setForm(next);
    toast.success('Settings saved');
  }
  return (
    <div className="ad-columns">
      {guard}
      <div className="ad-columns__main">
        <Panel title="Orders">
          <Checkbox label="Accept orders on the website" checked={form.acceptingOrders} onChange={event => set({ acceptingOrders: event.target.checked })} />
          <p className="ad-muted">When this is off, visitors can browse and fill a cart, and checkout explains that ordering is closed.</p>
        </Panel>
        <Panel title="Ways to pay" description="Shown at checkout. No card details are ever entered on this website.">
          <div className="ad-stack-lg">
            {form.availableMethods.map(method => <Checkbox key={method.id} label={method.label} checked={form.paymentMethods.includes(method.id)} onChange={event => pay(method.id, event.target.checked)} />)}
          </div>
          <p className="ad-muted">Card payment appears here after a payment provider is connected.</p>
        </Panel>
        <Panel title="Sample records">
          <Checkbox label="The products, prices and orders are samples" checked={form.sampleData} onChange={event => set({ sampleData: event.target.checked })} />
          <p className="ad-muted">Keep this on until real products and prices are entered. It labels prices, orders and repairs as samples.</p>
        </Panel>
      </div>
      <div className="ad-columns__side">
        <Panel title="Save">
          <div className="ad-stack">
            <Button block disabled={!dirty} onClick={() => setConfirm(true)}>Save settings</Button>
            {dirty && <Button block variant="outline" onClick={() => setForm(saved)}>Discard changes</Button>}
          </div>
        </Panel>
        <Panel title="Business details"><p>The address, phone numbers and opening hours are part of the <a className="ad-link" href={adminHref('content', 'business')}>website content</a>.</p></Panel>
        <AuditTrail type="settings" id="store" version={saved.version} />
      </div>
      <ActionDialog open={confirm} onClose={() => setConfirm(false)} title="Change the store settings?" confirmLabel="Save settings" onConfirm={save}>
        <p>Customers see the change straight away.</p>
        {saved.sampleData && !form.sampleData && <p><strong>You are marking the records as real.</strong> Check first that no sample product, price or order is left.</p>}
      </ActionDialog>
    </div>
  );
}
