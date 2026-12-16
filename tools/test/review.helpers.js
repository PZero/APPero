import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { STARTER_DIR } from './helpers.js';

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', png: 'image/png', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', md: 'text/markdown' };

export const BANNER_PAGE = `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Con banner</title></head>
<body><main><h1>Meteo con banner</h1><p>Previsioni.</p><a href="/privacy.html">Informativa</a></main>
<div id="cookie-banner" style="position:fixed;bottom:0;left:0;right:0;background:#fff;padding:12px;border-top:1px solid #000">
<p>Usiamo cookie di terze parti per le statistiche. Accetti?</p>
<button id="ok" style="width:200px;height:48px;background:#0a0;color:#fff">Accetta tutto</button>
<a href="#" id="no" style="font-size:10px">Rifiuta</a></div>
<script>
 document.cookie = 'tracker_id=abc123; path=/';
 localStorage.setItem('ga_client', 'xyz');
 fetch('http://${'${THIRD}'}/pixel.gif').catch(()=>{});
 document.getElementById('no').onclick = (e) => { e.preventDefault(); document.getElementById('cookie-banner').remove(); };
 document.getElementById('ok').onclick = () => { document.getElementById('cookie-banner').remove(); };
</script></body></html>`;

/** Serves kit/starter plus /banner.html on 127.0.0.1; /pixel.gif on a second server (a "third party" for the page). */
export async function startFixtureServers() {
  const third = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'image/gif', 'access-control-allow-origin': '*' }); res.end(Buffer.from('R0lGODlhAQABAAAAACw=', 'base64')); });
  await new Promise((r) => third.listen(0, 'localhost', r));
  const thirdHost = `localhost:${third.address().port}`;
  const main = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/banner.html') { res.writeHead(200, { 'content-type': TYPES.html }); res.end(BANNER_PAGE.replace('${THIRD}', thirdHost)); return; }
    const rel = decodeURIComponent(u.pathname.slice(1)) || 'index.html';
    const file = path.join(STARTER_DIR, rel);
    if (!file.startsWith(STARTER_DIR) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'content-type': TYPES[rel.split('.').pop()] || 'application/octet-stream' }); res.end(readFileSync(file));
  });
  await new Promise((r) => main.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${main.address().port}/`, close: () => { main.close(); third.close(); } };
}
