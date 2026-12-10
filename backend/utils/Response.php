<?php
declare(strict_types=1);

namespace Zeedat\Utils;

/**
 * Success: { "data": ... }. Error: { "error": { code, message, fields } }.
 * Controllers return plain data (status 200) or one of these.
 */
final class Response
{
    private function __construct(
        private readonly int $status,
        private readonly array $headers,
        private readonly ?string $body,
        private readonly ?string $file = null,
    ) {
    }

    public static function json(mixed $data, int $status = 200, array $headers = []): self
    {
        return new self($status, $headers + ['Content-Type' => 'application/json; charset=utf-8'], self::encode(['data' => $data]));
    }

    public static function created(mixed $data): self
    {
        return self::json($data, 201);
    }

    public static function error(ApiError $error): self
    {
        $body = ['code' => $error->errorCode, 'message' => $error->getMessage(), 'fields' => (object) $error->fields];
        return new self($error->status, $error->headers + ['Content-Type' => 'application/json; charset=utf-8'], self::encode(['error' => $body]));
    }

    /** A private file that the caller has already been allowed to see. */
    public static function file(string $path, string $mime, string $name): self
    {
        return new self(200, ['Content-Type' => $mime, 'Content-Length' => (string) filesize($path), 'Content-Disposition' => 'inline; filename="' . $name . '"'], null, $path);
    }

    public function send(): void
    {
        http_response_code($this->status);
        foreach ($this->headers as $name => $value) {
            header("{$name}: {$value}");
        }
        if ($this->file !== null) {
            readfile($this->file);
        } elseif (($_SERVER['REQUEST_METHOD'] ?? '') !== 'HEAD') {
            echo $this->body;
        }
    }

    private static function encode(mixed $value): string
    {
        return json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
