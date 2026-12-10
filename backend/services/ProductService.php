<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Models\Product;
use Zeedat\Models\Taxonomy;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Money;
use Zeedat\Utils\Page;
use Zeedat\Utils\Request;
use Zeedat\Utils\Text;
use Zeedat\Validation\ProductValidator;

/** Product management for staff. Stock is never changed here: only InventoryService does that. */
final class ProductService
{
    /* ---------- List ---------- */

    private const FROM = 'FROM products p JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id JOIN (
        SELECT v.product_id, COUNT(*) AS variants, MIN(v.price) AS price_from, MAX(v.price) AS price_to, MAX(v.promo_price) AS promo, SUM(COALESCE(st.quantity, 0)) AS quantity, SUM(v.is_active) AS active,
            SUM(v.is_active = 1 AND COALESCE(st.quantity, 0) <= 0) AS empty_count, SUM(v.is_active = 1 AND COALESCE(st.quantity, 0) <= v.reorder_level) AS low_count
        FROM product_variants v LEFT JOIN ' . Product::STOCK . ' st ON st.variant_id = v.id WHERE v.retired_at IS NULL GROUP BY v.product_id) a ON a.product_id = p.id';
    private const STATE = "CASE WHEN a.empty_count >= a.active THEN 'out' WHEN a.low_count > 0 THEN 'low' ELSE 'in' END";

    /** @return array{0: string, 1: array} */
    private static function filter(Request $request): array
    {
        $status = $request->queryText('status', 12);
        $where = [$status === '' ? "p.status <> 'archived'" : 'p.status = ?'];
        $params = $status === '' ? [] : [$status];
        foreach (['category' => 'c.slug', 'brand' => 'b.slug', 'stock' => self::STATE] as $name => $column) {
            if (($value = $request->queryText($name, 80)) !== '') {
                $where[] = "{$column} = ?";
                $params[] = $value;
            }
        }
        Page::search($request->queryText('q'), ['p.name', 'b.name', '(SELECT GROUP_CONCAT(x.sku SEPARATOR \' \') FROM product_variants x WHERE x.product_id = p.id AND x.retired_at IS NULL)'], $where, $params);
        return [self::FROM . ' WHERE ' . implode(' AND ', $where), $params];
    }

    public static function list(Request $request): array
    {
        [$from, $params] = self::filter($request);
        $select = 'p.id, p.version, p.name, p.status, p.promo_from, p.promo_to, p.updated_at, c.slug AS category, c.name AS category_name, b.slug AS brand, b.name AS brand_name, a.*, ' . self::STATE . ' AS state,
            (SELECT x.sku FROM product_variants x WHERE x.product_id = p.id AND x.retired_at IS NULL ORDER BY x.position, x.id LIMIT 1) AS sku,
            (SELECT m.path FROM product_images x JOIN media m ON m.id = x.media_id WHERE x.product_id = p.id ORDER BY x.position LIMIT 1) AS image';
        $page = Page::query($request, $select, $from, $params, ['name' => 'p.name', 'price' => 'a.price_from', 'quantity' => 'a.quantity', 'updatedAt' => 'p.updated_at'], 'updatedAt:desc', 12, 'p.id DESC');
        $page['items'] = array_map(fn ($row) => [
            'id' => (string) $row['id'], 'version' => $row['version'], 'name' => $row['name'], 'status' => $row['status'], 'statusLabel' => Contracts::label('products.statuses', $row['status']),
            'category' => $row['category'], 'categoryLabel' => $row['category_name'], 'brand' => $row['brand'] ?? '', 'brandLabel' => $row['brand_name'] ?? 'No brand', 'sku' => $row['sku'] ?? '', 'variantCount' => (int) $row['variants'],
            'priceFrom' => Money::number($row['price_from']), 'priceTo' => Money::number($row['price_to']), 'currency' => Contracts::get('checkout.currency'), 'promo' => self::promoState($row), 'quantity' => (int) $row['quantity'], 'stockState' => $row['state'],
            'image' => $row['image'], 'updatedAt' => Clock::iso($row['updated_at']),
        ], $page['items']);
        $counts = array_replace(['draft' => 0, 'published' => 0, 'archived' => 0], array_map(intval(...), array_column(Db::all('SELECT status, COUNT(*) AS total FROM products GROUP BY status'), 'total', 'status')));
        return $page + ['counts' => $counts];
    }

    private static function promoState(array $row): string
    {
        $today = Clock::today();
        return match (true) {
            $row['promo'] === null => 'none',
            $row['promo_from'] !== null && $today < $row['promo_from'] => 'scheduled',
            $row['promo_to'] !== null && $today > $row['promo_to'] => 'ended',
            default => 'running',
        };
    }

    public static function find(int $id): array
    {
        return Product::admin([$id])[0] ?? throw ApiError::notFound('product');
    }

    /** Short record behind search results and links. */
    public static function summary(int $id): array
    {
        $product = self::find($id);
        $prices = array_filter(array_column($product['variants'], 'price'), fn ($price) => $price !== null);
        return [
            'type' => 'product', 'id' => $product['id'], 'slug' => $product['slug'], 'name' => $product['name'], 'status' => $product['status'], 'statusLabel' => Contracts::label('products.statuses', $product['status']), 'sku' => $product['variants'][0]['sku'] ?? '',
            'variantCount' => count($product['variants']), 'quantity' => array_sum(array_map(fn ($variant) => array_sum((array) $variant['stock']), $product['variants'])), 'price' => $prices ? min($prices) : null, 'currency' => Contracts::get('checkout.currency'),
        ];
    }

    /** Names and pictures of products used in website content, in the order asked for. */
    public static function lookup(string $ids): array
    {
        return array_map(fn ($product) => ['id' => $product['id'], 'slug' => $product['slug'], 'name' => $product['name'], 'sku' => $product['variants'][0]['sku'] ?? '', 'image' => $product['images'][0]['src'] ?? null, 'status' => $product['status']], Product::admin(CatalogueService::ids($ids)));
    }

    /* ---------- Changes ---------- */

    public static function save(?int $id, array $input): array
    {
        $publish = ($input['publish'] ?? false) === true;
        $product = ProductValidator::clean($input);
        $saved = Db::transaction(function () use ($id, $input, $product, $publish) {
            $current = $id === null ? null : self::lock($id);
            if ($current) {
                ApiError::checkVersion($current, $input['version'] ?? null);
            }
            $status = $publish ? 'published' : $current['status'] ?? 'draft';
            ApiError::throwIfInvalid(ProductValidator::errors($product, $status === 'published'));
            $id = self::write($product, $status, $current);
            AuditService::log($current ? 'product.update' : 'product.create', 'product', $id, $current ? ($publish && $current['status'] !== 'published' ? 'Published the product' : 'Edited the product') : "Created the product as {$status}");
            return $id;
        });
        return self::find($saved);
    }

    private static function lock(int $id): array
    {
        return Db::one('SELECT id, version, status, slug, published_at, released_on FROM products WHERE id = ? FOR UPDATE', [$id]) ?? throw ApiError::notFound('product');
    }

    /** Writes a checked product inside the caller's transaction and returns its id. */
    private static function write(array $product, string $status, ?array $current): int
    {
        $category = Taxonomy::category($product['category']);
        $brands = array_column(Taxonomy::brands(), 'id', 'slug');
        $warranty = $product['warranty'];
        $row = [
            'name' => $product['name'], 'category_id' => $category['id'], 'subcategory_id' => $category['subcategories'][$product['subcategory']]['id'] ?? null, 'brand_id' => $brands[$product['brand']] ?? null, 'description' => $product['description'],
            'status' => $status, 'promo_from' => $product['promoFrom'] ?: null, 'promo_to' => $product['promoTo'] ?: null, 'warranty_type' => $warranty['type'], 'warranty_months' => $warranty['months'] === '' ? null : (int) $warranty['months'],
            'warranty_provider' => $warranty['provider'] ?: null, 'warranty_notes' => $warranty['notes'], 'updated_at' => Clock::now(),
        ] + self::statusDates($status, $current);
        if ($current) {
            $id = $current['id'];
            Db::update('products', $row + ['version' => $current['version'] + 1], ['id' => $id]);
            // Extra sub-categories belong to one category, so they go when it changes.
            Db::run('DELETE x FROM product_tags x JOIN categories t ON t.id = x.category_id WHERE x.product_id = ? AND t.parent_id <> ?', [$id, $category['id']]);
        } else {
            $id = Db::insert('products', $row + ['slug' => self::freeSlug($product['name'])]);
        }
        self::writeVariants($id, $product);
        self::writeSpecifications($id, $product);
        self::writeImages($id, $product['images']);
        return $id;
    }

    private static function statusDates(string $status, ?array $current): array
    {
        return $status === 'published'
            ? ['published_at' => $current['published_at'] ?? Clock::now(), 'released_on' => $current['released_on'] ?? Clock::today(), 'archived_at' => null]
            : ['archived_at' => $status === 'archived' ? Clock::now() : null];
    }

    private static function freeSlug(string $name): string
    {
        $base = substr(Text::slug($name), 0, 140) ?: 'product';
        $taken = Db::column('SELECT slug FROM products WHERE slug = ? OR slug LIKE ?', [$base, "{$base}-%"]);
        for ($slug = $base, $number = 2; in_array($slug, $taken, true); $number++) {
            $slug = "{$base}-{$number}";
        }
        return $slug;
    }

    private static function writeVariants(int $id, array $product): void
    {
        $existing = array_column(Db::all('SELECT id, sku FROM product_variants WHERE product_id = ? AND retired_at IS NULL', [$id]), 'sku', 'id');
        $stock = InventoryService::lock(array_keys($existing));
        $kept = array_filter(array_column($product['variants'], 'id'));
        if (array_diff($kept, array_keys($existing)) || count(array_unique($kept)) !== count($kept)) {
            throw ApiError::conflict();
        }
        $removed = array_diff(array_keys($existing), $kept);
        $names = Product::variantNames($removed, ' / ');
        $stranded = array_filter($removed, fn ($variant) => array_sum($stock[$variant]) > 0);
        if ($stranded) {
            $list = implode('; ', array_map(fn ($variant) => ($names[$variant] ?? $existing[$variant] ?? 'A variant') . ' still has ' . array_sum($stock[$variant]) . ' in stock', $stranded));
            throw ApiError::invalid(['axis-0-option' => "{$list}. Set the stock to zero before removing it."]);
        }
        self::checkSkus($id, $product['variants']);
        // Free every SKU first, so two variants of one product can swap theirs.
        foreach ($removed as $variant) {
            Db::update('product_variants', ['retired_at' => Clock::now(), 'retired_sku' => $existing[$variant], 'sku' => null, 'is_active' => 0], ['id' => $variant]);
        }
        Db::run('UPDATE product_variants SET sku = NULL WHERE product_id = ?', [$id]);

        Db::run('DELETE FROM product_options WHERE product_id = ?', [$id]);
        $values = [];
        foreach ($product['axes'] as $position => $axis) {
            $option = Db::insert('product_options', ['product_id' => $id, 'axis' => $axis['key'], 'position' => $position]);
            foreach ($axis['options'] as $order => $label) {
                $values[$axis['key']][$label] = Db::insert('product_option_values', ['option_id' => $option, 'label' => $label, 'position' => $order]);
            }
        }
        foreach ($product['variants'] as $position => $variant) {
            $row = ['sku' => $variant['sku'] ?: null, 'price' => $variant['price'], 'promo_price' => $variant['promoPrice'], 'reorder_level' => $variant['reorderLevel'], 'is_active' => $variant['active'], 'position' => $position];
            $variantId = $variant['id'];
            try {
                if ($variantId === null) {
                    $variantId = Db::insert('product_variants', $row + ['product_id' => $id]);
                } else {
                    Db::update('product_variants', $row, ['id' => $variantId]);
                }
            } catch (\PDOException $error) {
                throw Db::isDuplicate($error) ? ApiError::invalid(["variant-{$position}-sku" => "{$variant['sku']} is already used by another product."], 'A SKU is already in use.') : $error;
            }
            foreach ($variant['options'] as $axis => $label) {
                Db::insert('variant_option_values', ['variant_id' => $variantId, 'option_value_id' => $values[$axis][$label]]);
            }
        }
    }

    private static function checkSkus(int $productId, array $variants): void
    {
        $skus = array_values(array_filter(array_column($variants, 'sku')));
        $taken = $skus ? array_column(Db::all('SELECT v.sku, p.name FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.product_id <> ? AND v.sku IN (' . Db::marks($skus) . ')', [$productId, ...$skus]), 'name', 'sku') : [];
        $fields = [];
        foreach ($variants as $index => $variant) {
            if (isset($taken[$variant['sku']])) {
                $fields["variant-{$index}-sku"] = "{$variant['sku']} is already used by “{$taken[$variant['sku']]}”.";
            }
        }
        ApiError::throwIfInvalid($fields, 'A SKU is already in use.');
    }

    private static function writeSpecifications(int $id, array $product): void
    {
        Db::run('DELETE FROM product_specifications WHERE product_id = ?', [$id]);
        foreach (ProductValidator::specFields(Taxonomy::category($product['category'])['template'], $product['subcategory']) as $field) {
            $value = $product[$field['store']][$field['key']] ?? '';
            if ($value !== '') {
                Db::insert('product_specifications', ['product_id' => $id, 'kind' => $field['store'] === 'specs' ? 'facet' : 'detail', 'spec_key' => $field['key'], 'value' => $value]);
            }
        }
    }

    private static function writeImages(int $id, array $images): void
    {
        $ids = array_column($images, 'id');
        $known = array_filter($ids) ? Db::column('SELECT id FROM media WHERE id IN (' . Db::marks(array_filter($ids)) . ') FOR UPDATE', array_values(array_filter($ids))) : [];
        if (array_diff($ids, $known) || count(array_unique($ids)) !== count($ids)) {
            throw ApiError::invalid(['images' => 'One of the images is no longer available. Remove it and add it again.']);
        }
        Db::run('DELETE FROM product_images WHERE product_id = ?', [$id]);
        foreach ($images as $position => $image) {
            Db::insert('product_images', ['product_id' => $id, 'media_id' => $image['id'], 'alt' => $image['alt'], 'position' => $position]);
        }
    }

    public static function setStatus(int $id, array $input): array
    {
        $status = $input['status'] ?? null;
        if (!Contracts::option('products.statuses', $status)) {
            throw ApiError::invalid(['status' => 'Choose a status.']);
        }
        Db::transaction(function () use ($id, $status, $input) {
            $current = self::lock($id);
            ApiError::checkVersion($current, $input['version'] ?? null);
            if ($status === 'published') {
                ApiError::throwIfInvalid(ProductValidator::errors(ProductValidator::clean(self::plain(self::find($id))), true), 'This product is not ready to publish. Open it and complete the required fields.');
            }
            Db::update('products', ['status' => $status, 'version' => $current['version'] + 1, 'updated_at' => Clock::now()] + self::statusDates($status, $current), ['id' => $id]);
            AuditService::log("product.{$status}", 'product', $id, 'Changed the status to ' . mb_strtolower(Contracts::label('products.statuses', $status)));
        });
        return self::find($id);
    }

    /** A draft copy without SKUs, promotional prices or stock. */
    public static function duplicate(int $id): array
    {
        $source = self::plain(self::find($id));
        $copy = ['name' => mb_substr("{$source['name']} (copy)", 0, 120), 'promoFrom' => '', 'promoTo' => '', 'variants' => array_map(fn ($variant) => ['id' => null, 'sku' => '', 'promoPrice' => null] + $variant, $source['variants'])] + $source;
        $saved = Db::transaction(function () use ($copy, $source) {
            $id = self::write(ProductValidator::clean($copy), 'draft', null);
            AuditService::log('product.duplicate', 'product', $id, "Copied from “{$source['name']}”");
            return $id;
        });
        return self::find($saved);
    }

    /** The record as a decoded request: objects become arrays. */
    private static function plain(array $product): array
    {
        return json_decode(json_encode($product), true);
    }

    /* ---------- CSV ---------- */

    public static function export(Request $request): array
    {
        [$from, $params] = self::filter($request);
        $rows = [];
        foreach (array_chunk(Db::column("SELECT p.id {$from} ORDER BY p.id", $params), 500) as $ids) {
            foreach (Product::admin($ids) as $product) {
                foreach ($product['variants'] as $variant) {
                    $rows[] = [
                        'sku' => $variant['sku'], 'product_name' => $product['name'], 'option' => implode(' / ', (array) $variant['options']), 'category' => $product['category'], 'subcategory' => $product['subcategory'], 'brand' => $product['brand'], 'status' => $product['status'],
                        'regular_price' => $variant['price'] ?? '', 'promo_price' => $variant['promoPrice'] ?? '', 'low_stock_level' => $variant['reorderLevel'], 'stock' => array_sum((array) $variant['stock']),
                    ];
                }
            }
        }
        return $rows;
    }

    /** Reads an import file and says what each row would do. Nothing is changed. */
    public static function checkImport(mixed $source): array
    {
        $fail = fn (string $message) => ['error' => $message, 'rows' => []];
        $limits = Contracts::get('products.importLimits');
        if (!is_string($source) || strlen($source) > $limits['maxBytes']) {
            return $fail('Choose a CSV file up to 2 MB.');
        }
        $source = mb_scrub(preg_replace('/^\xEF\xBB\xBF/', '', $source));
        if (substr_count($source, '"') % 2 !== 0) {
            return $fail('A quoted value is never closed. Export the file again and retry.');
        }
        $stream = fopen('php://temp', 'r+');
        fwrite($stream, $source);
        rewind($stream);
        $table = [];
        while (($cells = fgetcsv($stream, null, ',', '"', '')) !== false) {
            if (array_filter($cells, fn ($cell) => trim((string) $cell) !== '')) {
                $table[] = array_map(fn ($cell) => trim((string) $cell), $cells);
            }
        }
        fclose($stream);
        $count = count($table) - 1;
        if ($count < 1) {
            return $fail('The file has no product rows. Start from the template.');
        }
        $header = array_map(strtolower(...), $table[0]);
        if ($missing = array_diff(['sku', 'product_name', 'regular_price'], $header)) {
            return $fail('The first row must name the columns. Missing: ' . implode(', ', $missing) . '.');
        }
        if ($count > $limits['maxRows']) {
            return $fail("The file has {$count} rows. Import up to {$limits['maxRows']} at a time.");
        }
        $skus = array_flip(Db::column('SELECT sku FROM product_variants WHERE sku IS NOT NULL'));
        $brands = array_column(Taxonomy::brands(), 'slug');
        $seen = [];
        $rows = [];
        foreach (array_slice($table, 1) as $index => $cells) {
            $values = [];
            foreach (Contracts::get('products.csvColumns') as $column) {
                $at = array_search($column, $header, true);
                // Our export puts an apostrophe before cells that a spreadsheet would run as a formula.
                $values[$column] = preg_replace("/^'(?=[=+\\-@\\t\\r])/", '', $at === false ? '' : $cells[$at] ?? '');
            }
            $price = Money::parse($values['regular_price']);
            $promo = Money::parse($values['promo_price']);
            $cents = is_string($price) ? Money::cents($price) : 0;
            $exists = isset($skus[$values['sku']]);
            $length = mb_strlen($values['product_name']);
            $category = Taxonomy::category($values['category']);
            $problems = array_values(array_filter([
                !preg_match(ProductValidator::SKU, $values['sku']) ? 'SKU must be 3 to 40 capital letters, numbers and hyphens.' : (isset($seen[$values['sku']]) ? 'This SKU appears more than once in the file.' : null),
                $length < 3 || $length > 120 ? 'Product name must have 3 to 120 characters.' : null,
                $cents <= 0 ? 'Regular price must be a number above zero.' : null,
                $promo !== null && ($promo === false || Money::cents($promo) <= 0 || Money::cents($promo) >= $cents) ? 'Promotional price must be below the regular price.' : null,
                $values['low_stock_level'] !== '' && !preg_match('/^\d{1,6}$/D', $values['low_stock_level']) ? 'Low-stock level must be a whole number.' : null,
                !$exists && !$category ? 'New products need a category from the template list.' : null,
                !$exists && $category && $values['subcategory'] !== '' && !isset($category['subcategories'][$values['subcategory']]) ? 'Sub-category does not belong to this category.' : null,
                !$exists && $values['brand'] !== '' && !in_array($values['brand'], $brands, true) ? 'Brand is not in the brand list.' : null,
            ]));
            $seen[$values['sku']] = true;
            $rows[] = ['line' => $index + 2, 'action' => $problems ? 'skip' : ($exists ? 'update' : 'create'), 'values' => $values + ['price' => is_string($price) ? Money::number($price) : null, 'promo' => is_string($promo) ? Money::number($promo) : null], 'problems' => $problems];
        }
        return ['error' => null, 'rows' => $rows];
    }

    /** Checks the file again, then applies the rows without problems: all of them or none. */
    public static function import(mixed $source): array
    {
        return Db::transaction(function () use ($source) {
            ['error' => $error, 'rows' => $rows] = self::checkImport($source);
            if ($error) {
                throw ApiError::invalid([], $error);
            }
            $result = ['updated' => 0, 'created' => 0, 'skipped' => 0];
            foreach ($rows as ['action' => $action, 'values' => $values]) {
                $level = $values['low_stock_level'] === '' ? null : (int) $values['low_stock_level'];
                if ($action === 'update') {
                    $variant = Db::one('SELECT id, product_id FROM product_variants WHERE sku = ? FOR UPDATE', [$values['sku']]);
                    Db::update('product_variants', ['price' => Money::parse($values['price']), 'promo_price' => Money::parse($values['promo'])] + ($level === null ? [] : ['reorder_level' => $level]), ['id' => $variant['id']]);
                    Db::run('UPDATE products SET name = ?, version = version + 1, updated_at = ? WHERE id = ?', [Text::line($values['product_name']), Clock::now(), $variant['product_id']]);
                    $result['updated']++;
                } elseif ($action === 'create') {
                    self::write(ProductValidator::clean(['name' => $values['product_name'], 'category' => $values['category'], 'subcategory' => $values['subcategory'], 'brand' => $values['brand'], 'variants' => [['sku' => $values['sku'], 'price' => $values['price'], 'promoPrice' => $values['promo'], 'reorderLevel' => $level ?? 5]]]), 'draft', null);
                    $result['created']++;
                } else {
                    $result['skipped']++;
                }
            }
            AuditService::log('product.import', 'product', 'csv', "Imported a file: {$result['updated']} updated, {$result['created']} drafts created, {$result['skipped']} skipped");
            return $result;
        });
    }
}
