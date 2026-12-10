<?php
declare(strict_types=1);

namespace Zeedat\Utils;

use PDO;
use PDOException;
use PDOStatement;

/**
 * The only place that talks to PDO. Values always travel as bound parameters.
 * Table and column names passed to insert() and update() come from code, never
 * from a request, and are checked anyway.
 */
final class Db
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        return self::$pdo ??= \createDatabaseConnection();
    }

    public static function run(string $sql, array $params = []): PDOStatement
    {
        $statement = self::pdo()->prepare($sql);
        foreach ($params as $key => $value) {
            $type = match (true) {
                is_int($value), is_bool($value) => PDO::PARAM_INT,
                $value === null => PDO::PARAM_NULL,
                default => PDO::PARAM_STR,
            };
            $statement->bindValue(is_int($key) ? $key + 1 : $key, is_bool($value) ? (int) $value : $value, $type);
        }
        $statement->execute();
        return $statement;
    }

    /** @return list<array<string, mixed>> */
    public static function all(string $sql, array $params = []): array
    {
        return self::run($sql, $params)->fetchAll();
    }

    public static function one(string $sql, array $params = []): ?array
    {
        return self::run($sql, $params)->fetch() ?: null;
    }

    public static function value(string $sql, array $params = []): mixed
    {
        $value = self::run($sql, $params)->fetchColumn();
        return $value === false ? null : $value;
    }

    /** @return list<mixed> */
    public static function column(string $sql, array $params = []): array
    {
        return self::run($sql, $params)->fetchAll(PDO::FETCH_COLUMN);
    }

    public static function insert(string $table, array $row): int
    {
        $columns = array_map(self::name(...), array_keys($row));
        self::run(
            'INSERT INTO ' . self::name($table) . ' (' . implode(', ', $columns) . ') VALUES (' . self::marks($row) . ')',
            array_values($row)
        );
        return (int) self::pdo()->lastInsertId();
    }

    public static function update(string $table, array $row, array $where): int
    {
        $set = implode(', ', array_map(fn ($column) => self::name($column) . ' = ?', array_keys($row)));
        $match = implode(' AND ', array_map(fn ($column) => self::name($column) . ' = ?', array_keys($where)));
        return self::run('UPDATE ' . self::name($table) . " SET {$set} WHERE {$match}", [...array_values($row), ...array_values($where)])->rowCount();
    }

    /** "?, ?, ?" for an IN list. Callers skip the query when the list is empty. */
    public static function marks(array $values): string
    {
        return implode(', ', array_fill(0, count($values), '?'));
    }

    /** Escapes % and _ so a search for "50%" means those characters. */
    public static function like(string $text): string
    {
        return '%' . addcslashes($text, '\\%_') . '%';
    }

    /**
     * Runs $work in one transaction. A deadlock or lock timeout rolls back and
     * tries again, so $work must not do anything that can't be repeated (send
     * mail, move files). Inside another transaction it just runs.
     */
    public static function transaction(callable $work): mixed
    {
        $pdo = self::pdo();
        if ($pdo->inTransaction()) {
            return $work();
        }
        for ($attempt = 1; ; $attempt++) {
            $pdo->beginTransaction();
            try {
                $result = $work();
                $pdo->commit();
                return $result;
            } catch (\Throwable $error) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                $retry = $error instanceof PDOException && in_array($error->errorInfo[1] ?? null, [1205, 1213], true);
                if (!$retry || $attempt >= 4) {
                    throw $error;
                }
                usleep(random_int(5000, 40000) * $attempt);
            }
        }
    }

    /** True when an insert or update hit a unique key. */
    public static function isDuplicate(\Throwable $error): bool
    {
        return $error instanceof PDOException && ($error->errorInfo[1] ?? null) === 1062;
    }

    private static function name(string $name): string
    {
        if (!preg_match('/^[a-z][a-z0-9_]*$/', $name)) {
            throw new \LogicException('Invalid identifier.');
        }
        return "`{$name}`";
    }
}
