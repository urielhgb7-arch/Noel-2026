/**
 * @file card-render.mjs
 * @brief Rendu sur de la carte collector (textContent uniquement), QR code MIT
 * sur canvas, effet 3D tilt (pointeur/gyroscope) et export PNG 1080x1440.
 */

import { computeWrappedTheme } from './crypto.mjs';
import qrcode from './vendor/qrcode.mjs';

const DEFAULT_PUBLIC_BANDEAU =
  'Joyeux Noël 2026 · Minuit à l\'Abri · Paix, chaleur et lumière pour 2027';

/**
 * @brief Determine le texte du bandeau defilant a afficher sur une carte.
 * @param {{ type: 'public'|'special', bandeau?: string }} card Donnees de carte.
 * @return {string} Texte du bandeau ou chaine vide si absent.
 */
export function resolveMarqueeText(card) {
  if (typeof card.bandeau === 'string' && card.bandeau.trim().length > 0) {
    return card.bandeau.trim();
  }
  return card.type === 'public' ? DEFAULT_PUBLIC_BANDEAU : '';
}

/**
 * @brief Calcule les libelles de presentation (badge, sous-titre, titre) d'une carte.
 * @param {{ prenom: string, type: 'public'|'special' }} card Donnees de carte.
 * @return {{ badge: string, greeting: string, title: string, isAnonymousPublic: boolean }}
 */
function resolveCardHeadings(card) {
  const cleanName = typeof card.prenom === 'string' ? card.prenom.trim() : '';
  const isAnonymousPublic = card.type === 'public' && cleanName.length === 0;
  if (isAnonymousPublic) {
    return {
      badge: 'Édition publique',
      greeting: 'Édition 2026',
      title: 'Joyeux Noël 2026',
      isAnonymousPublic: true,
    };
  }
  return {
    badge: card.type === 'special' ? 'Carte spéciale' : 'Pour toi',
    greeting: 'Joyeux Noël',
    title: cleanName,
    isAnonymousPublic: false,
  };
}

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
 * @brief Peuple la carte DOM et applique le theme Wrapped derive de card.couleur (textContent uniquement).
 * @param {{ badge: HTMLElement, greeting: HTMLElement, name: HTMLElement, body: HTMLElement, signature: HTMLElement, qrCanvas: HTMLCanvasElement, cardEl: HTMLElement, marquee?: HTMLElement|null, marqueePrimary?: HTMLElement|null, marqueeClone?: HTMLElement|null }} els Elements cibles.
 * @param {{ prenom: string, couleur: string, type: 'public'|'special', texte: string, signature?: string, bandeau?: string }} card Donnees validees.
 * @param {string} shareUrl Lien personnel complet (avec fragment) ou lien public.
 * @return {void}
 */
export function renderCardDom(els, card, shareUrl) {
  const theme = computeWrappedTheme(card.couleur);
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--card-accent', theme.accent);
  rootStyle.setProperty('--card-accent-ink', theme.accentInk);
  rootStyle.setProperty('--wrapped-bg-top', theme.bgTop);
  rootStyle.setProperty('--wrapped-bg-mid', theme.bgMid);
  rootStyle.setProperty('--wrapped-bg-bottom', theme.bgBottom);
  rootStyle.setProperty('--wrapped-accent', theme.accentOnDark);
  rootStyle.setProperty('--wrapped-glow-rgb', theme.glowRgb);
  els.cardEl.dataset.cardType = card.type;

  const headings = resolveCardHeadings(card);
  els.badge.textContent = headings.badge;
  els.greeting.textContent = headings.greeting;
  els.name.textContent = headings.title;

  const marqueeText = resolveMarqueeText(card);
  if (els.marquee && els.marqueePrimary && els.marqueeClone) {
    if (marqueeText) {
      const unit = `${marqueeText}  ·  ✦  ·  `;
      els.marqueePrimary.textContent = unit;
      els.marqueeClone.textContent = unit;
      els.marquee.hidden = false;
      els.cardEl.dataset.hasMarquee = 'true';
    } else {
      els.marquee.hidden = true;
      els.marqueePrimary.textContent = '';
      els.marqueeClone.textContent = '';
      delete els.cardEl.dataset.hasMarquee;
    }
  }

  // Remplace les paragraphes sans jamais utiliser innerHTML.
  els.body.replaceChildren();
  const paragraphs = card.texte.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  for (const text of paragraphs) {
    const p = document.createElement('p');
    const lines = text.split('\n');
    lines.forEach((line, idx) => {
      if (idx > 0) p.appendChild(document.createElement('br'));
      p.appendChild(document.createTextNode(line));
    });
    els.body.appendChild(p);
  }

  els.signature.textContent = card.signature ?? 'Minuit à l\'Abri · 25 décembre 2026';
  drawQrToCanvas(els.qrCanvas, shareUrl, 168);
}

