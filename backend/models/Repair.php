<?php
declare(strict_types=1);

namespace Zeedat\Models;

use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Money;
use Zeedat\Utils\Page;
use Zeedat\Utils\Request;
use Zeedat\Utils\Text;

/** Reads repair requests. Changes are in services/RepairService.php. */
final class Repair
{
    private const FROM = 'FROM repair_requests r LEFT JOIN users t ON t.id = r.technician_id';
    private const COLUMNS = "r.*, TRIM(CONCAT(t.first_name, ' ', t.last_name)) AS technician";

    /** Devices for the booking form: [type => [{ value, label, models }]]. */
    public static function devices(): array
    {
        $devices = [];
        foreach (Db::all('SELECT device_type, brand_slug, brand, model FROM repair_devices ORDER BY position, id') as $row) {
            $devices[$row['device_type']][$row['brand_slug']] ??= ['value' => $row['brand_slug'], 'label' => $row['brand'], 'models' => []];
            $devices[$row['device_type']][$row['brand_slug']]['models'][] = $row['model'];
        }
        return array_map(array_values(...), $devices);
    }

    public static function topicLabel(array $row): string
    {
        return Contracts::label("repairs.topics.{$row['service_type']}.{$row['device_type']}", $row['topic']);
    }

    /** @return array<int, list<array>> */
    private static function related(string $table, string $columns, array $ids): array
    {
        $found = [];
        foreach ($ids ? Db::all("SELECT repair_id, {$columns} FROM {$table} WHERE repair_id IN (" . Db::marks($ids) . ') ORDER BY ' . ($table === 'repair_quote_items' ? 'position' : 'id'), $ids) : [] as $row) {
            $found[$row['repair_id']][] = $row;
        }
        return $found;
    }

    private static function quotes(array $ids): array
    {
        $items = self::related('repair_quote_items', 'description, amount', $ids);
        $quotes = [];
        foreach ($ids ? Db::all('SELECT * FROM repair_quotes WHERE repair_id IN (' . Db::marks($ids) . ')', $ids) : [] as $row) {
            $list = $items[$row['repair_id']] ?? [];
            $quotes[$row['repair_id']] = $row + [
                'items' => array_map(fn ($item) => ['description' => $item['description'], 'amount' => Money::number($item['amount'])], $list),
                'total' => Money::toNumber(array_sum(array_map(fn ($item) => Money::cents($item['amount']), $list))),
            ];
        }
        return $quotes;
    }

    /** What the customer may see: no staff names, notes or drafts. */
    private static function forCustomer(array $rows): array
    {
        $ids = array_column($rows, 'id');
        $history = self::related('repair_status_history', 'status, created_at', $ids);
        $photos = self::related('repair_attachments', 'id', $ids);
        $quotes = self::quotes($ids);
        return array_map(function ($row) use ($history, $photos, $quotes) {
            $quote = $quotes[$row['id']] ?? null;
            return [
                'reference' => $row['reference'], 'createdAt' => Clock::iso($row['created_at']), 'deviceType' => $row['device_type'], 'serviceType' => $row['service_type'], 'topic' => $row['topic'], 'device' => $row['device_name'], 'issue' => $row['description'],
                'appointment' => $row['preferred_date'] ? ['status' => 'requested', 'date' => $row['preferred_date'], 'alternativeDate' => $row['alternative_date'], 'time' => $row['time_preference']] : null,
                'attachmentCount' => count($photos[$row['id']] ?? []), 'status' => $row['status'], 'approval' => $row['approval'] === 'draft' ? 'none' : $row['approval'], 'isSample' => Setting::isSample(),
                'quote' => $quote && $quote['status'] === 'sent' ? ['items' => $quote['items'], 'total' => $quote['total'], 'currency' => 'LKR', 'note' => $quote['note'], 'sentAt' => Clock::iso($quote['sent_at'])] : null,
                'history' => array_map(fn ($item) => ['status' => $item['status'], 'at' => Clock::iso($item['created_at'])], $history[$row['id']] ?? []),
            ];
        }, $rows);
    }

    public static function ofCustomer(int $customerId): array
    {
        return self::forCustomer(Db::all('SELECT * FROM repair_requests WHERE customer_id = ? ORDER BY created_at DESC, id DESC LIMIT 200', [$customerId]));
    }

    /** By reference and the phone number or email on the request. */
    public static function track(string $reference, string $contact): ?array
    {
        $column = str_contains($contact, '@') ? 'contact_email' : 'contact_phone';
        $value = $column === 'contact_email' ? Text::email($contact) : Text::phone($contact);
        $rows = $value === null ? [] : Db::all("SELECT * FROM repair_requests WHERE reference = ? AND {$column} = ?", [$reference, $value]);
        return self::forCustomer($rows)[0] ?? null;
    }

    /* ---------- Staff ---------- */

    private static function row(array $row): array
    {
        return [
            'reference' => $row['reference'], 'createdAt' => Clock::iso($row['created_at']), 'customer' => $row['contact_name'], 'customerId' => (string) $row['customer_id'], 'device' => $row['device_name'], 'deviceType' => Contracts::label('repairs.deviceTypes', $row['device_type']),
            'topic' => self::topicLabel($row), 'status' => $row['status'], 'statusLabel' => self::stageLabel($row['status']), 'technician' => $row['technician'] ?: null, 'approval' => $row['approval'],
            'completion' => $row['work_summary'] === null ? null : ['summary' => $row['work_summary'], 'at' => Clock::iso($row['work_done_at']), 'by' => $row['work_done_by']],
        ];
    }

