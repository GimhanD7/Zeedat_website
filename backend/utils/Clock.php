<?php
declare(strict_types=1);

namespace Zeedat\Utils;

use DateTimeImmutable;
use DateTimeZone;

/** The database stores UTC. People and calendar days are in Sri Lanka (+05:30 all year). */
final class Clock
{
    public const OFFSET = '+05:30';

    /** Now, for a DATETIME column. */
    public static function now(): string
    {
        return gmdate('Y-m-d H:i:s');
    }

    public static function local(string $time = 'now'): DateTimeImmutable
    {
        return (new DateTimeImmutable($time, new DateTimeZone('UTC')))->setTimezone(new DateTimeZone(self::OFFSET));
    }

    /** Today's calendar day in Sri Lanka, YYYY-MM-DD. */
    public static function today(): string
    {
        return self::local()->format('Y-m-d');
    }

    public static function addDays(string $date, int $days): string
    {
        return (new DateTimeImmutable($date, new DateTimeZone('UTC')))->modify("{$days} days")->format('Y-m-d');
    }

    /** A DATETIME column for JSON, with Sri Lanka's offset: 2026-12-10T09:00:00+05:30. */
    public static function iso(?string $utc): ?string
    {
        return $utc === null ? null : self::local($utc)->format('Y-m-d\TH:i:sP');
    }

    /** The first moment of a Sri Lankan day, in UTC. */
    public static function dayStart(string $date): string
    {
        return self::toUtc("{$date}T00:00");
    }

    /** '2026-12-10T09:00' in Sri Lanka -> '2026-12-10 03:30:00' in UTC. Empty -> null. */
    public static function toUtc(string $local): ?string
    {
        return $local === '' ? null : (new DateTimeImmutable($local, new DateTimeZone(self::OFFSET)))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    }

    /** The value of a date and time field: '' or 2026-12-10T09:00. */
    public static function field(?string $utc): string
    {
        return $utc === null ? '' : self::local($utc)->format('Y-m-d\TH:i');
    }
}
