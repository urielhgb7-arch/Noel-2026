/**
 * @file card-render.mjs
 * @brief Rendu sur de la carte collector 9:16 (DOM pur via card-templates.mjs),
 * QR code MIT sur canvas, effet [SIG-4] Fenetre Profonde 3D et export PNG 1080x1440.
 */

import { renderTemplateToPngBlob } from './card-png.mjs';
import { renderVipTemplateToPngBlob } from './card-png-vip.mjs';
import { renderCollectorTemplate, resolveMarqueeText } from './card-templates.mjs';
import { isVipStyle, renderVipTemplate } from './card-templates-vip.mjs';
import { computeWrappedTheme } from './crypto.mjs';
import { isPublicExtraStyle, renderPublicExtraTemplate } from './public-styles.mjs';
import qrcode from './vendor/qrcode.mjs';

export { resolveMarqueeText };

/**
 * @brief Dessine un QR code net avec zone de silence de 4 modules sur un canvas.
 * @param {HTMLCanvasElement} canvas Canvas cible.
 * @param {string} url URL complete (incluant le fragment #c=...).
 * @param {number} targetSize Taille logique minimale souhaitee en pixels.
 * @return {void}
 */
export function drawQrToCanvas(canvas, url, targetSize = 160) {
  const qr = qrcode(0, 'M');
  qr.addData(url, 'Byte');
  qr.make();

  const modules = qr.getModuleCount();
  const quiet = 4;
  const total = modules + quiet * 2;
  const cell = Math.max(2, Math.floor(targetSize / total));
  const size = cell * total;

  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F6EFE2';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#162033';
  for (let row = 0; row < modules; row += 1) {
    for (let col = 0; col < modules; col += 1) {
      if (qr.isDark(row, col)) {
        ctx.fillRect((col + quiet) * cell, (row + quiet) * cell, cell, cell);
      }
    }
  }
}

/**
 * @brief Peuple la carte DOM selon le modele de Noel ou VIP et applique le theme Wrapped.
 * @param {{ cardEl: HTMLElement }} els References DOM de la carte.
 * @param {{ prenom: string, couleur: string, type: 'public'|'special', texte: string, style?: string, signature?: string, bandeau?: string }} card Donnees validees.
 * @param {string} shareUrl Lien personnel complet ou public.
 * @param {string} [templateId] Modele actif.
 * @return {void}
 */
export function renderCardDom(els, card, shareUrl, templateId = 'rouge') {
  const theme = computeWrappedTheme(card.couleur);
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--card-accent', theme.accent);
  rootStyle.setProperty('--card-accent-ink', theme.accentInk);
  rootStyle.setProperty('--wrapped-bg-top', theme.bgTop);
  rootStyle.setProperty('--wrapped-bg-mid', theme.bgMid);
  rootStyle.setProperty('--wrapped-bg-bottom', theme.bgBottom);
  rootStyle.setProperty('--wrapped-accent', theme.accentOnDark);
  rootStyle.setProperty('--wrapped-glow-rgb', theme.glowRgb);

  let qrCanvas;
  if (isVipStyle(templateId)) {
    qrCanvas = renderVipTemplate(els.cardEl, card, /** @type {any} */ (templateId));
  } else if (isPublicExtraStyle(templateId)) {
    qrCanvas = renderPublicExtraTemplate(els.cardEl, card, /** @type {'soleil'|'azur'|'envolee'} */ (templateId));
  } else {
    delete els.cardEl.dataset.vip;
    els.cardEl.closest('.tilt-stage')?.classList.remove('tilt-stage--vip');
    qrCanvas = renderCollectorTemplate(els.cardEl, card, /** @type {'rouge'|'neige'|'nuit'} */ (templateId));
  }
  drawQrToCanvas(qrCanvas, shareUrl, 168);
}

/**
 * @brief Active l'effet [SIG-4] Carte Fenetre Profonde 3D (tilt + parallaxe couches + reflet).
 * @param {HTMLElement} cardEl Element .tilt-card de la carte collector.
 * @return {{ enableGyroscope: () => Promise<boolean>, destroy: () => void }}
 */
