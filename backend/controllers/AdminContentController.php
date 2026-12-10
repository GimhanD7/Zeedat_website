<?php
declare(strict_types=1);

namespace Zeedat\Controllers;

use Zeedat\Services\ContentService;
use Zeedat\Services\MediaService;
use Zeedat\Services\PromotionService;
use Zeedat\Utils\Request;
use Zeedat\Utils\Response;

/** Staff: website content, the media library, campaigns and coupons. */
final class AdminContentController
{
    public static function documents(): array
    {
        return ContentService::list();
    }

    public static function document(Request $request): array
    {
        return ContentService::find($request->param('key'));
    }

    public static function save(Request $request): array
    {
        return ContentService::save($request->param('key'), $request->body);
    }

    public static function publish(Request $request): array
    {
        return ContentService::publish($request->param('key'), $request->body);
    }

    public static function discard(Request $request): array
    {
        return ContentService::discard($request->param('key'), $request->body);
    }

    public static function media(Request $request): array
    {
        return MediaService::list($request);
    }

    public static function upload(Request $request): Response
    {
        return Response::created(MediaService::upload($request));
    }

    public static function updateMedia(Request $request): array
    {
        return MediaService::update($request->id('id', 'image'), $request->body);
    }

    public static function deleteMedia(Request $request): void
    {
        MediaService::delete($request->id('id', 'image'));
    }

    public static function campaigns(): array
    {
        return PromotionService::listCampaigns();
    }

    public static function campaign(Request $request): array
    {
        return PromotionService::campaign($request->id('id', 'campaign'));
    }

    public static function addCampaign(Request $request): Response
    {
        return Response::created(PromotionService::saveCampaign(null, $request->body));
    }

    public static function saveCampaign(Request $request): array
    {
        return PromotionService::saveCampaign($request->id('id', 'campaign'), $request->body);
    }

    public static function campaignStatus(Request $request): array
    {
        return PromotionService::setCampaignStatus($request->id('id', 'campaign'), $request->body);
    }

    public static function deleteCampaign(Request $request): void
    {
        PromotionService::deleteCampaign($request->id('id', 'campaign'));
    }

    public static function coupons(): array
    {
        return PromotionService::listCoupons();
    }

    public static function addCoupon(Request $request): Response
    {
        return Response::created(PromotionService::saveCoupon(null, $request->body));
    }

    public static function saveCoupon(Request $request): array
    {
        return PromotionService::saveCoupon($request->id('id', 'coupon'), $request->body);
    }

    public static function couponStatus(Request $request): array
    {
        return PromotionService::setCouponStatus($request->id('id', 'coupon'), $request->body);
    }

    public static function deleteCoupon(Request $request): void
    {
        PromotionService::deleteCoupon($request->id('id', 'coupon'));
    }
}
