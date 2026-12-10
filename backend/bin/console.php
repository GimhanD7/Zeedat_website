<?php
declare(strict_types=1);

use Zeedat\Services\MigrationService;
use Zeedat\Services\StaffService;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Db;
use Zeedat\Utils\Env;

/*
 * Maintenance commands. Run from the repository root:
 *   php backend/bin/console.php <command>
 */
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__) . '/config/bootstrap.php';

/** Reads "--name=value" options. */
function option(string $name, string $default = ''): string
{
    foreach (array_slice($GLOBALS['argv'], 2) as $argument) {
        if (str_starts_with($argument, "--{$name}=")) {
            return substr($argument, strlen($name) + 3);
        }
    }
    return $default;
}

/** A password from standard input, so it never shows in the shell history or the process list. */
function readPassword(): string
{
    if (function_exists('posix_isatty') ? posix_isatty(STDIN) : stream_isatty(STDIN)) {
        fwrite(STDOUT, 'New password (it shows while you type): ');
    }
    return rtrim((string) fgets(STDIN), "\r\n");
}

const HELP = <<<'TEXT'
Commands:
  migrate              Apply new migrations (back up a live database first)
  migrate:status       List migrations and their state
  seed                 Add sample data to an empty development database
  schema:build         Rebuild database/schema/schema.sql from the migrations
  staff:create         --email= --first= --last= --role=owner   (password from standard input)
  password:set         --email=                                 (password from standard input)
  clean                Delete expired sessions, reset links and rate limits (run it daily)

TEXT;

try {
    switch ($argv[1] ?? 'help') {
        case 'migrate':
            $ran = MigrationService::migrate();
            echo $ran ? 'Applied: ' . implode(', ', $ran) . "\n" : "Nothing to apply.\n";
            break;
        case 'migrate:status':
            foreach (MigrationService::status() as $file) {
                echo str_pad($file['name'], 40) . $file['state'] . "\n";
            }
            break;
        case 'seed':
            echo MigrationService::seed() . " statements run. This is sample data: no real products, prices or people.\n";
            break;
        case 'schema:build':
            file_put_contents(MigrationService::schemaPath(), MigrationService::schema());
            echo "Wrote database/schema/schema.sql\n";
            break;
        case 'staff:create':
            $user = StaffService::createFromConsole(option('email'), option('first', 'Store'), option('last', 'Owner'), option('role', 'owner'), readPassword());
            echo "Created {$user['email']} as {$user['role']}.\n";
            break;
        case 'password:set':
            StaffService::setPasswordFromConsole(option('email'), readPassword());
            echo "Password changed. Every session of this account has ended.\n";
            break;
        case 'clean':
            $sessions = Db::run('DELETE FROM sessions WHERE last_active_at < UTC_TIMESTAMP() - INTERVAL ? DAY OR (user_id IS NULL AND last_active_at < UTC_TIMESTAMP() - INTERVAL 1 DAY)', [Env::int('SESSION_REMEMBER_DAYS', 30)])->rowCount();
            $tokens = Db::run('DELETE FROM password_resets WHERE expires_at < UTC_TIMESTAMP() - INTERVAL 1 DAY')->rowCount();
            $limits = Db::run('DELETE FROM rate_limits WHERE resets_at < UTC_TIMESTAMP()')->rowCount();
            echo "Deleted {$sessions} sessions, {$tokens} reset links and {$limits} rate limits.\n";
            break;
        default:
            echo HELP;
            exit(isset($argv[1]) && $argv[1] !== 'help' ? 1 : 0);
    }
} catch (ApiError $error) {
    fwrite(STDERR, $error->getMessage() . ' ' . implode(' ', $error->fields) . "\n");
    exit(1);
} catch (Throwable $error) {
    fwrite(STDERR, 'Failed: ' . $error->getMessage() . "\n");
    exit(1);
}
