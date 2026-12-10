<?php
declare(strict_types=1);

namespace Zeedat\Models;

use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Money;
use Zeedat\Utils\Text;

/**
 * Products with their options, variants, stock, images and specifications.
 *   index()   light rows of many products, for filtering and sorting
 *   store()   full records as the store shows them
 *   admin()   full records as the product form edits them
 */
final class Product
{
    /** A shopper may see it. Use with the FROM below. */
    public const LISTED = "p.status = 'published' AND c.is_visible = 1";
    private const FROM = 'FROM products p JOIN categories c ON c.id = p.category_id LEFT JOIN categories s ON s.id = p.subcategory_id LEFT JOIN brands b ON b.id = p.brand_id';
    /** Stock that can be sold: what active branches hold. */
    public const STOCK = '(SELECT i.variant_id, SUM(i.quantity) AS quantity FROM inventory i JOIN branches br ON br.id = i.branch_id AND br.is_active = 1 GROUP BY i.variant_id)';
    /** Shoppers see an exact number only when it limits an order. */
    private const SHOWN_STOCK = 10;

    public static function availability(int $quantity, int $reorderLevel): string
    {
        return $quantity <= 0 ? 'out-of-stock' : ($quantity <= $reorderLevel ? 'low-stock' : 'in-stock');
    }

    /** 'in' | 'low' | 'out', as staff see it. */
    public static function stockState(int $quantity, int $reorderLevel): string
    {
        return $quantity <= 0 ? 'out' : ($quantity <= $reorderLevel ? 'low' : 'in');
    }

    public static function promoRuns(array $row): bool
    {
        $today = Clock::today();
        return ($row['promo_from'] === null || $today >= $row['promo_from']) && ($row['promo_to'] === null || $today <= $row['promo_to']);
    }

    /**
     * The price to charge now, as DECIMAL text: [price, regular price or null].
     * @return array{0: string|null, 1: string|null}
     */
    public static function priceNow(array $variant, bool $promoRuns): array
    {
        $reduced = $promoRuns && $variant['promo_price'] !== null && $variant['price'] !== null && Money::cents($variant['promo_price']) < Money::cents($variant['price']);
        return $reduced ? [$variant['promo_price'], $variant['price']] : [$variant['price'], null];
    }

    /** Light rows of every product that matches, keyed by id. */
    public static function index(string $where = self::LISTED, array $params = []): array
    {
        $items = [];
        $rows = Db::all('SELECT p.id, p.name, p.keywords, p.popularity, p.released_on, p.promo_from, p.promo_to, c.slug AS category, c.name AS category_name, s.slug AS subcategory, b.slug AS brand, b.name AS brand_name ' . self::FROM . " WHERE {$where}", $params);
        foreach ($rows as $row) {
            $items[$row['id']] = [
                'id' => $row['id'], 'name' => $row['name'], 'category' => $row['category'], 'subcategory' => $row['subcategory'], 'brand' => $row['brand'], 'tags' => [], 'specs' => [],
                'popularity' => $row['popularity'], 'releasedAt' => $row['released_on'], 'price' => null, 'priced' => false, 'availability' => 'out-of-stock', 'promo' => self::promoRuns($row),
                'search' => "{$row['name']} {$row['keywords']} {$row['category_name']} {$row['brand_name']}",
            ];
        }
        $variants = Db::all(
            'SELECT v.product_id, v.price, v.promo_price, v.reorder_level, COALESCE(st.quantity, 0) AS quantity FROM product_variants v JOIN products p ON p.id = v.product_id JOIN categories c ON c.id = p.category_id LEFT JOIN categories s ON s.id = p.subcategory_id LEFT JOIN brands b ON b.id = p.brand_id
             LEFT JOIN ' . self::STOCK . " st ON st.variant_id = v.id WHERE v.retired_at IS NULL AND v.is_active = 1 AND {$where} ORDER BY v.product_id, v.position, v.id",
            $params
        );
        $rank = ['out-of-stock' => 0, 'low-stock' => 1, 'in-stock' => 2];
        foreach ($variants as $row) {
            if (!isset($items[$row['product_id']])) {
                continue; // published between two of these queries
            }
            $item = &$items[$row['product_id']];
            if (!$item['priced']) {
                $item['price'] = Money::number(self::priceNow($row, $item['promo'])[0]);
                $item['priced'] = true;
            }
            $availability = self::availability((int) $row['quantity'], $row['reorder_level']);
            if ($rank[$availability] > $rank[$item['availability']]) {
                $item['availability'] = $availability;
            }
            unset($item);
        }
        foreach (Db::all("SELECT x.product_id, x.spec_key, x.value FROM product_specifications x JOIN products p ON p.id = x.product_id JOIN categories c ON c.id = p.category_id LEFT JOIN categories s ON s.id = p.subcategory_id LEFT JOIN brands b ON b.id = p.brand_id WHERE x.kind = 'facet' AND {$where}", $params) as $row) {
            if (isset($items[$row['product_id']])) {
                $items[$row['product_id']]['specs'][$row['spec_key']] = $row['value'];
            }
        }
        foreach (Db::all("SELECT x.product_id, t.slug FROM product_tags x JOIN categories t ON t.id = x.category_id JOIN products p ON p.id = x.product_id JOIN categories c ON c.id = p.category_id LEFT JOIN categories s ON s.id = p.subcategory_id LEFT JOIN brands b ON b.id = p.brand_id WHERE {$where}", $params) as $row) {
            if (isset($items[$row['product_id']])) {
                $items[$row['product_id']]['tags'][] = $row['slug'];
            }
        }
        return $items;
    }

