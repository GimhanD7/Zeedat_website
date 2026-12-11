/*
 * Builds what goes on the cPanel host (public_html). Used by npm run release and
 * by .github/workflows/deploy.yml, so both publish exactly the same files:
 *
 *   release/site/               the website, .htaccess and the API bridge -> public_html/
 *   release/backend/            the PHP API with its migrations           -> public_html/backend/
 *   release/zeedat-website.zip  both together, for an upload by hand
 *   release/database.sql        tables, settings and categories for a NEW database (phpMyAdmin import)
 *
 * Always a live build: values from frontend/.env for this computer (sample data,
 * a test WhatsApp number) are not used, and the script stops when sample records,
 * secrets or private files would be included. Steps: docs/deployment.md.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = path.join(ROOT, 'release');
const at = (...parts) => path.join(ROOT, ...parts);

/** Every file below a folder, as { name (with /), path }. */
function listFiles(folder, skip = () => false, prefix = '') {
  return readdirSync(path.join(folder, prefix), { withFileTypes: true }).flatMap(entry => {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (skip(name)) return [];
    if (entry.isDirectory()) return listFiles(folder, skip, name);
    return entry.isFile() ? [{ name, path: path.join(folder, name) }] : [];
  });
}

/**
 * A ZIP with Unix permissions (folders 0755, files 0644). ZIPs made on Windows
 * can arrive writable for everyone, and cPanel refuses to run such PHP files.
 */
function zip(entries) {
  const folders = new Set(entries.flatMap(({ name }) => name.split('/').slice(0, -1).map((_, index, parts) => `${parts.slice(0, index + 1).join('/')}/`)));
  const items = [...[...folders].sort().map(name => ({ name, data: Buffer.alloc(0), mode: 0o40755 })), ...entries.map(entry => ({ ...entry, mode: 0o100644 }))];
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const { name, data, mode } of items) {
    const title = Buffer.from(name);
    const packed = deflateRawSync(data, { level: 9 });
    const small = packed.length < data.length;
    const body = small ? packed : data;
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x0800, 2); // UTF-8 names
    common.writeUInt16LE(small ? 8 : 0, 4);
    common.writeUInt16LE(time, 6);
    common.writeUInt16LE(date, 8);
    common.writeUInt32LE(crc32(data), 10);
    common.writeUInt32LE(body.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(title.length, 22);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(((mode << 16) | (name.endsWith('/') ? 0x10 : 0)) >>> 0, 6);
    tail.writeUInt32LE(offset, 10);
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), common, title, body);
    directory.push(Buffer.from('PK\x01\x02', 'latin1'), Buffer.from([20, 3]), common, tail, title); // 3: made on Unix
    offset += 30 + title.length + body.length;
  }
  const index = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1');
  end.writeUInt16LE(items.length, 8);
  end.writeUInt16LE(items.length, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, index, end]);
}

// 1. The website. These values win over frontend/.env.
const env = { ...process.env, VITE_DATA_SOURCE: 'api', VITE_API_BASE_URL: '/api/v1', VITE_WHATSAPP_NUMBER: '' };
execFileSync(process.execPath, [at('frontend/node_modules/vite/bin/vite.js'), 'build', '--outDir', 'dist', '--emptyOutDir'], { cwd: at('frontend'), env, stdio: 'inherit' });

const load = (prefix, files) => files.map(file => ({ name: prefix + file.name, data: readFileSync(file.path) }));
const website = [
  ...load('', listFiles(at('frontend/dist'), name => name.endsWith('.gitkeep'))),
  { name: '.htaccess', data: readFileSync(at('deploy/cpanel/.htaccess')) },
  { name: 'api-entry.php', data: readFileSync(at('deploy/cpanel/api-entry.php')) },
  { name: 'media/.htaccess', data: readFileSync(at('backend/public/media/.htaccess')) },
];

// 2. The API. Never the local .env, uploads, private files, tests or sample data.
// backend/public/.htaccess opens that folder for other set-ups: here nothing below /backend may open.
const skipped = name => /^(tests|public\/media)(\/|$)/.test(name) || /(^|\/)(\.env.*|\.gitkeep|.*\.log|error_log)$/.test(name)
  || ['.htaccess', 'public/.htaccess'].includes(name) || (name.startsWith('storage/') && name !== 'storage/.htaccess');
const app = [
  ...load('', listFiles(at('backend'), skipped)),
  { name: '.htaccess', data: readFileSync(at('deploy/cpanel/backend.htaccess')) },
  { name: 'env-production.txt', data: readFileSync(at('deploy/cpanel/env-production.txt')) },
  ...load('database/migrations/', listFiles(at('database/migrations'), name => !name.endsWith('.sql'))),
];

// 3. Stop when something that must stay here would leave.
const localEnv = (() => { try { return readFileSync(at('frontend/.env'), 'utf8'); } catch { return ''; } })();
const testNumber = localEnv.match(/^VITE_WHATSAPP_NUMBER=(\d{8,15})/m)?.[1];
const forbidden = ['SAMPLE-001', 'Preview2026', 'DEMO10', 'DB_PASSWORD', ...(testNumber ? [testNumber] : [])];
const problems = website.flatMap(({ name, data }) => (/\.(js|css|html)$/.test(name) ? forbidden.filter(text => data.includes(text)).map(text => `${name} contains ${text}`) : []));
for (const { name } of [...website, ...app]) if (/(^|\/)\.env|\.map$|seed\.sql/.test(name)) problems.push(`${name} must not be published`);
for (const need of ['index.html', '.htaccess', 'api-entry.php', 'media/.htaccess']) if (!website.some(file => file.name === need)) problems.push(`${need} is missing`);
const schema = readFileSync(at('database/schema/schema.sql'), 'utf8');
for (const file of readdirSync(at('database/migrations'))) if (file.endsWith('.sql') && !schema.includes(`'${path.basename(file, '.sql')}'`)) problems.push(`schema.sql has no ${file}: run "php backend/bin/console.php schema:build"`);
// A new database also gets the store's categories, or every menu link would be empty. Nothing else comes from the seed file.
const categories = readFileSync(at('database/seeds/seed.sql'), 'utf8').match(/^INSERT INTO categories [^;]*;/gm)?.join('\n');
if (!categories) problems.push('no categories found in seed.sql: run "npm run seed:build"');
if (problems.length) {
  console.error(`\nNo release was made:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

rmSync(OUT, { recursive: true, force: true });
for (const [folder, files] of [['site', website], ['backend', app]]) {
  for (const { name, data } of files) {
    const target = path.join(OUT, folder, name);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, data);
  }
}
const database = `${schema}\n-- ---------- Categories (edit them in the admin) ----------\n\n${categories}\n`;
for (const [name, data] of [['zeedat-website.zip', zip([...website, ...app.map(file => ({ ...file, name: `backend/${file.name}` }))])], ['database.sql', database]]) {
  writeFileSync(path.join(OUT, name), data);
  console.log(`release/${name}  ${(data.length / 1024 / 1024).toFixed(2)} MB`);
}
console.log('Next: docs/deployment.md');
