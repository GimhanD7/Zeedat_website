/*
 * Generates responsive WebP variants of the images in public/images/ into
 * public/images/optimized/ and writes src/generated/image-variants.json, which
 * <ResponsiveImage> reads to build srcset. Originals are never modified.
 * Run after adding or replacing images:  npm run images
 */
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const sourceDir = path.join(root, 'public', 'images');
const outputDir = path.join(sourceDir, 'optimized');
const manifestPath = path.join(root, 'src', 'generated', 'image-variants.json');
const WIDTHS = [480, 960, 1440];

await mkdir(outputDir, { recursive: true });
const manifest = {};
for (const file of (await readdir(sourceDir)).filter(name => /\.(png|jpe?g)$/i.test(name)).sort()) {
  const input = path.join(sourceDir, file);
  const { width, height } = await sharp(input).metadata();
  const base = file.replace(/\.[^.]+$/, '');
  const variants = [];
  for (const target of WIDTHS.filter(value => value < width).concat(width)) {
    const name = `${base}-${target}.webp`;
    await sharp(input).resize({ width: target }).webp({ quality: 80, effort: 5 }).toFile(path.join(outputDir, name));
    variants.push({ src: `/images/optimized/${name}`, width: target });
  }
  manifest[`/images/${file}`] = { width, height, variants };
  console.log(`${file}: ${variants.map(item => item.width).join(', ')}`);
}
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${path.relative(root, manifestPath)}`);
