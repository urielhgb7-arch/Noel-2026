/**
 * @file app.mjs
 * @brief Orchestrateur principal : decompte local vers le 25/12/2026 a 00:00,
 * transitions 3D CSS, scene de minuit (traineau, sapin, cadeaux) et carte
 * chiffree dechiffree localement par WebCrypto.
 */

import { createAmbienceEngine } from './audio.mjs';
import { attachCardTilt, renderCardDom, renderCardToPngBlob } from './card-render.mjs';
import { decryptCardPayload, parseFragmentLink } from './crypto.mjs';
import { createSkyEngine } from './sky.mjs';
import { createWrappedController } from './wrapped.mjs';

const TARGET_MIDNIGHT = new Date(2026, 11, 25, 0, 0, 0, 0);
const RING_CIRCUMFERENCE = 2 * Math.PI * 52;

const PUBLIC_CARD = {
  prenom: '',
  couleur: '#1D4237',
  type: /** @type {'public'} */ ('public'),
  texte:
    'Joyeux Noël 2026.\n\nQue cette nuit d\'hiver soit douce, éclairée et entourée de celles et ceux qui comptent vraiment. Profite de ce moment à l\'abri.',
  signature: 'Édition 2026 · 25 décembre 2026',
  bandeau: 'Joyeux Noël 2026 · Minuit à l\'Abri · Paix, chaleur et lumière pour 2027',
};

/**
 * @brief Formate un entier sur deux chiffres pour l'horloge tabulaire.
 * @param {number} value Nombre entier >= 0.
 * @return {string} Chaine zero-paddee.
 */
