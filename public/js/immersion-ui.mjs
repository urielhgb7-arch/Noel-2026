/**
 * @file immersion-ui.mjs
 * @brief Connecte les modules immersifs de l'ecran 1 et 3 : particules 2.5D,
 * zoom au scroll sur le chalet, jeu boule de neige, capsule BYUNA et modeles P1..P4.
 */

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
    if (target?.closest('.snow-playground')) return;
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

  countdownScreen.addEventListener('wheel', onWheel, { passive: true });
  countdownScreen.addEventListener('touchstart', onTouchStart, { passive: true });
  countdownScreen.addEventListener('touchmove', onTouchMove, { passive: true });
  countdownScreen.addEventListener('touchend', onTouchEnd, { passive: true });
  countdownScreen.addEventListener('touchcancel', onTouchEnd, { passive: true });
  countdownScreen.addEventListener('scroll', onScroll, { passive: true });

  return () => {
    countdownScreen.removeEventListener('wheel', onWheel);
    countdownScreen.removeEventListener('touchstart', onTouchStart);
    countdownScreen.removeEventListener('touchmove', onTouchMove);
    countdownScreen.removeEventListener('touchend', onTouchEnd);
    countdownScreen.removeEventListener('touchcancel', onTouchEnd);
    countdownScreen.removeEventListener('scroll', onScroll);
  };
}

/**
 * @brief Initialise les interactions immersives (particules, zoom scroll, boule de neige, capsule, modeles).
 * @param {{
 *   targetDate: Date,
 *   countdownScreen: HTMLElement,
 *   isCountdownActive: () => boolean,
 *   onChaletZoom?: (progress: number) => void,
 *   onSnowHit: () => void,
 *   onSelectTemplate: (templateId: 'p1'|'p2'|'p3'|'p4') => void
 * }} opts Parametres et callbacks applicatifs.
 * @return {{ getTemplate: () => 'p1'|'p2'|'p3'|'p4', destroy: () => void }}
 */
export function initImmersionLayer(opts) {
  let activeTemplate = /** @type {'p1'|'p2'|'p3'|'p4'} */ ('p1');

  const particlesCanvas = /** @type {HTMLCanvasElement|null} */ (document.getElementById('countdown-particles'));
  const particles = particlesCanvas
    ? createCountdownParticles(particlesCanvas, { targetDate: opts.targetDate, isActive: opts.isCountdownActive })
    : { refresh: () => {}, destroy: () => {} };

  const snowCanvas = /** @type {HTMLCanvasElement|null} */ (document.getElementById('snowball-canvas'));
  const snowball = snowCanvas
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

  const capsuleEl = document.getElementById('top-capsule');
  const capsuleBtn = document.getElementById('btn-capsule-brand');
  const onCapsuleToggle = () => {
    if (!capsuleEl || !capsuleBtn) return;
    const collapsed = capsuleEl.classList.toggle('is-collapsed');
    capsuleBtn.setAttribute('aria-expanded', String(!collapsed));
  };
  capsuleBtn?.addEventListener('click', onCapsuleToggle);

  const templateButtons = Array.from(document.querySelectorAll('[data-template]'));
  const templateListeners = [];
  for (const btn of templateButtons) {
    const handler = () => {
      const next = /** @type {'p1'|'p2'|'p3'|'p4'} */ (btn.getAttribute('data-template') ?? 'p1');
      if (next === activeTemplate) return;
      activeTemplate = next;
      for (const item of templateButtons) {
        item.setAttribute('aria-pressed', String(item.getAttribute('data-template') === activeTemplate));
      }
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
      capsuleBtn?.removeEventListener('click', onCapsuleToggle);
      for (const off of templateListeners) off();
    },
  };
}
