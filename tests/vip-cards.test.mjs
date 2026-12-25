/**
 * @file vip-cards.test.mjs
 * @brief Suite de tests BDD/TDD (node:test) pour les cartes VIP (styles papillon,
 * rose-velours, minimal-atelier), la validation crypto, l'absence de fuites
 * nominales, les assets WebP, l'inclinaison 3D douce et les contrastes WCAG AAA.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  contrastRatio,
  decryptCardPayload,
  encryptCardPayload,
  generateCardId,
  generateKeyBytes,
  validateCardPayload,
} from '../public/js/crypto.mjs';
import { COLLECTOR_TEMPLATES } from '../public/js/card-templates.mjs';
import { attachCardTilt } from '../public/js/card-render.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VIP_STYLES = [
  'papillon',
  'rose-velours',
  'minimal-atelier',
  'mode-africaine',
  'bleu-multivers',
  'byuna-violet',
  'nuit-enneigee',
];

/**
 * @brief Collecte recursivement tous les fichiers reguliers d'un dossier.
 * @param {string} dir Dossier racine a parcourir.
 * @return {string[]} Liste des chemins absolus des fichiers.
 */
function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

/**
 * @brief Construit un payload de carte valide de base pour les tests BDD.
 * @param {Record<string, unknown>} [overrides] Champs supplementaires ou surcharges.
 * @return {Record<string, unknown>} Payload pret a valider ou chiffrer.
 */
function buildBaseCardPayload(overrides = {}) {
  return {
    prenom: 'Camille',
    couleur: '#26123B',
    type: 'special',
    texte: 'Joyeux Noel et belle annee lumineuse.',
    ...overrides,
  };
}

/**
 * @brief Cree un faux DOM minimal pour tester attachCardTilt sans navigateur.
 * @return {{ cardEl: any, stageProps: Map<string, string>, trigger: (type: string, ev: any) => void }}
 */
function createMockTiltCard() {
  const listeners = new Map();
  const stageProps = new Map();
  const stageClasses = new Set();
  const cardClasses = new Set();

  const stageEl = {
    style: {
      setProperty: (key, val) => stageProps.set(key, String(val)),
    },
    classList: {
      add: (cls) => stageClasses.add(cls),
      remove: (cls) => stageClasses.delete(cls),
    },
  };

  const cardEl = {
    closest: (selector) => (selector === '.tilt-stage' ? stageEl : null),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 320 }),
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: (type) => listeners.delete(type),
    classList: {
      add: (cls) => cardClasses.add(cls),
      remove: (cls) => cardClasses.delete(cls),
    },
    style: {
      setProperty: (key, val) => stageProps.set(key, String(val)),
    },
  };

  const trigger = (type, ev) => {
    const fn = listeners.get(type);
    if (fn) fn(ev);
  };

  return { cardEl, stageProps, trigger };
}

test('1. BDD: Given une carte valide avec style VIP ou omis, When validation et AES-256-GCM s executent, Then style est preserve exactement ou omis', async () => {
  for (const style of VIP_STYLES) {
    const raw = buildBaseCardPayload({ style });
    const validated = validateCardPayload(raw);
    assert.equal(validated.style, style, `validateCardPayload doit preserver style="${style}"`);

    const cardId = generateCardId();
    const keyBytes = generateKeyBytes();
    const envelope = await encryptCardPayload(raw, cardId, keyBytes);
    const decrypted = await decryptCardPayload(envelope, cardId, keyBytes);
    assert.equal(decrypted.style, style, `decryptCardPayload doit preserver style="${style}"`);
  }

  // Cas style omis : reste valide et le champ style reste absent
  const withoutStyle = buildBaseCardPayload();
  const validatedOmitted = validateCardPayload(withoutStyle);
  assert.equal(Object.hasOwn(validatedOmitted, 'style'), false, 'style omis ne doit pas etre ajoute');

  const cardId = generateCardId();
  const keyBytes = generateKeyBytes();
  const decryptedOmitted = await decryptCardPayload(
    await encryptCardPayload(withoutStyle, cardId, keyBytes),
    cardId,
    keyBytes
  );
  assert.equal(Object.hasOwn(decryptedOmitted, 'style'), false, 'style omis doit rester absent apres dechiffrement');
});