    /** Can be put in a cart: a known price and some stock. */
    public static function orderable(array $item): bool
    {
        return $item['price'] !== null && $item['availability'] !== 'out-of-stock';
    }

    /** Store records in the order of $ids. Products that shoppers may not see are left out. */
    public static function store(array $ids): array
    {
        return array_values(array_map(self::toStore(...), self::load($ids, self::LISTED)));
    }

    /** Admin records in the order of $ids. */
    public static function admin(array $ids): array
    {
        return array_values(array_map(self::toAdmin(...), self::load($ids, '1 = 1')));
    }

    public static function idOfSlug(string $slug): ?int
    {
        return Db::value('SELECT p.id ' . self::FROM . ' WHERE p.slug = ? AND ' . self::LISTED, [$slug]);
    }

    /** Products with their related rows, keyed by id, in the order of $ids. */
    private static function load(array $ids, string $where): array
    {
        $ids = array_values(array_unique($ids));
        if (!$ids) {
            return [];
        }
        $marks = Db::marks($ids);
        $found = [];
        foreach (Db::all('SELECT p.*, c.slug AS category, c.spec_template AS template, s.slug AS subcategory, b.slug AS brand ' . self::FROM . " WHERE p.id IN ({$marks}) AND {$where}", $ids) as $row) {
            $found[$row['id']] = $row + ['tags' => [], 'axes' => [], 'variants' => [], 'images' => [], 'facets' => [], 'details' => []];
        }
        $products = [];
        foreach ($ids as $id) {
            if (isset($found[$id])) {
                $products[$id] = $found[$id];
            }
        }
        if (!$products) {
            return [];
        }
        $ids = array_keys($products);
        $marks = Db::marks($ids);
        foreach (Db::all("SELECT x.product_id, t.slug FROM product_tags x JOIN categories t ON t.id = x.category_id WHERE x.product_id IN ({$marks}) ORDER BY t.position, t.id", $ids) as $row) {
            $products[$row['product_id']]['tags'][] = $row['slug'];
        }
        foreach (Db::all("SELECT x.product_id, x.media_id, x.alt, m.path, m.width, m.height FROM product_images x JOIN media m ON m.id = x.media_id WHERE x.product_id IN ({$marks}) ORDER BY x.product_id, x.position", $ids) as $row) {
            $products[$row['product_id']]['images'][] = $row;
        }
        foreach (Db::all("SELECT product_id, kind, spec_key, value FROM product_specifications WHERE product_id IN ({$marks})", $ids) as $row) {
            $products[$row['product_id']][$row['kind'] === 'facet' ? 'facets' : 'details'][$row['spec_key']] = $row['value'];
        }
        $values = [];
        foreach (Db::all("SELECT o.product_id, o.axis, v.id, v.label FROM product_options o JOIN product_option_values v ON v.option_id = o.id WHERE o.product_id IN ({$marks}) ORDER BY o.product_id, o.position, o.id, v.position, v.id", $ids) as $row) {
            $products[$row['product_id']]['axes'][$row['axis']][$row['id']] = $row['label'];
            $values[$row['id']] = [$row['axis'], $row['label']];
        }
        foreach (Db::all("SELECT * FROM product_variants WHERE retired_at IS NULL AND product_id IN ({$marks}) ORDER BY product_id, position, id", $ids) as $row) {
            $products[$row['product_id']]['variants'][$row['id']] = $row + ['options' => [], 'stock' => [], 'quantity' => 0];
        }
        foreach (Db::all("SELECT v.product_id, x.variant_id, x.option_value_id FROM variant_option_values x JOIN product_variants v ON v.id = x.variant_id WHERE v.retired_at IS NULL AND v.product_id IN ({$marks})", $ids) as $row) {
            $products[$row['product_id']]['variants'][$row['variant_id']]['options'][$row['option_value_id']] = $values[$row['option_value_id']];
        }
        foreach (Db::all("SELECT v.product_id, i.variant_id, i.branch_id, i.quantity FROM inventory i JOIN product_variants v ON v.id = i.variant_id JOIN branches br ON br.id = i.branch_id AND br.is_active = 1 WHERE v.retired_at IS NULL AND v.product_id IN ({$marks})", $ids) as $row) {
            $variant = &$products[$row['product_id']]['variants'][$row['variant_id']];
            $variant['stock'][$row['branch_id']] = $row['quantity'];
            $variant['quantity'] += $row['quantity'];
            unset($variant);
        }
        return $products;
    }

