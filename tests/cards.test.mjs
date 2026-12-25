/**
 * @file cards.test.mjs
 * @brief Suite de tests automatises (node:test) verifiant le chiffrement AES-256-GCM,
 * le rejet des cles ou fichiers alteres, l'absence de fuite en clair dans public/,
 * l'alea des noms de fichiers .enc et la stabilite de l'option --keep.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  base64UrlDecode,
  chooseReadableInk,
  computeWrappedTheme,
  contrastRatio,
  decryptCardPayload,
  encryptCardPayload,
  generateCardId,
  generateKeyBytes,
  parseFragmentLink,
  validateCardPayload,
} from '../public/js/crypto.mjs';
import { buildWrappedSlides } from '../public/js/wrapped.mjs';
import {
  COLLECTOR_TEMPLATES,
  computeCollectorPalette,
  resolveCardHeadings,
} from '../public/js/card-templates.mjs';
import { TRACK_FILES } from '../public/js/audio-tracks.mjs';
import { buildCards } from '../scripts/build-cards.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * @brief Cree un repertoire temporaire isole pour les tests de generation.
 * @return {string} Chemin du dossier temporaire.
 */
function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'noel-2026-test-'));
}

/**
 * @brief Collecte recursivement tous les fichiers d'un dossier.
 * @param {string} dir Dossier racine a parcourir.
 * @return {string[]} Liste des chemins absolus.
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

test('1. Chiffrement et dechiffrement AES-256-GCM aller-retour compatible WebCrypto', async () => {
  const cardId = generateCardId();
  const keyBytes = generateKeyBytes();
  const payload = {
    prenom: 'Amandine',
    couleur: '#1D6B53',
    type: 'special',
    texte: 'Joyeux Noël, à très vite pour notre prochain café.',
  };

  const envelope = await encryptCardPayload(payload, cardId, keyBytes);
  assert.ok(envelope instanceof Uint8Array);
  assert.equal(envelope[0], 0x01);

  const decrypted = await decryptCardPayload(envelope, cardId, keyBytes);
  assert.equal(decrypted.prenom, payload.prenom);
  assert.equal(decrypted.couleur, '#1D6B53');
  assert.equal(decrypted.type, 'special');
  assert.equal(decrypted.texte, payload.texte);

  const parsed = parseFragmentLink(`#c=${cardId}.${Buffer.from(keyBytes).toString('base64url')}`);
  assert.ok(parsed && !parsed.invalid);
  assert.equal(parsed.cardId, cardId);
  assert.deepEqual(parsed.keyBytes, keyBytes);
});

test('2. Rejet d une mauvaise cle, d un autre cardId (AAD) et d un ciphertext altere', async () => {
  const cardId = generateCardId();
  const keyBytes = generateKeyBytes();
  const payload = {
    prenom: 'Thomas',
    couleur: '#B6842E',
    type: 'special',
    texte: 'Message strictement confidentiel.',
  };

  const envelope = await encryptCardPayload(payload, cardId, keyBytes);

  // Mauvaise cle
  const wrongKey = generateKeyBytes();
  await assert.rejects(() => decryptCardPayload(envelope, cardId, wrongKey), /Carte illisible/);

  // Mauvais cardId (AAD mismatch)
  const otherId = generateCardId();
  await assert.rejects(() => decryptCardPayload(envelope, otherId, keyBytes), /Carte illisible/);

  // Octet altere dans le ciphertext/tag
  const tampered = new Uint8Array(envelope);
  tampered[tampered.length - 1] ^= 0xff;
  await assert.rejects(() => decryptCardPayload(tampered, cardId, keyBytes), /Carte illisible/);

  // Fragment mal forme
  assert.deepEqual(parseFragmentLink('#c=trop-court.abc'), { invalid: true });
});

test('3 & 4. buildCards ne laisse aucun prenom ou texte en clair dans public/ et genere des noms aleatoires', async () => {
  const tmp = makeTempDir();
  try {
    const inputPath = path.join(tmp, 'cartes.json');
    const outDir = path.join(tmp, 'public', 'cards');
    const keysPath = path.join(tmp, '.cards-keys.json');
    const linksMdPath = path.join(tmp, 'LIENS.md');
    const linksCsvPath = path.join(tmp, 'liens.csv');

    const sample = [
      {
        id: 'proche-public-sans-texte',
        prenom: 'ZaccharieSecret',
        couleur: '#2C5E8A',
        type: 'public',
      },
      {
        id: 'best-friend-secret',
        prenom: 'BereniceUnique',
        couleur: '#1D6B53',
        type: 'special',
        texte: 'PhraseUltraSecreteDeNoel2026',
      },
    ];
    fs.writeFileSync(inputPath, JSON.stringify(sample, null, 2), 'utf8');

    const res = await buildCards({
      keep: false,
      domain: 'https://exemple-noel.vercel.app',
      inputPath,
      outDir,
      keysPath,
      linksMdPath,
      linksCsvPath,
    });

    assert.equal(res.count, 2);
    assert.equal(res.generatedFiles.length, 2);

    // Verification des noms de fichiers aleatoires dans outDir
    for (const fileName of res.generatedFiles) {
      assert.match(fileName, /^[A-Za-z0-9_-]{22,64}\.enc$/);
      const lower = fileName.toLowerCase();
      assert.ok(!lower.includes('zaccharie'));
      assert.ok(!lower.includes('berenice'));
      assert.ok(!lower.includes('proche'));
      assert.ok(!lower.includes('best-friend'));
    }

    // Aucun texte en clair dans les .enc generes ni dans le dossier public/ du depot
    const encFiles = walkFiles(outDir);
    for (const file of encFiles) {
      const rawBuf = fs.readFileSync(file);
      assert.equal(rawBuf.includes(Buffer.from('ZaccharieSecret')), false);
      assert.equal(rawBuf.includes(Buffer.from('BereniceUnique')), false);
      assert.equal(rawBuf.includes(Buffer.from('PhraseUltraSecreteDeNoel2026')), false);
    }

    // Verification que les liens dans LIENS.md dechiffrent bien chaque carte
    const md = fs.readFileSync(linksMdPath, 'utf8');
    const links = md.match(/https:\/\/exemple-noel\.vercel\.app\/#c=[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g) ?? [];
    assert.equal(links.length, 2);

    const parsed0 = parseFragmentLink(new URL(links[0]).hash);
    assert.ok(parsed0 && !parsed0.invalid);
    const dec0 = await decryptCardPayload(
      fs.readFileSync(path.join(outDir, `${parsed0.cardId}.enc`)),
      parsed0.cardId,
      parsed0.keyBytes
    );
    assert.equal(dec0.prenom, 'ZaccharieSecret');
    assert.ok(dec0.texte.length > 20, 'Le texte public par defaut doit etre injecte');

    const parsed1 = parseFragmentLink(new URL(links[1]).hash);
    assert.ok(parsed1 && !parsed1.invalid);
    const dec1 = await decryptCardPayload(
      fs.readFileSync(path.join(outDir, `${parsed1.cardId}.enc`)),
      parsed1.cardId,
      parsed1.keyBytes
    );
    assert.equal(dec1.prenom, 'BereniceUnique');
    assert.equal(dec1.texte, 'PhraseUltraSecreteDeNoel2026');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('5. Option --keep conserve les memes cardId et cles tout en rechiffrant avec un nouvel IV', async () => {
  const tmp = makeTempDir();
  try {
    const inputPath = path.join(tmp, 'cartes.json');
    const outDir = path.join(tmp, 'public', 'cards');
    const keysPath = path.join(tmp, '.cards-keys.json');
    const linksMdPath = path.join(tmp, 'LIENS.md');
    const linksCsvPath = path.join(tmp, 'liens.csv');

    fs.writeFileSync(
      inputPath,
      JSON.stringify([
        {
          id: 'ami-1',
          prenom: 'Camille',
          couleur: '#2C5E8A',
          type: 'special',
          texte: 'Premier texte de Noel.',
        },
      ]),
      'utf8'
    );

    const first = await buildCards({
      keep: false,
      domain: 'https://minuit-a-labri.vercel.app',
      inputPath,
      outDir,
      keysPath,
      linksMdPath,
      linksCsvPath,
    });
    const keysBefore = JSON.parse(fs.readFileSync(keysPath, 'utf8'));
    const encBefore = fs.readFileSync(path.join(outDir, first.generatedFiles[0]));

    // Mise a jour du texte puis relance avec keep: true
    fs.writeFileSync(
      inputPath,
      JSON.stringify([
        {
          id: 'ami-1',
          prenom: 'Camille',
          couleur: '#2C5E8A',
          type: 'special',
          texte: 'Texte mis a jour avec le meme lien.',
        },
      ]),
      'utf8'
    );

    const second = await buildCards({
      keep: true,
      domain: 'https://minuit-a-labri.vercel.app',
      inputPath,
      outDir,
      keysPath,
      linksMdPath,
      linksCsvPath,
    });
    const keysAfter = JSON.parse(fs.readFileSync(keysPath, 'utf8'));
    const encAfter = fs.readFileSync(path.join(outDir, second.generatedFiles[0]));

    assert.equal(second.keptCount, 1);
    assert.deepEqual(keysAfter['ami-1'], keysBefore['ami-1']);
    assert.notDeepEqual(encAfter.subarray(1, 13), encBefore.subarray(1, 13), 'IV doit etre renouvele');

    const dec = await decryptCardPayload(
      encAfter,
      keysAfter['ami-1'].cardId,
      base64UrlDecode(keysAfter['ami-1'].key)
    );
    assert.equal(dec.texte, 'Texte mis a jour avec le meme lien.');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('6. Verification du depot public/ reel : aucune donnee de cartes.json en clair', () => {
  const cartesPath = path.join(ROOT_DIR, 'cartes.json');
  const publicDir = path.join(ROOT_DIR, 'public');
  const cartes = JSON.parse(fs.readFileSync(cartesPath, 'utf8'));
  const publicFiles = walkFiles(publicDir);

  assert.ok(publicFiles.length > 0);
  for (const file of publicFiles) {
    const content = fs.readFileSync(file);
    for (const entry of cartes) {
      assert.equal(
        content.includes(Buffer.from(entry.prenom)),
        false,
        `Fuite de prenom (${entry.prenom}) detectee dans ${file}`
      );
      if (entry.texte) {
        const snippet = entry.texte.slice(0, 24);
        assert.equal(
          content.includes(Buffer.from(snippet)),
          false,
          `Fuite de texte detectee dans ${file}`
        );
      }
      if (entry.bandeau) {
        assert.equal(
          content.includes(Buffer.from(entry.bandeau.slice(0, 24))),
          false,
          `Fuite de bandeau detectee dans ${file}`
        );
      }
      if (Array.isArray(entry.slides)) {
        for (const slide of entry.slides) {
          assert.equal(
            content.includes(Buffer.from(slide.titre.slice(0, 20))),
            false,
            `Fuite de slide detectee dans ${file}`
          );
        }
      }
      assert.equal(
        path.basename(file).toLowerCase().includes(entry.id.toLowerCase()),
        false,
        `Nom de fichier devinable (${file})`
      );
    }
  }
});

test('7. Chiffrement/dechiffrement de slides et bandeau + validation stricte des bornes', async () => {
  const cardId = generateCardId();
  const keyBytes = generateKeyBytes();
  const payload = {
    prenom: 'Amandine',
    couleur: '#1D6B53',
    type: 'special',
    bandeau: 'BandeauWrappedSecret2026',
    slides: [
      {
        etiquette: 'Chapitre 01',
        titre: 'SouvenirWrapped2026',
        texte: 'Texte confidentiel de slide 1.',
      },
      {
        etiquette: 'Chapitre 02',
        titre: 'SecondSouvenir2026',
        texte: 'Texte confidentiel de slide 2.',
      },
    ],
    texte: 'Message principal confidentiel.',
  };

  const envelope = await encryptCardPayload(payload, cardId, keyBytes);
  const decrypted = await decryptCardPayload(envelope, cardId, keyBytes);
  assert.equal(decrypted.bandeau, payload.bandeau);
  assert.deepEqual(decrypted.slides, payload.slides);

  // Rejet de > 4 slides, tableau vide ou bandeau trop long
  assert.throws(
    () =>
      validateCardPayload({
        ...payload,
        slides: [1, 2, 3, 4, 5].map((n) => ({ etiquette: `E${n}`, titre: `T${n}`, texte: `X${n}` })),
      }),
    /Slides Wrapped invalides/
  );
  assert.throws(() => validateCardPayload({ ...payload, slides: [] }), /Slides Wrapped invalides/);
  assert.throws(
    () => validateCardPayload({ ...payload, bandeau: 'A'.repeat(161) }),
    /Bandeau trop long/
  );

  // Carte publique anonyme autorisee sans prenom
  const anonPublic = validateCardPayload({
    prenom: '',
    couleur: '#1D4237',
    type: 'public',
    texte: 'Joyeux Noël 2026.',
  });
  assert.equal(anonPublic.prenom, '');
});

test('8. Generation Wrapped : slides publiques, fallback special et contrastes WCAG AA >= 4.5:1', () => {
  const publicSlides = buildWrappedSlides({ prenom: '', type: 'public' });
  assert.equal(publicSlides.length, 2);
  assert.match(publicSlides[0].etiquette, /24 décembre 2026/);

  const fallbackSpecial = buildWrappedSlides({ prenom: 'Amandine', type: 'special' });
  assert.equal(fallbackSpecial.length, 2);
  assert.ok(fallbackSpecial[0].titre.includes('Amandine'));

  const extremeColors = ['#000000', '#FFFFFF', '#FFE600', '#7A7A7A', '#1D6B53', '#B6842E', '#FF2E93'];
  for (const hex of extremeColors) {
    const ink = chooseReadableInk(hex);
    assert.ok(contrastRatio(hex, ink) >= 4.5, `Contraste insuffisant pour ${hex} avec ${ink}`);
    const theme = computeWrappedTheme(hex);
    assert.ok(contrastRatio(theme.bgTop, '#F6EFE2') >= 4.5);
    assert.ok(contrastRatio(theme.bgMid, '#F6EFE2') >= 4.5);
    assert.ok(contrastRatio(theme.bgMid, '#C8BEAC') >= 4.5);
    assert.ok(contrastRatio(theme.bgMid, theme.accentOnDark) >= 4.5);
  }
});

test('9. Palette cartes Noel (WCAG AA >= 4.5:1), pistes MP3 et libelles', () => {
  assert.deepEqual(
    COLLECTOR_TEMPLATES.map((t) => t.id),
    ['rouge', 'neige', 'nuit']
  );
  assert.equal(TRACK_FILES.noel, 'musique-noel.mp3');
  assert.equal(TRACK_FILES.cheminee, 'cheminee.mp3');
  assert.equal(TRACK_FILES.boite, 'boite-a-musique.mp3');

  assert.ok(contrastRatio('#9E1B24', '#FFFDF9') >= 7.0, 'Velours Rouge contraste >= 7:1');
  assert.ok(contrastRatio('#0E1728', '#FFFDF9') >= 7.0, 'Nuit de Minuit contraste >= 7:1');
  assert.ok(contrastRatio('#FFFDF9', '#162033') >= 7.0, 'Lettre d Hiver contraste >= 7:1');

  const extremeColors = ['#000000', '#FFFFFF', '#FFE600', '#7A7A7A', '#FF2E93', '#1D6B53', '#9E1B24'];
  for (const hex of extremeColors) {
    const pal = computeCollectorPalette(hex);
    assert.ok(contrastRatio(pal.accent, pal.accentInk) >= 4.5, `Contraste pill insuffisant pour ${hex}`);
    assert.ok(contrastRatio(pal.paper, pal.accentSafe) >= 4.5, `Contraste sur papier insuffisant pour ${hex}`);
    assert.ok(contrastRatio(pal.sub, pal.ink) >= 7.0);
  }

  const anon = resolveCardHeadings({ prenom: '', type: 'public' });
  assert.equal(anon.badge, '');
  assert.equal(anon.title, 'Joyeux Noël 2026');
  const special = resolveCardHeadings({ prenom: 'Amandine', type: 'special' });
  assert.equal(special.badge, 'Pour toi');
  assert.equal(special.title, 'Amandine');
});
