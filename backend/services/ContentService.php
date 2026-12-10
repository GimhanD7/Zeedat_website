<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Models\Setting;
use Zeedat\Models\Taxonomy;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Validation\ContentValidator;

/**
 * Website documents with a published and a draft version. Four of them live
 * in settings (content.*). The homepage has one row per section. Without a
 * published version the website uses its built-in text.
 */
final class ContentService
{
    /** Everything the website needs to start: content, running campaigns, menus and checkout choices. */
    public static function site(): array
    {
        $documents = [];
        foreach (self::rows() as $key => $row) {
            $documents[$key] = self::published($key, $row);
        }
        return [
            'documents' => $documents, 'campaigns' => PromotionService::running(), 'categories' => Taxonomy::publicCategories(), 'brands' => Taxonomy::publicBrands(),
            'checkout' => CheckoutService::config(), 'isSample' => Setting::isSample(),
        ];
    }

    /** @return array<string, array> settings rows by document key */
    private static function rows(bool $lock = false): array
    {
        $rows = Db::all("SELECT s.*, TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS updated_name, TRIM(CONCAT(p.first_name, ' ', p.last_name)) AS published_name FROM settings s LEFT JOIN users u ON u.id = s.updated_by LEFT JOIN users p ON p.id = s.published_by WHERE s.name LIKE 'content.%'" . ($lock ? ' FOR UPDATE' : ''));
        $byKey = array_column($rows, null, 'name');
        $sorted = [];
        foreach (array_keys(Contracts::get('content.documents')) as $key) {
            $sorted[$key] = $byKey["content.{$key}"];
        }
        return $sorted;
    }

    private static function homepage(string $stage): array
    {
        return ['sections' => array_map(fn ($row) => ['id' => $row['section_key'], 'type' => $row['type'], 'enabled' => (bool) $row['is_enabled']] + ($row['tone'] === null ? [] : ['tone' => $row['tone']]) + ['props' => json_decode($row['content'], true)],
            Db::all('SELECT * FROM homepage_sections WHERE stage = ? ORDER BY position', [$stage]))];
    }

    private static function published(string $key, array $row): array
    {
        $stored = $key === 'homepage' ? self::homepage('published') : json_decode((string) $row['value'], true);
        $content = $stored && ($key !== 'homepage' || $stored['sections']) ? $stored : Contracts::get("content.builtIn.{$key}");
        return ContentValidator::cleanDocument($key, $content); // fields added since it was stored get their empty value
    }

    private static function draft(string $key, array $row): ?array
    {
        if ($row['draft'] === null) {
            return null;
        }
        return ContentValidator::cleanDocument($key, $key === 'homepage' ? self::homepage('draft') : json_decode($row['draft'], true));
    }

    private static function view(string $key, array $row): array
    {
        $published = self::published($key, $row);
        $draft = self::draft($key, $row) ?? $published;
        return [
            'key' => $key, 'label' => Contracts::get("content.documents.{$key}.label"), 'version' => $row['version'], 'draft' => $draft, 'published' => $published, 'hasChanges' => $draft !== $published,
            'updatedAt' => Clock::iso($row['updated_at']), 'updatedBy' => $row['updated_name'] ?: 'Setup', 'publishedAt' => Clock::iso($row['published_at']), 'publishedBy' => $row['published_name'] ?: null,
        ];
    }

    public static function list(): array
    {
        $list = [];
        foreach (self::rows() as $key => $row) {
            $list[] = array_diff_key(self::view($key, $row), ['draft' => 1, 'published' => 1]);
        }
        return $list;
    }

    public static function find(string $key): array
    {
        return self::view($key, self::rows()[$key] ?? throw ApiError::notFound('content'));
    }

    /** A draft may be unfinished, so only publishing checks the required fields. */
    public static function save(string $key, array $input): array
    {
        return self::change($key, $input, 'content.save', 'Saved a draft', function () use ($key, $input) {
            if (!is_array($input['content'] ?? null)) {
                throw ApiError::invalid([], 'There is nothing to save.');
            }
            $content = ContentValidator::cleanDocument($key, $input['content']);
            if ($key === 'homepage') {
                $ids = array_column($content['sections'], 'id');
                if (count(array_unique($ids)) !== count($ids) || array_filter($ids, fn ($id) => !preg_match('/^[a-z0-9-]{1,60}$/D', $id))) {
                    throw ApiError::invalid(['sections' => 'Two sections have the same name. Remove one and add it again.']);
                }
                self::writeHomepage('draft', $content['sections']);
            }
            return ['draft' => $key === 'homepage' ? 'true' : json_encode($content, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)] + self::stamp('updated');
        });
    }

    public static function publish(string $key, array $input): array
    {
        return self::change($key, $input, 'content.publish', 'Published the changes', function (array $row) use ($key) {
            $draft = self::draft($key, $row) ?? self::published($key, $row);
            ApiError::throwIfInvalid(ContentValidator::documentErrors($key, $draft), 'Complete the highlighted fields before you publish.');
            if ($key === 'homepage') {
                self::writeHomepage('published', $draft['sections']);
                self::writeHomepage('draft', []);
                return ['draft' => null] + self::stamp('published');
            }
            return ['value' => json_encode($draft, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 'draft' => null] + self::stamp('published');
        });
    }

    public static function discard(string $key, array $input): array
    {
        return self::change($key, $input, 'content.discard', 'Discarded the draft', function () use ($key) {
            if ($key === 'homepage') {
                self::writeHomepage('draft', []);
            }
            return ['draft' => null] + self::stamp('updated');
        });
    }

    /** Version check, the change, the audit entry: one transaction. $work returns the settings columns to write. */
    private static function change(string $key, array $input, string $action, string $summary, callable $work): array
    {
        Db::transaction(function () use ($key, $input, $action, $summary, $work) {
            $row = self::rows(true)[$key] ?? throw ApiError::notFound('content');
            ApiError::checkVersion($row, $input['version'] ?? null);
            Db::update('settings', $work($row) + ['version' => $row['version'] + 1], ['name' => "content.{$key}"]);
            AuditService::log($action, 'content', $key, $summary);
        });
        return self::find($key);
    }

    private static function stamp(string $what): array
    {
        return ["{$what}_by" => Auth::staff()['id'], "{$what}_at" => Clock::now()];
    }

    private static function writeHomepage(string $stage, array $sections): void
    {
        Db::run('DELETE FROM homepage_sections WHERE stage = ?', [$stage]);
        foreach ($sections as $position => $section) {
            Db::insert('homepage_sections', ['stage' => $stage, 'position' => $position, 'section_key' => $section['id'], 'type' => $section['type'], 'tone' => isset($section['tone']) ? mb_substr($section['tone'], 0, 10) : null, 'is_enabled' => $section['enabled'], 'content' => json_encode($section['props'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        }
    }

    /** Names of the documents that show an image, as a draft or published. */
    public static function usingImage(string $path): array
    {
        $names = [];
        foreach (self::rows() as $key => $row) {
            if (self::holds([self::published($key, $row), self::draft($key, $row)], $path)) {
                $names[] = Contracts::get("content.documents.{$key}.label");
            }
        }
        return $names;
    }

    /** True when an image address appears anywhere in a value. */
    public static function holds(mixed $value, string $path): bool
    {
        if (!is_array($value)) {
            return false;
        }
        foreach ($value as $key => $item) {
            if (($key === 'src' && $item === $path) || self::holds($item, $path)) {
                return true;
            }
        }
        return false;
    }
}
