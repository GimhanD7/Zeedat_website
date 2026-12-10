import { ImagePlaceholder, ResponsiveImage } from '../ui/index.js';

/** Small decorative product image for the tray, table headers and pickers (the name is always shown beside it). */
export default function CompareThumb({ product, sizes = '64px' }) {
  return product.image
    ? <ResponsiveImage src={product.image} alt="" sizes={sizes} />
    : <ImagePlaceholder decorative label="" />;
}
