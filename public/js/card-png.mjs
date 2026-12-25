/**
 * @file card-png.mjs
 * @brief Export PNG haute resolution (1080x1440) des 4 modeles de cartes de Noel
 * (Velours Rouge, Lettre d'Hiver, Nuit de Minuit, Couleur Preferee) avec QR code
 * et word-wrap pour longs messages.
 */

import { computeCollectorPalette, resolveCardHeadings, resolveMarqueeText } from './card-templates.mjs';

/**
 * @brief Charge une image locale en Promise avec repli silencieux (null si echec).
 * @param {string} src Chemin relatif /assets/vip/...
 * @return {Promise<HTMLImageElement|null>} Image prete a dessiner.
 */
function loadStickerImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * @brief Dessine un sticker WebP avec ombre portee douce en gardant son ratio.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {HTMLImageElement|null} img Image chargee.
 * @param {{ x: number, y: number, w: number, angle?: number, shadow?: string }} opts Placement.
 * @return {void}
 */
function drawPngSticker(ctx, img, opts) {
  if (!img || !img.naturalWidth) return;
  const h = (img.naturalHeight / img.naturalWidth) * opts.w;
  ctx.save();
  ctx.translate(opts.x + opts.w / 2, opts.y + h / 2);
  if (opts.angle) ctx.rotate((opts.angle * Math.PI) / 180);
  ctx.shadowColor = opts.shadow || 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(img, -opts.w / 2, -h / 2, opts.w, h);
  ctx.restore();
}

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
 * @brief Dessine un bloc de texte editorial ajuste automatiquement pour les longs messages.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {string} text Texte du message.
 * @param {{ x: number, y: number, w: number, h: number, color: string, align?: CanvasTextAlign }} box Zone de texte.
 * @return {void}
 */
