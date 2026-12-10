/*
 * Sri Lankan address reference data: the nine provinces and twenty-five
 * administrative districts. Public reference data, not business policy.
 * Postal codes are five digits; phone numbers use the +94 country code.
 */

export const COUNTRY = { code: 'LK', name: 'Sri Lanka', dialCode: '+94' };

export const PROVINCES = [
  { name: 'Western', districts: ['Colombo', 'Gampaha', 'Kalutara'] },
  { name: 'Central', districts: ['Kandy', 'Matale', 'Nuwara Eliya'] },
  { name: 'Southern', districts: ['Galle', 'Matara', 'Hambantota'] },
  { name: 'Northern', districts: ['Jaffna', 'Kilinochchi', 'Mannar', 'Mullaitivu', 'Vavuniya'] },
  { name: 'Eastern', districts: ['Ampara', 'Batticaloa', 'Trincomalee'] },
  { name: 'North Western', districts: ['Kurunegala', 'Puttalam'] },
  { name: 'North Central', districts: ['Anuradhapura', 'Polonnaruwa'] },
  { name: 'Uva', districts: ['Badulla', 'Monaragala'] },
  { name: 'Sabaragamuwa', districts: ['Kegalle', 'Ratnapura'] },
];

/** All districts, alphabetical (for a single select). */
export const DISTRICTS = PROVINCES.flatMap(province => province.districts).sort((a, b) => a.localeCompare(b));

export const provinceOf = district => PROVINCES.find(province => province.districts.includes(district))?.name || null;

/**
 * Normalises a Sri Lankan phone number to +94XXXXXXXXX, or returns null.
 * Accepts 0XXXXXXXXX, 94XXXXXXXXX and +94XXXXXXXXX with spaces, dashes or brackets.
 */
export function normalizeSriLankanPhone(value) {
  const digits = String(value ?? '').replace(/[\s()-]/g, '');
  const match = /^(?:\+94|94|0)([1-9]\d{8})$/.exec(digits);
  return match ? `+94${match[1]}` : null;
}

/** Mobile numbers start 07X (+947X). */
export const isSriLankanMobile = value => /^\+947\d{8}$/.test(normalizeSriLankanPhone(value) || '');

export const isPostalCode = value => /^\d{5}$/.test(String(value ?? '').trim());
