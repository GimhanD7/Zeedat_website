<?php
declare(strict_types=1);

namespace Zeedat\Controllers;

use Zeedat\Middleware\Auth;
use Zeedat\Middleware\RateLimit;
use Zeedat\Models\Repair;
use Zeedat\Models\Taxonomy;
use Zeedat\Services\CatalogueService;
use Zeedat\Services\CheckoutService;
use Zeedat\Services\ContentService;
use Zeedat\Services\PricingService;
use Zeedat\Services\RepairService;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Db;
use Zeedat\Utils\Request;
use Zeedat\Utils\Response;
use Zeedat\Utils\Text;

/** The public store: catalogue, content, cart prices, checkout and repair requests. */
final class StoreController
{
    /** With the database check, so monitoring notices an outage. Says nothing about the server. */
    public static function health(): array
    {
        Db::value('SELECT 1');
        return ['status' => 'ok', 'service' => 'zeedat-api'];
    }

    public static function site(): array
    {
        return ContentService::site();
    }

    public static function products(Request $request): array
    {
        return CatalogueService::browse($request);
    }

    public static function product(Request $request): array
    {
        return CatalogueService::detail($request->param('slug'));
    }

    public static function lookup(Request $request): array
    {
        return CatalogueService::lookup($request->queryText('ids', 2000));
    }

    public static function comparable(Request $request): array
    {
        return CatalogueService::comparable($request->queryText('group', 80));
    }

    public static function search(Request $request): array
    {
        return CatalogueService::suggest($request->queryText('q', 100));
    }

    public static function categories(): array
    {
        return Taxonomy::publicCategories();
    }

    public static function brands(): array
    {
        return Taxonomy::publicBrands();
    }

    public static function brand(Request $request): array
    {
        return CatalogueService::brand($request->param('slug'));
    }

    public static function quote(Request $request): array
    {
        if (Text::clean($request->input('coupon') ?? '') !== '') {
            RateLimit::hit('coupon', Request::ip(), 60, 600); // codes can't be found by trying
        }
        return PricingService::quote($request->body, Auth::customerOrGuest());
    }

    public static function checkoutConfig(): array
    {
        return CheckoutService::config();
    }

    public static function placeOrder(Request $request): Response
    {
        return Response::created(CheckoutService::placeOrder($request->body, Request::header('Idempotency-Key'), Auth::customerOrGuest()));
    }

    public static function devices(): object
    {
        return (object) Repair::devices();
    }

    public static function requestRepair(Request $request): Response
    {
        return Response::created(RepairService::submit($request->body, $request->files, Auth::customerOrGuest()));
    }

    /** One message for a wrong reference and for wrong contact details, so references can't be tested. */
    public static function trackRepair(Request $request): array
    {
        $reference = strtoupper(Text::clean($request->input('reference') ?? ''));
        $contact = Text::clean($request->input('contact') ?? '');
        return Repair::track($reference, $contact) ?? throw new ApiError(404, 'not-found', 'We couldn’t find a request with these details. Check the reference and the phone number or email you used.');
    }
}