    public static function stageLabel(string $status): string
    {
        return $status === 'cancelled' ? 'Cancelled' : Contracts::label('repairs.stages', $status, 'id');
    }

    /** Active staff who may work on repairs. */
    public static function technicians(): array
    {
        return array_map(fn ($row) => ['id' => (string) $row['id'], 'name' => $row['name']], Db::all(
            "SELECT DISTINCT u.id, TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS name FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN role_permissions rp ON rp.role_id = ur.role_id JOIN permissions p ON p.id = rp.permission_id
             WHERE u.status = 'active' AND p.name = 'repairs.manage' ORDER BY name, u.id"
        ));
    }

    public static function list(Request $request): array
    {
        $days = min(366, max(1, $request->queryInt('days', 90)));
        $where = ['r.created_at >= ?'];
        $params = [Clock::dayStart(Clock::addDays(Clock::today(), -$days))];
        $status = $request->queryText('status', 30);
        if ($status === 'open') {
            $where[] = "r.status NOT IN ('completed', 'cancelled')";
        } elseif ($status !== '') {
            $where[] = 'r.status = ?';
            $params[] = $status;
        }
        $technician = $request->queryText('technician', 20);
        if ($technician === 'none') {
            $where[] = 'r.technician_id IS NULL';
        } elseif ($technician !== '') {
            $where[] = 'r.technician_id = ?';
            $params[] = Text::id($technician) ?? 0;
        }
        Page::search($request->queryText('q'), ['r.reference', 'r.contact_name', 'r.device_name', 'r.topic'], $where, $params);
        $page = Page::query($request, self::COLUMNS, self::FROM . ' WHERE ' . implode(' AND ', $where), $params, ['createdAt' => 'r.created_at', 'status' => 'r.status'], 'createdAt:desc', 15, 'r.id DESC');
        $page['items'] = array_map(self::row(...), $page['items']);
        return $page + ['technicians' => self::technicians()];
    }

    public static function rowsWhere(string $where, array $params, int $limit): array
    {
        return array_map(self::row(...), Db::all('SELECT ' . self::COLUMNS . ' ' . self::FROM . " WHERE {$where} ORDER BY r.created_at DESC, r.id DESC LIMIT ?", [...$params, $limit]));
    }

    public static function lock(string $reference): array
    {
        return Db::one('SELECT * FROM repair_requests WHERE reference = ? FOR UPDATE', [$reference]) ?? throw ApiError::notFound('repair request');
    }

    public static function detail(string $reference): array
    {
        $row = Db::one('SELECT ' . self::COLUMNS . ', c.status AS customer_status ' . self::FROM . ' JOIN customers c ON c.id = r.customer_id WHERE r.reference = ?', [$reference]) ?? throw ApiError::notFound('repair request');
        $id = $row['id'];
        $quote = self::quotes([$id])[$id] ?? null;
        return self::row($row) + [
            'version' => $row['version'], 'issue' => $row['description'], 'serial' => $row['device_serial'], 'technicianId' => $row['technician_id'] === null ? null : (string) $row['technician_id'],
            'appointment' => $row['preferred_date'] ? ['date' => $row['preferred_date'], 'alternativeDate' => $row['alternative_date'], 'time' => $row['time_preference']] : null,
            'notes' => array_map(fn ($note) => ['id' => (string) $note['id'], 'at' => Clock::iso($note['created_at']), 'by' => $note['actor_name'], 'text' => $note['body']], self::related('repair_notes', 'id, body, actor_name, created_at', [$id])[$id] ?? []),
            'quote' => $quote ? ['status' => $quote['status'], 'items' => $quote['items'], 'note' => $quote['note'], 'sentAt' => Clock::iso($quote['sent_at'])] : null,
            'reply' => $quote && $quote['replied_at'] ? ['at' => Clock::iso($quote['replied_at']), 'channel' => $quote['reply_channel'], 'by' => $quote['reply_recorded_by']] : null,
            'history' => array_map(fn ($item) => ['status' => $item['status'], 'at' => Clock::iso($item['created_at']), 'by' => $item['actor_name'], 'note' => $item['note']], self::related('repair_status_history', 'status, note, actor_name, created_at', [$id])[$id] ?? []),
            'attachments' => array_map(fn ($file) => ['id' => (string) $file['id'], 'type' => $file['mime_type'], 'bytes' => $file['bytes']], self::related('repair_attachments', 'id, mime_type, bytes', [$id])[$id] ?? []),
            'contact' => ['id' => (string) $row['customer_id'], 'name' => $row['contact_name'], 'email' => $row['contact_email'], 'phone' => $row['contact_phone'], 'status' => $row['customer_status']],
            'technicians' => self::technicians(), 'previous' => self::rowsWhere('r.customer_id = ? AND r.id <> ? AND r.work_summary IS NOT NULL', [$row['customer_id'], $id], 20), 'isSample' => Setting::isSample(),
        ];
    }
}
