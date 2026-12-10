import { useState } from 'react';
import { Mail } from 'lucide-react';
import { Button, Container, Eyebrow, TextField } from '../ui/index.js';
import { subscribeToNewsletter, NEWSLETTER_CONNECTED } from '../../services/newsletterService.js';
import { emailError } from '../../utils/email.js';
import { HomeSection, withAccent } from './shared.jsx';

/**
 * Newsletter sign-up UI. The service is not connected yet: it validates the
 * address, stores nothing and the result message says so.
 */
export default function Newsletter({ id, tone = 'dark', eyebrow, title, accent, text }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | submitting | done

  async function onSubmit(event) {
    event.preventDefault();
    const problem = emailError(email);
    setError(problem);
    if (problem) { event.currentTarget.querySelector('input')?.focus(); return; }
    setStatus('submitting');
    try {
      await subscribeToNewsletter(email);
      setStatus('done');
    } catch (failure) {
      setError(failure.message);
      setStatus('idle');
    }
  }

  return (
    <HomeSection id={id} tone={tone} className="hp-newsletter">
      <Container className="hp-newsletter__layout">
        <div className="hp-newsletter__copy">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className="zd-h1" id={`${id}-title`}>{withAccent(title, accent)}</h2>
          <p className="zd-lead">{text}</p>
        </div>
        <form className="hp-newsletter__form" onSubmit={onSubmit} noValidate aria-describedby={`${id}-note`}>
          <TextField label="Email address" type="email" name="email" autoComplete="email" inputMode="email"
            value={email} error={error} disabled={status === 'submitting'}
            onChange={event => { setEmail(event.target.value); if (error) setError(null); if (status === 'done') setStatus('idle'); }} />
          <Button type="submit" size="lg" loading={status === 'submitting'} iconStart={<Mail size={18} aria-hidden="true" />}>Notify me</Button>
          <p className="hp-newsletter__note zd-caption" id={`${id}-note`}>
            {NEWSLETTER_CONNECTED ? 'You can unsubscribe at any time.' : 'Sign-up isn’t open yet. No email addresses are stored.'}
          </p>
          <p className="hp-newsletter__result" role="status">
            {status === 'done' && 'Thanks. Sign-up isn’t open yet, so your email address was not saved. Please check back after launch.'}
          </p>
        </form>
      </Container>
    </HomeSection>
  );
}
