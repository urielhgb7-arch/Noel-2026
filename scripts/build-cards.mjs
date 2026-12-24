#!/usr/bin/env node
/**
 * @file build-cards.mjs
 * @brief Genere les fichiers de cartes chiffrees AES-256-GCM dans public/cards/
 * ainsi que LIENS.md et liens.csv (ignores par git et Vercel).
 *
 * Usage:
 *   node scripts/build-cards.mjs [--keep] [--base-url https://exemple.vercel.app]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  base64UrlDecode,
  base64UrlEncode,
  encryptCardPayload,
  generateCardId,
  generateKeyBytes,
  validateCardPayload,
} from '../public/js/crypto.mjs';

const DEFAULT_DOMAIN = 'https://minuit-a-labri.vercel.app';
const DEFAULT_PUBLIC_TEXT =
  "Très belle nuit de Noël. Que cette fin d'année t'apporte du calme, de la lumière et la chaleur de ceux qui comptent vraiment.";
const PERSON_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * @brief Neutralise les injections de formules Excel/Calc dans une cellule CSV.
 * @param {string} value Valeur texte brute.
 * @return {string} Cellule CSV RFC 4180 protegee.
 */
function escapeCsvCell(value) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

/**
 * @brief Echappe les caracteres de structure dans une cellule de tableau Markdown.
 * @param {string} value Valeur brute.
 * @return {string} Chaine sure pour un tableau Markdown.
 */
function escapeMarkdownCell(value) {
  return value.replaceAll('|', '\\|').replaceAll('\r', ' ').replaceAll('\n', ' ');
}

/**
 * @brief Valide l'URL de domaine utilisee pour construire les liens personnels.
 * @param {string} rawUrl URL brute issue de --domain ou CARDS_DOMAIN.
 * @return {string} Origine sans barre oblique finale.
 * @throws {Error} Si le protocole n'est pas https (hors localhost).
 */
function normalizeDomain(rawUrl) {
  const parsed = new URL(rawUrl);
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
    throw new Error('Le domaine doit utiliser https:// (http autorise uniquement sur localhost)');
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

/**
 * @brief Parse les options CLI de build-cards.mjs.
 * @param {string[]} argv Arguments CLI.
 * @return {{ keep: boolean, domain: string, inputPath: string, outDir: string, keysPath: string, linksMdPath: string, linksCsvPath: string }}
 */
export function parseBuildArgs(argv) {
  const readFlag = (name) => {
    const idx = argv.indexOf(name);
    if (idx === -1) return null;
    const val = argv[idx + 1];
    if (!val || val.startsWith('--')) {
      throw new Error(`Valeur manquante pour ${name}`);
    }
    return val;
  };

  return {
    keep: argv.includes('--keep'),
    domain: normalizeDomain(
      readFlag('--base-url') ?? readFlag('--domain') ?? process.env.CARDS_DOMAIN ?? DEFAULT_DOMAIN
    ),
    inputPath: path.resolve(readFlag('--input') ?? path.join(ROOT_DIR, 'cartes.json')),
    outDir: path.resolve(readFlag('--out-dir') ?? path.join(ROOT_DIR, 'public', 'cards')),
    keysPath: path.resolve(readFlag('--keys') ?? path.join(ROOT_DIR, '.cards-keys.json')),
    linksMdPath: path.resolve(readFlag('--links-md') ?? path.join(ROOT_DIR, 'LIENS.md')),
    linksCsvPath: path.resolve(readFlag('--links-csv') ?? path.join(ROOT_DIR, 'liens.csv')),
  };
}

/**
 * @brief Charge la carte locale de cles precedentes si --keep est actif.
 * @param {string} keysPath Chemin du fichier .cards-keys.json.
 * @param {boolean} keep Indique si la reutilisation est demandee.
 * @return {Record<string, { cardId: string, key: string }>}
 */
function loadSavedKeys(keysPath, keep) {
  if (!keep || !fs.existsSync(keysPath)) {
    return {};
  }
  const parsed = JSON.parse(fs.readFileSync(keysPath, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Format invalide pour .cards-keys.json');
  }
  return parsed;
}

/**
 * @brief Ecrit un fichier sensible avec permissions restrictives (0600 sur POSIX).
 * @param {string} filePath Chemin de destination.
 * @param {string} content Contenu UTF-8.
 * @return {void}
 */
function writeSensitiveFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, { encoding: 'utf8', mode: 0o600 });
}

/**
 * @brief Compile toutes les cartes de cartes.json vers des fichiers .enc anonymes.
 * @param {{ keep: boolean, domain: string, inputPath: string, outDir: string, keysPath: string, linksMdPath: string, linksCsvPath: string }} options
 * @return {Promise<{ count: number, keptCount: number, generatedFiles: string[] }>}
 * @throws {Error} En cas de donnee source invalide ou d'identifiant duplique.
 */
