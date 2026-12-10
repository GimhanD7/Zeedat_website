import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COMPANY, STORES } from '../src/config/company.js';
import { findInfoPage, footerColumns, footerLegalLinks, infoPages } from '../src/config/footer.js';
import { aboutContent, supportContent } from '../src/content/company.js';
import { faqGroups } from '../src/content/faq.js';
import { findPolicy, isPolicyComplete, policies } from '../src/content/policies.js';
import { sampleProducts } from '../src/mocks/products.js';
import { getBrand, getBrandDirectory, groupBrands } from '../src/services/brandService.js';
import { formatHours, getContactChannels, getSocialLinks, getStores } from '../src/services/companyService.js';
import { CONTACT_CONNECTED, CONTACT_TOPICS, buildMessage, emptyMessage, submitMessage, validateMessage } from '../src/services/contactService.js';
import { searchFaq } from '../src/utils/faqSearch.js';
import { directionsHref, mapEmbedUrl, readMapConfig, validLocation } from '../src/utils/maps.js';
import { describeRoute } from '../src/utils/pageMeta.js';
import { brandHref, hrefFor, infoHref, readRoute } from '../src/utils/routes.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const sampleStore = {
  id: 'x', name: 'Example', address: { line1: '1 Example Road', line2: '', city: 'Example Town', district: 'Kandy', postalCode: '20000' }, phone: '081 234 5678', email: 'store@example.com',
  hours: [{ days: 'Weekdays', opens: '09:00', closes: '18:30' }, { days: 'Sunday', closed: true }], services: ['Store pickup'], location: { lat: 7.29, lng: 80.63 },
};
const message = () => ({ topic: 'order', name: 'Sample Shopper', email: 'Shopper@Example.com', phone: '', reference: 'sample-1234', message: 'Where can I see the progress of my order?' });

/* ---------- Nothing invented ---------- */

test('no business detail is filled in without confirmation', () => {
  for (const key of ['email', 'phone', 'supportHours']) assert.equal(COMPANY[key], null, key);
  assert.ok(COMPANY.social.every(item => item.url === null));
  assert.equal(STORES.length, 1);
  assert.ok(Object.entries(STORES[0]).every(([key, value]) => key === 'id' || value === null), 'the store is a placeholder');
  assert.ok(getContactChannels().every(channel => channel.value === null && channel.href === null));
  assert.deepEqual(getSocialLinks(), []);
});

test('copy makes no claims about history, customers, reviews, prices or terms', () => {
  const copy = JSON.stringify([aboutContent, supportContent, faqGroups, policies]);
  assert.doesNotMatch(copy, /\bLKR\b|\bRs\b|[0-9]+[- ]?(day|hour|week|month|year|minute)|since [0-9]|founded|established|award|trusted by|leading|best|happy customers|testimonial|official|authori[sz]ed|free (delivery|shipping)|guarantee/i);
  assert.doesNotMatch(copy, /@|\+94|\b0[0-9]{9}\b/, 'no contact details in copy');
});

/* ---------- Configuration ---------- */

test('contact channels and social links: valid values become links, malformed ones stay unconfirmed', () => {
  const channels = getContactChannels({ phone: '011 234 5678', email: 'hello@example.com' }, '94771234567');
  assert.deepEqual(channels.map(channel => [channel.id, channel.value, channel.href.split('?')[0]]), [
    ['phone', '011 234 5678', 'tel:+94112345678'], ['email', 'hello@example.com', 'mailto:hello@example.com'], ['whatsapp', '+94771234567', 'https://wa.me/94771234567'],
  ]);
  assert.ok(getContactChannels({ phone: '123', email: 'nope' }, null).every(channel => channel.value === null && channel.href === null));
  const social = url => getSocialLinks({ social: [{ id: 'facebook', label: 'Facebook', hosts: ['facebook.com'], url }] }).length;
  assert.equal(social('https://www.facebook.com/example'), 1);
  for (const bad of ['http://facebook.com/x', 'https://facebook.com.evil.example/x', 'https://notfacebook.com/x', 'javascript:alert(1)', '']) assert.equal(social(bad), 0, bad);
});

