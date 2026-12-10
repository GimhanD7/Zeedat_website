/*
 * Public contact channels. No number or address is invented: each value is
 * null until the owner supplies it. The WhatsApp business number comes from
 * VITE_WHATSAPP_NUMBER (public by nature: it appears in every inquiry link),
 * in international format, digits only, e.g. 94XXXXXXXXX.
 */
const env = typeof import.meta !== 'undefined' ? import.meta.env : undefined;

/** Digits only, 8–15 long (E.164 without '+'); anything else counts as not configured. */
export function normalizeWhatsAppNumber(value) {
  const digits = String(value ?? '').replace(/[\s()+-]/g, '');
  return /^\d{8,15}$/.test(digits) ? digits : null;
}

export const WHATSAPP_NUMBER = normalizeWhatsAppNumber(env?.VITE_WHATSAPP_NUMBER);
