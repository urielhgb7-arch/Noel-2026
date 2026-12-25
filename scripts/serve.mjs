#!/usr/bin/env node
/**
 * @file serve.mjs
 * @brief Serveur statique local minimal (zero dependance) reproduisant les
 * en-tetes de securite de vercel.json pour les tests et la previsualisation.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const PORT = Number(process.env.PORT ?? 4173);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.json': 'application/json; charset=utf-8',
  '.enc': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const CSP_HEADER =
  "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' blob: data:; connect-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'";

/**
 * @brief Applique les en-tetes de securite communs a chaque reponse locale.
 * @param {http.ServerResponse} res Reponse HTTP.
 * @param {string} reqPath Chemin URL normalise.
 * @return {void}
 */
function applyHeaders(res, reqPath) {
  res.setHeader('Content-Security-Policy', CSP_HEADER);
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (reqPath.startsWith('/cards/')) {
    res.setHeader('Cache-Control', 'no-store, private');
  }
  if (reqPath === '/sw.js') {
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Service-Worker-Allowed', '/');
  }
}

const SHORT_REDIRECTS = (() => {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
    const map = new Map();
    if (Array.isArray(cfg.redirects)) {
      for (const r of cfg.redirects) {
        if (typeof r.source === 'string' && typeof r.destination === 'string') {
          map.set(r.source, r.destination);
        }
      }
    }
    return map;
  } catch {
    return new Map();
  }
})();

/**
 * @brief Cree et demarre le serveur HTTP local sur 127.0.0.1.
 * @param {number} port Port d'ecoute souhaite.
 * @return {http.Server} Instance serveur demarree.
 */
export function startLocalServer(port = PORT) {
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Methode non autorisee');
      return;
    }
    const rawUrl = (req.url ?? '/').split('?')[0];
    let decoded;
    try {
      decoded = decodeURIComponent(rawUrl);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Requete invalide');
      return;
    }
    const redirectTarget = SHORT_REDIRECTS.get(decoded.toLowerCase());
    if (redirectTarget) {
      const qs = (req.url ?? '').includes('?') ? `?${(req.url ?? '').split('?')[1]}` : '';
      const dest = redirectTarget.replace('/#', `/${qs}#`);
      applyHeaders(res, decoded);
      res.writeHead(302, { Location: dest });
      res.end();
      return;
    }
    const reqPath = decoded === '/' ? '/index.html' : decoded;
    const resolved = path.resolve(PUBLIC_DIR, `.${reqPath}`);

    applyHeaders(res, reqPath);
    if (!resolved.startsWith(PUBLIC_DIR + path.sep) || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Introuvable');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(resolved).pipe(res);
  });

  server.listen(port, '127.0.0.1', () => {
    const addr = server.address();
    const activePort = typeof addr === 'object' && addr ? addr.port : port;
    process.stdout.write(`[serve] http://127.0.0.1:${activePort}/ (apercu: http://127.0.0.1:${activePort}/?preview)\n`);
  });
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startLocalServer();
}
