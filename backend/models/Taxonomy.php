<?php
declare(strict_types=1);

namespace Zeedat\Models;

use Zeedat\Utils\Db;

/** Categories, sub-categories and brands. Read once per request. */
final class Taxonomy
{
    private static ?array $categories = null;

    /**
     * Main categories in order:
     * [slug => { id, slug, label, template, visible, subcategories: [slug => { id, slug, label, group, visible }] }]
     */
    public static function categories(): array
    {
        if (self::$categories === null) {
            $rows = Db::all('SELECT id, parent_id, slug, name, group_label, spec_template, is_visible FROM categories ORDER BY position, id');
            $byId = [];
            foreach ($rows as $row) {
                if ($row['parent_id'] === null) {
                    $byId[$row['id']] = ['id' => $row['id'], 'slug' => $row['slug'], 'label' => $row['name'], 'template' => $row['spec_template'], 'visible' => (bool) $row['is_visible'], 'subcategories' => []];
                }
            }
            foreach ($rows as $row) {
                if (isset($byId[$row['parent_id']])) {
                    $byId[$row['parent_id']]['subcategories'][$row['slug']] = ['id' => $row['id'], 'slug' => $row['slug'], 'label' => $row['name'], 'group' => $row['group_label'], 'visible' => (bool) $row['is_visible']];
                }
            }
            self::$categories = array_column($byId, null, 'slug');
        }
        return self::$categories;
    }

    /** After a change to the category list. */
    public static function forget(): void
    {
        self::$categories = null;
    }

    public static function category(?string $slug): ?array
    {
        return self::categories()[$slug ?? ''] ?? null;
    }

    public static function subcategory(?string $category, ?string $slug): ?array
    {
        return self::category($category)['subcategories'][$slug ?? ''] ?? null;
    }

    /** What the store shows: visible categories with their menu groups. */
    public static function publicCategories(): array
    {
        $list = [];
        foreach (self::categories() as $category) {
            if (!$category['visible']) {
                continue;
            }
            $groups = [];
            foreach ($category['subcategories'] as $item) {
                if ($item['visible']) {
                    $title = $item['group'] ?? 'More';
                    $groups[$title] ??= ['title' => $title, 'links' => []];
                    $groups[$title]['links'][] = ['slug' => $item['slug'], 'label' => $item['label']];
                }
            }
            $list[] = ['slug' => $category['slug'], 'label' => $category['label'], 'template' => $category['template'], 'groups' => array_values($groups)];
        }
        return $list;
    }

    /** @return list<array{id: int, slug: string, name: string, visible: bool}> A to Z */
    public static function brands(): array
    {
        return array_map(fn ($row) => ['id' => $row['id'], 'slug' => $row['slug'], 'name' => $row['name'], 'visible' => (bool) $row['is_visible']], Db::all('SELECT id, slug, name, is_visible FROM brands ORDER BY name'));
    }

    /** Visible brands with the number of products in the store. */
    public static function publicBrands(): array
    {
        $rows = Db::all(
            'SELECT b.slug, b.name, COUNT(c.id) AS products FROM brands b LEFT JOIN products p ON p.brand_id = b.id AND p.status = \'published\' LEFT JOIN categories c ON c.id = p.category_id AND c.is_visible = 1
             WHERE b.is_visible = 1 GROUP BY b.id, b.slug, b.name ORDER BY b.name'
        );
        return array_map(fn ($row) => ['slug' => $row['slug'], 'name' => $row['name'], 'productCount' => (int) $row['products']], $rows);
    }
}