/**
 * @brief Active le tilt 3D de la carte au pointeur et le reflet diagonal.
 * @param {HTMLElement} cardEl Element de la carte collector.
 * @return {{ enableGyroscope: () => Promise<boolean>, destroy: () => void }}
 */
export function attachCardTilt(cardEl) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gyroHandler = null;

  /**
   * @brief Met a jour les variables CSS de rotation et de reflet.
   * @param {number} nx Position normalisee [-1..1] en X.
   * @param {number} ny Position normalisee [-1..1] en Y.
   * @return {void}
   */
  function applyTilt(nx, ny) {
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    const cx = clamp(nx);
    const cy = clamp(ny);
    const rx = (-cy * 7).toFixed(2);
    const ry = (cx * 7).toFixed(2);
    const gx = (50 + cx * 38).toFixed(1);
    const gy = (50 + cy * 38).toFixed(1);
    cardEl.style.setProperty('--rx', `${rx}deg`);
    cardEl.style.setProperty('--ry', `${ry}deg`);
    cardEl.style.setProperty('--glare-x', `${gx}%`);
    cardEl.style.setProperty('--glare-y', `${gy}%`);
  }

  function resetTilt() {
    cardEl.style.setProperty('--rx', '0deg');
    cardEl.style.setProperty('--ry', '0deg');
    cardEl.style.setProperty('--glare-x', '50%');
    cardEl.style.setProperty('--glare-y', '20%');
  }

  function onPointerMove(ev) {
    if (reducedMotion) return;
    if (ev.pointerType === 'touch' && ev.buttons === 0) return;
    const rect = cardEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
    cardEl.classList.add('is-tilting');
    applyTilt(nx, ny);
  }

  function onPointerDown(ev) {
    if (reducedMotion || ev.pointerType !== 'touch') return;
    const rect = cardEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
    cardEl.classList.add('is-tilting');
    applyTilt(nx, ny);
  }

  function onPointerLeave() {
    cardEl.classList.remove('is-tilting');
    resetTilt();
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
      const nx = ev.gamma / 25;
      const ny = (ev.beta - 35) / 25;
      applyTilt(nx, ny);
    };
    window.addEventListener('deviceorientation', gyroHandler, { passive: true });
    return true;
  }

  function destroy() {
    cardEl.removeEventListener('pointerdown', onPointerDown);
    cardEl.removeEventListener('pointermove', onPointerMove);
    cardEl.removeEventListener('pointerup', onPointerLeave);
    cardEl.removeEventListener('pointercancel', onPointerLeave);
    cardEl.removeEventListener('pointerleave', onPointerLeave);
    if (gyroHandler) {
      window.removeEventListener('deviceorientation', gyroHandler);
      gyroHandler = null;
    }
  }

  if (!reducedMotion) {
    cardEl.addEventListener('pointerdown', onPointerDown);
    cardEl.addEventListener('pointermove', onPointerMove);
    cardEl.addEventListener('pointerup', onPointerLeave);
    cardEl.addEventListener('pointercancel', onPointerLeave);
    cardEl.addEventListener('pointerleave', onPointerLeave);
  }

  return { enableGyroscope, destroy };
}

/**
 * @brief Decoupe un texte en lignes respectant une largeur maximale sur canvas.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D avec police active.
 * @param {string} text Paragraphe ou texte multi-lignes.
 * @param {number} maxWidth Largeur maximale en pixels.
 * @return {string[]} Lignes calculees.
 */
function wrapCanvasText(ctx, text, maxWidth) {
  const result = [];
  const paragraphs = text.split(/\n{2,}/);
  paragraphs.forEach((para, pIdx) => {
    const manualLines = para.split('\n');
    manualLines.forEach((line) => {
      const words = line.trim().split(/\s+/).filter(Boolean);
      if (words.length === 0) return;
      let current = words[0];
      for (let i = 1; i < words.length; i += 1) {
        const candidate = `${current} ${words[i]}`;
        if (ctx.measureText(candidate).width <= maxWidth) {
          current = candidate;
        } else {
          result.push(current);
          current = words[i];
        }
      }
      result.push(current);
    });
    if (pIdx < paragraphs.length - 1) result.push('');
  });
  return result;
}

/**
 * @brief Trace l'embleme L'Arche Etoilee directement sur le canvas PNG.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} cx Centre horizontal.
 * @param {number} cy Centre vertical.
 * @param {number} scale Facteur d'echelle (1 = 64px).
 * @return {void}
 */
