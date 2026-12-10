/*
 * MOCK product, category, brand and stock endpoints (Module 12). Changes live
 * in mocks/adminDb.js until the page reloads. Every function checks the
 * permission first and every change is audited, in the order the PHP API
 * should use: authorise, validate, write, audit.
 */
import { ADJUSTMENT_REASONS, productStatusLabel, reasonLabel } from '../config/adminProducts.js';
import { duplicateProduct, isWhole, parseAmount, promoState, removedWithStock, stockOf, stockState, toProductPayload, validateProduct, variantName } from '../utils/adminProduct.js';
import { checkImport } from '../utils/csv.js';
import { todayInSriLanka } from '../utils/dates.js';
import { paginate } from '../utils/pageOf.js';
import { slugify } from '../utils/slug.js';
import { sortRows } from '../utils/tableSort.js';
import { audit, checkVersion, db, invalid, need, nextId, notFound, pause, stockRows } from './adminDb.js';

const text = value => String(value ?? '').trim();
const matches = (query, ...fields) => { const words = text(query).toLowerCase().split(/\s+/).filter(Boolean); const all = fields.join(' ').toLowerCase(); return words.every(word => all.includes(word)); };
const categoryOf = slug => db.categories.find(category => category.slug === slug);
const brandOf = slug => db.brands.find(brand => brand.slug === slug);
const copy = value => structuredClone(value);

function getProduct(id) {
  const product = db.products.get(id);
  if (!product) throw notFound('product');
  return product;
}

function summarise(product) {
  const prices = product.variants.map(variant => variant.price).filter(price => price !== null);
  const quantity = product.variants.reduce((sum, variant) => sum + stockOf(variant), 0);
  const states = product.variants.filter(variant => variant.active).map(variant => stockState(stockOf(variant), variant.reorderLevel));
  return {
    id: product.id, version: product.version, name: product.name, status: product.status, statusLabel: productStatusLabel(product.status),
    category: product.category, categoryLabel: categoryOf(product.category)?.label || 'No category', brand: product.brand, brandLabel: brandOf(product.brand)?.name || 'No brand',
    sku: product.variants[0].sku, variantCount: product.variants.length, priceFrom: prices.length ? Math.min(...prices) : null, priceTo: prices.length ? Math.max(...prices) : null, currency: 'LKR',
    promo: promoState(product, todayInSriLanka()), quantity, stockState: states.every(state => state === 'out') ? 'out' : states.some(state => state !== 'in') ? 'low' : 'in',
    image: product.images[0]?.src || null, updatedAt: product.updatedAt, search: product.variants.map(variant => variant.sku).join(' '),
  };
}

const SORTS = [{ key: 'name' }, { key: 'price', sortValue: row => row.priceFrom }, { key: 'quantity' }, { key: 'updatedAt' }];
const sortOf = value => { const [key, direction] = String(value || '').split(':'); return key ? { key, direction } : null; };

function filterProducts({ q, status, category, brand, stock }) {
  return [...db.products.values()].map(summarise).filter(row => (status ? row.status === status : row.status !== 'archived')
    && (!category || row.category === category) && (!brand || row.brand === brand) && (!stock || row.stockState === stock) && matches(q, row.name, row.search, row.brandLabel));
}

function assertSkusFree(product) {
  const taken = new Map([...db.products.values()].filter(item => item.id !== product.id).flatMap(item => item.variants.map(variant => [variant.sku, item.name])));
  const fields = {};
  product.variants.forEach((variant, index) => { if (variant.sku && taken.has(variant.sku)) fields[`variant-${index}-sku`] = `${variant.sku} is already used by “${taken.get(variant.sku)}”.`; });
  if (Object.keys(fields).length) throw invalid(fields, 'A SKU is already in use.');
}

function write(product, saved) {
  const id = saved?.id || `p-${slugify(product.name).slice(0, 30) || 'product'}-${db.products.size + 1}`;
  const previous = new Map((saved?.variants || []).map(variant => [variant.id, variant]));
  const record = {
    ...copy(product), id, slug: saved?.slug || `${slugify(product.name)}-${db.products.size + 1}`, version: (saved?.version || 0) + 1, updatedAt: new Date().toISOString(),
    // Stock is never taken from the form: it changes only through stock adjustments.
    variants: product.variants.map(variant => { const known = previous.get(variant.id); return { ...copy(variant), id: known ? variant.id : nextId('variant'), stock: known ? { ...known.stock } : Object.fromEntries(db.branches.map(branch => [branch.id, 0])) }; }),
  };
  db.products.set(id, record);
  return record;
}

