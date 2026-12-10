import { useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Copy, Info } from 'lucide-react';
import { Breadcrumbs, Button, ChoiceGroup, Container, EmptyState, ErrorSummary, Select, TextArea, TextField } from '../../components/ui/index.js';
import { usePageTitle } from '../../components/account/AccountShell.jsx';
import { StatusBadge, formatDateTime } from '../../components/account/AccountParts.jsx';
import { CareSupport, CareWorkflow, RepairDetails, appointmentText } from '../../components/care/CareParts.jsx';
import ImageAttachments from '../../components/care/ImageAttachments.jsx';
import useAsyncData from '../../hooks/useAsyncData.js';
import useFormValidation from '../../hooks/useFormValidation.js';
import { DESCRIPTION_MAX, DEVICE_TYPES, OTHER, TIME_PREFERENCES, serviceTypesFor, topicsFor } from '../../config/care.js';
import { SAMPLE_MODE } from '../../config/dataSource.js';
import { SAMPLE_REPAIRS, SAMPLE_REPAIR_CONTACT } from '../../mocks/careData.js';
import {
  BOOKING_WINDOW_DAYS, changeAnswer, emptyRequest, getDevices, loadDevices, loadRepairConfirmation, saveRepairConfirmation, submitRepairRequest,
  toRepairConfirmation, trackRepair, validateRepairRequest, validateTracking,
} from '../../services/careService.js';
import { displayName, useAuthStore } from '../../store/authStore.js';
import { toast } from '../../store/toastStore.js';
import { addDays, todayInSriLanka } from '../../utils/dates.js';
import { accountHref, homeHref, repairBookingHref, repairRequestedHref, repairTrackingHref, repairsHref, signInHref } from '../../utils/routes.js';
import '../../styles/account.css';
import '../../styles/care.css';

const crumbs = label => [{ label: 'Home', href: homeHref() }, { label: 'ZEEDAT Care', href: repairsHref() }, { label }];
/** Router path for navigate() from a '#/...' href. */
const pathOf = href => href.slice(1);

function PreviewNote({ children }) {
  if (!SAMPLE_MODE) return null;
  return <div className="ac-preview" role="note"><Info size={16} aria-hidden="true" /><div>{children}</div></div>;
}

/* ---------- Booking ---------- */

const FIELD_ORDER = ['deviceType', 'serviceType', 'brand', 'otherBrand', 'model', 'otherModel', 'topic', 'description', 'date', 'alternativeDate', 'time', 'name', 'phone', 'email'];
const fieldId = field => `cr-${field}`;
const LABELS = Object.fromEntries(FIELD_ORDER.map(field => [fieldId(field), field]));

/** Answers from ?device= and ?service= (links on the service pages); anything unknown is ignored. */
function initialAnswers(params) {
  let values = emptyRequest();
  const device = params.get('device');
  if (DEVICE_TYPES.some(type => type.value === device)) values = changeAnswer(values, 'deviceType', device);
  const service = params.get('service');
  const allowed = values.deviceType ? serviceTypesFor(values.deviceType).map(type => type.value) : ['repair', 'upgrade'];
  if (allowed.includes(service)) values.serviceType = service;
  return values;
}

