<?php
declare(strict_types=1);

// CLI-only helper to apply the admin_users migration and create an admin account locally.
// Usage: php backend/scripts/create-admin.php --name="Admin" --email="admin@zeedat.lk" --password="strong-password"
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only.');
}

require_once dirname(__DIR__) . '/config/bootstrap.php';
require_once dirname(__DIR__) . '/config/database.php';
require_once dirname(__DIR__) . '/models/AdminUser.php';

$options = getopt('', ['name:', 'email:', 'password:', 'role::']);
$name = trim((string)($options['name'] ?? ''));
$email = strtolower(trim((string)($options['email'] ?? '')));
$password = (string)($options['password'] ?? '');
$role = trim((string)($options['role'] ?? 'owner'));

if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 10) {
    fwrite(STDERR, "Usage: php backend/scripts/create-admin.php --name=\"Name\" --email=\"admin@zeedat.lk\" --password=\"(min 10 chars)\" [--role=owner]\n");
    exit(1);
}

$allowedRoles = ['owner', 'admin'];
if (!in_array($role, $allowedRoles, true)) {
    fwrite(STDERR, "Invalid role. Use 'owner' or 'admin'.\n");
    exit(1);
}

$pdo = createDatabaseConnection();
$migrationPath = dirname(__DIR__, 2) . '/database/migrations/202612110001_create_admin_users.sql';
if (is_file($migrationPath)) {
    $sql = file_get_contents($migrationPath);
    if (is_string($sql) && trim($sql) !== '') {
        $pdo->exec($sql);
    }
}

if (AdminUser::findByEmail($pdo, $email) !== null) {
    fwrite(STDERR, "An admin account with that email already exists.\n");
    exit(1);
}

$hash = password_hash($password, PASSWORD_DEFAULT);
$id = AdminUser::create($pdo, $name, $email, $hash, $role);
fwrite(STDOUT, "Created admin user #{$id} ({$email}, role={$role}).\n");
