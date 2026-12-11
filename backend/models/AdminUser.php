<?php
declare(strict_types=1);

final class AdminUser
{
    public static function ensureTable(PDO $pdo): void
    {
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS admin_users (
                id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                name VARCHAR(120) NOT NULL,
                email VARCHAR(190) NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                role VARCHAR(32) NOT NULL DEFAULT \'admin\',
                is_active TINYINT(1) NOT NULL DEFAULT 1,
                last_login_at TIMESTAMP NULL DEFAULT NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                UNIQUE KEY uq_admin_users_email (email)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
        );
    }

    public static function countAll(PDO $pdo): int
    {
        $stmt = $pdo->query('SELECT COUNT(*) FROM admin_users');
        return (int)$stmt->fetchColumn();
    }

    public static function findByEmail(PDO $pdo, string $email): ?array
    {
        $stmt = $pdo->prepare(
            'SELECT id, name, email, password_hash, role, is_active, last_login_at, created_at
             FROM admin_users
             WHERE email = :email
             LIMIT 1'
        );
        $stmt->execute([':email' => strtolower(trim($email))]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public static function findById(PDO $pdo, int $id): ?array
    {
        $stmt = $pdo->prepare(
            'SELECT id, name, email, role, is_active, last_login_at, created_at
             FROM admin_users
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public static function create(PDO $pdo, string $name, string $email, string $passwordHash, string $role = 'admin'): int
    {
        $stmt = $pdo->prepare(
            'INSERT INTO admin_users (name, email, password_hash, role, is_active)
             VALUES (:name, :email, :password_hash, :role, 1)'
        );
        $stmt->execute([
            ':name' => trim($name),
            ':email' => strtolower(trim($email)),
            ':password_hash' => $passwordHash,
            ':role' => $role,
        ]);
        return (int)$pdo->lastInsertId();
    }

    public static function touchLastLogin(PDO $pdo, int $id): void
    {
        $stmt = $pdo->prepare('UPDATE admin_users SET last_login_at = CURRENT_TIMESTAMP WHERE id = :id');
        $stmt->execute([':id' => $id]);
    }

    public static function listAll(PDO $pdo): array
    {
        $stmt = $pdo->query(
            'SELECT id, name, email, role, is_active, last_login_at, created_at
             FROM admin_users
             ORDER BY id ASC'
        );
        $rows = $stmt->fetchAll();
        return array_map([self::class, 'toPublicProfile'], is_array($rows) ? $rows : []);
    }

    public static function toPublicProfile(array $row): array
    {
        return [
            'id' => (int)$row['id'],
            'name' => (string)$row['name'],
            'email' => (string)$row['email'],
            'role' => (string)$row['role'],
            'isActive' => (int)($row['is_active'] ?? 1) === 1,
            'lastLoginAt' => $row['last_login_at'] ?? null,
            'createdAt' => $row['created_at'] ?? null,
        ];
    }
}
