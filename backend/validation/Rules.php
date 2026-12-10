<?php
declare(strict_types=1);

namespace Zeedat\Validation;

use Zeedat\Utils\Contracts;
use Zeedat\Utils\Text;

/** One rule per value: null when it is fine, otherwise the message to show. Same wording as utils/validation.js. */
final class Rules
{
    public static function name(string $value, string $label): ?string
    {
        return match (true) {
            $value === '' => "Enter {$label}.",
            mb_strlen($value) < 2 => mb_strtoupper(mb_substr($label, 0, 1)) . mb_substr($label, 1) . ' must have at least 2 characters.',
            mb_strlen($value) > 80 => "Use 80 characters or fewer for {$label}.",
            default => null,
        };
    }

    public static function email(string $value): ?string
    {
        return match (true) {
            $value === '' => 'Enter your email address.',
            !Text::isEmail($value) => 'Enter an email address like name@example.com.',
            default => null,
        };
    }

    public static function phone(mixed $value): ?string
    {
        return match (true) {
            Text::clean($value) === '' => 'Enter a phone number.',
            Text::phone($value) === null => 'Enter a Sri Lankan phone number, like 077 123 4567 or +94 77 123 4567.',
            default => null,
        };
    }

    public static function newPassword(mixed $value): ?string
    {
        return match (true) {
            !is_string($value) || $value === '' => 'Enter a password.',
            mb_strlen($value) < 10 => 'Use at least 10 characters.',
            // bcrypt reads 72 bytes and stops at a zero byte: refuse what it would ignore.
            strlen($value) > 72 => 'Use 72 characters or fewer.',
            str_contains($value, "\0") => 'This password has a character that can’t be used.',
            !preg_match('/[A-Za-z]/', $value) || !preg_match('/\d/', $value) => 'Use a mix of letters and numbers.',
            default => null,
        };
    }

    public static function required(string $value, string $label, int $max, string $maxLabel): ?string
    {
        return $value === '' ? "Enter {$label}." : self::max($value, $max, $maxLabel);
    }

    public static function max(string $value, int $max, string $label): ?string
    {
        return mb_strlen($value) > $max ? "Use {$max} characters or fewer for {$label}." : null;
    }

    public static function district(string $value): ?string
    {
        return in_array($value, Contracts::get('address.districts'), true) ? null : 'Choose a district.';
    }

    public static function postalCode(string $value): ?string
    {
        return $value === '' || preg_match('/^\d{5}$/D', $value) ? null : 'Postal codes have 5 digits, like 10100.';
    }

    /** Drops the rules that passed. */
    public static function errors(array $checks): array
    {
        return array_filter($checks, is_string(...));
    }

    public static function province(string $district): ?string
    {
        foreach (Contracts::get('address.provinces') as $province) {
            if (in_array($district, $province['districts'], true)) {
                return $province['name'];
            }
        }
        return null;
    }
}
