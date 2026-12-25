/**
 * @file pwa.test.mjs
 * @brief Verifie le manifeste PWA, les URL pre-cachees du Service Worker, les budgets
 * de taille Blender GLB/WebP, l'absence de three.js en preload mobile, zero innerHTML et zero tiret cadratin.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

test('1. manifest.webmanifest valide et coherent', () => {
  const manifestPath = path.join(PUBLIC_DIR, 'manifest.webmanifest');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.name, "Minuit à l'Abri");
  assert.equal(manifest.short_name, 'Minuit');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.background_color, '#0E1728');
  assert.equal(manifest.theme_color, '#0E1728');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.some((i) => i.src === '/favicon.svg'));
});

test('2. sw.js pre-cache le shell complet sans three.js ni .glb', () => {
  const swText = fs.readFileSync(path.join(PUBLIC_DIR, 'sw.js'), 'utf8');
  assert.ok(swText.includes('noel-2026-v30'), 'Version de cache noel-2026-v30 attendue');
  const match = swText.match(/const SHELL_URLS = \[([\s\S]*?)\];/);
  assert.ok(match, 'SHELL_URLS doit etre declare');
  const urls = Array.from(match[1].matchAll(/'([^']+)'/g), (m) => m[1]);
  assert.ok(urls.length >= 20);
  for (const url of urls) {
    assert.equal(url.includes('three'), false, `three.js ne doit pas etre pre-cache (${url})`);
    assert.equal(url.endsWith('.glb'), false, `.glb ne doit pas etre pre-cache (${url})`);
    if (url !== '/') {
      const diskPath = path.join(PUBLIC_DIR, url.replace(/^\//, ''));
      assert.equal(fs.existsSync(diskPath), true, `Fichier pre-cache introuvable: ${url}`);
    }
  }
});

test('3. Budgets de poids Blender 3D GLB et 2.5D WebP respectes (anciens PNG supprimes)', () => {
  const chaletGlb = fs.statSync(path.join(PUBLIC_DIR, 'assets', '3d', 'chalet.glb')).size / 1024;
  const sapinGlb = fs.statSync(path.join(PUBLIC_DIR, 'assets', '3d', 'sapin.glb')).size / 1024;
  const bonhommeGlb = fs.statSync(path.join(PUBLIC_DIR, 'assets', '3d', 'bonhomme.glb')).size / 1024;
  const pereNoelGlb = fs.statSync(path.join(PUBLIC_DIR, 'assets', '3d', 'pere-noel.glb')).size / 1024;
  const chaletWebp = fs.statSync(path.join(PUBLIC_DIR, 'assets', '25d', 'chalet-25d.webp')).size / 1024;
  const sapinWebp = fs.statSync(path.join(PUBLIC_DIR, 'assets', '25d', 'sapin-25d.webp')).size / 1024;
  const pereNoelWebp = fs.statSync(path.join(PUBLIC_DIR, 'assets', '25d', 'pere-noel-25d.webp')).size / 1024;

  assert.ok(chaletGlb < 240, `chalet.glb trop lourd: ${chaletGlb.toFixed(1)} Ko`);
  assert.ok(sapinGlb < 160, `sapin.glb trop lourd: ${sapinGlb.toFixed(1)} Ko`);
  assert.ok(bonhommeGlb < 90, `bonhomme.glb trop lourd: ${bonhommeGlb.toFixed(1)} Ko`);
  assert.ok(pereNoelGlb < 180, `pere-noel.glb trop lourd: ${pereNoelGlb.toFixed(1)} Ko`);
  assert.ok(chaletWebp < 100, `chalet-25d.webp trop lourd: ${chaletWebp.toFixed(1)} Ko`);
  assert.ok(sapinWebp < 100, `sapin-25d.webp trop lourd: ${sapinWebp.toFixed(1)} Ko`);
  assert.ok(pereNoelWebp < 100, `pere-noel-25d.webp trop lourd: ${pereNoelWebp.toFixed(1)} Ko`);

  assert.equal(fs.existsSync(path.join(PUBLIC_DIR, 'assets', '25d', 'chalet-25d.png')), false);
  assert.equal(fs.existsSync(path.join(PUBLIC_DIR, 'assets', '25d', 'sapin-25d.png')), false);
});

test('4. scene-3d.mjs et interior-3d.mjs n importent jamais three.js en statique et zero innerHTML / tiret cadratin', () => {
  const scene3d = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'scene-3d.mjs'), 'utf8');
  const interior3d = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'interior-3d.mjs'), 'utf8');
  assert.equal(/^\s*import\s+.*three\.module\.js/m.test(scene3d), false, 'Import statique three.js interdit');
  assert.equal(/^\s*import\s+.*three\.module\.js/m.test(interior3d), false, 'Import statique three.js interdit');

  const files = [
    'public/index.html',
    'public/sw.js',
    'public/css/loader.css',
    'public/css/immersion.css',
    'public/css/collectors.css',
    'public/css/vip-cards.css',
    'public/css/morning-public.css',
    'public/js/loader.mjs',
    'public/js/public-styles.mjs',
    'public/js/scene-3d.mjs',
    'public/js/interior-3d.mjs',
    'public/js/immersion-ui.mjs',
    'public/js/sky.mjs',
    'public/js/countdown-particles.mjs',
    'public/js/card-effects.mjs',
    'public/js/card-templates.mjs',
    'public/js/card-templates-vip.mjs',
    'public/js/card-png.mjs',
    'public/js/card-png-vip.mjs',
    'public/js/card-render.mjs',
    'public/js/app.mjs',
    'public/js/wrapped.mjs',
    'scripts/serve.mjs',
  ];
  for (const rel of files) {
    const content = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    assert.equal(/\.innerHTML\b/.test(content), false, `innerHTML detecte dans ${rel}`);
    assert.equal(content.includes('\u2014'), false, `Tiret cadratin detecte dans ${rel}`);
  }
});

test('5. Textes nuit d harmattan (absent) bien en place sans nuit d hiver residuelle', () => {
  const appText = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'app.mjs'), 'utf8');
  const wrappedText = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'wrapped.mjs'), 'utf8');
  const htmlText = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const reHarmattan = /nuit d\\?'harmattan \(absent\)/;
  assert.match(appText, reHarmattan);
  assert.match(wrappedText, reHarmattan);
  assert.match(htmlText, reHarmattan);
  assert.equal(/nuit d['\\]?hiver/i.test(appText), false);
  assert.equal(/nuit d['\\]?hiver/i.test(wrappedText), false);
  assert.equal(/nuit d['\\]?hiver/i.test(htmlText), false);
});

test('6. Polices auto-hebergees WOFF2 (zero Google Fonts externe) et pre-cache SW', () => {
  const fontsCssPath = path.join(PUBLIC_DIR, 'css', 'fonts.css');
  assert.equal(fs.existsSync(fontsCssPath), true, 'public/css/fonts.css manquant');
  const fontsCss = fs.readFileSync(fontsCssPath, 'utf8');
  assert.ok(fontsCss.includes('font-display: swap'), 'font-display: swap requis');

  const expectedFonts = [
    'cormorant-garamond-normal-latin.woff2',
    'cormorant-garamond-italic-latin.woff2',
    'dm-sans-normal-latin.woff2',
    'jetbrains-mono-normal-latin.woff2',
  ];
  const swText = fs.readFileSync(path.join(PUBLIC_DIR, 'sw.js'), 'utf8');
  let totalKb = 0;
  for (const fontFile of expectedFonts) {
    const full = path.join(PUBLIC_DIR, 'fonts', fontFile);
    assert.equal(fs.existsSync(full), true, `Police manquante: ${fontFile}`);
    totalKb += fs.statSync(full).size / 1024;
    assert.ok(fontsCss.includes(`/fonts/${fontFile}`), `${fontFile} non reference dans fonts.css`);
    assert.ok(swText.includes(`'/fonts/${fontFile}'`), `${fontFile} non pre-cache dans sw.js`);
  }
  assert.ok(totalKb <= 155, `Polices trop lourdes: ${totalKb.toFixed(1)} Ko`);

  const noGoogleRefs = [
    'public/index.html',
    'public/sw.js',
    'vercel.json',
    'scripts/serve.mjs',
  ];
  for (const rel of noGoogleRefs) {
    const txt = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    assert.equal(/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(txt), false, `Google Fonts encore present dans ${rel}`);
  }
  assert.ok(
    fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8').includes('/css/fonts.css'),
    'index.html doit charger /css/fonts.css'
  );
  assert.ok(swText.includes("'/css/fonts.css'"), 'sw.js doit pre-cacher /css/fonts.css');
});

test('7. Detection automatique des connexions lentes dans scene-3d.mjs et timeout fonts dans loader.mjs', async () => {
  const { isSlowConnection, shouldUseWebGL } = await import('../public/js/scene-3d.mjs');
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;

  const setNavigator = (conn) => {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { deviceMemory: 8, hardwareConcurrency: 8, connection: conn },
    });
  };

  try {
    globalThis.window = /** @type {any} */ ({
      matchMedia: () => ({ matches: false }),
      WebGLRenderingContext: function MockWebGL() {},
    });
    globalThis.document = /** @type {any} */ ({
      createElement: () => ({ getContext: () => ({}) }),
    });

    setNavigator(undefined);
    assert.equal(isSlowConnection(), false);
    assert.equal(shouldUseWebGL(), true);

    setNavigator({ saveData: true, effectiveType: '4g', downlink: 10 });
    assert.equal(isSlowConnection(), true);
    assert.equal(shouldUseWebGL(), false);

    setNavigator({ saveData: false, effectiveType: '2g', downlink: 0.5 });
    assert.equal(isSlowConnection(), true);
    assert.equal(shouldUseWebGL(), false);

    setNavigator({ saveData: false, effectiveType: 'slow-2g', downlink: 0.05 });
    assert.equal(isSlowConnection(), true);
    assert.equal(shouldUseWebGL(), false);

    setNavigator({ saveData: false, effectiveType: '3g', downlink: 0.2 });
    assert.equal(isSlowConnection(), true);
    assert.equal(shouldUseWebGL(), false);

    setNavigator({ saveData: false, effectiveType: '4g', downlink: 10 });
    assert.equal(isSlowConnection(), false);
    assert.equal(shouldUseWebGL(), true);
  } finally {
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    }
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }

  const loaderText = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'loader.mjs'), 'utf8');
  assert.ok(loaderText.includes('Promise.race'), 'loader.mjs doit borner document.fonts.ready avec Promise.race');
});
