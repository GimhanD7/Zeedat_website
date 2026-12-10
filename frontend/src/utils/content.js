/*
 * Website content rules (Module 14): cleaning and checking documents against
 * the field definitions in config/content.js. Pure, shared by the admin forms
 * and the mock backend. The PHP API repeats the same checks from the same
 * definitions (backend/validation/ContentValidator.php).
 */
import { CAMPAIGN_FIELDS, CONTENT_DOCUMENTS, COUPON_CODE_PATTERN, COUPON_TYPES, SECTION_TONES, SECTION_TYPES } from '../config/content.js';
import { findCategory, findSubcategory } from '../config/navigation.js';
import { findInfoPage } from '../config/footer.js';
import { DISTRICTS, isPostalCode, normalizeSriLankanPhone } from '../config/sriLanka.js';
import { parseAmount } from './adminProduct.js';
import { isCalendarDate } from './dates.js';
import { emailError } from './email.js';
import { slugify } from './slug.js';

const text = value => String(value ?? '').trim();
const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const CLOCK = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const MARKUP = /<\s*\/?\s*[a-z!]/i;
export const isLocalDateTime = value => { const [date, time] = String(value ?? '').split('T'); return isCalendarDate(date) && CLOCK.test(time || ''); };

/* ---------- Links ---------- */

const ROUTES = {
  home: [], shop: [], brands: [], category: ['slug', 'sub'], product: ['slug'], brand: ['slug'], repairs: ['section'], info: ['slug'], anchor: ['id'],
};

/** Keeps only { route, ... } keys the site understands; null for anything else (including free addresses). */
export function cleanLink(link) {
  if (!isObject(link) || !Object.hasOwn(ROUTES, link.route)) return null;
  const extra = ROUTES[link.route].filter(key => text(link[key])).map(key => [key, text(link[key])]);
  return { route: link.route, ...Object.fromEntries(extra) };
}

/** Why a link can't be used, or null. `sections` are the homepage's section ids, when known. */
export function linkError(link, { sections, categories = { find: findCategory, findSub: findSubcategory } } = {}) {
  if (!link) return 'Choose a page.';
  if (link.route === 'category') {
    if (!link.slug) return 'Choose a category.';
    if (!categories.find(link.slug)) return 'This category no longer exists. Choose another one.';
    if (link.sub && !categories.findSub(link.slug, link.sub)) return 'This sub-category no longer exists. Choose another one.';
  }
  if (link.route === 'product' && !link.slug) return 'Choose a product.';
  if (link.route === 'brand' && !link.slug) return 'Choose a brand.';
  if (link.route === 'info' && !findInfoPage(link.slug)) return 'Choose an information page.';
  if (link.route === 'anchor' && (!link.id || (sections && !sections.includes(link.id)))) return 'Choose a section that is on the homepage.';
  if (link.route === 'repairs' && link.section && !['book', 'track'].includes(link.section)) return 'Choose a page.';
  return null;
}

/* ---------- Values ---------- */

export function emptyValue(field) {
  switch (field.type) {
    case 'toggle': return false;
    case 'number': return field.min ?? 0;
    case 'choice': return field.options[0].value;
    case 'cta': return field.required ? { label: '', link: { route: 'shop' } } : null;
    case 'image': case 'link': return null;
    case 'products': case 'subcategories': return [];
    case 'group': return { ...(field.toggle && { [field.toggle]: false }), ...emptyFields(field.fields) };
    case 'list': return Array.from({ length: field.min || 0 }, () => emptyFields(field.fields));
    default: return '';
  }
}
export const emptyFields = fields => Object.fromEntries(fields.map(field => [field.key, emptyValue(field)]));

const ids = (value, max) => [...new Set((Array.isArray(value) ? value : []).map(text).filter(Boolean))].slice(0, max);

/** The value in its stored form: known keys only, trimmed plain text, lists within their limit. */
export function cleanValue(field, value) {
  switch (field.type) {
    case 'toggle': return value === true;
    case 'number': return value === '' || value === null || value === undefined ? null : Number(value);
    case 'link': return cleanLink(value);
    case 'cta': return isObject(value) && (text(value.label) || value.link) ? { label: text(value.label), link: cleanLink(value.link) } : null;
    case 'image': return isObject(value) && text(value.src) ? { src: text(value.src), alt: text(value.alt), ...(field.caption && { caption: text(value.caption) }) } : null;
    case 'products': return ids(value, field.max);
    case 'subcategories': {
      const list = Array.isArray(value) ? value : [];
      if (field.category) return ids(list, field.max);
      const pairs = list.filter(isObject).map(item => ({ department: text(item.department), sub: text(item.sub) }));
      return pairs.filter((item, index) => pairs.findIndex(other => other.department === item.department && other.sub === item.sub) === index).slice(0, field.max);
    }
    case 'group': return { ...(field.toggle && { [field.toggle]: value?.[field.toggle] === true }), ...cleanFields(field.fields, value) };
    case 'list': return (Array.isArray(value) ? value : []).slice(0, field.max).map(row => cleanFields(field.fields, row));
    case 'coordinate': return text(value) === '' ? '' : text(value);
    case 'longtext': return text(value).replace(/\r\n?/g, '\n');
    default: return text(value).replace(/\s+/g, ' ');
  }
}
export const cleanFields = (fields, value) => Object.fromEntries(fields.map(field => [field.key, cleanValue(field, isObject(value) ? value[field.key] : undefined)]));