test('2. BDD: Given un style invalide, When validateCardPayload est appele, Then une erreur /Style de carte invalide/ est levee', () => {
  const invalidStyles = ['inconnu', 'cristina', 123, '<script>'];
  for (const badStyle of invalidStyles) {
    assert.throws(
      () => validateCardPayload(buildBaseCardPayload({ style: badStyle })),
      /Style de carte invalide/,
      `Style invalide attendu pour ${JSON.stringify(badStyle)}`
    );
  }
});

test('3. BDD: Given VIP_TEMPLATES de card-templates-vip.mjs, Then il contient exactement les 3 styles VIP avec libelles neutres', async () => {
  const mod = await import('../public/js/card-templates-vip.mjs');
  assert.ok(Array.isArray(mod.VIP_TEMPLATES), 'VIP_TEMPLATES doit etre un tableau exporte');
  assert.deepEqual(
    mod.VIP_TEMPLATES.map((t) => t.id),
    VIP_STYLES,
    'VIP_TEMPLATES doit contenir exactement papillon, rose-velours et minimal-atelier'
  );

  const forbiddenTerms = ['exau', 'mela', 'ade', 'cristina', 'leslie', 'cilies', 'berenice', 'byuna', 'edition', 'édition', '25', '2026', 'déc', 'dec'];
  for (const tpl of mod.VIP_TEMPLATES) {
    assert.equal(typeof tpl.label, 'string', `label manquant pour ${tpl.id}`);
    const label = tpl.label.trim();
    assert.ok(label.length > 0, `label vide pour ${tpl.id}`);
    const lower = label.toLowerCase();
    for (const term of forbiddenTerms) {
      assert.equal(
        lower.includes(term),
        false,
        `Libelle "${label}" ne doit pas mentionner "${term}"`
      );
    }
  }
});

test('4. BDD: Given COLLECTOR_TEMPLATES de card-templates.mjs, Then il reste inchange a rouge, neige, nuit', () => {
  assert.deepEqual(
    COLLECTOR_TEMPLATES.map((t) => t.id),
    ['rouge', 'neige', 'nuit']
  );
});

test('5. BDD: Given les sources VIP JS et CSS, Then zero innerHTML, zero tiret cadratin et zero texte parasite', () => {
  const targetFiles = [
    path.join(ROOT_DIR, 'public', 'js', 'card-templates-vip.mjs'),
    path.join(ROOT_DIR, 'public', 'js', 'card-png-vip.mjs'),
    path.join(ROOT_DIR, 'public', 'js', 'card-effects.mjs'),
    path.join(ROOT_DIR, 'public', 'css', 'vip-cards.css'),
  ];

  const domInjectionProp = ['.', 'inner', 'HTML'].join('');
  const forbiddenTexts = [
    'édition',
    'chiot & câlins',
    'dix mois',
    '25 déc',
    'déposé sous le sapin',
    'rendez-vous le 1er',
    'fait en 2h',
  ];

  for (const filePath of targetFiles) {
    assert.equal(fs.existsSync(filePath), true, `Fichier manquant : ${path.relative(ROOT_DIR, filePath)}`);
    const content = fs.readFileSync(filePath, 'utf8');
    assert.equal(content.includes(domInjectionProp), false, `Usage DOM interdit dans ${filePath}`);
    assert.equal(content.includes('\u2014'), false, `Tiret cadratin interdit dans ${filePath}`);

    const lower = content.toLowerCase();
    for (const text of forbiddenTexts) {
      assert.equal(
        lower.includes(text),
        false,
        `Texte parasite "${text}" detecte dans ${path.relative(ROOT_DIR, filePath)}`
      );
    }
  }
});

