/*
 * Newsletter sign-up boundary. NOT CONNECTED: no list provider or consent
 * policy has been confirmed, so this mock stores and sends nothing. The real
 * implementation will POST to the API (with consent wording from ZEEDAT).
 */
import { emailError } from '../utils/email.js';

export const NEWSLETTER_CONNECTED = false;
const MOCK_LATENCY_MS = 400;

/** Resolves { status: 'not-connected' }; rejects with a validation error for bad input. */
export function subscribeToNewsletter(email) {
  const error = emailError(email);
  if (error) return Promise.reject(Object.assign(new Error(error), { code: 'invalid_email' }));
  return new Promise(resolve => setTimeout(() => resolve({ status: 'not-connected' }), MOCK_LATENCY_MS));
}
