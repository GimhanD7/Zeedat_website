/*
 * MOCK account backend for UI development (Module 08). It imitates the PHP
 * session API (services/accountBackend.http.js has the same interface) so
 * pages exercise loading, success and error states.
 *
 * - Everything lives in this module's memory. Passwords are compared in
 *   memory and are NEVER written to localStorage or sessionStorage.
 * - To survive a refresh, only an opaque marker ({ userId }) is kept in
 *   sessionStorage, standing in for the HttpOnly session cookie the server
 *   will set. It is not a credential and is ignored by the real backend.
 * - Accounts registered here and edits to the sample account last until the
 *   page is reloaded; the sample account always exists.
 */
import { ApiError } from '../services/apiClient.js';
import { MAX_ADDRESSES, MAX_SIGN_IN_ATTEMPTS } from '../config/account.js';
import { normalizeSriLankanPhone } from '../config/sriLanka.js';
import { loadJSON, saveJSON } from '../utils/persist.js';
import { PREVIEW_ACCOUNT, SAMPLE_ADDRESSES, SAMPLE_CUSTOMER, SAMPLE_ORDERS, SAMPLE_REPAIRS } from './accountData.js';

const SESSION_KEY = 'zeedat.mock-session.v1';
const DELAY_MS = 350;
const RESET_TOKEN_MINUTES = 30;
const LOCK_MINUTES = 15;

const clone = value => JSON.parse(JSON.stringify(value));
const now = () => new Date().toISOString();
const id = prefix => `${prefix}-${(globalThis.crypto?.randomUUID?.() || Math.random().toString(16).slice(2)).slice(0, 8)}`;
const normalizeEmail = value => String(value ?? '').trim().toLowerCase();

function freshDatabase() {
  return {
    users: new Map([[SAMPLE_CUSTOMER.id, {
      profile: clone(SAMPLE_CUSTOMER),
      password: PREVIEW_ACCOUNT.password, // mock only: the server stores password_hash() output
      addresses: clone(SAMPLE_ADDRESSES),
      orders: clone(SAMPLE_ORDERS),
      repairs: clone(SAMPLE_REPAIRS),
    }]]),
    attempts: new Map(), // email -> { count, lockedUntil }
    resetTokens: new Map(), // token -> { userId, expiresAt, used }
  };
}

let db = freshDatabase();
let sessionUserId = loadJSON(SESSION_KEY, null, 'session')?.userId || null;
let sessionStartedAt = now();

const wait = (ms = DELAY_MS) => new Promise(resolve => setTimeout(resolve, ms));
const publicUser = record => clone(record.profile);

function setSession(userId) {
  sessionUserId = userId;
  sessionStartedAt = now();
  saveJSON(SESSION_KEY, userId ? { userId } : null, 'session');
}

function current() {
  const record = sessionUserId ? db.users.get(sessionUserId) : null;
  if (!record) throw new ApiError(401, 'unauthenticated', 'Your session has ended. Sign in again.');
  return record;
}

function findByEmail(email) {
  const wanted = normalizeEmail(email);
  return [...db.users.values()].find(record => record.profile.email === wanted) || null;
}

