<?php
declare(strict_types=1);

namespace Zeedat\Validation;

use Zeedat\Models\Taxonomy;
use Zeedat\Services\CatalogueService;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Text;

/**
 * Cleans and checks website content against the field definitions in
 * config/contracts.json (from frontend/src/config/content.js). Same rules and
 * field ids as utils/content.js. Unknown keys never reach the database, text
 * is plain text, links name a page of the site and images come from the media
 * library, so nobody can store HTML, scripts or outside addresses.
 */
final class ContentValidator
{
    private const ROUTES = ['home' => [], 'shop' => [], 'brands' => [], 'category' => ['slug', 'sub'], 'product' => ['slug'], 'brand' => ['slug'], 'repairs' => ['section'], 'info' => ['slug'], 'anchor' => ['id']];
    private const MARKUP = '/<\s*\/?\s*[a-z!]/i';

    private array $errors = [];
    private array $listed = [];
    private array $media = [];

    /** @param list<string>|null $sections ids of the sections on the homepage, when checking the homepage */
    private function __construct(private readonly ?array $sections = null)
    {
    }

    /* ---------- Cleaning ---------- */

    public static function cleanDocument(string $key, mixed $content): array
    {
        if ($key !== 'homepage') {
            return self::cleanFields(Contracts::get("content.documents.{$key}.fields"), $content);
        }
        $types = Contracts::get('content.sections');
        $sections = [];
        foreach (array_slice(is_array($content['sections'] ?? null) ? array_values($content['sections']) : [], 0, 40) as $section) {
            $type = is_array($section) && is_string($section['type'] ?? null) ? $types[$section['type']] ?? null : null;
            if ($type) {
                $sections[] = ['id' => Text::line($section['id'] ?? ''), 'type' => $section['type'], 'enabled' => ($section['enabled'] ?? false) === true] + ($type['tones'] ? ['tone' => Text::line($section['tone'] ?? '') ?: 'light'] : []) + ['props' => self::cleanFields($type['fields'], $section['props'] ?? null)];
            }
        }
        return ['sections' => $sections];
    }

    public static function cleanFields(array $fields, mixed $value): array
    {
        $clean = [];
        foreach ($fields as $field) {
            $clean[$field['key']] = self::cleanValue($field, is_array($value) ? $value[$field['key']] ?? null : null);
        }
        return $clean;
    }

    private static function cleanValue(array $field, mixed $value): mixed
    {
        $list = is_array($value) ? array_values($value) : [];
        switch ($field['type']) {
            case 'toggle':
                return $value === true;
            case 'number':
                return is_int($value) ? $value : (preg_match('/^-?\d{1,9}$/D', Text::clean($value)) ? (int) $value : null);
            case 'link':
                return self::cleanLink($value);
            case 'cta':
                return is_array($value) && (Text::line($value['label'] ?? '') !== '' || ($value['link'] ?? null)) ? ['label' => Text::line($value['label'] ?? ''), 'link' => self::cleanLink($value['link'] ?? null)] : null;
            case 'image':
                $src = Text::clean($value['src'] ?? '');
                return $src === '' ? null : ['src' => $src, 'alt' => Text::line($value['alt'] ?? '')] + (($field['caption'] ?? false) ? ['caption' => Text::line($value['caption'] ?? '')] : []);
            case 'products':
                return self::ids($list, $field['max']);
            case 'subcategories':
                if (isset($field['category'])) {
                    return self::ids($list, $field['max']);
                }
                $pairs = array_map(fn ($item) => ['department' => Text::clean($item['department'] ?? ''), 'sub' => Text::clean($item['sub'] ?? '')], array_filter($list, is_array(...)));
                return array_slice(array_values(array_unique($pairs, SORT_REGULAR)), 0, $field['max']);
            case 'group':
                return (isset($field['toggle']) ? [$field['toggle'] => ($value[$field['toggle']] ?? false) === true] : []) + self::cleanFields($field['fields'], $value);
            case 'list':
                return array_map(fn ($row) => self::cleanFields($field['fields'], $row), array_slice($list, 0, $field['max']));
            case 'longtext':
                return str_replace(["\r\n", "\r"], "\n", Text::clean($value));
            default:
                return Text::line($value);
        }
    }

