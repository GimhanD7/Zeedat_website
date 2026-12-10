<?php
declare(strict_types=1);

namespace Zeedat\Validation;

use Zeedat\Utils\Text;

/** Delivery addresses, from the address book and from the checkout. */
final class AddressValidator
{
    /** @return array{0: array, 1: array} the cleaned address and its messages */
    public static function check(mixed $input): array
    {
        $input = is_array($input) ? $input : [];
        $address = [
            'recipient' => Text::line($input['recipient'] ?? ''), 'line1' => Text::line($input['line1'] ?? ''), 'line2' => Text::line($input['line2'] ?? ''),
            'city' => Text::line($input['city'] ?? ''), 'district' => Text::clean($input['district'] ?? ''), 'postalCode' => Text::clean($input['postalCode'] ?? ''),
        ];
        return [$address, Rules::errors([
            'recipient' => Rules::name($address['recipient'], 'the recipient’s name'),
            'line1' => Rules::required($address['line1'], 'the house number and street', 120, 'the street address'),
            'line2' => Rules::max($address['line2'], 120, 'the second address line'),
            'city' => Rules::required($address['city'], 'a city or town', 60, 'the city'),
            'district' => Rules::district($address['district']),
            'postalCode' => Rules::postalCode($address['postalCode']),
        ])];
    }
}
