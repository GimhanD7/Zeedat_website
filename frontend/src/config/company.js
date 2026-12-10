/*
 * COMPANY DETAILS: the one place to enter confirmed business information.
 *
 * Everything is null until ZEEDAT confirms it, and every page then shows
 * "to be confirmed". Fill a value in and the contact page, store pages,
 * support page and footer pick it up. Never enter guesses here.
 * The WhatsApp number and the map provider come from VITE_* variables
 * (.env.example), because they can differ between environments.
 */

/**
 * email: 'name@domain', phone: Sri Lankan number, hours: see STORES below.
 * social: full https:// profile URLs. The list only names the platforms the
 * site knows how to link; it does not say that ZEEDAT has an account there.
 */
export const COMPANY = {
  name: 'ZEEDAT',
  email: null,
  phone: null,
  supportHours: null,
  social: [
    { id: 'facebook', label: 'Facebook', hosts: ['facebook.com'], url: null },
    { id: 'instagram', label: 'Instagram', hosts: ['instagram.com'], url: null },
    { id: 'tiktok', label: 'TikTok', hosts: ['tiktok.com'], url: null },
    { id: 'youtube', label: 'YouTube', hosts: ['youtube.com'], url: null },
    { id: 'linkedin', label: 'LinkedIn', hosts: ['linkedin.com'], url: null },
  ],
};

/**
 * Store locations. The single entry is a PLACEHOLDER so the layout can be
 * reviewed; it does not state how many stores there are. Shape once known:
 *   {
 *     id: 'main', name: '...',
 *     address: { line1, line2, city, district, postalCode },
 *     phone: '011 234 5678', email: null,
 *     hours: [{ days: '...', opens: '09:00', closes: '18:00' }, { days: '...', closed: true }],
 *     services: ['Store pickup', 'ZEEDAT Care'],
 *     location: { lat: 0.0, lng: 0.0 },
 *   }
 */
export const STORES = [
  { id: 'placeholder', name: null, address: null, phone: null, email: null, hours: null, services: null, location: null },
];
