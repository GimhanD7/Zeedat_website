<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Money;
use Zeedat\Utils\Text;
use Zeedat\Validation\ContentValidator;

/** Scheduled campaigns and discount codes. Whether a campaign runs follows from its dates on every request. */
final class PromotionService
{
    /* ---------- Campaigns ---------- */

    /** Campaign records: the form's fields plus id, version, status, state and updatedAt. */
    private static function campaigns(string $where = '1 = 1', array $params = []): array
    {
        $rows = Db::all("SELECT * FROM promotions WHERE {$where} ORDER BY COALESCE(starts_at, '9999-12-31') DESC, id DESC", $params);
        $ids = array_column($rows, 'id');
        $banners = [];
        $offers = [];
        if ($ids) {
            $marks = Db::marks($ids);
            foreach (Db::all("SELECT * FROM banners WHERE promotion_id IN ({$marks})", $ids) as $row) {
                $banners[$row['promotion_id']][$row['placement']] = ['enabled' => (bool) $row['is_enabled']] + json_decode($row['content'], true);
            }
            foreach (Db::all("SELECT * FROM promotion_products WHERE promotion_id IN ({$marks}) ORDER BY position", $ids) as $row) {
                $offers[$row['promotion_id']][] = ['product' => $row['product_id'] === null ? '' : (string) $row['product_id'], 'label' => $row['label']];
            }
        }
        return array_map(function ($row) use ($banners, $offers) {
            $fields = ContentValidator::cleanFields(Contracts::get('content.campaign'), ['name' => $row['name'], 'startsAt' => Clock::field($row['starts_at']), 'endsAt' => Clock::field($row['ends_at']), 'offers' => $offers[$row['id']] ?? []] + ($banners[$row['id']] ?? []));
            return $fields + ['id' => (string) $row['id'], 'version' => $row['version'], 'status' => $row['status'], 'state' => self::campaignState($row), 'updatedAt' => Clock::iso($row['updated_at'])];
        }, $rows);
    }

    private static function campaignState(array $row): string
    {
        $now = Clock::now();
        return match (true) {
            $row['status'] !== 'published' => 'draft',
            $now < $row['starts_at'] => 'scheduled',
            $now >= $row['ends_at'] => 'ended',
            default => 'running',
        };
    }

    /** Public parts of the campaigns that run now. Names and drafts stay with staff. */
    public static function running(): array
    {
        $now = Clock::now();
        return array_map(fn ($campaign) => ['hero' => $campaign['hero'], 'announcement' => $campaign['announcement'], 'offers' => $campaign['offers']], self::campaigns("status = 'published' AND starts_at <= ? AND ends_at > ?", [$now, $now]));
    }

    public static function listCampaigns(): array
    {
        return self::campaigns();
    }

    public static function campaign(int $id): array
    {
        return self::campaigns('id = ?', [$id])[0] ?? throw ApiError::notFound('campaign');
    }

    private static function lockCampaign(int $id): array
    {
        return Db::one('SELECT id, name, status, version FROM promotions WHERE id = ? FOR UPDATE', [$id]) ?? throw ApiError::notFound('campaign');
    }

