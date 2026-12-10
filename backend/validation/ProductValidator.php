<?php
declare(strict_types=1);

namespace Zeedat\Validation;

use Zeedat\Models\Taxonomy;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Money;
use Zeedat\Utils\Text;

/** The product form (utils/adminProduct.js), plus the checks only the server can make. */
final class ProductValidator
{
    public const SKU = '/^[A-Z0-9][A-Z0-9-]{2,39}$/D';

    /** Known keys only, as text, amounts ('12990.00', null or false when unreadable), whole numbers and lists. */
    public static function clean(array $input): array
    {
        $rows = fn (string $key, int $most) => array_values(array_filter(array_slice(is_array($input[$key] ?? null) ? array_values($input[$key]) : [], 0, $most), is_array(...)));
        $texts = fn (mixed $map) => array_filter(array_map(Text::line(...), array_slice(is_array($map) ? $map : [], 0, 60)), fn ($value) => $value !== '');
        $warranty = is_array($input['warranty'] ?? null) ? $input['warranty'] : [];
        $period = ($warranty['type'] ?? '') === 'period';
        return [
            'name' => Text::line($input['name'] ?? ''), 'category' => Text::clean($input['category'] ?? ''), 'subcategory' => Text::clean($input['subcategory'] ?? ''), 'brand' => Text::clean($input['brand'] ?? ''),
            'description' => str_replace("\r\n", "\n", Text::clean($input['description'] ?? '')), 'specs' => $texts($input['specs'] ?? null), 'details' => $texts($input['details'] ?? null),
            'promoFrom' => Text::clean($input['promoFrom'] ?? ''), 'promoTo' => Text::clean($input['promoTo'] ?? ''),
            'warranty' => ['type' => Text::clean($warranty['type'] ?? 'unset'), 'months' => $period ? Text::clean($warranty['months'] ?? '') : '', 'provider' => $period ? Text::clean($warranty['provider'] ?? '') : '', 'notes' => $period ? Text::line($warranty['notes'] ?? '') : ''],
            'axes' => array_map(fn ($axis) => ['key' => Text::clean($axis['key'] ?? ''), 'options' => array_values(array_filter(array_map(Text::line(...), is_array($axis['options'] ?? null) ? $axis['options'] : []), fn ($label) => $label !== ''))], $rows('axes', 10)),
            'variants' => array_map(fn ($variant) => [
                'id' => Text::id($variant['id'] ?? null), 'sku' => Text::clean($variant['sku'] ?? ''), 'options' => $texts($variant['options'] ?? null), 'price' => Money::parse($variant['price'] ?? null), 'promoPrice' => Money::parse($variant['promoPrice'] ?? null),
                'reorderLevel' => ctype_digit($level = Text::clean($variant['reorderLevel'] ?? '')) && strlen($level) <= 6 ? (int) $level : null, 'active' => ($variant['active'] ?? true) === true,
            ], $rows('variants', Contracts::get('products.maxVariants') + 1)),
            'images' => array_map(fn ($image) => ['id' => Text::id($image['id'] ?? null), 'alt' => Text::line($image['alt'] ?? '')], $rows('images', 50)),
        ];
    }