function drawEmblemOnCanvas(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx - 32 * scale, cy - 32 * scale);
  ctx.scale(scale, scale);

  // Fond nuit arrondi
  ctx.fillStyle = '#0E1728';
  ctx.beginPath();
  ctx.roundRect(0, 0, 64, 64, 14);
  ctx.fill();

  // Etoile polaire 4 branches
  ctx.fillStyle = '#E8BE6A';
  ctx.beginPath();
  ctx.moveTo(32, 7);
  ctx.lineTo(34.1, 13.9);
  ctx.lineTo(41, 16);
  ctx.lineTo(34.1, 18.1);
  ctx.lineTo(32, 25);
  ctx.lineTo(29.9, 18.1);
  ctx.lineTo(23, 16);
  ctx.lineTo(29.9, 13.9);
  ctx.closePath();
  ctx.fill();

  // Toit-sapin
  ctx.fillStyle = '#1D4237';
  ctx.strokeStyle = '#E8BE6A';
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(32, 22);
  ctx.lineTo(12, 52);
  ctx.lineTo(52, 52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fenetre cintree eclairee
  ctx.fillStyle = '#E8BE6A';
  ctx.beginPath();
  ctx.moveTo(26, 52);
  ctx.lineTo(26, 41);
  ctx.arc(32, 41, 6, Math.PI, 0, false);
  ctx.lineTo(38, 52);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#0E1728';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(32, 35);
  ctx.lineTo(32, 52);
  ctx.moveTo(26, 43.5);
  ctx.lineTo(38, 43.5);
  ctx.stroke();

  // Assise neige
  ctx.strokeStyle = '#F6EFE2';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(9, 52.5);
  ctx.lineTo(55, 52.5);
  ctx.stroke();
  ctx.restore();
}

/**
 * @brief Dessine le fond nuit, la feuille ivoire, le ruban/bandeau et le cadre dore du PNG.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} W Largeur totale.
 * @param {number} H Hauteur totale.
 * @param {{ type: 'public'|'special', bandeau?: string }} card Donnees de carte.
 * @param {{ accent: string, accentInk: string }} theme Theme calcule.
 * @return {{ cardX: number, cardY: number, cardW: number, cardH: number, hasBandeau: boolean }}
 */
function drawPngCardFrame(ctx, W, H, card, theme) {
  ctx.fillStyle = '#0E1728';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#E8BE6A';
  for (let i = 0; i < 24; i += 1) {
    ctx.globalAlpha = 0.25 + (i % 4) * 0.14;
    const sx = ((i * 197) % (W - 60)) + 30;
    const sy = ((i * 131) % 64) + 12;
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3) + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const pad = 54;
  const cardX = pad;
  const cardY = pad;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;
  const marqueeText = resolveMarqueeText(card);
  const hasBandeau = marqueeText.length > 0;
  const ribbonH = hasBandeau ? 52 : 24;

  ctx.fillStyle = '#F6EFE2';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 28);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 28);
  ctx.clip();
  ctx.fillStyle = theme.accent;
  ctx.fillRect(cardX, cardY, cardW, ribbonH);
  if (hasBandeau) {
    ctx.fillStyle = theme.accentInk;
    ctx.font = '600 20px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let ribbonLabel = marqueeText;
    while (ribbonLabel.length > 12 && ctx.measureText(ribbonLabel).width > cardW - 72) {
      ribbonLabel = `${ribbonLabel.slice(0, -4)}...`;
    }
    ctx.fillText(ribbonLabel, W / 2, cardY + ribbonH / 2);
  }
  ctx.restore();

  const frameTop = cardY + (hasBandeau ? 68 : 46);
  const frameH = cardH - (hasBandeau ? 94 : 72);
  ctx.strokeStyle = card.type === 'special' ? 'rgba(232, 190, 106, 0.92)' : 'rgba(232, 190, 106, 0.55)';
  ctx.lineWidth = card.type === 'special' ? 2.5 : 2;
  ctx.beginPath();
  ctx.roundRect(cardX + 26, frameTop, cardW - 52, frameH, 18);
  ctx.stroke();

  if (card.type === 'special') {
    ctx.strokeStyle = 'rgba(232, 190, 106, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(cardX + 34, frameTop + 8, cardW - 68, frameH - 16, 14);
    ctx.stroke();
  }
  return { cardX, cardY, cardW, cardH, hasBandeau };
}

