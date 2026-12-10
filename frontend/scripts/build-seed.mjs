/*
 * Writes database/seeds/seed.sql from the sample catalogue and sample records in
 * src/mocks. Development only: the products, prices, people, orders and
 * repairs are all made up. Accounts have no password, so nobody can sign in
 * until `php backend/bin/console.php password:set` gives them one.
 *
 *   npm run seed:build
 *
 * Times are written relative to the moment the file is imported, so the
 * dashboard always has recent activity.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { navCategories } from '../src/config/navigation.js';
import { ORDER_STAGES } from '../src/config/account.js';
import { REPAIR_STAGES, serviceTypesFor, topicsFor } from '../src/config/care.js';
import { DISTRICTS, provinceOf } from '../src/config/sriLanka.js';
import { variantLabel } from '../src/utils/variants.js';
import { specFieldsFor } from '../src/utils/adminProduct.js';
import { cleanDocument } from '../src/utils/content.js';
import { DEFAULT_DOCUMENTS } from '../src/store/siteStore.js';
import { sampleBrands } from '../src/mocks/brands.js';
import { SAMPLE_DEVICES } from '../src/mocks/careData.js';
import { SAMPLE_DISCOUNT_CODES } from '../src/mocks/checkoutConfig.js';
import { SAMPLE_REORDER_LEVEL, seeded } from '../src/mocks/adminData.js';
import { SAMPLE_BRANDS, sampleProducts } from '../src/mocks/products.js';

const out = [];
const quote = value => (value === null || value === undefined ? 'NULL' : typeof value === 'number' ? String(value) : typeof value === 'boolean' ? (value ? '1' : '0')
  : value?.sql ? value.sql : `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "''").replace(/\r?\n/g, '\\n')}'`);
const raw = sql => ({ sql });
const minutesAgo = minutes => raw(`UTC_TIMESTAMP() - INTERVAL ${Math.max(0, Math.round(minutes))} MINUTE`);
function insert(table, columns, rows) {
  for (let start = 0; start < rows.length; start += 100) {
    out.push(`INSERT INTO ${table} (${columns.join(', ')}) VALUES\n${rows.slice(start, start + 100).map(row => `  (${row.map(quote).join(', ')})`).join(',\n')};`);
  }
}

/* ---------- Catalogue ---------- */

const categoryRows = [];
const categoryId = new Map();
for (const [index, category] of navCategories.entries()) {
  categoryId.set(category.slug, categoryRows.length + 1);
  categoryRows.push([categoryRows.length + 1, null, category.slug, category.slug, category.label, null, category.slug, index]);
  let position = 0;
  for (const group of category.groups) {
    for (const link of group.links) {
      const path = `${category.slug}/${link.slug}`;
      if (categoryId.has(path)) continue;
      categoryId.set(path, categoryRows.length + 1);
      categoryRows.push([categoryRows.length + 1, categoryId.get(category.slug), path, link.slug, link.label, group.title, null, position]);
      position += 1;
    }
  }
}
insert('categories', ['id', 'parent_id', 'path', 'slug', 'name', 'group_label', 'spec_template', 'position'], categoryRows);

const brandId = new Map([...SAMPLE_BRANDS, ...sampleBrands].map((brand, index) => [brand.slug, index + 1]));
insert('brands', ['id', 'slug', 'name'], [...SAMPLE_BRANDS, ...sampleBrands].map(brand => [brandId.get(brand.slug), brand.slug, brand.name]));

/** 's-001' -> 1, so the sample ids in the homepage content can be translated. */
const productId = id => Number(id.slice(2));
const media = src => raw(`(SELECT id FROM media WHERE path = ${quote(src)})`);
const tables = { products: [], tags: [], options: [], values: [], variants: [], links: [], images: [], specs: [], stock: [] };
let optionId = 0; let valueId = 0; let variantId = 0;
const catalogue = new Map();

