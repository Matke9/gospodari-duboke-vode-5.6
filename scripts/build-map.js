#!/usr/bin/env node
// Exports art/map.svg to the WebP images the game shows: public/map/map-3840.webp and public/map/map-1920.webp,
// and the module insets art/inset-*.svg to public/map/inset-*.webp at twice their board size (they keep their transparent torn edge).
// Uses the Chromium that Playwright drives, so no image library is needed. Playwright is a build-time tool only.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ART } from '../public/theme/layout.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SRC = join(ROOT, 'art', 'map.svg'), OUT = join(ROOT, 'public', 'map');
const QUALITY = 0.8, WIDTHS = [3840, 1920], INSETS = ['market', 'vaults'], INSET_SCALE = 2;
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
for (const k of INSETS) {
  const src = join(ROOT, 'art', `inset-${k}.svg`), [, w, h] = /viewBox="0 0 (\d+) (\d+)"/.exec(readFileSync(src, 'utf8')).map(Number);
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: INSET_SCALE });
  await p.goto(pathToFileURL(src).href, { waitUntil: 'load' });
  const shot = await p.screenshot({ type: 'png', omitBackground: true });
  await p.goto('about:blank'); await p.setContent('<canvas></canvas>');
  const data = await p.evaluate(async ({ b64, q }) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.querySelector('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); return c.toDataURL('image/webp', q).split(',')[1]; }, { b64: shot.toString('base64'), q: QUALITY });
  const file = join(OUT, `inset-${k}.webp`); writeFileSync(file, Buffer.from(data, 'base64'));
  console.log(`${file}: ${(statSync(file).size / 1024).toFixed(0)} KB`);
  await p.close();
}
await browser.close();
