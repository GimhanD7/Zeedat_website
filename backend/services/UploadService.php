<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Utils\ApiError;
use Zeedat\Utils\Env;
use Zeedat\Utils\Text;

/**
 * Checks and stores uploaded images. The name and type sent by the browser
 * are never used: the type is read from the file, the name is random and the
 * extension follows from the type. Nothing else than JPG, PNG and WebP is kept.
 */
final class UploadService
{
    private const EXTENSIONS = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    private const MAX_PIXELS = 40000000;

    /** One or several files of a form field, as a plain list. */
    public static function files(array $files, string $field): array
    {
        $entry = $files[$field] ?? null;
        if (!$entry) {
            return [];
        }
        if (!is_array($entry['name'])) {
            return $entry['error'] === UPLOAD_ERR_NO_FILE ? [] : [$entry];
        }
        $list = [];
        foreach ($entry['name'] as $index => $name) {
            if (is_string($name) && $entry['error'][$index] !== UPLOAD_ERR_NO_FILE) {
                $list[] = ['name' => $name, 'tmp_name' => $entry['tmp_name'][$index], 'error' => $entry['error'][$index], 'size' => $entry['size'][$index]];
            }
        }
        return $list;
    }

    /** Throws when the file is not an image that may be stored. Returns { path, mime, extension, width, height, bytes, name }. */
    public static function checkImage(array $file, int $maxBytes, string $field = 'file'): array
    {
        $megabytes = intdiv($maxBytes, 1024 * 1024);
        $refuse = fn (string $message) => ApiError::invalid([$field => $message], $message);
        if (in_array($file['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) || $file['size'] > $maxBytes) {
            throw $refuse("This file is larger than {$megabytes} MB.");
        }
        if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
            throw $refuse('The file did not arrive completely. Try again.');
        }
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        $size = isset(self::EXTENSIONS[$mime]) ? self::dimensions($file['tmp_name']) : null;
        if (!$size || $size['mime'] !== $mime) {
            throw $refuse('This file is not a JPG, PNG or WebP image.');
        }
        if ($size[0] < 1 || $size[1] < 1 || $size[0] * $size[1] > self::MAX_PIXELS) {
            throw $refuse('This image has too many pixels. Use one up to 40 megapixels.');
        }
        return ['path' => $file['tmp_name'], 'mime' => $mime, 'extension' => self::EXTENSIONS[$mime], 'width' => $size[0], 'height' => $size[1], 'bytes' => filesize($file['tmp_name']), 'name' => mb_substr(Text::line(basename(str_replace('\\', '/', $file['name']))), 0, 160) ?: 'image'];
    }

    private static function dimensions(string $path): ?array
    {
        try {
            return getimagesize($path) ?: null;
        } catch (\ErrorException) {
            return null; // damaged file
        }
    }

    /** Moves a checked image to a folder and returns its new name. */
    public static function store(array $image, string $folder): string
    {
        if (!is_dir($folder) && !mkdir($folder, 0755, true) && !is_dir($folder)) {
            throw new \RuntimeException('The upload folder cannot be created.');
        }
        $name = bin2hex(random_bytes(16)) . ".{$image['extension']}";
        if (!move_uploaded_file($image['path'], "{$folder}/{$name}")) {
            throw new \RuntimeException('An upload could not be stored.');
        }
        chmod("{$folder}/{$name}", 0644);
        return $name;
    }

    /** Public images (products and website). The web server serves this folder at /media and never runs anything in it. */
    public static function mediaFolder(): string
    {
        // On the server "backend" is inside the website's folder, next to its public "media" folder.
        $hosted = dirname(__DIR__, 2) . '/media';
        return rtrim(Env::get('MEDIA_PATH', is_file("{$hosted}/.htaccess") ? $hosted : dirname(__DIR__) . '/public/media'), '/\\');
    }
}
