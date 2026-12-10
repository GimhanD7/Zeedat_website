/*
 * Contact form boundary (Module 10). NOT CONNECTED: submitMessage checks the
 * message and then says it was not sent, so nobody believes ZEEDAT received
 * it. Backend contract (docs/company-support.md): POST /api/contact with a
 * CSRF token, rate limiting and its own validation.
 */
import { normalizeSriLankanPhone } from '../config/sriLanka.js';
import { hasErrors, rules, validate } from '../utils/validation.js';

export const CONTACT_CONNECTED = false;
export const MESSAGE_MIN = 20;
export const MESSAGE_MAX = 2000;
const DELAY_MS = 400;

/** `reference: true` asks for an order or repair number. `tip` points to a faster route. */
export const CONTACT_TOPICS = [
  { value: 'product', label: 'A product' },
  { value: 'order', label: 'An order', reference: true, tip: { text: 'Signed-in customers can follow orders in', label: 'My orders', link: { route: 'account', section: 'orders' } } },
  { value: 'delivery', label: 'Delivery or store pickup', reference: true },
  { value: 'return', label: 'A return or refund', reference: true },
  { value: 'warranty', label: 'A warranty question', reference: true },
  { value: 'repair', label: 'A repair or upgrade', reference: true, tip: { text: 'To book, or to check a request, use', label: 'ZEEDAT Care', link: { route: 'repairs' } } },
  { value: 'privacy', label: 'Privacy or my data' },
  { value: 'other', label: 'Something else' },
];

export const findTopic = value => CONTACT_TOPICS.find(topic => topic.value === value) || null;
export const emptyMessage = (topic = '') => ({ topic: findTopic(topic) ? topic : '', name: '', email: '', phone: '', reference: '', message: '' });
const clean = value => String(value ?? '').trim();

export function validateMessage(values) {
  return validate({
    topic: [value => (findTopic(value) ? null : 'Choose what your message is about.')],
    name: [rules.name('your full name')],
    email: [rules.email()],
    phone: [value => (clean(value) ? rules.phone()(value) : null)],
    reference: [value => (findTopic(values.topic)?.reference && clean(value) && !/^[A-Za-z0-9-]{4,40}$/.test(clean(value)) ? 'Use the letters, numbers and dashes of your order or repair reference.' : null)],
    message: [value => {
      const { length } = clean(value);
      if (!length) return 'Write your message.';
      if (length < MESSAGE_MIN) return `Add a little more detail (at least ${MESSAGE_MIN} characters).`;
      return length > MESSAGE_MAX ? `Use ${MESSAGE_MAX} characters or fewer.` : null;
    }],
  }, values);
}

/** The future POST /api/contact body. */
export function buildMessage(values) {
  if (hasErrors(validateMessage(values))) throw new Error('Check your details before sending.');
  return {
    topic: values.topic,
    name: clean(values.name),
    email: clean(values.email).toLowerCase(),
    phone: normalizeSriLankanPhone(values.phone),
    reference: findTopic(values.topic).reference ? clean(values.reference).toUpperCase() || null : null,
    message: clean(values.message),
  };
}

/** Resolves { status: 'not-connected' }: nothing is sent or stored. */
export function submitMessage(values) {
  return new Promise((resolve, reject) => {
    try { buildMessage(values); } catch (error) { reject(error); return; }
    setTimeout(() => resolve({ status: 'not-connected' }), DELAY_MS);
  });
}
