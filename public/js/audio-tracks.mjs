/**
 * @file audio-tracks.mjs
 * @brief Lecteur MP3 avec verification silencieuse par manifeste, fondu doux a 0.35
 * et table melodique de Noel pour le repli Web Audio.
 */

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

const MP3_TARGET_VOLUME = 0.35;

/**
 * @brief Cree un lecteur de pistes MP3 locales avec repli silencieux sans erreur 404.
 * @return {{ tryPlay: (mode: 'noel'|'cheminee'|'boite') => Promise<boolean>, stop: () => void, destroy: () => void }}
 */
export function createMp3TrackPlayer() {
  /** @type {Set<string>|null} */
  let availableFiles = null;
  /** @type {HTMLAudioElement|null} */
  let activeAudio = null;
  let fadeTimer = 0;

  /**
   * @brief Charge le manifeste audio une seule fois sans lever d'erreur reseau.
   * @return {Promise<Set<string>>} Ensemble des fichiers MP3 declares disponibles.
   */
  async function loadManifest() {
    if (availableFiles) return availableFiles;
    try {
      const res = await fetch('/audio/manifest.json', { cache: 'no-store', credentials: 'omit' });
      if (!res.ok) {
        availableFiles = new Set();
        return availableFiles;
      }
      const data = await res.json();
      const list = Array.isArray(data?.files) ? data.files.filter((x) => typeof x === 'string') : [];
      availableFiles = new Set(list);
    } catch {
      availableFiles = new Set();
    }
    return availableFiles;
  }

  /**
   * @brief Interrompt le fondu et met en pause la piste MP3 active.
   * @return {void}
   */
  function stop() {
    if (fadeTimer) {
      window.clearInterval(fadeTimer);
      fadeTimer = 0;
    }
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      } catch {
        // Element audio deja libere.
      }
      activeAudio = null;
    }
  }

  /**
   * @brief Tente de lire en boucle le MP3 associe au mode avec fondu progressif.
   * @param {'noel'|'cheminee'|'boite'} mode Ambiance selectionnee.
   * @return {Promise<boolean>} True si la lecture MP3 a demarre, false pour repli Web Audio.
   */
  async function tryPlay(mode) {
    const fileName = TRACK_FILES[mode];
    if (!fileName || typeof Audio !== 'function') return false;
    const files = await loadManifest();
    if (!files.has(fileName)) return false;

    stop();
    const audio = new Audio(`/audio/${fileName}`);
    audio.loop = true;
    audio.volume = 0;
    try {
      await audio.play();
      activeAudio = audio;
      const startMs = performance.now();
      fadeTimer = window.setInterval(() => {
        if (!activeAudio || activeAudio !== audio) {
          window.clearInterval(fadeTimer);
          fadeTimer = 0;
          return;
        }
        const progress = Math.min(1, (performance.now() - startMs) / 900);
        audio.volume = Number((MP3_TARGET_VOLUME * progress).toFixed(3));
        if (progress >= 1) {
          window.clearInterval(fadeTimer);
          fadeTimer = 0;
        }
      }, 45);
      return true;
    } catch {
      stop();
      return false;
    }
  }

  return { tryPlay, stop, destroy: stop };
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

