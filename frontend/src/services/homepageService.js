/*
 * Homepage content boundary. The published document and running campaigns
 * live in store/siteStore.js, which starts from content/homepage.js and takes
 * newer content from the CMS. Components never import the content file.
 */
import { siteContent } from '../store/siteStore.js';
import { HOMEPAGE_SECTION_TYPES, productRefs, validateHomepageContent } from '../utils/homepageContent.js';
import { ensureProducts, hasProduct } from './productService.js';

/** Enabled sections with a component, in order. */
export const visibleSections = homepage => homepage.sections.filter(section => section.enabled && HOMEPAGE_SECTION_TYPES.includes(section.type));

const PRODUCT_SECTIONS = ['featuredProducts', 'productRail', 'spotlight', 'collectionTabs', 'accessories'];
/** A product row whose products are no longer listed would be an empty band. */
const hasContent = section => !PRODUCT_SECTIONS.includes(section.type) || productRefs(section.props).some(hasProduct);

/** Resolves the sections to show, once their products are loaded. */
export async function getHomepageContent({ signal } = {}) {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const { homepage } = siteContent();
  const sections = visibleSections(homepage);
  await ensureProducts(sections.flatMap(section => productRefs(section.props)));
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (import.meta.env?.DEV) {
    const problems = validateHomepageContent(homepage, { hasProduct });
    if (problems.length) console.warn('[homepage content]', problems);
  }
  return { ...homepage, sections: sections.filter(hasContent) };
}
