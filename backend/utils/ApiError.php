<?php
declare(strict_types=1);

namespace Zeedat\Utils;

/** An answer other than success. The message is written for the person using the site. */
final class ApiError extends \RuntimeException
{
    /**
     * @param array<string, string> $fields messages by form field id
     * @param array<string, string> $headers extra response headers
     */
    public function __construct(
        public readonly int $status,
        public readonly string $errorCode,
        string $message,
        public readonly array $fields = [],
        public readonly array $headers = [],
    ) {
        parent::__construct($message);
    }

    public static function invalid(array $fields, string $message = 'Check the highlighted fields.'): self
    {
        return new self(422, 'invalid', $message, $fields);
    }

    public static function notFound(string $what): self
    {
        return new self(404, 'not-found', "We couldn’t find that {$what}.");
    }

    public static function forbidden(): self
    {
        return new self(403, 'forbidden', 'Your role does not have access to this.');
    }

    public static function conflict(): self
    {
        return new self(409, 'conflict', 'This record changed after you opened it. Reload the page to see the latest version.');
    }

    /** The step is not possible in the record's current state. */
    public static function refused(string $message, string $code = 'not-allowed'): self
    {
        return new self(409, $code, $message);
    }

    /** Throws when there are messages to show. */
    public static function throwIfInvalid(array $fields, string $message = 'Check the highlighted fields.'): void
    {
        if ($fields) {
            throw self::invalid($fields, $message);
        }
    }

    /** Refuses a change based on an older copy of the record. */
    public static function checkVersion(array $record, mixed $version): void
    {
        if (!is_int($version) || $version !== (int) $record['version']) {
            throw self::conflict();
        }
    }
}
