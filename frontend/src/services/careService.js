/*
 * ZEEDAT Care boundary. Pages call these functions only:
 *   GET  /care/devices    -> loadDevices
 *   POST /care/requests   -> submitRepairRequest (multipart: the answers and any photos)
 *   POST /care/track      -> trackRepair ({ reference, contact }, rate limited)
 *   GET  /account/repairs -> accountService.listRepairs
 * With sample data nothing leaves the browser: requests live in this module's
 * memory until the page is reloaded, and chosen images are never uploaded.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import {
  DESCRIPTION_MAX, DESCRIPTION_MIN, DEVICE_TYPES, OTHER, TIME_PREFERENCES, serviceTypesFor, topicsFor,
} from '../config/care.js';
import { normalizeSriLankanPhone } from '../config/sriLanka.js';
import { careContent } from '../content/care.js';
import { SAMPLE_DEVICES, SAMPLE_REPAIRS, SAMPLE_REPAIR_CONTACT } from '../mocks/careData.js';
import { mockAccountBackend } from '../mocks/mockAccountBackend.js';
import { addDays, isCalendarDate, todayInSriLanka } from '../utils/dates.js';
import { emailError } from '../utils/email.js';
import { loadJSON, saveJSON } from '../utils/persist.js';
import { labelOf, toRepairView } from '../utils/repairView.js';
import { hasErrors, rules, validate } from '../utils/validation.js';
import { simulate } from '../utils/simulate.js';
import { ApiError, apiRequest } from './apiClient.js';

const DELAY_MS = 500;
const CONFIRMATION_KEY = 'zeedat.repair-confirmations.v1';
const KEEP_CONFIRMATIONS = 3;
/** Keeps date typos out; not a booking policy. */
export const BOOKING_WINDOW_DAYS = 180;

const clean = value => String(value ?? '').trim();

/* ---------- Content and devices ---------- */

export const getCareContent = () => careContent;
export const findCareService = slug => careContent.services.find(service => service.slug === slug) || null;
let devices = SAMPLE_MODE ? SAMPLE_DEVICES : null; // { deviceType: [{ value, label, models }] }
export const getDevices = deviceType => devices?.[deviceType] || [];

/** Loads the brands and models for the booking form, once per visit. */
export async function loadDevices() {
  devices ||= await apiRequest('/care/devices');
  return devices;
}

/** The device as one line, e.g. 'Brand A Sample phone A1'. */
export function deviceName(values) {
  const brand = values.brand === OTHER ? clean(values.otherBrand) : labelOf(getDevices(values.deviceType), values.brand);
  const model = values.brand === OTHER || values.model === OTHER ? clean(values.otherModel) : clean(values.model);
  return [brand, model].filter(Boolean).join(' ');
}

/* ---------- Booking ---------- */

export const emptyRequest = () => ({
  deviceType: '', serviceType: 'repair', brand: '', otherBrand: '', model: '', otherModel: '',
  topic: '', description: '', date: '', alternativeDate: '', time: 'any', name: '', phone: '', email: '',
});

/** Changes one answer and clears the answers that depended on the old one. */
export function changeAnswer(values, field, value) {
  const next = { ...values, [field]: value };
  if (field === 'deviceType') {
    Object.assign(next, { brand: '', otherBrand: '', model: '', otherModel: '', topic: '' });
    if (!serviceTypesFor(value).some(service => service.value === next.serviceType)) next.serviceType = 'repair';
  }
  if (field === 'serviceType') next.topic = '';
  if (field === 'brand') Object.assign(next, { otherBrand: '', model: '', otherModel: '' });
  if (field === 'model') next.otherModel = '';
  return next;
}

function dateError(value, today, { optional = false } = {}) {
  if (!value) return optional ? null : 'Choose the date you’d prefer.';
  if (!isCalendarDate(value)) return 'Enter a valid date.';
  if (value < today) return 'Choose today or a later date.';
  return value > addDays(today, BOOKING_WINDOW_DAYS) ? 'Choose a date within the next 6 months.' : null;
}

/** { field: message } for the booking form; empty when it can be sent. */
export function validateRepairRequest(values, today = todayInSriLanka()) {
  const otherBrand = values.brand === OTHER;
  const otherModel = otherBrand || values.model === OTHER;
  return validate({
    deviceType: [value => (DEVICE_TYPES.some(type => type.value === value) ? null : 'Choose the type of device.')],
    serviceType: [value => (!values.deviceType || serviceTypesFor(values.deviceType).some(type => type.value === value) ? null : 'Choose the service you need.')],
    brand: [value => (!values.deviceType || otherBrand || getDevices(values.deviceType).some(item => item.value === value) ? null : 'Choose the brand, or “My brand isn’t listed”.')],
    otherBrand: [value => (otherBrand && !clean(value) ? 'Enter the brand.' : null), rules.maxLength(60, 'the brand')],
    model: [value => (!values.brand || otherModel || getDevices(values.deviceType).find(item => item.value === values.brand)?.models.includes(value) ? null : 'Choose the model, or “My model isn’t listed”.')],
    otherModel: [value => (otherModel && !clean(value) ? 'Enter the model, or “Not sure”.' : null), rules.maxLength(80, 'the model')],
    topic: [value => (!values.deviceType || topicsFor(values.serviceType, values.deviceType).some(item => item.value === value) ? null : 'Choose what you need help with.')],
    description: [value => {
      const { length } = clean(value);
      if (!length) return values.serviceType === 'upgrade' ? 'Describe what you want to upgrade and why.' : 'Describe the problem.';
      if (length < DESCRIPTION_MIN) return `Add a little more detail (at least ${DESCRIPTION_MIN} characters).`;
      return length > DESCRIPTION_MAX ? `Use ${DESCRIPTION_MAX} characters or fewer.` : null;
    }],
    date: [value => dateError(value, today)],
    alternativeDate: [value => dateError(value, today, { optional: true }), value => (value && value === values.date ? 'Choose a different date from your first choice.' : null)],
    time: [value => (TIME_PREFERENCES.some(item => item.value === value) ? null : 'Choose a time of day.')],
    name: [rules.name('your full name')],
    phone: [rules.phone()],
    email: [rules.email()],
  }, values);
}

