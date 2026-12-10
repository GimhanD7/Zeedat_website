import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { CircleCheck, Info, MailCheck } from 'lucide-react';
import { Button, Checkbox, EmptyState, ErrorState, ErrorSummary, PasswordField, TextField } from '../../components/ui/index.js';
import { AuthCard } from '../../components/account/AccountShell.jsx';
import { PasswordChecklist as Checklist } from '../../components/account/AccountParts.jsx';
import useFormValidation from '../../hooks/useFormValidation.js';
import { useAuthStore } from '../../store/authStore.js';
import { toast } from '../../store/toastStore.js';
import { checkResetToken, isMockAccountBackend, requestPasswordReset, resetPassword } from '../../services/accountService.js';
import { PREVIEW_ACCOUNT } from '../../mocks/accountData.js';
import { rules, validate } from '../../utils/validation.js';
import { accountHref, infoHref, safeNextPath } from '../../utils/routes.js';
import '../../styles/account.css';

/** Banner for messages that are not tied to one field (wrong password, lockout, network). */
function FormAlert({ message }) {
  if (!message) return null;
  return <p className="ac-alert" role="alert">{message}</p>;
}

function PreviewNote({ children }) {
  if (!isMockAccountBackend) return null;
  return <div className="ac-preview" role="note"><Info size={16} aria-hidden="true" /><div>{children}</div></div>;
}

/* ---------- Sign in ---------- */

