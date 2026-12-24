/**
 * @file audio.mjs
 * @brief Synthetiseur d'ambiance Web Audio API (boite a musique, cheminee, coupe).
 * Aucun autoplay : AudioContext n'est cree qu'au premier clic explicite.
 */

import { createMp3TrackPlayer, playNoelStep } from './audio-tracks.mjs';

// Frequences (Hz) d'une berceuse hivernale originale en Re majeur (douce, cristalline).
const MUSIC_BOX_NOTES = [
  587.33, 659.25, 739.99, 880.0, 739.99, 659.25, 587.33, 440.0,
  493.88, 587.33, 659.25, 739.99, 659.25, 587.33, 493.88, 440.0,
  587.33, 739.99, 880.0, 987.77, 880.0, 739.99, 659.25, 587.33,
  554.37, 587.33, 659.25, 587.33, 493.88, 440.0, 587.33, 0,
];

/**
 * @brief Cree un controleur audio (MP3 locaux avec repli Web Audio sans lecture auto).
 * @param {{ onTrackChange?: (state: { mode: string, track: { file: string, title: string }|null, index: number }) => void }} [opts]
 * @return {{ setMode: (mode: 'coupe'|'noel'|'boite'|'cheminee', trackIndex?: number) => Promise<string>, nextTrack: () => Promise<string>, loadPlaylist: () => Promise<Array<{ file: string, title: string }>>, getCurrentTrack: () => ({ file: string, title: string, index: number }|null), playSnowChime: () => void, getMode: () => string, destroy: () => void }}
 */
