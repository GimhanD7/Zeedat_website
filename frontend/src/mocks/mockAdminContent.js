/*
 * MOCK website content, media, campaign and coupon endpoints (Module 14).
 * Changes live in this module until the page reloads. Publishing also updates
 * store/siteStore.js, so the storefront in the same tab shows the result.
 * Order of work, as the PHP API must do it: authorise, check the version,
 * clean and validate, write, audit.
 */
import { CONTENT_DOCUMENTS, MEDIA_LIMITS } from '../config/content.js';
import { ApiError } from '../services/apiClient.js';
import { DEFAULT_DOCUMENTS, useSiteStore } from '../store/siteStore.js';
import { checkAttachments } from '../utils/attachments.js';
import { campaignClash, campaignState, cleanCampaign, cleanCoupon, cleanDocument, couponState, usesImage, validateCampaign, validateCoupon, validateDocument } from '../utils/content.js';
import { nowInSriLanka, todayInSriLanka } from '../utils/dates.js';
import { paginate } from '../utils/pageOf.js';
import { audit, checkVersion, db, invalid, need, nextId, notFound, pause, session } from './adminDb.js';
import { SAMPLE_DISCOUNT_CODES } from './checkoutConfig.js';

const copy = value => structuredClone(value);
const text = value => String(value ?? '').trim();
const now = () => new Date().toISOString();
const START = '2026-12-01T09:00:00+05:30';

const documents = new Map(Object.entries(DEFAULT_DOCUMENTS).map(([key, value]) => {
  const published = cleanDocument(key, value);
  return [key, { key, version: 1, draft: copy(published), published, updatedAt: START, updatedBy: 'Sample Admin', publishedAt: START, publishedBy: 'Sample Admin' }];
}));

const concept = (id, name, width, height, bytes, alt) => ({ id, src: `/images/${name}.png`, name: `${name}.png`, alt: `Concept image: ${alt}`, width, height, bytes, type: 'image/png', createdAt: START });
let media = [
  concept('media-1', 'phone-hero', 1536, 1024, 1775232, 'graphite smartphones'), concept('media-2', 'laptop', 1254, 1254, 1435894, 'graphite laptop'),
  concept('media-3', 'audio', 1254, 1254, 1734442, 'black over-ear headphones'), concept('media-4', 'gaming', 1254, 1254, 1897277, 'graphite game controller'),
];
let campaigns = [];
let coupons = SAMPLE_DISCOUNT_CODES.map((item, index) => ({
  id: `coupon-${index + 1}`, version: 1, code: item.code, description: item.label, type: item.type, value: item.value, minSubtotal: null, maxDiscount: null,
  startsOn: '', endsOn: '', usageLimit: null, perCustomerLimit: null, status: 'active', used: 0, updatedAt: START,
}));

const context = () => ({ hasProduct: id => db.products.get(id)?.status === 'published', hasMedia: src => media.some(item => item.src === src) });
function getDocument(key) {
  const found = documents.get(key);
  if (!found) throw notFound('content');
  return found;
}
const changed = document => JSON.stringify(document.draft) !== JSON.stringify(document.published);
const view = document => ({ ...copy(document), label: CONTENT_DOCUMENTS[document.key].label, hasChanges: changed(document) });
function fail(errors, message) { if (Object.keys(errors).length) throw invalid(errors, message); }

/** What the public API would return now: published documents and the campaigns that are running. */
function refreshSite() {
  const time = nowInSriLanka();
  useSiteStore.getState().apply(Object.fromEntries([...documents.values()].map(document => [document.key, copy(document.published)])), copy(campaigns.filter(campaign => campaignState(campaign, time) === 'running')));
}

const placesUsing = src => [
  ...[...documents.values()].filter(document => usesImage(document.draft, src) || usesImage(document.published, src)).map(document => CONTENT_DOCUMENTS[document.key].label),
  ...campaigns.filter(campaign => usesImage(campaign, src)).map(campaign => `Campaign “${campaign.name}”`),
  ...[...db.products.values()].filter(product => product.images.some(image => image.src === src)).slice(0, 3).map(product => product.name),
];
const mediaView = item => ({ ...copy(item), usedIn: placesUsing(item.src) });

function getCampaign(id) {
  const found = campaigns.find(item => item.id === id);
  if (!found) throw notFound('campaign');
  return found;
}
const campaignView = campaign => ({ ...copy(campaign), state: campaignState(campaign, nowInSriLanka()) });
const couponView = coupon => ({ ...copy(coupon), state: couponState(coupon, todayInSriLanka()) });
function getCoupon(id) {
  const found = coupons.find(item => item.id === id);
  if (!found) throw notFound('coupon');
  return found;
}