test('6. BDD: Given card-render.mjs et vip-cards.css, Then inclinaison pointeur <= 5 deg et respiration au repos <= 3.5 deg', () => {
  const previousWindow = globalThis.window;
  globalThis.window = /** @type {any} */ ({
    matchMedia: () => ({ matches: false }),
    addEventListener: () => {},
    removeEventListener: () => {},
  });

  try {
    const { cardEl, stageProps, trigger } = createMockTiltCard();
    const tiltCtrl = attachCardTilt(cardEl);
    trigger('pointermove', { pointerType: 'mouse', buttons: 1, clientX: 200, clientY: 320 });

    const rxRaw = stageProps.get('--rx');
    const ryRaw = stageProps.get('--ry');
    assert.ok(rxRaw && ryRaw, 'attachCardTilt doit definir --rx et --ry');

    const rxDeg = Math.abs(parseFloat(rxRaw));
    const ryDeg = Math.abs(parseFloat(ryRaw));
    assert.ok(Number.isFinite(rxDeg) && rxDeg <= 5, `--rx (${rxRaw}) doit etre <= 5 deg`);
    assert.ok(Number.isFinite(ryDeg) && ryDeg <= 5, `--ry (${ryRaw}) doit etre <= 5 deg`);
    tiltCtrl.destroy();
  } finally {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
  }

  const vipCssPath = path.join(ROOT_DIR, 'public', 'css', 'vip-cards.css');
  assert.equal(fs.existsSync(vipCssPath), true, 'public/css/vip-cards.css doit exister');
  const vipCss = fs.readFileSync(vipCssPath, 'utf8');
  const breatheMatch = vipCss.match(/@keyframes\s+vip-card-breathe\s*\{([\s\S]*?\})\s*\}/);
  assert.ok(breatheMatch, 'vip-cards.css doit definir @keyframes vip-card-breathe');

  const breatheBlock = breatheMatch[1];
  const rotateMatches = [...breatheBlock.matchAll(/rotate[XY]\(\s*(-?\d+(?:\.\d+)?)deg\s*\)/g)];
  assert.ok(rotateMatches.length > 0, '@keyframes vip-card-breathe doit contenir des angles rotateX/rotateY');
  for (const match of rotateMatches) {
    const deg = Math.abs(parseFloat(match[1]));
    assert.ok(deg <= 3.5, `Angle de respiration (${match[0]}) doit etre <= 3.5 deg`);
  }
});

test('7. BDD: Given public/assets/vip/, Then noms anonymises et tous les /assets/vip/*.webp references existent sur disque', () => {
  const vipAssetsDir = path.join(ROOT_DIR, 'public', 'assets', 'vip');
  assert.equal(fs.existsSync(vipAssetsDir), true, 'Le dossier public/assets/vip/ doit exister');

  const assetFiles = walkFiles(vipAssetsDir);
  const webpFiles = assetFiles.filter((file) => file.toLowerCase().endsWith('.webp'));
  assert.ok(webpFiles.length > 0, 'public/assets/vip/ doit contenir au moins un fichier .webp');

  const forbiddenNameTokens = ['exau', 'mela', 'ade', 'cristina', 'leslie', 'cilies', 'berenice', 'byuna'];
  for (const file of assetFiles) {
    const base = path.basename(file).toLowerCase();
    for (const token of forbiddenNameTokens) {
      assert.equal(
        base.includes(token),
        false,
        `Nom de fichier VIP non autorise (${base}) contenant "${token}"`
      );
    }
  }

  const refSources = [
    path.join(ROOT_DIR, 'public', 'js', 'card-templates-vip.mjs'),
    path.join(ROOT_DIR, 'public', 'js', 'card-effects.mjs'),
  ];
  const referencedPaths = new Set();
  for (const srcPath of refSources) {
    assert.equal(fs.existsSync(srcPath), true, `Source manquante : ${path.relative(ROOT_DIR, srcPath)}`);
    const src = fs.readFileSync(srcPath, 'utf8');
    const matches = src.match(/\/assets\/vip\/[A-Za-z0-9_.-]+\.webp/g) ?? [];
    for (const ref of matches) {
      referencedPaths.add(ref);
    }
  }

  assert.ok(referencedPaths.size > 0, 'Au moins un chemin /assets/vip/*.webp doit etre reference');
  for (const ref of referencedPaths) {
    const diskPath = path.join(ROOT_DIR, 'public', ref.slice(1));
    assert.equal(fs.existsSync(diskPath), true, `Asset WebP reference introuvable sur disque : ${ref}`);
  }
});