for (const item of sampleProducts) {
  const id = productId(item.id);
  const random = seeded(`stock-${item.id}`);
  tables.products.push([id, item.slug, item.name, categoryId.get(item.category), categoryId.get(`${item.category}/${item.subcategory}`), brandId.get(item.brand), item.description, item.keywords || '', 'published', item.popularity, item.releasedAt, `${item.releasedAt} 03:30:00`, `${item.releasedAt} 03:30:00`, `${item.releasedAt} 03:30:00`]);
  for (const tag of new Set(item.tags)) if (tag !== item.subcategory && categoryId.has(`${item.category}/${tag}`)) tables.tags.push([id, categoryId.get(`${item.category}/${tag}`)]);
  for (const [key, value] of Object.entries(item.specs)) tables.specs.push([id, 'facet', key, value]);
  for (const field of specFieldsFor(item.category, item.subcategory).flatMap(group => group.fields)) if (field.required && field.store === 'details') tables.specs.push([id, 'detail', field.key, `Sample ${field.label.toLowerCase()}`]);
  const valueIds = new Map();
  item.variantAxes.forEach((axis, position) => {
    optionId += 1;
    tables.options.push([optionId, id, axis.key, position]);
    axis.options.forEach((option, order) => { valueId += 1; valueIds.set(`${axis.key}:${option.value}`, valueId); tables.values.push([valueId, optionId, option.label, order]); });
  });
  const variants = item.variants.map((variant, position) => {
    variantId += 1;
    tables.variants.push([variantId, id, variant.sku, variant.compareAt ?? variant.price, variant.compareAt ? variant.price : null, SAMPLE_REORDER_LEVEL, position]);
    for (const [axis, value] of Object.entries(variant.options)) tables.links.push([variantId, valueIds.get(`${axis}:${value}`)]);
    const quantity = variant.availability === 'out-of-stock' ? 0 : variant.availability === 'low-stock' ? 1 + Math.floor(random() * SAMPLE_REORDER_LEVEL) : SAMPLE_REORDER_LEVEL + 3 + Math.floor(random() * 25);
    const first = Math.ceil(quantity * 0.7);
    tables.stock.push([variantId, 1, first], [variantId, 2, quantity - first]);
    return { id: variantId, sku: variant.sku, price: variant.price, regular: variant.compareAt ?? variant.price, label: variantLabel(item, variant) };
  });
  item.gallery.filter(image => image.src).forEach((image, position) => tables.images.push([id, media(image.src), image.alt, position]));
  catalogue.set(item.id, { id, item, variants });
}
insert('products', ['id', 'slug', 'name', 'category_id', 'subcategory_id', 'brand_id', 'description', 'keywords', 'status', 'popularity', 'released_on', 'published_at', 'created_at', 'updated_at'], tables.products);
insert('product_tags', ['product_id', 'category_id'], tables.tags);
insert('product_options', ['id', 'product_id', 'axis', 'position'], tables.options);
insert('product_option_values', ['id', 'option_id', 'label', 'position'], tables.values);
insert('product_variants', ['id', 'product_id', 'sku', 'price', 'promo_price', 'reorder_level', 'position'], tables.variants);
insert('variant_option_values', ['variant_id', 'option_value_id'], tables.links);
insert('product_images', ['product_id', 'media_id', 'alt', 'position'], tables.images);
insert('product_specifications', ['product_id', 'kind', 'spec_key', 'value'], tables.specs);
out.push("UPDATE branches SET name = 'Sample branch 1' WHERE id = 1;");
insert('branches', ['id', 'name', 'position'], [[2, 'Sample branch 2', 1]]);
insert('inventory', ['variant_id', 'branch_id', 'quantity'], tables.stock);

/* ---------- People ---------- */

const CUSTOMERS = 40;
const TECHNICIANS = 3;
const random = seeded('zeedat-seed');
const pad = value => String(value).padStart(3, '0');
const pick = list => list[Math.floor(random() * list.length)];
const between = (min, max) => min + Math.floor(random() * (max - min + 1));

