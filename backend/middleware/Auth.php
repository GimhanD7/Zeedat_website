<?php
declare(strict_types=1);

namespace Zeedat\Middleware;

use Zeedat\Models\User;
use Zeedat\Utils\ApiError;

/** Who is asking. Read from the session and the database on every request, never from the request itself. */
final class Auth
{
    private static ?array $customer = null;
    private static ?array $staff = null;

    /** The signed-in customer's record, or null for a guest. */
    public static function customerOrGuest(): ?array
    {
        $userId = Session::for('customer')->userId();
        if (self::$customer === null && $userId !== null) {
            self::$customer = User::customer($userId);
            if (self::$customer === null) {
                Session::for('customer')->end(); // suspended or removed since signing in
            }
        }
        return self::$customer;
    }

    public static function customer(): array
    {
        return self::customerOrGuest() ?? throw self::signedOut();
    }

    /** { id, name, email, role, roleId, permissions } */
    public static function staff(): array
    {
        $userId = Session::for('staff')->userId();
        if (self::$staff === null && $userId !== null) {
            self::$staff = User::staff($userId);
            if (self::$staff === null) {
                Session::for('staff')->end();
            }
        }
        return self::$staff ?? throw self::signedOut();
    }

    public static function can(string $permission): bool
    {
        return in_array($permission, self::staff()['permissions'], true);
    }

    /** Throws 403 unless the person has one of these permissions. */
    public static function need(string ...$permissions): void
    {
        if (!array_filter($permissions, self::can(...))) {
            throw ApiError::forbidden();
        }
    }

    /** After signing in or out within the same request. */
    public static function forget(): void
    {
        self::$customer = self::$staff = null;
    }

    private static function signedOut(): ApiError
    {
        return new ApiError(401, 'unauthenticated', 'Your session has ended. Sign in again.');
    }
}
