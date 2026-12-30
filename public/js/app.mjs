/**
 * @file app.mjs
 * @brief Orchestrateur principal : decompte local vers le 25/12/2026 a 00:00,
 * transitions 3D CSS, scene de minuit (traineau, sapin, cadeaux) et carte
 * chiffree dechiffree localement par WebCrypto.
 */

import { createAmbienceEngine } from './audio.mjs';
import { createSoundPlaylistUi, createVinylJukeboxUi } from './audio-playlist.mjs';
import { attachCardBurstEffect } from './card-effects.mjs';
import { attachCardTilt, renderCardDom, renderCardToPngBlob } from './card-render.mjs';
import { isVipStyle } from './card-templates-vip.mjs';
import { decryptCardPayload, parseFragmentLink } from './crypto.mjs';
import { initImmersionLayer } from './immersion-ui.mjs';
import { runGarlandLoader } from './loader.mjs';
import {
  NEW_YEAR_REDIRECT_URL,
  TARGET_NEW_YEAR_MS,
  computeNewYearState,
  shouldAutoRedirect,
} from './newyear-bridge.mjs';
import { getPublicMessageIndexForStyle, PUBLIC_MESSAGES } from './public-styles.mjs';
import { mountHybridScenes, preloadSceneAssets, shouldUseWebGL } from './scene-3d.mjs';
import { createSkyEngine } from './sky.mjs';
import { createWrappedController } from './wrapped.mjs';

const TARGET_MIDNIGHT = new Date(2026, 11, 25, 0, 0, 0, 0);

const PUBLIC_CARD = {
  prenom: '',
  couleur: '#1D4237',
  type: /** @type {'public'} */ ('public'),
  texte: PUBLIC_MESSAGES[0].texte,
  signature: 'Bon matin de Noël',
  bandeau: 'Joyeux Noël 2026 · Minuit à l\'Abri · Après cette nuit d\'harmattan (absent), place au soleil',
};

/**
 * @brief Determine la periode visuelle (matin ensoleille 06h-17h59 ou nuit).
 * Accepte ?time=day ou ?time=night pour les tests visuels.
 * @param {URLSearchParams} params Parametres d'URL courants.
 * @return {'morning'|'night'} Ambiance temporelle active.
 */
function resolveTimeOfDay(params) {
  const override = params.get('time');
  if (override === 'day' || override === 'morning') return 'morning';
  if (override === 'night') return 'night';
  const hour = new Date().getHours();
  return hour >= 6 && hour < 18 ? 'morning' : 'night';
}

/**
 * @brief Formate un entier sur deux chiffres pour l'horloge tabulaire.
 * @param {number} value Nombre entier >= 0.
 * @return {string} Chaine zero-paddee.
 */