insert('users', ['id', 'email', 'first_name', 'last_name', 'phone'], [
  [1, 'owner@example.com', 'Sample', 'Owner', null],
  ...Array.from({ length: TECHNICIANS }, (_, index) => [index + 2, `technician${index + 1}@example.com`, 'Sample', `Technician ${index + 1}`, null]),
  [5, 'sales@example.com', 'Sample', 'Sales', null], [6, 'editor@example.com', 'Sample', 'Editor', null],
  [7, 'customer@example.com', 'Sample', 'Customer', null],
]);
out.push("INSERT INTO user_roles (user_id, role_id) SELECT u.id, r.id FROM users u JOIN roles r ON r.slug = CASE WHEN u.id = 1 THEN 'owner' WHEN u.id BETWEEN 2 AND 4 THEN 'technician' WHEN u.id = 5 THEN 'sales' WHEN u.id = 6 THEN 'editor' END WHERE u.id <= 6;");
// Sri Lankan numbers never start 00, so these cannot ring anyone.
const customers = [{ id: 1, name: 'Sample Customer', email: 'customer@example.com', phone: '+94000000001' }, ...Array.from({ length: CUSTOMERS - 1 }, (_, index) => ({ id: index + 2, name: `Sample customer ${pad(index + 2)}`, email: `sample${pad(index + 2)}@example.com`, phone: `+94000000${pad(index + 2)}` }))];
insert('customers', ['id', 'user_id', 'name', 'email', 'phone', 'created_at'], customers.map(customer => [customer.id, customer.id === 1 ? 7 : null, customer.name, customer.email, customer.phone, minutesAgo((120 + customer.id * 5) * 1440)]));
const address = () => { const district = pick(DISTRICTS); return { line1: `${between(1, 90)} Sample Road`, line2: '', city: 'Sample Town', district, postal: '10100' }; };
insert('customer_addresses', ['customer_id', 'label', 'recipient', 'phone', 'line1', 'line2', 'city', 'district', 'postal_code', 'is_default'], [
  [1, 'Home', 'Sample Customer', null, '12 Sample Road', '', 'Sample Town', 'Colombo', '10100', true],
  [1, 'Office', 'Sample Customer', null, '4th Floor, 45 Example Avenue', 'Near the clock tower', 'Example City', 'Kandy', '20000', false],
]);

/* ---------- Orders ---------- */

const ORDER_DAYS = 75;
const orders = { orders: [], items: [], payments: [], history: [] };
let orderId = 0; let itemId = 0;
const sellers = [...catalogue.values()];
const weights = sellers.map(({ item }) => (item.popularity + 10) / Math.sqrt(item.price));
const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
const pickProduct = () => { let target = random() * weightTotal; return sellers.find((_, index) => { target -= weights[index]; return target <= 0; }) || sellers[0]; };

