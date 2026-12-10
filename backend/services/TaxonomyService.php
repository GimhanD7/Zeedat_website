<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Models\Taxonomy;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Text;

/** Categories, sub-categories and brands for staff. Slugs never change after creation, so links keep working. */
final class TaxonomyService
{
    public static function options(): array
    {
        $inCategory = array_column(Db::all('SELECT category_id, COUNT(*) AS total FROM products GROUP BY category_id'), 'total', 'category_id');
        $inBrand = array_column(Db::all('SELECT brand_id, COUNT(*) AS total FROM products WHERE brand_id IS NOT NULL GROUP BY brand_id'), 'total', 'brand_id');
        return [
            'categories' => array_map(fn ($item) => self::categoryView($item) + ['productCount' => (int) ($inCategory[$item['id']] ?? 0)], array_values(Taxonomy::categories())),
            'brands' => array_map(fn ($item) => ['slug' => $item['slug'], 'name' => $item['name'], 'visible' => $item['visible'], 'productCount' => (int) ($inBrand[$item['id']] ?? 0)], Taxonomy::brands()),
        ];
    }

    private static function categoryView(array $item): array
    {
        return [
            'slug' => $item['slug'], 'label' => $item['label'], 'template' => $item['template'], 'visible' => $item['visible'],
            'subcategories' => array_map(fn ($sub) => ['slug' => $sub['slug'], 'label' => $sub['label'], 'visible' => $sub['visible']], array_values($item['subcategories'])),
        ];
    }

    private static function checkName(string $field, string $name, string $sql, array $params): array
    {
        if (mb_strlen($name) < 2 || mb_strlen($name) > 60) {
            return [$field => 'Enter a name with 2 to 60 characters.'];
        }
        return Db::value($sql, $params) !== null ? [$field => "“{$name}” already exists."] : [];
    }

    private static function freeSlug(string $base, array $taken): string
    {
        for ($slug = $base, $number = 2; in_array($slug, $taken, true); $number++) {
            $slug = "{$base}-{$number}";
        }
        return $slug;
    }

    public static function saveCategory(?string $slug, array $input): array
    {
        $result = Db::transaction(function () use ($slug, $input) {
            $current = $slug === null ? null : Db::one('SELECT id, slug FROM categories WHERE slug = ? AND parent_id IS NULL FOR UPDATE', [$slug]) ?? throw ApiError::notFound('category');
            $name = Text::line($input['label'] ?? '');
            $template = Text::clean($input['template'] ?? '');
            $errors = self::checkName('label', $name, 'SELECT 1 FROM categories WHERE parent_id IS NULL AND name = ? AND id <> ?', [$name, $current['id'] ?? 0]);
            if (!isset(Contracts::get('catalogue.specTemplates')[$template])) {
                $errors['template'] = 'Choose which specification form its products use.';
            }
            ApiError::throwIfInvalid($errors);
            $isNew = $current === null;
            $row = ['name' => $name, 'spec_template' => $template, 'is_visible' => ($input['visible'] ?? true) !== false];
            if ($current) {
                Db::update('categories', $row, ['id' => $current['id']]);
            } else {
                $slug = self::freeSlug(Text::slug($name) ?: 'category', Db::column('SELECT slug FROM categories WHERE parent_id IS NULL'));
                $current = ['id' => Db::insert('categories', $row + ['slug' => $slug, 'path' => $slug, 'position' => 1 + (int) Db::value('SELECT MAX(position) FROM categories WHERE parent_id IS NULL')]), 'slug' => $slug];
            }
            self::saveSubcategories($current, is_array($input['subcategories'] ?? null) ? $input['subcategories'] : []);
            AuditService::log('category.save', 'category', $current['slug'], ($isNew ? 'Added' : 'Edited') . " “{$name}”");
            return $current['slug'];
        });
        Taxonomy::forget();
        return self::categoryView(Taxonomy::category($result));
    }

