<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Models\Repair;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Env;
use Zeedat\Utils\Money;
use Zeedat\Utils\Text;
use Zeedat\Validation\RepairValidator;

/** Repair requests from customers and the staff workflow. Same rules as frontend/src/config/adminOperations.js. */
final class RepairService
{
    /** Stores a request with its photos. Photos stay in private storage. */
    public static function submit(array $input, array $files, ?array $customer): array
    {
        $request = RepairValidator::check($input, Repair::devices());
        $limits = Contracts::get('repairs.attachments');
        $uploads = UploadService::files($files, 'attachments');
        if (count($uploads) > $limits['maxFiles']) {
            throw ApiError::invalid(['attachments' => "Attach up to {$limits['maxFiles']} images."]);
        }
        $images = array_map(fn ($file) => UploadService::checkImage($file, $limits['maxBytes'], 'attachments'), $uploads);
        $folder = Env::storage('repairs');
        $names = array_map(fn ($image) => UploadService::store($image, $folder), $images);
        try {
            $reference = Db::transaction(function () use ($request, $customer, $images, $names) {
                $now = Clock::now();
                $reference = Text::reference('REPAIR');
                $id = Db::insert('repair_requests', $request + ['reference' => $reference, 'created_at' => $now, 'customer_id' => $customer['customer_id'] ?? CheckoutService::guest(['name' => $request['contact_name'], 'email' => $request['contact_email'], 'phone' => $request['contact_phone']])]);
                Db::insert('repair_status_history', ['repair_id' => $id, 'status' => 'request-received', 'actor_name' => 'Customer', 'created_at' => $now]);
                foreach ($images as $index => $image) {
                    Db::insert('repair_attachments', ['repair_id' => $id, 'file_name' => $names[$index], 'mime_type' => $image['mime'], 'bytes' => $image['bytes']]);
                }
                return $reference;
            });
        } catch (\Throwable $error) {
            array_map(fn ($name) => @unlink("{$folder}/{$name}"), $names);
            throw $error;
        }
        return [
            'reference' => $reference, 'createdAt' => Clock::iso(Clock::now()), 'device' => $request['device_name'], 'deviceType' => $request['device_type'], 'serviceType' => $request['service_type'], 'topic' => $request['topic'],
            'appointment' => ['status' => 'requested', 'date' => $request['preferred_date'], 'alternativeDate' => $request['alternative_date'], 'time' => $request['time_preference']], 'attachmentCount' => count($images),
        ];
    }

    /** A photo for staff: { path, mime }. */
    public static function attachment(string $reference, int $id): array
    {
        $file = Db::one('SELECT a.file_name, a.mime_type FROM repair_attachments a JOIN repair_requests r ON r.id = a.repair_id WHERE r.reference = ? AND a.id = ?', [$reference, $id]);
        $path = $file ? Env::storage('repairs') . '/' . basename($file['file_name']) : '';
        if (!$file || !is_file($path)) {
            throw ApiError::notFound('image');
        }
        return ['path' => $path, 'mime' => $file['mime_type']];
    }

    /* ---------- Staff ---------- */

    public static function act(string $reference, string $action, array $input): array
    {
        if (!in_array($action, ['assign', 'note', 'quote', 'reply', 'advance', 'cancel'], true)) {
            throw ApiError::notFound('action');
        }
        Db::transaction(function () use ($reference, $action, $input) {
            $repair = Repair::lock($reference);
            ApiError::checkVersion($repair, $input['version'] ?? null);
            [$summary, $reason] = match ($action) {
                'assign' => self::assign($repair, $input),
                'note' => self::addNote($repair, $input),
                'quote' => self::quote($repair, $input),
                'reply' => self::reply($repair, $input),
                'advance' => self::advance($repair, $input),
                'cancel' => self::cancel($repair, $input),
            };
            Db::update('repair_requests', ['version' => $repair['version'] + 1], ['id' => $repair['id']]);
            AuditService::log("repair.{$action}", 'repair', $reference, $summary, $reason);
        });
        return Repair::detail($reference);
    }

    private static function step(array $repair, string $status, ?string $note = null): void
    {
        $staff = Auth::staff();
        Db::update('repair_requests', ['status' => $status], ['id' => $repair['id']]);
        Db::insert('repair_status_history', ['repair_id' => $repair['id'], 'status' => $status, 'note' => $note ?: null, 'user_id' => $staff['id'], 'actor_name' => $staff['name'], 'created_at' => Clock::now()]);
    }

    private static function assign(array $repair, array $input): array
    {
        $name = array_column(Repair::technicians(), 'name', 'id')[Text::clean($input['technicianId'] ?? '')] ?? throw ApiError::invalid(['technicianId' => 'Choose a technician.']);
        if (in_array($repair['status'], ['completed', 'cancelled'], true)) {
            throw ApiError::refused('This repair is closed.');
        }
        Db::update('repair_requests', ['technician_id' => (int) $input['technicianId']], ['id' => $repair['id']]);
        return ["Assigned to {$name}", null];
    }

    private static function addNote(array $repair, array $input): array
    {
        $text = Text::clean($input['text'] ?? '');
        if (mb_strlen($text) < 10 || mb_strlen($text) > 1000) {
            throw ApiError::invalid(['note' => 'Write 10 to 1,000 characters.']);
        }
        $staff = Auth::staff();
        Db::insert('repair_notes', ['repair_id' => $repair['id'], 'body' => $text, 'user_id' => $staff['id'], 'actor_name' => $staff['name'], 'created_at' => Clock::now()]);
        return ['Added an inspection note', null];
    }

    private static function hasNotes(array $repair): bool
    {
        return Db::value('SELECT 1 FROM repair_notes WHERE repair_id = ? LIMIT 1', [$repair['id']]) !== null;
    }

