<?php
declare(strict_types=1);

namespace Zeedat\Controllers;

use Zeedat\Services\InventoryService;
use Zeedat\Services\ProductService;
use Zeedat\Services\TaxonomyService;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Request;
use Zeedat\Utils\Response;

/** Staff: products, categories, brands and stock. */
final class AdminCatalogueController
{
    public static function options(): array
    {
        return TaxonomyService::options();
    }

    public static function products(Request $request): array
    {
        return ProductService::list($request);
    }

    /** Short record behind search results and links. */
    public static function product(Request $request): array
    {
        return ProductService::summary($request->id('id', 'product'));
    }

    public static function editProduct(Request $request): array
    {
        return ProductService::find($request->id('id', 'product'));
    }

    public static function lookup(Request $request): array
    {
        return ProductService::lookup($request->queryText('ids', 2000));
    }

    public static function addProduct(Request $request): Response
    {
        return Response::created(ProductService::save(null, $request->body));
    }

    public static function saveProduct(Request $request): array
    {
        return ProductService::save($request->id('id', 'product'), $request->body);
    }

    public static function productStatus(Request $request): array
    {
        return ProductService::setStatus($request->id('id', 'product'), $request->body);
    }

    public static function duplicateProduct(Request $request): Response
    {
        return Response::created(ProductService::duplicate($request->id('id', 'product')));
    }

    public static function export(Request $request): array
    {
        return ProductService::export($request);
    }

    public static function checkImport(Request $request): array
    {
        return ProductService::checkImport($request->input('csv'));
    }

    public static function import(Request $request): array
    {
        return ProductService::import($request->input('csv'));
    }

    public static function addCategory(Request $request): Response
    {
        return Response::created(TaxonomyService::saveCategory(null, $request->body));
    }

    public static function saveCategory(Request $request): array
    {
        return TaxonomyService::saveCategory($request->param('slug'), $request->body);
    }

    public static function deleteCategory(Request $request): void
    {
        TaxonomyService::delete('category', $request->param('slug'));
    }

    public static function moveCategory(Request $request): void
    {
        TaxonomyService::moveCategory($request->param('slug'), $request->input('step'));
    }

    public static function addBrand(Request $request): Response
    {
        return Response::created(TaxonomyService::saveBrand(null, $request->body));
    }

    public static function saveBrand(Request $request): array
    {
        return TaxonomyService::saveBrand($request->param('slug'), $request->body);
    }

    public static function deleteBrand(Request $request): void
    {
        TaxonomyService::delete('brand', $request->param('slug'));
    }

    public static function stock(Request $request): array
    {
        return InventoryService::list($request);
    }

    public static function movements(Request $request): array
    {
        return InventoryService::movements($request);
    }

    public static function adjustStock(Request $request): array
    {
        return InventoryService::adjust($request->id('id', 'product option'), $request->body);
    }

    public static function branchInventory(Request $request): void
    {
        $on = $request->input('on');
        InventoryService::setByBranch(is_bool($on) ? $on : throw ApiError::invalid([], 'Say whether stock is counted by branch.'));
    }
}