    /** Messages by form field id. A draft needs a name and a category; publishing needs everything shoppers see. */
    public static function errors(array $product, bool $publish): array
    {
        $errors = [];
        $add = function (string $field, string $message) use (&$errors) {
            $errors[$field] ??= $message;
        };
        $category = Taxonomy::category($product['category']);
        $template = $category['template'] ?? null;
        $length = mb_strlen($product['name']);
        if ($length < 3) {
            $add('name', 'Enter a product name with at least 3 characters.');
        } elseif ($length > 120) {
            $add('name', 'Use 120 characters or fewer for the name.');
        }
        if (!$category) {
            $add('category', 'Choose a category.');
        }
        if ($product['subcategory'] === '' ? $publish : $category && !isset($category['subcategories'][$product['subcategory']])) {
            $add('subcategory', 'Choose a sub-category.');
        }
        if ($product['brand'] === '' ? $publish : !in_array($product['brand'], array_column(Taxonomy::brands(), 'slug'), true)) {
            $add('brand', 'Choose a brand.');
        }
        if ($publish && mb_strlen($product['description']) < 20) {
            $add('description', 'Describe the product in at least 20 characters.');
        }
        if (mb_strlen($product['description']) > 3000) {
            $add('description', 'Use 3,000 characters or fewer for the description.');
        }
        foreach (self::specFields($template, $product['subcategory']) as $field) {
            $value = $product[$field['store']][$field['key']] ?? '';
            if ($value === '' && $publish && $field['required']) {
                $add("spec-{$field['key']}", ($field['options'] === null ? 'Enter' : 'Choose') . " a value for “{$field['label']}”.");
            } elseif ($value !== '' && $field['options'] !== null && !in_array($value, $field['options'], true)) {
                $add("spec-{$field['key']}", "Choose a value for “{$field['label']}” from the list.");
            } elseif (mb_strlen($value) > 255) {
                $add("spec-{$field['key']}", 'Use 255 characters or fewer.');
            }
        }
        self::checkOptions($product, $add);
        self::checkVariants($product, $publish, $add);

        $warranty = $product['warranty'];
        if (!in_array($warranty['type'], Contracts::get('products.warrantyTypes'), true)) {
            $add('warrantyType', 'Choose a warranty.');
        }
        if ($warranty['type'] === 'period') {
            if (!ctype_digit($warranty['months']) || (int) $warranty['months'] < 1 || (int) $warranty['months'] > 120) {
                $add('warrantyMonths', 'Enter the warranty length in months, from 1 to 120.');
            }
            if (!Contracts::option('products.warrantyProviders', $warranty['provider'])) {
                $add('warrantyProvider', 'Choose who provides the warranty.');
            }
            if (mb_strlen($warranty['notes']) > 500) {
                $add('warrantyNotes', 'Use 500 characters or fewer.');
            }
        }
        if (count($product['images']) > Contracts::get('products.maxImages')) {
            $add('images', 'A product can have up to ' . Contracts::get('products.maxImages') . ' images.');
        }
        foreach ($product['images'] as $index => $image) {
            if ($publish && $image['alt'] === '') {
                $add("image-{$index}-alt", 'Describe this image for people who can’t see it.');
            } elseif (mb_strlen($image['alt']) > 160) {
                $add("image-{$index}-alt", 'Use 160 characters or fewer.');
            }
        }
        return $errors;
    }

    /** Specification fields of a category form: { key, label, store: specs|details, options, required }. */
    public static function specFields(?string $template, string $subcategory): array
    {
        $applies = fn (array $rule) => (!isset($rule['only']) || in_array($subcategory, $rule['only'], true)) && !in_array($subcategory, $rule['except'] ?? [], true);
        $required = array_column(array_filter(Contracts::get('catalogue.requiredSpecs')[$template] ?? [], $applies), 'key');
        $filters = array_column(Contracts::get('catalogue.specFilters')[$template] ?? [], null, 'key');
        $fields = [];
        foreach (Contracts::get('catalogue.specTemplates')[$template] ?? [] as $group) {
            foreach ($group['rows'] as $row) {
                if (in_array($row['source'], ['facet', 'detail'], true) && $applies($row)) {
                    $facet = $row['source'] === 'facet';
                    $fields[] = ['key' => $row['key'], 'label' => $row['label'], 'store' => $facet ? 'specs' : 'details', 'options' => $facet ? array_column($filters[$row['key']]['options'] ?? [], 'value') : null, 'required' => in_array($row['key'], $required, true)];
                }
            }
        }
        return $fields;
    }

