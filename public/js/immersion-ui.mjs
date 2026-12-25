/**
 * @file immersion-ui.mjs
 * @brief Connecte les modules immersifs de l'ecran 1 et 3 : particules 2.5D,
 * zoom au scroll sur le chalet, jeu boule de neige 2.5D (mobile), capsule et modeles Noel.
 */

import { getVipTemplateMeta, isVipStyle } from './card-templates-vip.mjs';
import { createCountdownParticles } from './countdown-particles.mjs';
import { createSnowballGame } from './snowball-game.mjs';

/**
 * @brief Attache le zoom progressif au scroll/glissement sur le chalet de l'ecran 1.
 * @param {HTMLElement} countdownScreen Section #screen-countdown.
 * @param {() => boolean} isActive Predicat d'ecran actif.
 * @param {(progress: number) => void} onZoom Rappel de progression [0..1].
 * @return {() => void} Fonction de nettoyage.
 */
function bindChaletScrollZoom(countdownScreen, isActive, onZoom) {
  let zoomProgress = 0;
  let touchActive = false;
  let lastTouchY = 0;

  const applyZoom = (next) => {
    const clamped = Math.max(0, Math.min(1, next));
    if (Math.abs(clamped - zoomProgress) < 0.0005) return;
    zoomProgress = clamped;
    onZoom(zoomProgress);
  };

  const onWheel = (ev) => {
    if (!isActive()) return;
    const target = /** @type {HTMLElement|null} */ (ev.target);
    if (target?.closest('.sound-menu')) return;
    applyZoom(zoomProgress + ev.deltaY * 0.0014);
  };

  const onTouchStart = (ev) => {
    if (!isActive() || ev.touches.length !== 1) return;
    const target = /** @type {HTMLElement|null} */ (ev.target);
    if (target?.closest('.snow-playground, #countdown-particles, button, a')) return;
    touchActive = true;
    lastTouchY = ev.touches[0].clientY;
  };

  const onTouchMove = (ev) => {
    if (!touchActive || !isActive() || ev.touches.length !== 1) return;
    const y = ev.touches[0].clientY;
    const dy = lastTouchY - y;
    lastTouchY = y;
    applyZoom(zoomProgress + dy / 220);
  };

  const onTouchEnd = () => {
    touchActive = false;
  };

  const onScroll = () => {
    if (!isActive()) return;
    const maxScroll = Math.max(0, countdownScreen.scrollHeight - countdownScreen.clientHeight);
    if (maxScroll > 12) {
      applyZoom(Math.max(zoomProgress, countdownScreen.scrollTop / maxScroll));
    }
  };

  window.addEventListener('wheel', onWheel, { passive: true });
  countdownScreen.addEventListener('touchstart', onTouchStart, { passive: true });
  countdownScreen.addEventListener('touchmove', onTouchMove, { passive: true });
  countdownScreen.addEventListener('touchend', onTouchEnd, { passive: true });
  countdownScreen.addEventListener('touchcancel', onTouchEnd, { passive: true });
  countdownScreen.addEventListener('scroll', onScroll, { passive: true });

  return () => {
    window.removeEventListener('wheel', onWheel);
    countdownScreen.removeEventListener('touchstart', onTouchStart);
    countdownScreen.removeEventListener('touchmove', onTouchMove);
    countdownScreen.removeEventListener('touchend', onTouchEnd);
    countdownScreen.removeEventListener('touchcancel', onTouchEnd);
    countdownScreen.removeEventListener('scroll', onScroll);
  };
}

/**
 * @brief Cree le bouton unique du style VIP actif (cloisonne entre destinataires).
 * @param {'papillon'|'rose-velours'|'minimal-atelier'} styleId Style VIP.
 * @return {HTMLButtonElement} Bouton accessible de 44px minimum.
 */
