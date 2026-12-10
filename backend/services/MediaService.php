<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Page;
use Zeedat\Utils\Request;
use Zeedat\Utils\Text;

/** The media library: public images for products and website content. */
final class MediaService
{
    private static function view(array $row): array
    {
        return [
            'id' => (string) $row['id'], 'src' => $row['path'], 'name' => $row['original_name'], 'alt' => $row['alt'], 'width' => $row['width'], 'height' => $row['height'], 'bytes' => $row['bytes'], 'type' => $row['mime_type'], 'createdAt' => Clock::iso($row['created_at']),
            'usedIn' => self::places($row),
        ];
    }

    private static function places(array $row): array
    {
        return [
            ...ContentService::usingImage($row['path']), ...PromotionService::usingImage($row['path']),
            ...Db::column('SELECT p.name FROM product_images x JOIN products p ON p.id = x.product_id WHERE x.media_id = ? ORDER BY p.name LIMIT 3', [$row['id']]),
        ];
    }

    public static function list(Request $request): array
    {
        $where = ['1 = 1'];
        $params = [];
        Page::search($request->queryText('q'), ['original_name', 'alt'], $where, $params);
        $page = Page::query($request, '*', 'FROM media WHERE ' . implode(' AND ', $where), $params, ['createdAt' => 'created_at'], 'createdAt:desc', 12, 'id DESC');
        $page['items'] = array_map(self::view(...), $page['items']);
        return $page;
    }

    private static function find(int $id, bool $lock = false): array
    {
        return Db::one('SELECT * FROM media WHERE id = ?' . ($lock ? ' FOR UPDATE' : ''), [$id]) ?? throw ApiError::notFound('image');
    }

    public static function upload(Request $request): array
    {
        $file = UploadService::files($request->files, 'file')[0] ?? throw ApiError::invalid(['file' => 'Choose an image.']);
        $image = UploadService::checkImage($file, Contracts::get('content.media.maxBytes'));
        $name = UploadService::store($image, UploadService::mediaFolder());
        try {
            $id = Db::transaction(function () use ($image, $name, $request) {
                $id = Db::insert('media', [
                    'path' => "/media/{$name}", 'original_name' => $image['name'], 'alt' => mb_substr(Text::line($request->input('alt')), 0, 160), 'mime_type' => $image['mime'], 'width' => $image['width'], 'height' => $image['height'], 'bytes' => $image['bytes'],
                    'uploaded_by' => Auth::staff()['id'], 'created_at' => Clock::now(),
                ]);
                AuditService::log('media.upload', 'media', $id, "Added “{$image['name']}”");
                return $id;
            });
        } catch (\Throwable $error) {
            unlink(UploadService::mediaFolder() . "/{$name}");
            throw $error;
        }
        return self::view(self::find($id));
    }

    public static function update(int $id, array $input): array
    {
        $alt = Text::line($input['alt'] ?? '');
        if ($alt === '' || mb_strlen($alt) > 160) {
            throw ApiError::invalid(['alt' => 'Describe the image in 160 characters or fewer.']);
        }
        Db::transaction(function () use ($id, $alt) {
            $row = self::find($id, true);
            Db::update('media', ['alt' => $alt], ['id' => $id]);
            AuditService::log('media.update', 'media', $id, "Changed the description of “{$row['original_name']}”");
        });
        return self::view(self::find($id));
    }

    public static function delete(int $id): void
    {
        $row = Db::transaction(function () use ($id) {
            $row = self::find($id, true);
            if ($places = self::places($row)) {
                throw ApiError::refused('This image is used in: ' . implode(', ', $places) . '. Replace it there first.', 'in-use');
            }
            Db::run('DELETE FROM media WHERE id = ?', [$id]);
            AuditService::log('media.delete', 'media', $id, "Deleted “{$row['original_name']}”");
            return $row;
        });
        // Only uploaded files are removed. The images that ship with the website stay.
        $file = UploadService::mediaFolder() . '/' . basename($row['path']);
        if (str_starts_with($row['path'], '/media/') && is_file($file)) {
            unlink($file);
        }
    }
}