    private static function ids(array $list, int $most): array
    {
        return array_slice(array_values(array_unique(array_filter(array_map(Text::clean(...), $list), fn ($id) => $id !== ''))), 0, $most);
    }

    private static function cleanLink(mixed $link): ?array
    {
        $route = is_array($link) && is_string($link['route'] ?? null) ? $link['route'] : '';
        if (!isset(self::ROUTES[$route])) {
            return null;
        }
        $clean = ['route' => $route];
        foreach (self::ROUTES[$route] as $key) {
            if (($value = Text::clean($link[$key] ?? '')) !== '') {
                $clean[$key] = $value;
            }
        }
        return $clean;
    }

    /* ---------- Checking ---------- */

    /** Messages by field id for a cleaned document. Empty when it can be published. */
    public static function documentErrors(string $key, array $content): array
    {
        if ($key !== 'homepage') {
            $check = new self();
            $check->fields(Contracts::get("content.documents.{$key}.fields"), $content, '');
            $errors = $check->errors;
            foreach ($key === 'footer' && !isset($errors['legal']) ? ['privacy' => 'privacy policy', 'terms' => 'terms and conditions'] : [] as $slug => $name) {
                if (!array_filter($content['legal'], fn ($item) => ($item['link']['route'] ?? '') === 'info' && ($item['link']['slug'] ?? '') === $slug)) {
                    $errors['legal'] ??= "Keep a link to the {$name}.";
                }
            }
            return $errors;
        }
        $sections = $content['sections'];
        $shown = array_filter($sections, fn ($section) => $section['enabled']);
        $check = new self(array_column($shown, 'id'));
        if (!$shown) {
            $check->add('sections', 'Show at least one section.');
        }
        if (count(array_filter($shown, fn ($section) => $section['type'] === 'hero')) !== 1) {
            $check->add('sections', 'The homepage needs its main banner. Show it before you publish.');
        }
        $ids = [];
        $used = [];
        foreach ($sections as $section) {
            $type = Contracts::get('content.sections')[$section['type']];
            if (!preg_match('/^[a-z0-9-]{1,60}$/D', $section['id']) || in_array($section['id'], $ids, true)) {
                $check->add('sections', 'Two sections have the same name. Remove one and add it again.');
            }
            if (!$type['repeatable'] && in_array($section['type'], $used, true)) {
                $check->add('sections', "“{$type['label']}” can be used once.");
            }
            if ($type['tones'] && !in_array($section['tone'], Contracts::get('content.tones'), true)) {
                $check->add("{$section['id']}-tone", 'Choose a background.');
            }
            if ($section['enabled']) { // a hidden section may be unfinished
                $check->fields($type['fields'], $section['props'], "{$section['id']}-");
            }
            $ids[] = $section['id'];
            $used[] = $section['type'];
        }
        return $check->errors;
    }

    /** A campaign draft needs a name. Publishing needs everything that is turned on. */
    public static function campaignErrors(array $campaign, bool $publish): array
    {
        $fields = Contracts::get('content.campaign');
        $check = new self();
        $check->fields($publish ? $fields : array_slice($fields, 0, 1), $campaign, '');
        foreach ($campaign['offers'] as $index => $offer) {
            if (mb_strlen($offer['label']) > 20) {
                $check->add("offers-{$index}-label", 'Use 20 characters or fewer.');
            }
        }
        if (Text::isLocalDateTime($campaign['startsAt']) && Text::isLocalDateTime($campaign['endsAt']) && $campaign['endsAt'] <= $campaign['startsAt']) {
            $check->errors['endsAt'] = 'Choose an end after the start.';
        }
        if ($publish && !$campaign['hero']['enabled'] && !$campaign['announcement']['enabled'] && !$campaign['offers']) {
            $check->add('name', 'Turn on a banner or the announcement, or add an offer. An empty campaign changes nothing.');
        }
        return $check->errors;
    }

