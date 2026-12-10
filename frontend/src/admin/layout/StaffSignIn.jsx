import { useEffect, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { Button, Modal, PasswordField, TextField } from '../../components/ui/index.js';
import useFormValidation from '../../hooks/useFormValidation.js';
import { useAdminStore } from '../../store/adminStore.js';
import { accountHref, homeHref } from '../../utils/routes.js';
import { rules, validate } from '../../utils/validation.js';

/** Email and password for staff. The server decides who may enter and limits the attempts. */
function StaffSignInForm({ email = '' }) {
  const signIn = useAdminStore(state => state.signIn);
  const [values, setValues] = useState({ email, password: '' });
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useFormValidation(() => validate({ email: [rules.email()], password: [rules.required('your password')] }, values));
  const field = name => ({
    id: `staff-${name}`, value: values[name], error: form.errors[name],
    onChange: event => { setValues(current => ({ ...current, [name]: event.target.value })); form.clearServerError(name); setFailure(null); },
  });

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!form.validateAll()) {
      requestAnimationFrame(() => document.querySelector('#staff-email[aria-invalid="true"], #staff-password[aria-invalid="true"]')?.focus());
      return;
    }
    setBusy(true);
    try {
      await signIn({ email: values.email.trim(), password: values.password });
    } catch (error) {
      setValues(current => ({ ...current, password: '' })); // never keep a rejected password on screen
      setFailure(error.message);
      setBusy(false);
      requestAnimationFrame(() => document.getElementById('staff-password')?.focus());
    }
  }

  return (
    <form className="ad-form" noValidate onSubmit={submit}>
      {failure && <p className="ad-failure" role="alert"><CircleAlert size={16} aria-hidden="true" />{failure}</p>}
      <TextField label="Email" type="email" inputMode="email" autoComplete="username" {...field('email')} />
      <PasswordField label="Password" autoComplete="current-password" {...field('password')} />
      <Button type="submit" block loading={busy}>Sign in</Button>
      <p><a className="ad-link" href={accountHref('forgot-password')}>Set or reset your password</a></p>
    </form>
  );
}

/** Full page, shown when nobody is signed in to the admin. */
export default function StaffSignIn() {
  useEffect(() => { document.title = 'Sign in | ZEEDAT Admin'; }, []);
  return (
    <div className="ad-signin">
      <header className="ad-signin__brand zd-tone-dark"><img src="/logo/zeedat-original.png" alt="ZEEDAT" width="2048" height="2048" /></header>
      <main className="ad-signin__main">
        <h1 className="ad-page__title">Staff sign-in</h1>
        <p className="ad-muted">For ZEEDAT staff accounts only.</p>
        <StaffSignInForm />
        <p className="ad-signin__foot"><a className="ad-link" href={homeHref()}>Go to the store</a></p>
      </main>
    </div>
  );
}

/** Shown over the open page when the session ends, so unsaved work is kept. Closing it leaves the admin. */
export function SessionEndedDialog() {
  const expired = useAdminStore(state => state.expired);
  const email = useAdminStore(state => state.session?.user.email);
  const leave = useAdminStore(state => state.leave);
  return (
    <Modal open={expired} onClose={leave} size="sm" title="Sign in again" closeLabel="Close and leave the admin" description="Your session has ended. What you were working on is still on this page.">
      <StaffSignInForm email={email} />
    </Modal>
  );
}
