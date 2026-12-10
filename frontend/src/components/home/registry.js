/*
 * Maps CMS section `type` values to components. Adding a section type means
 * adding it here and to HOMEPAGE_SECTION_TYPES in utils/homepageContent.js.
 */
import AccessoriesCollection from './AccessoriesCollection.jsx';
import Benefits from './Benefits.jsx';
import BrandWall from './BrandWall.jsx';
import CareIntro from './CareIntro.jsx';
import CategoryIndex from './CategoryIndex.jsx';
import CollectionTabs from './CollectionTabs.jsx';
import FeaturedProducts from './FeaturedProducts.jsx';
import Hero from './Hero.jsx';
import Newsletter from './Newsletter.jsx';
import ProductRail from './ProductRail.jsx';
import PromoSplit from './PromoSplit.jsx';
import SpecialOffers from './SpecialOffers.jsx';
import Spotlight from './Spotlight.jsx';

export const sectionComponents = {
  hero: Hero,
  categoryIndex: CategoryIndex,
  featuredProducts: FeaturedProducts,
  productRail: ProductRail,
  promoSplit: PromoSplit,
  spotlight: Spotlight,
  collectionTabs: CollectionTabs,
  accessories: AccessoriesCollection,
  brandWall: BrandWall,
  specialOffers: SpecialOffers,
  careIntro: CareIntro,
  benefits: Benefits,
  newsletter: Newsletter,
};
