<?php
declare(strict_types=1);

use Zeedat\Utils\Env;

// Lazy factory: requiring this file never opens a database connection.
function createDatabaseConnection(): PDO
{
    $database = Env::get('DB_DATABASE');
    $username = Env::get('DB_USERNAME');
    $password = Env::get('DB_PASSWORD');
    if (!$database || !$username) {
        throw new RuntimeException('Set DB_DATABASE and DB_USERNAME in backend/.env before using the database.');
    }
    // XAMPP's local root user has no password. A live database must have one.
    if ($password === '' && Env::isProduction()) {
        throw new RuntimeException('Set DB_PASSWORD in backend/.env before using the database.');
    }
    $host = Env::get('DB_HOST', '127.0.0.1');
    $port = Env::get('DB_PORT', '3306');
    if (!ctype_digit($port) || str_contains($host, ';') || str_contains($database, ';')) {
        throw new RuntimeException('Invalid database configuration.');
    }
    $pdo = new PDO(
        "mysql:host={$host};port={$port};dbname={$database};charset=utf8mb4",
        $username,
        $password,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
         PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
         PDO::ATTR_EMULATE_PREPARES => false]
    );
    // Times are stored in UTC, and bad values are refused instead of being cut short.
    $pdo->exec("SET time_zone = '+00:00', sql_mode = 'STRICT_TRANS_TABLES,ONLY_FULL_GROUP_BY,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
    return $pdo;
}
