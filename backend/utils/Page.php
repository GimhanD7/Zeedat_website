<?php
declare(strict_types=1);

namespace Zeedat\Utils;

/** One page of a list: { items, total, page, pages, pageSize }. */
final class Page
{
    /**
     * @param string $from  SQL from "FROM" to the end of "WHERE"
     * @param array<string, string> $sorts allowed sort key => SQL expression
     */
    public static function query(Request $request, string $select, string $from, array $params, array $sorts, string $defaultSort, int $size, string $tie): array
    {
        $total = (int) Db::value("SELECT COUNT(*) {$from}", $params);
        $pages = max(1, (int) ceil($total / $size));
        $page = min(max(1, $request->queryInt('page', 1)), $pages);
        // Only expressions written here reach the SQL. An unknown key falls back to the default.
        [$key, $direction] = array_pad(explode(':', $request->queryText('sort', 60)), 2, '');
        if (!isset($sorts[$key])) {
            [$key, $direction] = explode(':', $defaultSort);
        }
        $direction = $direction === 'desc' ? 'DESC' : 'ASC';
        $items = Db::all("SELECT {$select} {$from} ORDER BY {$sorts[$key]} {$direction}, {$tie} LIMIT ? OFFSET ?", [...$params, $size, ($page - 1) * $size]);
        return ['items' => $items, 'total' => $total, 'page' => $page, 'pages' => $pages, 'pageSize' => $size];
    }

    /** Adds "every word appears in one of these columns" to a WHERE list. */
    public static function search(string $query, array $columns, array &$where, array &$params): void
    {
        foreach (Text::words($query) as $word) {
            $where[] = '(' . implode(' OR ', array_map(fn ($column) => "{$column} LIKE ?", $columns)) . ')';
            array_push($params, ...array_fill(0, count($columns), Db::like($word)));
        }
    }
}
