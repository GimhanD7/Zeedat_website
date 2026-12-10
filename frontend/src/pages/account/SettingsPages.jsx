import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { Heart, MapPin, Monitor, Package, Pencil, Plus, ShieldCheck, Star, Trash2, Wrench } from 'lucide-react';
import { Badge, Button, Checkbox, EmptyState, ErrorSummary, Modal, PasswordField, TextField } from '../../components/ui/index.js';
import { AccountLayout } from '../../components/account/AccountShell.jsx';
import { AsyncSection, PasswordChecklist, StatusBadge, formatDate, formatDateTime } from '../../components/account/AccountParts.jsx';
import AddressFields, { ADDRESS_FIELD_LABELS, addressFieldIds } from '../../components/forms/AddressFields.jsx';
import { OrderRow } from './OrderPages.jsx';
import useAsyncData from '../../hooks/useAsyncData.js';
import useFormValidation from '../../hooks/useFormValidation.js';
import { MAX_ADDRESSES } from '../../config/account.js';
import { provinceOf } from '../../config/sriLanka.js';
import {
  changePassword, deleteAddress, listAddresses, listOrders, listRepairs, listSessions, saveAddress, setDefaultAddress,
  signOutOtherSessions, updateProfile,
} from '../../services/accountService.js';
import { displayName, useAuthStore } from '../../store/authStore.js';
import { toast } from '../../store/toastStore.js';
import { useWishlistStore } from '../../store/wishlistStore.js';
import { rules, validate } from '../../utils/validation.js';
import { infoHref, repairsHref, shopHref } from '../../utils/routes.js';
import '../../styles/account.css';

function FormAlert({ message }) {
  return message ? <p className="ac-alert" role="alert">{message}</p> : null;
}

/** Maps { field: message } to { elementId: message } for ErrorSummary. */
const byId = (errors, ids) => Object.fromEntries(Object.entries(errors).map(([field, message]) => [ids[field] || field, message]));

/* ---------- Overview ---------- */

export function AccountOverviewPage() {
  const user = useAuthStore(state => state.user);
  const wishlistCount = useWishlistStore(state => state.items.length);
  const orders = useAsyncData(listOrders, []);
  const repairs = useAsyncData(listRepairs, []);
  const addresses = useAsyncData(listAddresses, []);
  const active = orders.data?.filter(order => !['delivered', 'collected', 'cancelled'].includes(order.status)) || [];
  const recent = orders.data?.slice(0, 2) || [];
  const openRepairs = repairs.data?.filter(repair => repair.open) || [];
  const defaultAddress = addresses.data?.addresses?.find(item => item.isDefault);

  return (
    <AccountLayout title={`Hello, ${user?.firstName || 'there'}`} eyebrow="Your account" description={`Member since ${formatDate(user?.createdAt) || '—'}.`}>
      <ul className="ac-stats" aria-label="At a glance">
        <li><Package size={20} aria-hidden="true" /><span className="ac-stats__value">{orders.data ? active.length : '…'}</span><span>orders in progress</span></li>
        <li><Wrench size={20} aria-hidden="true" /><span className="ac-stats__value">{repairs.data ? openRepairs.length : '…'}</span><span>open repairs</span></li>
        <li><Heart size={20} aria-hidden="true" /><span className="ac-stats__value">{wishlistCount}</span><span>saved items</span></li>
      </ul>

      <section className="ac-section" aria-labelledby="recent-title">
        <div className="ac-section__head">
          <h2 className="ac-section__title" id="recent-title">Recent orders</h2>
          <Link className="ac-link" to="/account/orders">View all orders</Link>
        </div>
        <AsyncSection state={orders} label="orders" skeleton={2}>
          {() => (recent.length
            ? <ul className="ac-orders">{recent.map(order => <OrderRow key={order.reference} order={order} />)}</ul>
            : <p className="ac-empty-line">No orders yet. <a href={shopHref()}>Start shopping</a></p>)}
        </AsyncSection>
      </section>

      <div className="ac-overview-grid">
        <section className="ac-card" aria-labelledby="repairs-title">
          <div className="ac-card__head">
            <h2 className="ac-card__title" id="repairs-title">Repairs</h2>
            <Link className="ac-link" to="/account/repairs">View repairs</Link>
          </div>
          <AsyncSection state={repairs} label="repairs" skeleton={1}>
            {() => (openRepairs.length ? (
              <ul className="ac-mini-list">
                {openRepairs.map(repair => (
                  <li key={repair.reference}><span>{repair.device}</span><StatusBadge status="active" label={repair.statusLabel} /></li>
                ))}
              </ul>
            ) : <p className="ac-muted">No open repairs. <a href={repairsHref()}>About repair services</a></p>)}
          </AsyncSection>
        </section>
        <section className="ac-card" aria-labelledby="address-title">
          <div className="ac-card__head">
            <h2 className="ac-card__title" id="address-title">Default address</h2>
            <Link className="ac-link" to="/account/addresses">Manage</Link>
          </div>
          <AsyncSection state={addresses} label="addresses" skeleton={1}>
            {() => (defaultAddress
              ? <address className="ac-address">{defaultAddress.recipient}<br />{defaultAddress.line1}<br />{defaultAddress.city}, {defaultAddress.district}</address>
              : <p className="ac-muted">No saved address yet.</p>)}
          </AsyncSection>
        </section>
      </div>
    </AccountLayout>
  );
}

