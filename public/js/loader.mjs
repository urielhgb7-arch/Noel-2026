/**
 * @file loader.mjs
 * @brief Ecran de chargement guirlande 16 ampoules (0% -> 100%) et modale
 * d'activation sonore « Activer le son ? » sans autoplay ni innerHTML.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const BULB_COUNT = 16;
const BULB_COLORS = [
  { hex: '#C84B31', glow: 'rgba(200, 75, 49, 0.55)' },
  { hex: '#2D6A4F', glow: 'rgba(45, 106, 79, 0.55)' },
  { hex: '#E8BE6A', glow: 'rgba(232, 190, 106, 0.65)' },
];

/**
 * @brief Calcule la position d'un point le long de la courbe quadratique de la guirlande.
 * @param {number} t Parametre normalise [0..1].
 * @return {{ x: number, y: number }} Coordonnees SVG dans un repere 560x120.
 */
function sampleGarlandCurve(t) {
  const x0 = 24;
  const y0 = 26;
  const cx = 280;
  const cy = 104;
  const x1 = 536;
  const y1 = 26;
  const u = 1 - t;
  return {
    x: u * u * x0 + 2 * u * t * cx + t * t * x1,
    y: u * u * y0 + 2 * u * t * cy + t * t * y1,
  };
}

/**
 * @brief Construit les 16 ampoules SVG de la guirlande via createElementNS.
 * @param {SVGSVGElement|null} svgEl Element SVG cible.
 * @return {Array<SVGGElement>} Liste des groupes d'ampoules ordonnes de gauche a droite.
 */
function buildGarlandBulbs(svgEl) {
  if (!svgEl) return [];
  const bulbsGroup = svgEl.querySelector('#garland-bulbs');
  if (!bulbsGroup) return [];
  bulbsGroup.replaceChildren();

  const items = [];
  for (let i = 0; i < BULB_COUNT; i++) {
    const t = i / (BULB_COUNT - 1);
    const { x, y } = sampleGarlandCurve(t);
    const palette = BULB_COLORS[i % BULB_COLORS.length];

    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'garland-bulb');
    g.setAttribute('data-lit', 'false');
    g.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);

    const halo = document.createElementNS(SVG_NS, 'circle');
    halo.setAttribute('class', 'garland-halo');
    halo.setAttribute('cx', '0');
    halo.setAttribute('cy', '17');
    halo.setAttribute('r', '18');
    halo.setAttribute('fill', palette.glow);

    const socket = document.createElementNS(SVG_NS, 'rect');
    socket.setAttribute('class', 'garland-socket');
    socket.setAttribute('x', '-3.2');
    socket.setAttribute('y', '0');
    socket.setAttribute('width', '6.4');
    socket.setAttribute('height', '6.5');
    socket.setAttribute('rx', '1.5');

    const glass = document.createElementNS(SVG_NS, 'ellipse');
    glass.setAttribute('class', 'garland-bulb-glass');
    glass.setAttribute('cx', '0');
    glass.setAttribute('cy', '15.5');
    glass.setAttribute('rx', '6.2');
    glass.setAttribute('ry', '9.2');
    glass.setAttribute('fill', palette.hex);

    const core = document.createElementNS(SVG_NS, 'ellipse');
    core.setAttribute('class', 'garland-bulb-core');
    core.setAttribute('cx', '-1.2');
    core.setAttribute('cy', '13.5');
    core.setAttribute('rx', '2.1');
    core.setAttribute('ry', '3.6');
    core.setAttribute('fill', '#FFF6DC');

    g.appendChild(halo);
    g.appendChild(socket);
    g.appendChild(glass);
    g.appendChild(core);
    bulbsGroup.appendChild(g);
    items.push(g);
  }
  return items;
}

/**
 * @brief Affiche la modale « Activer le son ? » et gere Oui / Non / Escape.
 * @param {{
 *   modalEl: HTMLElement|null,
 *   btnYes: HTMLElement|null,
 *   btnNo: HTMLElement|null,
 *   onEnableSound: () => Promise<void>|void
 * }} opts References DOM et callback d'activation sonore.
 * @return {{ open: () => void, close: () => void, destroy: () => void }}
 */
