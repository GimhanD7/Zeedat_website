import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CAMPAIGN_FIELDS, CONTENT_DOCUMENTS, LINK_TARGETS, SECTION_TYPES } from '../src/config/content.js';
import { mockAdminBackend as backend } from '../src/mocks/mockAdminBackend.js';
import { httpAdminBackend } from '../src/services/adminBackend.http.js';
import { currentCompany, getContactChannels, getStores } from '../src/services/companyService.js';
import { getHomepageContent } from '../src/services/homepageService.js';
import { DEFAULT_DOCUMENTS, siteContent, useSiteStore } from '../src/store/siteStore.js';
import { campaignClash, campaignState, cleanCampaign, cleanDocument, cleanLink, couponState, emptyCoupon, emptyFields, newSection, usesImage, validateCampaign, validateDocument, withCampaigns } from '../src/utils/content.js';
import { HOMEPAGE_SECTION_TYPES } from '../src/utils/homepageContent.js';
import { nowInSriLanka } from '../src/utils/dates.js';
import { hrefFor } from '../src/utils/routes.js';

const clone = value => structuredClone(value);
const fails = (status, field) => error => error.status === status && (!field || field in error.fields);
const campaign = changes => ({ ...emptyFields(CAMPAIGN_FIELDS), name: 'Test campaign', startsAt: '2026-01-01T09:00', endsAt: '2099-01-01T09:00', ...changes });
const announcement = { enabled: true, message: 'Test message', link: null, note: '' };

test('every homepage section type has an editor, and every default document is valid and loses nothing when cleaned', () => {
  assert.deepEqual(Object.keys(SECTION_TYPES).sort(), [...HOMEPAGE_SECTION_TYPES].sort());
  assert.deepEqual(Object.keys(CONTENT_DOCUMENTS), Object.keys(DEFAULT_DOCUMENTS));
  for (const [key, value] of Object.entries(DEFAULT_DOCUMENTS)) {
    const cleaned = cleanDocument(key, value);
    assert.deepEqual(validateDocument(key, cleaned), {}, key);
    const strings = input => JSON.stringify(input).match(/"[^"]{4,}"/g).filter(item => !/^"(?:[a-zA-Z]+)"$/.test(item));
    const kept = new Set(strings(cleaned));
    for (const item of strings(value)) assert.ok(kept.has(item), `${key} lost ${item}`);
  }
});

