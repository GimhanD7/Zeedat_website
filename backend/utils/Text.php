<?php
declare(strict_types=1);

namespace Zeedat\Utils;

/** Cleaning and recognising text, numbers and dates. The same rules as the forms. */
final class Text
{
    /** Valid UTF-8 without control characters (line breaks and tabs stay). */
    public static function utf8(string $value): string
    {
        return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', mb_scrub($value, 'UTF-8')) ?? '';
    }

    /** Trimmed text from any input value. Arrays and objects become an empty string. */
    public static function clean(mixed $value): string
    {
        return is_string($value) || is_int($value) || is_float($value) ? trim(self::utf8((string) $value)) : '';
    }

    /** One line: every run of spaces becomes one space. */
    public static function line(mixed $value): string
    {
        return preg_replace('/\s+/u', ' ', self::clean($value)) ?? '';
    }

    public static function nullable(mixed $value): ?string
    {
        $text = self::line($value);
        return $text === '' ? null : $text;
    }

    /** 'Cases & covers' -> 'cases-covers', as utils/slug.js. */
    public static function slug(string $value): string
    {
        if (class_exists(\Normalizer::class)) {
            $value = preg_replace('/\p{Mn}/u', '', \Normalizer::normalize($value, \Normalizer::FORM_KD) ?: $value);
        } else {
            $value = strtr($value, ['á' => 'a', 'à' => 'a', 'ä' => 'a', 'â' => 'a', 'é' => 'e', 'è' => 'e', 'ë' => 'e', 'ê' => 'e', 'í' => 'i', 'ï' => 'i', 'ó' => 'o', 'ö' => 'o', 'ô' => 'o', 'ú' => 'u', 'ü' => 'u', 'ç' => 'c', 'ñ' => 'n', 'É' => 'e']);
        }
        return trim(preg_replace('/[^a-z0-9]+/', '-', str_replace('&', ' ', mb_strtolower($value))), '-');
    }

    /** A positive whole number id, or null. */
    public static function id(mixed $value): ?int
    {
        $text = is_int($value) ? (string) $value : $value;
        return is_string($text) && preg_match('/^[1-9][0-9]{0,17}$/', $text) ? (int) $text : null;
    }

    /** +94XXXXXXXXX, or null when it is not a Sri Lankan number. */
    public static function phone(mixed $value): ?string
    {
        $digits = preg_replace('/[\s()-]/', '', self::clean($value));
        return preg_match('/^(?:\+94|94|0)([1-9][0-9]{8})$/', $digits, $match) ? '+94' . $match[1] : null;
    }

    public static function email(mixed $value): string
    {
        return mb_strtolower(self::clean($value));
    }

    public static function isEmail(string $value): bool
    {
        return strlen($value) <= 254 && preg_match('/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/u', $value) === 1 && !preg_match('/[<>"\r\n,;]/', $value);
    }

    public static function isDate(mixed $value): bool
    {
        return is_string($value) && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $part) && checkdate((int) $part[2], (int) $part[3], (int) $part[1]);
    }

    public static function isClock(mixed $value): bool
    {
        return is_string($value) && preg_match('/^([01][0-9]|2[0-3]):[0-5][0-9]$/', $value) === 1;
    }

    /** YYYY-MM-DDTHH:MM */
    public static function isLocalDateTime(mixed $value): bool
    {
        $parts = is_string($value) ? explode('T', $value) : [];
        return count($parts) === 2 && self::isDate($parts[0]) && self::isClock($parts[1]);
    }

    /** Lower-case search words, at most eight. */
    public static function words(string $query): array
    {
        return array_slice(preg_split('/\s+/u', mb_strtolower(trim($query)), -1, PREG_SPLIT_NO_EMPTY) ?: [], 0, 8);
    }

    public static function plural(int $count, string $one, ?string $many = null): string
    {
        return $count . ' ' . ($count === 1 ? $one : ($many ?? "{$one}s"));
    }

    /** A reference people can read out: no 0/O or 1/I. */
    public static function reference(string $prefix, int $length = 8): string
    {
        $alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
        $code = '';
        for ($index = 0; $index < $length; $index++) {
            $code .= $alphabet[random_int(0, 31)];
        }
        return "{$prefix}-{$code}";
    }
}
