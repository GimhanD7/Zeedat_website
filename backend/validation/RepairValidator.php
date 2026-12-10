<?php
declare(strict_types=1);

namespace Zeedat\Validation;

use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Text;

/** The repair booking form (services/careService.js validateRepairRequest). */
final class RepairValidator
{
    private const OTHER = 'other';

    /** @return array the columns of a repair request */
    public static function check(array $input, array $devices): array
    {
        $text = fn (string $name) => Text::line($input[$name] ?? '');
        $type = $text('deviceType');
        $service = $text('serviceType');
        if (!Contracts::option('repairs.deviceTypes', $type)) {
            throw ApiError::invalid(['deviceType' => 'Choose the type of device.'], 'Check your details before sending the request.');
        }
        $brands = array_column($devices[$type] ?? [], null, 'value');
        $brand = $brands[$text('brand')] ?? null;
        $otherBrand = $text('brand') === self::OTHER;
        $otherModel = $otherBrand || $text('model') === self::OTHER;
        $serviceFits = in_array($type, Contracts::option('repairs.serviceTypes', $service)['devices'] ?? [], true);
        $topics = $serviceFits ? Contracts::get("repairs.topics.{$service}.{$type}") : [];
        $description = Text::clean($input['description'] ?? '');
        [$least, $most] = [Contracts::get('repairs.descriptionMin'), Contracts::get('repairs.descriptionMax')];
        [$date, $alternative] = [$text('date'), $text('alternativeDate')];

        ApiError::throwIfInvalid(Rules::errors([
            'serviceType' => $serviceFits ? null : 'Choose the service you need.',
            'brand' => $otherBrand || $brand ? null : 'Choose the brand, or “My brand isn’t listed”.',
            'otherBrand' => $otherBrand ? Rules::required($text('otherBrand'), 'the brand', 60, 'the brand') : null,
            'model' => $otherModel || !$brand || in_array($text('model'), $brand['models'], true) ? null : 'Choose the model, or “My model isn’t listed”.',
            'otherModel' => $otherModel ? Rules::required($text('otherModel'), 'the model, or “Not sure”', 80, 'the model') : null,
            'topic' => !$serviceFits || in_array($text('topic'), array_column($topics, 'value'), true) ? null : 'Choose what you need help with.',
            'description' => match (true) {
                $description === '' => $service === 'upgrade' ? 'Describe what you want to upgrade and why.' : 'Describe the problem.',
                mb_strlen($description) < $least => "Add a little more detail (at least {$least} characters).",
                mb_strlen($description) > $most => "Use {$most} characters or fewer.",
                default => null,
            },
            'date' => self::date($date, false),
            'alternativeDate' => self::date($alternative, true) ?? ($alternative !== '' && $alternative === $date ? 'Choose a different date from your first choice.' : null),
            'time' => in_array($text('time'), Contracts::get('repairs.timePreferences'), true) ? null : 'Choose a time of day.',
            'name' => Rules::name($text('name'), 'your full name'), 'phone' => Rules::phone($text('phone')), 'email' => Rules::email(Text::email($input['email'] ?? '')),
        ]), 'Check your details before sending the request.');

        return [
            'device_type' => $type, 'device_name' => trim(($otherBrand ? $text('otherBrand') : $brand['label']) . ' ' . ($otherModel ? $text('otherModel') : $text('model'))), 'service_type' => $service, 'topic' => $text('topic'), 'description' => $description,
            'preferred_date' => $date, 'alternative_date' => $alternative ?: null, 'time_preference' => $text('time'), 'contact_name' => $text('name'), 'contact_email' => Text::email($input['email']), 'contact_phone' => Text::phone($text('phone')),
        ];
    }

    private static function date(string $value, bool $optional): ?string
    {
        return match (true) {
            $value === '' => $optional ? null : 'Choose the date you’d prefer.',
            !Text::isDate($value) => 'Enter a valid date.',
            $value < Clock::today() => 'Choose today or a later date.',
            $value > Clock::addDays(Clock::today(), Contracts::get('repairs.bookingWindowDays')) => 'Choose a date within the next 6 months.',
            default => null,
        };
    }
}
