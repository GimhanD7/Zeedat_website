/**
 * Formats a verified price. Returns null when the amount or currency is unknown,
 * so the UI can show a neutral "to be confirmed" state instead of inventing one.
 * The currency must come from catalogue data; there is deliberately no default.
 */
export function formatPrice(amount, currency, locale = 'en') {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) return null;
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) return null;
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
  } catch {
    return null;
  }
}

/** A sale applies only when both prices are known and the current one is lower. */
export function isDiscounted(amount, compareAtAmount) {
  return typeof amount === 'number' && typeof compareAtAmount === 'number' && compareAtAmount > amount && amount >= 0;
}