/* ---------- Profile ---------- */

const PROFILE_IDS = { firstName: 'pf-first', lastName: 'pf-last', email: 'pf-email', phone: 'pf-phone', currentPassword: 'pf-current' };

export function ProfilePage() {
  const user = useAuthStore(state => state.user);
  const [values, setValues] = useState(() => ({
    firstName: user.firstName, lastName: user.lastName, email: user.email, phone: user.phone || '', marketingEmails: Boolean(user.marketingEmails), currentPassword: '',
  }));
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState(null);
  const emailChanged = values.email.trim().toLowerCase() !== user.email;
  const form = useFormValidation(() => validate({
    firstName: [rules.name('your first name')],
    lastName: [rules.name('your last name')],
    email: [rules.email()],
    phone: [value => (String(value ?? '').trim() ? rules.phone()(value) : null)],
    currentPassword: [value => (emailChanged && !value ? 'Enter your current password to change your email.' : null)],
  }, values));
  const set = (field, value) => { setValues(current => ({ ...current, [field]: value })); form.clearServerError(field); setAlert(null); };

  async function submit(event) {
    event.preventDefault();
    if (!form.validateAll()) return;
    setBusy(true);
    try {
      const { user: updated } = await updateProfile(values);
      useAuthStore.getState().setUser(updated);
      setValues(current => ({ ...current, currentPassword: '' }));
      form.reset();
      toast.success('Profile saved');
    } catch (error) {
      if (Object.keys(error.fields || {}).length) form.showServerErrors(error.fields);
      else setAlert(error.message || 'We couldn’t save your profile. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountLayout title="Profile" eyebrow="Account settings" description="Your name and contact details for orders and repairs.">
      <form className="ac-card ac-form" noValidate onSubmit={submit}>
        <ErrorSummary ref={form.summaryRef} errors={byId(form.errors, PROFILE_IDS)}
          labels={Object.fromEntries(Object.values(PROFILE_IDS).map(id => [id, id]))} />
        <FormAlert message={alert} />
        <div className="ac-form__row">
          <TextField id={PROFILE_IDS.firstName} label="First name" autoComplete="given-name" value={values.firstName} error={form.errors.firstName} maxLength={80} onChange={event => set('firstName', event.target.value)} />
          <TextField id={PROFILE_IDS.lastName} label="Last name" autoComplete="family-name" value={values.lastName} error={form.errors.lastName} maxLength={80} onChange={event => set('lastName', event.target.value)} />
        </div>
        <TextField id={PROFILE_IDS.email} label="Email" type="email" autoComplete="email" value={values.email} error={form.errors.email} onChange={event => set('email', event.target.value)}
          hint="Used to sign in and for order confirmations." />
        {emailChanged && (
          <PasswordField id={PROFILE_IDS.currentPassword} label="Current password" autoComplete="current-password" value={values.currentPassword}
            error={form.errors.currentPassword} hint="Needed to change your email." onChange={event => set('currentPassword', event.target.value)} />
        )}
        <TextField id={PROFILE_IDS.phone} label="Mobile number" optional type="tel" autoComplete="tel" value={values.phone} error={form.errors.phone}
          hint="Sri Lankan number, e.g. 077 123 4567." onChange={event => set('phone', event.target.value)} />
        <Checkbox label="Email me about new arrivals and offers" checked={values.marketingEmails} onChange={event => set('marketingEmails', event.target.checked)} />
        <div className="ac-form__actions"><Button type="submit" loading={busy}>Save changes</Button></div>
      </form>
    </AccountLayout>
  );
}

/* ---------- Addresses ---------- */

const EMPTY_ADDRESS = { label: '', recipient: '', phone: '', line1: '', line2: '', city: '', district: '', postalCode: '', isDefault: false };
const ADDRESS_IDS = addressFieldIds('ad');
const ADDRESS_LABELS = Object.fromEntries(Object.entries(ADDRESS_IDS).map(([key, id]) => [id, ADDRESS_FIELD_LABELS[key]]));

function AddressDialog({ initial, onClose, onSaved, makeDefaultLocked }) {
  const [values, setValues] = useState({ ...EMPTY_ADDRESS, ...initial, phone: initial?.phone || '' });
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState(null);
  const form = useFormValidation(() => validate({
    label: [rules.maxLength(30, 'the address name')],
    recipient: [rules.name('the recipient’s name')],
    phone: [value => (String(value ?? '').trim() ? rules.phone()(value) : null)],
    line1: [rules.required('the house number and street'), rules.maxLength(120, 'the street address')],
    line2: [rules.maxLength(120, 'the second address line')],
    city: [rules.required('a city or town'), rules.maxLength(60, 'the city')],
    district: [rules.district()],
    postalCode: [rules.postalCode({ optional: true })],
  }, values));
  const set = (field, value) => { setValues(current => ({ ...current, [field]: value })); setAlert(null); };

  async function submit(event) {
    event.preventDefault();
    if (!form.validateAll()) return;
    setBusy(true);
    try {
      const result = await saveAddress(values);
      onSaved(result.addresses, Boolean(initial?.id));
    } catch (error) {
      setAlert(error.message || 'We couldn’t save this address. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} size="lg" title={initial?.id ? 'Edit address' : 'Add an address'} closeLabel="Close address form"
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="address-form" loading={busy}>Save address</Button></>}>
      <form id="address-form" className="ac-form" noValidate onSubmit={submit}>
        <ErrorSummary ref={form.summaryRef} errors={byId(form.errors, ADDRESS_IDS)} labels={ADDRESS_LABELS} />
        <FormAlert message={alert} />
        <AddressFields idPrefix="ad" values={values} errors={form.errors} include={['label', 'phone']} onChange={set} />
        <Checkbox label="Use as my default address" checked={values.isDefault || makeDefaultLocked} disabled={makeDefaultLocked}
          onChange={event => set('isDefault', event.target.checked)} />
      </form>
    </Modal>
  );
}

export function AddressesPage() {
  const state = useAsyncData(listAddresses, []);
  const [editing, setEditing] = useState(null); // null | {} (new) | address
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const addresses = state.data?.addresses || [];
  const headingRef = useRef(null);

  const update = list => state.setData({ addresses: list });

  async function confirmDelete() {
    setBusy(true);
    try {
      const result = await deleteAddress(removing.id);
      update(result.addresses);
      toast.info('Address deleted', { message: removing.label || removing.line1 });
      setRemoving(null);
      headingRef.current?.focus();
    } catch (error) {
      toast.error('Address not deleted', { message: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function makeDefault(address) {
    try {
      const result = await setDefaultAddress(address.id);
      update(result.addresses);
      toast.success('Default address updated', { message: address.label || address.line1 });
    } catch (error) {
      toast.error('Default not changed', { message: error.message });
    }
  }

  const full = addresses.length >= MAX_ADDRESSES;
  return (
    <AccountLayout title="Addresses" eyebrow="Account settings" description="Saved Sri Lankan delivery addresses. The default is suggested at checkout."
      actions={<Button size="sm" iconStart={<Plus size={16} aria-hidden="true" />} disabled={full || state.status !== 'ready'} onClick={() => setEditing({})}>Add address</Button>}>
      <h2 className="zd-visually-hidden" ref={headingRef} tabIndex={-1}>Saved addresses</h2>
      {full && <p className="ac-muted">You can save up to {MAX_ADDRESSES} addresses. Delete one to add another.</p>}
      <AsyncSection state={state} label="addresses" skeleton={2}>
        {() => (addresses.length ? (
          <ul className="ac-addresses">
            {addresses.map(address => (
              <li key={address.id} className="ac-card ac-address-card">
                <div className="ac-card__head">
                  <h3 className="ac-card__title">{address.label || 'Address'}</h3>
                  {address.isDefault && <Badge variant="accent">Default</Badge>}
                </div>
                <address className="ac-address">
                  {address.recipient}<br />
                  {address.line1}{address.line2 && <>, {address.line2}</>}<br />
                  {address.city}, {address.district} District{address.postalCode && ` ${address.postalCode}`}<br />
                  {provinceOf(address.district)} Province, Sri Lanka
                  {address.phone && <><br />{address.phone}</>}
                </address>
                <div className="ac-address-card__actions">
                  <button type="button" className="ac-link-button" onClick={() => setEditing(address)}><Pencil size={14} aria-hidden="true" />Edit<span className="zd-visually-hidden"> {address.label || address.line1}</span></button>
                  {!address.isDefault && <button type="button" className="ac-link-button" onClick={() => makeDefault(address)}><Star size={14} aria-hidden="true" />Set as default<span className="zd-visually-hidden">: {address.label || address.line1}</span></button>}
                  <button type="button" className="ac-link-button" onClick={() => setRemoving(address)}><Trash2 size={14} aria-hidden="true" />Delete<span className="zd-visually-hidden"> {address.label || address.line1}</span></button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<MapPin size={28} />} headingLevel={2} title="No saved addresses" actions={<Button onClick={() => setEditing({})}>Add an address</Button>}>
            Save an address to speed up checkout.
          </EmptyState>
        ))}
      </AsyncSection>

      {editing && (
        <AddressDialog initial={editing} makeDefaultLocked={!editing.id && addresses.length === 0} onClose={() => setEditing(null)}
          onSaved={(list, edited) => { update(list); setEditing(null); toast.success(edited ? 'Address updated' : 'Address added'); }} />
      )}
      {removing && (
        <Modal open onClose={() => setRemoving(null)} size="sm" title="Delete this address?" closeLabel="Keep address"
          description={`${removing.label ? `${removing.label}: ` : ''}${removing.line1}, ${removing.city}`}
          footer={<><Button variant="outline" onClick={() => setRemoving(null)}>Keep it</Button><Button onClick={confirmDelete} loading={busy}>Delete address</Button></>}>
          <p>{removing.isDefault ? 'This is your default address. Another saved address will become the default.' : 'You can add it again later.'}</p>
        </Modal>
      )}
    </AccountLayout>
  );
}

/* ---------- Security ---------- */

const PASSWORD_IDS = { currentPassword: 'sec-current', newPassword: 'sec-new', confirm: 'sec-confirm' };

export function SecurityPage() {
  const user = useAuthStore(state => state.user);
  const sessions = useAsyncData(listSessions, []);
  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState(null);
  const form = useFormValidation(() => validate({
    currentPassword: [rules.required('your current password')],
    newPassword: [rules.newPassword()],
    confirm: [rules.required('the new password again'), rules.matches('newPassword', 'The new passwords don’t match. Type the same password twice.')],
  }, values));
  const set = (field, value) => { setValues(current => ({ ...current, [field]: value })); form.clearServerError(field); setAlert(null); };

  async function submit(event) {
    event.preventDefault();
    if (!form.validateAll()) return;
    setBusy(true);
    try {
      const { user: updated } = await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      useAuthStore.getState().setUser(updated);
      setValues({ currentPassword: '', newPassword: '', confirm: '' });
      form.reset();
      toast.success('Password changed', { message: 'Use your new password next time you sign in.' });
    } catch (error) {
      setValues(current => ({ ...current, currentPassword: '' }));
      if (Object.keys(error.fields || {}).length) form.showServerErrors(error.fields);
      else setAlert(error.message || 'We couldn’t change your password. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function endOthers() {
    try {
      await signOutOtherSessions();
      toast.success('Signed out of other devices');
    } catch (error) {
      toast.error('Couldn’t sign out other devices', { message: error.message });
    }
  }

  return (
    <AccountLayout title="Security" eyebrow="Account settings" description="Your password and where you’re signed in.">
      <section className="ac-card" aria-labelledby="password-title">
        <h2 className="ac-card__title" id="password-title">Change password</h2>
        <p className="ac-muted ac-small">Last changed {formatDate(user?.passwordChangedAt) || '—'}.</p>
        <form className="ac-form" noValidate onSubmit={submit}>
          <ErrorSummary ref={form.summaryRef} errors={byId(form.errors, PASSWORD_IDS)}
            labels={{ 'sec-current': 'Current password', 'sec-new': 'New password', 'sec-confirm': 'Confirm new password' }} />
          <FormAlert message={alert} />
          <PasswordField id={PASSWORD_IDS.currentPassword} label="Current password" autoComplete="current-password" value={values.currentPassword}
            error={form.errors.currentPassword} onChange={event => set('currentPassword', event.target.value)} />
          <PasswordField id={PASSWORD_IDS.newPassword} label="New password" autoComplete="new-password" value={values.newPassword}
            error={form.errors.newPassword} aria-describedby="sec-rules" onChange={event => set('newPassword', event.target.value)} />
          <PasswordChecklist id="sec-rules" password={values.newPassword} />
          <PasswordField id={PASSWORD_IDS.confirm} label="Confirm new password" autoComplete="new-password" value={values.confirm}
            error={form.errors.confirm} onChange={event => set('confirm', event.target.value)} />
          <div className="ac-form__actions"><Button type="submit" loading={busy}>Change password</Button></div>
        </form>
      </section>

      <section className="ac-card" aria-labelledby="sessions-title">
        <h2 className="ac-card__title" id="sessions-title">Where you’re signed in</h2>
        <AsyncSection state={sessions} label="sessions" skeleton={1}>
          {data => (
            <>
              <ul className="ac-sessions">
                {data.sessions.map(session => (
                  <li key={session.id}>
                    <Monitor size={20} aria-hidden="true" />
                    <div>
                      <p>{session.device}{session.current && <Badge variant="outline" className="ac-sessions__badge">This device</Badge>}</p>
                      <p className="ac-muted ac-small">Active since {formatDateTime(session.lastActiveAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <Button variant="outline" size="sm" onClick={endOthers}>Sign out of other devices</Button>
            </>
          )}
        </AsyncSection>
      </section>

      <section className="ac-card" aria-labelledby="mfa-title">
        <div className="ac-card__head">
          <h2 className="ac-card__title" id="mfa-title">Two-step verification</h2>
          <Badge variant="neutral">Not available yet</Badge>
        </div>
        <p className="ac-muted"><ShieldCheck size={16} aria-hidden="true" className="ac-inline-icon" />An extra sign-in check by SMS or an authenticator app is planned for a later release.</p>
      </section>

      <section className="ac-card" aria-labelledby="close-title">
        <h2 className="ac-card__title" id="close-title">Close your account</h2>
        <p className="ac-muted">To close your account and delete your data, <a className="zd-link" href={infoHref('contact', { topic: 'privacy' })}>contact us</a>. The process is to be confirmed. Signed in as {displayName(user)}.</p>
      </section>
    </AccountLayout>
  );
}