function createSoundPromptModal(opts) {
  const { modalEl, btnYes, btnNo, onEnableSound } = opts;
  let isOpen = false;
  let closeTimer = 0;

  const close = () => {
    if (!modalEl || !isOpen) return;
    isOpen = false;
    modalEl.classList.add('is-closing');
    document.removeEventListener('keydown', onKeyDown);
    closeTimer = window.setTimeout(() => {
      modalEl.hidden = true;
      modalEl.classList.remove('is-closing');
    }, 240);
  };

  const onKeyDown = (ev) => {
    if (ev.key === 'Escape' && isOpen) {
      ev.preventDefault();
      close();
    }
  };

  const onYes = async () => {
    close();
    try {
      await onEnableSound();
    } catch {
      // Lecture audio bloquee par le navigateur : l'utilisateur pourra activer via le menu.
    }
  };

  const onNo = () => {
    close();
  };

  const onBackdrop = (ev) => {
    if (ev.target === modalEl) close();
  };

  btnYes?.addEventListener('click', onYes);
  btnNo?.addEventListener('click', onNo);
  modalEl?.addEventListener('click', onBackdrop);

  return {
    open() {
      if (!modalEl) return;
      if (closeTimer) {
        window.clearTimeout(closeTimer);
        closeTimer = 0;
      }
      modalEl.hidden = false;
      modalEl.classList.remove('is-closing');
      isOpen = true;
      document.addEventListener('keydown', onKeyDown);
      window.setTimeout(() => {
        btnYes?.focus({ preventScroll: true });
      }, 40);
    },
    close,
    destroy() {
      if (closeTimer) window.clearTimeout(closeTimer);
      document.removeEventListener('keydown', onKeyDown);
      btnYes?.removeEventListener('click', onYes);
      btnNo?.removeEventListener('click', onNo);
      modalEl?.removeEventListener('click', onBackdrop);
    },
  };
}

/**
 * @brief Lance l'ecran de chargement guirlande puis ouvre la modale « Activer le son ? ».
 * @param {{
 *   preloadAssets: (onProgress: (ratio: number) => void) => Promise<void>,
 *   onEnableSound: () => Promise<void>|void,
 *   fastMode?: boolean
 * }} opts Configuration de prechargement et callbacks.
 * @return {{ ready: Promise<void>, destroy: () => void }}
 */
export function runGarlandLoader(opts) {
  const loaderEl = document.getElementById('garland-loader');
  const svgEl = /** @type {SVGSVGElement|null} */ (document.getElementById('garland-svg'));
  const percentEl = document.getElementById('garland-percent');
  const modalEl = document.getElementById('sound-prompt-modal');
  const btnYes = document.getElementById('btn-sound-prompt-yes');
  const btnNo = document.getElementById('btn-sound-prompt-no');

  const bulbs = buildGarlandBulbs(svgEl);
  const soundModal = createSoundPromptModal({
    modalEl,
    btnYes,
    btnNo,
    onEnableSound: opts.onEnableSound,
  });

  if (!loaderEl) {
    return { ready: Promise.resolve(), destroy: () => soundModal.destroy() };
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const minDurationMs = opts.fastMode || reducedMotion ? 220 : 1200;
  const maxDurationMs = opts.fastMode ? 700 : 4000;

  let realProgress = 0;
  let assetsSettled = false;
  let displayedRatio = 0;
  let rafId = 0;
  let finishTimer = 0;
  let destroyed = false;

  const updateView = (ratio) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    const pct = Math.round(clamped * 100);
    if (percentEl) percentEl.textContent = `${pct}%`;
    const litCount = Math.round(clamped * BULB_COUNT);
    for (let i = 0; i < bulbs.length; i++) {
      bulbs[i].setAttribute('data-lit', i < litCount ? 'true' : 'false');
    }
  };

  const fontsReady = document.fonts?.ready ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  const assetPromise = Promise.all([
    Promise.resolve(opts.preloadAssets((p) => {
      realProgress = Math.max(realProgress, Math.min(1, p));
    })).catch(() => {}),
    fontsReady,
  ]).then(() => {
    realProgress = 1;
    assetsSettled = true;
  });

  const ready = new Promise((resolve) => {
    const startMs = performance.now();
    let closed = false;

    const finalize = () => {
      if (closed || destroyed) return;
      closed = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      updateView(1);
      loaderEl.classList.add('is-done');
      loaderEl.setAttribute('aria-hidden', 'true');
      finishTimer = window.setTimeout(() => {
        loaderEl.hidden = true;
        soundModal.open();
        resolve();
      }, opts.fastMode || reducedMotion ? 90 : 380);
    };

    const maxGuard = window.setTimeout(() => {
      assetsSettled = true;
      realProgress = 1;
      finalize();
    }, maxDurationMs);

    const tick = (now) => {
      if (closed || destroyed) return;
      const elapsed = now - startMs;
      const timeCap = Math.min(1, elapsed / minDurationMs);
      const target = assetsSettled ? timeCap : Math.min(0.92, Math.max(realProgress * 0.92, timeCap * 0.82));
      displayedRatio += (target - displayedRatio) * (opts.fastMode ? 0.45 : 0.16);
      if (target - displayedRatio < 0.006) displayedRatio = target;
      updateView(displayedRatio);

      if (assetsSettled && elapsed >= minDurationMs && displayedRatio >= 0.995) {
        window.clearTimeout(maxGuard);
        finalize();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    void assetPromise;
    rafId = window.requestAnimationFrame(tick);
  });

  return {
    ready,
    destroy() {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (finishTimer) window.clearTimeout(finishTimer);
      soundModal.destroy();
    },
  };
}
