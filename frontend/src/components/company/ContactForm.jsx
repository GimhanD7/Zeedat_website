import { useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { Button, ErrorSummary, Select, TextArea, TextField } from '../ui/index.js';
import useFormValidation from '../../hooks/useFormValidation.js';
import { CONTACT_CONNECTED, CONTACT_TOPICS, MESSAGE_MAX, emptyMessage, findTopic, submitMessage, validateMessage } from '../../services/contactService.js';
import { displayName, useAuthStore } from '../../store/authStore.js';
import { hrefFor, infoHref } from '../../utils/routes.js';

const FIELDS = ['topic', 'reference', 'name', 'email', 'phone', 'message'];

/**
 * Message form for the contact and support pages. `topic` preselects the
 * subject. Not connected yet: after a valid submit it says plainly that the
 * message was not sent, and keeps the text so it can be copied.
 */
export default function ContactForm({ topic, idPrefix = 'contact' }) {
  const user = useAuthStore(state => state.user);
  const [answers, setAnswers] = useState(() => emptyMessage(topic));
  const [touched, setTouched] = useState({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const resultRef = useRef(null);

  // A signed-in customer's details fill in until they type their own.
  const account = { name: displayName(user), email: user?.email || '', phone: user?.phone || '' };
  const values = { ...answers, ...Object.fromEntries(Object.entries(account).map(([field, value]) => [field, touched[field] ? answers[field] : value])) };
  const form = useFormValidation(() => validateMessage(values));
  const chosen = findTopic(values.topic);

  const id = field => `${idPrefix}-${field}`;
  const input = field => ({
    id: id(field), value: values[field], error: form.errors[field],
    onChange: event => { setAnswers(current => ({ ...current, [field]: event.target.value })); setTouched(current => ({ ...current, [field]: true })); setResult(null); },
  });

  async function submit(event) {
    event.preventDefault();
    if (busy || !form.validateAll()) return;
    setBusy(true);
    try {
      await submitMessage(values);
      setResult({ title: 'Your message was not sent', text: 'The form is complete, but messages aren’t delivered to ZEEDAT yet. Your text is still below if you want to copy it.' });
    } catch (error) {
      setResult({ title: 'We couldn’t send your message', text: error.message || 'Try again.' });
    } finally {
      setBusy(false);
      requestAnimationFrame(() => resultRef.current?.focus());
    }
  }

  return (
    <form className="co-form" noValidate onSubmit={submit}>
      {!CONTACT_CONNECTED && !result && <p className="co-note"><Info size={16} aria-hidden="true" />This form isn’t open yet: messages aren’t delivered.</p>}
      {result && (
        <div className="co-result" ref={resultRef} tabIndex={-1} role="status">
          <p><strong>{result.title}</strong></p>
          <p>{result.text}</p>
        </div>
      )}
      <ErrorSummary ref={form.summaryRef} labels={Object.fromEntries(FIELDS.map(field => [id(field), field]))}
        errors={Object.fromEntries(Object.entries(form.errors).map(([field, message]) => [id(field), message]))} />
      <Select {...input('topic')} label="What is your message about?" placeholder="Choose a topic" options={CONTACT_TOPICS.map(({ value, label }) => ({ value, label }))} />
      {chosen?.tip && <p className="co-tip">{chosen.tip.text} <a className="zd-link" href={hrefFor(chosen.tip.link)}>{chosen.tip.label}</a>.</p>}
      {chosen?.reference && <TextField {...input('reference')} label="Order or repair reference" optional maxLength={40} autoComplete="off" spellCheck={false} />}
      <TextField {...input('name')} label="Full name" autoComplete="name" maxLength={80} />
      <div className="co-form__row">
        <TextField {...input('email')} label="Email" type="email" inputMode="email" autoComplete="email" />
        <TextField {...input('phone')} label="Phone number" optional type="tel" inputMode="tel" autoComplete="tel" hint="Sri Lankan number, e.g. 077 123 4567." />
      </div>
      <TextArea {...input('message')} label="Message" rows={6} maxLength={MESSAGE_MAX}
        hint={`Don’t include passwords or card details. ${values.message.length} of ${MESSAGE_MAX} characters.`} />
      <p className="co-muted">How messages are handled will be set out in the <a className="zd-link" href={infoHref('privacy')}>privacy policy</a>.</p>
      <Button type="submit" size="lg" loading={busy}>Send message</Button>
    </form>
  );
}