test('stores: complete details are formatted, partial ones stay to be confirmed', () => {
  const [store] = getStores([sampleStore]);
  assert.deepEqual(store.addressLines, ['1 Example Road', 'Example Town 20000', 'Kandy District, Central Province', 'Sri Lanka']);
  assert.deepEqual(store.hours, [{ days: 'Weekdays', text: '9:00 am to 6:30 pm' }, { days: 'Sunday', text: 'Closed' }]);
  assert.equal(store.phone.href, 'tel:+94812345678');
  const [partial] = getStores([{ ...sampleStore, address: { line1: '1 Example Road' }, hours: [{ days: 'Weekdays', opens: '9', closes: '18:30' }], location: { lat: 200, lng: 80 } }]);
  assert.deepEqual([partial.addressLines, partial.hours, partial.location], [null, null, null]);
  assert.equal(formatHours([{ days: 'Daily', opens: '00:00', closes: '12:00' }])[0].text, '12:00 am to 12:00 pm');
});

test('maps: provider settings, embed and directions links', () => {
  const point = sampleStore.location;
  assert.deepEqual(readMapConfig({}), { provider: null, key: null });
  assert.deepEqual(readMapConfig({ VITE_MAP_PROVIDER: 'google' }), { provider: null, key: null }, 'google needs a key');
  const osm = readMapConfig({ VITE_MAP_PROVIDER: ' OpenStreetMap ' });
  assert.match(mapEmbedUrl(point, osm), /^https:\/\/www\.openstreetmap\.org\/export\/embed\.html\?bbox=80\.625000%2C7\.285000/);
  assert.match(directionsHref(point, osm), /^https:\/\/www\.openstreetmap\.org\/directions/);
  const google = readMapConfig({ VITE_MAP_PROVIDER: 'google', VITE_GOOGLE_MAPS_KEY: 'k&y' });
  assert.match(mapEmbedUrl(point, google), /key=k%26y&q=7\.29%2C80\.63$/);
  assert.equal(mapEmbedUrl(point, { provider: null }), null);
  assert.match(directionsHref(point, { provider: null }), /^https:\/\/www\.google\.com\/maps\/dir/);
  assert.equal(mapEmbedUrl(null, osm), null);
  assert.equal(validLocation({ lat: '7', lng: 80 }), null);
});

/* ---------- Pages and footer ---------- */

test('all requested pages exist, and the footer reaches every one of them', () => {
  assert.deepEqual(infoPages.map(page => page.slug).sort(), ['about', 'contact', 'delivery', 'faq', 'privacy', 'returns', 'stores', 'support', 'terms', 'warranty']);
  const links = new Set([...footerColumns.flatMap(column => column.links), ...footerLegalLinks].map(item => hrefFor(item.link)));
  for (const page of infoPages) {
    assert.ok(links.has(infoHref(page.slug)), page.slug);
    assert.equal(describeRoute(readRoute(infoHref(page.slug))).title, page.title);
  }
  assert.ok(links.has('#/brands'));
  assert.match(read('../src/layouts/MainLayout.jsx'), /<SiteFooter \/>/, 'one footer for every page');
});

test('links in page content resolve to described pages', () => {
  const links = [
    ...faqGroups.flatMap(group => group.items.map(item => item.link?.link)), ...Object.values(policies).flatMap(policy => policy.related.map(item => item.link)),
    ...supportContent.tasks.map(item => item.link), ...supportContent.reading.map(item => item.link), ...CONTACT_TOPICS.map(topic => topic.tip?.link), aboutContent.care.link.link,
  ].filter(Boolean);
  assert.ok(links.length > 20);
  for (const link of links) assert.ok(describeRoute(readRoute(hrefFor(link))), hrefFor(link));
  assert.equal(infoHref('contact', { topic: 'return' }), '#/info/contact?topic=return');
});