for (let day = ORDER_DAYS; day >= 0; day -= 1) {
  for (let count = between(2, 5); count > 0; count -= 1) {
    orderId += 1;
    const placed = day * 1440 + between(10, 1200);
    const customer = random() < 0.06 ? customers[0] : pick(customers);
    const fulfilment = random() < 0.75 ? 'delivery' : 'pickup';
    const method = pick(fulfilment === 'delivery' ? ['bank-transfer', 'cash-on-delivery'] : ['bank-transfer', 'pay-at-store']);
    const stages = ORDER_STAGES[fulfilment];
    const chance = random();
    const cancelled = chance < 0.06;
    const reached = cancelled ? 0 : Math.min(stages.length - 1, Math.floor(day * 0.9 + chance * 1.6));
    const status = cancelled ? 'cancelled' : stages[reached].id;
    const ship = fulfilment === 'delivery' ? address() : null;
    const lines = new Map();
    for (let index = between(1, 3); index > 0; index -= 1) { const product = pickProduct(); const variant = pick(product.variants); lines.set(variant.id, { product, variant, quantity: variant.price < 15000 && random() > 0.6 ? 2 : 1 }); }
    const subtotal = [...lines.values()].reduce((sum, line) => sum + line.quantity * line.variant.price, 0);
    orders.orders.push([orderId, `SAMPLE-${String(orderId).padStart(5, '0')}`, customer.id, status, fulfilment, method, customer.name, customer.email, customer.phone, ship && customer.name, ship?.line1, ship?.line2, ship?.city, ship?.district, ship && provinceOf(ship.district), ship?.postal,
      [...lines.values()].reduce((sum, line) => sum + line.quantity, 0), subtotal, subtotal, minutesAgo(placed), minutesAgo(placed)]);
    for (const { product, variant, quantity } of lines.values()) { itemId += 1; orders.items.push([itemId, orderId, product.id, variant.id, product.item.name, variant.label, variant.sku, product.item.category, product.item.image, quantity, variant.regular, variant.price, quantity * variant.price]); }
    const onHandover = method !== 'bank-transfer';
    const finished = ['delivered', 'collected'].includes(status);
    const paid = cancelled ? 'not-charged' : onHandover ? (finished ? 'paid' : 'due') : status === 'placed' ? 'awaiting' : 'paid';
    orders.payments.push([orderId, paid, subtotal, paid === 'paid' ? `SAMPLE-RECEIPT-${orderId}` : null, minutesAgo(placed)]);
    const step = (stage, index, note = null) => orders.history.push([orderId, stage, note, index ? 1 : null, index ? 'Sample Owner' : 'Customer', minutesAgo(Math.max(1, placed - index * 800))]);
    stages.slice(0, reached + 1).forEach((stage, index) => step(stage.id, index));
    if (cancelled) step('cancelled', 1, 'Sample cancellation');
  }
}
insert('orders', ['id', 'reference', 'customer_id', 'status', 'fulfilment', 'payment_method', 'contact_name', 'contact_email', 'contact_phone', 'ship_recipient', 'ship_line1', 'ship_line2', 'ship_city', 'ship_district', 'ship_province', 'ship_postal_code', 'item_count', 'subtotal', 'total', 'placed_at', 'updated_at'], orders.orders);
insert('order_items', ['id', 'order_id', 'product_id', 'variant_id', 'product_name', 'option_label', 'sku', 'category_slug', 'image_path', 'quantity', 'regular_price', 'unit_price', 'line_total'], orders.items);
insert('payments', ['order_id', 'status', 'amount', 'reference', 'created_at'], orders.payments);
insert('order_status_history', ['order_id', 'status', 'note', 'user_id', 'actor_name', 'created_at'], orders.history);

/* ---------- Repairs ---------- */

insert('repair_devices', ['device_type', 'brand_slug', 'brand', 'model', 'position'], Object.entries(SAMPLE_DEVICES).flatMap(([type, brands]) => brands.flatMap((brand, order) => brand.models.map((model, index) => [type, brand.value, brand.label, model, order * 100 + index]))));
const repairs = { requests: [], history: [], notes: [], quotes: [], items: [] };
for (let repairId = 1; repairId <= 60; repairId += 1) {
  const day = 62 - repairId;
  const created = day * 1440 + between(30, 900);
  const customer = repairId % 12 === 0 ? customers[0] : pick(customers);
  const deviceType = pick(Object.keys(SAMPLE_DEVICES));
  const brand = pick(SAMPLE_DEVICES[deviceType]);
  const service = pick(serviceTypesFor(deviceType)).value;
  const topic = pick(topicsFor(service, deviceType));
  const chance = random();
  const cancelled = chance < 0.06;
  const stage = cancelled ? 0 : Math.min(REPAIR_STAGES.length - 1, Math.floor(day * (0.12 + chance * 0.4)));
  const status = cancelled ? 'cancelled' : REPAIR_STAGES[stage].id;
  const technician = stage >= 1 ? between(2, 4) : null;
  const name = technician && `Sample Technician ${technician - 1}`;
  const done = stage >= 5;
  repairs.requests.push([repairId, `REPAIR-SAMPLE-${String(repairId).padStart(4, '0')}`, customer.id, status, stage >= 4 ? 'approved' : stage === 3 ? 'waiting' : 'none', deviceType, `${brand.label} ${pick(brand.models)}`, service, topic.value, `Sample description: ${topic.label.toLowerCase()}.`, raw(`DATE(UTC_TIMESTAMP() - INTERVAL ${Math.max(0, day - 2)} DAY)`),
    customer.name, customer.email, customer.phone, technician, done ? 'Sample summary: the part was replaced and the device tested.' : null, done ? minutesAgo(Math.max(1, created - 4000)) : null, done ? name : null, minutesAgo(created), minutesAgo(created)]);
  REPAIR_STAGES.slice(0, stage + 1).forEach((item, index) => repairs.history.push([repairId, item.id, null, index ? technician : null, index ? name : 'Customer', minutesAgo(Math.max(1, created - index * 900))]));
  if (cancelled) repairs.history.push([repairId, 'cancelled', 'Sample cancellation', 1, 'Sample Owner', minutesAgo(Math.max(1, created - 600))]);
  if (stage >= 2) repairs.notes.push([repairId, 'Sample inspection note: the fault was confirmed on the bench.', technician, name, minutesAgo(Math.max(1, created - 1000))]);
  // Sample amounts to fill the form. They are not ZEEDAT repair prices.
  if (stage >= 3) { repairs.quotes.push([repairId, 'sent', minutesAgo(Math.max(1, created - 2500)), stage >= 4 ? minutesAgo(Math.max(1, created - 3000)) : null, stage >= 4 ? 'Phone' : null, stage >= 4 ? name : null]); repairs.items.push([repairId, 0, 'Sample part', 4000 + between(0, 12) * 500], [repairId, 1, 'Sample labour', 2500]); }
}
insert('repair_requests', ['id', 'reference', 'customer_id', 'status', 'approval', 'device_type', 'device_name', 'service_type', 'topic', 'description', 'preferred_date', 'contact_name', 'contact_email', 'contact_phone', 'technician_id', 'work_summary', 'work_done_at', 'work_done_by', 'created_at', 'updated_at'], repairs.requests);
insert('repair_status_history', ['repair_id', 'status', 'note', 'user_id', 'actor_name', 'created_at'], repairs.history);
insert('repair_notes', ['repair_id', 'body', 'user_id', 'actor_name', 'created_at'], repairs.notes);
insert('repair_quotes', ['repair_id', 'status', 'sent_at', 'replied_at', 'reply_channel', 'reply_recorded_by'], repairs.quotes);
insert('repair_quote_items', ['repair_id', 'position', 'description', 'amount'], repairs.items);

