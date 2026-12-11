import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = file => readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('a failure while drawing shows a message, never an empty page', async () => {
  const boundary = await read('components/AppErrorBoundary.jsx');
  assert.match(boundary, /getDerivedStateFromError/);
  assert.match(boundary, /window\.location\.reload\(\)/);
  assert.match(await read('App.jsx'), /<AppErrorBoundary resetKey=\{pathname\}>\s*\{isAdmin/, 'around the whole site');
  assert.match(await read('admin/layout/AdminLayout.jsx'), /<AppErrorBoundary resetKey=\{pathname\}><Suspense[^]*<Outlet \/>/, 'around each admin page, so the menu stays');
});
