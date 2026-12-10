<?php
declare(strict_types=1);

namespace Zeedat\Controllers;

use Zeedat\Middleware\Auth;
use Zeedat\Middleware\Session;
use Zeedat\Models\User;
use Zeedat\Services\AuthService;
use Zeedat\Services\StaffService;
use Zeedat\Utils\Request;
use Zeedat\Utils\Response;

/** Sessions and passwords of customers (/auth) and staff (/admin/auth). */
final class AuthController
{
    public static function csrf(): array
    {
        return ['csrfToken' => Session::for('customer')->csrfToken()];
    }

    /** { user: null } for a guest. Not an error, so the site can ask on every start. */
    public static function session(): array
    {
        $customer = Auth::customerOrGuest();
        return ['user' => $customer ? User::profile($customer) : null];
    }

    public static function signIn(Request $request): array
    {
        return AuthService::signInCustomer($request->body);
    }

    public static function signOut(): array
    {
        Session::for('customer')->end();
        return ['ok' => true];
    }

    public static function register(Request $request): Response
    {
        return Response::created(AuthService::register($request->body));
    }

    public static function forgotPassword(Request $request): array
    {
        AuthService::forgotPassword($request->input('email'));
        return ['ok' => true];
    }

    public static function checkResetToken(Request $request): array
    {
        return ['valid' => AuthService::resetTokenIsValid((string) $request->input('token'))];
    }

    public static function resetPassword(Request $request): array
    {
        AuthService::resetPassword($request->body);
        return ['ok' => true];
    }

    public static function staffCsrf(): array
    {
        return ['csrfToken' => Session::for('staff')->csrfToken()];
    }

    public static function staffSession(): array
    {
        return StaffService::session();
    }

    public static function staffSignIn(Request $request): array
    {
        return AuthService::signInStaff($request->body);
    }

    public static function staffSignOut(): array
    {
        Session::for('staff')->end();
        return ['ok' => true];
    }

    public static function staffPassword(Request $request): array
    {
        AuthService::changePassword('staff', Auth::staff()['id'], $request->body);
        return ['ok' => true];
    }
}