    private function add(string $field, string $message): void
    {
        $this->errors[$field] ??= $message;
    }

    private function fields(array $fields, array $value, string $prefix): void
    {
        foreach ($fields as $field) {
            $this->check($field, $value[$field['key']], $prefix . $field['key']);
        }
        $keys = array_column($fields, 'key');
        if (in_array('accent', $keys, true) && $value['accent'] !== '' && !str_contains($value['title'], $value['accent'])) {
            $this->add("{$prefix}accent", 'These words must appear in the title.');
        }
        if (in_array('closed', $keys, true) && $value['days'] !== '' && !$value['closed'] && !(Text::isClock($value['opens']) && Text::isClock($value['closes']) && $value['opens'] < $value['closes'])) {
            $this->add("{$prefix}opens", 'Enter an opening time before the closing time, or choose “Closed”.');
        }
    }

    private function check(array $field, mixed $value, string $path): void
    {
        $required = $field['required'] ?? false;
        $when = function (bool $wrong, string $message, string $suffix = '') use ($path) {
            if ($wrong) {
                $this->add($path . $suffix, $message);
            }
        };
        switch ($field['type']) {
            case 'text':
            case 'longtext':
                $when($required && $value === '', "Fill in “{$field['label']}”.");
                $when(mb_strlen($value) > $field['max'], "Use {$field['max']} characters or fewer.");
                $when(preg_match(self::MARKUP, $value) === 1, 'Use plain text only. HTML is not allowed.');
                break;
            case 'number':
                $when($value === null ? $required : $value < $field['min'] || $value > $field['max'], "Enter a whole number from {$field['min']} to {$field['max']}.");
                break;
            case 'choice':
                $when(!in_array($value, array_column($field['options'], 'value'), true), 'Choose one of the options.');
                break;
            case 'time':
                $when($value !== '' && !Text::isClock($value), 'Enter a time, like 09:00.');
                break;
            case 'datetime':
                $when($value === '' ? $required : !Text::isLocalDateTime($value), 'Enter a date and time.');
                break;
            case 'phone':
                $when($value !== '' && Text::phone($value) === null, 'Enter a Sri Lankan phone number, like 077 123 4567.');
                break;
            case 'email':
                $when($value !== '' && !Text::isEmail($value), 'Enter an email address like name@example.com.');
                break;
            case 'district':
                $when($value !== '' && Rules::district($value) !== null, 'Choose a district.');
                break;
            case 'postalCode':
                $when(Rules::postalCode($value) !== null, 'Postal codes have 5 digits, like 10100.');
                break;
            case 'coordinate':
                $when($value !== '' && !(is_numeric($value) && $value >= $field['min'] && $value <= $field['max']), "Enter a number from {$field['min']} to {$field['max']}, for a place in Sri Lanka.");
                break;
            case 'url':
                $when($value !== '' && !self::isProfileUrl($value, $field['hosts'], $field['max']), "Enter a full address starting with https://{$field['hosts'][0]}");
                break;
            case 'link':
                if ($value !== null || $required) {
                    $this->link($value, $path);
                }
                break;
            case 'cta':
                if ($value === null) {
                    $when($required, 'Enter the link text.', '-label');
                    break;
                }
                $when($value['label'] === '', 'Enter the link text.', '-label');
                $when(mb_strlen($value['label']) > 40, 'Use 40 characters or fewer.', '-label');
                $when(preg_match(self::MARKUP, $value['label']) === 1, 'Use plain text only. HTML is not allowed.', '-label');
                $this->link($value['link'], $path);
                break;
            case 'image':
                if ($value === null) {
                    $when($required, 'Choose an image.');
                    break;
                }
                $when(!$this->hasMedia($value['src']), 'This image is no longer in the media library. Choose another one.');
                $when($value['alt'] === '', 'Describe the image for people who can’t see it.', '-alt');
                $when(mb_strlen($value['alt']) > 160, 'Use 160 characters or fewer.', '-alt');
                $when(mb_strlen($value['caption'] ?? '') > 80, 'Use 80 characters or fewer.', '-caption');
                break;
            case 'category':
                $when(Taxonomy::category($value) === null, 'Choose a category.');
                break;
            case 'subcategories':
                $missing = array_filter($value, fn ($item) => Taxonomy::subcategory($field['category'] ?? $item['department'], isset($field['category']) ? $item : $item['sub']) === null);
                $when($missing !== [], 'One of these sub-categories no longer exists. Remove it.');
                break;
            case 'product':
                $when($value === '', 'Choose a product.');
                $when(!$this->areListed([$value]), 'This product is no longer in the store. Choose another one.');
                break;
            case 'products':
                $least = $field['min'] ?? 0;
                $when(count($value) < $least, $least === 1 ? 'Choose at least one product.' : "Choose at least {$least} products.");
                $when(!$this->areListed($value), 'One of these products is no longer in the store. Remove it.');
                break;
            case 'group':
                if (!isset($field['toggle']) || $value[$field['toggle']]) {
                    $this->fields($field['fields'], $value, "{$path}-");
                }
                break;
            case 'list':
                $when(count($value) < ($field['min'] ?? 0), "Add at least {$field['min']} {$field['noun']}.");
                foreach ($value as $index => $row) {
                    $this->fields($field['fields'], $row, "{$path}-{$index}-");
                }
        }
    }

