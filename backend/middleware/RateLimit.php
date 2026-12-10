<?php
declare(strict_types=1);

namespace Zeedat\Middleware;

use Zeedat\Utils\ApiError;
use Zeedat\Utils\Db;

/** Counts attempts in the database, so every PHP process sees the same number. */
final class RateLimit
{
    /** Counts one attempt and throws 429 when there were more than $max within $seconds. */
    public static function hit(string $action, string $who, int $max, int $seconds, string $message = 'Too many attempts. Wait a few minutes and try again.'): void
    {
        $bucket = self::bucket($action, $who);
        Db::run(
            'INSERT INTO rate_limits (bucket, hits, resets_at) VALUES (?, 1, UTC_TIMESTAMP() + INTERVAL ? SECOND)
             ON DUPLICATE KEY UPDATE hits = IF(resets_at <= UTC_TIMESTAMP(), 1, hits + 1), resets_at = IF(resets_at <= UTC_TIMESTAMP(), VALUES(resets_at), resets_at)',
            [$bucket, $seconds]
        );
        $row = Db::one('SELECT hits, GREATEST(1, TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), resets_at)) AS wait FROM rate_limits WHERE bucket = ?', [$bucket]);
        if ($row && $row['hits'] > $max) {
            throw new ApiError(429, 'too-many-attempts', $message, [], ['Retry-After' => (string) $row['wait']]);
        }
    }

    public static function clear(string $action, string $who): void
    {
        Db::run('DELETE FROM rate_limits WHERE bucket = ?', [self::bucket($action, $who)]);
    }

    private static function bucket(string $action, string $who): string
    {
        return hash('sha256', "{$action}|{$who}");
    }
}