    private static function checkOptions(array $product, callable $add): void
    {
        $keys = array_column($product['axes'], 'key');
        foreach ($product['axes'] as $index => $axis) {
            $labels = array_map(mb_strtolower(...), $axis['options']);
            if (!Contracts::option('catalogue.variantAxes', $axis['key'], 'key')) {
                $add("axis-{$index}", 'Choose an option type or remove this row.');
            } elseif (array_search($axis['key'], $keys, true) !== $index) {
                $add("axis-{$index}", 'Each option type can be used once.');
            } elseif (!$labels) {
                $add("axis-{$index}-option", 'Add at least one option or remove this row.');
            } elseif (count(array_unique($labels)) !== count($labels) || max(array_map(mb_strlen(...), $labels)) > 60) {
                $add("axis-{$index}-option", 'Use each option once, with 60 characters or fewer.');
            }
        }
        $most = Contracts::get('products.maxVariants');
        if (count($product['axes']) > Contracts::get('products.maxAxes')) {
            $add('axis-0', 'A product can have up to ' . Contracts::get('products.maxAxes') . ' option types.');
        }
        if (count($product['variants']) > $most) {
            $add('axis-0-option', "Use fewer options. A product can have up to {$most} variants.");
        }
        // Every variant must be one choice from each option type, and no two may be the same.
        $seen = [];
        foreach ($product['variants'] as $variant) {
            $choice = [];
            foreach ($product['axes'] as $axis) {
                $label = $variant['options'][$axis['key']] ?? null;
                $choice[] = in_array($label, $axis['options'], true) ? $label : null;
            }
            if (in_array(null, $choice, true) || count($variant['options']) !== count($product['axes']) || in_array($choice, $seen, true)) {
                $add('axis-0-option', 'The variants don’t match the options. Reload the page and try again.');
            }
            $seen[] = $choice;
        }
    }

    private static function checkVariants(array $product, bool $publish, callable $add): void
    {
        $skus = [];
        $promo = false;
        if (!$product['variants']) {
            $add('variant-0-sku', 'A product needs at least one variant.');
        }
        foreach ($product['variants'] as $index => $variant) {
            $at = "variant-{$index}";
            $sku = $variant['sku'];
            if ($sku === '' ? $publish : !preg_match(self::SKU, $sku)) {
                $add("{$at}-sku", $sku === '' ? 'Enter a SKU.' : 'Use 3 to 40 capital letters, numbers and hyphens for the SKU.');
            } elseif ($sku !== '' && in_array($sku, $skus, true)) {
                $add("{$at}-sku", "{$sku} is used twice in this product.");
            }
            $skus[] = $sku;
            $price = is_string($variant['price']) ? Money::cents($variant['price']) : null;
            if ($variant['price'] === false) {
                $add("{$at}-price", 'Enter the price as a number, like 12990 or 12990.50.');
            } elseif ($publish && !$price) {
                $add("{$at}-price", 'Enter a regular price above zero.');
            }
            if ($variant['promoPrice'] === false) {
                $add("{$at}-promo", 'Enter the promotional price as a number, or leave it empty.');
            } elseif ($variant['promoPrice'] !== null) {
                $promo = true;
                $reduced = Money::cents($variant['promoPrice']);
                if ($reduced <= 0 || $reduced >= (int) $price) {
                    $add("{$at}-promo", 'The promotional price must be above zero and below the regular price.');
                }
            }
            if ($variant['reorderLevel'] === null) {
                $add("{$at}-level", 'Enter a whole number, 0 or more.');
            }
        }
        if ($publish && !array_filter($product['variants'], fn ($variant) => $variant['active'])) {
            $add('variant-0-sku', 'Keep at least one variant on sale.');
        }
        [$from, $to] = [$product['promoFrom'], $product['promoTo']];
        if ($from !== '' && !Text::isDate($from)) {
            $add('promoFrom', 'Enter a valid start date.');
        }
        if ($to !== '' && !Text::isDate($to)) {
            $add('promoTo', 'Enter a valid end date.');
        }
        if ($from !== '' && $to !== '' && $to < $from) {
            $add('promoTo', 'Choose an end date on or after the start date.');
        }
        if (!$promo && ($from !== '' || $to !== '')) {
            $add('promoFrom', 'Enter a promotional price, or clear the dates.');
        }
    }
}
