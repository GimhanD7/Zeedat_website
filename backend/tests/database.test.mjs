/*
 * Database checks (Module 15) against a throwaway MariaDB:
 *   node --test "backend/tests/*.test.mjs"
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';
import { PHP, ROOT, startDatabase, toolsAvailable } from './support/database.mjs';

const skip = toolsAvailable ? false : 'MariaDB tools not found. Set MYSQL_BIN.';
const read = file => readFile(path.join(ROOT, file), 'utf8');
let db;
before(async () => { if (!skip) db = await startDatabase(); });
after(() => db?.stop());

const REQUIRED_TABLES = ['users', 'roles', 'permissions', 'customers', 'customer_addresses', 'categories', 'brands', 'products', 'product_variants', 'product_images', 'product_specifications',
  'branches', 'inventory', 'stock_movements', 'carts', 'cart_items', 'wishlists', 'wishlist_items', 'orders', 'order_items', 'payments', 'order_status_history', 'repair_requests', 'repair_status_history',
  'promotions', 'coupons', 'banners', 'homepage_sections', 'media', 'settings', 'audit_logs'];
const fails = (sql, pattern) => assert.rejects(db.sql(sql), error => pattern.test(error.stderr), sql);

test('migrations apply once, in order', { skip }, async () => {
  const files = (await readdir(path.join(ROOT, 'database/migrations'))).filter(name => name.endsWith('.sql')).sort();
  files.forEach((name, index) => assert.ok(name.startsWith(String(index + 1).padStart(4, '0')), `${name} is numbered without gaps`));
  assert.match(await db.console(['migrate']), /^Applied: 0001_identity/);
  assert.match(await db.console(['migrate']), /Nothing to apply/);
  assert.doesNotMatch(await db.console(['migrate:status']), /pending|CHANGED/);
});

test('every table asked for exists, in InnoDB and utf8mb4, with a primary key', { skip }, async () => {
  const tables = new Map((await db.sql(`SELECT table_name, engine, table_collation FROM information_schema.tables WHERE table_schema = '${db.name}'`)).map(([name, ...rest]) => [name, rest]));
  for (const name of REQUIRED_TABLES) assert.ok(tables.has(name), name);
  for (const [name, [engine, collation]] of tables) { assert.equal(engine, 'InnoDB', name); assert.match(collation, /^utf8mb4/, name); }
  const keyed = new Set((await db.sql(`SELECT table_name FROM information_schema.table_constraints WHERE table_schema = '${db.name}' AND constraint_type = 'PRIMARY KEY'`)).flat());
  for (const name of tables.keys()) assert.ok(keyed.has(name), `${name} has a primary key`);
});

test('money is DECIMAL(12,2) and nothing is stored as a float', { skip }, async () => {
  const columns = await db.sql(`SELECT table_name, column_name, column_type FROM information_schema.columns WHERE table_schema = '${db.name}'`);
  assert.equal(columns.filter(([, , type]) => /float|double/.test(type)).length, 0);
  const money = columns.filter(([, name]) => /price|total$|subtotal|^amount$|_fee$|discount$/.test(name) && !/total_before|total_after/.test(name));
  assert.ok(money.length >= 14);
  for (const [table, name, type] of money) assert.equal(type, 'decimal(12,2)', `${table}.${name}`);
});

test('every foreign key has an index', { skip }, async () => {
  const missing = await db.sql(`SELECT k.table_name, k.column_name FROM information_schema.key_column_usage k LEFT JOIN information_schema.statistics s
    ON s.table_schema = k.table_schema AND s.table_name = k.table_name AND s.column_name = k.column_name AND s.seq_in_index = 1
    WHERE k.table_schema = '${db.name}' AND k.referenced_table_name IS NOT NULL AND s.index_name IS NULL`);
  // promotion_products, repair_quote_items and similar use the first part of their primary key.
  assert.deepEqual(missing, []);
});

test('schema.sql matches the migrations and creates the same tables', { skip }, async () => {
  const file = (await read('database/schema/schema.sql')).replaceAll('\r\n', '\n');
  for (const name of await readdir(path.join(ROOT, 'database/migrations'))) {
    if (name.endsWith('.sql')) assert.ok(file.includes((await read(`database/migrations/${name}`)).replaceAll('\r\n', '\n').trim()), `Run "php backend/bin/console.php schema:build": ${name} differs`);
  }
  await db.root('CREATE DATABASE from_schema CHARACTER SET utf8mb4');
  await db.sql(file.replace(/^\s*--.*$/gm, ''), 'from_schema');
  const shape = name => db.sql(`SELECT table_name, column_name, column_type, is_nullable FROM information_schema.columns WHERE table_schema = '${name}' ORDER BY 1, ordinal_position`);
  assert.deepEqual(await shape('from_schema'), await shape(db.name));
});

test('the seed loads, is clearly sample data and has no passwords', { skip }, async () => {
  assert.match(await db.console(['seed']), /sample data/i);
  const one = async sql => (await db.sql(sql))[0][0];
  assert.equal(await one('SELECT COUNT(*) FROM products'), '87');
  assert.equal(await one('SELECT COUNT(*) FROM users WHERE password_hash IS NOT NULL'), '0');
  assert.equal(await one("SELECT COUNT(*) FROM customers WHERE email NOT LIKE '%@example.com'"), '0');
  assert.equal(await one("SELECT COUNT(*) FROM users WHERE email NOT LIKE '%@example.com'"), '0');
  assert.equal(await one("SELECT COUNT(*) FROM customers WHERE phone NOT LIKE '+94000000%'"), '0');
  assert.equal(await one("SELECT COUNT(*) FROM orders WHERE reference NOT LIKE 'SAMPLE-%'"), '0');
  assert.equal(await one('SELECT COUNT(*) FROM orders o WHERE o.subtotal <> (SELECT SUM(line_total) FROM order_items i WHERE i.order_id = o.id)'), '0');
  assert.equal(await one('SELECT COUNT(*) FROM orders o WHERE o.status <> (SELECT h.status FROM order_status_history h WHERE h.order_id = o.id ORDER BY id DESC LIMIT 1)'), '0');
});

test('the seed refuses production and a database that is in use', { skip }, async () => {
  await assert.rejects(db.console(['seed'], { env: { APP_ENV: 'production' } }), error => /development/.test(error.stderr));
  await assert.rejects(db.console(['seed'], { env: { APP_ENV: '' } }), error => /development/.test(error.stderr));
  await assert.rejects(db.console(['seed']), error => /already has/.test(error.stderr));
});

test('rules the database enforces by itself', { skip }, async () => {
  await fails('UPDATE inventory SET quantity = -1 WHERE variant_id = 1 AND branch_id = 1', /ck_inventory_quantity/);
  await fails("INSERT INTO product_variants (product_id, sku) SELECT product_id, sku FROM product_variants LIMIT 1", /Duplicate/);
  await fails('DELETE FROM products WHERE id = 1', /foreign key/i);
  await fails('DELETE FROM customers WHERE id = 2', /foreign key/i);
  await fails('DELETE FROM orders WHERE id = 1', /foreign key/i);
  await fails('DELETE FROM categories WHERE parent_id IS NULL LIMIT 1', /foreign key/i);
  await fails('UPDATE order_items SET line_total = 1 WHERE id = 1', /ck_order_items_amounts/);
  await fails("INSERT INTO coupons (code, type, value) VALUES ('TOO-MUCH', 'percent', 150)", /ck_coupons_value/);
  await fails("INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (999, 1, 1)", /foreign key/i);
});

test('settings stay inside one request: the API never writes to the server process environment', async () => {
  const files = (await readdir(path.join(ROOT, 'backend'), { recursive: true })).filter(name => name.endsWith('.php'));
  for (const name of files) assert.doesNotMatch((await read(path.join('backend', name))).replace(/^\s*(\*|\/\/).*$/gm, ''), /\bputenv\s*\(/, name);
});

test('numbers arrive as numbers on hosts whose PHP returns them as text', { skip }, async () => {
  const code = `require 'backend/config/bootstrap.php'; use Zeedat\\Utils\\Db;
    Db::pdo()->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true);
    echo json_encode([Db::one("SELECT r.id, r.slug, COUNT(*) AS total, CAST(1.50 AS DECIMAL(12,2)) AS price, NULL AS none, '007' AS code FROM roles r WHERE r.slug = 'owner' GROUP BY r.id, r.slug"),
      Db::value('SELECT COUNT(*) FROM roles'), Db::column('SELECT id FROM roles ORDER BY id LIMIT 2'), Db::value('SELECT id FROM roles WHERE id = 0'), Db::value('SELECT UNIX_TIMESTAMP(created_at) FROM sessions LIMIT 1')]);`;
  const { stdout } = await promisify(execFile)(PHP, ['-r', code], { cwd: ROOT, env: db.env });
  assert.deepEqual(JSON.parse(stdout), [{ id: 1, slug: 'owner', total: 1, price: '1.50', none: null, code: '007' }, 5, [1, 2], null, null]);
});
