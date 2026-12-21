#!/usr/bin/env node
/**
 * Generates the favicon set and the default Open Graph image from the official
 * INOSC logo/icon assets. Run with: npm run brand:assets
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

// Pango/librsvg needs a real font to render the social-card lettering.
// Red Hat Display (SIL OFL) lives in scripts/assets for this purpose.
const root = process.cwd();
const fontDir = path.join(root, 'scripts/assets');
const fontConfigPath = path.join(os.tmpdir(), 'inosc-fonts.conf');
const fontCachePath = path.join(os.tmpdir(), 'inosc-fontcache');
await fs.mkdir(fontCachePath, {recursive: true});
await fs.writeFile(
  fontConfigPath,
  `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>${fontDir}</dir>
  <cachedir>${fontCachePath}</cachedir>
  <config></config>
</fontconfig>
`
);
process.env.FONTCONFIG_FILE = fontConfigPath;
process.env.FONTCONFIG_PATH = fontDir;

const imagesDir = path.join(root, 'src/assets/images');
const faviconDir = path.join(imagesDir, 'favicon');
const ogDir = path.join(imagesDir, 'og');
await fs.mkdir(faviconDir, {recursive: true});
await fs.mkdir(ogDir, {recursive: true});

const iconSource = path.join(imagesDir, 'inosc-icon.gif');
const iconBuffer = await sharp(iconSource).png().toBuffer();

const iconOutputs: Array<[string, number]> = [
  ['favicon-16x16.png', 16],
  ['favicon-32x32.png', 32],
  ['favicon-48x48.png', 48],
  ['apple-touch-icon.png', 180],
  ['icon-192x192.png', 192],
  ['icon-512x512.png', 512]
];

for (const [name, size] of iconOutputs) {
  let pipeline = sharp(iconBuffer).resize(size, size, {fit: 'contain'});
  if (name === 'apple-touch-icon.png') {
    pipeline = sharp(iconBuffer)
      .resize(size, size, {fit: 'contain'})
      .flatten({background: '#ffffff'});
  }
  await pipeline.png().toFile(path.join(faviconDir, name));
  console.log('wrote', `src/assets/images/favicon/${name}`);
}

// Maskable icon needs a safe zone inside the 512px canvas.
const maskableIcon = await sharp(iconBuffer).resize(360, 360, {fit: 'contain'}).png().toBuffer();
await sharp({
  create: {width: 512, height: 512, channels: 4, background: '#002060'}
})
  .composite([{input: maskableIcon, gravity: 'center'}])
  .png()
  .toFile(path.join(faviconDir, 'maskable-icon.png'));
console.log('wrote src/assets/images/favicon/maskable-icon.png');

// ---- Transparent, recoloured logo variants -----------------------------
// The WordPress export of the main logo is opaque on a pale background.
// Convert its luminance into alpha so the same artwork works directly on
// light and dark surfaces.
const logoSrc = path.join(imagesDir, 'inosc-logo.png');
const {data: logoData, info: logoInfo} = await sharp(logoSrc).ensureAlpha().raw().toBuffer({resolveWithObject: true});
const makeLogo = async (rgb: number[], filename: string): Promise<void> => {
  const buffer = Buffer.alloc(logoData.length);
  for (let i = 0; i < logoData.length; i += 4) {
    const lum = 0.299 * logoData[i] + 0.587 * logoData[i + 1] + 0.114 * logoData[i + 2];
    const alpha = Math.max(0, Math.min(255, Math.round((238 - lum) * 2.2)));
    buffer[i] = rgb[0];
    buffer[i + 1] = rgb[1];
    buffer[i + 2] = rgb[2];
    buffer[i + 3] = alpha;
  }
  await sharp(buffer, {raw: {width: logoInfo.width, height: logoInfo.height, channels: 4}})
    .png({compressionLevel: 9})
    .toFile(path.join(imagesDir, filename));
  console.log('wrote', `src/assets/images/${filename}`);
};
await makeLogo([0, 32, 96], 'inosc-logo-transparent.png');
await makeLogo([255, 255, 255], 'inosc-logo-white.png');

// ---- Default Open Graph / social sharing image -------------------------
const logoBuffer = await sharp(path.join(imagesDir, 'inosc-logo-white.png'))
  .resize({height: 96})
  .png()
  .toBuffer();
const worldBuffer = await sharp(path.join(imagesDir, 'inosc-world.png'))
  .resize(1200, 630, {fit: 'cover'})
  .modulate({brightness: 0.3})
  .png()
  .toBuffer();

const overlaySvg = Buffer.from(`
<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#002060" stop-opacity="0.98"/>
      <stop offset="1" stop-color="#0b3278" stop-opacity="0.88"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#fade)"/>
  <rect x="72" y="548" width="96" height="6" rx="3" fill="#f0b541"/>
  <text x="72" y="430" fill="#ffffff" font-family="Red Hat Display, DejaVu Sans, Arial, Helvetica, sans-serif" font-size="58" font-weight="700" letter-spacing="-1">Open Science &amp; Scholarship</text>
  <text x="72" y="500" fill="#ffffff" font-family="Red Hat Display, DejaVu Sans, Arial, Helvetica, sans-serif" font-size="58" font-weight="700" letter-spacing="-1">Communities worldwide</text>
  <text x="72" y="594" fill="#d8e2f3" font-family="Red Hat Display, DejaVu Sans, Arial, Helvetica, sans-serif" font-size="24">osc-international.com</text>
</svg>
`);

await sharp({
  create: {width: 1200, height: 630, channels: 3, background: '#002060'}
})
  .composite([
    {input: worldBuffer, top: 0, left: 0},
    {input: overlaySvg, top: 0, left: 0},
    {input: logoBuffer, top: 68, left: 72}
  ])
  .jpeg({quality: 86, mozjpeg: true})
  .toFile(path.join(ogDir, 'inosc-opengraph-default.jpg'));
console.log('wrote src/assets/images/og/inosc-opengraph-default.jpg');