    public static function saveCampaign(?int $id, array $input): array
    {
        $campaign = ContentValidator::cleanFields(Contracts::get('content.campaign'), $input);
        $saved = Db::transaction(function () use ($id, $input, $campaign) {
            $current = $id === null ? null : self::lockCampaign($id);
            if ($current) {
                ApiError::checkVersion($current, $input['version'] ?? null);
            }
            $live = ($current['status'] ?? 'draft') === 'published';
            ApiError::throwIfInvalid(ContentValidator::campaignErrors($campaign, $live));
            if ($live) {
                self::refuseClash($campaign, $id);
            }
            $date = fn (string $value) => Text::isLocalDateTime($value) ? Clock::toUtc($value) : null;
            $row = ['name' => $campaign['name'], 'starts_at' => $date($campaign['startsAt']), 'ends_at' => $date($campaign['endsAt']), 'updated_at' => Clock::now()];
            if ($current) {
                Db::update('promotions', $row + ['version' => $current['version'] + 1], ['id' => $id]);
            } else {
                $id = Db::insert('promotions', $row);
            }
            Db::run('DELETE FROM banners WHERE promotion_id = ?', [$id]);
            foreach (['hero', 'announcement'] as $part) {
                $content = array_diff_key($campaign[$part], ['enabled' => 1]);
                Db::insert('banners', ['promotion_id' => $id, 'placement' => $part, 'is_enabled' => $campaign[$part]['enabled'], 'content' => json_encode($content, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
            }
            Db::run('DELETE FROM promotion_products WHERE promotion_id = ?', [$id]);
            foreach ($campaign['offers'] as $position => $offer) {
                $product = Text::id($offer['product']);
                $exists = $product !== null && Db::value('SELECT 1 FROM products WHERE id = ?', [$product]) !== null;
                Db::insert('promotion_products', ['promotion_id' => $id, 'position' => $position, 'product_id' => $exists ? $product : null, 'label' => $offer['label']]);
            }
            AuditService::log($current ? 'campaign.update' : 'campaign.create', 'campaign', $id, $current ? 'Edited the campaign' : 'Created the campaign as a draft');
            return $id;
        });
        return self::campaign($saved);
    }

    public static function setCampaignStatus(int $id, array $input): array
    {
        $status = $input['status'] ?? null;
        if (!in_array($status, ['draft', 'published'], true)) {
            throw ApiError::invalid([], 'Choose a status.');
        }
        Db::transaction(function () use ($id, $status, $input) {
            $current = self::lockCampaign($id);
            ApiError::checkVersion($current, $input['version'] ?? null);
            $campaign = self::campaign($id);
            if ($status === 'published') {
                ApiError::throwIfInvalid(ContentValidator::campaignErrors($campaign, true), 'Complete the highlighted fields before you publish.');
                if (Clock::toUtc($campaign['endsAt']) <= Clock::now()) {
                    throw ApiError::invalid(['endsAt' => 'This end is in the past. Choose a later one.']);
                }
                self::refuseClash($campaign, $id);
            }
            Db::update('promotions', ['status' => $status, 'version' => $current['version'] + 1, 'updated_at' => Clock::now()], ['id' => $id]);
            AuditService::log("campaign.{$status}", 'campaign', $id, $status === 'published' ? 'Scheduled to run from ' . str_replace('T', ' ', $campaign['startsAt']) . ' to ' . str_replace('T', ' ', $campaign['endsAt']) : 'Took the campaign off the site');
        });
        return self::campaign($id);
    }

    /** Two campaigns can't replace the same part of the site at the same time. */
    private static function refuseClash(array $campaign, ?int $id): void
    {
        foreach (['hero' => 'main banner', 'announcement' => 'announcement bar'] as $part => $name) {
            if (!$campaign[$part]['enabled']) {
                continue;
            }
            $other = Db::value(
                "SELECT p.name FROM promotions p JOIN banners b ON b.promotion_id = p.id AND b.placement = ? AND b.is_enabled = 1 WHERE p.id <> ? AND p.status = 'published' AND p.starts_at < ? AND p.ends_at > ? LIMIT 1 FOR UPDATE",
                [$part, $id ?? 0, Clock::toUtc($campaign['endsAt']), Clock::toUtc($campaign['startsAt'])]
            );
            if ($other !== null) {
                throw ApiError::invalid(['startsAt' => "“{$other}” already uses the {$name} in this period. Change the dates, or turn that part off in one of them."]);
            }
        }
    }

    public static function deleteCampaign(int $id): void
    {
        Db::transaction(function () use ($id) {
            $campaign = self::lockCampaign($id);
            if ($campaign['status'] === 'published') {
                throw ApiError::refused('Take the campaign off the site before you delete it.');
            }
            Db::run('DELETE FROM promotions WHERE id = ?', [$id]);
            AuditService::log('campaign.delete', 'campaign', $id, "Deleted “{$campaign['name']}”");
        });
    }

    public static function usingImage(string $path): array
    {
        return array_map(fn ($campaign) => "Campaign “{$campaign['name']}”", array_values(array_filter(self::campaigns(), fn ($campaign) => ContentService::holds($campaign, $path))));
    }

    /* ---------- Coupons ---------- */

    private static function coupons(string $where = '1 = 1', array $params = []): array
    {
        $today = Clock::today();
        return array_map(function ($row) use ($today) {
            $used = (int) $row['used'];
            return [
                'id' => (string) $row['id'], 'version' => $row['version'], 'code' => $row['code'], 'description' => $row['description'], 'type' => $row['type'], 'value' => Money::number($row['value']), 'minSubtotal' => Money::number($row['min_subtotal']), 'maxDiscount' => Money::number($row['max_discount']),
                'startsOn' => $row['starts_on'] ?? '', 'endsOn' => $row['ends_on'] ?? '', 'usageLimit' => $row['usage_limit'], 'perCustomerLimit' => $row['per_customer_limit'], 'status' => $row['status'], 'used' => $used, 'updatedAt' => Clock::iso($row['updated_at']),
                'state' => match (true) {
                    $row['status'] !== 'active' => 'paused',
                    $row['ends_on'] !== null && $today > $row['ends_on'] => 'ended',
                    $row['usage_limit'] !== null && $used >= $row['usage_limit'] => 'used-up',
                    $row['starts_on'] !== null && $today < $row['starts_on'] => 'scheduled',
                    default => 'active',
                },
            ];
        }, Db::all("SELECT c.*, (SELECT COUNT(*) FROM coupon_redemptions r WHERE r.coupon_id = c.id AND r.released_at IS NULL) AS used FROM coupons c WHERE {$where} ORDER BY c.id DESC", $params));
    }

    public static function listCoupons(): array
    {
        return self::coupons();
    }

    private static function coupon(int $id): array
    {
        return self::coupons('c.id = ?', [$id])[0] ?? throw ApiError::notFound('coupon');
    }

    private static function lockCoupon(int $id): array
    {
        return Db::one('SELECT id, code, version, EXISTS (SELECT 1 FROM coupon_redemptions r WHERE r.coupon_id = coupons.id) AS is_used FROM coupons WHERE id = ? FOR UPDATE', [$id]) ?? throw ApiError::notFound('coupon');
    }

    public static function saveCoupon(?int $id, array $input): array
    {
        $type = $input['type'] ?? null;
        $code = preg_replace('/\s+/', '', mb_strtoupper(Text::clean($input['code'] ?? '')));
        $description = Text::line($input['description'] ?? '');
        $money = ['value' => Money::parse($input['value'] ?? null), 'minSubtotal' => Money::parse($input['minSubtotal'] ?? null), 'maxDiscount' => $type === 'percent' ? Money::parse($input['maxDiscount'] ?? null) : null];
        $above = fn (mixed $amount) => is_string($amount) && Money::cents($amount) > 0;
        $errors = array_filter([
            'code' => preg_match('/^[A-Z0-9][A-Z0-9-]{2,23}$/D', $code) ? null : 'Use 3 to 24 letters, numbers and dashes for the code.',
            'description' => mb_strlen($description) > 120 ? 'Use 120 characters or fewer.' : null,
            'type' => in_array($type, Contracts::get('content.couponTypes'), true) ? null : 'Choose the kind of discount.',
            'value' => !$above($money['value']) ? 'Enter a discount above zero.' : ($type === 'percent' && (Money::cents($money['value']) > 10000 || Money::cents($money['value']) % 100 !== 0) ? 'Enter a whole percentage from 1 to 100.' : null),
        ]);
        foreach (['minSubtotal', 'maxDiscount'] as $field) {
            if ($money[$field] !== null && !$above($money[$field])) {
                $errors[$field] = 'Enter an amount above zero, or leave it empty.';
            }
        }
        $limits = [];
        foreach (['usageLimit', 'perCustomerLimit'] as $field) {
            $value = Text::clean($input[$field] ?? '');
            $limits[$field] = $value === '' ? null : Text::id($value);
            if ($value !== '' && ($limits[$field] === null || $limits[$field] > 1000000)) {
                $errors[$field] = 'Enter a whole number above zero, or leave it empty.';
            }
        }
        $days = ['startsOn' => Text::clean($input['startsOn'] ?? ''), 'endsOn' => Text::clean($input['endsOn'] ?? '')];
        foreach ($days as $field => $day) {
            if ($day !== '' && !Text::isDate($day)) {
                $errors[$field] = 'Enter a valid date.';
            }
        }
        if ($days['startsOn'] !== '' && $days['endsOn'] !== '' && $days['endsOn'] < $days['startsOn']) {
            $errors['endsOn'] ??= 'Choose an end date on or after the start date.';
        }
        $taken = ApiError::invalid(['code' => "{$code} already exists."]);
        try {
            $saved = Db::transaction(function () use ($id, $input, $code, $description, $type, $money, $limits, $days, $errors, $taken) {
                $current = $id === null ? null : self::lockCoupon($id);
                if ($current) {
                    ApiError::checkVersion($current, $input['version'] ?? null);
                    if ($current['is_used'] && $current['code'] !== $code) {
                        $errors['code'] ??= 'This code has been used, so it can’t change. Pause it and add a new one.';
                    }
                }
                ApiError::throwIfInvalid($errors);
                if (Db::value('SELECT 1 FROM coupons WHERE code = ? AND id <> ?', [$code, $id ?? 0]) !== null) {
                    throw $taken;
                }
                $row = ['code' => $code, 'description' => $description, 'type' => $type, 'value' => $money['value'], 'min_subtotal' => $money['minSubtotal'], 'max_discount' => $money['maxDiscount'], 'starts_on' => $days['startsOn'] ?: null, 'ends_on' => $days['endsOn'] ?: null, 'usage_limit' => $limits['usageLimit'], 'per_customer_limit' => $limits['perCustomerLimit'], 'updated_at' => Clock::now()];
                if ($current) {
                    Db::update('coupons', $row + ['version' => $current['version'] + 1], ['id' => $id]);
                } else {
                    $id = Db::insert('coupons', $row);
                }
                AuditService::log($current ? 'coupon.update' : 'coupon.create', 'coupon', $id, ($current ? 'Edited' : 'Added') . " {$code}");
                return $id;
            });
        } catch (\PDOException $error) {
            throw Db::isDuplicate($error) ? $taken : $error;
        }
        return self::coupon($saved);
    }

    public static function setCouponStatus(int $id, array $input): array
    {
        $status = $input['status'] ?? null;
        if (!in_array($status, ['active', 'paused'], true)) {
            throw ApiError::invalid([], 'Choose a status.');
        }
        Db::transaction(function () use ($id, $status, $input) {
            $current = self::lockCoupon($id);
            ApiError::checkVersion($current, $input['version'] ?? null);
            Db::update('coupons', ['status' => $status, 'version' => $current['version'] + 1, 'updated_at' => Clock::now()], ['id' => $id]);
            AuditService::log("coupon.{$status}", 'coupon', $id, ($status === 'paused' ? 'Paused' : 'Turned on') . " {$current['code']}");
        });
        return self::coupon($id);
    }

    public static function deleteCoupon(int $id): void
    {
        Db::transaction(function () use ($id) {
            $coupon = self::lockCoupon($id);
            if ($coupon['is_used']) {
                throw ApiError::refused('This code has been used on orders, so it stays on record. Pause it instead.', 'in-use');
            }
            Db::run('DELETE FROM coupons WHERE id = ?', [$id]);
            AuditService::log('coupon.delete', 'coupon', $id, "Deleted {$coupon['code']}");
        });
    }
}