function createVipTemplateButton(styleId) {
  const meta = getVipTemplateMeta(styleId);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'template-btn';
  btn.setAttribute('data-template', styleId);
  btn.setAttribute('data-vip-template', 'true');
  btn.setAttribute('aria-pressed', 'true');
  btn.setAttribute('aria-label', meta?.label ?? styleId);
  btn.title = meta?.label ?? styleId;

  const iconMap = {
    papillon: '/assets/vip/bf-mini.webp',
    'rose-velours': '/assets/vip/bow-pink.webp',
    'minimal-atelier': '/assets/vip/puppy.webp',
  };
  const img = document.createElement('img');
  img.src = iconMap[styleId] ?? iconMap.papillon;
  img.alt = '';
  img.width = 24;
  img.height = 24;
  img.style.objectFit = 'contain';
  img.setAttribute('aria-hidden', 'true');
  btn.appendChild(img);
  return btn;
}

/**
 * @brief Initialise les interactions immersives (particules, zoom scroll, boule de neige 2.5D, capsule, modeles Noel).
 * @param {{
 *   targetDate: Date,
 *   countdownScreen: HTMLElement,
 *   useWebGL: boolean,
 *   initialTemplate?: string,
 *   isCountdownActive: () => boolean,
 *   onChaletZoom?: (progress: number) => void,
 *   onSnowHit: () => void,
 *   onSelectTemplate: (templateId: string) => void
 * }} opts Parametres et callbacks applicatifs.
 * @return {{ getTemplate: () => string, destroy: () => void }}
 */
export function initImmersionLayer(opts) {
  let activeTemplate = opts.initialTemplate || 'rouge';
  const picker = document.querySelector('.template-picker');
  const hintEl = document.getElementById('vip-effect-hint');

  if (picker && isVipStyle(activeTemplate)) {
    const existing = picker.querySelector(`[data-template="${activeTemplate}"]`);
    if (!existing) {
      picker.prepend(createVipTemplateButton(/** @type {'papillon'|'rose-velours'|'minimal-atelier'} */ (activeTemplate)));
    }
  }

  const particlesCanvas = /** @type {HTMLCanvasElement|null} */ (document.getElementById('countdown-particles'));
  const particles = particlesCanvas
    ? createCountdownParticles(particlesCanvas, { targetDate: opts.targetDate, isActive: opts.isCountdownActive })
    : { refresh: () => {}, destroy: () => {} };

  const snowCanvas = /** @type {HTMLCanvasElement|null} */ (document.getElementById('snowball-canvas'));
  const snowball =
    snowCanvas && !opts.useWebGL
      ? createSnowballGame(snowCanvas, {
          statusEl: document.getElementById('snow-counter'),
          resetBtn: document.getElementById('btn-snow-reset'),
          isActive: opts.isCountdownActive,
          onHit: opts.onSnowHit,
        })
      : { reset: () => {}, destroy: () => {} };

  const unbindZoom = opts.onChaletZoom
    ? bindChaletScrollZoom(opts.countdownScreen, opts.isCountdownActive, opts.onChaletZoom)
    : () => {};

  const templateButtons = Array.from(document.querySelectorAll('[data-template]'));
  const syncTemplateUi = () => {
    for (const item of templateButtons) {
      item.setAttribute('aria-pressed', String(item.getAttribute('data-template') === activeTemplate));
    }
    if (hintEl) hintEl.hidden = !isVipStyle(activeTemplate);
  };
  syncTemplateUi();

  const templateListeners = [];
  for (const btn of templateButtons) {
    const handler = () => {
      const next = btn.getAttribute('data-template') ?? 'rouge';
      if (next === activeTemplate) return;
      activeTemplate = next;
      syncTemplateUi();
      opts.onSelectTemplate(activeTemplate);
    };
    btn.addEventListener('click', handler);
    templateListeners.push(() => btn.removeEventListener('click', handler));
  }

  return {
    getTemplate: () => activeTemplate,
    destroy() {
      particles.destroy();
      snowball.destroy();
      unbindZoom();
      for (const off of templateListeners) off();
    },
  };
}