function pad2(value) {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

const RARE_DROP_ODDS = 5;
const RARE_DROP_STORAGE_KEY = 'noel26_rare_slot_v1';
const RARE_DROP_HASH = '#c=181_J_aMoKYKjEFo5aKxYJNa.sySnTPE4MixrW1nbdvrIntZYMJAaix6jdgw7rRzQPA0';

/**
 * @brief Decide de maniere unique et persistante si un visiteur public obtient la carte rare (1/5).
 * @param {URLSearchParams} params Parametres d'URL (?rare=1 ou ?rare=0 pour tester).
 * @return {boolean} True si ce visiteur debloque la carte rare nuit-enneigee.
 */
function rollRareDropForVisitor(params) {
  const override = params.get('rare');
  if (override === '1') return true;
  if (override === '0') return false;
  try {
    const saved = window.localStorage.getItem(RARE_DROP_STORAGE_KEY);
    if (saved === 'rare') return true;
    if (saved === 'standard') return false;
  } catch {
    // Stockage prive indisponible : tirage volatile.
  }
  let roll = Math.floor(Math.random() * RARE_DROP_ODDS);
  if (window.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    roll = buf[0] % RARE_DROP_ODDS;
  }
  const won = roll === 0;
  try {
    window.localStorage.setItem(RARE_DROP_STORAGE_KEY, won ? 'rare' : 'standard');
  } catch {
    // Stockage prive indisponible : pas de persistance locale.
  }
  return won;
}

/**
 * @brief Charge et dechiffre une carte chiffree depuis le fragment d'URL (ou tirage rare 1/5).
 * Ne divulgue jamais si l'identifiant existe ou pourquoi le dechiffrement echoue.
 * @param {URLSearchParams} params Parametres d'URL courants.
 * @return {Promise<{ status: 'public'|'ok'|'error', card: typeof PUBLIC_CARD, shareUrl: string, isRareDrop?: boolean }>}
 */
async function resolveCardFromHash(params) {
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const parsed = parseFragmentLink(window.location.hash);

  if (!parsed) {
    if (rollRareDropForVisitor(params)) {
      const rareParsed = parseFragmentLink(RARE_DROP_HASH);
      if (rareParsed && !rareParsed.invalid) {
        try {
          const resp = await fetch(`/cards/${rareParsed.cardId}.enc`, {
            cache: 'no-store',
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
          });
          if (resp.ok) {
            const bytes = await resp.arrayBuffer();
            const card = await decryptCardPayload(bytes, rareParsed.cardId, rareParsed.keyBytes);
            // Garde l'URL publique pour le partage afin que chaque ami ait son propre tirage 1/5.
            return { status: 'ok', card, shareUrl: baseUrl, isRareDrop: true };
          }
        } catch {
          // Repli silencieux sur la carte publique standard.
        }
      }
    }
    return { status: 'public', card: PUBLIC_CARD, shareUrl: baseUrl };
  }
  if (parsed.invalid) {
    return { status: 'error', card: PUBLIC_CARD, shareUrl: baseUrl };
  }

  try {
    const response = await fetch(`/cards/${parsed.cardId}.enc`, {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok) {
      return { status: 'error', card: PUBLIC_CARD, shareUrl: baseUrl };
    }
    const bytes = await response.arrayBuffer();
    const card = await decryptCardPayload(bytes, parsed.cardId, parsed.keyBytes);
    const shareUrl = `${baseUrl}#c=${parsed.cardId}.${parsed.keyB64}`;
    return { status: 'ok', card, shareUrl };
  } catch {
    return { status: 'error', card: PUBLIC_CARD, shareUrl: baseUrl };
  }
}

/**
 * @brief Point d'entree de l'application Minuit a l'Abri.
 * @return {Promise<void>}
 */
async function bootstrap() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(window.location.search);
  const previewParam = params.get('preview');
  const previewRequested = previewParam !== null && previewParam !== '0' && previewParam !== 'false';
  document.body.dataset.timeOfDay = resolveTimeOfDay(params);

  const stageEl = document.getElementById('stage');
  const countdownScreen = document.getElementById('screen-countdown');
  const midnightScreen = document.getElementById('screen-midnight');
  const cardScreen = document.getElementById('screen-card');
  const liveStatus = document.getElementById('live-status');
  const skyCanvas = /** @type {HTMLCanvasElement|null} */ (document.getElementById('sky-canvas'));
  const sleighEl = document.getElementById('sleigh');

  if (!stageEl || !countdownScreen || !midnightScreen || !cardScreen || !skyCanvas) {
    return;
  }

  const btnSoundMute = document.getElementById('btn-sound-mute');
  const btnSoundToggle = document.getElementById('btn-sound-toggle');
  const soundMenu = document.getElementById('sound-menu');
  const soundCurrentLabel = document.getElementById('sound-current-label');
  const soundButtons = Array.from(document.querySelectorAll('[data-sound]'));
  const soundPlaylistSection = document.getElementById('sound-playlist-section');
  const soundPlaylistList = document.getElementById('sound-playlist-list');
  const btnSoundNext = document.getElementById('btn-sound-next');
  const btnSoundDing = document.getElementById('btn-sound-ding');
  const siteFinaleEl = document.getElementById('site-finale');

  const modeNames = {
    coupe: 'Coupé',
    noel: 'Playlist de Noël',
    boite: 'Boîte à musique',
    cheminee: 'Feu de cheminée',
  };

  let lastActiveSound = /** @type {{ mode: 'noel'|'boite'|'cheminee', index: number }} */ ({ mode: 'noel', index: 0 });
  let soundUi = /** @type {ReturnType<typeof createSoundPlaylistUi>|null} */ (null);
  let jukeboxUi = /** @type {ReturnType<typeof createVinylJukeboxUi>|null} */ (null);
  let hybridScenes = /** @type {ReturnType<typeof mountHybridScenes>|null} */ (null);
  let isOutdoorPlay = false;
  let isLoaderUiReady = false;
  let pendingMidnightLaunch = false;
  let pendingPreviewFlag = false;
  let startPendingMidnight = () => {};

  const sky = createSkyEngine(skyCanvas);
  const ambience = createAmbienceEngine({
    onTrackChange: (state) => {
      if (state.mode === 'noel' || state.mode === 'boite' || state.mode === 'cheminee') {
        lastActiveSound = { mode: state.mode, index: typeof state.index === 'number' ? state.index : 0 };
      }
      hybridScenes?.setMusicPlaying(state.mode === 'boite' || state.mode === 'noel');
      soundUi?.sync(state);
      jukeboxUi?.sync(state);
    },
  });
  const cardEl = /** @type {HTMLElement} */ (document.getElementById('collector-card'));
  const tilt = attachCardTilt(cardEl);

  const loader = runGarlandLoader({
    preloadAssets: preloadSceneAssets,
    fastMode: previewRequested,
    onEnableSound: async () => {
      const activeMode = await ambience.setMode('noel', 0);
      if (activeMode === 'noel') {
        const track = ambience.getCurrentTrack();
        announce(track ? `Playlist de Noël : ${track.title}.` : 'Playlist de Noël activée.');
      }
    },
    onDeclineSound: () => {
      ambience.setExplicitMute(true);
    },
    onReady: () => {
      isLoaderUiReady = true;
      startPendingMidnight();
    },
  });

  const onFirstGesture = () => {
    ambience.unlockOnGesture();
  };
  window.addEventListener('pointerdown', onFirstGesture, { passive: true });
  window.addEventListener('keydown', onFirstGesture);

  const elDays = document.getElementById('cd-days');
  const elHours = document.getElementById('cd-hours');
  const elMinutes = document.getElementById('cd-minutes');
  const elSeconds = document.getElementById('cd-seconds');
  const elDaysWrap = document.getElementById('cd-days-wrap');

  const btnPreview = document.getElementById('btn-preview');
  const btnInstallPwa = document.getElementById('btn-install-pwa');
  const btnReplay = document.getElementById('btn-replay');
  const btnBackCountdown = document.getElementById('btn-back-countdown');
  const btnOpenGift = document.getElementById('btn-open-gift');
  const btnBackTree = document.getElementById('btn-back-tree');
  const btnExitSnow = document.getElementById('btn-exit-snow');
  const btnReturnChalet = document.getElementById('btn-return-chalet');
  const btnGoVinyl = document.getElementById('btn-go-vinyl');
  const btnVinylBack = document.getElementById('btn-vinyl-back');
  const outdoorReturnBar = document.getElementById('outdoor-return-bar');
  const entryFlashEl = document.getElementById('entry-flash');
  const entryAnnouncePill = document.getElementById('entry-announce-pill');
  const btnThemeSwitch = document.getElementById('btn-theme-switch');
  const themeFlashEl = document.getElementById('theme-flash');
  let isEnteringCabin = false;
  let entryContext = /** @type {'outdoor'|'midnight'} */ ('outdoor');
  let lastEntryKey = '';
  let entryPillTimer = 0;
  let themeFlashTimer = 0;
  const initialPeriod = resolveTimeOfDay(params) === 'morning' ? 'day' : 'night';
  let dayNightTheme = /** @type {'day'|'night'} */ (initialPeriod);

  /**
   * @brief Bascule l'ambiance globale entre nuit etoilee et jour lumineux avec animation fluide.
   * @param {'day'|'night'} theme Mode choisi.
   * @param {boolean} [animate=true] Joue le voile radial de transition.
   * @return {void}
   */
  function setTheme(theme, animate = true) {
    dayNightTheme = theme === 'day' ? 'day' : 'night';
    document.body.dataset.theme = dayNightTheme;
    document.body.dataset.timeOfDay = dayNightTheme === 'day' ? 'morning' : 'night';
    if (btnThemeSwitch) {
      btnThemeSwitch.dataset.mode = dayNightTheme;
      btnThemeSwitch.setAttribute('aria-checked', String(dayNightTheme === 'day'));
    }
    sky.setTheme?.(dayNightTheme);
    hybridScenes?.setTheme?.(dayNightTheme);
    if (animate && themeFlashEl) {
      themeFlashEl.dataset.theme = dayNightTheme;
      themeFlashEl.dataset.active = 'true';
      window.clearTimeout(themeFlashTimer);
      themeFlashTimer = window.setTimeout(() => {
        themeFlashEl.dataset.active = 'false';
      }, 480);
    }
  }
  setTheme(initialPeriod, false);

  /**
   * @brief Choisit aleatoirement une entree (porte, fenetre gauche/droite ou cheminee) sans repeter la precedente.
   * @return {{ mode: 'door'|'window'|'chimney', winSide: 'left'|'right' }}
   */
  function pickRandomEntry() {
    const options = [
      { key: 'door', mode: /** @type {'door'} */ ('door'), winSide: /** @type {'right'} */ ('right') },
      { key: 'window-right', mode: /** @type {'window'} */ ('window'), winSide: /** @type {'right'} */ ('right') },
      { key: 'window-left', mode: /** @type {'window'} */ ('window'), winSide: /** @type {'left'} */ ('left') },
      { key: 'chimney', mode: /** @type {'chimney'} */ ('chimney'), winSide: /** @type {'right'} */ ('right') },
    ].filter((item) => item.key !== lastEntryKey);
    const randArr = new Uint32Array(1);
    let idx = Math.floor(Math.random() * options.length);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(randArr);
      idx = randArr[0] % options.length;
    }
    const chosen = options[idx] ?? options[0];
    lastEntryKey = chosen.key;
    return { mode: chosen.mode, winSide: chosen.winSide };
  }

  /**
   * @brief Affiche brievement une pastille indiquant le passage choisi automatiquement.
   * @param {'door'|'window'|'chimney'} mode Passage retenu.
   * @return {void}
   */
  function showEntryPill(mode) {
    if (!entryAnnouncePill) return;
    const labels = {
      door: 'Entrée par la porte',
      window: 'Entrée par la fenêtre',
      chimney: 'Descente par la cheminée',
    };
    entryAnnouncePill.textContent = labels[mode] ?? 'Entrée dans le chalet';
    entryAnnouncePill.dataset.visible = 'true';
    window.clearTimeout(entryPillTimer);
    entryPillTimer = window.setTimeout(() => {
      entryAnnouncePill.dataset.visible = 'false';
    }, 1500);
  }
  const jukeboxPanel = document.getElementById('vinyl-jukebox');
  const jukeboxList = document.getElementById('vinyl-jukebox-list');
  const btnJukeboxToggle = document.getElementById('btn-jukebox-toggle');
  const btnJukeboxNext = document.getElementById('btn-jukebox-next');
  const jukeboxAmbButtons = Array.from(document.querySelectorAll('[data-jukebox-sound]'));
  const midnightChimney = document.getElementById('midnight-chimney');
  const giftButtons = Array.from(document.querySelectorAll('.gift-box'));
  const btnBackScene = document.getElementById('btn-back-scene');
  const btnDownload = document.getElementById('btn-download');
  const btnSwapMessage = document.getElementById('btn-swap-message');
  const btnCopy = document.getElementById('btn-copy');
  const btnGyro = document.getElementById('btn-gyro');
  const feedbackEl = document.getElementById('card-feedback');
  const errorBanner = document.getElementById('card-error');

  let activeScreen = 'countdown';
  let countdownTimer = 0;
  let trailRaf = 0;
  let sequenceTimers = [];
  let currentShareUrl = `${window.location.origin}${window.location.pathname}`;
  let currentCard = PUBLIC_CARD;
  let lastDigits = { d: '', h: '', m: '', s: '' };
  let lastDingSec = -1;

  /**
   * @brief Met a jour l'etat visuel ARIA des ecrans avec transition 3D CSS.
   * @param {'countdown'|'midnight'|'card'} nextScreen Ecran cible.
   * @return {void}
   */
  function setActiveScreen(nextScreen) {
    activeScreen = nextScreen;
    stageEl.dataset.screen = nextScreen;
    document.body.dataset.screen = nextScreen;
    const map = { countdown: countdownScreen, midnight: midnightScreen, card: cardScreen };
    for (const [key, node] of Object.entries(map)) {
      const isActive = key === nextScreen;
      node.setAttribute('aria-hidden', String(!isActive));
      if ('inert' in node) {
        /** @type {any} */ (node).inert = !isActive;
      }
    }
  }

  /**
   * @brief Annonce une etape aux lecteurs d'ecran sans perturber l'interface.
   * @param {string} message Texte court en francais.
   * @return {void}
   */
  function announce(message) {
    if (liveStatus) liveStatus.textContent = message;
  }

  /**
   * @brief Nettoie les minuteurs de la sequence de minuit.
   * @return {void}
   */
  function clearSequenceTimers() {
    for (const t of sequenceTimers) window.clearTimeout(t);
    sequenceTimers = [];
    if (trailRaf) {
      window.cancelAnimationFrame(trailRaf);
      trailRaf = 0;
    }
  }

  /**
   * @brief Met a jour une valeur de chiffre dans le lecteur d'ecran sr-only.
   * @param {HTMLElement|null} el Element texte.
   * @param {string} key Cle de comparaison.
   * @param {string} value Chaine formatee.
   * @return {void}
   */
  function setDigit(el, key, value) {
    if (!el || lastDigits[key] === value) return;
    lastDigits[key] = value;
    el.textContent = value;
  }

  /**
   * @brief Calcule et met a jour le temps restant jusqu'au 25/12/2026 00:00 heure locale.
   * @return {boolean} True si minuit est deja atteint.
   */
  function updateCountdown() {
    const diffMs = TARGET_MIDNIGHT.getTime() - Date.now();
    if (diffMs <= 0) {
      setDigit(elDays, 'd', '00');
      setDigit(elHours, 'h', '00');
      setDigit(elMinutes, 'm', '00');
      setDigit(elSeconds, 's', '00');
      return true;
    }

    const totalSec = Math.ceil(diffMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;

    if (elDaysWrap) elDaysWrap.hidden = days === 0;
    setDigit(elDays, 'd', pad2(days));
    setDigit(elHours, 'h', pad2(hours));
    setDigit(elMinutes, 'm', pad2(minutes));
    setDigit(elSeconds, 's', pad2(seconds));

    if (lastDingSec !== totalSec) {
      const shouldChime = lastDingSec !== -1 && activeScreen === 'countdown';
      lastDingSec = totalSec;
      if (shouldChime) {
        ambience.playSecondDing(totalSec);
      }
    }
    return false;
  }

  /**
   * @brief Suit la position du traineau SVG pour semer une trainee de poudre doree.
   * @param {number} durationMs Duree de suivi en millisecondes.
   * @return {void}
   */
  function trackSleighTrail(durationMs) {
    if (reducedMotion || !sleighEl) return;
    const start = performance.now();
    const step = (now) => {
      if (activeScreen !== 'midnight' || now - start > durationMs) {
        trailRaf = 0;
        return;
      }
      const rect = sleighEl.getBoundingClientRect();
      if (rect.right > -40 && rect.left < window.innerWidth + 40) {
        sky.emitGoldTrail(rect.left + rect.width * 0.14, rect.top + rect.height * 0.66, 3);
      }
      trailRaf = window.requestAnimationFrame(step);
    };
    trailRaf = window.requestAnimationFrame(step);
  }

  const useWebGL = shouldUseWebGL();
  let applyChaletZoom = /** @type {(progress: number) => void} */ (() => {});
  let interiorFocus = /** @type {'tree'|'vinyl'} */ ('tree');

  /**
   * @brief Bascule la camera interieure entre le sapin et le tourne-disque vinyle.
   * @param {'tree'|'vinyl'} focus Cible de cadrage interieur.
   * @return {void}
   */
  function setInteriorFocus(focus) {
    interiorFocus = focus === 'vinyl' ? 'vinyl' : 'tree';
    const isVinyl = interiorFocus === 'vinyl';
    hybridScenes?.setInteriorFocus(interiorFocus);
    jukeboxUi?.setVisible(isVinyl);
    if (btnBackTree) btnBackTree.hidden = !isVinyl;
    if (btnVinylBack) btnVinylBack.hidden = !isVinyl;
    if (btnExitSnow) btnExitSnow.hidden = isVinyl;
    if (btnGoVinyl) btnGoVinyl.hidden = isVinyl;
  }

  /**
   * @brief Sort du salon vers la neige exterieure pour jouer aux boules de neige.
   * @return {void}
   */
  function exitToSnow() {
    clearSequenceTimers();
    isEnteringCabin = false;
    entryContext = 'outdoor';
    document.body.classList.remove('is-entering-cabin');
    isOutdoorPlay = true;
    countdownScreen.dataset.outdoorPlay = 'true';
    if (outdoorReturnBar) outdoorReturnBar.hidden = false;
    if (entryFlashEl) entryFlashEl.dataset.active = 'false';
    setTheme('day');
    setInteriorFocus('tree');
    sky.setSnowIntensity(1.1);
    setActiveScreen('countdown');
    announce('Sortie au grand jour dans la neige. Glisse en bas pour lancer une boule.');
  }

  /**
   * @brief Finalise l'arrivee dans le salon apres l'animation d'entree.
   * @param {'door'|'window'|'chimney'} entry Passage choisi.
   * @return {void}
   */
  function finishEnterCabin(entry) {
    const fromMidnight = entryContext === 'midnight';
    entryContext = 'outdoor';
    isEnteringCabin = false;
    document.body.classList.remove('is-entering-cabin');
    isOutdoorPlay = false;
    countdownScreen.dataset.outdoorPlay = 'false';
    if (outdoorReturnBar) outdoorReturnBar.hidden = true;
    midnightScreen.classList.remove('is-opening-gift');
    for (const btn of giftButtons) btn.classList.remove('is-open');
    setActiveScreen('midnight');
    setInteriorFocus('tree');
    if (fromMidnight && !reducedMotion) {
      setMidnightPhase('tree');
      sequenceTimers.push(window.setTimeout(() => setMidnightPhase('gifts'), 480));
      sequenceTimers.push(window.setTimeout(() => setMidnightPhase('ready'), 1100));
    } else {
      setMidnightPhase('ready');
    }
    if (entryFlashEl) {
      window.setTimeout(() => {
        entryFlashEl.dataset.active = 'false';
      }, 90);
    }
    const labels = {
      door: 'Entrée par la porte devant le sapin.',
      window: 'Entrée par la fenêtre dans la lueur du salon.',
      chimney: 'Descente par la cheminée près du feu.',
    };
    announce(labels[entry] ?? 'De retour au chaud devant le sapin.');
  }

  /**
   * @brief Ramene directement dans le salon devant le sapin sans rejouer l'intro.
   * @return {void}
   */
  function returnToCabin() {
    clearSequenceTimers();
    isEnteringCabin = false;
    document.body.classList.remove('is-entering-cabin');
    isOutdoorPlay = false;
    countdownScreen.dataset.outdoorPlay = 'false';
    if (outdoorReturnBar) outdoorReturnBar.hidden = true;
    if (entryFlashEl) entryFlashEl.dataset.active = 'false';
    midnightScreen.classList.remove('is-opening-gift');
    for (const btn of giftButtons) btn.classList.remove('is-open');
    setActiveScreen('midnight');
    setMidnightPhase('ready');
    setInteriorFocus('tree');
    announce('De retour au chaud devant le sapin.');
  }

  /**
   * @brief Declenche une entree cinematographique dans le chalet par la porte, fenetre ou cheminee.
   * @param {'door'|'window'|'chimney'} mode Passage choisi.
   * @param {'left'|'right'|'attic'} [winSide] Cote de fenetre clique en 3D ou 2.5D.
   * @return {void}
   */
  function enterCabin(mode = 'door', winSide = 'right') {
    if (isEnteringCabin) return;
    clearSequenceTimers();
    if (reducedMotion || !hybridScenes?.startCabinEntry) {
      finishEnterCabin(mode);
      return;
    }
    isEnteringCabin = true;
    document.body.classList.add('is-entering-cabin');
    showEntryPill(mode);
    if (outdoorReturnBar) outdoorReturnBar.hidden = true;
    if (entryFlashEl) {
      entryFlashEl.dataset.mode = mode;
      entryFlashEl.dataset.active = 'false';
    }
    const started = hybridScenes.startCabinEntry(mode, winSide);
    if (!started) {
      finishEnterCabin(mode);
    }
  }

  /**
   * @brief Met a jour la phase cinematographique de minuit (DOM + scene 3D).
   * @param {string} phase Phase courante.
   * @return {void}
   */
  function setMidnightPhase(phase) {
    midnightScreen.dataset.phase = phase;
    hybridScenes?.setMidnightPhase(phase);
  }

  /**
   * @brief Declenche la choregraphie de minuit (Pere Noel lune, cheminee+fumee, interieur sapin, cadeaux).
   * @param {boolean} isPreview Indique un apercu anticipe.
   * @return {void}
   */
  function playMidnightSequence(isPreview) {
    clearSequenceTimers();
    isEnteringCabin = false;
    entryContext = 'midnight';
    document.body.classList.remove('is-entering-cabin');
    if (entryFlashEl) entryFlashEl.dataset.active = 'false';
    setTheme('night');
    sky.setSnowIntensity(1.3);
    midnightScreen.classList.remove('is-opening-gift');
    for (const btn of giftButtons) btn.classList.remove('is-open');
    setInteriorFocus('tree');

    setActiveScreen('midnight');
    announce(
      isPreview
        ? 'Aperçu de minuit lancé : le traîneau passe et les cadeaux tombent dans la cheminée.'
        : 'Minuit ! Joyeux Noël. Regarde le traîneau du Père Noël.'
    );

    if (reducedMotion) {
      setMidnightPhase('ready');
      return;
    }

    setMidnightPhase('rising');
    sequenceTimers.push(
      window.setTimeout(() => {
        setMidnightPhase('sleigh');
        if (!useWebGL) trackSleighTrail(3400);
      }, 300)
    );
    sequenceTimers.push(
      window.setTimeout(() => {
        setMidnightPhase('chimney');
        if (!useWebGL) {
          const rect = midnightChimney?.getBoundingClientRect();
          if (rect && rect.width > 0) {
            sky.emitGoldTrail(rect.left + rect.width * 0.5, rect.top, 22);
          }
        }
      }, 3900)
    );
    sequenceTimers.push(
      window.setTimeout(() => {
        setMidnightPhase('choose-entry');
        const picked = pickRandomEntry();
        sequenceTimers.push(
          window.setTimeout(() => {
            enterCabin(picked.mode, picked.winSide);
          }, 360)
        );
      }, 6000)
    );
  }

  /**
   * @brief Ouvre le cadeau focal et bascule en 3D vers la carte personnalisee.
   * @param {HTMLElement|null} triggerEl Bouton de cadeau clique.
   * @return {void}
   */
  function openGiftAndRevealCard(triggerEl) {
    if (activeScreen !== 'midnight') return;
    clearSequenceTimers();
    setInteriorFocus('tree');
    const target = triggerEl && triggerEl.classList.contains('gift-box')
      ? triggerEl
      : giftButtons.find((b) => b.dataset.focal === 'true') ?? giftButtons[0];

    if (reducedMotion) {
      setActiveScreen('card');
      wrapped.start();
      announce('Rétrospective de Noël ouverte.');
      return;
    }

    midnightScreen.classList.add('is-opening-gift');
    hybridScenes?.triggerGiftOpen();
    if (target) {
      target.classList.add('is-open');
      const rect = target.getBoundingClientRect();
      if (rect.width > 0) {
        sky.emitGoldTrail(rect.left + rect.width / 2, rect.top + rect.height * 0.25, 36);
      } else {
        sky.emitGoldTrail(window.innerWidth * 0.5, window.innerHeight * 0.65, 36);
      }
    }
    sequenceTimers.push(
      window.setTimeout(() => {
        setActiveScreen('card');
        wrapped.start();
        announce('Rétrospective de Noël ouverte.');
      }, 620)
    );
  }

  /**
   * @brief Affiche un retour temporaire discret sous les actions de la carte.
   * @param {string} msg Message a afficher.
   * @return {void}
   */
  function showFeedback(msg) {
    if (!feedbackEl) return;
    feedbackEl.textContent = msg;
    window.setTimeout(() => {
      if (feedbackEl.textContent === msg) feedbackEl.textContent = '';
    }, 3200);
  }

  // Resolution de la carte (personnelle chiffree ou publique generique).
  const PUBLIC_CARD_STYLES = ['rouge', 'neige', 'nuit', 'soleil', 'azur', 'envolee'];

  /**
   * @brief Tire au hasard un style de carte public different de la derniere visite locale.
   * @return {string} Identifiant de style parmi PUBLIC_CARD_STYLES.
   */
  const pickRandomPublicStyle = () => {
    let previous = '';
    try {
      previous = window.localStorage.getItem('noel-last-card-style') ?? '';
    } catch {
      previous = '';
    }
    const pool = PUBLIC_CARD_STYLES.filter((id) => id !== previous);
    let idx = Math.floor(Math.random() * pool.length);
    if (window.crypto?.getRandomValues) {
      const rand = new Uint32Array(1);
      window.crypto.getRandomValues(rand);
      idx = rand[0] % pool.length;
    }
    const chosen = pool[idx] ?? PUBLIC_CARD_STYLES[0];
    try {
      window.localStorage.setItem('noel-last-card-style', chosen);
    } catch {
      // Stockage local indisponible (navigation privee stricte).
    }
    return chosen;
  };

  const resolved = await resolveCardFromHash(params);
  currentCard = resolved.card;
  currentShareUrl = resolved.shareUrl;
  const isVipCard = resolved.status === 'ok' && isVipStyle(currentCard.style);
  const rareBadge = document.getElementById('rare-drop-badge');
  if (rareBadge) rareBadge.hidden = !resolved.isRareDrop;
  document.body.dataset.isVip = String(isVipCard);
  const initialTemplate = currentCard.style ? currentCard.style : pickRandomPublicStyle();
  let publicMsgIndex = 0;
  if (resolved.status !== 'ok' && !isVipCard) {
    publicMsgIndex = getPublicMessageIndexForStyle(initialTemplate);
    currentCard = { ...currentCard, texte: PUBLIC_MESSAGES[publicMsgIndex].texte };
  }

  if (btnSwapMessage) {
    btnSwapMessage.hidden = resolved.status === 'ok' || isVipCard;
    btnSwapMessage.addEventListener('click', () => {
      publicMsgIndex = (publicMsgIndex + 1) % PUBLIC_MESSAGES.length;
      const next = PUBLIC_MESSAGES[publicMsgIndex];
      currentCard = { ...currentCard, texte: next.texte };
      renderCardDom({ cardEl }, currentCard, currentShareUrl, immersion.getTemplate());
      showFeedback(`Mot affiché : ${next.label}.`);
      announce(`Nouveau message affiché : ${next.label}.`);
    });
  }

  if (errorBanner) {
    errorBanner.hidden = resolved.status !== 'error';
  }

  const immersion = initImmersionLayer({
    targetDate: TARGET_MIDNIGHT,
    countdownScreen,
    useWebGL,
    initialTemplate,
    isCountdownActive: () => activeScreen === 'countdown',
    onChaletZoom: (progress) => applyChaletZoom(progress),
    onSnowHit: () => ambience.playSnowChime(),
    onSelectTemplate: (templateId) => {
      if (resolved.status !== 'ok' && !isVipCard) {
        publicMsgIndex = getPublicMessageIndexForStyle(templateId);
        currentCard = { ...currentCard, texte: PUBLIC_MESSAGES[publicMsgIndex].texte };
      }
      renderCardDom({ cardEl }, currentCard, currentShareUrl, templateId);
      announce(`Style ${templateId} affiché.`);
    },
  });
  const detachBurst = attachCardBurstEffect(cardEl, () => immersion.getTemplate());

  hybridScenes = mountHybridScenes({
    countdownScreen,
    midnightScreen,
    isCountdownActive: () => activeScreen === 'countdown',
    isMidnightActive: () => activeScreen === 'midnight',
    isCardActive: () => activeScreen === 'card',
    isOutdoorPlay: () => isOutdoorPlay,
    onSnowHit: () => ambience.playSnowChime(),
    onOpenGift: () => openGiftAndRevealCard(null),
    onExitSnow: () => exitToSnow(),
    onReturnCabin: (mode = 'door', winSide = 'right') => enterCabin(mode, winSide),
    onEntryFlash: (active, mode = 'door') => {
      if (!entryFlashEl) return;
      entryFlashEl.dataset.mode = mode;
      entryFlashEl.dataset.active = String(Boolean(active));
    },
    onEntryComplete: (mode = 'door') => finishEnterCabin(mode),
    onSelectVinyl: async () => {
      if (interiorFocus !== 'vinyl') {
        setInteriorFocus('vinyl');
        if (ambience.getMode() === 'coupe') {
          await ambience.setMode('noel', lastActiveSound.index);
        }
        announce('Tourne-disque vinyle : choisis ton disque ou ton ambiance.');
        return;
      }
      if (ambience.getMode() !== 'coupe') {
        await ambience.setMode('coupe');
        announce('Musique mise en pause.');
      } else {
        await ambience.setMode(lastActiveSound.mode, lastActiveSound.index);
        announce('Lecture reprise.');
      }
    },
    emitGoldTrail: (x, y, count) => sky.emitGoldTrail(x, y, count),
    onParallax: (nx, ny) => sky.setParallax(nx, ny),
  });
  applyChaletZoom = hybridScenes.setChaletZoom;

  // Enregistrement Service Worker hors-ligne + mise a jour immediate du cache
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => reg.update())
      .catch(() => {});
  }
  let deferredInstallPrompt = /** @type {any} */ (null);
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    deferredInstallPrompt = ev;
    if (btnInstallPwa) btnInstallPwa.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (btnInstallPwa) btnInstallPwa.hidden = true;
  });
  btnInstallPwa?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } catch {
      // Annulation utilisateur silencieuse.
    }
    deferredInstallPrompt = null;
    btnInstallPwa.hidden = true;
  });

  renderCardDom({ cardEl }, currentCard, currentShareUrl, immersion.getTemplate());

  const wrapped = createWrappedController({
    stageEl: /** @type {HTMLElement} */ (document.getElementById('wrapped-stage')),
    cardSlideEl: /** @type {HTMLElement} */ (document.getElementById('wrapped-card-slide')),
    progressEl: /** @type {HTMLElement} */ (document.getElementById('wrapped-progress')),
    counterEl: document.getElementById('wrapped-counter'),
    btnPrev: document.getElementById('btn-wrapped-prev'),
    btnNext: document.getElementById('btn-wrapped-next'),
    btnPause: document.getElementById('btn-wrapped-pause'),
    card: currentCard,
    reducedMotion,
    isScreenActive: () => activeScreen === 'card',
    onAnnounce: announce,
    onEnterCard: () => {
      announce('Ta carte de Noël est ouverte.');
      cardEl.focus({ preventScroll: true });
      if (siteFinaleEl && cardScreen.scrollHeight <= cardScreen.clientHeight + 24) {
        siteFinaleEl.classList.add('is-end-pulse');
      }
    },
    onBackFromFirst: () => {
      wrapped.stop();
      returnToCabin();
    },
  });

  // Reaction douce end-pulse au scroll en bas de l'ecran final + masquage header propre
  let finalePulseCooldown = 0;
  const onCardScroll = () => {
    const scrolledTop = cardScreen.scrollTop > 10;
    document.body.classList.toggle('is-card-scrolled', scrolledTop);
    if (!siteFinaleEl) return;
    const atBottom = cardScreen.scrollTop + cardScreen.clientHeight >= cardScreen.scrollHeight - 28;
    siteFinaleEl.classList.toggle('is-end-pulse', atBottom);
    const now = performance.now();
    if (atBottom && now - finalePulseCooldown > 2400) {
      finalePulseCooldown = now;
      sky.emitGoldTrail(window.innerWidth * 0.5, window.innerHeight - 36, 12);
    }
  };
  cardScreen.addEventListener('scroll', onCardScroll, { passive: true });

  startPendingMidnight = () => {
    if (!pendingMidnightLaunch) return;
    pendingMidnightLaunch = false;
    playMidnightSequence(pendingPreviewFlag);
  };

  // Demarrage sur la sequence de minuit (apres fermeture de la modale son) si ?preview ou si minuit est deja passe.
  const midnightReached = updateCountdown();
  if (previewRequested || midnightReached) {
    if (isLoaderUiReady) {
      playMidnightSequence(previewRequested && !midnightReached);
    } else {
      pendingMidnightLaunch = true;
      pendingPreviewFlag = previewRequested && !midnightReached;
      setActiveScreen('midnight');
      setMidnightPhase('rising');
    }
  } else {
    setActiveScreen('countdown');
    countdownTimer = window.setInterval(() => {
      if (activeScreen === 'countdown' && updateCountdown()) {
        window.clearInterval(countdownTimer);
        countdownTimer = 0;
        if (isLoaderUiReady) {
          playMidnightSequence(false);
        } else {
          pendingMidnightLaunch = true;
          pendingPreviewFlag = false;
          setActiveScreen('midnight');
          setMidnightPhase('rising');
        }
      }
    }, 250);
  }

  // Controleurs de navigation.
  btnPreview?.addEventListener('click', () => playMidnightSequence(true));
  btnReplay?.addEventListener('click', () => playMidnightSequence(true));
  btnBackCountdown?.addEventListener('click', () => {
    clearSequenceTimers();
    sky.setSnowIntensity(1);
    setInteriorFocus('tree');
    setMidnightPhase('idle');
    updateCountdown();
    setActiveScreen('countdown');
  });
  btnBackScene?.addEventListener('click', () => {
    wrapped.stop();
    returnToCabin();
  });
  btnBackTree?.addEventListener('click', () => {
    setInteriorFocus('tree');
    announce('Retour devant le sapin.');
  });
  btnVinylBack?.addEventListener('click', () => {
    setInteriorFocus('tree');
    announce('Retour devant le sapin.');
  });
  btnExitSnow?.addEventListener('click', () => exitToSnow());
  btnReturnChalet?.addEventListener('click', () => {
    const picked = pickRandomEntry();
    enterCabin(picked.mode, picked.winSide);
  });
  btnThemeSwitch?.addEventListener('click', () => {
    const next = dayNightTheme === 'day' ? 'night' : 'day';
    setTheme(next, true);
    announce(next === 'day' ? 'Mode jour activé.' : 'Mode nuit activé.');
  });
  btnGoVinyl?.addEventListener('click', async () => {
    setInteriorFocus('vinyl');
    if (ambience.getMode() === 'coupe') {
      await ambience.setMode('noel', lastActiveSound.index);
    }
    announce('Choisis un disque ou une ambiance devant le tourne-disque.');
  });
  btnOpenGift?.addEventListener('click', () => openGiftAndRevealCard(null));
  for (const btn of giftButtons) {
    btn.addEventListener('click', () => openGiftAndRevealCard(btn));
  }

  // Actions carte : telechargement PNG, copie du lien, gyroscope optionnel.
  btnDownload?.addEventListener('click', async () => {
    btnDownload.setAttribute('disabled', 'true');
    try {
      const blob = await renderCardToPngBlob(currentCard, currentShareUrl, immersion.getTemplate());
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = currentCard.prenom
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'noel-2026';
      link.href = url;
      link.download = `minuit-a-labri-${slug}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showFeedback('Carte PNG enregistrée.');
    } catch {
      showFeedback('Export PNG indisponible sur ce navigateur.');
    } finally {
      btnDownload.removeAttribute('disabled');
    }
  });

  btnCopy?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(currentShareUrl);
      showFeedback('Lien copié.');
    } catch {
      showFeedback('Copie impossible ici, utilisez la barre d\'adresse.');
    }
  });

  const hasGyro = 'DeviceOrientationEvent' in window && window.matchMedia('(pointer: coarse)').matches;
  if (btnGyro) {
    btnGyro.hidden = !hasGyro || reducedMotion;
    btnGyro.addEventListener('click', async () => {
      const active = await tilt.enableGyroscope();
      btnGyro.textContent = active ? 'Relief actif' : 'Capteur refusé';
      if (active) btnGyro.setAttribute('disabled', 'true');
    });
  }

  // Selecteur d'ambiance sonore MP3 / Web Audio (4 classiques toujours presents et jouables).
  soundUi = createSoundPlaylistUi({
    btnMute: btnSoundMute,
    btnToggle: btnSoundToggle,
    currentLabel: soundCurrentLabel,
    soundButtons,
    playlistSection: soundPlaylistSection,
    playlistList: soundPlaylistList,
    btnNext: btnSoundNext,
    btnDing: btnSoundDing,
    modeNames,
    onSelectTrack: async (index, title) => {
      if ((await ambience.setMode('noel', index)) === 'noel') {
        announce(`Playlist de Noël : ${title}.`);
      }
      setSoundMenuOpen(false);
    },
    onNextTrack: async () => {
      const mode = await ambience.nextTrack();
      const current = ambience.getCurrentTrack();
      if (mode === 'noel' && current) announce(`Piste suivante : ${current.title}.`);
    },
    onToggleDing: () => {
      const next = ambience.setDingEnabled(!ambience.isDingEnabled());
      if (next) ambience.setExplicitMute(false);
      soundUi?.syncDing(next);
      announce(next ? 'Clochette chaque seconde activée.' : 'Clochette chaque seconde coupée.');
    },
  });
  jukeboxUi = createVinylJukeboxUi({
    panel: jukeboxPanel,
    list: jukeboxList,
    btnPlayPause: btnJukeboxToggle,
    btnNext: btnJukeboxNext,
    ambienceButtons: jukeboxAmbButtons,
    onSelectTrack: async (index, title) => {
      ambience.setExplicitMute(false);
      if ((await ambience.setMode('noel', index)) === 'noel') {
        announce(`Disque sélectionné : ${title}.`);
      }
    },
    onTogglePlay: async () => {
      if (ambience.getMode() !== 'coupe') {
        ambience.setExplicitMute(true);
        await ambience.setMode('coupe');
        announce('Musique en pause.');
        return;
      }
      ambience.setExplicitMute(false);
      await ambience.setMode(lastActiveSound.mode, lastActiveSound.index);
      announce('Lecture reprise.');
    },
    onNextTrack: async () => {
      ambience.setExplicitMute(false);
      const mode = await ambience.nextTrack();
      const current = ambience.getCurrentTrack();
      if (mode === 'noel' && current) announce(`Piste suivante : ${current.title}.`);
    },
    onSelectAmbience: async (mode) => {
      ambience.setExplicitMute(mode === 'coupe');
      await ambience.setMode(mode);
      const labels = {
        boite: 'Carillon boîte à musique activé.',
        cheminee: 'Feu de cheminée activé.',
        coupe: 'Son coupé.',
      };
      announce(labels[mode] ?? '');
    },
  });
  soundUi.render(ambience.getPlaylist());
  soundUi.syncDing(ambience.isDingEnabled());
  jukeboxUi.render(ambience.getPlaylist());
  jukeboxUi.sync({ mode: ambience.getMode(), track: ambience.getCurrentTrack(), index: 0 });
  ambience
    .loadPlaylist()
    .then((list) => {
      soundUi?.render(list);
      jukeboxUi?.render(list);
    })
    .catch(() => {}); // Enrichissement manifeste optionnel.

  /**
   * @brief Ouvre ou ferme le menu d'ambiance sonore.
   * @param {boolean} open Etat desire du menu.
   * @return {void}
   */
  function setSoundMenuOpen(open) {
    if (!soundMenu || !btnSoundToggle) return;
    soundMenu.hidden = !open;
    btnSoundToggle.setAttribute('aria-expanded', String(open));
  }

  btnSoundMute?.addEventListener('click', async (ev) => {
    ev.stopPropagation();
    if (ambience.getMode() !== 'coupe') {
      ambience.setExplicitMute(true);
      await ambience.setMode('coupe');
      announce('Son coupé.');
      return;
    }
    ambience.setExplicitMute(false);
    const resumed = await ambience.setMode(lastActiveSound.mode, lastActiveSound.index);
    const current = ambience.getCurrentTrack();
    announce(resumed === 'noel' && current ? `Son réactivé : ${current.title}.` : 'Son réactivé.');
  });

  btnSoundToggle?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    setSoundMenuOpen(Boolean(soundMenu?.hidden));
  });

  document.addEventListener('click', (ev) => {
    if (!soundMenu || soundMenu.hidden) return;
    const target = /** @type {Node|null} */ (ev.target);
    if (target && !target.closest?.('.sound-dock-wrap')) {
      setSoundMenuOpen(false);
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && soundMenu && !soundMenu.hidden) {
      setSoundMenuOpen(false);
      btnSoundToggle?.focus();
    }
  });

  for (const btn of soundButtons) {
    btn.addEventListener('click', async () => {
      const requested = /** @type {'coupe'|'noel'|'boite'|'cheminee'} */ (btn.getAttribute('data-sound') ?? 'coupe');
      const activeMode = await ambience.setMode(requested);
      setSoundMenuOpen(false);
      if (requested === 'boite') {
        const canEnterRoom =
          activeScreen === 'card' ||
          activeScreen === 'midnight' ||
          (activeScreen === 'countdown' && (updateCountdown() || previewRequested));
        if (canEnterRoom) {
          if (activeScreen === 'card') wrapped.stop();
          clearSequenceTimers();
          pendingMidnightLaunch = false;
          midnightScreen.classList.remove('is-opening-gift');
          setActiveScreen('midnight');
          setMidnightPhase('ready');
          setInteriorFocus('vinyl');
          announce('Boîte à musique activée devant le tourne-disque vinyle.');
          return;
        }
      }
      const current = ambience.getCurrentTrack();
      if (activeMode === 'noel' && current) {
        announce(`Musique de Noël : ${current.title}.`);
        return;
      }
      const labels = {
        coupe: 'Ambiance coupée.',
        noel: 'Musique de Noël activée.',
        boite: 'Boîte à musique activée.',
        cheminee: 'Cheminée douce activée.',
      };
      announce(labels[activeMode] ?? '');
    });
  }

  // Changement de hash a chaud (si l'utilisateur colle un autre lien).
  window.addEventListener('hashchange', () => {
    window.location.reload();
  });

  const newYearPill = document.getElementById('newyear-countdown-pill');
  const newYearEyebrow = document.getElementById('newyear-countdown-eyebrow');
  const newYearPillText = document.getElementById('newyear-countdown-text');
  const stayOnChristmas = params.get('stay') === '1';
  let hasNewYearRedirected = false;
  let newYearTimer = 0;

  /**
   * @brief Met a jour le decompte vers le 1er janvier 2027, la lueur du decor et la redirection sure.
   * @return {void}
   */
  function updateNewYearCountdown() {
    const state = computeNewYearState(Date.now(), TARGET_NEW_YEAR_MS);
    if (newYearPill) {
      newYearPill.dataset.nyPhase = state.phase;
      newYearPill.setAttribute('aria-label', state.ariaLabel);
    }
    if (newYearEyebrow) newYearEyebrow.textContent = state.eyebrow;
    if (newYearPillText) newYearPillText.textContent = state.label;
    document.documentElement.style.setProperty('--ny-urgency', state.urgency.toFixed(3));
    hybridScenes?.setNewYearUrgency?.(state.urgency);

    if (
      shouldAutoRedirect(state, {
        stay: stayOnChristmas,
        hasRedirected: hasNewYearRedirected,
        currentHref: window.location.href,
        targetUrl: NEW_YEAR_REDIRECT_URL,
      })
    ) {
      hasNewYearRedirected = true;
      window.location.replace(NEW_YEAR_REDIRECT_URL);
    }
  }
  updateNewYearCountdown();
  newYearTimer = window.setInterval(updateNewYearCountdown, 1000);

  window.addEventListener('beforeunload', () => {
    if (countdownTimer) window.clearInterval(countdownTimer);
    if (newYearTimer) window.clearInterval(newYearTimer);
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
    cardScreen.removeEventListener('scroll', onCardScroll);
    clearSequenceTimers();
    loader.destroy();
    hybridScenes.destroy();
    immersion.destroy();
    wrapped.destroy();
    detachBurst();
    tilt.destroy();
    sky.destroy();
    ambience.destroy();
  });
}

bootstrap();