/* ---------- Coupons, settings, homepage ---------- */

insert('coupons', ['code', 'description', 'type', 'value'], SAMPLE_DISCOUNT_CODES.map(code => [code.code, code.label, code.type, code.value]));
out.push("UPDATE settings SET value = 'true' WHERE name IN ('store.accepting_orders', 'store.sample_data');");
out.push("UPDATE settings SET value = '[\"bank-transfer\",\"cash-on-delivery\",\"pay-at-store\"]' WHERE name = 'store.payment_methods';");

/** Sample product ids ('s-001') in the content become database ids ('1'). */
const translate = value => (Array.isArray(value) ? value.map(translate) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, translate(item)]))
  : typeof value === 'string' && /^s-\d{3}$/.test(value) ? String(productId(value)) : value);
const { sections } = translate(cleanDocument('homepage', DEFAULT_DOCUMENTS.homepage));
insert('homepage_sections', ['stage', 'position', 'section_key', 'type', 'tone', 'is_enabled', 'content'], sections.map((section, position) => ['published', position, section.id, section.type, section.tone ?? null, section.enabled, JSON.stringify(section.props)]));
out.push("UPDATE settings SET published_at = UTC_TIMESTAMP(), published_by = 1 WHERE name = 'content.homepage';");

const header = `-- SAMPLE DATA FOR DEVELOPMENT ONLY. Never import this into a live database.
-- GENERATED by: npm run seed:build (frontend/scripts/build-seed.mjs). Do not edit.
--
-- Everything is made up: products, prices, stock, people, orders and repairs.
-- Email addresses use example.com and no account has a password. To sign in,
-- set one:  php backend/bin/console.php password:set --email=owner@example.com
--
-- Import it after the migrations with:  php backend/bin/console.php seed
-- (that command refuses to run when APP_ENV=production).

`;
const path = fileURLToPath(new URL('../../database/seeds/seed.sql', import.meta.url));
writeFileSync(path, `${header}${out.join('\n\n')}\n`);
console.log(`Wrote database/seeds/seed.sql: ${sampleProducts.length} products, ${orderId} orders, ${repairs.requests.length} repairs`);