function pad2(value) {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

/**
 * @brief Charge et dechiffre une carte chiffree depuis le fragment d'URL.
 * Ne divulgue jamais si l'identifiant existe ou pourquoi le dechiffrement echoue.
 * @return {Promise<{ status: 'public'|'ok'|'error', card: typeof PUBLIC_CARD, shareUrl: string }>}
 */
async function resolveCardFromHash() {
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const parsed = parseFragmentLink(window.location.hash);

  if (!parsed) {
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

  const sky = createSkyEngine(skyCanvas);
  const ambience = createAmbienceEngine();
  const cardEl = /** @type {HTMLElement} */ (document.getElementById('collector-card'));
  const tilt = attachCardTilt(cardEl);

  const elDays = document.getElementById('cd-days');
  const elHours = document.getElementById('cd-hours');
  const elMinutes = document.getElementById('cd-minutes');
  const elSeconds = document.getElementById('cd-seconds');
  const elDaysWrap = document.getElementById('cd-days-wrap');
  const ringHours = document.getElementById('ring-hours');
  const ringMinutes = document.getElementById('ring-minutes');
  const ringSeconds = document.getElementById('ring-seconds');

  const btnPreview = document.getElementById('btn-preview');
  const btnReplay = document.getElementById('btn-replay');
  const btnBackCountdown = document.getElementById('btn-back-countdown');
  const btnOpenGift = document.getElementById('btn-open-gift');
  const giftButtons = Array.from(document.querySelectorAll('.gift-box'));
  const btnBackScene = document.getElementById('btn-back-scene');
  const btnDownload = document.getElementById('btn-download');
  const btnCopy = document.getElementById('btn-copy');
  const btnGyro = document.getElementById('btn-gyro');
  const feedbackEl = document.getElementById('card-feedback');
  const errorBanner = document.getElementById('card-error');
  const btnSoundToggle = document.getElementById('btn-sound-toggle');
  const soundMenu = document.getElementById('sound-menu');
  const soundCurrentLabel = document.getElementById('sound-current-label');
  const soundButtons = Array.from(document.querySelectorAll('[data-sound]'));

  let activeScreen = 'countdown';
  let countdownTimer = 0;
  let trailRaf = 0;
  let sequenceTimers = [];
  let currentShareUrl = `${window.location.origin}${window.location.pathname}`;
  let currentCard = PUBLIC_CARD;
  let lastDigits = { d: '', h: '', m: '', s: '' };

  /**
   * @brief Met a jour l'etat visuel ARIA des ecrans avec transition 3D CSS.
   * @param {'countdown'|'midnight'|'card'} nextScreen Ecran cible.
   * @return {void}
   */
  function setActiveScreen(nextScreen) {
    activeScreen = nextScreen;
    stageEl.dataset.screen = nextScreen;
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
   * @brief Met a jour la progression d'un anneau SVG de decompte.
   * @param {Element|null} circle Element circle SVG.
   * @param {number} ratio Fraction ecoulee/restante [0..1].
   * @return {void}
   */
  function setRing(circle, ratio) {
    if (!circle) return;
    const offset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, ratio)));
    circle.setAttribute('stroke-dashoffset', offset.toFixed(2));
  }

  /**
   * @brief Met a jour une valeur de chiffre avec impulsion discrete au changement.
   * @param {HTMLElement|null} el Element texte.
   * @param {string} key Cle de comparaison.
   * @param {string} value Chaine formatee.
   * @return {void}
   */
  function setDigit(el, key, value) {
    if (!el || lastDigits[key] === value) return;
    lastDigits[key] = value;
    el.textContent = value;
    if (!reducedMotion) {
      el.classList.remove('is-tick');
      // Force un reflow minimal pour rejouer l'animation de bascule.
      void el.offsetWidth;
      el.classList.add('is-tick');
    }
  }

  /**
   * @brief Calcule et affiche le temps restant jusqu'au 25/12/2026 00:00 heure locale.
   * @return {boolean} True si minuit est deja atteint.
   */
  function updateCountdown() {
    const diffMs = TARGET_MIDNIGHT.getTime() - Date.now();
    if (diffMs <= 0) {
      setDigit(elDays, 'd', '00');
      setDigit(elHours, 'h', '00');
      setDigit(elMinutes, 'm', '00');
      setDigit(elSeconds, 's', '00');
      setRing(ringHours, 1);
      setRing(ringMinutes, 1);
      setRing(ringSeconds, 1);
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

    setRing(ringHours, (24 - (hours + minutes / 60)) / 24);
    setRing(ringMinutes, (60 - (minutes + seconds / 60)) / 60);
    setRing(ringSeconds, (60 - seconds) / 60);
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

  /**
   * @brief Declenche la choregraphie de minuit (rideau, traineau, sapin, cadeaux).
   * @param {boolean} isPreview Indique un apercu anticipe.
   * @return {void}
   */
  function playMidnightSequence(isPreview) {
    clearSequenceTimers();
    sky.setSnowIntensity(1.3);
    midnightScreen.classList.remove('is-opening-gift');
    for (const btn of giftButtons) btn.classList.remove('is-open');

    setActiveScreen('midnight');
    announce(
      isPreview
        ? 'Aperçu de minuit lancé : le traîneau passe, le sapin et les cadeaux apparaissent.'
        : 'Minuit ! Joyeux Noël. Un cadeau t\'attend.'
    );

    if (reducedMotion) {
      midnightScreen.dataset.phase = 'ready';
      return;
    }

    midnightScreen.dataset.phase = 'rising';
    sequenceTimers.push(
      window.setTimeout(() => {
        midnightScreen.dataset.phase = 'sleigh';
        trackSleighTrail(2900);
      }, 420)
    );
    sequenceTimers.push(
      window.setTimeout(() => {
        midnightScreen.dataset.phase = 'tree';
      }, 1650)
    );
    sequenceTimers.push(
      window.setTimeout(() => {
        midnightScreen.dataset.phase = 'gifts';
      }, 2550)
    );
    sequenceTimers.push(
      window.setTimeout(() => {
        midnightScreen.dataset.phase = 'ready';
      }, 3350)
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
    if (target) {
      target.classList.add('is-open');
      const rect = target.getBoundingClientRect();
      sky.emitGoldTrail(rect.left + rect.width / 2, rect.top + rect.height * 0.25, 36);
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
  const resolved = await resolveCardFromHash();
  currentCard = resolved.card;
  currentShareUrl = resolved.shareUrl;

  if (errorBanner) {
    errorBanner.hidden = resolved.status !== 'error';
  }

  renderCardDom(
    {
      badge: /** @type {HTMLElement} */ (document.getElementById('card-badge')),
      greeting: /** @type {HTMLElement} */ (document.getElementById('card-greeting')),
      name: /** @type {HTMLElement} */ (document.getElementById('card-name')),
      body: /** @type {HTMLElement} */ (document.getElementById('card-body')),
      signature: /** @type {HTMLElement} */ (document.getElementById('card-signature')),
      qrCanvas: /** @type {HTMLCanvasElement} */ (document.getElementById('card-qr')),
      marquee: document.getElementById('card-marquee'),
      marqueePrimary: document.getElementById('card-marquee-primary'),
      marqueeClone: document.getElementById('card-marquee-clone'),
      cardEl,
    },
    currentCard,
    currentShareUrl
  );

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
    },
  });

  // Demarrage sur la sequence de minuit si ?preview ou si minuit est deja passe.
  const midnightReached = updateCountdown();
  if (previewRequested || midnightReached) {
    playMidnightSequence(previewRequested && !midnightReached);
  } else {
    setActiveScreen('countdown');
    countdownTimer = window.setInterval(() => {
      if (activeScreen === 'countdown' && updateCountdown()) {
        window.clearInterval(countdownTimer);
        countdownTimer = 0;
        playMidnightSequence(false);
      }
    }, 1000);
  }

  // Controleurs de navigation.
  btnPreview?.addEventListener('click', () => playMidnightSequence(true));
  btnReplay?.addEventListener('click', () => playMidnightSequence(true));
  btnBackCountdown?.addEventListener('click', () => {
    clearSequenceTimers();
    sky.setSnowIntensity(1);
    updateCountdown();
    setActiveScreen('countdown');
  });
  btnBackScene?.addEventListener('click', () => {
    wrapped.stop();
    midnightScreen.dataset.phase = 'ready';
    midnightScreen.classList.remove('is-opening-gift');
    for (const btn of giftButtons) btn.classList.remove('is-open');
    setActiveScreen('midnight');
  });
  btnOpenGift?.addEventListener('click', () => openGiftAndRevealCard(null));
  for (const btn of giftButtons) {
    btn.addEventListener('click', () => openGiftAndRevealCard(btn));
  }

  // Actions carte : telechargement PNG, copie du lien, gyroscope optionnel.
  btnDownload?.addEventListener('click', async () => {
    btnDownload.setAttribute('disabled', 'true');
    try {
      const blob = await renderCardToPngBlob(currentCard, currentShareUrl);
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

  // Selecteur d'ambiance sonore Web Audio en haut a droite (strictement au clic).
  const modeNames = {
    coupe: 'Coupé',
    boite: 'Boîte à musique',
    cheminee: 'Cheminée douce',
  };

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

  btnSoundToggle?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    setSoundMenuOpen(Boolean(soundMenu?.hidden));
  });

  document.addEventListener('click', (ev) => {
    if (!soundMenu || soundMenu.hidden) return;
    const target = /** @type {Node|null} */ (ev.target);
    if (target && !target.closest?.('.sound-control')) {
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
      const requested = /** @type {'coupe'|'boite'|'cheminee'} */ (btn.getAttribute('data-sound') ?? 'coupe');
      const activeMode = await ambience.setMode(requested);
      for (const item of soundButtons) {
        item.setAttribute('aria-pressed', String(item.getAttribute('data-sound') === activeMode));
      }
      const modeLabel = modeNames[activeMode] ?? 'Coupé';
      if (soundCurrentLabel) soundCurrentLabel.textContent = modeLabel;
      if (btnSoundToggle) {
        btnSoundToggle.dataset.active = String(activeMode !== 'coupe');
        btnSoundToggle.setAttribute('aria-label', `Ambiance sonore : ${modeLabel}`);
      }
      setSoundMenuOpen(false);
      const labels = {
        coupe: 'Ambiance coupée.',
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

  window.addEventListener('beforeunload', () => {
    if (countdownTimer) window.clearInterval(countdownTimer);
    clearSequenceTimers();
    wrapped.destroy();
    tilt.destroy();
    sky.destroy();
    ambience.destroy();
  });
}

bootstrap();
