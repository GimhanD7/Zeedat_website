<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Models\Product;
use Zeedat\Models\Setting;
use Zeedat\Models\Taxonomy;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Request;
use Zeedat\Utils\Text;

/**
 * Shop pages: filter, count, sort and page. Same rules and response as
 * utils/catalogueFilters.js. The database narrows the list to the category or
 * search; counting filter options needs that whole list, so it happens here.
 */
final class CatalogueService
{
    private const MAX_VALUES = 20;
    private const MAX_PRICE = 100000000;

    public static function browse(Request $request): array
    {
        $category = $request->queryText('category', 80) ?: null;
        $sub = $request->queryText('sub', 80) ?: null;
        $search = $request->queryText('q', 80);
        if ($category !== null && !(Taxonomy::category($category)['visible'] ?? false)) {
            throw ApiError::notFound('category');
        }
        $all = Product::index();
        $inCategory = $category === null ? $all : array_filter($all, fn ($item) => $item['category'] === $category);
        $inSub = fn (string $slug) => fn ($item) => $item['subcategory'] === $slug || in_array($slug, $item['tags'], true);
        $scope = $sub === null ? $inCategory : array_filter($inCategory, $inSub($sub));
        if ($search !== '') {
            $scope = array_filter($scope, fn ($item) => self::matches($item['search'], Text::words($search)));
        }

        $filters = $category === null ? [] : Contracts::get('catalogue.specFilters')[Taxonomy::category($category)['template']] ?? [];
        $brands = Taxonomy::brands();
        $state = self::readState($request, $filters, $brands);
        $checks = self::checks($state, $filters);
        $matches = self::apply($scope, $checks);
        usort($matches, self::order($state['sort']));

        $size = Contracts::get('catalogue.pageSize');
        $total = count($matches);
        $pages = max(1, (int) ceil($total / $size));
        $state['page'] = min($state['page'], $pages);
        $start = ($state['page'] - 1) * $size;
        $page = array_slice($matches, $start, $size);

        $categories = array_map(fn ($item) => ['slug' => $item['slug'], 'label' => $item['label'], 'count' => count(array_filter($all, fn ($product) => $product['category'] === $item['slug']))], Taxonomy::publicCategories());
        $subcategories = array_map(fn ($item) => ['slug' => $item['slug'], 'label' => $item['label'], 'count' => count(array_filter($inCategory, $inSub($item['slug'])))], $category === null ? [] : array_values(Taxonomy::category($category)['subcategories']));

        return [
            'items' => Product::store(array_column($page, 'id')), 'total' => $total, 'scopeTotal' => count($scope), 'page' => $state['page'], 'pageCount' => $pages, 'pageSize' => $size,
            'start' => $total ? $start + 1 : 0, 'end' => $start + count($page), 'facets' => self::facets($scope, $checks, $state, $filters, $brands),
            'categories' => $categories, 'subcategories' => array_values(array_filter($subcategories, fn ($item) => $item['count'] > 0)),
            'state' => ['specs' => (object) $state['specs']] + $state, 'specKeys' => array_column($filters, 'key'), 'isSample' => Setting::isSample(),
        ];
    }

    /** Every word must start a word of the text. */
    private static function matches(string $text, array $words): bool
    {
        $text = ' ' . mb_strtolower($text);
        foreach ($words as $word) {
            if (!str_contains($text, ' ' . $word) && !str_contains($text, '-' . $word)) {
                return false;
            }
        }
        return true;
    }

    /** Reads the filters. Values the catalogue doesn't know are dropped. */
    private static function readState(Request $request, array $filters, array $brands): array
    {
        $list = function (string $name, array $allowed) use ($request) {
            $values = array_map(trim(...), explode(',', strtolower($request->queryText($name, 2000))));
            return array_slice(array_values(array_unique(array_intersect($values, $allowed))), 0, self::MAX_VALUES);
        };
        $amount = fn (string $name) => ctype_digit($value = $request->queryText($name, 12)) && (int) $value <= self::MAX_PRICE ? (int) $value : null;
        $specs = [];
        foreach ($filters as $filter) {
            if ($values = $list($filter['key'], array_column($filter['options'], 'value'))) {
                $specs[$filter['key']] = $values;
            }
        }
        [$min, $max] = [$amount('min'), $amount('max')];
        if ($min !== null && $max !== null && $min > $max) {
            [$min, $max] = [$max, $min];
        }
        $sorts = Contracts::get('catalogue.sorts');
        $sort = $request->queryText('sort', 20);
        return [
            'brands' => $list('brand', array_column($brands, 'slug')), 'availability' => $list('availability', array_column(Contracts::get('catalogue.availability'), 'value')), 'specs' => $specs,
            'minPrice' => $min, 'maxPrice' => $max, 'sort' => in_array($sort, $sorts, true) ? $sort : $sorts[0], 'view' => $request->queryText('view', 10) === 'list' ? 'list' : 'grid', 'page' => max(1, $request->queryInt('page', 1)),
        ];
    }