const quoted = field => `“${field.label}”`;

/**
 * Adds messages to `errors`, keyed by the field's path ('hero-title',
 * 'panels-0-link-label'), which is also the form control's id.
 * context: { sections, hasProduct, hasMedia } for checks against other data.
 */
function check(field, value, path, errors, context) {
  const add = (message, suffix = '') => { const key = `${path}${suffix}`; if (!(key in errors)) errors[key] = message; };
  switch (field.type) {
    case 'text': case 'longtext':
      if (field.required && !value) add(`Fill in ${quoted(field)}.`);
      else if (value.length > field.max) add(`Use ${field.max} characters or fewer.`);
      else if (MARKUP.test(value)) add('Use plain text only. HTML is not allowed.');
      break;
    case 'number':
      if (value === null ? field.required : !Number.isInteger(value) || value < field.min || value > field.max) add(`Enter a whole number from ${field.min} to ${field.max}.`);
      break;
    case 'choice': if (!field.options.some(option => option.value === value)) add('Choose one of the options.'); break;
    case 'time': if (value && !CLOCK.test(value)) add('Enter a time, like 09:00.'); break;
    case 'datetime': if (value ? !isLocalDateTime(value) : field.required) add('Enter a date and time.'); break;
    case 'phone': if (value && !normalizeSriLankanPhone(value)) add('Enter a Sri Lankan phone number, like 077 123 4567.'); break;
    case 'email': if (value && emailError(value)) add(emailError(value)); break;
    case 'district': if (value && !DISTRICTS.includes(value)) add('Choose a district.'); break;
    case 'postalCode': if (value && !isPostalCode(value)) add('Postal codes have 5 digits, like 10100.'); break;
    case 'coordinate': if (value !== '' && !(Number(value) >= field.min && Number(value) <= field.max)) add(`Enter a number from ${field.min} to ${field.max}, for a place in Sri Lanka.`); break;
    case 'url': if (value && !isProfileUrl(value, field.hosts)) add(`Enter a full address starting with https://${field.hosts[0]}`); break;
    case 'link': {
      const problem = value || field.required ? linkError(value, context) : null;
      if (problem) add(problem);
      break;
    }
    case 'cta':
      if (!value) { if (field.required) add('Enter the link text.', '-label'); break; }
      if (!value.label) add('Enter the link text.', '-label');
      else if (value.label.length > 40) add('Use 40 characters or fewer.', '-label');
      else if (MARKUP.test(value.label)) add('Use plain text only. HTML is not allowed.', '-label');
      if (linkError(value.link, context)) add(linkError(value.link, context));
      break;
    case 'image':
      if (!value) { if (field.required) add('Choose an image.'); break; }
      if (context.hasMedia && !context.hasMedia(value.src)) add('This image is no longer in the media library. Choose another one.');
      if (!value.alt) add('Describe the image for people who can’t see it.', '-alt');
      else if (value.alt.length > 160) add('Use 160 characters or fewer.', '-alt');
      if ((value.caption || '').length > 80) add('Use 80 characters or fewer.', '-caption');
      break;
    case 'category': if (!findCategory(value)) add('Choose a category.'); break;
    case 'subcategories':
      if (value.some(item => !(field.category ? findSubcategory(field.category, item) : findSubcategory(item.department, item.sub)))) add('One of these sub-categories no longer exists. Remove it.');
      break;
    case 'product': if (!value) add('Choose a product.'); else if (context.hasProduct && !context.hasProduct(value)) add('This product is no longer in the store. Choose another one.'); break;
    case 'products':
      if (value.length < (field.min || 0)) add(field.min === 1 ? 'Choose at least one product.' : `Choose at least ${field.min} products.`);
      else if (context.hasProduct && value.some(id => !context.hasProduct(id))) add('One of these products is no longer in the store. Remove it.');
      break;
    case 'group': if (!field.toggle || value[field.toggle]) checkFields(field.fields, value, `${path}-`, errors, context); break;
    case 'list':
      if (value.length < (field.min || 0)) add(`Add at least ${field.min} ${field.noun}.`);
      value.forEach((row, index) => checkFields(field.fields, row, `${path}-${index}-`, errors, context));
      break;
    default:
  }
}
function checkFields(fields, value, prefix, errors, context) {
  for (const field of fields) check(field, value[field.key], `${prefix}${field.key}`, errors, context);
  if (fields.some(field => field.key === 'accent') && value.accent && !value.title.includes(value.accent)) errors[`${prefix}accent`] ??= 'These words must appear in the title.';
  if (fields.some(field => field.key === 'closed') && value.days && !value.closed && !(CLOCK.test(value.opens) && CLOCK.test(value.closes) && value.opens < value.closes)) errors[`${prefix}opens`] ??= 'Enter an opening time before the closing time, or choose “Closed”.';
}
export function isProfileUrl(value, hosts) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && hosts.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch { return false; }
}