export const mockAccountBackend = {
  async getSession() {
    await wait(150);
    const record = sessionUserId ? db.users.get(sessionUserId) : null;
    if (!record && sessionUserId) setSession(null);
    return { user: record ? publicUser(record) : null };
  },

  async signIn({ email, password }) {
    await wait();
    const key = normalizeEmail(email);
    const attempt = db.attempts.get(key) || { count: 0, lockedUntil: 0 };
    if (attempt.lockedUntil > Date.now()) {
      throw new ApiError(429, 'too-many-attempts', `Too many sign-in attempts. Wait ${LOCK_MINUTES} minutes or reset your password.`);
    }
    const record = findByEmail(key);
    if (!record || record.password !== password) {
      const count = attempt.count + 1;
      db.attempts.set(key, { count, lockedUntil: count >= MAX_SIGN_IN_ATTEMPTS ? Date.now() + LOCK_MINUTES * 60000 : 0 });
      // Same message whether or not the account exists, so emails can't be discovered.
      throw new ApiError(401, 'invalid-credentials', 'That email and password don’t match. Check them and try again.');
    }
    db.attempts.delete(key);
    setSession(record.profile.id);
    return { user: publicUser(record) };
  },

  async signOut() {
    await wait(150);
    setSession(null);
    return { ok: true };
  },

  async register({ firstName, lastName, email, phone, password, marketingEmails = false }) {
    await wait();
    if (findByEmail(email)) {
      throw new ApiError(409, 'email-taken', 'An account already uses this email.', { email: 'An account already uses this email. Sign in, or reset your password if you’ve forgotten it.' });
    }
    const profile = {
      id: id('cust'), firstName: firstName.trim(), lastName: lastName.trim(), email: normalizeEmail(email),
      phone: phone ? normalizeSriLankanPhone(phone) : null, marketingEmails: Boolean(marketingEmails), createdAt: now(), passwordChangedAt: now(),
    };
    db.users.set(profile.id, { profile, password, addresses: [], orders: [], repairs: [] });
    setSession(profile.id);
    return { user: clone(profile) };
  },

  /** Always answers the same way. The mock returns the token so the preview can open the link (the server emails it). */
  async requestPasswordReset({ email }) {
    await wait();
    const record = findByEmail(email);
    let previewToken = null;
    if (record) {
      previewToken = id('reset') + id('x');
      db.resetTokens.set(previewToken, { userId: record.profile.id, expiresAt: Date.now() + RESET_TOKEN_MINUTES * 60000, used: false });
    }
    return { ok: true, previewToken };
  },

  async checkResetToken(token) {
    await wait(200);
    const entry = db.resetTokens.get(token);
    return { valid: Boolean(entry && !entry.used && entry.expiresAt > Date.now()) };
  },

  async resetPassword({ token, password }) {
    await wait();
    const entry = db.resetTokens.get(token);
    if (!entry || entry.used || entry.expiresAt <= Date.now()) throw new ApiError(400, 'invalid-token', 'This reset link has expired or was already used. Request a new one.');
    const record = db.users.get(entry.userId);
    entry.used = true;
    record.password = password;
    record.profile.passwordChangedAt = now();
    db.attempts.delete(record.profile.email);
    setSession(null); // the server also ends every session for the account
    return { ok: true };
  },

  async changePassword({ currentPassword, newPassword }) {
    await wait();
    const record = current();
    if (record.password !== currentPassword) throw new ApiError(400, 'wrong-password', 'Your current password is incorrect.', { currentPassword: 'Your current password is incorrect.' });
    if (currentPassword === newPassword) throw new ApiError(400, 'same-password', 'Choose a password you haven’t used here.', { newPassword: 'Choose a different password from your current one.' });
    record.password = newPassword;
    record.profile.passwordChangedAt = now();
    return { user: publicUser(record) };
  },

  async updateProfile(patch) {
    await wait();
    const record = current();
    if (patch.email && normalizeEmail(patch.email) !== record.profile.email) {
      if (findByEmail(patch.email)) throw new ApiError(409, 'email-taken', 'An account already uses this email.', { email: 'An account already uses this email.' });
      if (record.password !== patch.currentPassword) throw new ApiError(400, 'wrong-password', 'Enter your current password to change your email.', { currentPassword: 'Enter your current password to change your email.' });
    }
    const { firstName, lastName, email, phone, marketingEmails } = patch;
    Object.assign(record.profile, {
      ...(firstName !== undefined && { firstName: firstName.trim() }),
      ...(lastName !== undefined && { lastName: lastName.trim() }),
      ...(email !== undefined && { email: normalizeEmail(email) }),
      ...(phone !== undefined && { phone: phone ? normalizeSriLankanPhone(phone) : null }),
      ...(marketingEmails !== undefined && { marketingEmails: Boolean(marketingEmails) }),
    });
    return { user: publicUser(record) };
  },

  async listAddresses() {
    await wait(200);
    return { addresses: clone(current().addresses) };
  },

  async saveAddress(address) {
    await wait();
    const record = current();
    const existing = address.id ? record.addresses.find(item => item.id === address.id) : null;
    if (!existing && record.addresses.length >= MAX_ADDRESSES) throw new ApiError(400, 'too-many-addresses', `You can save up to ${MAX_ADDRESSES} addresses. Delete one to add another.`);
    const saved = { ...existing, ...address, id: existing?.id || id('addr'), phone: address.phone ? normalizeSriLankanPhone(address.phone) : null };
    const makeDefault = saved.isDefault || record.addresses.length === 0;
    record.addresses = existing ? record.addresses.map(item => (item.id === saved.id ? saved : item)) : [...record.addresses, saved];
    if (makeDefault) record.addresses = record.addresses.map(item => ({ ...item, isDefault: item.id === saved.id }));
    return { address: clone(record.addresses.find(item => item.id === saved.id)), addresses: clone(record.addresses) };
  },

  async deleteAddress(addressId) {
    await wait();
    const record = current();
    const removed = record.addresses.find(item => item.id === addressId);
    record.addresses = record.addresses.filter(item => item.id !== addressId);
    if (removed?.isDefault && record.addresses.length) record.addresses[0].isDefault = true;
    return { addresses: clone(record.addresses) };
  },

  async setDefaultAddress(addressId) {
    await wait(200);
    const record = current();
    if (!record.addresses.some(item => item.id === addressId)) throw new ApiError(404, 'not-found', 'That address no longer exists.');
    record.addresses = record.addresses.map(item => ({ ...item, isDefault: item.id === addressId }));
    return { addresses: clone(record.addresses) };
  },

  async listOrders() {
    await wait();
    return { orders: clone(current().orders) };
  },

  async getOrder(reference) {
    await wait();
    const order = current().orders.find(item => item.reference === reference);
    if (!order) throw new ApiError(404, 'not-found', 'We couldn’t find that order in your account.');
    return { order: clone(order), address: clone(current().addresses.find(item => item.id === order.addressId) || order.address || null) };
  },

  async listRepairs() {
    await wait();
    return { repairs: clone(current().repairs) };
  },

  async listSessions() {
    await wait(200);
    current();
    return { sessions: [{ id: 'this-device', device: 'This browser', current: true, lastActiveAt: sessionStartedAt }] };
  },

  async signOutOtherSessions() {
    await wait();
    current();
    return { ok: true, signedOut: 0 };
  },

  /** Mock only: the checkout records orders placed while signed in (the server does this itself). */
  recordOrder(order) {
    const record = sessionUserId ? db.users.get(sessionUserId) : null;
    if (record && !record.orders.some(item => item.reference === order.reference)) record.orders.unshift(clone(order));
  },

  /** Mock only: repair requests sent while signed in join the service history. */
  recordRepair(repair) {
    const record = sessionUserId ? db.users.get(sessionUserId) : null;
    if (record && !record.repairs.some(item => item.reference === repair.reference)) record.repairs.unshift(clone(repair));
  },
};

/** Test helper: restores the sample data and signs out. */
export function resetMockAccountBackend() {
  db = freshDatabase();
  setSession(null);
}