    private function link(?array $link, string $path): void
    {
        $problem = match ($link['route'] ?? null) {
            null => 'Choose a page.',
            'category' => match (true) {
                !isset($link['slug']) => 'Choose a category.',
                !Taxonomy::category($link['slug']) => 'This category no longer exists. Choose another one.',
                isset($link['sub']) && !Taxonomy::subcategory($link['slug'], $link['sub']) => 'This sub-category no longer exists. Choose another one.',
                default => null,
            },
            'product' => isset($link['slug']) ? null : 'Choose a product.',
            'brand' => isset($link['slug']) ? null : 'Choose a brand.',
            'info' => in_array($link['slug'] ?? '', Contracts::get('content.infoPages'), true) ? null : 'Choose an information page.',
            'anchor' => !isset($link['id']) || ($this->sections !== null && !in_array($link['id'], $this->sections, true)) ? 'Choose a section that is on the homepage.' : null,
            'repairs' => !isset($link['section']) || in_array($link['section'], ['book', 'track'], true) ? null : 'Choose a page.',
            default => null,
        };
        if ($problem !== null) {
            $this->add($path, $problem);
        }
    }

    private static function isProfileUrl(string $value, array $hosts, int $max): bool
    {
        $parts = filter_var($value, FILTER_VALIDATE_URL) && strlen($value) <= $max ? parse_url($value) : [];
        $host = strtolower($parts['host'] ?? '');
        return ($parts['scheme'] ?? '') === 'https' && !isset($parts['user']) && array_filter($hosts, fn ($allowed) => $host === $allowed || str_ends_with($host, ".{$allowed}"));
    }

    private function hasMedia(string $path): bool
    {
        return $this->media[$path] ??= Db::value('SELECT 1 FROM media WHERE path = ?', [$path]) !== null;
    }

    private function areListed(array $ids): bool
    {
        $unknown = array_diff($ids, array_keys($this->listed));
        $found = array_map(strval(...), $unknown ? CatalogueService::listedIds($unknown) : []);
        foreach ($unknown as $id) {
            $this->listed[$id] = in_array($id, $found, true);
        }
        return !array_filter($ids, fn ($id) => !$this->listed[$id]);
    }
}
