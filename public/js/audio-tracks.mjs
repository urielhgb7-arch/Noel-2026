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

  return {
    tryPlay,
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

