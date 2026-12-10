<?php
declare(strict_types=1);

namespace Zeedat\Controllers;

use Zeedat\Models\Order;
use Zeedat\Models\Repair;
use Zeedat\Services\AuditService;
use Zeedat\Services\CustomerService;
use Zeedat\Services\DashboardService;
use Zeedat\Services\OrderService;
use Zeedat\Services\RepairService;
use Zeedat\Services\SettingsService;
use Zeedat\Services\StaffService;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Request;
use Zeedat\Utils\Response;

/** Staff: dashboard, orders, customers, repairs, accounts and settings. routes/api.php names the permission of each action. */
final class AdminController
{
    public static function dashboard(Request $request): array
    {
        return DashboardService::build($request);
    }

    public static function search(Request $request): array
    {
        return DashboardService::search($request->queryText('q', 100));
    }

    public static function notifications(): array
    {
        return DashboardService::notifications();
    }

    public static function readNotifications(Request $request): void
    {
        DashboardService::markRead($request->input('ids'));
    }

    public static function orders(Request $request): array
    {
        return Order::list($request);
    }

    public static function order(Request $request): array
    {
        return Order::detail($request->param('reference'));
    }

    /** OrderService checks the permission of each action: refunds need their own. */
    public static function orderAction(Request $request): array
    {
        return OrderService::act($request->param('reference'), $request->param('action'), $request->body);
    }

    public static function customers(Request $request): array
    {
        return CustomerService::list($request);
    }

    public static function customer(Request $request): array
    {
        return CustomerService::find($request->id('id', 'customer'));
    }

    public static function customerStatus(Request $request): void
    {
        CustomerService::setStatus($request->id('id', 'customer'), $request->body);
    }

    public static function repairs(Request $request): array
    {
        return Repair::list($request);
    }

    public static function repair(Request $request): array
    {
        return Repair::detail($request->param('reference'));
    }

    public static function repairAction(Request $request): array
    {
        return RepairService::act($request->param('reference'), $request->param('action'), $request->body);
    }

    public static function repairPhoto(Request $request): Response
    {
        $file = RepairService::attachment($request->param('reference'), $request->id('id', 'image'));
        return Response::file($file['path'], $file['mime'], basename($file['path']));
    }

    public static function audit(Request $request): array
    {
        $type = $request->queryText('type', 30);
        $id = $request->queryText('id', 80);
        if ($type === '' || $id === '') {
            throw ApiError::invalid([], 'Say which record the history is for.');
        }
        return AuditService::forTarget($type, $id);
    }

    public static function staff(): array
    {
        return StaffService::list();
    }

    public static function addStaff(Request $request): Response
    {
        return Response::created(StaffService::save(null, $request->body));
    }

    public static function saveStaff(Request $request): array
    {
        return StaffService::save($request->id('id', 'staff account'), $request->body);
    }

    public static function staffStatus(Request $request): void
    {
        StaffService::setStatus($request->id('id', 'staff account'), $request->body);
    }

    public static function settings(): array
    {
        return SettingsService::store();
    }

    public static function saveSettings(Request $request): array
    {
        return SettingsService::save($request->body);
    }
}
