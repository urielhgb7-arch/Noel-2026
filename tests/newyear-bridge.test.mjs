/**
 * @file newyear-bridge.test.mjs
 * @brief Tests BDD/TDD pour le decompte Nouvel An 2027, la lueur progressive du point
 * de liaison lumineux, la redirection anti-boucle et les exigences UX/securite.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

test('1. BDD: computeNewYearState calcule calm, approaching, imminent et midnight', async () => {
  const { computeNewYearState, TARGET_NEW_YEAR_MS } = await import('../public/js/newyear-bridge.mjs');

  const calm = computeNewYearState(TARGET_NEW_YEAR_MS - (2 * 86400 + 3 * 3600 + 15 * 60 + 9) * 1000);
  assert.equal(calm.phase, 'calm');
  assert.equal(calm.isMidnight, false);
  assert.equal(calm.days, 2);
  assert.equal(calm.hours, 3);
  assert.equal(calm.minutes, 15);
  assert.equal(calm.seconds, 9);
  assert.equal(calm.label, '02j 03:15:09');
  assert.ok(calm.urgency >= 0.08 && calm.urgency <= 0.35);

  const approaching = computeNewYearState(TARGET_NEW_YEAR_MS - (25 * 60 + 4) * 1000);
  assert.equal(approaching.phase, 'approaching');
  assert.equal(approaching.label, '00:25:04');
  assert.ok(approaching.urgency > calm.urgency && approaching.urgency <= 0.8);

  const imminent = computeNewYearState(TARGET_NEW_YEAR_MS - 12 * 1000);
  assert.equal(imminent.phase, 'imminent');
  assert.equal(imminent.label, '00:12');
  assert.ok(imminent.urgency > approaching.urgency && imminent.urgency <= 1);

  const midnight = computeNewYearState(TARGET_NEW_YEAR_MS);
  assert.equal(midnight.phase, 'midnight');
  assert.equal(midnight.isMidnight, true);
  assert.equal(midnight.urgency, 1);
  assert.equal(midnight.label, '00:00');
});

test('2. BDD: shouldAutoRedirect bloque boucles, ?stay=1 et double redirection', async () => {
  const { shouldAutoRedirect, NEW_YEAR_REDIRECT_URL } = await import('../public/js/newyear-bridge.mjs');
  const midnight = { isMidnight: true };
  const notYet = { isMidnight: false };

  assert.equal(
    shouldAutoRedirect(notYet, {
      stay: false,
      hasRedirected: false,
      currentHref: 'https://minuit-a-labri.vercel.app/',
      targetUrl: NEW_YEAR_REDIRECT_URL,
    }),
    false
  );
  assert.equal(
    shouldAutoRedirect(midnight, {
      stay: true,
      hasRedirected: false,
      currentHref: 'https://minuit-a-labri.vercel.app/?stay=1',
      targetUrl: NEW_YEAR_REDIRECT_URL,
    }),
    false
  );
  assert.equal(
    shouldAutoRedirect(midnight, {
      stay: false,
      hasRedirected: true,
      currentHref: 'https://minuit-a-labri.vercel.app/',
      targetUrl: NEW_YEAR_REDIRECT_URL,
    }),
    false
  );
  assert.equal(
    shouldAutoRedirect(midnight, {
      stay: false,
      hasRedirected: false,
      currentHref: NEW_YEAR_REDIRECT_URL,
      targetUrl: NEW_YEAR_REDIRECT_URL,
    }),
    false
  );
  assert.equal(
    shouldAutoRedirect(midnight, {
      stay: false,
      hasRedirected: false,
      currentHref: 'https://minuit-a-labri.vercel.app/',
      targetUrl: NEW_YEAR_REDIRECT_URL,
    }),
    true
  );
});

test('3. BDD: lien manuel Nouvel An 2027 avec rel="noopener", beacon 2.5D et SW v31', () => {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(PUBLIC_DIR, 'css', 'immersion.css'), 'utf8');
  const sw = fs.readFileSync(path.join(PUBLIC_DIR, 'sw.js'), 'utf8');

  assert.match(html, /id="newyear-countdown-pill"[\s\S]{0,400}href="https:\/\/site-nouvel-an-2026-sooty\.vercel\.app\/"/);
  assert.match(html, /id="newyear-countdown-pill"[\s\S]{0,400}rel="noopener"/);
  assert.match(html, /id="newyear-countdown-eyebrow"/);
  assert.match(html, /id="newyear-beacon-25d"[\s\S]{0,400}href="https:\/\/site-nouvel-an-2026-sooty\.vercel\.app\/"/);
  assert.match(html, /id="newyear-beacon-25d"[\s\S]{0,400}rel="noopener"/);
  assert.match(css, /\.newyear-countdown-pill[\s\S]{0,600}min-height:\s*(4[4-9]|[5-9]\d)px/);
  assert.match(css, /\.newyear-countdown-pill:focus-visible/);
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]{0,1200}newyear-countdown-pill/);
  assert.ok(sw.includes('noel-2026-v32'), 'sw.js doit passer en noel-2026-v32');
  assert.ok(sw.includes("'/js/newyear-bridge.mjs'"), 'sw.js doit pre-cacher /js/newyear-bridge.mjs');
});

test('4. BDD: point de liaison lumineux present en 3D exterieur et dans la fenetre du salon', () => {
  const scene3d = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'scene-3d.mjs'), 'utf8');
  const interior3d = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'interior-3d.mjs'), 'utf8');
  const bridge = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'newyear-bridge.mjs'), 'utf8');

  assert.match(scene3d, /setNewYearUrgency/);
  assert.match(scene3d, /createDistantBeacon3D/);
  assert.match(interior3d, /drawDistantEsplanade/);
  assert.match(interior3d, /newYearUrgency/);

  for (const [name, txt] of [['newyear-bridge.mjs', bridge], ['scene-3d.mjs', scene3d], ['interior-3d.mjs', interior3d]]) {
    assert.equal(/\.innerHTML\b/.test(txt), false, `innerHTML interdit dans ${name}`);
    assert.equal(txt.includes('\u2014'), false, `Tiret cadratin interdit dans ${name}`);
  }
});