/** #/repairs/book. Answers stay in this component's memory only (personal data). */
export function RepairBookingPage() {
  usePageTitle('Request a repair or upgrade');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const user = useAuthStore(state => state.user);
  const [answers, setAnswers] = useState(() => initialAnswers(params));
  const [touched, setTouched] = useState({});
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState(null);
  const sending = useRef(false);

  // A signed-in customer's details fill the contact fields until they type their own.
  const account = { name: displayName(user), phone: user?.phone || '', email: user?.email || '' };
  const contact = Object.fromEntries(Object.entries(account).map(([field, value]) => [field, touched[field] ? answers[field] : value]));
  const values = { ...answers, ...contact };
  const form = useFormValidation(() => validateRepairRequest(values));
  const today = todayInSriLanka();
  const lastDay = addDays(today, BOOKING_WINDOW_DAYS);

  const set = (field, value) => {
    setAnswers(current => changeAnswer(current, field, value));
    setTouched(current => ({ ...current, [field]: true }));
    form.clearServerError(field);
    setAlert(null);
  };
  const input = field => ({ id: fieldId(field), value: values[field], error: form.errors[field], onChange: event => set(field, event.target.value) });

  const upgrade = values.serviceType === 'upgrade';
  const upgradeOnly = upgrade && !values.deviceType; // arrived from the hardware upgrades page
  const devices = upgradeOnly ? DEVICE_TYPES.filter(type => serviceTypesFor(type.value).some(item => item.value === 'upgrade')) : DEVICE_TYPES;
  const services = values.deviceType ? serviceTypesFor(values.deviceType) : [];
  const deviceList = useAsyncData(loadDevices, []);
  const brands = getDevices(values.deviceType); // empty while loading: “My brand isn’t listed” always works
  const models = brands.find(item => item.value === values.brand)?.models || [];
  const otherModel = values.brand === OTHER || values.model === OTHER;

  async function submit(event) {
    event.preventDefault();
    if (sending.current || !form.validateAll()) return;
    sending.current = true;
    setBusy(true);
    try {
      const result = await submitRepairRequest(values, { attachments: files, customerId: user?.id || null });
      saveRepairConfirmation(toRepairConfirmation(result));
      navigate(pathOf(repairRequestedHref(result.reference)), { replace: true });
    } catch (error) {
      if (Object.keys(error.fields || {}).some(field => FIELD_ORDER.includes(field))) form.showServerErrors(error.fields);
      setAlert(error.fields?.attachments || error.message || 'We couldn’t send your request. Try again.');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="cr-page cr-page--form">
      <Container>
        <Breadcrumbs items={crumbs('Request a service')} />
        <header className="cr-form-head">
          <h1 className="zd-h1" id="page-title" tabIndex={-1}>Request a repair or upgrade</h1>
          <p className="zd-lead">Tell us about the device, the problem and when you’d like to bring it in.</p>
        </header>

        <div className="cr-form-layout">
          <form className="cr-form" noValidate onSubmit={submit}>
            <PreviewNote><p><strong>Preview:</strong> the request is simulated. Nothing is sent to ZEEDAT, and photos stay on your device.</p></PreviewNote>
            <ErrorSummary ref={form.summaryRef} labels={LABELS} errors={Object.fromEntries(Object.entries(form.errors).map(([field, message]) => [fieldId(field), message]))} />
            {alert && <p className="ac-alert" role="alert">{alert}</p>}

            <section className="cr-panel" aria-labelledby="book-device">
              <h2 className="cr-panel__title" id="book-device">Device</h2>
              <div id={fieldId('deviceType')} className="cr-choices" tabIndex={-1}>
                <ChoiceGroup legend={upgradeOnly ? 'Which device do you want to upgrade?' : 'What type of device is it?'} name="deviceType" value={values.deviceType}
                  options={devices} error={form.errors.deviceType} onChange={value => set('deviceType', value)} />
                {upgradeOnly && <button type="button" className="ac-link-button" onClick={() => set('serviceType', 'repair')}>I need a repair instead</button>}
              </div>
              {values.deviceType && (
                <>
                  {services.length > 1 && (
                    <div id={fieldId('serviceType')} className="cr-choices" tabIndex={-1}>
                      <ChoiceGroup legend="What do you need?" name="serviceType" value={values.serviceType} options={services} error={form.errors.serviceType}
                        onChange={value => set('serviceType', value)} />
                    </div>
                  )}
                  {deviceList.status === 'error' && <p className="cr-panel__text" role="status">The list of brands didn’t load. Choose “My brand isn’t listed” and type it, or <button type="button" className="ac-link-button" onClick={deviceList.reload}>try again</button>.</p>}
                  <div className="cr-row">
                    <Select {...input('brand')} label="Brand" placeholder="Choose a brand"
                      options={[...brands.map(({ value, label }) => ({ value, label })), { value: OTHER, label: 'My brand isn’t listed' }]} />
                    {values.brand === OTHER
                      ? <TextField {...input('otherBrand')} label="Brand name" maxLength={60} />
                      : <Select {...input('model')} label="Model" placeholder={values.brand ? 'Choose a model' : 'Choose a brand first'} disabled={!values.brand}
                        options={values.brand ? [...models, { value: OTHER, label: 'My model isn’t listed' }] : []} />}
                  </div>
                  {otherModel && <TextField {...input('otherModel')} label="Model name or number" maxLength={80} hint="If you don’t know it, write “Not sure”." />}
                </>
              )}
            </section>

            <section className="cr-panel" aria-labelledby="book-problem">
              <h2 className="cr-panel__title" id="book-problem">{upgrade ? 'Upgrade' : 'Problem'}</h2>
              <Select {...input('topic')} label={upgrade ? 'What would you like to upgrade?' : 'What is the problem with?'} disabled={!values.deviceType}
                placeholder={values.deviceType ? 'Choose one' : 'Choose a device type first'} options={topicsFor(values.serviceType, values.deviceType)} />
              <TextArea {...input('description')} rows={5} maxLength={DESCRIPTION_MAX} label={upgrade ? 'What do you want it to do better?' : 'Describe the problem'}
                hint={`${upgrade ? 'Include current parts if you know them.' : 'When did it start, and what happens?'} Don’t include passwords or PINs. ${values.description.length} of ${DESCRIPTION_MAX} characters.`} />
              <ImageAttachments files={files} onChange={setFiles} />
            </section>

            <section className="cr-panel" aria-labelledby="book-date">
              <h2 className="cr-panel__title" id="book-date">Appointment request</h2>
              <p className="cr-panel__text">Opening days, hours and the service location are to be confirmed, so this is a request and not a booked time.</p>
              <div className="cr-row">
                <TextField {...input('date')} type="date" label="Preferred date" min={today} max={lastDay} />
                <TextField {...input('alternativeDate')} type="date" label="Second choice" optional min={today} max={lastDay} />
              </div>
              <Select {...input('time')} label="Time of day" options={TIME_PREFERENCES} />
            </section>

            <section className="cr-panel" aria-labelledby="book-contact">
              <h2 className="cr-panel__title" id="book-contact">Your contact details</h2>
              {user
                ? <p className="cr-panel__text">Signed in as <strong>{displayName(user)}</strong>. This request will appear in your service history.</p>
                : (
                  <p className="cr-panel__text">
                    <a className="zd-link" href={signInHref(pathOf(repairBookingHref({ device: values.deviceType, service: values.serviceType })))}>Sign in</a> first
                    to keep this request in your service history. Answers on this page aren’t saved.
                  </p>
                )}
              <TextField {...input('name')} label="Full name" autoComplete="name" maxLength={80} />
              <div className="cr-row">
                <TextField {...input('phone')} label="Phone number" type="tel" inputMode="tel" autoComplete="tel" hint="Sri Lankan number, e.g. 077 123 4567." />
                <TextField {...input('email')} label="Email" type="email" inputMode="email" autoComplete="email" />
              </div>
              <p className="cr-panel__text">You’ll use one of these with your reference number to track the request.</p>
            </section>

            <Button type="submit" size="lg" loading={busy}>Send request</Button>
          </form>

          <aside className="cr-aside" aria-labelledby="book-next">
            <h2 className="cr-panel__title" id="book-next">After you send it</h2>
            <CareWorkflow compact />
            <p className="cr-panel__text">Pricing and turnaround times are to be confirmed.</p>
            <CareSupport />
          </aside>
        </div>
      </Container>
    </div>
  );
}

/* ---------- Request received ---------- */

/** #/repairs/requested/:reference, from this tab's minimal copy. */
export function RepairRequestedPage() {
  const { reference } = useParams();
  const request = loadRepairConfirmation(reference);
  const signedIn = useAuthStore(state => state.status === 'signed-in');
  usePageTitle(request ? 'Request received' : 'Repair request');

  async function copy() {
    try {
      await navigator.clipboard.writeText(reference);
      toast.success('Reference number copied');
    } catch {
      toast.error('Couldn’t copy the reference', { message: 'Select the number and copy it instead.' });
    }
  }

  if (!request) {
    return (
      <div className="cr-page cr-page--form">
        <Container>
          <h1 className="zd-h1" id="page-title" tabIndex={-1}>Repair request</h1>
          <EmptyState icon={<Info size={28} />} title="We can’t show this request here" actions={<Button href={repairTrackingHref()}>Track a repair</Button>}>
            Confirmations are only kept in the browser tab where the request was sent. Use your reference number to check its status.
          </EmptyState>
        </Container>
      </div>
    );
  }

  return (
    <div className="cr-page cr-page--form">
      <Container>
        <Breadcrumbs items={crumbs('Request received')} />
        <header className="cr-form-head">
          <h1 className="zd-h1" id="page-title" tabIndex={-1}>Request received</h1>
        </header>
        <div className="cr-form-layout">
          <div className="cr-form">
            <div className="cr-reference zd-tone-dark">
              <p>Repair reference number</p>
              <p className="cr-reference__value">{reference}</p>
              <Button variant="outline" size="sm" onClick={copy} iconStart={<Copy size={16} aria-hidden="true" />}>Copy number</Button>
            </div>
            <PreviewNote><p><strong>Preview:</strong> nothing was sent to ZEEDAT. You can track this sample request until the page is reloaded.</p></PreviewNote>
            <dl className="cr-facts">
              <div><dt>Device</dt><dd>{request.device}</dd></div>
              <div><dt>Service</dt><dd>{request.serviceLabel}: {request.topicLabel}</dd></div>
              <div><dt>Requested appointment</dt><dd>{appointmentText(request.appointment)}. Not confirmed yet.</dd></div>
              <div><dt>Photos</dt><dd>{request.attachmentCount ? (SAMPLE_MODE ? `${request.attachmentCount} selected, not uploaded in this preview` : `${request.attachmentCount} sent`) : 'None'}</dd></div>
              <div><dt>Received</dt><dd>{formatDateTime(request.createdAt)}</dd></div>
            </dl>
            <div className="cr-actions">
              <Button href={repairTrackingHref(reference)}>Track this request</Button>
              {signedIn
                ? <Button href={accountHref('repairs')} variant="outline">Service history</Button>
                : <Button href={repairsHref()} variant="outline">Back to ZEEDAT Care</Button>}
            </div>
          </div>
          <aside className="cr-aside" aria-labelledby="requested-next">
            <h2 className="cr-panel__title" id="requested-next">What happens next</h2>
            <CareWorkflow compact />
            <CareSupport reference={reference} />
          </aside>
        </div>
      </Container>
    </div>
  );
}

/* ---------- Tracking ---------- */

/** #/repairs/track?reference=. The phone number or email is never put in the URL. */
export function RepairTrackingPage() {
  usePageTitle('Track a repair');
  const [params] = useSearchParams();
  const [values, setValues] = useState({ reference: params.get('reference') || '', contact: '' });
  const [repair, setRepair] = useState(null);
  const [alert, setAlert] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useFormValidation(() => validateTracking(values));
  const resultRef = useRef(null);
  const set = (field, value) => { setValues(current => ({ ...current, [field]: value })); setAlert(null); };

  async function submit(event) {
    event.preventDefault();
    setRepair(null);
    setAlert(null);
    if (busy || !form.validateAll()) return;
    setBusy(true);
    try {
      setRepair(await trackRepair(values));
      requestAnimationFrame(() => resultRef.current?.focus());
    } catch (error) {
      setAlert(error.message || 'We couldn’t check the status. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="cr-page cr-page--form">
      <Container>
        <Breadcrumbs items={crumbs('Track a repair')} />
        <header className="cr-form-head">
          <h1 className="zd-h1" id="page-title" tabIndex={-1}>Track a repair</h1>
          <p className="zd-lead">Enter your reference number and the phone number or email on the request.</p>
        </header>
        <div className="cr-track">
          <form className="cr-panel" noValidate onSubmit={submit}>
            <ErrorSummary ref={form.summaryRef} labels={{ 'track-reference': 'Reference', 'track-contact': 'Contact' }}
              errors={Object.fromEntries(Object.entries(form.errors).map(([field, message]) => [`track-${field}`, message]))} />
            {alert && <p className="ac-alert" role="alert">{alert}</p>}
            <TextField id="track-reference" label="Repair reference number" value={values.reference} error={form.errors.reference} autoComplete="off" autoCapitalize="characters"
              spellCheck={false} maxLength={40} onChange={event => set('reference', event.target.value)} />
            <TextField id="track-contact" label="Phone number or email" value={values.contact} error={form.errors.contact} autoComplete="off" maxLength={254}
              onChange={event => set('contact', event.target.value)} />
            <Button type="submit" block loading={busy}>Check status</Button>
            {SAMPLE_MODE && <PreviewNote><p><strong>Preview:</strong> try <code>{SAMPLE_REPAIRS[0].reference}</code> with <code>{SAMPLE_REPAIR_CONTACT.email}</code>.</p></PreviewNote>}
          </form>
          {repair ? (
            <section className="cr-panel cr-track__result" aria-labelledby="track-result">
              <div className="ac-card__head">
                <div>
                  <h2 className="cr-panel__title" id="track-result" ref={resultRef} tabIndex={-1}>{repair.device}</h2>
                  <p className="cr-panel__text">{repair.reference}</p>
                </div>
                <StatusBadge status={repair.status} label={repair.statusLabel} />
              </div>
              <RepairDetails repair={repair} />
              <CareSupport reference={repair.reference} />
            </section>
          ) : (
            <section className="cr-track__help" aria-labelledby="track-help">
              <h2 className="cr-panel__title" id="track-help">The seven stages</h2>
              <CareWorkflow compact />
              <p className="cr-panel__text">Signed-in customers can also see their requests in <a className="zd-link" href={accountHref('repairs')}>service history</a>.</p>
            </section>
          )}
        </div>
      </Container>
    </div>
  );
}