export function attachCardTilt(cardEl) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stageEl = cardEl.closest('.tilt-stage');
  let gyroHandler = null;

  /**
   * @brief Met a jour les variables CSS 3D, parallaxe (--px/--py) et reflet speculaire.
   * @param {number} nx Position normalisee [-1..1] en X.
   * @param {number} ny Position normalisee [-1..1] en Y.
   * @return {void}
   */
  function applyTilt(nx, ny) {
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    const cx = clamp(nx);
    const cy = clamp(ny);
    const rx = (-cy * 4.5).toFixed(2);
    const ry = (cx * 4.5).toFixed(2);
    const target = stageEl ?? cardEl;
    target.style.setProperty('--rx', `${rx}deg`);
    target.style.setProperty('--ry', `${ry}deg`);
    target.style.setProperty('--px', cx.toFixed(3));
    target.style.setProperty('--py', cy.toFixed(3));
    target.style.setProperty('--shine-x', `${(50 + cx * 36).toFixed(1)}%`);
    target.style.setProperty('--shine-y', `${(38 + cy * 34).toFixed(1)}%`);
  }

  function resetTilt() {
    stageEl?.classList.remove('is-user-active');
    cardEl.classList.remove('is-tilting');
    applyTilt(0, 0);
  }

  function handlePointer(ev) {
    if (reducedMotion) return;
    if (ev.pointerType === 'touch' && ev.type === 'pointermove' && ev.buttons === 0) return;
    const rect = cardEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    stageEl?.classList.add('is-user-active');
    cardEl.classList.add('is-tilting');
    applyTilt(((ev.clientX - rect.left) / rect.width) * 2 - 1, ((ev.clientY - rect.top) / rect.height) * 2 - 1);
  }

  /**
   * @brief Active le tilt par gyroscope (avec demande iOS explicite si requise).
   * @return {Promise<boolean>} True si le capteur est actif.
   */
  async function enableGyroscope() {
    if (reducedMotion || !('DeviceOrientationEvent' in window)) return false;
    const Ctor = /** @type {any} */ (window.DeviceOrientationEvent);
    if (typeof Ctor.requestPermission === 'function') {
      const state = await Ctor.requestPermission();
      if (state !== 'granted') return false;
    }
    if (gyroHandler) return true;
    gyroHandler = (ev) => {
      if (ev.gamma == null || ev.beta == null) return;
      stageEl?.classList.add('is-user-active');
      cardEl.classList.add('is-tilting');
      applyTilt(ev.gamma / 25, (ev.beta - 35) / 25);
    };
    window.addEventListener('deviceorientation', gyroHandler, { passive: true });
    return true;
  }

  function destroy() {
    cardEl.removeEventListener('pointerdown', handlePointer);
    cardEl.removeEventListener('pointermove', handlePointer);
    cardEl.removeEventListener('pointerup', resetTilt);
    cardEl.removeEventListener('pointercancel', resetTilt);
    cardEl.removeEventListener('pointerleave', resetTilt);
    if (gyroHandler) {
      window.removeEventListener('deviceorientation', gyroHandler);
      gyroHandler = null;
    }
  }

  if (!reducedMotion) {
    cardEl.addEventListener('pointerdown', handlePointer);
    cardEl.addEventListener('pointermove', handlePointer);
    cardEl.addEventListener('pointerup', resetTilt);
    cardEl.addEventListener('pointercancel', resetTilt);
    cardEl.addEventListener('pointerleave', resetTilt);
  }

  return { enableGyroscope, destroy };
}

/**
 * @brief Genere une image PNG haute resolution HD 2x (2160x2880) du modele actif avec QR code.
 * @param {{ prenom: string, couleur: string, type: 'public'|'special', texte: string, signature?: string, bandeau?: string }} card Donnees de carte.
 * @param {string} shareUrl Lien complet a encoder dans le QR code.
 * @param {string} [templateId] Modele de Noel actif.
 * @return {Promise<Blob>} Blob image/png pret a telecharger.
 * @throws {Error} Si la generation PNG echoue.
 */
export async function renderCardToPngBlob(card, shareUrl, templateId = 'rouge') {
  const qrTemp = document.createElement('canvas');
  drawQrToCanvas(qrTemp, shareUrl, 196);
  if (isVipStyle(templateId) || isPublicExtraStyle(templateId)) {
    return renderVipTemplateToPngBlob(card, qrTemp, /** @type {any} */ (templateId));
  }
  return renderTemplateToPngBlob(card, qrTemp, /** @type {'rouge'|'neige'|'nuit'|'signature'} */ (templateId));
}
