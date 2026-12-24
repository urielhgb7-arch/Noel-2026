/**
 * @file immersion-ui.mjs
 * @brief Connecte les modules immersifs de l'ecran 1 et 3 : particules 2.5D,
 * jeu boule de neige, capsule BYUNA et selecteur P1..P4.
 */

import { createCountdownParticles } from './countdown-particles.mjs';
import { createSnowballGame } from './snowball-game.mjs';

/**
 * @brief Initialise les interactions immersives (particules, boule de neige, capsule, modeles).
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
      capsuleBtn?.removeEventListener('click', onCapsuleToggle);
      for (const off of templateListeners) off();
    },
  };
}