test('content is structured: no markup, scripts, free addresses or unknown keys survive', () => {
  const homepage = clone(DEFAULT_DOCUMENTS.homepage);
  homepage.sections[0].props.title = '<script>alert(1)</script>';
  homepage.sections[0].props.accent = '';
  homepage.sections[0].props.html = '<b>x</b>';
  homepage.sections[0].props.primary.link = { route: 'javascript:alert(1)', href: 'https://evil.example' };
  homepage.sections.push({ id: 'x', type: 'html', enabled: true, props: {} });
  const cleaned = cleanDocument('homepage', homepage);
  assert.equal(cleaned.sections.some(section => section.type === 'html'), false);
  assert.equal('html' in cleaned.sections[0].props, false);
  assert.equal(cleaned.sections[0].props.primary.link, null);
  const errors = validateDocument('homepage', cleaned);
  assert.match(errors['hero-title'], /plain text/);
  assert.ok(errors['hero-primary']);
  assert.deepEqual(cleanLink({ route: 'info', slug: 'faq', href: 'https://evil.example' }), { route: 'info', slug: 'faq' });
  for (const target of LINK_TARGETS) assert.ok(hrefFor({ ...target.link, slug: 'x', id: 'x' }).startsWith('#'), target.id);
  const business = cleanDocument('business', { social: { facebook: 'https://facebook.com.evil.example/x', instagram: 'javascript:alert(1)' } });
  assert.deepEqual(Object.keys(validateDocument('business', business)).sort(), ['social-facebook', 'social-instagram']);
  const admin = new URL('../src/', import.meta.url);
  for (const folder of ['admin/content/', 'admin/pages/content/', 'components/home/', 'components/footer/']) {
    for (const name of readdirSync(new URL(folder, admin))) assert.doesNotMatch(readFileSync(new URL(folder + name, admin), 'utf8'), /dangerouslySetInnerHTML|innerHTML|eval\(/, name);
  }
});

test('homepage rules: one main banner, unique single-use sections, hidden sections may be unfinished', () => {
  const homepage = cleanDocument('homepage', DEFAULT_DOCUMENTS.homepage);
  const hidden = newSection('productRail', homepage.sections);
  assert.equal(hidden.enabled, false);
  homepage.sections.push(hidden);
  assert.deepEqual(validateDocument('homepage', homepage), {});
  hidden.enabled = true;
  assert.deepEqual(Object.keys(validateDocument('homepage', homepage)), [`${hidden.id}-title`, `${hidden.id}-products`]);
  homepage.sections.pop();
  homepage.sections[0].enabled = false;
  assert.ok(validateDocument('homepage', homepage).sections);
  homepage.sections[0].enabled = true;
  homepage.sections.push({ ...clone(homepage.sections.at(-1)), id: 'newsletter-2' });
  assert.match(validateDocument('homepage', homepage).sections, /used once/);
  homepage.sections.pop();
  homepage.sections.find(section => section.type === 'newsletter').enabled = false;
  assert.ok(validateDocument('homepage', homepage)['offers-empty-link'], 'a link to a hidden section is caught');
  assert.ok(validateDocument('homepage', cleanDocument('homepage', DEFAULT_DOCUMENTS.homepage), { hasProduct: id => id !== 's-001' })['featured-products']);
});

test('footer keeps its legal links; store hours and coordinates are checked', () => {
  const footer = cleanDocument('footer', DEFAULT_DOCUMENTS.footer);
  footer.legal.pop();
  assert.match(validateDocument('footer', footer).legal, /terms/);
  const store = hours => cleanDocument('business', { contact: { phone: '123' }, stores: [{ name: 'Test store', lat: '60', hours: [hours] }] });
  const errors = validateDocument('business', store({ days: 'Daily', opens: '18:00', closes: '09:00' }));
  assert.deepEqual(Object.keys(errors).sort(), ['contact-phone', 'stores-0-hours-0-opens', 'stores-0-lat']);
  assert.equal(validateDocument('business', store({ days: 'Sunday', closed: true }))['stores-0-hours-0-opens'], undefined);
});

test('draft, publish and discard: visitors see only what is published', async () => {
  const before = siteContent().footer.tagline;
  let footer = await backend.getContent('footer');
  assert.equal(footer.hasChanges, false);
  footer = await backend.saveContent('footer', { ...footer.draft, tagline: 'Test tagline' }, { version: footer.version });
  assert.equal(footer.hasChanges, true);
  assert.equal(siteContent().footer.tagline, before, 'a draft is not public');
  await assert.rejects(backend.saveContent('footer', footer.draft, { version: footer.version - 1 }), fails(409));
  footer = await backend.publishContent('footer', { version: footer.version });
  assert.equal(siteContent().footer.tagline, 'Test tagline');
  assert.equal(footer.hasChanges, false);
  footer = await backend.saveContent('footer', { ...footer.draft, tagline: '' }, { version: footer.version });
  await assert.rejects(backend.publishContent('footer', { version: footer.version }), fails(422, 'tagline'), 'an unfinished draft can be saved but not published');
  footer = await backend.discardContent('footer', { version: footer.version });
  assert.equal(footer.draft.tagline, 'Test tagline');
  assert.deepEqual((await backend.listAudit({ type: 'content', id: 'footer' })).map(entry => entry.action).slice(0, 4), ['content.discard', 'content.save', 'content.publish', 'content.save']);
});

test('contact details reach the storefront only when published, in the shapes its pages use', async () => {
  assert.equal(getStores()[0].name, null, 'the placeholder store shows until one is published');
  const record = await backend.getContent('business');
  const draft = clone(record.draft);
  draft.contact = { phone: '011 234 5678', email: 'store@example.com', whatsapp: '077 123 4567' };
  draft.social.facebook = 'https://www.facebook.com/example';
  draft.stores = [{ name: 'Test store', line1: '1 Example Road', city: 'Example Town', district: 'Kandy', phone: '', email: '', hours: [{ days: 'Sunday', closed: true }], lat: '7.29', lng: '80.63' }];
  const saved = await backend.saveContent('business', draft, { version: record.version });
  await backend.publishContent('business', { version: saved.version });
  assert.deepEqual(getContactChannels().map(channel => channel.value), ['011 234 5678', 'store@example.com', '+94771234567']);
  assert.equal(currentCompany().social.find(item => item.id === 'facebook').url, 'https://www.facebook.com/example');
  const [store] = getStores();
  assert.deepEqual([store.name, store.location, store.hours], ['Test store', { lat: 7.29, lng: 80.63 }, [{ days: 'Sunday', text: 'Closed' }]]);
});

test('campaigns: state follows the dates, running ones replace only their parts, clashes are refused', async () => {
  const now = '2026-06-10T12:00';
  assert.match(nowInSriLanka(), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  const item = campaign({ status: 'published', startsAt: '2026-06-01T00:00', endsAt: '2026-06-30T00:00' });
  assert.deepEqual([now, '2026-05-31T23:59', '2026-06-30T00:00'].map(time => campaignState(item, time)), ['running', 'scheduled', 'ended']);
  assert.equal(campaignState({ ...item, status: 'draft' }, now), 'draft');
  assert.ok(validateCampaign(cleanCampaign(campaign({})), { publish: true }).name, 'an empty campaign is refused');
  assert.ok(validateCampaign(cleanCampaign(campaign({ announcement, endsAt: '2025-01-01T09:00' }))).endsAt);
  assert.equal(campaignClash({ ...item, id: 'a', announcement }, [{ ...item, id: 'b', announcement: { enabled: false } }]), null);
  const site = { homepage: DEFAULT_DOCUMENTS.homepage, navigation: DEFAULT_DOCUMENTS.navigation };
  const hero = { ...site.homepage.sections[0].props, enabled: true, title: 'Campaign title' };
  const shown = withCampaigns(site, [{ hero, announcement: { enabled: false }, offers: [{ product: 's-040', label: 'Offer' }] }]);
  assert.equal(shown.homepage.sections[0].props.title, 'Campaign title');
  assert.equal(shown.navigation, site.navigation);
  assert.deepEqual(shown.homepage.sections.find(section => section.type === 'specialOffers').props.offers, [{ product: 's-040', label: 'Offer' }]);
  assert.equal(site.homepage.sections[0].props.title, 'The tech you reach for first.', 'the published homepage is not changed');

  let first = await backend.saveCampaign(campaign({ announcement }));
  assert.equal(first.state, 'draft');
  assert.notEqual(siteContent().navigation.announcement.message, 'Test message');
  first = await backend.setCampaignStatus(first.id, 'published', { version: first.version });
  assert.equal(first.state, 'running');
  assert.equal(siteContent().navigation.announcement.message, 'Test message');
  const second = await backend.saveCampaign(campaign({ name: 'Second', announcement }));
  await assert.rejects(backend.setCampaignStatus(second.id, 'published', { version: second.version }), fails(422, 'startsAt'));
  await assert.rejects(backend.deleteCampaign(first.id), fails(409));
  first = await backend.setCampaignStatus(first.id, 'draft', { version: first.version });
  assert.notEqual(siteContent().navigation.announcement.message, 'Test message', 'the site goes back');
});

test('coupons: rules, states and used codes', async () => {
  const save = changes => backend.saveCoupon({ ...emptyCoupon(), code: 'test-5', value: '5', ...changes });
  const coupon = await save({});
  assert.deepEqual([coupon.code, coupon.value, coupon.state], ['TEST-5', 5, 'active']);
  await assert.rejects(save({}), fails(422, 'code'), 'codes are unique');
  await assert.rejects(save({ code: 'X' }), fails(422, 'code'));
  await assert.rejects(save({ code: 'BIG', value: '101' }), fails(422, 'value'));
  await assert.rejects(save({ code: 'DATES', startsOn: '2026-02-02', endsOn: '2026-02-01' }), fails(422, 'endsOn'));
  await assert.rejects(save({ code: 'LIMIT', usageLimit: '1.5' }), fails(422, 'usageLimit'));
  const today = '2026-06-10';
  assert.deepEqual([{ status: 'paused' }, { status: 'active', startsOn: '2026-06-11' }, { status: 'active', endsOn: '2026-06-09' }, { status: 'active', usageLimit: 2, used: 2 }, { status: 'active', endsOn: today }].map(item => couponState(item, today)), ['paused', 'scheduled', 'ended', 'used-up', 'active']);
});

test('media: an image in use cannot be deleted, and descriptions are required', async () => {
  const { items } = await backend.listMedia({ q: 'laptop' });
  assert.equal(items.length, 1);
  assert.ok(items[0].usedIn.includes('Homepage'));
  await assert.rejects(backend.deleteMedia(items[0].id), fails(409));
  await assert.rejects(backend.updateMedia(items[0].id, { alt: ' ' }), fails(422, 'alt'));
  await assert.rejects(backend.uploadMedia({ name: 'page.html', type: 'text/html', size: 10 }), fails(422, 'file'));
  assert.equal(usesImage({ a: [{ b: { src: '/x.png' } }] }, '/x.png'), true);
});

test('permissions: editors prepare drafts, only publishers publish, and both backends match', async () => {
  await backend.previewRole('editor');
  const seo = await backend.getContent('seo');
  const saved = await backend.saveContent('seo', seo.draft, { version: seo.version });
  await assert.rejects(backend.publishContent('seo', { version: saved.version }), fails(403));
  await assert.rejects(backend.saveCoupon(emptyCoupon()), fails(403));
  await backend.previewRole('sales');
  await assert.rejects(backend.listContent(), fails(403));
  await backend.previewRole('owner');
  assert.deepEqual(Object.keys(httpAdminBackend).filter(key => !['signIn', 'signOut', 'changePassword'].includes(key)).sort(), Object.keys(backend).filter(key => key !== 'previewRole').sort());
});

test('the homepage service follows the published document', async () => {
  useSiteStore.getState().reset();
  const homepage = clone(DEFAULT_DOCUMENTS.homepage);
  homepage.sections.reverse();
  homepage.sections[0].enabled = false;
  useSiteStore.getState().apply({ homepage });
  const { sections } = await getHomepageContent();
  assert.equal(sections.at(-1).type, 'hero');
  assert.equal(sections.some(section => section.type === 'newsletter'), false);
  useSiteStore.getState().reset();
});
