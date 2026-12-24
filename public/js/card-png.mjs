/**
 * @file card-png.mjs
 * @brief Export PNG haute resolution (1080x1440) des 4 modeles collectors (p1..p4)
 * avec QR code, couleur preferee et contrastes WCAG AA >= 4.5:1.
 */

import { computeCollectorPalette, resolveCardHeadings, resolveMarqueeText } from './card-templates.mjs';

/**
 * @brief Decoupe un texte en lignes respectant une largeur maximale sur canvas.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D avec police active.
 * @param {string} text Texte multi-lignes.
 * @param {number} maxWidth Largeur maximale en pixels.
 * @return {string[]} Lignes calculees.
 */
function wrapText(ctx, text, maxWidth) {
  const result = [];
  const paragraphs = text.split(/\n{2,}/);
  paragraphs.forEach((para, pIdx) => {
    para.split('\n').forEach((line) => {
      const words = line.trim().split(/\s+/).filter(Boolean);
      if (!words.length) return;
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
 * @brief Dessine un bloc de texte ajuste automatiquement a la hauteur disponible.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {string} text Texte du message.
 * @param {{ x: number, y: number, w: number, h: number, color: string, align?: CanvasTextAlign }} box Zone de texte.
 * @return {void}
 */
function drawFittedBody(ctx, text, box) {
  let size = 32;
  let lineH = 48;
  let lines = [];
  while (size >= 20) {
    ctx.font = `400 ${size}px "DM Sans", system-ui, sans-serif`;
    lines = wrapText(ctx, text, box.w);
    lineH = Math.round(size * 1.48);
    if (lines.length * lineH <= box.h) break;
    size -= 2;
  }
  ctx.fillStyle = box.color;
  ctx.textAlign = box.align ?? 'left';
  ctx.textBaseline = 'top';
  const anchorX = box.align === 'center' ? box.x + box.w / 2 : box.x;
  let y = box.y;
  for (const line of lines) {
    if (y + lineH > box.y + box.h) break;
    if (line === '') {
      y += Math.round(lineH * 0.5);
      continue;
    }
    ctx.fillText(line, anchorX, y);
    y += lineH;
  }
}

/**
 * @brief Dessine un bandeau texte ajuste dans une ligne du PNG.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {string} text Texte du bandeau.
 * @param {{ x: number, y: number, w: number, color: string }} box Zone cible.
 * @return {void}
 */
function drawBandeauLine(ctx, text, box) {
  if (!text) return;
  ctx.fillStyle = box.color;
  ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let label = text.toUpperCase();
  while (label.length > 10 && ctx.measureText(label).width > box.w) {
    label = `${label.slice(0, -4)}...`;
  }
  ctx.fillText(label, box.x + box.w / 2, box.y);
}

/**
 * @brief Trace un rectangle arrondi rempli et optionnellement contourne.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {{ x: number, y: number, w: number, h: number, r: number }} rect Geometrie du rectangle.
 * @param {{ fill: string, stroke?: string, lineWidth?: number }} style Couleurs et epaisseur.
 * @return {void}
 */
function fillRoundRect(ctx, rect, style) {
  ctx.fillStyle = style.fill;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, rect.r);
  ctx.fill();
  if (style.stroke) {
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = style.lineWidth ?? 2;
    ctx.stroke();
  }
}

/**
 * @brief Dessine la frise ou barre 26 segments signature RGPH.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {{ x: number, y: number, w: number, h: number, accent: string }} box Zone de la frise.
 * @return {void}
 */
function drawSpectrum26(ctx, box) {
  const step = box.w / 26;
  const barW = Math.max(4, step - 4);
  for (let i = 0; i < 26; i += 1) {
    let barColor = '#D5CCB8';
    let bh = box.h * 0.45;
    if (i % 5 === 0) {
      barColor = box.accent;
      bh = box.h;
    } else if (i % 2 === 0) {
      barColor = '#1D4237';
      bh = box.h * 0.72;
    }
    fillRoundRect(ctx, { x: box.x + i * step, y: box.y + (box.h - bh), w: barW, h: bh, r: 3 }, { fill: barColor });
  }
}

/**
 * @brief Dessine le modele P1 Passeport d'Hiver sur canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} data Donnees de rendu preparees.
 * @return {void}
 */
function drawPngP1(ctx, data) {
  const { W, H, p, h, qr, card, marquee, sig } = data;
  const x = 56;
  const y = 56;
  const w = W - 112;
  const ch = H - 112;
  fillRoundRect(ctx, { x, y, w, h: ch, r: 32 }, { fill: p.paper });

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, ch, 32);
  ctx.clip();
  ctx.fillStyle = p.accent;
  ctx.fillRect(x, y, 88, ch);
  ctx.translate(x + 44, y + ch / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = p.accentInk;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MINUIT · 2026 · L\'ARCHE ÉTOILÉE', 0, 0);
  ctx.restore();

  const mx = x + 126;
  const mw = w - 166;
  ctx.fillStyle = p.muted;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(h.badge.toUpperCase(), mx, y + 66);

  ctx.fillStyle = p.ink;
  ctx.font = '900 138px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('26', mx, y + 206);
  ctx.fillStyle = p.accentSafe;
  ctx.font = '700 50px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('/27', mx + 154, y + 206);

  ctx.save();
  ctx.translate(x + w - 134, y + 158);
  ctx.rotate(-7 * Math.PI / 180);
  ctx.fillStyle = p.tintBg;
  ctx.strokeStyle = p.accentSafe;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.accentSafe;
  ctx.textAlign = 'center';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('ARCHE', 0, -24);
  ctx.font = '900 32px "Cormorant Garamond", serif';
  ctx.fillText('NOËL', 0, 8);
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('2026', 0, 36);
  ctx.restore();

  ctx.fillStyle = p.ink;
  ctx.font = '700 60px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(h.title.slice(0, 22), mx, y + 276);
  drawFittedBody(ctx, card.texte, { x: mx, y: y + 356, w: mw, h: 520, color: p.ink });

  const perfY = y + 920;
  ctx.strokeStyle = 'rgba(22,32,51,0.22)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(x + 88, perfY);
  ctx.lineTo(x + w, perfY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = p.sub;
  ctx.fillRect(x + 88, perfY + 14, w - 88, ch - (perfY - y) - 44);
  fillRoundRect(ctx, { x: mx, y: perfY + 42, w: mw - 230, h: 178, r: 22 }, { fill: p.accent });
  ctx.fillStyle = p.accentInk;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('MINUIT À L\'ABRI', mx + 24, perfY + 84);
  ctx.font = '700 34px "Cormorant Garamond", serif';
  ctx.fillText(sig, mx + 24, perfY + 140);

  ctx.drawImage(qr, x + w - 234, perfY + 42, 180, 180);
  drawBandeauLine(ctx, marquee, { x: mx, y: perfY + 266, w: mw, color: p.ink });
  drawSpectrum26(ctx, { x: mx, y: perfY + 308, w: mw, h: 24, accent: p.accentSafe });
}

/**
 * @brief Dessine le modele P2 Bento Tactile sur canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} data Donnees de rendu preparees.
 * @return {void}
 */
function drawPngP2(ctx, data) {
  const { W, H, p, h, qr, card, marquee, sig } = data;
  const x = 56;
  const y = 56;
  const w = W - 112;
  const ch = H - 112;
  fillRoundRect(ctx, { x, y, w, h: ch, r: 32 }, { fill: p.paper });

  const ix = x + 42;
  const iw = w - 84;
  fillRoundRect(ctx, { x: ix, y: y + 40, w: 74, h: 58, r: 16 }, { fill: p.ink });
  ctx.fillStyle = p.paper;
  ctx.font = '800 30px "Cormorant Garamond", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('26', ix + 37, y + 69);
  ctx.fillStyle = p.ink;
  ctx.textAlign = 'left';
  ctx.font = '700 32px "Cormorant Garamond", serif';
  ctx.fillText('Minuit à l\'Abri', ix + 92, y + 69);

  fillRoundRect(ctx, { x: ix, y: y + 124, w: iw, h: 240, r: 26 }, { fill: p.ink });
  ctx.fillStyle = '#C8BEAC';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.fillText(h.greeting.toUpperCase(), ix + 32, y + 154);
  ctx.fillStyle = p.paper;
  ctx.font = '700 66px "Cormorant Garamond", serif';
  ctx.fillText(h.title.slice(0, 21), ix + 32, y + 196);
  for (let i = 0; i < 5; i += 1) {
    const keyColor = i < 4 || card.type === 'special' ? '#E8BE6A' : 'rgba(246,239,226,0.22)';
    fillRoundRect(ctx, { x: ix + 32 + i * ((iw - 88) / 5), y: y + 306, w: (iw - 110) / 5, h: 32, r: 10 }, { fill: keyColor });
  }

  fillRoundRect(ctx, { x: ix, y: y + 394, w: iw, h: 510, r: 26 }, { fill: p.lip });
  fillRoundRect(ctx, { x: ix, y: y + 388, w: iw, h: 506, r: 26 }, { fill: '#FFFFFF', stroke: p.ink, lineWidth: 3 });
  drawFittedBody(ctx, card.texte, { x: ix + 34, y: y + 422, w: iw - 68, h: 438, color: p.ink });

  fillRoundRect(ctx, { x: ix, y: y + 932, w: iw - 246, h: 216, r: 26 }, { fill: p.lip });
  fillRoundRect(ctx, { x: ix, y: y + 924, w: iw - 246, h: 214, r: 26 }, { fill: p.accent });
  ctx.fillStyle = p.accentInk;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(`SIGNATURE · ${h.badge.toUpperCase()}`, ix + 28, y + 954);
  ctx.font = '700 34px "Cormorant Garamond", serif';
  ctx.fillText(sig, ix + 28, y + 1006);

  fillRoundRect(ctx, { x: ix + iw - 224, y: y + 924, w: 224, h: 214, r: 26 }, { fill: p.sub, stroke: p.ink, lineWidth: 3 });
  ctx.drawImage(qr, ix + iw - 200, y + 944, 176, 176);

  fillRoundRect(ctx, { x: ix, y: y + 1172, w: iw, h: 96, r: 20 }, { fill: p.sub });
  drawBandeauLine(ctx, marquee || 'Joyeux Noël 2026 · Minuit à l\'Abri', { x: ix + 20, y: y + 1220, w: iw - 40, color: p.ink });
}

/**
 * @brief Dessine le modele P3 Bento Grid Chic sur canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} data Donnees de rendu preparees.
 * @return {void}
 */
function drawPngP3(ctx, data) {
  const { W, H, p, h, qr, card, marquee, sig } = data;
  const x = 56;
  const y = 56;
  const w = W - 112;
  const ch = H - 112;
  fillRoundRect(ctx, { x, y, w, h: ch, r: 32 }, { fill: p.paper });

  const ix = x + 44;
  const iw = w - 88;
  ctx.fillStyle = p.ink;
  ctx.font = '700 34px "Cormorant Garamond", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Minuit à l\'Abri · 25 Décembre 2026', ix, y + 48);

  const halfW = (iw - 24) * 0.56;
  const rightW = iw - 24 - halfW;
  fillRoundRect(ctx, { x: ix, y: y + 114, w: halfW, h: 250, r: 26 }, { fill: '#FFFFFF', stroke: 'rgba(22,32,51,0.22)', lineWidth: 2 });
  ctx.fillStyle = p.muted;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(h.greeting.toUpperCase(), ix + 28, y + 142);
  ctx.fillStyle = p.ink;
  ctx.font = '700 58px "Cormorant Garamond", serif';
  ctx.fillText(h.title.slice(0, 15), ix + 28, y + 184);
  for (let i = 0; i < 5; i += 1) {
    const bh = 18 + i * 10;
    fillRoundRect(ctx, { x: ix + 28 + i * 64, y: y + 332 - bh, w: 50, h: bh, r: 6 }, { fill: p.accentSafe });
  }

  fillRoundRect(ctx, { x: ix + halfW + 24, y: y + 114, w: rightW, h: 250, r: 26 }, { fill: p.accent });
  ctx.fillStyle = p.accentInk;
  ctx.font = '800 52px "Cormorant Garamond", serif';
  ctx.fillText('2026', ix + halfW + 52, y + 150);
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.fillText(sig.slice(0, 24), ix + halfW + 52, y + 230);
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText(h.badge.toUpperCase(), ix + halfW + 52, y + 314);

  fillRoundRect(ctx, { x: ix, y: y + 394, w: iw, h: 548, r: 26 }, { fill: p.tintBg, stroke: p.accentSafe, lineWidth: 2.5 });
  drawFittedBody(ctx, card.texte, { x: ix + 34, y: y + 430, w: iw - 68, h: 476, color: p.ink });

  fillRoundRect(ctx, { x: ix, y: y + 972, w: iw, h: 290, r: 26 }, { fill: p.sub });
  ctx.drawImage(qr, ix + 30, y + 1004, 184, 184);
  ctx.fillStyle = p.ink;
  ctx.font = '700 28px "Cormorant Garamond", serif';
  ctx.fillText('Scanner pour rouvrir cette carte', ix + 244, y + 1038);
  drawBandeauLine(ctx, marquee || 'L\'Arche Étoilée · Minuit à l\'Abri', { x: ix + 240, y: y + 1126, w: iw - 270, color: p.accentSafe });
  drawSpectrum26(ctx, { x: ix + 30, y: y + 1212, w: iw - 60, h: 24, accent: p.accentSafe });
}

/**
 * @brief Dessine le modele P4 Attestation Numerotee sur canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} data Donnees de rendu preparees.
 * @return {void}
 */
function drawPngP4(ctx, data) {
  const { W, H, p, h, qr, card, marquee, sig } = data;
  const x = 56;
  const y = 56;
  const w = W - 112;
  const ch = H - 112;
  fillRoundRect(ctx, { x, y, w, h: ch, r: 32 }, { fill: p.paper });
  ctx.strokeStyle = 'rgba(22,32,51,0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x + 28, y + 28, w - 56, ch - 56, 22);
  ctx.stroke();

  const ix = x + 64;
  const iw = w - 128;
  fillRoundRect(ctx, { x: ix, y: y + 60, w: 196, h: 48, r: 12 }, { fill: p.accent });
  ctx.fillStyle = p.accentInk;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NOEL-2026', ix + 98, y + 84);

  ctx.fillStyle = p.ink;
  ctx.textAlign = 'right';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(`MINUIT À L'ABRI · ${h.badge.toUpperCase()}`, ix + iw, y + 84);

  ctx.textAlign = 'center';
  ctx.fillStyle = p.accentSafe;
  ctx.font = 'italic 600 42px "Cormorant Garamond", serif';
  ctx.fillText(h.greeting, W / 2, y + 178);
  ctx.fillStyle = p.ink;
  ctx.font = '900 120px "Cormorant Garamond", serif';
  ctx.fillText('26 ✦', W / 2, y + 272);
  ctx.font = '700 64px "Cormorant Garamond", serif';
  ctx.fillText(h.title.slice(0, 22), W / 2, y + 368);

  drawFittedBody(ctx, card.texte, { x: ix + 16, y: y + 436, w: iw - 32, h: 460, color: p.ink, align: 'center' });

  ctx.strokeStyle = 'rgba(22,32,51,0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ix, y + 932);
  ctx.lineTo(ix + iw, y + 932);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = p.muted;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('SIGNATURE', ix, y + 984);
  ctx.fillStyle = p.ink;
  ctx.font = '700 32px "Cormorant Garamond", serif';
  ctx.fillText(sig, ix, y + 1028);
  ctx.drawImage(qr, ix + iw - 180, y + 954, 180, 180);

  drawBandeauLine(ctx, marquee || 'Joyeux Noël 2026 · Minuit à l\'Abri', { x: ix, y: y + 1188, w: iw, color: p.accentSafe });
  drawSpectrum26(ctx, { x: ix, y: y + 1232, w: iw, h: 32, accent: p.accentSafe });
}

/**
 * @brief Genere un PNG 1080x1440 du modele collector selectionne (p1..p4) avec QR code.
 * @param {{ prenom: string, couleur: string, type: 'public'|'special', texte: string, signature?: string, bandeau?: string }} card Donnees de carte.
 * @param {HTMLCanvasElement} qrCanvas Canvas contenant deja le QR code.
 * @param {'p1'|'p2'|'p3'|'p4'} templateId Modele actif.
 * @return {Promise<Blob>} Blob PNG pret au telechargement.
 * @throws {Error} Si le contexte 2D ou la conversion Blob echoue.
 */
export async function renderTemplateToPngBlob(card, qrCanvas, templateId = 'p1') {
  if (document.fonts?.ready) await document.fonts.ready;
  const W = 1080;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');

  ctx.fillStyle = '#0E1728';
  ctx.fillRect(0, 0, W, H);
  const data = {
    W,
    H,
    card,
    qr: qrCanvas,
    p: computeCollectorPalette(card.couleur),
    h: resolveCardHeadings(card),
    marquee: resolveMarqueeText(card),
    sig: card.signature ?? '25 décembre 2026',
  };
  const drawers = { p1: drawPngP1, p2: drawPngP2, p3: drawPngP3, p4: drawPngP4 };
  (drawers[templateId] ?? drawPngP1)(ctx, data);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export PNG impossible'))), 'image/png');
  });
}
