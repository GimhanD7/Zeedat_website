/*
 * Client-side form validation shared by checkout and the account pages.
 * Messages say what to do, not just what is wrong. The PHP backend must
 * re-validate everything; these checks only help the shopper.
 */
import { emailError } from './email.js';
import { DISTRICTS, isPostalCode, normalizeSriLankanPhone } from '../config/sriLanka.js';

const text = value => String(value ?? '').trim();

export const rules = {
  required: (label, message) => value => (text(value) ? null : message || `Enter ${label}.`),
  name: label => value => {
    const name = text(value);
    if (!name) return `Enter ${label}.`;
    if (name.length < 2) return `${label[0].toUpperCase()}${label.slice(1)} must have at least 2 characters.`;
    if (name.length > 80) return `Use 80 characters or fewer for ${label}.`;
    return null;
  },
  email: () => value => emailError(value),
  phone: () => value => {
    if (!text(value)) return 'Enter a phone number.';
    return normalizeSriLankanPhone(value) ? null : 'Enter a Sri Lankan phone number, like 077 123 4567 or +94 77 123 4567.';
  },
  district: () => value => (DISTRICTS.includes(value) ? null : 'Choose a district.'),
  postalCode: ({ optional = false } = {}) => value => {
    if (!text(value)) return optional ? null : 'Enter a postal code.';
    return isPostalCode(value) ? null : 'Postal codes have 5 digits, like 10100.';
  },
  maxLength: (max, label) => value => (text(value).length > max ? `Use ${max} characters or fewer for ${label}.` : null),
  /** Password strength for new passwords (sign-in only checks that one was entered). */
  newPassword: () => value => {
    const password = String(value ?? '');
    if (!password) return 'Enter a password.';
    if (password.length < 10) return 'Use at least 10 characters.';
    if (password.length > 128) return 'Use 128 characters or fewer.';
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Use a mix of letters and numbers.';
    return null;
  },
  matches: (field, message) => (value, values) => (value === values[field] ? null : message),
  checked: message => value => (value ? null : message),
};

/**
 * Validates `values` against a schema { field: [rule, ...] }; the first failing
 * rule per field wins. Returns { field: message } (empty when valid).
 */
export function validate(schema, values) {
  const errors = {};
  for (const [field, fieldRules] of Object.entries(schema)) {
    for (const rule of fieldRules) {
      const message = rule(values[field], values);
      if (message) { errors[field] = message; break; }
    }
  }
  return errors;
}

export const hasErrors = errors => Object.keys(errors).length > 0;
