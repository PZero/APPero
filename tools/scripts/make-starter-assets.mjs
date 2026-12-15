#!/usr/bin/env node
// Regenerates the PNG icons and store screenshots of kit/starter using headless Chrome.
// Usage: node tools/scripts/make-starter-assets.mjs   (needs google-chrome or CHROME_BIN)
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT } from '../lib/paths.js';

const run = promisify(execFile);
const chrome = process.env.CHROME_BIN || 'google-chrome';
const starter = path.join(ROOT, 'kit', 'starter');
const work = mkdtempSync(path.join(tmpdir(), 'appero-assets-'));

const art = (scale) => `
  <circle cx="256" cy="256" r="${210 * scale}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="${10 * scale}"/>
  <circle cx="256" cy="256" r="${168 * scale}" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="${10 * scale}"/>
  <circle cx="256" cy="256" r="${118 * scale}" fill="url(#orb)"/>`;
const svg = (bg, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9d8bff"/><stop offset=".55" stop-color="#6c5cff"/><stop offset="1" stop-color="#4433d6"/></linearGradient>
    <radialGradient id="orb" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e3deff"/></radialGradient>
  </defs>
  ${bg}${art(scale)}
</svg>`;
const rounded = svg('<rect width="512" height="512" rx="112" fill="url(#bg)"/>', 1);
const full = svg('<rect width="512" height="512" fill="url(#bg)"/>', 1);
const maskable = svg('<rect width="512" height="512" fill="url(#bg)"/>', 0.82);
writeFileSync(path.join(starter, 'icons', 'icon.svg'), rounded + '\n');

async function shot({ out, width, height, url, scale = 1, extra = [] }) {
  await run(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
    `--window-size=${width},${height}`, `--force-device-scale-factor=${scale}`, `--screenshot=${out}`, '--virtual-time-budget=2000', ...extra, url], {});
}
async function icon(name, source, size) {
  const f = path.join(work, `${name}.html`);
  writeFileSync(f, `<style>html,body{margin:0;background:transparent}img{display:block;width:${size}px;height:${size}px}</style><img src="data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}">`);
  await shot({ out: path.join(starter, 'icons', `${name}.png`), width: size, height: size, url: `file://${f}` });
}
await icon('icon-192', rounded, 192);
await icon('icon-512', rounded, 512);
await icon('icon-maskable-512', maskable, 512);
await icon('apple-touch-icon', full, 180);

// Serve the starter over HTTP: ES modules and the service worker do not run from file://
const server = createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  try {
    const body = readFileSync(path.join(starter, rel));
    const type = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', json: 'application/json', webmanifest: 'application/manifest+json' }[rel.split('.').pop()] || 'application/octet-stream';
    res.writeHead(200, { 'content-type': type }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const index = `http://127.0.0.1:${server.address().port}/index.html`;
const lang = ['--lang=en-US', '--accept-lang=en-US'];
await shot({ out: path.join(starter, 'store', 'phone-1.png'), width: 540, height: 960, scale: 2, url: `${index}#calm`, extra: lang });
await shot({ out: path.join(starter, 'store', 'phone-2.png'), width: 540, height: 960, scale: 2, url: `${index}#box`, extra: [...lang, '--force-dark-mode', '--enable-features=WebContentsForceDark'] });
await shot({ out: path.join(starter, 'store', 'desktop-1.png'), width: 1920, height: 1080, url: `${index}#sleep`, extra: lang });
server.close();
rmSync(work, { recursive: true, force: true });
console.log('assets written to', starter);
