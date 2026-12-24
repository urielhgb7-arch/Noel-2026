/**
 * @file immersion-ui.mjs
 * @brief Connecte les modules immersifs de l'ecran 1 et 3 : particules 2.5D,
 * chalet 3D reactif, jeu boule de neige, capsule BYUNA et selecteur P1..P4.
 */

import { createCountdownParticles } from './countdown-particles.mjs';
import { createSnowballGame } from './snowball-game.mjs';

/**
 * @brief Active le suivi 3D (+/- 8 deg) du grand chalet selon le mouvement pointeur.
 * @param {HTMLElement|null} chaletEl Conteneur .chalet-horizon.
 * @param {HTMLElement} screenEl Section #screen-countdown.
 * @return {() => void} Fonction de nettoyage des ecouteurs.
 */
function attachChaletTilt(chaletEl, screenEl) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!chaletEl || reducedMotion) return () => {};

  const onMove = (ev) => {
    if (ev.pointerType !== 'mouse') return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const nx = Math.max(-1, Math.min(1, (ev.clientX / w) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, (ev.clientY / h) * 2 - 1));
    chaletEl.classList.add('is-pointer-active');
    chaletEl.style.setProperty('--chalet-rx', `${(-ny * 8).toFixed(2)}deg`);
    chaletEl.style.setProperty('--chalet-ry', `${(nx * 8).toFixed(2)}deg`);
  };

  const onLeave = () => {
    chaletEl.classList.remove('is-pointer-active');
    chaletEl.style.setProperty('--chalet-rx', '0deg');
    chaletEl.style.setProperty('--chalet-ry', '0deg');
  };

  screenEl.addEventListener('pointermove', onMove, { passive: true });
  screenEl.addEventListener('pointerleave', onLeave);
  return () => {
    screenEl.removeEventListener('pointermove', onMove);
    screenEl.removeEventListener('pointerleave', onLeave);
  };
}

/**
 * @brief Initialise les interactions immersives (particules, chalet 3D, boule de neige, capsule, modeles).
 * @param {{
 *   targetDate: Date,
 *   countdownScreen: HTMLElement,
 *   isCountdownActive: () => boolean,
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

  const detachChalet = attachChaletTilt(document.getElementById('chalet-horizon'), opts.countdownScreen);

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
      detachChalet();
      capsuleBtn?.removeEventListener('click', onCapsuleToggle);
      for (const off of templateListeners) off();
    },
  };
}
