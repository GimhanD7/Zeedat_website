/*
 * Builds the specification table from config/productDetail.js SPEC_TEMPLATES
 * and the product data. Values come from the selected variant, the product's
 * catalogue facets or product.details; a null value means "to be confirmed".
 */
import { specValueLabel } from '../config/catalogue.js';
import { templateOf } from '../config/navigation.js';
import { SPEC_TEMPLATES } from '../config/productDetail.js';

function applies(row, subcategory) {
  if (row.only && !row.only.includes(subcategory)) return false;
  if (row.except && row.except.includes(subcategory)) return false;
  return true;
}

function axisLabel(product, variant, key) {
  const axis = product.variantAxes?.find(item => item.key === key);
  if (!axis || !variant) return undefined;
  return axis.options.find(option => option.value === variant.options[key])?.label ?? null;
}

/**
 * @returns {{ title: string, rows: { key: string, label: string, value: string | null }[] }[]}
 * `product` is a detail product (brand as display name, categorySlug, specs,
 * variantAxes, details); `variant` the selected variant.
 */
export function buildSpecGroups(product, variant) {
  const template = SPEC_TEMPLATES[templateOf(product.categorySlug)] || [];
  return template.map(group => ({
    title: group.title,
    rows: group.rows.filter(row => applies(row, product.subcategory)).flatMap(row => {
      // A variant axis with the same key (e.g. capacity) gives the most precise label.
      const fromAxis = axisLabel(product, variant, row.key);
      let value;
      switch (row.source) {
        case 'brand':
          value = product.brand || null;
          break;
        case 'axis':
          if (fromAxis === undefined) return [];
          value = fromAxis;
          break;
        case 'facet': {
          if (fromAxis !== undefined) { value = fromAxis; break; }
          const raw = variant?.specs?.[row.key] ?? product.specs?.[row.key];
          if (!raw) return [];
          value = specValueLabel(product.categorySlug, row.key, raw) || null;
          break;
        }
        default:
          value = product.details?.[row.key] ?? null;
      }
      return [{ key: row.key, label: row.label, value }];
    }),
  })).filter(group => group.rows.length > 0);
}