    /** One test per active filter, so counts can leave one out. */
    private static function checks(array $state, array $filters): array
    {
        $checks = [];
        if ($state['brands']) {
            $checks['brands'] = fn ($item) => in_array($item['brand'], $state['brands'], true);
        }
        if ($state['availability']) {
            $checks['availability'] = fn ($item) => in_array($item['availability'], $state['availability'], true);
        }
        if ($state['minPrice'] !== null || $state['maxPrice'] !== null) {
            $checks['price'] = fn ($item) => $item['price'] !== null && ($state['minPrice'] === null || $item['price'] >= $state['minPrice']) && ($state['maxPrice'] === null || $item['price'] <= $state['maxPrice']);
        }
        foreach ($state['specs'] as $key => $values) {
            $checks["spec:{$key}"] = fn ($item) => in_array($item['specs'][$key] ?? null, $values, true);
        }
        return $checks;
    }

    private static function apply(array $items, array $checks, ?string $except = null): array
    {
        unset($checks[$except ?? '']);
        foreach ($checks as $check) {
            $items = array_filter($items, $check);
        }
        return $items;
    }

    private static function facets(array $scope, array $checks, array $state, array $filters, array $brands): array
    {
        $options = function (string $name, array $definitions, callable $read, array $selected) use ($scope, $checks) {
            $count = fn (array $items) => array_count_values(array_filter(array_map($read, $items), is_string(...)));
            $present = $count($scope);
            $counts = $count(self::apply($scope, $checks, $name));
            $found = array_filter($definitions, fn ($option) => isset($present[$option['value']]) || in_array($option['value'], $selected, true));
            return array_values(array_map(fn ($option) => ['value' => $option['value'], 'label' => $option['label'], 'count' => $counts[$option['value']] ?? 0, 'selected' => in_array($option['value'], $selected, true)], $found));
        };
        $specs = [];
        foreach ($filters as $filter) {
            $key = $filter['key'];
            $list = $options("spec:{$key}", $filter['options'], fn ($item) => $item['specs'][$key] ?? null, $state['specs'][$key] ?? []);
            if (count($list) > 1 || array_filter($list, fn ($option) => $option['selected'])) {
                $specs[] = ['key' => $key, 'label' => $filter['label'], 'options' => $list];
            }
        }
        $prices = array_filter(array_column(self::apply($scope, $checks, 'price'), 'price'), fn ($price) => $price !== null);
        return [
            'brands' => $options('brands', array_map(fn ($brand) => ['value' => $brand['slug'], 'label' => $brand['name']], $brands), fn ($item) => $item['brand'], $state['brands']),
            'availability' => $options('availability', Contracts::get('catalogue.availability'), fn ($item) => $item['availability'], $state['availability']),
            'specs' => $specs, 'price' => $prices ? ['min' => min($prices), 'max' => max($prices)] : null,
        ];
    }

    private static function order(string $sort): callable
    {
        $name = fn ($a, $b) => strcasecmp($a['name'], $b['name']) ?: $a['id'] <=> $b['id'];
        $price = fn (int $direction) => fn ($a, $b) => ($a['price'] === null) <=> ($b['price'] === null) ?: $direction * ($a['price'] <=> $b['price']) ?: $name($a, $b); // unknown prices last
        return match ($sort) {
            'newest' => fn ($a, $b) => strcmp($b['releasedAt'] ?? '', $a['releasedAt'] ?? '') ?: $name($a, $b),
            'price-asc' => $price(1),
            'price-desc' => $price(-1),
            default => fn ($a, $b) => $b['popularity'] <=> $a['popularity'] ?: $name($a, $b),
        };
    }

    /* ---------- Single products and short lists ---------- */

    public static function detail(string $slug): array
    {
        $id = Product::idOfSlug($slug) ?? throw ApiError::notFound('product');
        $all = Product::index();
        $item = $all[$id];
        unset($all[$id]);
        $cards = Product::store([$id, ...$related = self::related($item, $all), ...$accessories = self::accessories($item, $all)]);
        $byId = array_column($cards, null, 'id');
        $pick = fn (array $ids) => array_values(array_map(fn ($key) => $byId[(string) $key], $ids));
        return ['product' => $byId[(string) $id], 'related' => $pick($related), 'accessories' => $pick($accessories)];
    }

    /** Same category, closest first. Products that can be ordered come before the others. */
    private static function related(array $product, array $all): array
    {
        $tags = [$product['subcategory'], ...$product['tags']];
        $score = fn ($item) => ($item['subcategory'] === $product['subcategory'] ? 2 : 0) + count(array_intersect([$item['subcategory'], ...$item['tags']], $tags));
        $list = array_filter($all, fn ($item) => $item['category'] === $product['category']);
        usort($list, fn ($a, $b) => Product::orderable($b) <=> Product::orderable($a) ?: $score($b) <=> $score($a) ?: $b['popularity'] <=> $a['popularity']);
        return array_column(array_slice($list, 0, Contracts::get('catalogue.railLimit')), 'id');
    }

