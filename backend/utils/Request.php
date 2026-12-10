<?php
declare(strict_types=1);

namespace Zeedat\Utils;

/** The current HTTP request. Everything in it is untrusted until a validator has read it. */
final class Request
{
    private const MAX_JSON_BYTES = 3 * 1024 * 1024;

    /** @var array<string, string> parts of the path, such as {slug} */
    public array $params = [];

    private function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly array $query,
        public readonly array $body,
        public readonly array $files,
    ) {
    }

    public static function capture(): self
    {
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        return new self($method, is_string($path) ? $path : '/', $_GET, self::readBody($method), $_FILES);
    }

    private static function readBody(string $method): array
    {
        if (in_array($method, ['GET', 'HEAD'], true)) {
            return [];
        }
        $type = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
        if ($type === 'multipart/form-data') {
            // PHP drops the whole form when it is larger than post_max_size.
            if (!$_POST && !$_FILES && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
                throw new ApiError(413, 'too-large', 'These files are too large together. Attach fewer or smaller images.');
            }
            // Structured fields travel as JSON in one part named "data".
            return isset($_POST['data']) && is_string($_POST['data']) ? self::decode($_POST['data']) : $_POST;
        }
        $raw = file_get_contents('php://input', false, null, 0, self::MAX_JSON_BYTES + 1);
        if ($raw === false || $raw === '') {
            return [];
        }
        if (strlen($raw) > self::MAX_JSON_BYTES) {
            throw new ApiError(413, 'too-large', 'This request is too large.');
        }
        if ($type !== 'application/json') {
            throw new ApiError(415, 'unsupported-type', 'Send JSON.');
        }
        return self::decode($raw);
    }

    private static function decode(string $json): array
    {
        $value = json_decode($json, true, 32);
        if (!is_array($value)) {
            throw new ApiError(400, 'bad-json', 'The request could not be read.');
        }
        return $value;
    }

    public function isUnsafe(): bool
    {
        return !in_array($this->method, ['GET', 'HEAD', 'OPTIONS'], true);
    }

    /** A query value as trimmed text of at most $max characters. Arrays are ignored. */
    public function queryText(string $name, int $max = 200): string
    {
        $value = $this->query[$name] ?? '';
        return is_string($value) ? mb_substr(trim(Text::utf8($value)), 0, $max) : '';
    }

    public function queryInt(string $name, int $default): int
    {
        $value = $this->queryText($name, 12);
        return ctype_digit($value) ? (int) $value : $default;
    }

    public function param(string $name): string
    {
        return $this->params[$name] ?? '';
    }

    /** A database id from the path. Anything else can't exist, so it answers 404. */
    public function id(string $name = 'id', string $what = 'record'): int
    {
        return Text::id($this->param($name)) ?? throw ApiError::notFound($what);
    }

    public function input(string $name): mixed
    {
        return $this->body[$name] ?? null;
    }

    public static function header(string $name): string
    {
        return (string) ($_SERVER['HTTP_' . strtoupper(str_replace('-', '_', $name))] ?? '');
    }

    /** REMOTE_ADDR only: a visitor can write anything into X-Forwarded-For. */
    public static function ip(): string
    {
        return (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    }
}