function changeStock(variant, branchId, change) {
  if (change >= 0 || db.settings.branchInventory) { variant.stock[branchId] = (variant.stock[branchId] || 0) + change; return; }
  // Without branch tracking the total is what counts, so take from wherever there is stock.
  let left = -change;
  for (const branch of db.branches) { const taken = Math.min(left, variant.stock[branch.id] || 0); variant.stock[branch.id] = (variant.stock[branch.id] || 0) - taken; left -= taken; }
}

/** Also used when a cancelled order goes back into stock. */
export function moveStock(product, variant, { change, branchId = db.branches[0].id, reason, note = '' }) {
  const before = stockOf(variant);
  changeStock(variant, branchId, change);
  db.movements.unshift({ id: nextId('move'), at: new Date().toISOString(), productId: product.id, name: product.name, option: variantName(variant.options), sku: variant.sku, change, before, after: stockOf(variant), branch: db.settings.branchInventory ? db.branches.find(branch => branch.id === branchId)?.label : null, reasonLabel: reasonLabel(reason), note, by: 'Sample Admin' });
}

const lookup = () => ({ skus: new Set([...db.products.values()].flatMap(product => product.variants.map(variant => variant.sku)).filter(Boolean)), categories: db.categories, brands: db.brands });
const withCounts = (list, key) => list.map(item => ({ ...copy(item), productCount: [...db.products.values()].filter(product => product[key] === item.slug).length }));

