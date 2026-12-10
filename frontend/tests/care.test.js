import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATTACHMENT_LIMITS, DEVICE_TYPES, OTHER, REPAIR_STAGES, SERVICE_TYPES, TIME_PREFERENCES, isRepairOpen, repairStageLabel, serviceTypesFor, topicsFor } from '../src/config/care.js';
import { REPAIR_STAGES as ACCOUNT_STAGES } from '../src/config/account.js';
import { careContent } from '../src/content/care.js';
import { PREVIEW_ACCOUNT } from '../src/mocks/accountData.js';
import { SAMPLE_REPAIRS, SAMPLE_REPAIR_CONTACT } from '../src/mocks/careData.js';
import { mockAccountBackend, resetMockAccountBackend } from '../src/mocks/mockAccountBackend.js';
import { listRepairs } from '../src/services/accountService.js';
import {
  BOOKING_WINDOW_DAYS, buildRepairRequest, changeAnswer, deviceName, emptyRequest, findCareService, getDevices, loadRepairConfirmation, normalizeReference,
  resetMockCare, submitRepairRequest, toRepairConfirmation, trackRepair, validateRepairRequest, validateTracking,
} from '../src/services/careService.js';
import { checkAttachments } from '../src/utils/attachments.js';
import { addDays, formatCalendarDate, isCalendarDate, todayInSriLanka } from '../src/utils/dates.js';
import { toRepairView } from '../src/utils/repairView.js';
import { careServiceHref, hrefFor, readRoute, repairBookingHref, repairRequestedHref, repairTrackingHref, repairsHref, safeNextPath } from '../src/utils/routes.js';
import { whatsappSupportHref } from '../src/utils/whatsapp.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const today = todayInSriLanka();
const request = () => ({
  ...emptyRequest(), deviceType: 'mobile-phone', serviceType: 'repair', brand: 'brand-a', model: 'Sample phone A1', topic: 'screen',
  description: 'The screen is cracked and misses some touches.', date: addDays(today, 3), alternativeDate: '', time: 'morning',
  name: 'Sample Shopper', phone: '077 765 4321', email: 'Shopper@Example.com',
});

/* ---------- Workflow ---------- */

test('service workflow: the seven stages in order, shared with the account', () => {
  assert.deepEqual(REPAIR_STAGES.map(stage => stage.label), [
    'Request Received', 'Device Inspection', 'Quotation Pending', 'Customer Approval', 'Repair In Progress', 'Ready for Collection', 'Completed',
  ]);
  assert.equal(ACCOUNT_STAGES, REPAIR_STAGES);
  assert.equal(repairStageLabel('cancelled'), 'Cancelled');
  assert.deepEqual(['request-received', 'ready-for-collection', 'completed', 'cancelled'].map(isRepairOpen), [true, true, false, false]);
});

test('sample repairs follow the workflow, in time order, with no invented quotation', () => {
  const ids = REPAIR_STAGES.map(stage => stage.id);
  for (const repair of SAMPLE_REPAIRS) {
    assert.match(repair.reference, /^REPAIR-SAMPLE-/);
    assert.equal(repair.quote, null);
    assert.equal(repair.status, repair.history.at(-1).status);
    const reached = repair.history.map(entry => entry.status).filter(status => status !== 'cancelled');
    assert.deepEqual(reached, ids.slice(0, reached.length), `${repair.reference} skips a stage`);
    const times = repair.history.map(entry => Date.parse(entry.at));
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
  }
  const view = toRepairView({ ...SAMPLE_REPAIRS[0], contact: SAMPLE_REPAIR_CONTACT });
  assert.equal(view.statusLabel, 'Customer Approval');
  assert.deepEqual(view.timeline.map(step => step.state), ['done', 'done', 'done', 'current', 'upcoming', 'upcoming', 'upcoming']);
  assert.equal('contact' in view, false, 'contact details are not part of the display shape');
});

/* ---------- Content ---------- */

