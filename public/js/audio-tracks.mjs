/**
 * @file audio-tracks.mjs
 * @brief Lecteur MP3 avec verification silencieuse par manifeste, fondu doux a 0.35
 * et table melodique de Noel pour le repli Web Audio.
 */

import { formatTrackTitle, isSafeAudioFile, parseAudioManifest } from './audio-playlist.mjs';

export { AMBIENCE_RESERVED_STEMS, formatTrackTitle, isSafeAudioFile, parseAudioManifest } from './audio-playlist.mjs';

export const TRACK_FILES = {
  noel: 'musique-noel.mp3',
  cheminee: 'cheminee.mp3',
  boite: 'boite-a-musique.mp3',
};

export const DEFAULT_CHRISTMAS_CLASSICS = [
  { id: 'carol-of-the-bells', file: 'carol-of-the-bells.mp3', title: 'Carol of the Bells' },
  { id: 'feliz-navidad', file: 'feliz-navidad.mp3', title: 'Feliz Navidad' },
  { id: 'jingle-bell-rock', file: 'jingle-bell-rock.mp3', title: 'Jingle Bell Rock' },
  { id: 'douce-nuit', file: 'douce-nuit.mp3', title: 'Douce Nuit (Silent Night)' },
];

export const CLASSIC_SYNTH_SCORES = {
  'carol-of-the-bells': {
    stepMs: 185,
    cyclesBeforeNext: 2,
    steps: [
      { f: 932.33, h: 587.33, b: 196.0 }, { f: 0 }, { f: 880.0 }, { f: 932.33 }, { f: 783.99, h: 466.16 }, { f: 0 },
      { f: 932.33, h: 587.33, b: 174.61 }, { f: 0 }, { f: 880.0 }, { f: 932.33 }, { f: 783.99, h: 466.16 }, { f: 0 },
      { f: 932.33, h: 587.33, b: 155.56 }, { f: 0 }, { f: 880.0 }, { f: 932.33 }, { f: 783.99, h: 466.16 }, { f: 0 },
      { f: 932.33, h: 587.33, b: 146.83 }, { f: 0 }, { f: 880.0 }, { f: 932.33 }, { f: 783.99, h: 466.16 }, { f: 0 },
      { f: 1174.66, h: 783.99, b: 130.81 }, { f: 0 }, { f: 1046.5 }, { f: 1174.66 }, { f: 932.33, h: 587.33 }, { f: 0 },
      { f: 1174.66, h: 783.99, b: 196.0 }, { f: 0 }, { f: 1046.5 }, { f: 1174.66 }, { f: 932.33, h: 587.33 }, { f: 0 },
      { f: 1174.66, h: 698.46, b: 155.56 }, { f: 1174.66 }, { f: 1174.66 }, { f: 1046.5 }, { f: 932.33 }, { f: 880.0, b: 146.83 },
      { f: 783.99, h: 587.33, b: 196.0 }, { f: 0 }, { f: 880.0 }, { f: 739.99 }, { f: 783.99, h: 466.16, b: 196.0 }, { f: 0 },
    ],
  },
  'feliz-navidad': {
    stepMs: 205,
    cyclesBeforeNext: 2,
    steps: [
      { f: 392.0 }, { f: 523.25, h: 349.23, b: 146.83 }, { f: 0 }, { f: 493.88 }, { f: 523.25 }, { f: 440.0, h: 349.23 }, { f: 0 }, { f: 0 },
      { f: 440.0 }, { f: 587.33, h: 392.0, b: 196.0 }, { f: 0 }, { f: 523.25 }, { f: 493.88 }, { f: 392.0, h: 329.63, b: 130.81 }, { f: 0 }, { f: 0 },
      { f: 392.0 }, { f: 523.25, h: 349.23, b: 174.61 }, { f: 0 }, { f: 493.88 }, { f: 523.25 }, { f: 440.0, h: 329.63, b: 220.0 }, { f: 0 }, { f: 440.0 },
      { f: 493.88, b: 146.83 }, { f: 523.25 }, { f: 493.88 }, { f: 440.0 }, { f: 392.0, b: 196.0 }, { f: 440.0 }, { f: 392.0 }, { f: 523.25, h: 329.63, b: 130.81 },
    ],
  },
  'jingle-bell-rock': {
    stepMs: 220,
    cyclesBeforeNext: 2,
    steps: [
      { f: 1046.5, h: 659.25, b: 130.81 }, { f: 1046.5 }, { f: 1046.5, h: 659.25 }, { f: 0 },
      { f: 987.77, h: 622.25, b: 164.81 }, { f: 987.77 }, { f: 987.77, h: 622.25 }, { f: 0 },
      { f: 880.0, h: 523.25, b: 174.61 }, { f: 987.77 }, { f: 880.0 }, { f: 659.25, h: 523.25, b: 196.0 },
      { f: 0 }, { f: 0 }, { f: 880.0 }, { f: 0 },
      { f: 880.0, h: 587.33, b: 146.83 }, { f: 987.77 }, { f: 880.0 }, { f: 659.25 },
      { f: 783.99, b: 196.0 }, { f: 880.0 }, { f: 987.77 }, { f: 0 },
      { f: 880.0, h: 587.33, b: 146.83 }, { f: 698.46 }, { f: 587.33 }, { f: 659.25 },
      { f: 698.46, b: 196.0 }, { f: 783.99, h: 523.25, b: 130.81 }, { f: 0 }, { f: 0 },
    ],
  },
  'douce-nuit': {
    stepMs: 310,
    cyclesBeforeNext: 1,
    steps: [
      { f: 783.99, h: 523.25, b: 130.81 }, { f: 0 }, { f: 0 }, { f: 880.0 }, { f: 783.99, h: 523.25 }, { f: 0 },
      { f: 659.25, h: 392.0, b: 196.0 }, { f: 0 }, { f: 0 }, { f: 0, b: 130.81 }, { f: 0 }, { f: 0 },
      { f: 783.99, h: 523.25, b: 130.81 }, { f: 0 }, { f: 0 }, { f: 880.0 }, { f: 783.99, h: 523.25 }, { f: 0 },
      { f: 659.25, h: 392.0, b: 196.0 }, { f: 0 }, { f: 0 }, { f: 0, b: 130.81 }, { f: 0 }, { f: 0 },
      { f: 1174.66, h: 587.33, b: 196.0 }, { f: 0 }, { f: 0 }, { f: 0 }, { f: 1174.66, h: 587.33 }, { f: 0 },
      { f: 987.77, h: 587.33, b: 146.83 }, { f: 0 }, { f: 0 }, { f: 0, b: 196.0 }, { f: 0 }, { f: 0 },
      { f: 1046.5, h: 659.25, b: 130.81 }, { f: 0 }, { f: 0 }, { f: 0 }, { f: 1046.5, h: 523.25 }, { f: 0 },
      { f: 783.99, h: 523.25, b: 164.81 }, { f: 0 }, { f: 0 }, { f: 0, b: 130.81 }, { f: 0 }, { f: 0 },
    ],
  },
};