test('8. BDD: Given les palettes VIP (papillon, rose-velours, minimal-atelier), Then contrastRatio WCAG 2.1 atteint >= 7.0 (AAA) sur chaque fond', () => {
  const vipPalettes = [
    { name: 'papillon lavande clair', bg: '#F8F3FF', ink: '#26123B' },
    { name: 'papillon lavande soutenu', bg: '#DFC8F7', ink: '#26123B' },
    { name: 'rose-velours rose clair', bg: '#FFF4F7', ink: '#360E1D' },
    { name: 'rose-velours rose soutenu', bg: '#F1C1D3', ink: '#360E1D' },
    { name: 'minimal-atelier coton', bg: '#FAF7F2', ink: '#222124' },
    { name: 'mode-africaine rouge clair', bg: '#FFF5F2', ink: '#350B14' },
    { name: 'mode-africaine rouge soutenu', bg: '#F3C9C0', ink: '#350B14' },
    { name: 'bleu-multivers bleu clair', bg: '#F2F7FF', ink: '#102447' },
    { name: 'bleu-multivers bleu soutenu', bg: '#BFD6F8', ink: '#102447' },
    { name: 'byuna-violet lavande clair', bg: '#F7F2FD', ink: '#24113B' },
    { name: 'byuna-violet lavande soutenu', bg: '#D6C3F2', ink: '#24113B' },
  ];

  for (const pair of vipPalettes) {
    const ratio = contrastRatio(pair.bg, pair.ink);
    assert.ok(
      ratio >= 7.0,
      `Contraste AAA insuffisant pour ${pair.name} (${pair.bg} / ${pair.ink}) : ${ratio.toFixed(2)}`
    );
  }
});

test('9. BDD: Given public-styles.mjs, Then 3 styles publics, 3 messages et 8 stickers WebP existent sur disque', async () => {
  const mod = await import('../public/js/public-styles.mjs');
  assert.deepEqual(
    mod.PUBLIC_EXTRA_TEMPLATES.map((t) => t.id),
    ['soleil', 'azur', 'envolee']
  );
  assert.equal(mod.PUBLIC_MESSAGES.length, 6);
  const uniqueTexts = new Set(mod.PUBLIC_MESSAGES.map((m) => m.texte));
  assert.equal(uniqueTexts.size, 6, 'Les 6 messages publics doivent tous etre differents');
  for (const msg of mod.PUBLIC_MESSAGES) {
    assert.ok(msg.label.trim().length > 0);
    assert.ok(msg.texte.trim().length > 40);
  }
  const src = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'public-styles.mjs'), 'utf8');
  const refs = new Set(src.match(/[A-Za-z0-9_.-]+\.webp/g) ?? []);
  assert.ok(refs.size >= 8, `Au moins 8 references WebP attendues dans public-styles.mjs (trouve: ${refs.size})`);
  for (const name of refs) {
    const diskPath = path.join(ROOT_DIR, 'public', 'assets', 'vip', name);
    assert.equal(fs.existsSync(diskPath), true, `Sticker public introuvable : /assets/vip/${name}`);
  }
  const tplSrc = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'card-templates.mjs'), 'utf8');
  const classicRefs = new Set(tplSrc.match(/[A-Za-z0-9_.-]+\.webp/g) ?? []);
  assert.ok(classicRefs.size >= 8, `Au moins 8 stickers classiques attendus (trouve: ${classicRefs.size})`);
  for (const name of classicRefs) {
    const diskPath = path.join(ROOT_DIR, 'public', 'assets', 'vip', name);
    assert.equal(fs.existsSync(diskPath), true, `Sticker classique introuvable : /assets/vip/${name}`);
  }
});

test('10. BDD: Given app.mjs, Then rare drop 1/5 persiste en localStorage sans fuite Ghis.H', () => {
  const appSrc = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'app.mjs'), 'utf8');
  assert.match(appSrc, /const RARE_DROP_ODDS = 5;/);
  assert.match(appSrc, /noel26_rare_slot_v1/);
  assert.equal(/ghis\.h/i.test(appSrc), false, 'Aucune mention Ghis.H autorisee');
});
