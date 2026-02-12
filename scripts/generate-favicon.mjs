/**
 * public/favicon.svg → public/favicon.ico (16, 32, 48px)
 * 사용: node scripts/generate-favicon.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const svgPath = path.join(root, 'public', 'favicon.svg');
const icoPath = path.join(root, 'public', 'favicon.ico');

const svg = fs.readFileSync(svgPath);
const sizes = [16, 32, 48];

const pngBuffers = await Promise.all(
  sizes.map((size) =>
    sharp(svg).resize(size, size).png().toBuffer()
  )
);

const ico = await pngToIco(pngBuffers);
fs.writeFileSync(icoPath, ico);
console.log('favicon.ico created at public/favicon.ico');
