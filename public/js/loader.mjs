/**
 * @file loader.mjs
 * @brief Ecran de chargement Sapin avec guirlande en spirale (16 ampoules de la base
 * au sommet de 0% a 95%) et etoile finale a 100%, puis modale « Activer le son ? ».
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const BULB_COUNT = 18;
const BULB_COLORS = [
  { hex: '#F4CE7A', glow: 'rgba(244, 206, 122, 0.72)' },
  { hex: '#C83B45', glow: 'rgba(200, 59, 69, 0.62)' },
  { hex: '#FFF8EA', glow: 'rgba(255, 248, 234, 0.64)' },
];

/**
 * Quatre arcs quadratiques montant en spirale sur la face avant du sapin (280x310).
 */
const SPIRAL_ARCS = [
  { x0: 56, y0: 236, cx: 140, cy: 264, x1: 218, y1: 206, count: 6 },
  { x0: 72, y0: 194, cx: 140, cy: 218, x1: 204, y1: 164, count: 5 },
  { x0: 88, y0: 152, cx: 140, cy: 172, x1: 190, y1: 124, count: 4 },
  { x0: 106, y0: 112, cx: 140, cy: 126, x1: 172, y1: 86, count: 3 },
];

/**
 * @brief Evalue un point d'une courbe quadratique de Bezier.
 * @param {{ x0: number, y0: number, cx: number, cy: number, x1: number, y1: number }} arc Arc cible.
 * @param {number} t Parametre normalise [0..1].
 * @return {{ x: number, y: number }} Coordonnees SVG.
 */
function sampleQuadArc(arc, t) {
  const u = 1 - t;
  return {
    x: u * u * arc.x0 + 2 * u * t * arc.cx + t * t * arc.x1,
    y: u * u * arc.y0 + 2 * u * t * arc.cy + t * t * arc.y1,
  };
}

/**
 * @brief Construit les 16 ampoules SVG en spirale de la base au sommet via createElementNS.
 * @param {SVGSVGElement|null} svgEl Element SVG cible.
 * @return {Array<SVGGElement>} Ampoules ordonnees de la base vers le sommet.
 */
function buildTreeGarlandBulbs(svgEl) {
  if (!svgEl) return [];
  const bulbsGroup = svgEl.querySelector('#garland-bulbs');
  if (!bulbsGroup) return [];
  bulbsGroup.replaceChildren();

  const items = [];
  let colorIndex = 0;
  for (const arc of SPIRAL_ARCS) {
    for (let j = 0; j < arc.count; j += 1) {
      const t = (j + 0.5) / arc.count;
      const { x, y } = sampleQuadArc(arc, t);
      const palette = BULB_COLORS[colorIndex % BULB_COLORS.length];
      colorIndex += 1;

      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'garland-bulb');
      g.setAttribute('data-lit', 'false');
      g.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);

      const halo = document.createElementNS(SVG_NS, 'circle');
      halo.setAttribute('class', 'garland-halo');
      halo.setAttribute('cx', '0');
      halo.setAttribute('cy', '8');
      halo.setAttribute('r', '13');
      halo.setAttribute('fill', palette.glow);

      const socket = document.createElementNS(SVG_NS, 'rect');
      socket.setAttribute('class', 'garland-socket');
      socket.setAttribute('x', '-2.4');
      socket.setAttribute('y', '-1');
      socket.setAttribute('width', '4.8');
      socket.setAttribute('height', '4.5');
      socket.setAttribute('rx', '1.2');

      const glass = document.createElementNS(SVG_NS, 'ellipse');
      glass.setAttribute('class', 'garland-bulb-glass');
      glass.setAttribute('cx', '0');
      glass.setAttribute('cy', '8');
      glass.setAttribute('rx', '4.4');
      glass.setAttribute('ry', '6.2');
      glass.setAttribute('fill', palette.hex);

      const core = document.createElementNS(SVG_NS, 'ellipse');
      core.setAttribute('class', 'garland-bulb-core');
      core.setAttribute('cx', '-0.9');
      core.setAttribute('cy', '6.5');
      core.setAttribute('rx', '1.5');
      core.setAttribute('ry', '2.4');
      core.setAttribute('fill', '#FFF9E6');

      g.appendChild(halo);
      g.appendChild(socket);
      g.appendChild(glass);
      g.appendChild(core);
      bulbsGroup.appendChild(g);
      items.push(g);
    }
  }
  return items;
}

/**
 * @brief Affiche la modale « Activer le son ? » et gere Oui / Non / Escape.
 * @param {{
 *   modalEl: HTMLElement|null,
 *   btnYes: HTMLElement|null,
 *   btnNo: HTMLElement|null,
 *   onEnableSound: () => Promise<void>|void,
 *   onDeclineSound?: () => void,
 *   onClosed?: () => void
 * }} opts References DOM et callbacks sonores.
 * @return {{ open: () => void, close: () => void, destroy: () => void }}
 */
