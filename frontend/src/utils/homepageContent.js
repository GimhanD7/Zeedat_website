/*
 * Validation for CMS-shaped homepage content (content/homepage.js today, an
 * API response later). Pure functions: no DOM, no file system.
 */
import { hrefFor, readRoute } from './routes.js';
import { describeRoute } from './pageMeta.js';

export const HOMEPAGE_SECTION_TYPES = [
  'hero', 'categoryIndex', 'featuredProducts', 'productRail', 'promoSplit', 'spotlight',
  'collectionTabs', 'accessories', 'brandWall', 'specialOffers', 'careIntro', 'benefits', 'newsletter',
];

export const SECTION_TONES = ['light', 'pearl', 'dark'];

// Commercial values must come from the catalogue, never from page content.
const FORBIDDEN_KEYS = ['price', 'compareAt', 'currency', 'stock', 'rating'];

function walk(value, visit, path = '') {
  if (Array.isArray(value)) value.forEach((item, index) => walk(item, visit, `${path}[${index}]`));
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      visit(key, child, `${path}.${key}`);
      walk(child, visit, `${path}.${key}`);
    }
  }
}

/** Product ids referenced by a section's props. */
export function productRefs(props = {}) {
  const ids = [];
  walk(props, (key, value) => {
    if (key === 'products' && Array.isArray(value)) ids.push(...value);
    if (key === 'product' && typeof value === 'string') ids.push(value);
  });
  return ids;
}

/** Local image paths referenced anywhere in the content (for existence checks). */
export function imageRefs(content) {
  const paths = [];
  walk(content, (key, value) => {
    if (key === 'image' && typeof value === 'string') paths.push(value);
    if (key === 'image' && value && typeof value.src === 'string') paths.push(value.src);
  });
  return paths;
}

/**
 * Returns a list of human-readable problems; empty means valid.
 * `hasProduct(id)` checks product references against the catalogue.
 */
export function validateHomepageContent(content, { hasProduct = () => true } = {}) {
  const errors = [];
  if (!content || !Array.isArray(content.sections)) return ['content.sections must be an array'];
  const ids = content.sections.map(section => section?.id);
  const anchors = new Set(ids);

  content.sections.forEach((section, index) => {
    const at = `sections[${index}]${section?.id ? ` (${section.id})` : ''}`;
    if (!section || typeof section !== 'object') { errors.push(`${at} must be an object`); return; }
    if (!section.id || !/^[a-z0-9-]+$/.test(section.id)) errors.push(`${at}: id must be a lowercase slug`);
    if (ids.indexOf(section.id) !== index) errors.push(`${at}: duplicate id`);
    if (!HOMEPAGE_SECTION_TYPES.includes(section.type)) errors.push(`${at}: unknown type "${section.type}"`);
    if (typeof section.enabled !== 'boolean') errors.push(`${at}: enabled must be true or false`);
    if (section.tone !== undefined && !SECTION_TONES.includes(section.tone)) errors.push(`${at}: unknown tone "${section.tone}"`);

    for (const id of productRefs(section.props)) if (!hasProduct(id)) errors.push(`${at}: unknown product "${id}"`);

    walk(section.props, (key, value, path) => {
      if (FORBIDDEN_KEYS.includes(key)) errors.push(`${at}${path}: "${key}" belongs in the catalogue, not page content`);
      if (key === 'link' && value && typeof value === 'object' && 'route' in value) {
        try {
          const href = hrefFor(value);
          const route = readRoute(href);
          const known = route.type === 'home' || route.type === 'product' || describeRoute(route);
          if (!known) errors.push(`${at}${path}: link does not resolve (${href})`);
          if (value.route === 'anchor' && !anchors.has(value.id)) errors.push(`${at}${path}: anchor "#${value.id}" is not a section id`);
        } catch (error) {
          errors.push(`${at}${path}: ${error.message}`);
        }
      }
      if (key === 'image' && value && typeof value === 'object' && value.src && !value.alt) errors.push(`${at}${path}: image needs alt text`);
    });
  });
  return errors;
}
