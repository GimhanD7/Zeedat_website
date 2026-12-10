/*
 * Product comparison settings.
 *
 * Products are compatible when they share a comparison group. Each category
 * has its own specification template (config/productDetail.js SPEC_TEMPLATES),
 * so by default a group is a category: phones line up with phones, laptops
 * with laptops. To let two categories compare together, map them to the same
 * group here and give the group a label; their templates' rows are then shown
 * as a union, with "Not listed" where a row does not apply.
 */
import { findCategory, navCategories } from './navigation.js';

export const MAX_COMPARE = 4;
/** The comparison table needs at least this many products to be useful. */
export const MIN_COMPARE = 2;

/** categorySlug -> group key. Categories not listed form a group of their own. */
export const COMPARE_GROUP_OF = {};

/** Labels for groups that are not a single category. */
export const COMPARE_GROUP_LABELS = {};

export const compareGroupOf = categorySlug => (categorySlug ? COMPARE_GROUP_OF[categorySlug] || categorySlug : null);

export const compareGroupLabel = group => COMPARE_GROUP_LABELS[group] || findCategory(group)?.label || 'Products';

/** Categories whose products belong to `group` (used by the "add a product" picker). */
export const categoriesInGroup = group => navCategories.map(category => category.slug).filter(slug => compareGroupOf(slug) === group);