/**
 * @brief Normalise un nom de piste en cle canonique pour faire correspondre MP3 et classiques.
 * @param {string} fileOrId Nom de fichier ou identifiant.
 * @return {string} Cle kebab minuscule.
 */
function normalizeClassicStem(fileOrId) {
  const stem = String(fileOrId)
    .replace(/\.(mp3|m4a|ogg)$/i, '')
    .replace(/^\d{1,3}\s*[-_.]\s+/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (stem === 'silent-night' || stem === 'douce-nuit-silent-night') return 'douce-nuit';
  return stem;
}

/**
 * @brief Fusionne les 4 classiques toujours disponibles avec les MP3 eventuels du manifeste.
 * @param {Array<{ file: string, title: string }>} [mp3Playlist] Playlist issue de manifest.json.
 * @return {Array<{ id: string, file: string, title: string, hasMp3: boolean }>} Playlist complete (>= 4 titres).
 */
export function mergeClassicPlaylist(mp3Playlist = []) {
  const byStem = new Map();
  for (const item of mp3Playlist) {
    if (!item || !isSafeAudioFile(item.file)) continue;
    const key = normalizeClassicStem(item.file);
    if (!byStem.has(key)) byStem.set(key, item);
  }

  const usedFiles = new Set();
  const merged = DEFAULT_CHRISTMAS_CLASSICS.map((classic) => {
    const matched = byStem.get(classic.id);
    if (matched) {
      usedFiles.add(matched.file);
      return {
        id: classic.id,
        file: matched.file,
        title: classic.title,
        hasMp3: true,
      };
    }
    return {
      id: classic.id,
      file: classic.file,
      title: classic.title,
      hasMp3: false,
    };
  });

  for (const item of mp3Playlist) {
    if (!item || !isSafeAudioFile(item.file) || usedFiles.has(item.file)) continue;
    usedFiles.add(item.file);
    merged.push({
      id: normalizeClassicStem(item.file) || 'custom',
      file: item.file,
      title: item.title || formatTrackTitle(item.file),
      hasMp3: true,
    });
  }

  return merged;
}

export const NOEL_CAROL_NOTES = [
  { f: 392.0, b: 261.63 }, { f: 440.0, b: 261.63 }, { f: 392.0, b: 261.63 }, { f: 329.63, b: 261.63 },
  { f: 392.0, b: 293.66 }, { f: 440.0, b: 293.66 }, { f: 392.0, b: 293.66 }, { f: 329.63, b: 293.66 },
  { f: 587.33, b: 349.23 }, { f: 587.33, b: 349.23 }, { f: 493.88, b: 392.0 }, { f: 523.25, b: 261.63 },
  { f: 523.25, b: 261.63 }, { f: 392.0, b: 261.63 }, { f: 440.0, b: 220.0 }, { f: 392.0, b: 261.63 },
];

const MP3_TARGET_VOLUME = 0.38;

/**
 * @brief Cree un lecteur de pistes et playlist MP3 locales avec repli silencieux.
 * @param {{ onTrackChange?: (state: { mode: string, track: { file: string, title: string }|null, index: number }) => void }} [opts]
 * @return {{ tryPlay: (mode: 'noel'|'cheminee'|'boite', requestedIndex?: number) => Promise<boolean>, loadPlaylist: () => Promise<Array<{ file: string, title: string }>>, getCurrentIndex: () => number, getCurrentTrack: () => ({ file: string, title: string, index: number }|null), stop: () => void, destroy: () => void }}
 */
export function createMp3TrackPlayer(opts = {}) {
  /** @type {{ files: Set<string>, playlist: Array<{ file: string, title: string }> }|null} */
  let manifestState = null;
  /** @type {Promise<{ files: Set<string>, playlist: Array<{ file: string, title: string }> }>|null} */
  let manifestPromise = null;
  /** @type {HTMLAudioElement|null} */
  let activeAudio = null;
  let fadeTimer = 0;
  let activeMode = 'coupe';
  let playlistIndex = 0;
  /** @type {{ file: string, title: string, index: number }|null} */
  let activeTrack = null;
  let playSeq = 0;

  /**
   * @brief Charge et met en cache le manifeste audio sans lever d'erreur reseau.
   * @return {Promise<{ files: Set<string>, playlist: Array<{ file: string, title: string }> }>}
   */
  async function loadManifest() {
    if (manifestState) return manifestState;
    if (manifestPromise) return manifestPromise;
    manifestPromise = (async () => {
      try {
        const res = await fetch('/audio/manifest.json', { cache: 'no-store', credentials: 'omit' });
        manifestState = res.ok ? parseAudioManifest(await res.json()) : parseAudioManifest(null);
      } catch {
        // Repli silencieux sur Web Audio si manifeste indisponible.
        manifestState = parseAudioManifest(null);
      }
      return manifestState;
    })();
    return manifestPromise;
  }

  /**
   * @brief Charge un fichier audio valide et lance un fondu doux vers 0.38.
   * @param {string} file Nom de fichier deja valide.
   * @param {boolean} loop Lecture en boucle pour ambiance fixe.
   * @param {number} seq Jeton de sequence anti-course.
   * @return {Promise<boolean>}
   */
  async function playFile(file, loop, seq) {
    if (typeof Audio !== 'function' || !isSafeAudioFile(file)) return false;
    if (!activeAudio) activeAudio = new Audio();
    const audio = activeAudio;
    if (fadeTimer) {
      globalThis.clearInterval(fadeTimer);
      fadeTimer = 0;
    }
    audio.onended = null;
    audio.loop = loop;
    audio.src = `/audio/${encodeURIComponent(file)}`;
    audio.volume = 0;
    try {
      await audio.play();
      if (seq !== playSeq || activeAudio !== audio) {
        audio.pause();
        return false;
      }
      const startMs = performance.now();
      fadeTimer = globalThis.setInterval(() => {
        if (seq !== playSeq || activeAudio !== audio) {
          globalThis.clearInterval(fadeTimer);
          fadeTimer = 0;
          return;
        }
        const progress = Math.min(1, (performance.now() - startMs) / 900);
        audio.volume = Number((MP3_TARGET_VOLUME * progress).toFixed(3));
        if (progress >= 1) {
          globalThis.clearInterval(fadeTimer);
          fadeTimer = 0;
        }
      }, 45);
      return true;
    } catch {
      // Lecture bloquee ou fichier corrompu : bascule sur repli.
      return false;
    }
  }

  /**
   * @brief Interrompt le fondu et met en pause la piste MP3 active.
   * @return {void}
   */
  function stop() {
    playSeq += 1;
    activeMode = 'coupe';
    activeTrack = null;
    if (fadeTimer) {
      globalThis.clearInterval(fadeTimer);
      fadeTimer = 0;
    }
    if (activeAudio) {
      activeAudio.onended = null;
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      } catch {
        // Element audio deja libere.
      }
    }
  }

  /**
   * @brief Tente de lire la playlist Noel ou la piste d'ambiance associee au mode.
   * @param {'noel'|'cheminee'|'boite'} mode Ambiance selectionnee.
   * @param {number} [requestedIndex] Index souhaite dans la playlist.
   * @return {Promise<boolean>} True si la lecture MP3 a demarre, false pour repli Web Audio.
   */
  async function tryPlay(mode, requestedIndex) {
    const seq = ++playSeq;
    activeMode = mode;
    const { files, playlist } = await loadManifest();
    if (seq !== playSeq) return false;

    if (mode === 'noel' && playlist.length > 0) {
      const len = playlist.length;
      const baseIdx = typeof requestedIndex === 'number' ? requestedIndex : playlistIndex;
      const startIdx = ((baseIdx % len) + len) % len;
      for (let offset = 0; offset < len; offset += 1) {
        const idx = (startIdx + offset) % len;
        const track = playlist[idx];
        const ok = await playFile(track.file, false, seq);
        if (seq !== playSeq) return false;
        if (!ok) continue;
        playlistIndex = idx;
        activeTrack = { ...track, index: idx };
        if (activeAudio) {
          activeAudio.onended = () => {
            if (seq === playSeq && activeMode === 'noel') {
              tryPlay('noel', playlistIndex + 1).catch(() => {}); // Echec piste suivante gere par repli.
            }
          };
        }
        opts.onTrackChange?.({ mode: 'noel', track, index: idx });
        return true;
      }
      stop();
      return false;
    }

    const fileName = TRACK_FILES[mode];
    if (!fileName || !files.has(fileName)) return false;
    if (!(await playFile(fileName, true, seq))) {
      stop();
      return false;
    }
    activeTrack = null;
    opts.onTrackChange?.({ mode, track: null, index: -1 });
    return true;
  }

  /**
   * @brief Lit directement un morceau MP3 specifique de la playlist fusionnee.
   * @param {{ file: string, title: string }} track Morceau cible.
   * @param {number} index Index dans la playlist fusionnee.
   * @param {() => void} [onEnded] Rappel en fin de piste.
   * @return {Promise<boolean>} True si la lecture MP3 a demarre.
   */
  async function playDirectTrack(track, index, onEnded) {
    const seq = ++playSeq;
    activeMode = 'noel';
    const ok = await playFile(track.file, false, seq);
    if (seq !== playSeq || !ok) return false;
    playlistIndex = index;
    activeTrack = { file: track.file, title: track.title, index };
    if (activeAudio && onEnded) {
      activeAudio.onended = () => {
        if (seq === playSeq && activeMode === 'noel') onEnded();
      };
    }
    opts.onTrackChange?.({ mode: 'noel', track, index });
    return true;
  }

  return {
    tryPlay,
    playDirectTrack,
    loadPlaylist: async () => (await loadManifest()).playlist,
    getCurrentIndex: () => playlistIndex,
    getCurrentTrack: () => activeTrack,
    stop,
    destroy: () => {
      stop();
      activeAudio = null;
    },
  };
}

/**
 * @brief Declenche une etape harmonique de chant de Noel de repli (2 voix).
 * @param {AudioContext} ctx Contexte Web Audio actif.
 * @param {GainNode} out Noeud de sortie.
 * @param {number} index Index de la mesure.
 * @param {(ctx: AudioContext, out: GainNode, freq: number) => void} playNote Fonction de synthese.
 * @return {void}
 */
export function playNoelStep(ctx, out, index, playNote) {
  const step = NOEL_CAROL_NOTES[index % NOEL_CAROL_NOTES.length];
  playNote(ctx, out, step.f);
  playNote(ctx, out, step.b);
}