export const mockAdminContent = {
  async listContent(signal) { await pause(signal); need('content.view'); return [...documents.values()].map(view).map(({ draft, published, ...summary }) => summary); },
  async getContent(key, signal) { await pause(signal); need('content.view'); return view(getDocument(key)); },

  /** Saves the draft. A draft may be unfinished, so only publishing checks the required fields. */
  async saveContent(key, content, { version } = {}) {
    await pause();
    need('content.manage');
    const document = getDocument(key);
    checkVersion(document, version);
    Object.assign(document, { draft: cleanDocument(key, content), version: document.version + 1, updatedAt: now(), updatedBy: session().user.name });
    audit('content.save', 'content', key, 'Saved a draft');
    return view(document);
  },
  async publishContent(key, { version } = {}) {
    await pause();
    need('content.publish');
    const document = getDocument(key);
    checkVersion(document, version);
    fail(validateDocument(key, document.draft, context()), 'Complete the highlighted fields before you publish.');
    Object.assign(document, { published: copy(document.draft), version: document.version + 1, publishedAt: now(), publishedBy: session().user.name });
    audit('content.publish', 'content', key, 'Published the changes');
    refreshSite();
    return view(document);
  },
  async discardContent(key, { version } = {}) {
    await pause();
    need('content.manage');
    const document = getDocument(key);
    checkVersion(document, version);
    Object.assign(document, { draft: copy(document.published), version: document.version + 1, updatedAt: now(), updatedBy: session().user.name });
    audit('content.discard', 'content', key, 'Discarded the draft');
    return view(document);
  },

  /** Names and pictures for product ids used in content. */
  async lookupProducts(ids, signal) {
    await pause(signal, 60);
    need('content.view');
    return ids.map(id => db.products.get(id)).filter(Boolean).map(product => ({ id: product.id, slug: product.slug, name: product.name, sku: product.variants[0].sku, image: product.images[0]?.src || null, status: product.status }));
  },

  async listMedia({ q, page } = {}, signal) {
    await pause(signal);
    need('content.view');
    const wanted = text(q).toLowerCase();
    return paginate(media.filter(item => `${item.name} ${item.alt}`.toLowerCase().includes(wanted)).map(mediaView), page, 12);
  },
  async uploadMedia(file, { alt = '' } = {}) {
    await pause();
    need('content.manage');
    const { rejected } = checkAttachments([], [file], MEDIA_LIMITS);
    if (rejected.length) throw invalid({ file: `This file ${rejected[0].reason}` }, `${file.name} ${rejected[0].reason}`);
    const size = await globalThis.createImageBitmap?.(file).catch(() => null);
    const item = { id: nextId('media'), src: URL.createObjectURL(file), name: file.name, alt: text(alt).slice(0, 160), width: size?.width || null, height: size?.height || null, bytes: file.size, type: file.type, createdAt: now() };
    media = [item, ...media];
    audit('media.upload', 'media', item.id, `Added “${item.name}”`);
    return mediaView(item);
  },
  async updateMedia(id, { alt }) {
    await pause();
    need('content.manage');
    const item = media.find(other => other.id === id);
    if (!item) throw notFound('image');
    if (!text(alt) || text(alt).length > 160) throw invalid({ alt: 'Describe the image in 160 characters or fewer.' });
    item.alt = text(alt);
    audit('media.update', 'media', id, `Changed the description of “${item.name}”`);
    return mediaView(item);
  },
  async deleteMedia(id) {
    await pause();
    need('content.manage');
    const item = media.find(other => other.id === id);
    if (!item) throw notFound('image');
    const places = placesUsing(item.src);
    if (places.length) throw new ApiError(409, 'in-use', `This image is used in: ${places.join(', ')}. Replace it there first.`);
    media = media.filter(other => other !== item);
    audit('media.delete', 'media', id, `Deleted “${item.name}”`);
  },

  async listCampaigns(signal) { await pause(signal); need('promotions.view'); return campaigns.map(campaignView).sort((a, b) => b.startsAt.localeCompare(a.startsAt)); },
  async getCampaign(id, signal) { await pause(signal); need('promotions.view'); return campaignView(getCampaign(id)); },
  async saveCampaign(form) {
    await pause();
    need('promotions.manage');
    const saved = form.id ? getCampaign(form.id) : null;
    if (saved) checkVersion(saved, form.version);
    const campaign = cleanCampaign(form);
    const published = saved?.status === 'published';
    fail(validateCampaign(campaign, { publish: published, ...context() }));
    const record = { ...campaign, id: saved?.id || nextId('campaign'), status: saved?.status || 'draft', version: (saved?.version || 0) + 1, updatedAt: now() };
    if (published) assertFree(record);
    campaigns = saved ? campaigns.map(item => (item === saved ? record : item)) : [record, ...campaigns];
    audit(saved ? 'campaign.update' : 'campaign.create', 'campaign', record.id, saved ? 'Edited the campaign' : 'Created the campaign as a draft');
    refreshSite();
    return campaignView(record);
  },
  async setCampaignStatus(id, status, { version } = {}) {
    await pause();
    need('promotions.manage');
    const campaign = getCampaign(id);
    checkVersion(campaign, version);
    if (!['draft', 'published'].includes(status)) throw invalid({});
    if (status === 'published') {
      fail(validateCampaign(campaign, { publish: true, ...context() }), 'Complete the highlighted fields before you publish.');
      if (campaign.endsAt <= nowInSriLanka()) throw invalid({ endsAt: 'This end is in the past. Choose a later one.' });
      assertFree(campaign);
    }
    Object.assign(campaign, { status, version: campaign.version + 1, updatedAt: now() });
    audit(`campaign.${status}`, 'campaign', id, status === 'published' ? `Scheduled to run from ${campaign.startsAt.replace('T', ' ')} to ${campaign.endsAt.replace('T', ' ')}` : 'Took the campaign off the site');
    refreshSite();
    return campaignView(campaign);
  },
  async deleteCampaign(id) {
    await pause();
    need('promotions.manage');
    const campaign = getCampaign(id);
    if (campaign.status === 'published') throw new ApiError(409, 'not-allowed', 'Take the campaign off the site before you delete it.');
    campaigns = campaigns.filter(item => item !== campaign);
    audit('campaign.delete', 'campaign', id, `Deleted “${campaign.name}”`);
  },

  async listCoupons(signal) { await pause(signal); need('promotions.view'); return coupons.map(couponView); },
  async saveCoupon(form) {
    await pause();
    need('promotions.manage');
    const saved = form.id ? getCoupon(form.id) : null;
    if (saved) checkVersion(saved, form.version);
    const coupon = cleanCoupon(form);
    const errors = validateCoupon(coupon);
    if (!errors.code && coupons.some(item => item !== saved && item.code === coupon.code)) errors.code = `${coupon.code} already exists.`;
    if (!errors.code && saved?.used && saved.code !== coupon.code) errors.code = 'This code has been used, so it can’t change. Pause it and add a new one.';
    fail(errors);
    const record = { ...coupon, id: saved?.id || nextId('coupon'), status: saved?.status || 'active', used: saved?.used || 0, version: (saved?.version || 0) + 1, updatedAt: now() };
    coupons = saved ? coupons.map(item => (item === saved ? record : item)) : [record, ...coupons];
    audit(saved ? 'coupon.update' : 'coupon.create', 'coupon', record.id, `${saved ? 'Edited' : 'Added'} ${record.code}`);
    return couponView(record);
  },
  async setCouponStatus(id, status, { version } = {}) {
    await pause();
    need('promotions.manage');
    const coupon = getCoupon(id);
    checkVersion(coupon, version);
    if (!['active', 'paused'].includes(status)) throw invalid({});
    Object.assign(coupon, { status, version: coupon.version + 1, updatedAt: now() });
    audit(`coupon.${status}`, 'coupon', id, `${status === 'paused' ? 'Paused' : 'Turned on'} ${coupon.code}`);
    return couponView(coupon);
  },
  async deleteCoupon(id) {
    await pause();
    need('promotions.manage');
    const coupon = getCoupon(id);
    if (coupon.used) throw new ApiError(409, 'in-use', 'This code has been used on orders, so it stays on record. Pause it instead.');
    coupons = coupons.filter(item => item !== coupon);
    audit('coupon.delete', 'coupon', id, `Deleted ${coupon.code}`);
  },
};

function assertFree(campaign) {
  const clash = campaignClash(campaign, campaigns);
  if (clash) throw invalid({ startsAt: `“${clash.name}” already uses the ${clash.part === 'hero' ? 'main banner' : 'announcement bar'} in this period. Change the dates, or turn that part off in one of them.` });
}
