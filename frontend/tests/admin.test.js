import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adminHref, hrefFor, readRoute } from '../src/utils/routes.js';
import { AdminApiError } from '../src/services/adminApi.js';

const adminCss = readFileSync(new URL('../src/admin/admin.css', import.meta.url), 'utf8');

test('admin routes build and parse cleanly while rejecting deeper invalid paths', () => {
  assert.equal(adminHref(), '#/admin');
  assert.equal(adminHref('dashboard'), '#/admin/dashboard');
  assert.equal(hrefFor({ route: 'admin' }), '#/admin');
  assert.deepEqual(readRoute('#/admin'), { type: 'admin', section: null });
  assert.deepEqual(readRoute('#/admin/dashboard'), { type: 'admin', section: 'dashboard' });
  assert.equal(readRoute('#/admin/a/b').type, 'not-found');
});

test('admin CSS uses design tokens without hardcoded hex colours or oversized radii', () => {
  const hexColors = [...adminCss.matchAll(/#[0-9A-Fa-f]{3,8}\b/g)].map(match => match[0]);
  assert.deepEqual(hexColors, []);

  const badRadii = [...adminCss.matchAll(/border-radius:\s*([^;]+);/g)]
    .map(match => match[1].trim())
    .filter(value => !/^var\(--radius-(sm|md|lg|round)\)$/.test(value));
  assert.deepEqual(badRadii, []);
});

test('AdminApiError carries HTTP status and error code', () => {
  const err = new AdminApiError('Invalid email or password.', { status: 401, code: 'INVALID_CREDENTIALS' });
  assert.equal(err.message, 'Invalid email or password.');
  assert.equal(err.status, 401);
  assert.equal(err.code, 'INVALID_CREDENTIALS');
});
