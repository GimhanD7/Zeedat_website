import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cx } from '../src/utils/cx.js';
import { formatPrice, isDiscounted } from '../src/utils/formatPrice.js';
import { gridColumnStyle } from '../src/utils/gridSpan.js';
import { useToastStore, toast, TOAST_LIMIT } from '../src/store/toastStore.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const tokens = read('../src/styles/tokens.css');
const components = read('../src/styles/design-system.css');
// Module stylesheets that must follow the same token rules as the design system.
const moduleSheets = ['navigation.css', 'footer.css', 'home.css', 'catalogue.css', 'product.css', 'compare.css', 'cart.css', 'account.css', 'care.css', 'company.css', 'admin.css'].map(name => [name, read(`../src/styles/${name}`)]);
const allComponentCss = [components, ...moduleSheets.map(([, css]) => css)].join('\n');

function tokenValue(name) {
  const match = new RegExp(String.raw`${name}:\s*(#[0-9A-Fa-f]{6})`).exec(tokens);
  assert.ok(match, `${name} should be defined as a hex value`);
  return match[1];
}

function luminance(hex) {
  const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map(value => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test('brand palette tokens match the approved values exactly', () => {
  const approved = { black: '#000000', carbon: '#141414', yellow: '#F5DD35', amber: '#F5B82E', orange: '#F4512D', white: '#FFFFFF', pearl: '#FAFAF5', silver: '#B9BABD' };
  for (const [name, hex] of Object.entries(approved)) assert.equal(tokenValue(`--color-${name}`).toUpperCase(), hex);
  assert.match(tokens, /--font-heading:\s*'Barlow Condensed'/);
  assert.match(tokens, /--font-body:\s*'Manrope'/);
});

test('radius tokens stay within 4-8px and components never hardcode larger radii', () => {
  for (const size of ['sm', 'md', 'lg']) {
    const px = Number(new RegExp(String.raw`--radius-${size}:\s*(\d+)px`).exec(tokens)[1]);
    assert.ok(px >= 4 && px <= 8, `--radius-${size} is ${px}px`);
  }
  const hardcoded = [...allComponentCss.matchAll(/border-radius:\s*([^;]+);/g)].map(match => match[1])
    .filter(value => !value.trim().split(/\s+/).every(part => part === '0' || /^var\(--radius-(sm|md|lg|round)\)$/.test(part)));
  assert.deepEqual(hardcoded, []);
});

test('module stylesheets use colour tokens, never raw colour values', () => {
  for (const [name, css] of moduleSheets) {
    const raw = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi) || [];
    assert.deepEqual(raw, [], `${name} hardcodes colours`);
  }
});

test('text and action colour pairs meet WCAG AA contrast', () => {
  const white = tokenValue('--color-white');
  const pairs = [
    ['carbon on white', tokenValue('--color-carbon'), white, 4.5],
    ['carbon on pearl', tokenValue('--color-carbon'), tokenValue('--color-pearl'), 4.5],
    ['muted text on white', tokenValue('--color-stone-700'), white, 4.5],
    ['muted text on pearl', tokenValue('--color-stone-700'), tokenValue('--color-pearl'), 4.5],
    ['error text on white', tokenValue('--color-orange-ink'), white, 4.5],
    ['black on yellow (primary button)', tokenValue('--color-black'), tokenValue('--color-yellow'), 4.5],
    ['black on amber (primary hover)', tokenValue('--color-black'), tokenValue('--color-amber'), 4.5],
    ['black on orange (promo badge)', tokenValue('--color-black'), tokenValue('--color-orange'), 4.5],
    ['silver on black (muted inverse text)', tokenValue('--color-silver'), tokenValue('--color-black'), 4.5],
    ['silver on carbon (toast message)', tokenValue('--color-silver'), tokenValue('--color-carbon'), 4.5],
    ['orange error text on black (dark-section forms)', tokenValue('--color-orange'), tokenValue('--color-black'), 4.5],
    ['white on carbon (newsletter, care panel)', white, tokenValue('--color-carbon'), 4.5],
    ['yellow on carbon (care wordmark)', tokenValue('--color-yellow'), tokenValue('--color-carbon'), 4.5],
    ['carbon on difference highlight (comparison rows)', tokenValue('--color-carbon'), tokenValue('--color-yellow-tint'), 4.5],
    ['muted text on difference highlight', tokenValue('--color-stone-700'), tokenValue('--color-yellow-tint'), 4.5],
    ['orange focus ring on white', tokenValue('--color-orange'), white, 3],
    ['orange focus ring on black', tokenValue('--color-orange'), tokenValue('--color-black'), 3],
  ];
  for (const [label, foreground, background, minimum] of pairs) {
    const ratio = contrast(foreground, background);
    assert.ok(ratio >= minimum, `${label}: ${ratio.toFixed(2)} < ${minimum}`);
  }
});

test('cx joins only meaningful class names', () => {
  assert.equal(cx('a', false, null, undefined, '', '  ', 'b'), 'a b');
  assert.equal(cx(), '');
});

test('formatPrice never invents a value for unknown data', () => {
  assert.equal(formatPrice(null, 'USD'), null);
  assert.equal(formatPrice(undefined, 'USD'), null);
  assert.equal(formatPrice(10, null), null);
  assert.equal(formatPrice(10, 'usd'), null);
  assert.equal(formatPrice(-1, 'USD'), null);
  assert.equal(formatPrice(Number.NaN, 'USD'), null);
  assert.equal(formatPrice(1234.5, 'USD', 'en-US'), '$1,234.50');
  assert.equal(isDiscounted(80, 100), true);
  assert.equal(isDiscounted(100, 80), false);
  assert.equal(isDiscounted(80, null), false);
  assert.equal(isDiscounted(null, 100), false);
});

test('grid column spans map to CSS variables and reject invalid spans', () => {
  assert.deepEqual(gridColumnStyle({ span: 12, md: 6, lg: 4 }), { '--zd-span': 12, '--zd-span-md': 6, '--zd-span-lg': 4 });
  assert.deepEqual(gridColumnStyle({ startLg: 5 }), { '--zd-start-lg': 5 });
  assert.deepEqual(gridColumnStyle(), {});
  for (const bad of [0, 13, 2.5, '6']) assert.throws(() => gridColumnStyle({ span: bad }), RangeError);
});

test('toast store queues, limits and dismisses notifications', () => {
  useToastStore.getState().clear();
  const id = toast.success('Added to cart');
  assert.equal(useToastStore.getState().toasts[0].id, id);
  assert.equal(useToastStore.getState().toasts[0].duration, 5000);
  toast.error('Failed');
  const error = useToastStore.getState().toasts.at(-1);
  assert.equal(error.variant, 'error');
  assert.equal(error.duration, 0, 'errors stay until dismissed');
  for (let index = 0; index < 5; index += 1) toast.info(`Info ${index}`);
  const list = useToastStore.getState().toasts;
  assert.equal(list.length, TOAST_LIMIT);
  assert.equal(list.at(-1).title, 'Info 4', 'newest toasts are kept');
  toast.dismiss(list[0].id);
  assert.equal(useToastStore.getState().toasts.length, TOAST_LIMIT - 1);
  assert.equal(toast.show({ title: 'Odd', variant: 'unknown' }) && useToastStore.getState().toasts.at(-1).variant, 'info');
  assert.throws(() => toast.show({}), TypeError);
  useToastStore.getState().clear();
  assert.equal(useToastStore.getState().toasts.length, 0);
});

test('main.jsx loads global styles before the app and has no top-level await, which would change the style order in the build', () => {
  const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
  assert.ok(main.indexOf("'./styles/global.css'") < main.indexOf("'./App.jsx'"));
  assert.doesNotMatch(main, /^(const .*= )?await /m);
});