export const mockAdminCatalogue = {
  async getCatalogueOptions() {
    await pause(undefined, 60);
    need('products.view');
    return { categories: withCounts(db.categories, 'category'), brands: withCounts(db.brands, 'brand') };
  },

  async listProducts(query = {}, signal) {
    await pause(signal);
    need('products.view');
    const counts = Object.fromEntries(['draft', 'published', 'archived'].map(status => [status, [...db.products.values()].filter(product => product.status === status).length]));
    return { ...paginate(sortRows(filterProducts(query), SORTS, sortOf(query.sort || 'updatedAt:desc')), query.page, 12), counts };
  },

  async getProduct(id, signal) { await pause(signal); need('products.view'); return copy(getProduct(id)); },

  async saveProduct(form, { publish = false } = {}) {
    await pause();
    need('products.manage');
    const saved = form.id ? getProduct(form.id) : null;
    if (saved) checkVersion(saved, form.version);
    const product = { ...toProductPayload(form), status: publish ? 'published' : saved?.status || 'draft' };
    const errors = validateProduct(product, { publish: product.status === 'published', template: categoryOf(product.category)?.template });
    if (Object.keys(errors).length) throw invalid(errors);
    assertSkusFree(product);
    const stranded = removedWithStock(saved, product);
    if (stranded.length) throw invalid({ 'axis-0-option': `${stranded.map(variant => `${variantName(variant.options) || variant.sku} still has ${stockOf(variant)} in stock`).join('; ')}. Set the stock to zero before removing it.` });
    const record = write(product, saved);
    audit(saved ? 'product.update' : 'product.create', 'product', record.id, saved ? (publish && saved.status !== 'published' ? 'Published the product' : 'Edited the product') : `Created the product as ${product.status}`);
    return copy(record);
  },

  async setProductStatus(id, status, { version } = {}) {
    await pause();
    need('products.manage');
    const product = getProduct(id);
    checkVersion(product, version);
    if (status === 'published') {
      const errors = validateProduct(product, { publish: true, template: categoryOf(product.category)?.template });
      if (Object.keys(errors).length) throw invalid(errors, 'This product is not ready to publish. Open it and complete the required fields.');
    }
    Object.assign(product, { status, version: product.version + 1, updatedAt: new Date().toISOString() });
    audit(`product.${status}`, 'product', id, `Changed the status to ${productStatusLabel(status).toLowerCase()}`);
    return copy(product);
  },

  async duplicateProduct(id) {
    await pause();
    need('products.manage');
    const source = getProduct(id);
    const record = write(duplicateProduct(source), null);
    audit('product.duplicate', 'product', record.id, `Copied from “${source.name}”`);
    return copy(record);
  },

  /** kind: 'category' | 'brand'. `original` is the slug being edited, or null for a new one. */
  async saveTaxonomy(kind, original, form) {
    await pause();
    need('products.manage');
    const list = kind === 'category' ? db.categories : db.brands;
    const nameKey = kind === 'category' ? 'label' : 'name';
    const name = text(form[nameKey]);
    const fields = {};
    if (name.length < 2 || name.length > 60) fields[nameKey] = 'Enter a name with 2 to 60 characters.';
    else if (list.some(item => item.slug !== original && item[nameKey].toLowerCase() === name.toLowerCase())) fields[nameKey] = `“${name}” already exists.`;
    if (kind === 'category' && !form.template) fields.template = 'Choose which specification form its products use.';
    if (Object.keys(fields).length) throw invalid(fields);
    let record = list.find(item => item.slug === original);
    if (!record) {
      const base = slugify(name) || kind;
      record = { slug: list.some(item => item.slug === base) ? `${base}-${list.length + 1}` : base, visible: true, ...(kind === 'category' && { subcategories: [] }) };
      list.push(record);
    }
    record[nameKey] = name;
    record.visible = form.visible !== false;
    if (kind === 'category') {
      record.template = form.template;
      const used = new Set([...db.products.values()].filter(product => product.category === record.slug).map(product => product.subcategory));
      const next = form.subcategories.map(item => ({ slug: item.slug || slugify(item.label), label: text(item.label), visible: true }));
      const lost = record.subcategories.filter(item => used.has(item.slug) && !next.some(other => other.slug === item.slug));
      if (lost.length) throw invalid({ subcategories: `${lost.map(item => item.label).join(', ')} still has products. Move them first.` });
      record.subcategories = next;
    }
    audit(`${kind}.save`, kind, record.slug, `${original ? 'Edited' : 'Added'} “${name}”`);
    return copy(record);
  },

  async deleteTaxonomy(kind, slug) {
    await pause();
    need('products.manage');
    const list = kind === 'category' ? db.categories : db.brands;
    const index = list.findIndex(item => item.slug === slug);
    if (index < 0) throw notFound(kind);
    if ([...db.products.values()].some(product => product[kind] === slug)) throw invalid({}, `This ${kind} still has products. Hide it instead, or move its products first.`);
    const [removed] = list.splice(index, 1);
    audit(`${kind}.delete`, kind, slug, `Deleted “${removed.label || removed.name}”`);
  },

  async moveCategory(slug, step) {
    await pause(undefined, 60);
    need('products.manage');
    const index = db.categories.findIndex(item => item.slug === slug);
    const target = index + step;
    if (index < 0 || target < 0 || target >= db.categories.length) return;
    db.categories.splice(target, 0, db.categories.splice(index, 1)[0]);
    audit('category.reorder', 'category', slug, `Moved to position ${target + 1}`);
  },

  async listStock({ q, state, category, sort, page } = {}, signal) {
    await pause(signal);
    need('inventory.view');
    const rows = stockRows().map(row => ({ ...row, state: stockState(row.quantity, row.reorderLevel) }));
    const found = rows.filter(row => (!state || row.state === state) && (!category || row.category === category) && matches(q, row.name, row.option, row.sku));
    return {
      ...paginate(sortRows(found, [{ key: 'name' }, { key: 'quantity' }, { key: 'sku' }], sortOf(sort || 'quantity:asc')), page, 15),
      counts: { in: rows.filter(row => row.state === 'in').length, low: rows.filter(row => row.state === 'low').length, out: rows.filter(row => row.state === 'out').length },
      branches: copy(db.branches), branchInventory: db.settings.branchInventory, categories: db.categories.map(({ slug, label }) => ({ value: slug, label })),
    };
  },

  async listMovements({ page } = {}, signal) { await pause(signal); need('inventory.view'); return paginate(db.movements, page, 15); },

  async adjustStock(variantId, { mode, quantity, branchId, toBranchId, reason, note }) {
    await pause();
    need('inventory.adjust');
    const product = [...db.products.values()].find(item => item.variants.some(variant => variant.id === variantId));
    if (!product) throw notFound('product');
    const variant = product.variants.find(item => item.id === variantId);
    const amount = parseAmount(String(quantity));
    const from = branchId || db.branches[0].id;
    const available = db.settings.branchInventory ? variant.stock[from] || 0 : stockOf(variant);
    const fields = {};
    if (!isWhole(amount, mode === 'set' ? 0 : 1)) fields.quantity = mode === 'set' ? 'Enter a whole number, 0 or more.' : 'Enter a whole number above zero.';
    else if (amount > 100000) fields.quantity = 'Enter 100,000 or fewer.';
    else if (['remove', 'transfer'].includes(mode) && amount > available) fields.quantity = `Only ${available} in stock${db.settings.branchInventory ? ' at this branch' : ''}.`;
    if (!ADJUSTMENT_REASONS.some(item => item.value === reason && item.modes.includes(mode))) fields.reason = 'Choose a reason.';
    if (reason === 'correction' && text(note).length < 5) fields.note = 'Explain the correction in a few words.';
    if (mode === 'transfer' && (!toBranchId || toBranchId === from)) fields.toBranchId = 'Choose a different branch.';
    if (Object.keys(fields).length) throw invalid(fields);
    if (mode === 'transfer') {
      moveStock(product, variant, { change: -amount, branchId: from, reason, note: text(note) });
      moveStock(product, variant, { change: amount, branchId: toBranchId, reason, note: text(note) });
    } else moveStock(product, variant, { change: mode === 'add' ? amount : mode === 'remove' ? -amount : amount - available, branchId: from, reason, note: text(note) });
    audit('stock.adjust', 'product', product.id, `${variant.sku}: ${mode === 'transfer' ? `moved ${amount} between branches` : `stock is now ${stockOf(variant)}`}`, reasonLabel(reason));
    return { quantity: stockOf(variant) };
  },

  async setBranchInventory(on) {
    await pause();
    need('inventory.adjust');
    db.settings.branchInventory = Boolean(on);
    audit('inventory.branches', 'settings', 'branch-inventory', on ? 'Turned on stock by branch' : 'Turned off stock by branch');
  },

  async exportProducts(query = {}) {
    await pause();
    need('products.view');
    const ids = new Set(filterProducts(query).map(row => row.id));
    return [...db.products.values()].filter(product => ids.has(product.id)).flatMap(product => product.variants.map(variant => ({
      sku: variant.sku, product_name: product.name, option: variantName(variant.options), category: product.category, subcategory: product.subcategory, brand: product.brand, status: product.status,
      regular_price: variant.price ?? '', promo_price: variant.promoPrice ?? '', low_stock_level: variant.reorderLevel, stock: stockOf(variant),
    })));
  },

  /** Dry run: says what an import would do. The server must repeat this check when applying. */
  async checkProductImport(source) { await pause(); need('products.manage'); return checkImport(source, lookup()); },

  async applyProductImport(source) {
    await pause();
    need('products.manage');
    const { error, rows } = checkImport(source, lookup());
    if (error) throw invalid({}, error);
    const result = { updated: 0, created: 0, skipped: rows.filter(row => row.action === 'skip').length };
    for (const { action, values } of rows) {
      if (action === 'update') {
        const product = [...db.products.values()].find(item => item.variants.some(variant => variant.sku === values.sku));
        const variant = product.variants.find(item => item.sku === values.sku);
        Object.assign(variant, { price: values.price, promoPrice: values.promo, ...(values.low_stock_level && { reorderLevel: Number(values.low_stock_level) }) });
        Object.assign(product, { name: values.product_name, version: product.version + 1, updatedAt: new Date().toISOString() });
        result.updated += 1;
      } else if (action === 'create') {
        write({ ...EMPTY, name: values.product_name, category: values.category, subcategory: values.subcategory, brand: values.brand, variants: [{ id: null, sku: values.sku, options: {}, price: values.price, promoPrice: values.promo, reorderLevel: Number(values.low_stock_level || 5), active: true }] }, null);
        result.created += 1;
      }
    }
    audit('product.import', 'product', 'csv', `Imported a file: ${result.updated} updated, ${result.created} drafts created, ${result.skipped} skipped`);
    return result;
  },
};

const EMPTY = { status: 'draft', description: '', specs: {}, details: {}, promoFrom: '', promoTo: '', warranty: { type: 'unset', months: '', provider: '', notes: '' }, axes: [], images: [] };
