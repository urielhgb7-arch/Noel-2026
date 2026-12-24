/**
 * @file audio.mjs
 * @brief Moteur sonore hybride MP3 + Web Audio API : playlist des 4 classiques de Noel
 * toujours disponible, boite a musique, feu de cheminee et ding cristallin par seconde.
 * Aucun autoplay : AudioContext n'est active qu'apres geste explicite de l'utilisateur.
 */

import {
  CLASSIC_SYNTH_SCORES,
  createMp3TrackPlayer,
  mergeClassicPlaylist,
  playNoelStep,
} from './audio-tracks.mjs';

// Frequences (Hz) d'une berceuse hivernale originale en Re majeur (douce, cristalline).
const MUSIC_BOX_NOTES = [
  587.33, 659.25, 739.99, 880.0, 739.99, 659.25, 587.33, 440.0,
  493.88, 587.33, 659.25, 739.99, 659.25, 587.33, 493.88, 440.0,
  587.33, 739.99, 880.0, 987.77, 880.0, 739.99, 659.25, 587.33,
  554.37, 587.33, 659.25, 587.33, 493.88, 440.0, 587.33, 0,
];

/**
 * @brief Joue une note de celesta / carillon ou de basse douce sur un bus Web Audio.
 * @param {AudioContext} activeCtx Contexte audio actif.
 * @param {AudioNode} out Noeud de sortie cible.
 * @param {number} freq Frequence fondamentale en Hz.
 * @param {number} [peak] Gain maximal de l'enveloppe.
 * @param {number} [decaySec] Duree de decroissance en secondes.
 * @return {void}
 */
function playCelestaVoice(activeCtx, out, freq, peak = 0.15, decaySec = 1.45) {
  if (freq <= 0) return;
  const now = activeCtx.currentTime;
  const isBass = freq < 260;
  const noteGain = activeCtx.createGain();
  noteGain.gain.setValueAtTime(0.0001, now);
  noteGain.gain.linearRampToValueAtTime(peak, now + 0.014);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, now + decaySec);

  const oscMain = activeCtx.createOscillator();
  oscMain.type = isBass ? 'triangle' : 'sine';
  oscMain.frequency.setValueAtTime(freq, now);

  const oscOver = activeCtx.createOscillator();
  oscOver.type = 'triangle';
  oscOver.frequency.setValueAtTime(freq * 2, now);

  const overGain = activeCtx.createGain();
  overGain.gain.value = isBass ? 0.025 : 0.042;

  const filter = activeCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = isBass ? 900 : 3100;

  oscMain.connect(noteGain);
  oscOver.connect(overGain);
  overGain.connect(noteGain);
  noteGain.connect(filter);
  filter.connect(out);

  oscMain.start(now);
  oscOver.start(now);
  oscMain.stop(now + decaySec + 0.05);
  oscOver.stop(now + decaySec + 0.05);
}

/**
 * @brief Cree un bus d'echo feutre chaleureux pour les melodies de Noel Web Audio.
 * @param {AudioContext} activeCtx Contexte audio actif.
 * @param {GainNode} masterGain Gain maitre de sortie.
 * @return {GainNode} Bus d'entree relie au delai doux.
 */
function createWarmReverbBus(activeCtx, masterGain) {
  const delay = activeCtx.createDelay(0.6);
  delay.delayTime.value = 0.28;
  const feedback = activeCtx.createGain();
  feedback.gain.value = 0.22;
  const bus = activeCtx.createGain();
  bus.gain.value = 0.88;

  bus.connect(masterGain);
  bus.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(masterGain);
  return bus;
}

/**
 * @brief Cree un controleur audio complet (Playlist 4 classiques MP3/Web Audio, feu, ding seconde).
 * @param {{ onTrackChange?: (state: { mode: string, track: { file: string, title: string }|null, index: number }) => void }} [opts]
 * @return {{
 *   setMode: (mode: 'coupe'|'noel'|'boite'|'cheminee', trackIndex?: number) => Promise<string>,
 *   nextTrack: () => Promise<string>,
 *   loadPlaylist: () => Promise<Array<{ id: string, file: string, title: string, hasMp3: boolean }>>,
 *   getPlaylist: () => Array<{ id: string, file: string, title: string, hasMp3: boolean }>,
 *   getCurrentTrack: () => ({ file: string, title: string, index: number }|null),
 *   playSnowChime: () => void,
 *   playSecondDing: (secondsLeft?: number) => void,
 *   unlockOnGesture: () => void,
 *   setExplicitMute: (muted: boolean) => void,
 *   setDingEnabled: (enabled: boolean) => boolean,
 *   isDingEnabled: () => boolean,
 *   getMode: () => string,
 *   destroy: () => void
 * }}
 */