/* ---------- Documents ---------- */

const isLegalLinked = (footer, slug) => footer.legal.some(item => item.link?.route === 'info' && item.link.slug === slug);

/** A document in its stored form. Unknown sections and keys are dropped. */
export function cleanDocument(key, content) {
  if (key !== 'homepage') return cleanFields(CONTENT_DOCUMENTS[key].fields, content);
  const sections = (Array.isArray(content?.sections) ? content.sections : []).filter(section => Object.hasOwn(SECTION_TYPES, section?.type)).map(section => {
    const type = SECTION_TYPES[section.type];
    return { id: text(section.id), type: section.type, enabled: section.enabled === true, ...(type.tones && { tone: text(section.tone) || 'light' }), props: cleanFields(type.fields, section.props) };
  });
  return { sections };
}

/** Errors by field id for a cleaned document; empty when it can be saved or published. */
export function validateDocument(key, content, context = {}) {
  const errors = {};
  if (key !== 'homepage') {
    checkFields(CONTENT_DOCUMENTS[key].fields, content, '', errors, context);
    if (key === 'footer' && !errors.legal) {
      for (const [slug, name] of [['privacy', 'privacy policy'], ['terms', 'terms and conditions']]) if (!isLegalLinked(content, slug)) errors.legal ??= `Keep a link to the ${name}.`;
    }
    return errors;
  }
  const { sections } = content;
  const inPage = { ...context, sections: sections.filter(section => section.enabled).map(section => section.id) };
  if (!sections.some(section => section.enabled)) errors.sections = 'Show at least one section.';
  if (sections.filter(section => section.type === 'hero' && section.enabled).length !== 1) errors.sections ??= 'The homepage needs its main banner. Show it before you publish.';
  sections.forEach((section, index) => {
    const type = SECTION_TYPES[section.type];
    if (!/^[a-z0-9-]{1,60}$/.test(section.id) || sections.findIndex(other => other.id === section.id) !== index) errors.sections ??= 'Two sections have the same name. Remove one and add it again.';
    if (!type.repeatable && sections.some((other, position) => position < index && other.type === section.type)) errors.sections ??= `“${type.label}” can be used once.`;
    if (type.tones && !SECTION_TONES.some(tone => tone.value === section.tone)) errors[`${section.id}-tone`] = 'Choose a background.';
    // A hidden section may be unfinished; it is checked when it is shown.
    if (section.enabled) checkFields(type.fields, section.props, `${section.id}-`, errors, inPage);
  });
  return errors;
}

/** A new section with an unused id ('product-row', 'product-row-2'). */
export function newSection(type, sections) {
  const base = slugify(SECTION_TYPES[type].label);
  let id = base;
  for (let number = 2; sections.some(section => section.id === id); number += 1) id = `${base}-${number}`;
  return { id, type, enabled: false, ...(SECTION_TYPES[type].tones && { tone: 'light' }), props: emptyFields(SECTION_TYPES[type].fields) };
}
export const sectionTitle = section => section.props.title || section.props.panels?.map(panel => panel.title).filter(Boolean).join(' / ') || '';

/** True when an image is used anywhere in a value (documents and campaigns). */
export const usesImage = (value, src) => (Array.isArray(value) ? value.some(item => usesImage(item, src)) : isObject(value) && (value.src === src || Object.values(value).some(item => usesImage(item, src))));

/* ---------- Campaigns ---------- */