    /* ---------- As the store shows it ---------- */

    private static function toStore(array $row): array
    {
        $filters = Contracts::get('catalogue.specFilters')[$row['template']] ?? [];
        $sample = Setting::isSample();
        // Labels become short values for addresses and selections: 'Space grey' -> 'space-grey'.
        $slugs = [];
        $axes = [];
        foreach ($row['axes'] as $axis => $labels) {
            $options = [];
            foreach ($labels as $id => $label) {
                $slug = Text::slug($label);
                $slugs[$id] = $slug === '' || isset($options[$slug]) ? trim("{$slug}-{$id}", '-') : $slug;
                $options[$slugs[$id]] = ['value' => $slugs[$id], 'label' => $label];
            }
            $axes[] = ['key' => $axis, 'label' => Contracts::label('catalogue.variantAxes', $axis, 'key'), 'options' => array_values($options)];
        }
        $promo = self::promoRuns($row);
        $variants = [];
        foreach ($row['variants'] as $variant) {
            if (!$variant['is_active']) {
                continue;
            }
            [$price, $regular] = self::priceNow($variant, $promo);
            $chosen = [];
            $specs = [];
            foreach ($variant['options'] as $id => [$axis, $label]) {
                $chosen[$axis] = $slugs[$id];
                $specs += self::specsOfOption($axis, $label, $filters);
            }
            $variants[] = [
                'id' => (string) $variant['id'], 'sku' => $variant['sku'], 'options' => (object) $chosen, 'specs' => (object) $specs, 'price' => Money::number($price), 'compareAt' => Money::number($regular),
                'currency' => Contracts::get('checkout.currency'), 'availability' => self::availability($variant['quantity'], $variant['reorder_level']), 'stockQuantity' => min(self::SHOWN_STOCK, $variant['quantity']),
            ];
        }
        $states = array_column($variants, 'availability');
        $availability = in_array('in-stock', $states, true) ? 'in-stock' : (in_array('low-stock', $states, true) ? 'low-stock' : 'out-of-stock');
        $highlights = [];
        foreach ($filters as $filter) {
            foreach ($filter['options'] as $option) {
                if ($option['value'] === ($row['facets'][$filter['key']] ?? null)) {
                    $highlights[] = $option['label'] . (isset($filter['suffix']) ? " {$filter['suffix']}" : '');
                }
            }
        }
        $first = $row['images'][0] ?? null;
        return [
            'id' => (string) $row['id'], 'slug' => $row['slug'], 'sku' => $variants[0]['sku'] ?? null, 'name' => $row['name'], 'category' => $row['category'], 'subcategory' => $row['subcategory'], 'tags' => $row['tags'], 'brand' => $row['brand'],
            'price' => $variants[0]['price'] ?? null, 'compareAt' => $variants[0]['compareAt'] ?? null, 'currency' => Contracts::get('checkout.currency'), 'availability' => $availability,
            'popularity' => $row['popularity'], 'releasedAt' => $row['released_on'], 'specs' => (object) $row['facets'], 'image' => $first['path'] ?? null, 'alt' => $first['alt'] ?? '', 'isSample' => $sample,
            'variantAxes' => $axes, 'variants' => $variants,
            'gallery' => $row['images'] ? array_map(fn ($image) => ['id' => (string) $image['media_id'], 'src' => $image['path'], 'alt' => $image['alt'], 'label' => $image['alt'], 'width' => $image['width'], 'height' => $image['height']], $row['images'])
                : [['id' => 'main', 'src' => null, 'alt' => '', 'label' => 'Product image to come']],
            'description' => $row['description'], 'highlights' => $highlights, 'details' => (object) $row['details'], 'warranty' => self::warrantyText($row),
        ];
    }