function createSoundPromptModal(opts) {
  const { modalEl, btnYes, btnNo, onEnableSound, onDeclineSound, onClosed } = opts;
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
      onClosed?.();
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
    onDeclineSound?.();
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
 * @brief Lance l'ecran de chargement sapin-etoile puis ouvre la modale « Activer le son ? ».
 * @param {{
 *   preloadAssets: (onProgress: (ratio: number) => void) => Promise<void>,
 *   onEnableSound: () => Promise<void>|void,
 *   onDeclineSound?: () => void,
 *   onReady?: () => void,
 *   fastMode?: boolean
 * }} opts Configuration de prechargement et callbacks.
 * @return {{ ready: Promise<void>, destroy: () => void }}
 */
export function runGarlandLoader(opts) {
  const loaderEl = document.getElementById('garland-loader');
  const svgEl = /** @type {SVGSVGElement|null} */ (document.getElementById('garland-svg'));
  const starEl = document.getElementById('garland-star');
  const percentEl = document.getElementById('garland-percent');
  const progressFillEl = document.getElementById('garland-progress-fill');
  const captionEl = document.getElementById('garland-caption');
  const modalEl = document.getElementById('sound-prompt-modal');
  const btnYes = document.getElementById('btn-sound-prompt-yes');
  const btnNo = document.getElementById('btn-sound-prompt-no');

  let destroyed = false;
  let readyNotified = false;
  const fireReady = () => {
    if (destroyed || readyNotified) return;
    readyNotified = true;
    opts.onReady?.();
  };

  const bulbs = buildTreeGarlandBulbs(svgEl);
  const soundModal = createSoundPromptModal({
    modalEl,
    btnYes,
    btnNo,
    onEnableSound: opts.onEnableSound,
    onDeclineSound: opts.onDeclineSound,
    onClosed: fireReady,
  });

  if (!loaderEl) {
    fireReady();
    return { ready: Promise.resolve(), destroy: () => soundModal.destroy() };
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const minDurationMs = opts.fastMode || reducedMotion ? 220 : 1250;
  const maxDurationMs = opts.fastMode ? 700 : 4000;
  const starHoldMs = opts.fastMode || reducedMotion ? 110 : 460;

  let realProgress = 0;
  let assetsSettled = false;
  let displayedRatio = 0;
  let rafId = 0;
  let starTimer = 0;
  let finishTimer = 0;

  const updateView = (ratio) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    const pct = Math.round(clamped * 100);
    if (percentEl) percentEl.textContent = `${pct}%`;
    if (progressFillEl) progressFillEl.style.transform = `scaleX(${clamped.toFixed(4)})`;
    if (captionEl) {
      captionEl.textContent =
        pct >= 100
          ? "Bienvenue à l'Abri"
          : pct >= 75
            ? 'Dernières étoiles'
            : pct >= 35
              ? 'Illumination du sapin'
              : 'Préparation du refuge';
    }

    // 0% -> 95% : les 18 ampoules s'allument une par une de la base au sommet
    const bulbRatio = Math.min(1, clamped / 0.95);
    const litCount = Math.round(bulbRatio * BULB_COUNT);
    for (let i = 0; i < bulbs.length; i += 1) {
      bulbs[i].setAttribute('data-lit', i < litCount ? 'true' : 'false');
    }
    if (starEl) {
      starEl.setAttribute('data-lit', pct >= 100 ? 'true' : 'false');
    }
  };

  const fontsReady = document.fonts?.ready
    ? Promise.race([
      document.fonts.ready.catch(() => {}),
      new Promise((resolve) => window.setTimeout(resolve, opts.fastMode ? 120 : 450)),
    ])
    : Promise.resolve();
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
      starTimer = window.setTimeout(() => {
        if (destroyed) return;
        loaderEl.classList.add('is-done');
        loaderEl.setAttribute('aria-hidden', 'true');
        finishTimer = window.setTimeout(() => {
          loaderEl.hidden = true;
          if (opts.fastMode) {
            fireReady();
          } else {
            soundModal.open();
          }
          resolve();
        }, opts.fastMode || reducedMotion ? 90 : 380);
      }, starHoldMs);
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
      displayedRatio += (target - displayedRatio) * (opts.fastMode ? 0.48 : 0.16);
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
      if (starTimer) window.clearTimeout(starTimer);
      if (finishTimer) window.clearTimeout(finishTimer);
      soundModal.destroy();
    },
  };
}