/**
 * @brief Dessine l'en-tete (embleme, badge, sous-titre, titre) et le corps sur le PNG.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} W Largeur du canvas.
 * @param {{ cardX: number, cardW: number, hasBandeau: boolean }} box Geometrie de carte.
 * @param {{ prenom: string, type: 'public'|'special', texte: string }} card Donnees de carte.
 * @param {{ accent: string, accentInk: string }} theme Theme calcule.
 * @return {void}
 */
function drawPngCardContent(ctx, W, box, card, theme) {
  const headings = resolveCardHeadings(card);
  drawEmblemOnCanvas(ctx, W / 2, box.hasBandeau ? 204 : 192, 1.48);

  const label = headings.badge.toUpperCase();
  ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
  const pillW = ctx.measureText(label).width + 54;
  const pillY = box.hasBandeau ? 282 : 272;
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.roundRect((W - pillW) / 2, pillY, pillW, 44, 22);
  ctx.fill();
  if (card.type === 'special') {
    ctx.strokeStyle = '#E8BE6A';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.fillStyle = theme.accentInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, W / 2, pillY + 22);

  ctx.fillStyle = '#1D4237';
  ctx.font = 'italic 500 50px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(headings.greeting, W / 2, 384);

  ctx.fillStyle = '#162033';
  ctx.font = headings.isAnonymousPublic
    ? '700 76px "Cormorant Garamond", Georgia, serif'
    : '700 84px "Cormorant Garamond", Georgia, serif';
  const displayName = headings.title.length > 22 ? `${headings.title.slice(0, 21)}...` : headings.title;
  ctx.fillText(displayName, W / 2, 468);

  ctx.strokeStyle = '#E8BE6A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 72, 528);
  ctx.lineTo(W / 2 + 72, 528);
  ctx.stroke();

  const textAreaTop = 582;
  const textAreaBottom = 1090;
  const maxTextWidth = box.cardW - 180;
  let fontSize = 36;
  let lineHeight = 56;
  let wrapped = [];
  while (fontSize >= 24) {
    ctx.font = `400 ${fontSize}px "DM Sans", system-ui, sans-serif`;
    wrapped = wrapCanvasText(ctx, card.texte, maxTextWidth);
    lineHeight = Math.round(fontSize * 1.56);
    if (wrapped.length * lineHeight <= textAreaBottom - textAreaTop) break;
    fontSize -= 2;
  }

  ctx.fillStyle = '#162033';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let cursorY = textAreaTop;
  for (const line of wrapped) {
    if (cursorY + lineHeight > textAreaBottom) break;
    if (line === '') {
      cursorY += Math.round(lineHeight * 0.55);
      continue;
    }
    ctx.fillText(line, box.cardX + 90, cursorY);
    cursorY += lineHeight;
  }
}

/**
 * @brief Genere une image PNG haute resolution (1080x1440) de la carte avec QR code.
 * @param {{ prenom: string, couleur: string, type: 'public'|'special', texte: string, signature?: string, bandeau?: string }} card Donnees de carte.
 * @param {string} shareUrl Lien complet a encoder dans le QR code.
 * @return {Promise<Blob>} Blob image/png pret a telecharger.
 * @throws {Error} Si la generation PNG echoue.
 */
export async function renderCardToPngBlob(card, shareUrl) {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const W = 1080;
  const H = 1440;
  const theme = computeWrappedTheme(card.couleur);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');

  const box = drawPngCardFrame(ctx, W, H, card, theme);
  drawPngCardContent(ctx, W, box, card, theme);

  const footY = 1138;
  ctx.strokeStyle = 'rgba(22, 32, 51, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(box.cardX + 76, footY);
  ctx.lineTo(box.cardX + box.cardW - 76, footY);
  ctx.stroke();

  const qrTemp = document.createElement('canvas');
  drawQrToCanvas(qrTemp, shareUrl, 196);
  const qrBox = 186;
  const qrX = box.cardX + box.cardW - 86 - qrBox;
  const qrY = footY + 34;

  ctx.fillStyle = '#ECE2CE';
  ctx.beginPath();
  ctx.roundRect(qrX - 10, qrY - 10, qrBox + 20, qrBox + 20, 14);
  ctx.fill();
  ctx.drawImage(qrTemp, qrX, qrY, qrBox, qrBox);

  ctx.fillStyle = '#162033';
  ctx.font = '600 30px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Minuit à l\'Abri', box.cardX + 86, footY + 58);

  ctx.fillStyle = '#455066';
  ctx.font = '400 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText(card.signature ?? '25 décembre 2026', box.cardX + 86, footY + 106);

  ctx.font = '500 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = '#1D4237';
  ctx.fillText('Scanner le QR pour rouvrir', box.cardX + 86, footY + 162);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Export PNG impossible'));
      }
    }, 'image/png');
  });
}
