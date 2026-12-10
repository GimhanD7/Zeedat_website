<?php
declare(strict_types=1);

namespace Zeedat\Models;

use Zeedat\Utils\Clock;
use Zeedat\Utils\Db;

/** Sign-in identities of customers and staff. */
final class User
{
    public static function byEmail(string $email): ?array
    {
        return Db::one('SELECT id, email, password_hash, status FROM users WHERE email = ?', [$email]);
    }

    public static function emailTaken(string $email, int $except = 0): bool
    {
        return Db::value('SELECT 1 FROM users WHERE email = ? AND id <> ?', [$email, $except]) !== null;
    }

    /** The user and customer rows of a customer who may use the site, or null. */
    public static function customer(int $userId): ?array
    {
        return Db::one(
            "SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.created_at, u.password_changed_at, c.id AS customer_id, c.marketing_emails
             FROM users u JOIN customers c ON c.user_id = u.id WHERE u.id = ? AND u.status = 'active' AND c.status = 'active'",
            [$userId]
        );
    }

    /** What the site may know about the signed-in customer. */
    public static function profile(array $row): array
    {
        return [
            'id' => (string) $row['customer_id'], 'firstName' => $row['first_name'], 'lastName' => $row['last_name'], 'email' => $row['email'], 'phone' => $row['phone'],
            'marketingEmails' => (bool) $row['marketing_emails'], 'createdAt' => Clock::iso($row['created_at']), 'passwordChangedAt' => Clock::iso($row['password_changed_at']),
        ];
    }

    /** An active staff member with their roles and permissions, or null. */
    public static function staff(int $userId): ?array
    {
        $user = Db::one("SELECT id, email, first_name, last_name FROM users WHERE id = ? AND status = 'active'", [$userId]);
        $roles = $user ? Db::all('SELECT r.slug, r.name FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ? ORDER BY r.id', [$userId]) : [];
        if (!$roles) {
            return null;
        }
        return [
            'id' => $user['id'], 'email' => $user['email'], 'name' => trim("{$user['first_name']} {$user['last_name']}"),
            'roleId' => $roles[0]['slug'], 'role' => implode(', ', array_column($roles, 'name')),
            'permissions' => Db::column('SELECT DISTINCT p.name FROM user_roles ur JOIN role_permissions rp ON rp.role_id = ur.role_id JOIN permissions p ON p.id = rp.permission_id WHERE ur.user_id = ? ORDER BY p.name', [$userId]),
        ];
    }

    public static function setPassword(int $userId, string $password): void
    {
        Db::run('UPDATE users SET password_hash = ?, password_changed_at = UTC_TIMESTAMP(), version = version + 1 WHERE id = ?', [password_hash($password, PASSWORD_DEFAULT), $userId]);
    }
}
