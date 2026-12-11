<?php
declare(strict_types=1);

namespace Zeedat\Services;

use RuntimeException;
use Zeedat\Utils\Db;
use Zeedat\Utils\Env;

/**
 * Applies database/migrations in order and records each one, so a database
 * always knows its version. Applied files must never change: a checksum
 * catches that. MySQL commits each CREATE or ALTER by itself, so there is no
 * automatic rollback; restore the backup taken before migrating instead.
 */
final class MigrationService
{
    private const TABLE = 'CREATE TABLE IF NOT EXISTS schema_migrations (
  version CHAR(4) NOT NULL,
  name VARCHAR(120) NOT NULL,
  checksum CHAR(64) NOT NULL,
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

    private static function folder(): string
    {
        // A release carries the migrations inside the backend folder, where the web can't reach them.
        $released = dirname(__DIR__) . '/database';
        return is_dir($released) ? $released : dirname(__DIR__, 2) . '/database';
    }

    /** @return list<array{version: string, name: string, sql: string, checksum: string}> */
    public static function files(): array
    {
        $files = glob(self::folder() . '/migrations/[0-9][0-9][0-9][0-9]_*.sql') ?: [];
        sort($files);
        return array_map(static function (string $path): array {
            // Line endings differ between machines, so they don't count as a change.
            $sql = str_replace("\r\n", "\n", (string) file_get_contents($path));
            $name = basename($path, '.sql');
            return ['version' => substr($name, 0, 4), 'name' => $name, 'sql' => $sql, 'checksum' => hash('sha256', $sql)];
        }, $files);
    }

    /** Splits a file on semicolons at the end of a line, after dropping comment lines. */
    public static function statements(string $sql): array
    {
        $sql = preg_replace('/^\s*--.*$/m', '', $sql);
        return array_values(array_filter(array_map('trim', preg_split('/;\s*$/m', $sql)), fn ($part) => $part !== ''));
    }

    /** @return list<array{name: string, state: string}> */
    public static function status(): array
    {
        $applied = self::applied();
        return array_map(static fn ($file) => [
            'name' => $file['name'],
            'state' => !isset($applied[$file['version']]) ? 'pending' : ($applied[$file['version']] === $file['checksum'] ? 'applied' : 'CHANGED AFTER IT WAS APPLIED'),
        ], self::files());
    }

    /** @return list<string> the migrations that ran */
    public static function migrate(): array
    {
        $applied = self::applied();
        $ran = [];
        foreach (self::files() as $file) {
            if (isset($applied[$file['version']])) {
                if ($applied[$file['version']] !== $file['checksum']) {
                    throw new RuntimeException("{$file['name']} changed after it was applied. Add a new migration instead.");
                }
                continue;
            }
            foreach (self::statements($file['sql']) as $statement) {
                Db::pdo()->exec($statement);
            }
            Db::insert('schema_migrations', ['version' => $file['version'], 'name' => $file['name'], 'checksum' => $file['checksum']]);
            $ran[] = $file['name'];
        }
        return $ran;
    }

    /** Sample data for development only. */
    public static function seed(): int
    {
        if (Env::isProduction()) {
            throw new RuntimeException('Sample data is for development. Set APP_ENV=local to use it.');
        }
        if ((int) Db::value('SELECT COUNT(*) FROM products') > 0 || (int) Db::value('SELECT COUNT(*) FROM customers') > 0) {
            throw new RuntimeException('This database already has products or customers. Seed an empty one.');
        }
        $sql = (string) file_get_contents(self::folder() . '/seeds/seed.sql');
        $statements = self::statements(str_replace("\r\n", "\n", $sql));
        Db::transaction(static function () use ($statements): void {
            foreach ($statements as $statement) {
                Db::pdo()->exec($statement);
            }
        });
        return count($statements);
    }

    /** schema.sql: every migration in one file, for a new database on a host without a command line. */
    public static function schema(): string
    {
        $parts = [
            "-- ZEEDAT database schema. GENERATED from database/migrations by:\n--   php backend/bin/console.php schema:build\n-- Import it into an EMPTY database (phpMyAdmin or the mysql client).\n-- An existing database is updated with: php backend/bin/console.php migrate\n\nSET NAMES utf8mb4;\nSET time_zone = '+00:00';\n",
            self::TABLE . ";\n",
        ];
        foreach (self::files() as $file) {
            $parts[] = "-- ---------- {$file['name']} ----------\n\n" . trim($file['sql']) . "\n";
            $parts[] = "INSERT INTO schema_migrations (version, name, checksum) VALUES ('{$file['version']}', '{$file['name']}', '{$file['checksum']}');\n";
        }
        return implode("\n", $parts);
    }

    public static function schemaPath(): string
    {
        return self::folder() . '/schema/schema.sql';
    }

    /** @return array<string, string> version => checksum */
    private static function applied(): array
    {
        Db::pdo()->exec(self::TABLE);
        return array_column(Db::all('SELECT version, checksum FROM schema_migrations'), 'checksum', 'version');
    }
}
