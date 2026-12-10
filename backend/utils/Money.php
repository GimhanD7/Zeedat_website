<?php
declare(strict_types=1);

namespace Zeedat\Utils;

/**
 * Money in whole cents while calculating, DECIMAL text in the database and a
 * plain number in JSON. Never calculate with floats.
 */
final class Money
{
    /** '129990.00' -> 12999000 */
    public static function cents(string|int $decimal): int
    {
        [$whole, $fraction] = array_pad(explode('.', (string) $decimal, 2), 2, '');
        $sign = str_starts_with($whole, '-') ? -1 : 1;
        return $sign * (abs((int) $whole) * 100 + (int) str_pad(substr($fraction, 0, 2), 2, '0'));
    }

    /** 12999000 -> '129990.00' */
    public static function decimal(int $cents): string
    {
        return ($cents < 0 ? '-' : '') . intdiv(abs($cents), 100) . '.' . str_pad((string) (abs($cents) % 100), 2, '0', STR_PAD_LEFT);
    }

    /** A DECIMAL column for JSON: 129990 or 129990.5. NULL stays null. */
    public static function number(string|int|null $decimal): int|float|null
    {
        return $decimal === null ? null : self::toNumber(self::cents($decimal));
    }

    public static function toNumber(int $cents): int|float
    {
        return $cents % 100 === 0 ? intdiv($cents, 100) : round($cents / 100, 2);
    }

    /**
     * Reads an amount from a form: '' -> null, '12,990.5' -> '12990.50'.
     * Returns false when it is not an amount.
     */
    public static function parse(mixed $value): string|null|false
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (is_float($value)) {
            $value = number_format($value, 2, '.', '');
        }
        if (!is_int($value) && !is_string($value)) {
            return false;
        }
        $compact = preg_replace('/[\s,]/', '', (string) $value);
        if ($compact === '') {
            return null;
        }
        return preg_match('/^\d{1,10}(\.\d{1,2})?$/', $compact) ? self::decimal(self::cents($compact)) : false;
    }

    public static function label(int $cents): string
    {
        return 'LKR ' . number_format($cents / 100, $cents % 100 === 0 ? 0 : 2);
    }
}