    /** The most popular product of each accessory type set up for the category, in that order. */
    private static function accessories(array $product, array $all): array
    {
        $sources = Contracts::get('catalogue.accessorySources')[Taxonomy::category($product['category'])['template']] ?? [];
        uasort($all, fn ($a, $b) => $b['popularity'] <=> $a['popularity']);
        $found = [];
        foreach ($sources as $source) {
            foreach ($source['subcategories'] as $sub) {
                foreach ($all as $item) {
                    if ($item['category'] === $source['category'] && $item['subcategory'] === $sub && Product::orderable($item)) {
                        $found[] = $item['id'];
                        break;
                    }
                }
            }
        }
        return array_slice($found, 0, Contracts::get('catalogue.railLimit'));
    }

    /** Products by id, for carts, lists and homepage sections. Unknown ids are left out. */
    public static function lookup(string $ids): array
    {
        return Product::store(self::ids($ids));
    }

    /** @return list<int> at most 100 */
    public static function ids(string $ids): array
    {
        return array_slice(array_values(array_unique(array_filter(array_map(Text::id(...), explode(',', $ids))))), 0, 100);
    }

    /** Products that can be compared with each other. */
    public static function comparable(string $group): array
    {
        $groups = Contracts::get('catalogue.compareGroups');
        $items = array_filter(Product::index(), fn ($item) => ($groups[$item['category']] ?? $item['category']) === $group);
        usort($items, self::order('popular'));
        return Product::store(array_slice(array_column($items, 'id'), 0, 60));
    }

    public static function brand(string $slug): array
    {
        $brand = array_values(array_filter(Taxonomy::publicBrands(), fn ($item) => $item['slug'] === $slug))[0] ?? throw ApiError::notFound('brand');
        $items = Product::index(Product::LISTED . ' AND b.slug = ?', [$slug]);
        usort($items, self::order('popular'));
        $counts = array_count_values(array_column($items, 'category'));
        $categories = array_values(array_filter(array_map(fn ($item) => ['slug' => $item['slug'], 'label' => $item['label'], 'count' => $counts[$item['slug']] ?? 0], Taxonomy::publicCategories()), fn ($item) => $item['count'] > 0));
        return $brand + ['categories' => $categories, 'products' => Product::store(array_slice(array_column($items, 'id'), 0, 8))];
    }

    /** Suggestions under the search box. */
    public static function suggest(string $query): array
    {
        $words = Text::words($query);
        if (mb_strlen(implode('', $words)) < 2) {
            return ['products' => [], 'categories' => [], 'brands' => []];
        }
        $inName = fn ($item) => self::matches($item['name'], $words);
        $products = array_filter(Product::index(), fn ($item) => self::matches($item['search'], $words));
        usort($products, fn ($a, $b) => $inName($b) <=> $inName($a) ?: $b['popularity'] <=> $a['popularity']);
        $categories = [];
        foreach (Taxonomy::publicCategories() as $category) {
            if (self::matches($category['label'], $words)) {
                $categories[] = ['slug' => $category['slug'], 'sub' => null, 'label' => $category['label'], 'context' => 'Category'];
            }
            foreach ($category['groups'] as $group) {
                foreach ($group['links'] as $link) {
                    if (self::matches("{$link['label']} {$group['title']}", $words)) {
                        $categories[] = ['slug' => $category['slug'], 'sub' => $link['slug'], 'label' => $link['label'], 'context' => $category['label']];
                    }
                }
            }
        }
        $labels = array_column(Taxonomy::publicCategories(), 'label', 'slug');
        return [
            'products' => array_map(fn ($item) => ['id' => $item['id'], 'slug' => $item['slug'], 'name' => $item['name'], 'image' => $item['image'], 'categoryLabel' => $labels[$item['category']]], Product::store(array_slice(array_column($products, 'id'), 0, 5))),
            'categories' => array_slice($categories, 0, 4),
            'brands' => array_slice(array_values(array_filter(Taxonomy::publicBrands(), fn ($brand) => self::matches($brand['name'], $words))), 0, 3),
        ];
    }

    /** True when every id is a product that shoppers can see. */
    public static function listedIds(array $ids): array
    {
        $ids = array_values(array_unique(array_filter(array_map(Text::id(...), $ids))));
        return $ids ? Db::column("SELECT p.id FROM products p JOIN categories c ON c.id = p.category_id WHERE p.status = 'published' AND c.is_visible = 1 AND p.id IN (" . Db::marks($ids) . ')', $ids) : [];
    }
}
