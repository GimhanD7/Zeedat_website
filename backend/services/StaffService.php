<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Middleware\Session;
use Zeedat\Models\Setting;
use Zeedat\Models\User;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Db;
use Zeedat\Utils\Text;
use Zeedat\Validation\Rules;

/** Staff accounts and roles. Roles only bundle permissions; code checks permissions. */
final class StaffService
{
    public static function session(): array
    {
        $staff = Auth::staff();
        return [
            'user' => ['id' => (string) $staff['id'], 'name' => $staff['name'], 'email' => $staff['email']],
            'role' => ['id' => $staff['roleId'], 'label' => $staff['role']], 'permissions' => $staff['permissions'], 'isSample' => Setting::isSample(),
        ];
    }

    public static function list(): array
    {
        $rows = Db::all(
            'SELECT u.id, u.email, u.first_name, u.last_name, u.status, u.last_login_at, u.version, u.password_hash IS NOT NULL AS has_password, MIN(r.slug) AS role, MIN(r.name) AS role_label
             FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
             GROUP BY u.id, u.email, u.first_name, u.last_name, u.status, u.last_login_at, u.version, u.password_hash ORDER BY u.status, u.first_name, u.id'
        );
        return ['staff' => array_map(fn ($row) => [
            'id' => (string) $row['id'], 'email' => $row['email'], 'firstName' => $row['first_name'], 'lastName' => $row['last_name'], 'name' => trim("{$row['first_name']} {$row['last_name']}"), 'status' => $row['status'],
            'lastSignInAt' => Clock::iso($row['last_login_at']), 'version' => $row['version'], 'hasPassword' => (bool) $row['has_password'], 'role' => $row['role'], 'roleLabel' => $row['role_label'], 'isYou' => $row['id'] === Auth::staff()['id'],
        ], $rows), 'roles' => self::roles()];
    }

    public static function roles(): array
    {
        $permissions = [];
        foreach (Db::all('SELECT rp.role_id, p.name FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id ORDER BY p.id') as $row) {
            $permissions[$row['role_id']][] = $row['name'];
        }
        return array_map(fn ($role) => ['id' => $role['slug'], 'label' => $role['name'], 'permissions' => $permissions[$role['id']] ?? []], Db::all('SELECT id, slug, name FROM roles ORDER BY id'));
    }

    /** Adds or edits a staff account. A new one has no password: the person sets it with an emailed link. */
    public static function save(?int $id, array $input): array
    {
        [$values, $errors] = self::check($input);
        ApiError::throwIfInvalid($errors);
        $role = self::role($values['role']);
        $saved = Db::transaction(function () use ($id, $input, $values, $role) {
            $user = null;
            if ($id !== null) {
                $user = self::lock($id);
                ApiError::checkVersion($user, $input['version'] ?? null);
                self::refuseSelf($id, $role['slug'] !== self::roleOf($id), 'You can’t change your own role. Ask another owner.');
            }
            if (User::emailTaken($values['email'], $id ?? 0)) {
                throw ApiError::invalid(['email' => 'An account already uses this email.']);
            }
            $row = ['email' => $values['email'], 'first_name' => $values['firstName'], 'last_name' => $values['lastName']];
            if ($user === null) {
                $newId = Db::insert('users', $row);
                Db::insert('user_roles', ['user_id' => $newId, 'role_id' => $role['id']]);
                AuditService::log('staff.create', 'staff', $newId, "Added {$values['email']} as {$role['name']}");
                return $newId;
            }
            $roleChanged = $role['slug'] !== self::roleOf($id);
            Db::update('users', $row + ['version' => $user['version'] + 1], ['id' => $id]);
            if ($roleChanged) {
                Db::run('DELETE FROM user_roles WHERE user_id = ?', [$id]);
                Db::insert('user_roles', ['user_id' => $id, 'role_id' => $role['id']]);
                self::keepAnOwner();
            }
            AuditService::log('staff.update', 'staff', $id, $roleChanged ? "Changed the role to {$role['name']}" : 'Edited the account');
            return $id;
        });
        if ($id === null) {
            AuthService::forgotPassword($values['email']);
        }
        return ['id' => (string) $saved];
    }

