// Pragmatic address check for forms: one @, a dotted domain, no spaces. The server re-validates.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/** Returns an error message for the field, or null when the value looks like an email address. */
export function emailError(value) {
  const email = String(value ?? '').trim();
  if (!email) return 'Enter your email address.';
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return 'Enter an email address like name@example.com.';
  return null;
}