export function SignInPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNextPath(params.get('next'));
  const [values, setValues] = useState({ email: '', password: '', remember: false });
  const [alert, setAlert] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useFormValidation(() => validate({
    email: [rules.email()],
    password: [rules.required('your password')],
  }, values));
  const set = (field, value) => { setValues(current => ({ ...current, [field]: value })); form.clearServerError(field); setAlert(null); };

  async function submit(event) {
    event.preventDefault();
    if (!form.validateAll()) return;
    setBusy(true);
    try {
      const user = await useAuthStore.getState().signIn({ email: values.email.trim(), password: values.password, remember: values.remember });
      toast.success(`Welcome back, ${user.firstName}`);
      navigate(next, { replace: true });
    } catch (error) {
      setValues(current => ({ ...current, password: '' })); // never keep a rejected password on screen
      setAlert(error.message || 'We couldn’t sign you in. Try again.');
      requestAnimationFrame(() => document.getElementById('signin-password')?.focus());
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Sign in" description="Track orders and repairs, and use your saved addresses at checkout."
      footer={<p>New to ZEEDAT? <Link to={`/account/register${next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></p>}>
      {isMockAccountBackend && <PreviewNote>
        <p><strong>Preview sign-in.</strong> Use the sample account <code>{PREVIEW_ACCOUNT.email}</code> with password <code>{PREVIEW_ACCOUNT.password}</code>. Nothing is sent to a server.</p>
      </PreviewNote>}
      <form className="ac-form" noValidate onSubmit={submit}>
        <ErrorSummary ref={form.summaryRef} errors={{ ...(form.errors.email && { 'signin-email': form.errors.email }), ...(form.errors.password && { 'signin-password': form.errors.password }) }}
          labels={{ 'signin-email': 'Email', 'signin-password': 'Password' }} />
        <FormAlert message={alert} />
        <TextField id="signin-email" label="Email" type="email" autoComplete="username" inputMode="email" value={values.email} error={form.errors.email}
          onChange={event => set('email', event.target.value)} />
        <PasswordField id="signin-password" label="Password" autoComplete="current-password" value={values.password} error={form.errors.password}
          onChange={event => set('password', event.target.value)} />
        <div className="ac-form__inline">
          <Checkbox label="Keep me signed in on this device" checked={values.remember} onChange={event => set('remember', event.target.checked)} />
          <Link className="ac-link" to="/account/forgot-password">Forgot password?</Link>
        </div>
        <Button type="submit" size="lg" block loading={busy}>Sign in</Button>
      </form>
    </AuthCard>
  );
}

/* ---------- Register ---------- */

const REGISTER_IDS = { firstName: 'reg-first', lastName: 'reg-last', email: 'reg-email', phone: 'reg-phone', password: 'reg-password', confirm: 'reg-confirm', terms: 'reg-terms' };
const REGISTER_LABELS = { 'reg-first': 'First name', 'reg-last': 'Last name', 'reg-email': 'Email', 'reg-phone': 'Mobile number', 'reg-password': 'Password', 'reg-confirm': 'Confirm password', 'reg-terms': 'Terms' };

export function RegisterPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNextPath(params.get('next'));
  const [values, setValues] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '', confirm: '', terms: false, marketingEmails: false });
  const [alert, setAlert] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useFormValidation(() => validate({
    firstName: [rules.name('your first name')],
    lastName: [rules.name('your last name')],
    email: [rules.email()],
    phone: [value => (String(value ?? '').trim() ? rules.phone()(value) : null)],
    password: [rules.newPassword()],
    confirm: [rules.required('the password again'), rules.matches('password', 'The passwords don’t match. Type the same password twice.')],
    terms: [rules.checked('Confirm that you accept the terms to create an account.')],
  }, values));
  const set = (field, value) => { setValues(current => ({ ...current, [field]: value })); form.clearServerError(field); setAlert(null); };
  const summary = Object.fromEntries(Object.entries(form.errors).map(([field, message]) => [REGISTER_IDS[field] || field, message]));

  async function submit(event) {
    event.preventDefault();
    if (!form.validateAll()) return;
    setBusy(true);
    try {
      const { confirm, terms, ...details } = values;
      const user = await useAuthStore.getState().register({ ...details, email: details.email.trim() });
      toast.success(`Welcome to ZEEDAT, ${user.firstName}`, { message: 'Your account is ready.' });
      navigate(next, { replace: true });
    } catch (error) {
      if (Object.keys(error.fields || {}).length) form.showServerErrors(error.fields);
      else setAlert(error.message || 'We couldn’t create your account. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Create an account" description="Faster checkout, order tracking and repair updates in one place."
      footer={<p>Already have an account? <Link to={`/account/sign-in${next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link></p>}>
      <PreviewNote><p><strong>Preview:</strong> accounts created here exist only until the page is reloaded.</p></PreviewNote>
      <form className="ac-form" noValidate onSubmit={submit}>
        <ErrorSummary ref={form.summaryRef} errors={summary} labels={REGISTER_LABELS} />
        <FormAlert message={alert} />
        <div className="ac-form__row">
          <TextField id={REGISTER_IDS.firstName} label="First name" autoComplete="given-name" value={values.firstName} error={form.errors.firstName} maxLength={80} onChange={event => set('firstName', event.target.value)} />
          <TextField id={REGISTER_IDS.lastName} label="Last name" autoComplete="family-name" value={values.lastName} error={form.errors.lastName} maxLength={80} onChange={event => set('lastName', event.target.value)} />
        </div>
        <TextField id={REGISTER_IDS.email} label="Email" type="email" autoComplete="email" inputMode="email" value={values.email} error={form.errors.email} onChange={event => set('email', event.target.value)} />
        <TextField id={REGISTER_IDS.phone} label="Mobile number" optional type="tel" autoComplete="tel" inputMode="tel" value={values.phone} error={form.errors.phone}
          hint="For order and repair updates. Sri Lankan number, e.g. 077 123 4567." onChange={event => set('phone', event.target.value)} />
        <PasswordField id={REGISTER_IDS.password} label="Password" autoComplete="new-password" value={values.password} error={form.errors.password}
          aria-describedby="reg-password-rules" onChange={event => set('password', event.target.value)} />
        <Checklist id="reg-password-rules" password={values.password} />
        <PasswordField id={REGISTER_IDS.confirm} label="Confirm password" autoComplete="new-password" value={values.confirm} error={form.errors.confirm} onChange={event => set('confirm', event.target.value)} />
        <div className="ac-consent">
          <Checkbox id={REGISTER_IDS.terms} checked={values.terms} onChange={event => set('terms', event.target.checked)} aria-invalid={form.errors.terms ? true : undefined}
            label={<>I accept the <a href={infoHref('terms')} target="_blank" rel="noreferrer">terms and conditions</a> and <a href={infoHref('privacy')} target="_blank" rel="noreferrer">privacy policy</a> (to be confirmed)</>} />
          {form.errors.terms && <p className="zd-error">{form.errors.terms}</p>}
          <Checkbox label="Email me about new arrivals and offers (optional)" checked={values.marketingEmails} onChange={event => set('marketingEmails', event.target.checked)} />
        </div>
        <Button type="submit" size="lg" block loading={busy}>Create account</Button>
      </form>
    </AuthCard>
  );
}

/* ---------- Forgot password ---------- */

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(null); // { email, previewToken }
  const [alert, setAlert] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useFormValidation(() => validate({ email: [rules.email()] }, { email }));

  async function submit(event) {
    event.preventDefault();
    if (!form.validateAll()) return;
    setBusy(true);
    try {
      const result = await requestPasswordReset({ email: email.trim() });
      setSent({ email: email.trim(), previewToken: result.previewToken || null });
      requestAnimationFrame(() => document.getElementById('reset-sent')?.focus());
    } catch (error) {
      setAlert(error.message || 'We couldn’t send the link. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <AuthCard title="Check your email" footer={<p><Link to="/account/sign-in">Back to sign in</Link></p>}>
        <div className="ac-done" id="reset-sent" tabIndex={-1} role="status">
          <MailCheck size={28} aria-hidden="true" />
          <p>If an account uses <strong>{sent.email}</strong>, we’ve sent a link to reset the password. The link works once and expires after 30 minutes.</p>
          <p className="ac-muted">Didn’t get it? Check your spam folder, or <button type="button" className="ac-link-button" onClick={() => setSent(null)}>try another email</button>.</p>
        </div>
        <PreviewNote>
          {sent.previewToken
            ? <p><strong>Preview:</strong> no email is sent. <Link to={`/account/reset-password?token=${encodeURIComponent(sent.previewToken)}`}>Open the reset link</Link>.</p>
            : <p><strong>Preview:</strong> no account uses this email, so no link was created. The message above is the same either way, so nobody can find out which emails have accounts.</p>}
        </PreviewNote>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Reset your password" description="Enter the email you use for ZEEDAT and we’ll send you a link to choose a new password."
      footer={<p>Remembered it? <Link to="/account/sign-in">Sign in</Link></p>}>
      <form className="ac-form" noValidate onSubmit={submit}>
        <ErrorSummary ref={form.summaryRef} errors={form.errors.email ? { 'forgot-email': form.errors.email } : {}} labels={{ 'forgot-email': 'Email' }} />
        <FormAlert message={alert} />
        <TextField id="forgot-email" label="Email" type="email" autoComplete="email" inputMode="email" value={email} error={form.errors.email}
          onChange={event => { setEmail(event.target.value); setAlert(null); }} />
        <Button type="submit" size="lg" block loading={busy}>Send reset link</Button>
      </form>
    </AuthCard>
  );
}

/* ---------- Reset password ---------- */

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [tokenState, setTokenState] = useState('checking'); // checking | valid | invalid | failed (not connected)
  const [values, setValues] = useState({ password: '', confirm: '' });
  const [alert, setAlert] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useFormValidation(() => validate({
    password: [rules.newPassword()],
    confirm: [rules.required('the password again'), rules.matches('password', 'The passwords don’t match. Type the same password twice.')],
  }, values));

  useEffect(() => {
    let live = true;
    if (!token) { setTokenState('invalid'); return undefined; }
    checkResetToken(token).then(result => { if (live) setTokenState(result.valid ? 'valid' : 'invalid'); }, () => { if (live) setTokenState('failed'); });
    return () => { live = false; };
  }, [token]);

  async function submit(event) {
    event.preventDefault();
    if (!form.validateAll()) return;
    setBusy(true);
    try {
      await resetPassword({ token, password: values.password });
      useAuthStore.getState().expire();
      toast.success('Password changed', { message: 'Sign in with your new password.' });
      navigate('/account/sign-in', { replace: true });
    } catch (error) {
      if (error.code === 'invalid-token') setTokenState('invalid');
      else setAlert(error.message || 'We couldn’t change your password. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (tokenState === 'checking') {
    return <AuthCard title="Choose a new password"><p className="ac-muted" role="status">Checking your reset link…</p></AuthCard>;
  }
  if (tokenState === 'failed') {
    return (
      <AuthCard title="Choose a new password">
        <ErrorState title="We couldn’t check your link" headingLevel={2} actions={<Button onClick={() => window.location.reload()}>Try again</Button>}>Your link may still work. Check your connection and try again.</ErrorState>
      </AuthCard>
    );
  }
  if (tokenState === 'invalid') {
    return (
      <AuthCard title="This link has expired">
        <EmptyState icon={<Info size={28} />} compact headingLevel={2} title="Request a new reset link"
          actions={<Button href={accountHref('forgot-password')}>Send a new link</Button>}>
          Reset links work once and expire after 30 minutes.
        </EmptyState>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Choose a new password" description="After this, you’ll be signed out everywhere and can sign in with the new password.">
      <form className="ac-form" noValidate onSubmit={submit}>
        <ErrorSummary ref={form.summaryRef} errors={Object.fromEntries(Object.entries(form.errors).map(([field, message]) => [`reset-${field}`, message]))}
          labels={{ 'reset-password': 'New password', 'reset-confirm': 'Confirm password' }} />
        <FormAlert message={alert} />
        <PasswordField id="reset-password" label="New password" autoComplete="new-password" value={values.password} error={form.errors.password}
          onChange={event => setValues(current => ({ ...current, password: event.target.value }))} />
        <Checklist password={values.password} />
        <PasswordField id="reset-confirm" label="Confirm new password" autoComplete="new-password" value={values.confirm} error={form.errors.confirm}
          onChange={event => setValues(current => ({ ...current, confirm: event.target.value }))} />
        <Button type="submit" size="lg" block loading={busy} iconStart={<CircleCheck size={18} aria-hidden="true" />}>Save new password</Button>
      </form>
    </AuthCard>
  );
}