    /** '256 GB' on the storage axis is also the storage filter value. 'configuration' holds memory and storage. */
    private static function specsOfOption(string $axis, string $label, array $filters): array
    {
        $parts = match ($axis) {
            'storage' => ['storage' => $label],
            'configuration' => array_combine(['ram', 'storage'], array_pad(array_map(trim(...), explode('·', str_replace(' RAM', '', $label), 2)), 2, '')),
            'capacity' => ['capacity' => self::capacityLabel($label)],
            default => [],
        };
        $specs = [];
        foreach ($filters as $filter) {
            foreach ($filter['options'] as $option) {
                if (isset($parts[$filter['key']]) && $option['label'] === $parts[$filter['key']]) {
                    $specs[$filter['key']] = $option['value'];
                }
            }
        }
        return $specs;
    }

    /** Drives are filtered in ranges: '4 TB' -> '2 TB and above'. */
    private static function capacityLabel(string $label): string
    {
        if (!preg_match('/^([\d.]+)\s*(GB|TB)$/i', $label, $match)) {
            return $label;
        }
        $size = (float) $match[1] * (strtoupper($match[2]) === 'TB' ? 1024 : 1);
        return $size <= 128 ? 'Up to 128 GB' : ($size >= 2048 ? '2 TB and above' : $label);
    }

    private static function warrantyText(array $row): ?string
    {
        $months = (int) $row['warranty_months'];
        $length = $months % 12 === 0 ? Text::plural(intdiv($months, 12), 'year') : Text::plural($months, 'month');
        $text = match ($row['warranty_type']) {
            'none' => 'Sold without a warranty',
            'period' => "{$length}, from the {$row['warranty_provider']}",
            default => null,
        };
        return $text === null ? null : $text . ($row['warranty_notes'] !== '' ? ". {$row['warranty_notes']}" : '');
    }

    /* ---------- As the product form edits it ---------- */

    private static function toAdmin(array $row): array
    {
        return [
            'id' => (string) $row['id'], 'version' => $row['version'], 'status' => $row['status'], 'name' => $row['name'], 'slug' => $row['slug'],
            'category' => $row['category'], 'subcategory' => $row['subcategory'] ?? '', 'brand' => $row['brand'] ?? '', 'template' => $row['template'], 'description' => $row['description'],
            'specs' => (object) $row['facets'], 'details' => (object) $row['details'], 'promoFrom' => $row['promo_from'] ?? '', 'promoTo' => $row['promo_to'] ?? '',
            'warranty' => ['type' => $row['warranty_type'], 'months' => $row['warranty_months'] ?? '', 'provider' => $row['warranty_provider'] ?? '', 'notes' => $row['warranty_notes']],
            'axes' => array_map(fn ($axis, $labels) => ['key' => $axis, 'options' => array_values($labels)], array_keys($row['axes']), $row['axes']),
            'variants' => array_values(array_map(fn ($variant) => [
                'id' => (string) $variant['id'], 'sku' => $variant['sku'] ?? '', 'options' => (object) self::optionLabels($variant, array_keys($row['axes'])), 'price' => Money::number($variant['price']), 'promoPrice' => Money::number($variant['promo_price']),
                'reorderLevel' => $variant['reorder_level'], 'stock' => (object) $variant['stock'], 'active' => (bool) $variant['is_active'],
            ], $row['variants'])),
            'images' => array_map(fn ($image) => ['id' => (string) $image['media_id'], 'src' => $image['path'], 'alt' => $image['alt']], $row['images']),
            'updatedAt' => Clock::iso($row['updated_at']),
        ];
    }

    /** { axis: label } in the order of the product's axes. */
    private static function optionLabels(array $variant, array $axes): array
    {
        $labels = array_column($variant['options'], 1, 0);
        return array_replace(array_intersect_key(array_flip($axes), $labels), $labels);
    }

    /** "Graphite · 256 GB" for each variant id. */
    public static function variantNames(array $variantIds, string $between = ' · '): array
    {
        if (!$variantIds) {
            return [];
        }
        $names = [];
        foreach (Db::all('SELECT x.variant_id, v.label FROM variant_option_values x JOIN product_option_values v ON v.id = x.option_value_id JOIN product_options o ON o.id = v.option_id WHERE x.variant_id IN (' . Db::marks($variantIds) . ') ORDER BY o.position, o.id', array_values($variantIds)) as $row) {
            $names[$row['variant_id']][] = $row['label'];
        }
        return array_map(fn ($labels) => implode($between, $labels), $names);
    }
}