export async function buildCards(options) {
  if (!fs.existsSync(options.inputPath)) {
    throw new Error(`Fichier source introuvable : ${options.inputPath}`);
  }
  const entries = JSON.parse(fs.readFileSync(options.inputPath, 'utf8'));
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('cartes.json doit contenir un tableau non vide');
  }

  const savedKeys = loadSavedKeys(options.keysPath, options.keep);
  /** @type {Record<string, { cardId: string, key: string }>} */
  const nextKeys = {};
  const seenPersonIds = new Set();
  const seenCardIds = new Set();
  const generatedFiles = [];
  const rows = [];
  let keptCount = 0;

  fs.mkdirSync(options.outDir, { recursive: true });

  for (const raw of entries) {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Chaque entree de cartes.json doit etre un objet');
    }
    const personId = typeof raw.id === 'string' ? raw.id.trim() : '';
    if (!PERSON_ID_PATTERN.test(personId)) {
      throw new Error(`Identifiant personne invalide : ${personId || '(vide)'}`);
    }
    if (seenPersonIds.has(personId)) {
      throw new Error(`Identifiant personne duplique : ${personId}`);
    }
    seenPersonIds.add(personId);

    const rawWithDefault =
      raw.type === 'public' && (typeof raw.texte !== 'string' || raw.texte.trim().length === 0)
        ? { ...raw, texte: DEFAULT_PUBLIC_TEXT }
        : raw;
    const payload = validateCardPayload(rawWithDefault);
    const existing = options.keep ? savedKeys[personId] : undefined;
    let cardId;
    let keyB64;
    let keyBytes;

    if (existing && typeof existing.cardId === 'string' && typeof existing.key === 'string') {
      cardId = existing.cardId;
      keyB64 = existing.key;
      keyBytes = base64UrlDecode(keyB64);
      keptCount += 1;
    } else {
      cardId = generateCardId();
      keyBytes = generateKeyBytes();
      keyB64 = base64UrlEncode(keyBytes);
    }

    if (seenCardIds.has(cardId)) {
      throw new Error('Collision detectee sur les identifiants de carte');
    }
    seenCardIds.add(cardId);

    // Rechiffre avec un nouvel IV aleatoire meme si --keep reutilise la cle.
    const envelope = await encryptCardPayload(payload, cardId, keyBytes);
    const fileName = `${cardId}.enc`;
    fs.writeFileSync(path.join(options.outDir, fileName), envelope);
    generatedFiles.push(fileName);
    nextKeys[personId] = { cardId, key: keyB64 };

    const link = `${options.domain}/#c=${cardId}.${keyB64}`;
    rows.push({
      id: personId,
      prenom: payload.prenom,
      type: payload.type,
      couleur: payload.couleur,
      fileName,
      link,
    });
  }

  // Supprime les anciens fichiers .enc qui ne figurent plus dans cartes.json.
  const keepSet = new Set(generatedFiles);
  for (const name of fs.readdirSync(options.outDir)) {
    if (!keepSet.has(name)) {
      fs.unlinkSync(path.join(options.outDir, name));
    }
  }

  const mdLines = [
    '# Liens personnels : Minuit à l\'Abri',
    '',
    '> Fichier privé ignoré par Git et Vercel. Ne jamais le partager ni le déposer dans `public/`.',
    '',
    '| ID | Prénom | Type | Couleur | Lien personnel |',
    '| --- | --- | --- | --- | --- |',
    ...rows.map(
      (r) =>
        `| ${escapeMarkdownCell(r.id)} | ${escapeMarkdownCell(r.prenom)} | ${escapeMarkdownCell(r.type)} | ${r.couleur} | ${r.link} |`
    ),
    '',
  ];

  const csvLines = [
    ['id', 'prenom', 'type', 'couleur', 'lien'].map(escapeCsvCell).join(','),
    ...rows.map((r) => [r.id, r.prenom, r.type, r.couleur, r.link].map(escapeCsvCell).join(',')),
    '',
  ];

  writeSensitiveFile(options.keysPath, `${JSON.stringify(nextKeys, null, 2)}\n`);
  writeSensitiveFile(options.linksMdPath, mdLines.join('\n'));
  writeSensitiveFile(options.linksCsvPath, csvLines.join('\n'));

  return { count: rows.length, keptCount, generatedFiles };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseBuildArgs(process.argv.slice(2));
    const result = await buildCards(options);
    process.stdout.write(
      `[build-cards] ${result.count} carte(s) chiffree(s) dans ${path.relative(ROOT_DIR, options.outDir)} (${result.keptCount} cle(s) conservee(s)).\n` +
        `[build-cards] Liens ecrits dans ${path.relative(ROOT_DIR, options.linksMdPath)} et ${path.relative(ROOT_DIR, options.linksCsvPath)} (hors Git/Vercel).\n`
    );
  } catch (err) {
    process.stderr.write(`[build-cards] Erreur : ${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 1;
  }
}