    public static function setStatus(int $id, array $input): void
    {
        $status = $input['status'] ?? null;
        if (!in_array($status, ['active', 'suspended'], true)) {
            throw ApiError::invalid(['status' => 'Choose a status.']);
        }
        Db::transaction(function () use ($id, $status, $input) {
            $user = self::lock($id);
            ApiError::checkVersion($user, $input['version'] ?? null);
            self::refuseSelf($id, true, 'You can’t suspend your own account.');
            Db::update('users', ['status' => $status, 'version' => $user['version'] + 1], ['id' => $id]);
            if ($status === 'suspended') {
                self::keepAnOwner();
                Session::endAll($id);
            }
            AuditService::log("staff.{$status}", 'staff', $id, $status === 'suspended' ? 'Suspended the account and ended its sessions' : 'Made the account active again');
        });
    }

    /** @return array{0: array, 1: array} */
    private static function check(array $input): array
    {
        $values = ['firstName' => Text::line($input['firstName'] ?? ''), 'lastName' => Text::line($input['lastName'] ?? ''), 'email' => Text::email($input['email'] ?? ''), 'role' => Text::clean($input['role'] ?? '')];
        return [$values, Rules::errors([
            'firstName' => Rules::name($values['firstName'], 'the first name'), 'lastName' => Rules::max($values['lastName'], 80, 'the last name'), 'email' => Rules::email($values['email']),
            'role' => Db::value('SELECT 1 FROM roles WHERE slug = ?', [$values['role']]) ? null : 'Choose a role.',
        ])];
    }

    private static function role(string $slug): array
    {
        return Db::one('SELECT id, slug, name FROM roles WHERE slug = ?', [$slug]) ?? throw ApiError::invalid(['role' => 'Choose a role.']);
    }

    private static function roleOf(int $userId): ?string
    {
        return Db::value('SELECT r.slug FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ? ORDER BY r.id LIMIT 1', [$userId]);
    }

    /** Customers are not staff, so their ids answer 404 here. */
    private static function lock(int $id): array
    {
        return Db::one('SELECT id, email, version FROM users WHERE id = ? AND EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = users.id) FOR UPDATE', [$id]) ?? throw ApiError::notFound('staff account');
    }

    private static function refuseSelf(int $id, bool $when, string $message): void
    {
        if ($when && $id === Auth::staff()['id']) {
            throw ApiError::refused($message);
        }
    }

    /** Someone must always be able to manage staff. Runs after the change, inside its transaction. */
    private static function keepAnOwner(): void
    {
        $left = Db::value("SELECT COUNT(DISTINCT u.id) FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN role_permissions rp ON rp.role_id = ur.role_id JOIN permissions p ON p.id = rp.permission_id WHERE u.status = 'active' AND p.name = 'staff.manage'");
        if ((int) $left === 0) {
            throw ApiError::refused('At least one active account must be able to manage staff.');
        }
    }

    /* ---------- Command line ---------- */

    public static function createFromConsole(string $email, string $first, string $last, string $roleSlug, string $password): array
    {
        [$values, $errors] = self::check(['email' => $email, 'firstName' => $first, 'lastName' => $last, 'role' => $roleSlug]);
        ApiError::throwIfInvalid($errors + Rules::errors(['password' => Rules::newPassword($password)]), 'The account was not created.');
        if (User::emailTaken($values['email'])) {
            throw ApiError::invalid(['email' => 'An account already uses this email.'], 'The account was not created.');
        }
        $role = self::role($values['role']);
        Db::transaction(function () use ($values, $role, $password) {
            $id = Db::insert('users', ['email' => $values['email'], 'first_name' => $values['firstName'], 'last_name' => $values['lastName']]);
            User::setPassword($id, $password);
            Db::insert('user_roles', ['user_id' => $id, 'role_id' => $role['id']]);
            AuditService::logConsole('staff.create', 'staff', $id, "Added {$values['email']} as {$role['name']}");
        });
        return ['email' => $values['email'], 'role' => $role['name']];
    }

    public static function setPasswordFromConsole(string $email, string $password): void
    {
        $user = User::byEmail(Text::email($email)) ?? throw ApiError::notFound('account');
        ApiError::throwIfInvalid(Rules::errors(['password' => Rules::newPassword($password)]), 'The password was not changed.');
        Db::transaction(function () use ($user, $password) {
            User::setPassword($user['id'], $password);
            Session::endAll($user['id']);
            AuditService::logConsole('account.password', 'staff', $user['id'], 'Set a new password from the server');
        });
    }
}
