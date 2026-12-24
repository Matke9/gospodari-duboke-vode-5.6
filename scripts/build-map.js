#!/usr/bin/env node
// Exports art/map.svg to the WebP images the game shows: public/map/map-3840.webp and public/map/map-1920.webp.
// Uses the Chromium that Playwright drives, so no image library is needed. Playwright is a build-time tool only.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ART } from '../public/theme/layout.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SRC = join(ROOT, 'art', 'map.svg'), OUT = join(ROOT, 'public', 'map');
const QUALITY = 0.8, WIDTHS = [3840, 1920];
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = createRequire(join(process.cwd(), 'x.js'))('playwright'); }

mkdirSync(OUT, { recursive: true });
const browser = await playwright.chromium.launch();
const page = await browser.newPage({ viewport: { width: ART.w, height: ART.h }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(SRC).href, { waitUntil: 'load', timeout: 120000 });
const png = await page.screenshot({ type: 'png', timeout: 120000 });
await page.goto('about:blank'); await page.setContent('<canvas></canvas>');
for (const w of WIDTHS) {
  const h = Math.round(w * ART.h / ART.w);
  const data = await page.evaluate(async ({ b64, w, h, q }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.querySelector('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/webp', q).split(',')[1];
  }, { b64: png.toString('base64'), w, h, q: QUALITY });
  const file = join(OUT, `map-${w}.webp`); writeFileSync(file, Buffer.from(data, 'base64'));
  console.log(`${file}: ${(statSync(file).size / 1024).toFixed(0)} KB`);
}
await browser.close();