/** The request as the sample server reads it. Images are described by type and size only. */
export function buildRepairRequest(values, { attachments = [], customerId = null } = {}) {
  if (hasErrors(validateRepairRequest(values))) throw new Error('Check your details before sending the request.');
  return {
    customerId,
    device: { type: values.deviceType, name: deviceName(values), listed: values.brand !== OTHER && values.model !== OTHER },
    service: values.serviceType,
    topic: values.topic,
    description: clean(values.description),
    appointment: { status: 'requested', date: values.date, alternativeDate: values.alternativeDate || null, time: values.time },
    contact: { name: clean(values.name), phone: normalizeSriLankanPhone(values.phone), email: clean(values.email).toLowerCase() },
    attachments: attachments.map(file => ({ type: file.type, size: file.size })),
  };
}

/* ---------- Sample server ---------- */

const sampleRecords = () => (SAMPLE_MODE ? SAMPLE_REPAIRS : []).map(repair => ({ ...repair, contact: SAMPLE_REPAIR_CONTACT }));
let records = sampleRecords();

// No 0/O or 1/I, so a reference is easy to read out over the phone.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
function newReference() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(8));
  return `REPAIR-SAMPLE-${[...bytes].map(byte => ALPHABET[byte % ALPHABET.length]).join('')}`;
}

/** Sends a repair request. Resolves { reference, createdAt, device, deviceType, serviceType, topic, appointment, attachmentCount }. */
export async function submitRepairRequest(values, { attachments = [], customerId = null, signal } = {}) {
  if (!SAMPLE_MODE) {
    const body = new FormData();
    body.append('data', JSON.stringify(values));
    for (const file of attachments) body.append('attachments[]', file);
    return apiRequest('/care/requests', { method: 'POST', body, signal });
  }
  return simulate(() => {
    const request = buildRepairRequest(values, { attachments, customerId });
    const record = {
      reference: newReference(),
      createdAt: new Date().toISOString(),
      deviceType: request.device.type, serviceType: request.service, topic: request.topic,
      device: request.device.name,
      issue: request.description,
      appointment: request.appointment,
      attachmentCount: request.attachments.length,
      status: 'request-received',
      quote: null,
    };
    record.history = [{ status: 'request-received', at: record.createdAt }];
    records = [{ ...record, contact: request.contact }, ...records];
    if (customerId) mockAccountBackend.recordRepair(record); // the server links requests to the session itself
    const { reference, createdAt, device, deviceType, serviceType, topic, appointment, attachmentCount } = record;
    return { reference, createdAt, device, deviceType, serviceType, topic, appointment, attachmentCount };
  }, DELAY_MS, signal);
}

export const normalizeReference = value => clean(value).toUpperCase().replace(/[^A-Z0-9-]/g, '');

export const validateTracking = values => validate({
  reference: [rules.required('your repair reference number'), value => (/^REPAIR-[A-Z0-9-]{4,30}$/.test(normalizeReference(value)) ? null : 'Enter the full reference, like REPAIR-7K3M9Q2X.')],
  contact: [value => {
    if (!clean(value)) return 'Enter the phone number or email on the request.';
    return clean(value).includes('@') ? emailError(value) : rules.phone()(value);
  }],
}, values);

/**
 * Looks up a request. The reference alone is not enough: the phone number or
 * email must match too, and the answer is the same whichever one is wrong.
 */
export async function trackRepair({ reference, contact }, { signal } = {}) {
  if (!SAMPLE_MODE) return toRepairView(await apiRequest('/care/track', { method: 'POST', body: { reference: normalizeReference(reference), contact: clean(contact) }, signal }));
  return simulate(() => {
    const wanted = normalizeReference(reference);
    const value = clean(contact);
    const matches = record => (value.includes('@') ? record.contact.email === value.toLowerCase() : record.contact.phone === normalizeSriLankanPhone(value));
    const record = records.find(item => item.reference === wanted && matches(item));
    if (!record) throw new ApiError(404, 'not-found', 'We couldn’t find a request with those details. Check the reference number and the phone number or email you used.');
    return toRepairView(record);
  }, DELAY_MS, signal);
}

/* ---------- Confirmation (this tab only) ---------- */

/** Minimal copy for the confirmation page: no name, phone, email, description or images. */
export const toRepairConfirmation = ({ reference, createdAt, device, deviceType, serviceType, topic, appointment, attachmentCount }) => ({
  reference, createdAt, device, appointment, attachmentCount,
  serviceLabel: labelOf(serviceTypesFor(deviceType), serviceType),
  topicLabel: labelOf(topicsFor(serviceType, deviceType), topic),
});

export function saveRepairConfirmation(confirmation) {
  const list = loadJSON(CONFIRMATION_KEY, [], 'session');
  const others = Array.isArray(list) ? list.filter(item => item?.reference !== confirmation.reference) : [];
  saveJSON(CONFIRMATION_KEY, [confirmation, ...others].slice(0, KEEP_CONFIRMATIONS), 'session');
}

export function loadRepairConfirmation(reference) {
  const list = loadJSON(CONFIRMATION_KEY, [], 'session');
  return (Array.isArray(list) && list.find(item => item?.reference === reference)) || null;
}

/** Test helper. */
export function resetMockCare() { records = sampleRecords(); }