test('care content: four service pages, valid links and questions, no prices, times or guarantees', () => {
  assert.deepEqual(careContent.services.map(service => service.slug), ['mobile-phones', 'laptops', 'desktop-computers', 'hardware-upgrades']);
  const faqIds = careContent.faqs.map(item => item.id);
  assert.equal(new Set(faqIds).size, faqIds.length);
  for (const service of careContent.services) {
    assert.ok(service.problems.length && service.prepare.length);
    assert.ok(service.faqs.every(id => faqIds.includes(id)), service.slug);
    assert.match(hrefFor(service.related.link), /^#\/shop\//);
    if (service.image) assert.match(service.alt, /^Concept image/);
    if (service.book.device) assert.ok(DEVICE_TYPES.some(type => type.value === service.book.device));
    assert.ok(SERVICE_TYPES.some(type => type.value === service.book.service));
  }
  const copy = JSON.stringify(careContent) + JSON.stringify(REPAIR_STAGES);
  assert.doesNotMatch(copy, /\bLKR\b|\bRs\b|[0-9]+ ?(minutes?|hours?|days?|weeks?|months?|years?|%)|same[- ]day|free of charge|money back|no fix/i);
  for (const id of ['cost', 'time', 'location', 'guarantee']) assert.match(careContent.faqs.find(item => item.id === id).answer, /to be confirmed|isn’t published yet/, id);
  assert.equal(findCareService('tablets'), null);
});

/* ---------- Booking form ---------- */

test('booking options: upgrades exclude phones, every service and device has topics and models', () => {
  assert.deepEqual(serviceTypesFor('mobile-phone').map(type => type.value), ['repair']);
  for (const device of DEVICE_TYPES) {
    assert.ok(getDevices(device.value).every(brand => brand.models.length));
    for (const service of serviceTypesFor(device.value)) assert.ok(topicsFor(service.value, device.value).some(topic => topic.value === 'not-sure'));
  }
  assert.deepEqual(TIME_PREFERENCES.map(item => item.label), ['Any time', 'Morning', 'Afternoon'], 'no clock times: opening hours are not confirmed');
});

test('changing an answer clears what depended on it', () => {
  const filled = { ...request(), deviceType: 'laptop', serviceType: 'upgrade', topic: 'memory' };
  const phone = changeAnswer(filled, 'deviceType', 'mobile-phone');
  assert.deepEqual([phone.brand, phone.model, phone.topic, phone.serviceType], ['', '', '', 'repair']);
  assert.equal(phone.description, filled.description, 'typed text is kept');
  assert.equal(changeAnswer(request(), 'brand', 'brand-b').model, '');
  assert.equal(changeAnswer(request(), 'serviceType', 'upgrade').topic, '');
});

test('booking validation: required answers, unlisted devices, dates and messages', () => {
  assert.deepEqual(validateRepairRequest(request()), {});
  assert.deepEqual(Object.keys(validateRepairRequest(emptyRequest())).sort(), ['date', 'description', 'deviceType', 'email', 'name', 'phone']);
  const other = { ...request(), brand: OTHER, model: '', otherBrand: '', otherModel: '' };
  assert.deepEqual(Object.keys(validateRepairRequest(other)).sort(), ['otherBrand', 'otherModel']);
  assert.deepEqual(validateRepairRequest({ ...other, otherBrand: 'My brand', otherModel: 'Not sure' }), {});
  assert.ok(validateRepairRequest({ ...request(), model: 'Sample laptop A14' }).model, 'the model must belong to the brand and device');
  assert.ok(validateRepairRequest({ ...request(), serviceType: 'upgrade' }).serviceType, 'phones cannot be upgraded');
  assert.match(validateRepairRequest({ ...request(), description: 'Broken' }).description, /little more detail/);
  assert.match(validateRepairRequest({ ...request(), date: addDays(today, -1) }).date, /today or a later date/);
  assert.equal(validateRepairRequest({ ...request(), date: today }).date, undefined);
  assert.match(validateRepairRequest({ ...request(), date: addDays(today, BOOKING_WINDOW_DAYS + 1) }).date, /next 6 months/);
  assert.match(validateRepairRequest({ ...request(), alternativeDate: request().date }).alternativeDate, /different date/);
});

test('calendar dates use Sri Lanka time and reject impossible dates', () => {
  assert.equal(todayInSriLanka(new Date('2026-12-09T18:29:00Z')), '2026-12-09');
  assert.equal(todayInSriLanka(new Date('2026-12-09T18:31:00Z')), '2026-12-10', 'midnight in Colombo is 18:30 UTC');
  assert.equal(isCalendarDate('2026-02-30'), false);
  assert.equal(isCalendarDate('10/12/2026'), false);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.match(formatCalendarDate('2026-12-14'), /Monday/);
});

test('image attachments: type, size, count and duplicates are checked with reasons', () => {
  const file = (name, type = 'image/jpeg', size = 1000) => ({ name, type, size, lastModified: 1 });
  const first = checkAttachments([], [file('a.jpg'), file('b.pdf', 'application/pdf'), file('c.svg', 'image/svg+xml'), file('d.png', 'image/png', ATTACHMENT_LIMITS.maxBytes + 1), file('e.webp', 'image/webp', 0), file('a.jpg')]);
  assert.deepEqual(first.accepted.map(item => item.name), ['a.jpg']);
  assert.deepEqual(first.rejected.map(item => item.name), ['b.pdf', 'c.svg', 'd.png', 'e.webp', 'a.jpg']);
  assert.match(first.rejected[0].reason, /JPG, PNG, WebP/);
  assert.match(first.rejected[2].reason, /larger than 5\.0 MB/);
  const second = checkAttachments(first.accepted, [file('1.jpg'), file('2.jpg'), file('3.jpg')]);
  assert.equal(second.accepted.length, ATTACHMENT_LIMITS.maxFiles - 1);
  assert.match(second.rejected[0].reason, /up to 3 images/);
});

/* ---------- Requests and tracking ---------- */

test('request body: normalised, an appointment request only, images described but not read', () => {
  const body = buildRepairRequest(request(), { attachments: [{ name: 'private-name.jpg', type: 'image/jpeg', size: 10 }] });
  assert.deepEqual(body.device, { type: 'mobile-phone', name: 'Brand A Sample phone A1', listed: true });
  assert.equal(body.contact.phone, '+94777654321');
  assert.equal(body.contact.email, 'shopper@example.com');
  assert.equal(body.appointment.status, 'requested');
  assert.deepEqual(body.attachments, [{ type: 'image/jpeg', size: 10 }]);
  assert.equal(deviceName({ ...request(), brand: OTHER, otherBrand: ' X ', otherModel: ' 10 ' }), 'X 10');
  assert.throws(() => buildRepairRequest(emptyRequest()), /Check your details/);
});

test('submit and track: the reference alone is not enough, and wrong details look the same', async () => {
  resetMockCare();
  const result = await submitRepairRequest(request());
  assert.match(result.reference, /^REPAIR-SAMPLE-[2-9A-HJ-NP-Z]{8}$/);
  const tracked = await trackRepair({ reference: ` ${result.reference.toLowerCase()} `, contact: '+94 77 765 4321' });
  assert.equal(tracked.status, 'request-received');
  assert.equal(tracked.timeline.length, 7);
  assert.equal((await trackRepair({ reference: result.reference, contact: 'SHOPPER@example.com' })).reference, result.reference);
  assert.equal(JSON.stringify(tracked).includes('777654321'), false, 'the answer does not repeat contact details');
  const wrongContact = await trackRepair({ reference: result.reference, contact: 'other@example.com' }).catch(error => error);
  const wrongReference = await trackRepair({ reference: 'REPAIR-SAMPLE-ZZZZ', contact: 'shopper@example.com' }).catch(error => error);
  assert.equal(wrongContact.status, 404);
  assert.equal(wrongContact.message, wrongReference.message);
  await assert.rejects(submitRepairRequest(emptyRequest()));
  const controller = new AbortController();
  const pending = submitRepairRequest(request(), { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  resetMockCare();
});

test('tracking validation and reference clean-up', () => {
  assert.equal(normalizeReference(' repair-sample-0142 '), 'REPAIR-SAMPLE-0142');
  assert.deepEqual(Object.keys(validateTracking({ reference: '', contact: '' })).sort(), ['contact', 'reference']);
  assert.match(validateTracking({ reference: '0142', contact: 'a@b.co' }).reference, /full reference/);
  assert.match(validateTracking({ reference: 'REPAIR-SAMPLE-0142', contact: '12' }).contact, /Sri Lankan phone number/);
  assert.deepEqual(validateTracking({ reference: 'REPAIR-SAMPLE-0142', contact: '0771234567' }), {});
});

test('the tab copy holds no personal details, and the form never uses web storage', async () => {
  const confirmation = toRepairConfirmation(await submitRepairRequest(request()));
  assert.doesNotMatch(JSON.stringify(confirmation), /Shopper|777654321|example\.com|cracked/i);
  assert.equal(loadRepairConfirmation('REPAIR-SAMPLE-UNKNOWN'), null);
  for (const path of ['../src/pages/care/RequestPages.jsx', '../src/components/care/ImageAttachments.jsx']) assert.doesNotMatch(read(path), /localStorage|sessionStorage|saveJSON|fetch\(/, path);
  resetMockCare();
});

test('requests sent while signed in join the service history; guest requests do not', async () => {
  resetMockAccountBackend();
  const { user } = await mockAccountBackend.signIn(PREVIEW_ACCOUNT);
  const mine = await submitRepairRequest(request(), { customerId: user.id });
  const guest = await submitRepairRequest(request());
  const history = await listRepairs();
  assert.equal(history[0].reference, mine.reference);
  assert.equal(history.length, SAMPLE_REPAIRS.length + 1);
  assert.ok(!history.some(item => item.reference === guest.reference));
  assert.equal('contact' in history[0], false);
  resetMockAccountBackend();
  resetMockCare();
});

/* ---------- Links ---------- */

test('care routes, booking links and WhatsApp placeholder', () => {
  assert.deepEqual(readRoute(repairsHref()), { type: 'repairs' });
  assert.deepEqual(readRoute(careServiceHref('laptops')), { type: 'repairs', section: 'service', service: 'laptops' });
  assert.equal(repairBookingHref({ device: 'laptop', service: 'upgrade' }), '#/repairs/book?device=laptop&service=upgrade');
  assert.equal(repairBookingHref(), '#/repairs/book');
  assert.deepEqual(readRoute(repairTrackingHref('REPAIR-1')), { type: 'repairs', section: 'track' });
  assert.deepEqual(readRoute(repairRequestedHref('REPAIR-1')), { type: 'repairs', section: 'requested', reference: 'REPAIR-1' });
  assert.deepEqual(readRoute('#/repairs/laptops/extra'), { type: 'not-found' });
  assert.equal(hrefFor({ route: 'repairs', section: 'track' }), '#/repairs/track');
  assert.equal(safeNextPath('/repairs/book?device=laptop'), '/repairs/book?device=laptop');
  assert.equal(whatsappSupportHref({ number: null, reference: 'REPAIR-1' }), null, 'no number: the page shows "to be confirmed"');
  assert.match(decodeURIComponent(whatsappSupportHref({ number: '94771234567', reference: 'REPAIR-1' })), /Reference: REPAIR-1/);
});