    private static function saveSubcategories(array $parent, array $input): void
    {
        $saved = array_column(Db::all('SELECT id, slug, name FROM categories WHERE parent_id = ? FOR UPDATE', [$parent['id']]), null, 'slug');
        $position = 0;
        $kept = [];
        foreach (array_slice($input, 0, 60) as $item) {
            $label = Text::line($item['label'] ?? '');
            if ($label === '') {
                continue;
            }
            if (mb_strlen($label) > 60) {
                throw ApiError::invalid(['subcategories' => 'Use 60 characters or fewer for each sub-category.']);
            }
            $slug = Text::clean($item['slug'] ?? '');
            if (isset($saved[$slug]) && !in_array($slug, $kept, true)) {
                Db::update('categories', ['name' => $label, 'position' => $position], ['id' => $saved[$slug]['id']]);
            } else {
                $slug = self::freeSlug(Text::slug($label) ?: 'sub-category', [...array_keys($saved), ...$kept]);
                Db::insert('categories', ['parent_id' => $parent['id'], 'path' => "{$parent['slug']}/{$slug}", 'slug' => $slug, 'name' => $label, 'position' => $position]);
            }
            $kept[] = $slug;
            $position++;
        }
        $removed = array_diff_key($saved, array_flip($kept));
        $used = array_filter($removed, fn ($item) => Db::value('SELECT 1 FROM products WHERE subcategory_id = ? LIMIT 1', [$item['id']]) !== null);
        if ($used) {
            throw ApiError::invalid(['subcategories' => implode(', ', array_column($used, 'name')) . ' still has products. Move them first.']);
        }
        foreach ($removed as $item) {
            Db::run('DELETE FROM categories WHERE id = ?', [$item['id']]);
        }
    }

    public static function saveBrand(?string $slug, array $input): array
    {
        return Db::transaction(function () use ($slug, $input) {
            $current = $slug === null ? null : Db::one('SELECT id, slug FROM brands WHERE slug = ? FOR UPDATE', [$slug]) ?? throw ApiError::notFound('brand');
            $name = Text::line($input['name'] ?? '');
            ApiError::throwIfInvalid(self::checkName('name', $name, 'SELECT 1 FROM brands WHERE name = ? AND id <> ?', [$name, $current['id'] ?? 0]));
            $row = ['name' => $name, 'is_visible' => ($input['visible'] ?? true) !== false];
            $saved = $current['slug'] ?? self::freeSlug(Text::slug($name) ?: 'brand', Db::column('SELECT slug FROM brands'));
            if ($current) {
                Db::update('brands', $row, ['id' => $current['id']]);
            } else {
                Db::insert('brands', $row + ['slug' => $saved]);
            }
            AuditService::log('brand.save', 'brand', $saved, ($current ? 'Edited' : 'Added') . " “{$name}”");
            return ['slug' => $saved, 'name' => $name, 'visible' => $row['is_visible']];
        });
    }

    /** @param 'category'|'brand' $kind */
    public static function delete(string $kind, string $slug): void
    {
        Db::transaction(function () use ($kind, $slug) {
            $row = ($kind === 'category' ? Db::one('SELECT id, name FROM categories WHERE slug = ? AND parent_id IS NULL FOR UPDATE', [$slug]) : Db::one('SELECT id, name FROM brands WHERE slug = ? FOR UPDATE', [$slug])) ?? throw ApiError::notFound($kind);
            if (Db::value("SELECT 1 FROM products WHERE {$kind}_id = ? LIMIT 1", [$row['id']]) !== null) {
                throw ApiError::invalid([], "This {$kind} still has products. Hide it instead, or move its products first.");
            }
            if ($kind === 'category') {
                Db::run('DELETE FROM categories WHERE parent_id = ?', [$row['id']]);
                Db::run('DELETE FROM categories WHERE id = ?', [$row['id']]);
            } else {
                Db::run('DELETE FROM brands WHERE id = ?', [$row['id']]);
            }
            AuditService::log("{$kind}.delete", $kind, $slug, "Deleted “{$row['name']}”");
        });
    }

    public static function moveCategory(string $slug, mixed $step): void
    {
        if (!in_array($step, [1, -1], true)) {
            throw ApiError::invalid([], 'Choose a direction.');
        }
        Db::transaction(function () use ($slug, $step) {
            $ids = array_column(Db::all('SELECT id, slug FROM categories WHERE parent_id IS NULL ORDER BY position, id FOR UPDATE'), 'id', 'slug');
            $order = array_keys($ids);
            $index = array_search($slug, $order, true);
            if ($index === false) {
                throw ApiError::notFound('category');
            }
            if (!isset($order[$index + $step])) {
                return;
            }
            [$order[$index], $order[$index + $step]] = [$order[$index + $step], $order[$index]];
            foreach ($order as $position => $item) {
                Db::update('categories', ['position' => $position], ['id' => $ids[$item]]);
            }
            AuditService::log('category.reorder', 'category', $slug, 'Moved to position ' . ($index + $step + 1));
        });
    }
}
