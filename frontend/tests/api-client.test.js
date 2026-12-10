import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { API_BASE, apiRequest, onSessionEnded, rememberCsrfToken, setApiAdapter } from '../src/services/apiClient.js';
import { fakeApi } from './support/fakeApi.js';

const csrf = token => ({ csrfToken: token });
test.beforeEach(() => { rememberCsrfToken(null); rememberCsrfToken(null, 'staff'); });
test.after(() => setApiAdapter());

test('reads carry no CSRF token; changes fetch one once and send it; nothing sends an Authorization header', async () => {
  const requests = fakeApi({ 'GET /auth/csrf': csrf('one'), 'GET /auth/session': { user: null }, 'PUT /account/cart': { items: [] } });
  assert.equal(API_BASE, '/api/v1');
  assert.deepEqual(await apiRequest('/auth/session'), { user: null });
  assert.equal(requests[0].headers['X-CSRF-Token'], undefined);
  await apiRequest('/account/cart', { method: 'PUT', body: { items: [] } });
  await apiRequest('/account/cart', { method: 'PUT', body: { items: [] } });
  assert.equal(requests.filter(item => item.path === '/auth/csrf').length, 1);
  assert.deepEqual(requests.filter(item => item.method === 'PUT').map(item => item.headers['X-CSRF-Token']), ['one', 'one']);
  assert.ok(requests.every(item => !('Authorization' in item.headers)));
});

test('customers and staff have separate tokens, and a new session replaces its own token only', async () => {
  const requests = fakeApi({
    'GET /auth/csrf': csrf('shop'), 'GET /admin/auth/csrf': csrf('staff'),
    'POST /auth/sign-in': { csrf: 'shop-2', data: { user: { id: '1' } } }, 'POST /admin/x': {}, 'POST /y': {},
  });
  assert.deepEqual(await apiRequest('/auth/sign-in', { method: 'POST', body: {} }), { user: { id: '1' } });
  await apiRequest('/y', { method: 'POST' });
  await apiRequest('/admin/x', { method: 'POST' });
  assert.deepEqual(requests.filter(item => item.method === 'POST').map(item => item.headers['X-CSRF-Token']), ['shop', 'shop-2', 'staff']);
});

test('an expired CSRF token is replaced and the request sent once more', async () => {
  let issued = 0;
  const requests = fakeApi({
    'GET /auth/csrf': () => csrf(`t${++issued}`),
    'POST /x': request => (request.headers['X-CSRF-Token'] === 't1' ? { status: 419, error: { code: 'csrf', message: 'Expired' } } : { ok: true }),
  });
  assert.deepEqual(await apiRequest('/x', { method: 'POST' }), { ok: true });
  assert.equal(requests.filter(item => item.path === '/x').length, 2);
  fakeApi({ 'GET /auth/csrf': csrf('t'), 'POST /x': { status: 419, error: { code: 'csrf', message: 'Expired' } } });
  await assert.rejects(apiRequest('/x', { method: 'POST' }), error => error.status === 419, 'only one retry');
});

test('errors keep the server’s code, message and fields; no answer is a network error; cancelling is an AbortError', async () => {
  fakeApi({
    'GET /auth/csrf': csrf('t'), 'POST /form': { status: 422, error: { code: 'invalid', message: 'Check the form.', fields: { email: 'Enter your email.' } } },
    'GET /down': () => new Error('offline'), 'GET /slow': { ok: true },
  });
  await assert.rejects(apiRequest('/form', { method: 'POST' }), error => error.name === 'ApiError' && error.status === 422 && error.code === 'invalid' && error.fields.email === 'Enter your email.');
  await assert.rejects(apiRequest('/down'), error => error.status === 0 && error.code === 'network');
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(apiRequest('/slow', { signal: controller.signal }), error => error.name === 'AbortError');
});

test('an ended session is reported to its own area; a wrong password is not an ended session', async () => {
  fakeApi({
    'GET /auth/csrf': csrf('t'), 'GET /account/orders': { status: 401, error: { code: 'unauthenticated', message: 'Ended' } },
    'POST /auth/sign-in': { status: 401, error: { code: 'invalid-credentials', message: 'No match' } },
  });
  const ended = [];
  const stop = [onSessionEnded('customer', () => ended.push('customer')), onSessionEnded('staff', () => ended.push('staff'))];
  await assert.rejects(apiRequest('/auth/sign-in', { method: 'POST' }));
  assert.deepEqual(ended, []);
  await assert.rejects(apiRequest('/account/orders'));
  assert.deepEqual(ended, ['customer']);
  stop.forEach(off => off());
});

test('files travel as multipart without a JSON content type; extra headers are kept', async () => {
  const requests = fakeApi({ 'GET /auth/csrf': csrf('t'), 'POST /files': {}, 'POST /orders': {} });
  const form = new FormData();
  form.append('data', '{}');
  await apiRequest('/files', { method: 'POST', body: form });
  assert.notEqual(requests.at(-1).headers['Content-Type'], 'application/json');
  await apiRequest('/orders', { method: 'POST', body: {}, headers: { 'Idempotency-Key': 'abc' } });
  assert.equal(requests.at(-1).headers['Idempotency-Key'], 'abc');
});

test('only the client talks to the network, and no source holds a server secret', () => {
  const files = fs.readdirSync(new URL('../src/', import.meta.url), { recursive: true }).filter(name => /\.(js|jsx)$/.test(name)).map(name => [name.replaceAll('\\', '/'), fs.readFileSync(new URL(`../src/${name.replaceAll('\\', '/')}`, import.meta.url), 'utf8')]);
  assert.deepEqual(files.filter(([, source]) => /from 'axios'|\bfetch\(/.test(source)).map(([name]) => name), ['services/apiClient.js']);
  const settings = new Set(files.flatMap(([, source]) => [...source.matchAll(/import\.meta\.env\??\.([A-Z_]+)/g)].map(match => match[1])));
  for (const name of settings) assert.ok(name.startsWith('VITE_') || ['DEV', 'PROD', 'BASE_URL'].includes(name), `${name} is a public setting`);
  for (const [name, source] of files) assert.doesNotMatch(source, /DB_(PASSWORD|USER|HOST)|MAIL_PASSWORD|localStorage\.setItem\([^)]*token/i, name);
});
