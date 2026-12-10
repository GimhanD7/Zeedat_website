<?php
declare(strict_types=1);

namespace Zeedat\Controllers;

use Zeedat\Middleware\Auth;
use Zeedat\Middleware\Session;
use Zeedat\Models\Order;
use Zeedat\Models\Repair;
use Zeedat\Models\User;
use Zeedat\Services\AccountService;
use Zeedat\Services\AuthService;
use Zeedat\Utils\Request;
use Zeedat\Utils\Response;

/** The signed-in customer's own data. The customer id always comes from the session. */
final class AccountController
{
    public static function updateProfile(Request $request): array
    {
        return AccountService::updateProfile($request->body);
    }

    public static function changePassword(Request $request): array
    {
        AuthService::changePassword('customer', Auth::customer()['id'], $request->body);
        return ['user' => User::profile(Auth::customer())];
    }

    public static function addresses(): array
    {
        return ['addresses' => AccountService::addresses()];
    }

    public static function addAddress(Request $request): Response
    {
        return Response::created(AccountService::saveAddress(null, $request->body));
    }

    public static function saveAddress(Request $request): array
    {
        return AccountService::saveAddress($request->id('id', 'address'), $request->body);
    }

    public static function deleteAddress(Request $request): array
    {
        return AccountService::deleteAddress($request->id('id', 'address'));
    }

    public static function setDefaultAddress(Request $request): array
    {
        return AccountService::setDefaultAddress($request->id('id', 'address'));
    }

    public static function orders(): array
    {
        return ['orders' => Order::ofCustomer(Auth::customer()['customer_id'])];
    }

    public static function order(Request $request): array
    {
        return AccountService::order($request->param('reference'));
    }

    public static function repairs(): array
    {
        return ['repairs' => Repair::ofCustomer(Auth::customer()['customer_id'])];
    }

    public static function sessions(): array
    {
        return AccountService::sessions();
    }

    public static function endOtherSessions(): array
    {
        return ['ok' => true, 'signedOut' => Session::endOthers(Auth::customer()['id'], 'customer', Session::for('customer')->id())];
    }

    public static function cart(): array
    {
        return AccountService::cart();
    }

    public static function saveCart(Request $request): array
    {
        return AccountService::saveCart($request->body, false);
    }

    public static function mergeCart(Request $request): array
    {
        return AccountService::saveCart($request->body, true);
    }

    public static function wishlist(): array
    {
        return AccountService::wishlist();
    }

    public static function saveWishlist(Request $request): array
    {
        return AccountService::saveWishlist($request->body, false);
    }

    public static function mergeWishlist(Request $request): array
    {
        return AccountService::saveWishlist($request->body, true);
    }
}
