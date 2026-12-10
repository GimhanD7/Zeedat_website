/*
 * Company information boundary (Module 10). Reads the CMS document "Contact
 * and social media" (store/siteStore.js), which starts from config/company.js
 * and the VITE_WHATSAPP_NUMBER setting. Values that
 * are missing or malformed come back as null, so pages show "to be
 * confirmed" instead of a broken link.
 */
import { COMPANY, STORES } from '../config/company.js';
import { WHATSAPP_NUMBER } from '../config/contact.js';
import { normalizeSriLankanPhone, provinceOf } from '../config/sriLanka.js';
import { emailError } from '../utils/email.js';
import { siteContent } from '../store/siteStore.js';
import { validLocation } from '../utils/maps.js';
import { whatsappGeneralHref } from '../utils/whatsapp.js';

const text = value => (typeof value === 'string' && value.trim() ? value.trim() : null);

/** The CMS document in the shape of config/company.js. */
export function currentCompany({ contact, supportHours, social } = siteContent().business) {
  return { ...COMPANY, phone: contact.phone || null, email: contact.email || null, supportHours: supportHours.length ? supportHours : null, social: COMPANY.social.map(item => ({ ...item, url: social[item.id] || null })) };
}
/** Digits only, for wa.me links. */
export const currentWhatsApp = ({ contact } = siteContent().business) => normalizeSriLankanPhone(contact.whatsapp)?.slice(1) || WHATSAPP_NUMBER;
/** Published stores, or the single placeholder while there are none. */
export function currentStores({ stores } = siteContent().business) {
  const coordinate = value => (value === '' || value === null ? Number.NaN : Number(value));
  return stores.length ? stores.map((store, index) => ({
    id: `store-${index + 1}`, name: store.name, phone: store.phone, email: store.email, hours: store.hours, services: null,
    address: { line1: store.line1, line2: store.line2, city: store.city, district: store.district, postalCode: store.postalCode },
    location: { lat: coordinate(store.lat), lng: coordinate(store.lng) },
  })) : STORES;
}

/** Phone, email and WhatsApp as { id, label, value, href, external }; value is null until confirmed. */
export function getContactChannels(company = currentCompany(), whatsapp = currentWhatsApp()) {
  const phone = normalizeSriLankanPhone(company.phone);
  const email = text(company.email) && !emailError(company.email) ? company.email.trim() : null;
  return [
    { id: 'phone', label: 'Phone', value: phone && company.phone.trim(), href: phone && `tel:${phone}` },
    { id: 'email', label: 'Email', value: email, href: email && `mailto:${email}` },
    { id: 'whatsapp', label: 'WhatsApp', value: whatsapp && `+${whatsapp}`, href: whatsappGeneralHref({ number: whatsapp }), external: true },
  ];
}

/** Only configured profiles on the platform's own domain, over HTTPS. */
export function getSocialLinks(company = currentCompany()) {
  return company.social.filter(item => {
    try {
      const url = new URL(item.url);
      return url.protocol === 'https:' && item.hosts.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`));
    } catch {
      return false;
    }
  }).map(({ id, label, url }) => ({ id, label, url }));
}

const CLOCK = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
function clock(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`;
}

/** [{ days, text }] for display, or null when hours are missing or incomplete. */
export function formatHours(hours) {
  if (!Array.isArray(hours) || !hours.length) return null;
  const rows = hours.map(row => {
    if (!text(row?.days)) return null;
    if (row.closed) return { days: row.days, text: 'Closed' };
    return CLOCK.test(row.opens) && CLOCK.test(row.closes) ? { days: row.days, text: `${clock(row.opens)} to ${clock(row.closes)}` } : null;
  });
  return rows.includes(null) ? null : rows;
}

/** Stores ready for display; every unknown part is null. */
export function getStores(stores = currentStores()) {
  return stores.map(store => {
    const address = text(store.address?.line1) && text(store.address?.city) ? store.address : null;
    const phone = normalizeSriLankanPhone(store.phone);
    return {
      id: store.id,
      name: text(store.name),
      addressLines: address && [
        address.line1, text(address.line2), [address.city, text(address.postalCode)].filter(Boolean).join(' '),
        address.district && `${address.district} District${provinceOf(address.district) ? `, ${provinceOf(address.district)} Province` : ''}`, 'Sri Lanka',
      ].filter(Boolean),
      phone: phone && { value: store.phone, href: `tel:${phone}` },
      email: text(store.email) && !emailError(store.email) ? { value: store.email, href: `mailto:${store.email}` } : null,
      hours: formatHours(store.hours),
      services: Array.isArray(store.services) && store.services.length ? store.services : null,
      location: validLocation(store.location),
    };
  });
}

export const getSupportHours = (company = currentCompany()) => formatHours(company.supportHours);