test('policies: five outlines, each section pending or factual, none presented as approved', () => {
  assert.deepEqual(Object.keys(policies), ['delivery', 'warranty', 'returns', 'privacy', 'terms']);
  for (const policy of Object.values(policies)) {
    assert.ok(findInfoPage(policy.slug));
    assert.equal(policy.effectiveDate, null);
    assert.equal(isPolicyComplete(policy), false);
    assert.equal(new Set(policy.sections.map(section => section.id)).size, policy.sections.length);
    for (const section of policy.sections) assert.notEqual(Boolean(section.body), Boolean(section.covers), `${policy.slug}/${section.id}`);
  }
  assert.equal(findPolicy('about'), null);
  assert.equal(isPolicyComplete({ effectiveDate: '2027-01-01', sections: [{ body: ['Text'] }] }), true);
});

test('questions: unique ids, and search matches every word', () => {
  const ids = faqGroups.flatMap(group => group.items.map(item => item.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(searchFaq(faqGroups, ' '), faqGroups);
  assert.deepEqual(searchFaq(faqGroups, 'FORGOT password').flatMap(group => group.items.map(item => item.id)), ['password']);
  assert.deepEqual(searchFaq(faqGroups, 'zzz'), []);
});

/* ---------- Contact form ---------- */

test('contact form: required answers, optional phone and reference, clear messages', () => {
  assert.deepEqual(Object.keys(validateMessage(emptyMessage())).sort(), ['email', 'message', 'name', 'topic']);
  assert.deepEqual(validateMessage(message()), {});
  assert.match(validateMessage({ ...message(), phone: '12' }).phone, /Sri Lankan phone number/);
  assert.match(validateMessage({ ...message(), reference: '<x>' }).reference, /letters, numbers and dashes/);
  assert.equal(validateMessage({ ...message(), topic: 'other', reference: '<x>' }).reference, undefined, 'a hidden field never blocks the form');
  assert.match(validateMessage({ ...message(), message: 'Hi' }).message, /little more detail/);
  assert.equal(emptyMessage('return').topic, 'return');
  assert.equal(emptyMessage('unknown').topic, '');
});

test('contact messages are normalised and honestly reported as not sent', async () => {
  const body = buildMessage(message());
  assert.equal(body.email, 'shopper@example.com');
  assert.equal(body.reference, 'SAMPLE-1234');
  assert.equal(body.phone, null);
  assert.equal(buildMessage({ ...message(), topic: 'other' }).reference, null);
  assert.equal(CONTACT_CONNECTED, false);
  assert.deepEqual(await submitMessage(message()), { status: 'not-connected' });
  await assert.rejects(submitMessage(emptyMessage()));
});

/* ---------- Brands ---------- */

test('brand directory: A to Z, real product counts, and every product brand has a page', () => {
  const directory = getBrandDirectory();
  assert.equal(new Set(directory.map(brand => brand.slug)).size, directory.length);
  assert.equal(directory.reduce((sum, brand) => sum + brand.productCount, 0), sampleProducts.filter(item => item.brand).length);
  const groups = groupBrands(directory);
  assert.deepEqual(groups.map(group => group.letter), groups.map(group => group.letter).sort());
  for (const slug of new Set(sampleProducts.map(item => item.brand).filter(Boolean))) {
    const brand = getBrand(slug);
    assert.equal(brand.categories.reduce((sum, category) => sum + category.count, 0), brand.productCount);
    assert.ok(brand.products.length > 0 && brand.products.length <= 8);
    assert.ok(describeRoute(readRoute(brandHref(slug))), `${slug} is linked from its product pages`);
  }
  assert.equal(getBrand('unknown'), null);
});