export function createAmbienceEngine(opts = {}) {
  const mp3Player = createMp3TrackPlayer({ onTrackChange: (info) => opts.onTrackChange?.(info) });
  /** @type {AudioContext|null} */
  let ctx = null;
  /** @type {GainNode|null} */
  let masterGain = null;
  /** @type {'coupe'|'noel'|'boite'|'cheminee'} */
  let currentMode = 'coupe';
  let melodyTimer = 0;
  let crackleTimer = 0;
  /** @type {AudioBufferSourceNode|null} */
  let fireSource = null;
  /** @type {GainNode|null} */
  let fireGain = null;
  let noteIndex = 0;

  /**
   * @brief Initialise AudioContext uniquement sur interaction utilisateur.
   * @return {Promise<AudioContext|null>} Contexte audio actif ou null si non supporte.
   */
  async function ensureContext() {
    const AudioCtx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return ctx;
  }

  /**
   * @brief Stoppe proprement tous les generateurs actifs.
   * @return {void}
   */
  function stopGenerators() {
    if (melodyTimer) {
      window.clearInterval(melodyTimer);
      melodyTimer = 0;
    }
    if (crackleTimer) {
      window.clearTimeout(crackleTimer);
      crackleTimer = 0;
    }
    if (fireGain && ctx) {
      fireGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    }
    if (fireSource) {
      const prev = fireSource;
      fireSource = null;
      window.setTimeout(() => {
        try {
          prev.stop();
          prev.disconnect();
        } catch {
          // Arret deja effectue par le contexte audio.
        }
      }, 280);
    }
  }

  /**
   * @brief Joue une note de celesta / boite a musique avec legere harmonique.
   * @param {AudioContext} activeCtx Contexte audio actif.
   * @param {GainNode} out Noeud de sortie principal.
   * @param {number} freq Frequence fondamentale en Hz.
   * @return {void}
   */
  function playMusicBoxNote(activeCtx, out, freq) {
    if (freq <= 0) return;
    const now = activeCtx.currentTime;
    const noteGain = activeCtx.createGain();
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(0.16, now + 0.015);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

    const oscMain = activeCtx.createOscillator();
    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(freq, now);

    const oscOvertone = activeCtx.createOscillator();
    oscOvertone.type = 'triangle';
    oscOvertone.frequency.setValueAtTime(freq * 2, now);

    const overGain = activeCtx.createGain();
    overGain.gain.value = 0.045;

    const filter = activeCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2800;

    oscMain.connect(noteGain);
    oscOvertone.connect(overGain);
    overGain.connect(noteGain);
    noteGain.connect(filter);
    filter.connect(out);

    oscMain.start(now);
    oscOvertone.start(now);
    oscMain.stop(now + 1.6);
    oscOvertone.stop(now + 1.6);
  }

  /**
   * @brief Demarre la boucle douce de boite a musique avec echo feutre.
   * @param {AudioContext} activeCtx Contexte audio actif.
   * @return {void}
   */
  function startMusicBox(activeCtx) {
    if (!masterGain) return;
    const delay = activeCtx.createDelay(0.6);
    delay.delayTime.value = 0.34;
    const feedback = activeCtx.createGain();
    feedback.gain.value = 0.24;
    const bus = activeCtx.createGain();
    bus.gain.value = 0.85;

    bus.connect(masterGain);
    bus.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(masterGain);

    noteIndex = 0;
    const triggerNext = () => {
      if (!ctx || currentMode !== 'boite') return;
      playMusicBoxNote(ctx, bus, MUSIC_BOX_NOTES[noteIndex % MUSIC_BOX_NOTES.length]);
      noteIndex += 1;
    };
    triggerNext();
    melodyTimer = window.setInterval(triggerNext, 540);
  }

  /**
   * @brief Demarre la synthese de chant de Noel de repli (quand musique-noel.mp3 est absent).
   * @return {void}
   */
  function startNoelSynth() {
    if (!masterGain) return;
    noteIndex = 0;
    const triggerNext = () => {
      if (!ctx || !masterGain || currentMode !== 'noel') return;
      playNoelStep(ctx, masterGain, noteIndex, playMusicBoxNote);
      noteIndex += 1;
    };
    triggerNext();
    melodyTimer = window.setInterval(triggerNext, 680);
  }

  /**
   * @brief Planifie un petit crepitement aleatoire de buche chaude.
   * @param {AudioContext} activeCtx Contexte audio actif.
   * @return {void}
   */
  function scheduleCrackle(activeCtx) {
    if (currentMode !== 'cheminee' || !masterGain) return;
    const bufferLen = Math.floor(activeCtx.sampleRate * 0.04);
    const buffer = activeCtx.createBuffer(1, bufferLen, activeCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferLen; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferLen * 0.22));
    }
    const pop = activeCtx.createBufferSource();
    pop.buffer = buffer;

    const band = activeCtx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1100 + Math.random() * 2200;
    band.Q.value = 1.6;

    const popGain = activeCtx.createGain();
    popGain.gain.value = 0.14 + Math.random() * 0.2;

    pop.connect(band);
    band.connect(popGain);
    popGain.connect(masterGain);
    pop.start();

    const waitMs = 190 + Math.random() * 760;
    crackleTimer = window.setTimeout(() => scheduleCrackle(activeCtx), waitMs);
  }

  /**
   * @brief Demarre le grondement doux et les crepitements d'une cheminee.
   * @param {AudioContext} activeCtx Contexte audio actif.
   * @return {void}
   */
  function startFireplace(activeCtx) {
    if (!masterGain) return;
    const len = activeCtx.sampleRate * 3;
    const buffer = activeCtx.createBuffer(1, len, activeCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = lastOut * 3.4;
    }

    const src = activeCtx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const low = activeCtx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 210;

    const g = activeCtx.createGain();
    g.gain.setValueAtTime(0.0001, activeCtx.currentTime);
    g.gain.setTargetAtTime(0.68, activeCtx.currentTime, 0.2);

    src.connect(low);
    low.connect(g);
    g.connect(masterGain);
    src.start();

    fireSource = src;
    fireGain = g;
    scheduleCrackle(activeCtx);
  }

  /**
   * @brief Bascule le mode sonore suite a un clic utilisateur (MP3 ou repli Web Audio).
   * @param {'coupe'|'noel'|'boite'|'cheminee'} mode Mode desire.
   * @param {number} [trackIndex] Index souhaite dans la playlist Noel.
   * @return {Promise<string>} Mode effectivement actif.
   */
  async function setMode(mode, trackIndex) {
    if (mode === 'coupe') {
      currentMode = 'coupe';
      mp3Player.stop();
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      }
      stopGenerators();
      opts.onTrackChange?.({ mode: 'coupe', track: null, index: -1 });
      return currentMode;
    }

    mp3Player.stop();
    stopGenerators();
    currentMode = mode;
    if (await mp3Player.tryPlay(mode, trackIndex)) {
      if (masterGain && ctx) masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      return currentMode;
    }

    const activeCtx = await ensureContext();
    if (!activeCtx || !masterGain) {
      currentMode = 'coupe';
      opts.onTrackChange?.({ mode: 'coupe', track: null, index: -1 });
      return currentMode;
    }
    masterGain.gain.setTargetAtTime(0.75, activeCtx.currentTime, 0.14);
    if (mode === 'noel') startNoelSynth();
    else if (mode === 'boite') startMusicBox(activeCtx);
    else if (mode === 'cheminee') startFireplace(activeCtx);
    opts.onTrackChange?.({ mode: currentMode, track: null, index: -1 });
    return currentMode;
  }

  /**
   * @brief Joue un leger tintement cristallin si une ambiance est active.
   * @return {void}
   */
  function playSnowChime() {
    if (currentMode === 'coupe') return;
    ensureContext().then((a) => {
      if (a && masterGain) playMusicBoxNote(a, masterGain, 987.77);
    }).catch(() => {}); // Contexte bloque avant geste utilisateur.
  }

  /**
   * @brief Libere les ressources audio MP3 et Web Audio.
   * @return {void}
   */
  function destroy() {
    currentMode = 'coupe';
    mp3Player.destroy();
    stopGenerators();
    if (ctx) {
      ctx.close().catch(() => {}); // Fermeture deja effectuee.
      ctx = null;
      masterGain = null;
    }
  }

  return {
    setMode,
    nextTrack: () => setMode('noel', mp3Player.getCurrentIndex() + 1),
    loadPlaylist: () => mp3Player.loadPlaylist(),
    getCurrentTrack: () => mp3Player.getCurrentTrack(),
    playSnowChime,
    getMode: () => currentMode,
    destroy,
  };
}