function drawFittedBody(ctx, text, box) {
  let size = 36;
  let lineH = 52;
  let lines = [];
  while (size >= 17) {
    ctx.font = `500 ${size}px "Cormorant Garamond", Georgia, serif`;
    lines = wrapText(ctx, text, box.w);
    lineH = Math.round(size * 1.44);
    const totalH = lines.reduce((acc, ln) => acc + (ln === '' ? Math.round(lineH * 0.45) : lineH), 0);
    if (totalH <= box.h) break;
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
      y += Math.round(lineH * 0.45);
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
 * @param {{ x: number, y: number, w: number, h: number, bg: string, color: string }} box Zone cible.
 * @return {void}
 */
function drawBandeauPill(ctx, text, box) {
  if (!text) return;
  fillRoundRect(ctx, { x: box.x, y: box.y, w: box.w, h: box.h, r: 12 }, { fill: box.bg });
  ctx.fillStyle = box.color;
  ctx.font = '600 17px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let label = text.toUpperCase();
  while (label.length > 10 && ctx.measureText(label).width > box.w - 32) {
    label = `${label.slice(0, -4)}...`;
  }
  ctx.fillText(label, box.x + box.w / 2, box.y + box.h / 2);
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
 * @brief Dessine un embleme etoile/flocon dore centre sur (cx, cy).
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} cx Centre X.
 * @param {number} cy Centre Y.
 * @param {number} r Rayon.
 * @param {string} color Couleur du trace et remplissage.
 * @return {void}
 */
function drawStarEmblem(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r * 0.85 : r * 0.28;
    const px = cx + Math.cos(ang - Math.PI / 2) * rad;
    const py = cy + Math.sin(ang - Math.PI / 2) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * @brief Dessine le pied de carte commun avec signature et QR code sur cartouche ivoire.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {{ x: number, y: number, w: number, sig: string, qr: HTMLCanvasElement, titleColor: string, mutedColor: string, lineColor: string }} opts Parametres.
 * @return {void}
 */
function drawPngFooter(ctx, opts) {
  ctx.strokeStyle = opts.lineColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(opts.x, opts.y);
  ctx.lineTo(opts.x + opts.w, opts.y);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = opts.mutedColor;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText("MINUIT À L'ABRI · 2026", opts.x, opts.y + 38);

  ctx.fillStyle = opts.titleColor;
  ctx.font = '700 32px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(opts.sig.slice(0, 34), opts.x, opts.y + 72);

  fillRoundRect(
    ctx,
    { x: opts.x + opts.w - 178, y: opts.y + 20, w: 178, h: 178, r: 16 },
    { fill: '#FFFDF9', stroke: 'rgba(22,32,51,0.14)', lineWidth: 1.5 }
  );
  ctx.drawImage(opts.qr, opts.x + opts.w - 166, opts.y + 32, 154, 154);
}

/**
 * @brief Dessine le modele Velours Rouge sur canvas logique 1080x1440 (export HD 2x).
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} data Donnees preparees.
 * @return {Promise<void>}
 */
async function drawPngRouge(ctx, data) {
  const { W, H, h, qr, card, marquee, sig } = data;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#9E1B24');
  grad.addColorStop(1, '#5C0B14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Double filet dore
  ctx.strokeStyle = '#E8BE6A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(42, 42, W - 84, H - 84, 28);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(232, 190, 106, 0.55)';
  ctx.beginPath();
  ctx.roundRect(56, 56, W - 112, H - 112, 20);
  ctx.stroke();

  const ix = 96;
  const iw = W - 192;
  ctx.fillStyle = '#F6DFAA';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  if (h.badge) {
    ctx.textAlign = 'left';
    ctx.fillText(h.badge.toUpperCase(), ix, 92);
  }
  ctx.textAlign = 'right';
  ctx.fillText('25 DÉC', ix + iw, 92);

  drawStarEmblem(ctx, W / 2, 160, 32, '#E8BE6A');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F5D993';
  ctx.font = 'italic 600 38px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(h.greeting, W / 2, 212);

  ctx.fillStyle = '#FFFDF9';
  ctx.font = '700 68px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(h.title.slice(0, 24), W / 2, 260);

  ctx.fillStyle = '#E8BE6A';
  ctx.fillRect(W / 2 - 64, 356, 128, 2);

  const bodyH = marquee ? 630 : 700;
  drawFittedBody(ctx, card.texte, { x: ix, y: 392, w: iw, h: bodyH, color: '#FFFDF9' });

  const footY = marquee ? 1058 : 1122;
  drawPngFooter(ctx, {
    x: ix,
    y: footY,
    w: iw,
    sig,
    qr,
    titleColor: '#FFFDF9',
    mutedColor: '#F5D993',
    lineColor: 'rgba(232, 190, 106, 0.42)',
  });

  if (marquee) {
    drawBandeauPill(ctx, marquee, {
      x: ix,
      y: 1292,
      w: iw,
      h: 58,
      bg: '#43070D',
      color: '#F5D993',
    });
  }

  const [bow, pine, rose] = await Promise.all([
    loadStickerImage('/assets/vip/bow-crimson.webp'),
    loadStickerImage('/assets/vip/pine-gold.webp'),
    loadStickerImage('/assets/vip/rose.webp'),
  ]);
  drawPngSticker(ctx, bow, { x: 46, y: 40, w: 148, angle: -10, shadow: 'rgba(30,4,8,0.45)' });
  drawPngSticker(ctx, pine, { x: 64, y: 902, w: 128, shadow: 'rgba(20,5,8,0.36)' });
  drawPngSticker(ctx, rose, { x: 650, y: 924, w: 112, angle: 8, shadow: 'rgba(20,5,8,0.36)' });
}

/**
 * @brief Dessine le modele Lettre d'Hiver (blanc neige + bordure postale) sur canvas logique 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} data Donnees preparees.
 * @return {Promise<void>}
 */
async function drawPngNeige(ctx, data) {
  const { W, H, h, qr, card, marquee, sig } = data;
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, W, H);

  // Bordure postale rouge / sapin / or
  const stripes = ['#9E1B24', '#164234', '#E8BE6A'];
  const segW = 48;
  for (let x = 28; x < W - 28; x += segW) {
    const col = stripes[Math.floor((x - 28) / segW) % 3];
    ctx.fillStyle = col;
    ctx.fillRect(x, 28, Math.min(34, W - 28 - x), 10);
    ctx.fillRect(x, H - 38, Math.min(34, W - 28 - x), 10);
  }
  for (let y = 28; y < H - 28; y += segW) {
    const col = stripes[Math.floor((y - 28) / segW) % 3];
    ctx.fillStyle = col;
    ctx.fillRect(28, y, 10, Math.min(34, H - 28 - y));
    ctx.fillRect(W - 38, y, 10, Math.min(34, H - 28 - y));
  }

  ctx.strokeStyle = 'rgba(22, 32, 51, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(58, 58, W - 116, H - 116, 18);
  ctx.stroke();

  const ix = 96;
  const iw = W - 192;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  if (h.badge) {
    ctx.fillStyle = '#9E1B24';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(h.badge.toUpperCase(), ix, 96);
  }

  ctx.fillStyle = '#164234';
  ctx.font = 'italic 600 38px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(h.greeting, ix, h.badge ? 134 : 114);

  ctx.fillStyle = '#162033';
  ctx.font = '700 66px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(h.title.slice(0, 18), ix, h.badge ? 184 : 166);

  // Timbre Pole Nord
  fillRoundRect(
    ctx,
    { x: ix + iw - 156, y: 94, w: 156, h: 170, r: 12 },
    { fill: '#FFF7EA', stroke: '#9E1B24', lineWidth: 3 }
  );
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9E1B24';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('PÔLE NORD', ix + iw - 78, 122);
  ctx.fillStyle = '#E8BE6A';
  ctx.font = '700 42px "Cormorant Garamond", serif';
  ctx.fillText('✦', ix + iw - 78, 152);
  ctx.fillStyle = '#164234';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('NOËL', ix + iw - 78, 218);

  ctx.strokeStyle = 'rgba(158, 27, 36, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ix, 294);
  ctx.lineTo(ix + iw, 294);
  ctx.stroke();

  const bodyH = marquee ? 680 : 750;
  drawFittedBody(ctx, card.texte, { x: ix, y: 332, w: iw, h: bodyH, color: '#162033' });

  const footY = marquee ? 1054 : 1120;
  drawPngFooter(ctx, {
    x: ix,
    y: footY,
    w: iw,
    sig,
    qr,
    titleColor: '#162033',
    mutedColor: '#9E1B24',
    lineColor: 'rgba(22, 32, 51, 0.18)',
  });

  if (marquee) {
    drawBandeauPill(ctx, marquee, {
      x: ix,
      y: 1290,
      w: iw,
      h: 58,
      bg: '#164234',
      color: '#FFFDF9',
    });
  }

  const [bowSky, scarf, cocoa] = await Promise.all([
    loadStickerImage('/assets/vip/bow-sky.webp'),
    loadStickerImage('/assets/vip/scarf-winter.webp'),
    loadStickerImage('/assets/vip/cocoa-mug.webp'),
  ]);
  drawPngSticker(ctx, bowSky, { x: 40, y: 26, w: 142, angle: -11, shadow: 'rgba(22,50,82,0.28)' });
  drawPngSticker(ctx, scarf, { x: 64, y: 904, w: 146, angle: -6, shadow: 'rgba(22,32,51,0.24)' });
  drawPngSticker(ctx, cocoa, { x: 632, y: 904, w: 126, shadow: 'rgba(46,24,14,0.22)' });
}

/**
 * @brief Dessine le modele Nuit de Minuit sur canvas logique 1080x1440 (export HD 2x).
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} data Donnees preparees.
 * @return {Promise<void>}
 */
async function drawPngNuit(ctx, data) {
  const { W, H, h, qr, card, marquee, sig } = data;
  ctx.fillStyle = '#0E1728';
  ctx.fillRect(0, 0, W, H);

  const halo = ctx.createRadialGradient(W / 2, H * 0.25, 40, W / 2, H * 0.3, 620);
  halo.addColorStop(0, 'rgba(22, 66, 52, 0.65)');
  halo.addColorStop(1, 'rgba(14, 23, 40, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#E8BE6A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(46, 46, W - 92, H - 92, 26);
  ctx.stroke();

  const ix = 96;
  const iw = W - 192;
  ctx.fillStyle = '#E8BE6A';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  if (h.badge) {
    ctx.textAlign = 'left';
    ctx.fillText(h.badge.toUpperCase(), ix, 92);
  }
  ctx.textAlign = 'right';
  ctx.fillText('MINUIT', ix + iw, 92);

  drawStarEmblem(ctx, W / 2, 160, 32, '#E8BE6A');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#E8BE6A';
  ctx.font = 'italic 600 38px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(h.greeting, W / 2, 212);

  ctx.fillStyle = '#FFFDF9';
  ctx.font = '700 68px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(h.title.slice(0, 24), W / 2, 260);

  ctx.fillStyle = '#E8BE6A';
  ctx.fillRect(W / 2 - 64, 356, 128, 2);

  const bodyH = marquee ? 630 : 700;
  drawFittedBody(ctx, card.texte, { x: ix, y: 392, w: iw, h: bodyH, color: '#FFFDF9' });

  const footY = marquee ? 1058 : 1122;
  drawPngFooter(ctx, {
    x: ix,
    y: footY,
    w: iw,
    sig,
    qr,
    titleColor: '#FFFDF9',
    mutedColor: '#E8BE6A',
    lineColor: 'rgba(232, 190, 106, 0.36)',
  });

  if (marquee) {
    drawBandeauPill(ctx, marquee, {
      x: ix,
      y: 1292,
      w: iw,
      h: 58,
      bg: '#164234',
      color: '#FFFDF9',
    });
  }

  const [galaxy, bfSapphire, compass] = await Promise.all([
    loadStickerImage('/assets/vip/heart-galaxy.webp'),
    loadStickerImage('/assets/vip/bf-sapphire.webp'),
    loadStickerImage('/assets/vip/compass-gold.webp'),
  ]);
  drawPngSticker(ctx, galaxy, { x: 48, y: 40, w: 132, angle: -9, shadow: 'rgba(6,12,26,0.5)' });
  drawPngSticker(ctx, bfSapphire, { x: W - 216, y: 42, w: 162, angle: 11, shadow: 'rgba(6,12,26,0.48)' });
  drawPngSticker(ctx, compass, { x: 64, y: 904, w: 136, shadow: 'rgba(6,12,26,0.45)' });
}

/**
 * @brief Dessine le modele Couleur Preferee sur canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} data Donnees preparees.
 * @return {void}
 */
function drawPngSignature(ctx, data) {
  const { W, H, p, h, qr, card, marquee, sig } = data;
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, W, H);

  fillRoundRect(ctx, { x: 48, y: 48, w: W - 96, h: 274, r: 24 }, { fill: p.accent, stroke: '#E8BE6A', lineWidth: 2.5 });
  const ix = 92;
  const iw = W - 184;

  ctx.fillStyle = p.accentInk;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  if (h.badge) {
    ctx.textAlign = 'left';
    ctx.fillText(h.badge.toUpperCase(), ix, 84);
  }
  ctx.textAlign = 'right';
  ctx.fillText(p.accent, ix + iw, 84);

  ctx.textAlign = 'left';
  ctx.font = 'italic 600 38px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(h.greeting, ix, 134);

  ctx.font = '700 66px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(h.title.slice(0, 22), ix, 186);

  ctx.strokeStyle = '#E8BE6A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(48, 344, W - 96, H - 392, 24);
  ctx.stroke();

  const bodyH = marquee ? 635 : 705;
  drawFittedBody(ctx, card.texte, { x: ix, y: 382, w: iw, h: bodyH, color: '#162033' });

  const footY = marquee ? 1054 : 1120;
  drawPngFooter(ctx, {
    x: ix,
    y: footY,
    w: iw,
    sig,
    qr,
    titleColor: '#162033',
    mutedColor: p.accentSafe,
    lineColor: 'rgba(22, 32, 51, 0.16)',
  });

  if (marquee) {
    drawBandeauPill(ctx, marquee, {
      x: ix,
      y: 1290,
      w: iw,
      h: 58,
      bg: p.accent,
      color: p.accentInk,
    });
  }
}

/**
 * @brief Genere un PNG 1080x1440 du modele de Noel selectionne avec QR code.
 * @param {{ prenom: string, couleur: string, type: 'public'|'special', texte: string, signature?: string, bandeau?: string }} card Donnees de carte.
 * @param {HTMLCanvasElement} qrCanvas Canvas contenant deja le QR code.
 * @param {'rouge'|'neige'|'nuit'|'signature'} [templateId] Modele actif.
 * @return {Promise<Blob>} Blob PNG pret au telechargement.
 * @throws {Error} Si la generation PNG echoue.
 */
export async function renderTemplateToPngBlob(card, qrCanvas, templateId = 'rouge') {
  if (document.fonts?.ready) await document.fonts.ready;
  const W = 1080;
  const H = 1440;
  const HD_SCALE = 2; // Export HD 2160x2880 (2x Retina)
  const canvas = document.createElement('canvas');
  canvas.width = W * HD_SCALE;
  canvas.height = H * HD_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  ctx.scale(HD_SCALE, HD_SCALE);

  const isAnonPublic = card.type === 'public' && (!card.prenom || card.prenom.trim() === '');
  const sigHex = isAnonPublic ? '#9E1B24' : card.couleur;

  const data = {
    W,
    H,
    card,
    qr: qrCanvas,
    p: computeCollectorPalette(sigHex),
    h: resolveCardHeadings(card),
    marquee: resolveMarqueeText(card),
    sig: card.signature ?? '25 décembre 2026',
  };
  const drawers = {
    rouge: drawPngRouge,
    neige: drawPngNeige,
    nuit: drawPngNuit,
    signature: drawPngSignature,
  };
  await (drawers[templateId] ?? drawPngRouge)(ctx, data);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export PNG impossible'))), 'image/png');
  });
}
