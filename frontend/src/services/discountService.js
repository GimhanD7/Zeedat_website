/*
 * Discount codes. The server decides whether a code applies to a cart
 * (POST /cart/quote); the client only tidies what was typed. With sample data
 * the illustrative codes in mocks/checkoutConfig.js are used instead.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import { SAMPLE_DISCOUNT_CODES } from '../mocks/checkoutConfig.js';
import { simulate } from '../utils/simulate.js';
import { requestQuote } from './cartService.js';

const SAMPLE_DELAY_MS = 300;
const sampleCodes = SAMPLE_MODE ? SAMPLE_DISCOUNT_CODES : [];

export const normalizeCode = value => String(value ?? '').trim().toUpperCase().replace(/\s+/g, '');

/** Sample codes only: the lookup behind the provisional quote. */
export function findDiscount(code) {
  const wanted = normalizeCode(code);
  return wanted ? sampleCodes.find(item => item.code === wanted) || null : null;
}

/**
 * Checks a code for a cart. Resolves { valid: true, code, label } or
 * { valid: false, message }. Rejects with AbortError when the signal aborts.
 */
export async function checkDiscountCode(code, { items = [], signal } = {}) {
  const wanted = normalizeCode(code);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (!wanted) return { valid: false, message: 'Enter a discount code.' };
  if (wanted.length > 40 || !/^[A-Z0-9-]+$/.test(wanted)) return { valid: false, message: 'Discount codes use letters, numbers and dashes only.' };
  if (SAMPLE_MODE) {
    return simulate(() => {
      const offer = findDiscount(wanted);
      return offer ? { valid: true, code: offer.code, label: offer.label } : { valid: false, message: `“${wanted}” isn’t a valid code. Check the spelling and try again.` };
    }, SAMPLE_DELAY_MS, signal);
  }
  const quote = await requestQuote(items, wanted, { signal });
  return quote.discountCode ? { valid: true, code: quote.discountCode, label: quote.discountLabel } : { valid: false, message: quote.couponMessage };
}
