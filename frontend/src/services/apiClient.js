/*
 * The only HTTP client of the site (Axios, Module 17). Services call
 * apiRequest(); nothing else talks to the API. Authentication is a server session:
 *
 * - The session id travels in an HttpOnly, SameSite=Lax cookie that JavaScript
 *   cannot read. The client never sees, stores or sends a token of its own:
 *   no Authorization header, nothing in web storage.
 * - The site and the API share one origin, so the browser attaches the cookie.
 * - Requests that change something carry X-CSRF-Token. Customers and staff have
 *   separate sessions, so each area has its own token, kept in memory only.
 * - Errors arrive as { error: { code, message, fields } } and are thrown as
 *   ApiError. A cancelled request rejects with an AbortError.
 */
import axios from 'axios';

export class ApiError extends Error {
  constructor(status, code, message, fields = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

/** Public setting (frontend/.env). A path on this origin: the session cookie does not travel elsewhere. */
export const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');
const TIMEOUT_MS = 20_000;
const UPLOAD_TIMEOUT_MS = 120_000;

const http = axios.create({ baseURL: API_BASE, timeout: TIMEOUT_MS, headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } });

/** Test helper: replaces the transport. Call without arguments to restore it. */
const defaultAdapter = http.defaults.adapter;
export const setApiAdapter = (adapter = defaultAdapter) => { http.defaults.adapter = adapter; };

const areaOf = path => (path.startsWith('/admin') ? 'staff' : 'customer');
const csrfPaths = { customer: '/auth/csrf', staff: '/admin/auth/csrf' };
const csrfTokens = { customer: null, staff: null }; // memory only

export function rememberCsrfToken(token, area = 'customer') {
  csrfTokens[area] = typeof token === 'string' && token ? token : null;
}

const sessionListeners = { customer: new Set(), staff: new Set() };
/** Calls `listener` when the server says the area's session has ended. Returns the unsubscribe function. */
export function onSessionEnded(area, listener) {
  sessionListeners[area].add(listener);
  return () => sessionListeners[area].delete(listener);
}

function toApiError(error) {
  if (axios.isCancel(error)) return new DOMException('Aborted', 'AbortError');
  const { response } = error;
  if (!response) return new ApiError(0, 'network', 'We couldn’t reach ZEEDAT. Check your connection and try again.');
  const { code, message, fields } = response.data?.error || {};
  return new ApiError(response.status, code || 'error', message || 'Something went wrong. Try again.', fields || {});
}

async function send(config, area) {
  try {
    const response = await http.request(config);
    const token = response.headers?.['x-csrf-token'];
    if (token) rememberCsrfToken(token, area); // a new session has a new token
    return response.data?.data ?? null;
  } catch (error) {
    throw toApiError(error);
  }
}

async function csrfToken(area, signal) {
  if (!csrfTokens[area]) rememberCsrfToken((await send({ url: csrfPaths[area], signal }, area))?.csrfToken, area);
  return csrfTokens[area];
}

/**
 * Sends a request and resolves the `data` part of the answer.
 * `body` is an object (sent as JSON) or FormData (files). Throws ApiError for
 * error answers and, with status 0 and code 'network', when nothing answered.
 */
export async function apiRequest(path, { method = 'GET', body, signal, headers = {} } = {}) {
  const area = areaOf(path);
  const changes = !['GET', 'HEAD'].includes(method);
  const files = typeof FormData !== 'undefined' && body instanceof FormData;
  const attempt = async () => send({
    url: path, method, signal,
    data: changes ? body ?? {} : undefined,
    timeout: files ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS,
    headers: changes ? { ...headers, 'X-CSRF-Token': await csrfToken(area, signal), ...(files ? {} : { 'Content-Type': 'application/json' }) } : headers,
  }, area);

  try {
    return await attempt();
  } catch (error) {
    if (error.status === 419) {
      rememberCsrfToken(null, area); // expired: fetch a new one and try once more
      return attempt();
    }
    if (error.status === 401 && error.code === 'unauthenticated') {
      rememberCsrfToken(null, area);
      for (const listener of sessionListeners[area]) listener();
    }
    throw error;
  }
}