    private static function quote(array $repair, array $input): array
    {
        if (!in_array($repair['status'], ['device-inspection', 'quotation-pending'], true)) {
            throw ApiError::refused('The quotation can no longer be changed.');
        }
        $send = ($input['send'] ?? false) === true;
        $items = [];
        $fields = [];
        foreach (array_slice(array_values(is_array($input['items'] ?? null) ? $input['items'] : []), 0, 30) as $index => $item) {
            $description = Text::line($item['description'] ?? '');
            $amount = Money::parse($item['amount'] ?? null);
            if (mb_strlen($description) < 3 || mb_strlen($description) > 160) {
                $fields["quote-{$index}-description"] = 'Describe this line.';
            }
            if (!is_string($amount) || Money::cents($amount) <= 0) {
                $fields["quote-{$index}-amount"] = 'Enter an amount above zero.';
            }
            $items[] = ['description' => $description, 'amount' => $amount];
        }
        if (!$items) {
            $fields['quote-add'] = 'Add at least one line.';
        }
        ApiError::throwIfInvalid($fields);
        if ($send && !self::hasNotes($repair)) {
            throw ApiError::invalid([], 'Add an inspection note before sending the quotation.');
        }
        $note = mb_substr(Text::clean($input['note'] ?? ''), 0, 500);
        Db::run('DELETE FROM repair_quotes WHERE repair_id = ?', [$repair['id']]);
        Db::insert('repair_quotes', ['repair_id' => $repair['id'], 'status' => $send ? 'sent' : 'draft', 'note' => $note, 'sent_at' => $send ? Clock::now() : null]);
        foreach ($items as $position => $item) {
            Db::insert('repair_quote_items', ['repair_id' => $repair['id'], 'position' => $position] + $item);
        }
        Db::update('repair_requests', ['approval' => $send ? 'waiting' : 'draft'], ['id' => $repair['id']]);
        if ($send) {
            if ($repair['status'] === 'device-inspection') {
                self::step($repair, 'quotation-pending');
            }
            self::step($repair, 'customer-approval', 'Quotation ready for the customer');
        }
        return [$send ? 'Sent the quotation to the customer' : 'Saved the quotation', null];
    }

    private static function reply(array $repair, array $input): array
    {
        if ($repair['status'] !== 'customer-approval' || $repair['approval'] !== 'waiting') {
            throw ApiError::refused('This repair is not waiting for a reply.');
        }
        $channel = mb_substr(Text::line($input['channel'] ?? ''), 0, 40);
        ApiError::throwIfInvalid(array_filter(['channel' => $channel === '' ? 'Say how the customer replied.' : null, 'approved' => is_bool($input['approved'] ?? null) ? null : 'Choose the customer’s answer.']));
        $answer = $input['approved'] ? 'approved' : 'declined';
        Db::update('repair_requests', ['approval' => $answer], ['id' => $repair['id']]);
        Db::update('repair_quotes', ['replied_at' => Clock::now(), 'reply_channel' => $channel, 'reply_recorded_by' => Auth::staff()['name']], ['repair_id' => $repair['id']]);
        return ["Recorded that the customer {$answer} the quotation", 'Reply by ' . mb_strtolower($channel)];
    }

    private static function advance(array $repair, array $input): array
    {
        [$next, $blocked] = match ($repair['status']) {
            'request-received' => ['device-inspection', $repair['technician_id'] === null ? 'Assign a technician first.' : null],
            'device-inspection' => ['quotation-pending', self::hasNotes($repair) ? null : 'Add an inspection note first.'],
            'quotation-pending' => ['customer-approval', 'Send the quotation to move on.'],
            'customer-approval' => match ($repair['approval']) {
                'approved' => ['repair-in-progress', null],
                'declined' => ['ready-for-collection', null],
                default => ['repair-in-progress', 'Record the customer’s reply first.'],
            },
            'repair-in-progress' => ['ready-for-collection', null],
            'ready-for-collection' => ['completed', null],
            default => [null, 'This repair has no next step.'],
        };
        if ($blocked !== null) {
            throw ApiError::refused($blocked);
        }
        $note = mb_substr(Text::line($input['note'] ?? ''), 0, 300);
        if ($repair['status'] === 'repair-in-progress') {
            $summary = Text::clean($input['summary'] ?? '');
            if (mb_strlen($summary) < 10 || mb_strlen($summary) > 1000) {
                throw ApiError::invalid(['summary' => 'Describe the work done in at least 10 characters.']);
            }
            $technician = Db::value("SELECT TRIM(CONCAT(first_name, ' ', last_name)) FROM users WHERE id = ?", [$repair['technician_id'] ?? 0]);
            Db::update('repair_requests', ['work_summary' => $summary, 'work_done_at' => Clock::now(), 'work_done_by' => $technician ?? Auth::staff()['name']], ['id' => $repair['id']]);
        }
        self::step($repair, $next, $next === 'ready-for-collection' && $repair['approval'] === 'declined' ? 'Quotation declined: returned without repair' : $note);
        return ['Stage changed to ' . Repair::stageLabel($next), null];
    }

    private static function cancel(array $repair, array $input): array
    {
        if (in_array($repair['status'], ['ready-for-collection', 'completed', 'cancelled'], true)) {
            throw ApiError::refused('This repair can no longer be cancelled.');
        }
        $reason = mb_substr(Text::line($input['reason'] ?? ''), 0, 500);
        if (mb_strlen($reason) < 5) {
            throw ApiError::invalid(['reason' => 'Explain the reason in a few words.']);
        }
        self::step($repair, 'cancelled', $reason);
        return ['Cancelled the repair', $reason];
    }
}
