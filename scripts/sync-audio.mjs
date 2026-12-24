#!/usr/bin/env node
/**
 * @file sync-audio.mjs
 * @brief Scanne public/audio/ pour les pistes .mp3, .m4a, .ogg valides et genere
 * public/audio/manifest.json avec la liste des fichiers et la playlist formatee.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AMBIENCE_RESERVED_STEMS,
  formatTrackTitle,
  isSafeAudioFile,
} from '../public/js/audio-tracks.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_AUDIO_DIR = path.join(ROOT_DIR, 'public', 'audio');
const AUDIO_EXT_RE = /\.(mp3|m4a|ogg)$/i;

/**
 * @brief Genere manifest.json a partir des fichiers audio surs presents dans un dossier.
 * @param {string} [audioDir] Dossier cible contenant les fichiers audio.
 * @return {{ files: string[], playlist: Array<{ file: string, title: string }>, manifestPath: string, skipped: string[] }}
 */
export function syncAudioManifest(audioDir = DEFAULT_AUDIO_DIR) {
  const resolvedDir = path.resolve(audioDir);
  fs.mkdirSync(resolvedDir, { recursive: true });

  const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
  const files = [];
  const skipped = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (!AUDIO_EXT_RE.test(entry.name)) continue;
    const targetPath = path.resolve(resolvedDir, entry.name);
    if (!targetPath.startsWith(resolvedDir + path.sep) || !isSafeAudioFile(entry.name)) {
      skipped.push(entry.name);
      continue;
    }
    files.push(entry.name);
  }

  files.sort((a, b) => a.localeCompare(b, 'en'));

  const playlist = [];
  for (const file of files) {
    const stem = file.replace(AUDIO_EXT_RE, '').toLowerCase();
    if (AMBIENCE_RESERVED_STEMS.has(stem)) continue;
    playlist.push({ file, title: formatTrackTitle(file) });
  }

  const manifestPath = path.join(resolvedDir, 'manifest.json');
  const payload = { files, playlist };
  fs.writeFileSync(manifestPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  return { files, playlist, manifestPath, skipped };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = syncAudioManifest();
  for (const bad of result.skipped) {
    process.stderr.write(`[sync:audio] Fichier ignore (nom invalide) : ${bad}\n`);
  }
  process.stdout.write(
    `[sync:audio] ${result.files.length} fichier(s) audio, ${result.playlist.length} classique(s) dans manifest.json\n`
  );
}