export function createAmbienceEngine(opts = {}) {
  const mp3Player = createMp3TrackPlayer({ onTrackChange: (info) => opts.onTrackChange?.(info) });
  /** @type {Array<{ id: string, file: string, title: string, hasMp3: boolean }>} */
  let fullPlaylist = mergeClassicPlaylist([]);
  /** @type {AudioContext|null} */
  let ctx = null;
  /** @type {GainNode|null} */
  let masterGain = null;
  /** @type {'coupe'|'noel'|'boite'|'cheminee'} */
  let currentMode = 'coupe';
  let currentTrackIndex = 0;
  /** @type {{ file: string, title: string, index: number }|null} */
  let activeTrackInfo = null;
  let userExplicitMute = false;
  let dingEnabled = true;
  let melodyTimer = 0;
  let crackleTimer = 0;
  /** @type {AudioBufferSourceNode|null} */
  let fireSource = null;
  /** @type {GainNode|null} */
  let fireGain = null;
  let noteIndex = 0;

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

  function startMusicBox(activeCtx) {
    if (!masterGain) return;
    const bus = createWarmReverbBus(activeCtx, masterGain);
    noteIndex = 0;
    const triggerNext = () => {
      if (!ctx || currentMode !== 'boite') return;
      playCelestaVoice(ctx, bus, MUSIC_BOX_NOTES[noteIndex % MUSIC_BOX_NOTES.length], 0.15, 1.5);
      noteIndex += 1;
    };
    triggerNext();
    melodyTimer = window.setInterval(triggerNext, 540);
  }

  function startClassicSynth(activeCtx, trackId, trackIdx) {
    if (!masterGain) return;
    const score = CLASSIC_SYNTH_SCORES[trackId];
    const bus = createWarmReverbBus(activeCtx, masterGain);
    noteIndex = 0;

    if (!score) {
      const fallbackTick = () => {
        if (!ctx || currentMode !== 'noel') return;
        playNoelStep(ctx, bus, noteIndex, (c, o, f) => playCelestaVoice(c, o, f, 0.14, 1.35));
        noteIndex += 1;
      };
      fallbackTick();
      melodyTimer = window.setInterval(fallbackTick, 660);
      return;
    }

    const totalSteps = score.steps.length * Math.max(1, score.cyclesBeforeNext);
    const triggerStep = () => {
      if (!ctx || currentMode !== 'noel') return;
      if (noteIndex >= totalSteps && fullPlaylist.length > 1) {
        void setMode('noel', trackIdx + 1);
        return;
      }
      const step = score.steps[noteIndex % score.steps.length];
      if (step.f) playCelestaVoice(ctx, bus, step.f, 0.155, 1.15);
      if (step.h) playCelestaVoice(ctx, bus, step.h, 0.085, 1.05);
      if (step.b) playCelestaVoice(ctx, bus, step.b, 0.125, 1.35);
      noteIndex += 1;
    };
    triggerStep();
    melodyTimer = window.setInterval(triggerStep, score.stepMs);
  }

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

    crackleTimer = window.setTimeout(() => scheduleCrackle(activeCtx), 190 + Math.random() * 760);
  }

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

  async function loadPlaylist() {
    const mp3List = await mp3Player.loadPlaylist();
    fullPlaylist = mergeClassicPlaylist(mp3List);
    return fullPlaylist;
  }

  async function setMode(mode, trackIndex) {
    if (mode === 'coupe') {
      userExplicitMute = true;
      currentMode = 'coupe';
      activeTrackInfo = null;
      mp3Player.stop();
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      }
      stopGenerators();
      opts.onTrackChange?.({ mode: 'coupe', track: null, index: -1 });
      return currentMode;
    }

    userExplicitMute = false;
    mp3Player.stop();
    stopGenerators();
    currentMode = mode;

    if (mode === 'noel') {
      await loadPlaylist();
      const len = fullPlaylist.length;
      const rawIdx = typeof trackIndex === 'number' ? trackIndex : currentTrackIndex;
      const idx = ((rawIdx % len) + len) % len;
      const chosen = fullPlaylist[idx];
      currentTrackIndex = idx;
      activeTrackInfo = { file: chosen.file, title: chosen.title, index: idx };

      // Deverrouille AudioContext pour le ding de seconde meme si un MP3 est lu
      const activeCtx = await ensureContext();

      if (chosen.hasMp3) {
        const played = await mp3Player.playDirectTrack(chosen, idx, () => {
          void setMode('noel', idx + 1);
        });
        if (played) {
          if (masterGain && ctx) masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
          return currentMode;
        }
      }

      if (!activeCtx || !masterGain) {
        currentMode = 'coupe';
        activeTrackInfo = null;
        opts.onTrackChange?.({ mode: 'coupe', track: null, index: -1 });
        return currentMode;
      }
      masterGain.gain.setTargetAtTime(0.76, activeCtx.currentTime, 0.14);
      startClassicSynth(activeCtx, chosen.id, idx);
      opts.onTrackChange?.({ mode: 'noel', track: { file: chosen.file, title: chosen.title }, index: idx });
      return currentMode;
    }

    activeTrackInfo = null;
    if (await mp3Player.tryPlay(mode, trackIndex)) {
      await ensureContext();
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
    if (mode === 'boite') startMusicBox(activeCtx);
    else if (mode === 'cheminee') startFireplace(activeCtx);
    opts.onTrackChange?.({ mode: currentMode, track: null, index: -1 });
    return currentMode;
  }

  function playSnowChime() {
    if (userExplicitMute || currentMode === 'coupe') return;
    ensureContext().then((a) => {
      if (a && masterGain) playCelestaVoice(a, a.destination, 987.77, 0.09, 0.85);
    }).catch(() => {}); // Contexte bloque avant geste utilisateur.
  }

  /**
   * @brief Joue un leger ding cristallin soyeux (~0.07) a chaque seconde du decompte.
   * Plus present sur les 10 dernieres secondes avant minuit.
   * @param {number} [secondsLeft] Secondes restantes avant minuit.
   * @return {void}
   */
  function playSecondDing(secondsLeft = 60) {
    if (userExplicitMute || !dingEnabled || !ctx || ctx.state !== 'running') return;
    const isFinalTen = secondsLeft > 0 && secondsLeft <= 10;
    const now = ctx.currentTime;
    const duration = isFinalTen ? 0.19 : 0.14;
    const baseFreq = isFinalTen ? 1567.98 : (secondsLeft % 2 === 0 ? 1318.51 : 1567.98);
    const peak = isFinalTen ? 0.105 + (10 - secondsLeft) * 0.0025 : 0.068;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isFinalTen ? 5200 : 4200;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.connect(env);

    if (isFinalTen) {
      const shimmer = ctx.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(2093.0, now);
      const shimGain = ctx.createGain();
      shimGain.gain.value = 0.28;
      shimmer.connect(shimGain);
      shimGain.connect(env);
      shimmer.start(now);
      shimmer.stop(now + duration + 0.02);
    }

    env.connect(filter);
    filter.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function unlockOnGesture() {
    if (userExplicitMute) return;
    ensureContext().catch(() => {}); // Geste non qualifie par le navigateur.
  }

  function destroy() {
    currentMode = 'coupe';
    activeTrackInfo = null;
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
    nextTrack: () => setMode('noel', currentTrackIndex + 1),
    loadPlaylist,
    getPlaylist: () => fullPlaylist,
    getCurrentTrack: () => activeTrackInfo ?? mp3Player.getCurrentTrack(),
    playSnowChime,
    playSecondDing,
    unlockOnGesture,
    setExplicitMute: (muted) => {
      userExplicitMute = Boolean(muted);
    },
    setDingEnabled: (enabled) => {
      dingEnabled = Boolean(enabled);
      if (dingEnabled && !userExplicitMute) unlockOnGesture();
      return dingEnabled;
    },
    isDingEnabled: () => dingEnabled,
    getMode: () => currentMode,
    destroy,
  };
}
