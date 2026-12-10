/*
 * CSV reading and writing for product import and export. Pure.
 * Spreadsheets run cells that start with = + - @ as formulas, so exported
 * cells like that get a leading apostrophe, and import takes it off again.
 */
import { CSV_COLUMNS, IMPORT_LIMITS, SKU_PATTERN } from '../config/adminProducts.js';
import { isWhole, parseAmount } from './adminProduct.js';

const guard = value => (/^[=+\-@\t\r]/.test(value) ? `'${value}` : value);
const unguard = value => value.replace(/^'(?=[=+\-@\t\r])/, '');

export function toCsv(columns, rows) {
  const cell = value => {
    const content = typeof value === 'number' ? String(value) : guard(String(value ?? ''));
    return /[",\r\n]/.test(content) ? `"${content.replace(/"/g, '""')}"` : content;
  };
  return `﻿${[columns, ...rows.map(row => columns.map(column => row[column]))].map(line => line.map(cell).join(',')).join('\r\n')}\r\n`;
}

/** Rows of cells. Handles quotes, commas and line breaks inside quotes, CRLF and a BOM. */
export function parseCsv(source) {
  const input = source.replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (input[index + 1] === '"') { cell += '"'; index += 1; } else quoted = false;
    } else if (char === '"' && cell === '') quoted = true;
    else if (char === ',') { row.push(cell); cell = ''; } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += char;
  }
  if (quoted) throw new Error('A quoted value is never closed. Export the file again and retry.');
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(cells => cells.some(value => value.trim()));
}

/**
 * Checks an import file against the catalogue without changing anything.
 * lookup: { skus: Set of existing SKUs, categories: [{ slug, subcategories }], brands: [{ slug, name }] }
 * @returns {{ error: string | null, rows: { line, action: 'update' | 'create' | 'skip', values, problems: string[] }[] }}
 */
export function checkImport(source, lookup) {
  let table;
  try { table = parseCsv(source); } catch (error) { return { error: error.message, rows: [] }; }
  if (table.length < 2) return { error: 'The file has no product rows. Start from the template.', rows: [] };
  const header = table[0].map(name => name.trim().toLowerCase());
  const missing = ['sku', 'product_name', 'regular_price'].filter(name => !header.includes(name));
  if (missing.length) return { error: `The first row must name the columns. Missing: ${missing.join(', ')}.`, rows: [] };
  if (table.length - 1 > IMPORT_LIMITS.maxRows) return { error: `The file has ${table.length - 1} rows. Import up to ${IMPORT_LIMITS.maxRows} at a time.`, rows: [] };

  const seen = new Set();
  const rows = table.slice(1).map((cells, index) => {
    const values = Object.fromEntries(CSV_COLUMNS.map(column => [column, unguard((cells[header.indexOf(column)] ?? '').trim())]));
    const problems = [];
    const exists = lookup.skus.has(values.sku);
    if (!SKU_PATTERN.test(values.sku)) problems.push('SKU must be 3 to 40 capital letters, numbers and hyphens.');
    else if (seen.has(values.sku)) problems.push('This SKU appears more than once in the file.');
    seen.add(values.sku);
    if (values.product_name.length < 3 || values.product_name.length > 120) problems.push('Product name must have 3 to 120 characters.');
    const price = parseAmount(values.regular_price);
    const promo = parseAmount(values.promo_price);
    if (!(price > 0)) problems.push('Regular price must be a number above zero.');
    if (promo !== null && !(promo > 0 && promo < price)) problems.push('Promotional price must be below the regular price.');
    if (values.low_stock_level && !isWhole(Number(values.low_stock_level))) problems.push('Low-stock level must be a whole number.');
    if (!exists) {
      const category = lookup.categories.find(item => item.slug === values.category);
      if (!category) problems.push('New products need a category from the template list.');
      else if (values.subcategory && !category.subcategories.some(item => item.slug === values.subcategory)) problems.push('Sub-category does not belong to this category.');
      if (values.brand && !lookup.brands.some(item => item.slug === values.brand)) problems.push('Brand is not in the brand list.');
    }
    return { line: index + 2, action: problems.length ? 'skip' : exists ? 'update' : 'create', values: { ...values, price, promo }, problems };
  });
  return { error: null, rows };
}
