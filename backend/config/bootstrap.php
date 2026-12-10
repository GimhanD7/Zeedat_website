<?php
declare(strict_types=1);

// Shared start-up for the API (public/index.php) and the command line (bin/console.php).

mb_internal_encoding('UTF-8');
date_default_timezone_set('UTC');

// Zeedat\Services\OrderService -> backend/services/OrderService.php
spl_autoload_register(static function (string $class): void {
    if (!str_starts_with($class, 'Zeedat\\')) {
        return;
    }
    $parts = explode('\\', substr($class, 7));
    $file = array_pop($parts);
    $path = dirname(__DIR__) . '/' . implode('/', array_map('strtolower', $parts)) . "/{$file}.php";
    if (is_file($path)) {
        require_once $path;
    }
});

Zeedat\Utils\Env::load(dirname(__DIR__) . '/.env');

require_once __DIR__ . '/database.php';

// Problems go to the server log. The response never shows them.
error_reporting(E_ALL);
ini_set('log_errors', '1');
if (PHP_SAPI !== 'cli') {
    ini_set('display_errors', '0');
}
set_error_handler(static function (int $level, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $level)) {
        return false;
    }
    throw new ErrorException($message, 0, $level, $file, $line);
});
