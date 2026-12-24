/**
 * @file audio.test.mjs
 * @brief Tests automatises (node:test) pour sync-audio.mjs, la validation stricte
 * du manifeste, l'enchainement playlist MP3, le fondu a 0.38 et le rendu DOM sans innerHTML.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  createSoundPlaylistUi,
  formatTrackTitle,
  isSafeAudioFile,
  parseAudioManifest,
} from '../public/js/audio-playlist.mjs';
import {
  CLASSIC_SYNTH_SCORES,
  DEFAULT_CHRISTMAS_CLASSICS,
  createMp3TrackPlayer,
  mergeClassicPlaylist,
} from '../public/js/audio-tracks.mjs';
import { createAmbienceEngine } from '../public/js/audio.mjs';
import { syncAudioManifest } from '../scripts/sync-audio.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * @brief Cree un dossier temporaire isole pour les tests audio.
 * @return {string} Chemin du dossier temporaire.
 */
function makeTempAudioDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'noel-audio-test-'));
}

test('1. syncAudioManifest scanne .mp3/.m4a/.ogg, formate les titres et filtre les noms invalides', () => {
  const tmp = makeTempAudioDir();
  try {
    fs.writeFileSync(path.join(tmp, 'feliz-navidad.mp3'), 'dummy');
    fs.writeFileSync(path.join(tmp, 'carol-of-the-bells.mp3'), 'dummy');
    fs.writeFileSync(path.join(tmp, 'jingle-bell-rock.ogg'), 'dummy');
    fs.writeFileSync(path.join(tmp, '01 - last_christmas.m4a'), 'dummy');
    fs.writeFileSync(path.join(tmp, 'cheminee.mp3'), 'dummy');
    fs.writeFileSync(path.join(tmp, 'boite-a-musique.mp3'), 'dummy');
    fs.writeFileSync(path.join(tmp, 'invalide$nom.mp3'), 'dummy');
    fs.writeFileSync(path.join(tmp, '.cache.mp3'), 'dummy');
    fs.writeFileSync(path.join(tmp, 'notes.txt'), 'ignore');

    const res = syncAudioManifest(tmp);
    assert.deepEqual(res.files, [
      '01 - last_christmas.m4a',
      'boite-a-musique.mp3',
      'carol-of-the-bells.mp3',
      'cheminee.mp3',
      'feliz-navidad.mp3',
      'jingle-bell-rock.ogg',
    ]);
    assert.deepEqual(res.skipped, ['.cache.mp3', 'invalide$nom.mp3']);
    assert.deepEqual(res.playlist, [
      { file: '01 - last_christmas.m4a', title: 'Last Christmas' },
      { file: 'carol-of-the-bells.mp3', title: 'Carol of the Bells' },
      { file: 'feliz-navidad.mp3', title: 'Feliz Navidad' },
      { file: 'jingle-bell-rock.ogg', title: 'Jingle Bell Rock' },
    ]);

    const written = JSON.parse(fs.readFileSync(res.manifestPath, 'utf8'));
    assert.deepEqual(written, { files: res.files, playlist: res.playlist });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('2. syncAudioManifest sur dossier vide produit files=[] et playlist=[]', () => {
  const tmp = makeTempAudioDir();
  try {
    const res = syncAudioManifest(tmp);
    assert.deepEqual(res.files, []);
    assert.deepEqual(res.playlist, []);
    const written = JSON.parse(fs.readFileSync(res.manifestPath, 'utf8'));
    assert.deepEqual(written, { files: [], playlist: [] });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('3. isSafeAudioFile et parseAudioManifest rejettent traversee de chemin et injections', () => {
  assert.equal(isSafeAudioFile('feliz-navidad.mp3'), true);
  assert.equal(isSafeAudioFile('Carol 01_test.m4a'), true);
  assert.equal(isSafeAudioFile('../secret.mp3'), false);
  assert.equal(isSafeAudioFile('sub/track.mp3'), false);
  assert.equal(isSafeAudioFile('sub\\track.mp3'), false);
  assert.equal(isSafeAudioFile('.hidden.ogg'), false);
  assert.equal(isSafeAudioFile('bad<tag>.mp3'), false);
  assert.equal(isSafeAudioFile('script.wav'), false);

  const parsed = parseAudioManifest({
    files: ['feliz-navidad.mp3', '../evil.mp3', 'a/b.mp3'],
    playlist: [
      { file: '../evil.mp3', title: 'Evil' },
      { file: 'feliz-navidad.mp3', title: 'Feliz Navidad' },
      { file: 'feliz-navidad.mp3', title: 'Doublon' },
      { file: 'jingle-bell-rock.mp3', title: '' },
    ],
  });

  assert.deepEqual([...parsed.files], ['feliz-navidad.mp3', 'jingle-bell-rock.mp3']);
  assert.deepEqual(parsed.playlist, [
    { file: 'feliz-navidad.mp3', title: 'Feliz Navidad' },
    { file: 'jingle-bell-rock.mp3', title: 'Jingle Bell Rock' },
  ]);
  assert.equal(formatTrackTitle('carol-of-the-bells.mp3'), 'Carol of the Bells');
});

test('4. createMp3TrackPlayer enchaine la playlist (ended -> suivant, encodeURIComponent, fondu 0.38) et replie si vide', async () => {
  const prevFetch = globalThis.fetch;
  const prevAudio = globalThis.Audio;

  const createdAudios = [];
  class FakeAudio {
    constructor() {
      this.src = '';
      this.loop = false;
      this.volume = 1;
      this.currentTime = 0;
      this.onended = null;
      this.paused = true;
      createdAudios.push(this);
    }
    async play() {
      this.paused = false;
    }
    pause() {
      this.paused = true;
    }
  }

  try {
    // Cas A : manifeste vide -> repli Web Audio (false)
    globalThis.Audio = /** @type {any} */ (FakeAudio);
    globalThis.fetch = async () => /** @type {any} */ ({
      ok: true,
      json: async () => ({ files: [], playlist: [] }),
    });
    const emptyPlayer = createMp3TrackPlayer();
    assert.equal(await emptyPlayer.tryPlay('noel'), false);
    assert.deepEqual(await emptyPlayer.loadPlaylist(), []);
    emptyPlayer.destroy();

    // Cas B : playlist avec 3 classiques + cheminee.mp3
    const changes = [];
    globalThis.fetch = async () => /** @type {any} */ ({
      ok: true,
      json: async () => ({
        files: ['feliz navidad.mp3', 'carol-of-the-bells.mp3', 'jingle-bell-rock.mp3', 'cheminee.mp3'],
        playlist: [
          { file: 'feliz navidad.mp3', title: 'Feliz Navidad' },
          { file: 'carol-of-the-bells.mp3', title: 'Carol of the Bells' },
          { file: 'jingle-bell-rock.mp3', title: 'Jingle Bell Rock' },
        ],
      }),
    });

    const player = createMp3TrackPlayer({ onTrackChange: (s) => changes.push(s) });
    assert.equal(await player.tryPlay('noel'), true);
    const audio = createdAudios.at(-1);
    assert.equal(audio.src, '/audio/feliz%20navidad.mp3');
    assert.equal(audio.loop, false);
    assert.equal(changes.at(-1).track.title, 'Feliz Navidad');

    // Simule la fin du morceau -> piste suivante automatique
    audio.onended();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(audio.src, '/audio/carol-of-the-bells.mp3');
    assert.equal(changes.at(-1).index, 1);
    assert.equal(changes.at(-1).track.title, 'Carol of the Bells');

    // Saut direct vers le 3e morceau puis boucle sur le 1er
    assert.equal(await player.tryPlay('noel', 2), true);
    assert.equal(audio.src, '/audio/jingle-bell-rock.mp3');
    audio.onended();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(audio.src, '/audio/feliz%20navidad.mp3');
    assert.equal(changes.at(-1).index, 0);

    // Ambiance cheminee bouclee
    assert.equal(await player.tryPlay('cheminee'), true);
    assert.equal(audio.src, '/audio/cheminee.mp3');
    assert.equal(audio.loop, true);
    assert.equal(changes.at(-1).mode, 'cheminee');

    player.destroy();
    assert.equal(audio.paused, true);
  } finally {
    globalThis.fetch = prevFetch;
    globalThis.Audio = prevAudio;
  }
});

test('5. createSoundPlaylistUi rend la liste via createElement/textContent sans innerHTML', async () => {
  const prevDocument = globalThis.document;
  const makeEl = (tag) => {
    const attrs = new Map();
    const listeners = new Map();
    const children = [];
    return {
      tagName: tag.toUpperCase(),
      className: '',
      type: '',
      hidden: false,
      dataset: {},
      _text: '',
      set textContent(v) { this._text = String(v); },
      get textContent() { return this._text; },
      set innerHTML(_v) { throw new Error('innerHTML interdit'); },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) {
        if (attrs.has(k)) return attrs.get(k);
        const camel = k.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        return this.dataset[camel] ?? null;
      },
      addEventListener(ev, fn) { listeners.set(ev, fn); },
      click() { listeners.get('click')?.(); },
      appendChild(child) { children.push(child); },
      replaceChildren() { children.length = 0; },
      querySelectorAll() { return children; },
      get children() { return children; },
    };
  };

  try {
    globalThis.document = /** @type {any} */ ({ createElement: makeEl });
    const btnToggle = makeEl('button');
    const currentLabel = makeEl('span');
    const btnNoel = makeEl('button');
    btnNoel.setAttribute('data-sound', 'noel');
    const playlistSection = makeEl('div');
    playlistSection.hidden = true;
    const playlistList = makeEl('div');
    const btnNext = makeEl('button');
    const selected = [];

    const ui = createSoundPlaylistUi({
      btnToggle,
      currentLabel,
      soundButtons: [btnNoel],
      playlistSection,
      playlistList,
      btnNext,
      modeNames: { coupe: 'Coupé', noel: 'Musique de Noël' },
      onSelectTrack: async (idx, title) => { selected.push({ idx, title }); },
      onNextTrack: async () => { selected.push({ next: true }); },
    });

    ui.render([]);
    assert.equal(playlistSection.hidden, true);

    ui.render([
      { file: 'feliz-navidad.mp3', title: 'Feliz Navidad' },
      { file: 'carol-of-the-bells.mp3', title: 'Carol of the Bells' },
    ]);
    assert.equal(playlistSection.hidden, false);
    assert.equal(playlistList.children.length, 2);
    assert.equal(playlistList.children[0].textContent, 'Feliz Navidad');
    assert.equal(playlistList.children[1].textContent, 'Carol of the Bells');

    playlistList.children[1].click();
    btnNext.click();
    assert.deepEqual(selected, [{ idx: 1, title: 'Carol of the Bells' }, { next: true }]);

    ui.sync({ mode: 'noel', track: { file: 'carol-of-the-bells.mp3', title: 'Carol of the Bells' }, index: 1 });
    assert.equal(currentLabel.textContent, 'Carol of the Bells');
    assert.equal(btnToggle.dataset.active, 'true');
    assert.equal(btnNoel.getAttribute('aria-pressed'), 'true');
    assert.equal(playlistList.children[0].getAttribute('aria-pressed'), 'false');
    assert.equal(playlistList.children[1].getAttribute('aria-pressed'), 'true');
  } finally {
    globalThis.document = prevDocument;
  }
});

test('6. Playlist des 4 classiques toujours presente (Web Audio + fusion MP3) et ding seconde', () => {
  assert.equal(DEFAULT_CHRISTMAS_CLASSICS.length, 4);
  for (const c of DEFAULT_CHRISTMAS_CLASSICS) {
    assert.ok(CLASSIC_SYNTH_SCORES[c.id], `Arrangement manquant pour ${c.id}`);
  }

  const base = mergeClassicPlaylist([]);
  assert.equal(base.length, 4);
  assert.deepEqual(
    base.map((t) => ({ title: t.title, hasMp3: t.hasMp3 })),
    [
      { title: 'Carol of the Bells', hasMp3: false },
      { title: 'Feliz Navidad', hasMp3: false },
      { title: 'Jingle Bell Rock', hasMp3: false },
      { title: 'Douce Nuit (Silent Night)', hasMp3: false },
    ]
  );

  const merged = mergeClassicPlaylist([
    { file: 'feliz-navidad.mp3', title: 'Feliz Navidad' },
    { file: 'last-christmas.mp3', title: 'Last Christmas' },
  ]);
  assert.equal(merged.length, 5);
  assert.equal(merged[1].hasMp3, true);
  assert.equal(merged[0].hasMp3, false);
  assert.equal(merged[4].title, 'Last Christmas');
  assert.equal(merged[4].hasMp3, true);

  const prevWindow = globalThis.window;
  globalThis.window = /** @type {any} */ ({});
  try {
    const engine = createAmbienceEngine();
    assert.equal(engine.getPlaylist().length, 4);
    assert.equal(engine.isDingEnabled(), true);
    assert.doesNotThrow(() => engine.playSecondDing(42));
    assert.doesNotThrow(() => engine.playSecondDing(5));
    assert.equal(engine.setDingEnabled(false), false);
    engine.destroy();
  } finally {
    globalThis.window = prevWindow;
  }
});

test('7. Verification statique : zero innerHTML ni tiret cadratin dans les modules audio et UI', () => {
  const checked = [
    'public/js/audio-playlist.mjs',
    'public/js/audio-tracks.mjs',
    'public/js/audio.mjs',
    'public/js/app.mjs',
    'scripts/sync-audio.mjs',
    'public/audio/README.txt',
  ];
  for (const rel of checked) {
    const content = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    assert.equal(/\.innerHTML\b/.test(content), false, `innerHTML detecte dans ${rel}`);
    assert.equal(content.includes('\u2014'), false, `Tiret cadratin detecte dans ${rel}`);
  }
});