export const cleanCampaign = campaign => cleanFields(CAMPAIGN_FIELDS, campaign);
export function validateCampaign(campaign, { publish = false, ...context } = {}) {
  const errors = {};
  if (publish) checkFields(CAMPAIGN_FIELDS, campaign, '', errors, context);
  else check(CAMPAIGN_FIELDS[0], campaign.name, 'name', errors, context);
  if (isLocalDateTime(campaign.startsAt) && isLocalDateTime(campaign.endsAt) && campaign.endsAt <= campaign.startsAt) errors.endsAt = 'Choose an end after the start.';
  if (publish && !campaign.hero.enabled && !campaign.announcement.enabled && !campaign.offers.length) errors.name ??= 'Turn on a banner or the announcement, or add an offer. An empty campaign changes nothing.';
  return errors;
}
/** 'draft' | 'scheduled' | 'running' | 'ended'. `now` is Sri Lanka time, as YYYY-MM-DDTHH:MM. */
export function campaignState(campaign, now) {
  if (campaign.status !== 'published') return 'draft';
  if (now < campaign.startsAt) return 'scheduled';
  return now >= campaign.endsAt ? 'ended' : 'running';
}
/** Two published campaigns that replace the same part at the same time. */
export function campaignClash(campaign, others) {
  for (const part of ['hero', 'announcement']) {
    if (!campaign[part].enabled) continue;
    const other = others.find(item => item.id !== campaign.id && item.status === 'published' && item[part].enabled && item.startsAt < campaign.endsAt && campaign.startsAt < item.endsAt);
    if (other) return { part, name: other.name };
  }
  return null;
}

/** The homepage and announcement with running campaigns placed over them. `campaigns` is already filtered by the server. */
export function withCampaigns({ homepage, navigation }, campaigns) {
  const hero = campaigns.find(campaign => campaign.hero?.enabled)?.hero;
  const announcement = campaigns.find(campaign => campaign.announcement?.enabled)?.announcement;
  const offers = campaigns.flatMap(campaign => campaign.offers || []);
  return {
    navigation: navigation && announcement ? { ...navigation, announcement } : navigation,
    homepage: homepage && {
      ...homepage,
      sections: homepage.sections.map(section => {
        if (hero && section.type === 'hero') { const { enabled, ...props } = hero; return { ...section, props: { ...section.props, ...props } }; }
        if (offers.length && section.type === 'specialOffers') {
          const own = section.props.offers;
          return { ...section, props: { ...section.props, offers: [...own, ...offers.filter(offer => !own.some(item => item.product === offer.product))].slice(0, 8) } };
        }
        return section;
      }),
    },
  };
}

/* ---------- Coupons ---------- */

export const emptyCoupon = () => ({ id: null, version: 0, code: '', description: '', type: 'percent', value: '', minSubtotal: '', maxDiscount: '', startsOn: '', endsOn: '', usageLimit: '', perCustomerLimit: '', status: 'active', used: 0 });

export function cleanCoupon(form) {
  return {
    code: text(form.code).toUpperCase().replace(/\s+/g, ''), description: text(form.description), type: form.type,
    value: parseAmount(form.value), minSubtotal: parseAmount(form.minSubtotal), maxDiscount: form.type === 'percent' ? parseAmount(form.maxDiscount) : null,
    startsOn: text(form.startsOn), endsOn: text(form.endsOn), usageLimit: parseAmount(form.usageLimit), perCustomerLimit: parseAmount(form.perCustomerLimit),
  };
}
export function validateCoupon(coupon) {
  const errors = {};
  if (!COUPON_CODE_PATTERN.test(coupon.code)) errors.code = 'Use 3 to 24 letters, numbers and dashes for the code.';
  if (coupon.description.length > 120) errors.description = 'Use 120 characters or fewer.';
  if (!COUPON_TYPES.some(type => type.value === coupon.type)) errors.type = 'Choose the kind of discount.';
  if (!(coupon.value > 0)) errors.value = 'Enter a discount above zero.';
  else if (coupon.type === 'percent' && (coupon.value > 100 || !Number.isInteger(coupon.value))) errors.value = 'Enter a whole percentage from 1 to 100.';
  for (const key of ['minSubtotal', 'maxDiscount']) if (coupon[key] !== null && !(coupon[key] > 0)) errors[key] = 'Enter an amount above zero, or leave it empty.';
  for (const key of ['usageLimit', 'perCustomerLimit']) if (coupon[key] !== null && !(Number.isInteger(coupon[key]) && coupon[key] > 0)) errors[key] = 'Enter a whole number above zero, or leave it empty.';
  for (const key of ['startsOn', 'endsOn']) if (coupon[key] && !isCalendarDate(coupon[key])) errors[key] = 'Enter a valid date.';
  if (!errors.startsOn && !errors.endsOn && coupon.startsOn && coupon.endsOn && coupon.endsOn < coupon.startsOn) errors.endsOn = 'Choose an end date on or after the start date.';
  return errors;
}
/** 'paused' | 'scheduled' | 'ended' | 'used-up' | 'active' */
export function couponState(coupon, today) {
  if (coupon.status !== 'active') return 'paused';
  if (coupon.endsOn && today > coupon.endsOn) return 'ended';
  if (coupon.usageLimit && coupon.used >= coupon.usageLimit) return 'used-up';
  return coupon.startsOn && today < coupon.startsOn ? 'scheduled' : 'active';
}
