<?php
declare(strict_types=1);

// Lazy factory: requiring this file never opens a database connection.
function createDatabaseConnection(): PDO
{
    $database = envValue('DB_DATABASE');
    $username = envValue('DB_USERNAME');
    $password = envValue('DB_PASSWORD');
    if ($database === null || $username === null || $password === null) {
        throw new RuntimeException('Set local database credentials before using the database.');
    }
    $host = envValue('DB_HOST', '127.0.0.1') ?? '127.0.0.1';
    $port = envValue('DB_PORT', '3306') ?? '3306';
    if (!ctype_digit($port) || str_contains($host, ';') || str_contains($database, ';')) {
        throw new RuntimeException('Invalid database configuration.');
    }
    return new PDO(
        "mysql:host={$host};port={$port};dbname={$database};charset=utf8mb4",
        $username,
        $password,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
         PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
         PDO::ATTR_EMULATE_PREPARES => false]
    );
}
