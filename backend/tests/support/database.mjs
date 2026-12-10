/*
 * A throwaway MariaDB for tests and local previews: its own data folder, its
 * own port, deleted afterwards. It never touches an installed database.
 *
 *   const db = await startDatabase();   // db.env goes to PHP
 *   await db.stop();
 *
 * Looks for XAMPP's MariaDB and PHP. Set MYSQL_BIN (folder) and PHP_BIN (file)
 * when they are somewhere else.
 */
import { execFile, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const windows = process.platform === 'win32';
const suffix = windows ? '.exe' : '';
const MYSQL_BIN = process.env.MYSQL_BIN || (windows ? 'C:/xampp/mysql/bin' : '/usr/bin');
export const PHP = process.env.PHP_BIN || (windows && existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
const tool = name => path.join(MYSQL_BIN, `${name}${suffix}`);
export const toolsAvailable = existsSync(tool('mysqld'));

export const freePort = () => new Promise((resolve, reject) => {
  const server = createServer();
  server.on('error', reject);
  server.listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => resolve(port)); });
});
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function startDatabase({ name = 'zeedat_test' } = {}) {
  const folder = await mkdtemp(path.join(tmpdir(), 'zeedat-db-'));
  const data = path.join(folder, 'data');
  const storage = path.join(folder, 'storage');
  await mkdir(storage);
  const port = await freePort();
  const password = `test-${Math.random().toString(36).slice(2)}`;
  const env = { ...process.env, APP_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: String(port), DB_DATABASE: name, DB_USERNAME: 'zeedat_test', DB_PASSWORD: password, STORAGE_PATH: storage, MAIL_DRIVER: 'log', APP_URL: 'http://127.0.0.1' };

  await exec(tool('mysql_install_db'), windows ? [`--datadir=${data}`] : [`--datadir=${data}`, '--auth-root-authentication-method=normal', '--skip-test-db']);
  const server = spawn(tool('mysqld'), ['--no-defaults', `--datadir=${data}`, `--port=${port}`, '--bind-address=127.0.0.1', '--skip-log-bin', '--innodb-flush-log-at-trx-commit=0', ...(windows ? [] : [`--socket=${path.join(folder, 'mysql.sock')}`])], { stdio: 'ignore' });
  // SQL goes through standard input: a Windows command line is limited to 32 KB.
  const root = sql => new Promise((resolve, reject) => {
    const child = execFile(tool('mysql'), ['--no-defaults', '-h127.0.0.1', `-P${port}`, '-uroot', '-N', '-B', '--default-character-set=utf8mb4'], { maxBuffer: 32 * 1024 * 1024 }, (error, stdout, stderr) => (error ? reject(Object.assign(error, { stdout, stderr })) : resolve({ stdout, stderr })));
    child.stdin.end(sql);
  });
  for (let attempt = 0; ; attempt += 1) {
    try { await root('SELECT 1'); break; } catch (error) { if (attempt > 80) throw error; await wait(250); }
  }
  await root(`CREATE DATABASE ${name} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; CREATE USER 'zeedat_test'@'%' IDENTIFIED BY '${password}'; GRANT ALL ON ${name}.* TO 'zeedat_test'@'%'; CREATE USER 'zeedat_test'@'localhost' IDENTIFIED BY '${password}'; GRANT ALL ON ${name}.* TO 'zeedat_test'@'localhost'`);

  const processes = [];
  return {
    env, port, name, storage,
    /** Runs SQL as the administrator of this throwaway server. Returns rows of text. */
    async sql(statement, database = name) {
      const { stdout } = await root(`USE ${database}; ${statement}`);
      return stdout.trim().split(/\r?\n/).filter(Boolean).map(line => line.split('\t'));
    },
    root,
    /** Runs backend/bin/console.php. */
    console(args, { input = '', env: extra = {} } = {}) {
      return new Promise((resolve, reject) => {
        const child = execFile(PHP, [path.join(ROOT, 'backend/bin/console.php'), ...args], { env: { ...env, ...extra }, maxBuffer: 8 * 1024 * 1024 }, (error, stdout, stderr) => (error ? reject(Object.assign(error, { stdout, stderr })) : resolve(stdout)));
        child.stdin.end(input);
      });
    },
    /** Starts PHP's development server for the API and waits until it answers. */
    async serve(extra = {}) {
      const apiPort = extra.port || await freePort();
      const { port: ignored, ...settings } = extra;
      const child = spawn(PHP, ['-S', `127.0.0.1:${apiPort}`, '-t', path.join(ROOT, 'backend/public'), path.join(ROOT, 'backend/public/index.php')], { env: { ...env, ...settings }, stdio: ['ignore', 'ignore', 'pipe'] });
      let log = '';
      child.stderr.on('data', chunk => { log = (log + chunk).slice(-20000); });
      processes.push(child);
      const url = `http://127.0.0.1:${apiPort}`;
      for (let attempt = 0; ; attempt += 1) {
        try { await fetch(`${url}/api/v1/health`); break; } catch (error) { if (attempt > 60) throw error; await wait(100); }
      }
      return { url, log: () => log, stop: () => child.kill() };
    },
    async stop() {
      processes.forEach(child => child.kill());
      await root('SHUTDOWN').catch(() => server.kill());
      await new Promise(resolve => { if (server.exitCode !== null) resolve(); else { server.once('exit', resolve); setTimeout(() => { server.kill(); resolve(); }, 8000).unref(); } });
      await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}
