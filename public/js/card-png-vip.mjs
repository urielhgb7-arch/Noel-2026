/**
 * @file card-png-vip.mjs
 * @brief Export PNG haute resolution (1080x1440) des 3 cartes VIP sur-mesure
 * utilisant les vrais stickers WebP detoures (zero date, zero mention parasite).
 */

/**
 * @brief Charge une image locale en Promise avec repli silencieux (null si echec).
 * @param {string} src Chemin relatif /assets/vip/...
 * @return {Promise<HTMLImageElement|null>} Image prete a dessiner.
 */
function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * @brief Decoupe un texte en lignes respectant une largeur maximale Canvas.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {string} text Texte source.
 * @param {number} maxWidth Largeur maximale en pixels.
 * @return {string[]} Lignes calculees.
 */
function wrapLines(ctx, text, maxWidth) {
  const out = [];
  const paras = text.split(/\n{2,}/);
  paras.forEach((para, idx) => {
    para.split('\n').forEach((line) => {
      const words = line.trim().split(/\s+/).filter(Boolean);
      if (!words.length) return;
      let cur = words[0];
      for (let i = 1; i < words.length; i += 1) {
        const next = `${cur} ${words[i]}`;
        if (ctx.measureText(next).width <= maxWidth) cur = next;
        else { out.push(cur); cur = words[i]; }
      }
      out.push(cur);
    });
    if (idx < paras.length - 1) out.push('');
  });
  return out;
}

/**
 * @brief Dessine le message personnel en ajustant la taille pour zero debordement.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {string} text Texte.
 * @param {{ x: number, y: number, w: number, h: number, color: string }} box Zone cible.
 * @return {void}
 */
function drawBody(ctx, text, box) {
  let size = 38;
  let lineH = 54;
  let lines = [];
  while (size >= 20) {
    ctx.font = `500 ${size}px "Cormorant Garamond", Georgia, serif`;
    lines = wrapLines(ctx, text, box.w);
    lineH = Math.round(size * 1.48);
    const total = lines.reduce((acc, ln) => acc + (ln === '' ? Math.round(lineH * 0.46) : lineH), 0);
    if (total <= box.h) break;
    size -= 2;
  }
  ctx.fillStyle = box.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let y = box.y;
  for (const ln of lines) {
    if (y + lineH > box.y + box.h) break;
    if (ln === '') { y += Math.round(lineH * 0.46); continue; }
    ctx.fillText(ln, box.x, y);
    y += lineH;
  }
}

/**
 * @brief Dessine un sticker image avec ombre portee douce en respectant son ratio.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {HTMLImageElement|null} img Image chargee.
 * @param {{ x: number, y: number, w: number, angle?: number, shadow?: string }} opts Placement.
 * @return {void}
 */
function drawSticker(ctx, img, opts) {
  if (!img || !img.naturalWidth) return;
  const h = (img.naturalHeight / img.naturalWidth) * opts.w;
  ctx.save();
  ctx.translate(opts.x + opts.w / 2, opts.y + h / 2);
  if (opts.angle) ctx.rotate((opts.angle * Math.PI) / 180);
  if (opts.shadow) {
    ctx.shadowColor = opts.shadow;
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 10;
  }
  ctx.drawImage(img, -opts.w / 2, -h / 2, opts.w, h);
  ctx.restore();
}

/**
 * @brief Dessine le pied minimaliste sans date (signature + QR code).
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {{ x: number, y: number, w: number, sig: string, qr: HTMLCanvasElement, color: string, rule: string }} opts
 * @return {void}
 */
function drawFooter(ctx, opts) {
  ctx.strokeStyle = opts.rule;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(opts.x, opts.y);
  ctx.lineTo(opts.x + opts.w, opts.y);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.color;
  ctx.font = 'italic 600 40px "Cormorant Garamond", Georgia, serif';
  ctx.fillText((opts.sig || '').slice(0, 28), opts.x, opts.y + 92);

  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = 'rgba(22, 32, 51, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(opts.x + opts.w - 166, opts.y + 22, 166, 166, 18);
  ctx.fill();
  ctx.stroke();
  ctx.drawImage(opts.qr, opts.x + opts.w - 154, opts.y + 34, 142, 142);
}

/**
 * @brief Dessine la carte papillon sur le canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} card Donnees.
 * @param {HTMLCanvasElement} qr QR code.
 * @return {Promise<void>}
 */
async function drawPapillon(ctx, card, qr) {
  const W = 1080;
  const H = 1440;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#F8F3FF');
  g.addColorStop(0.52, '#ECDCFB');
  g.addColorStop(1, '#DFC8F7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(253, 250, 255, 0.84)';
  ctx.strokeStyle = 'rgba(130, 88, 180, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(46, 46, W - 92, H - 92, 34);
  ctx.fill();
  ctx.stroke();

  const [royalL, royalR, crystal, hearts, bow] = await Promise.all([
    loadImage('/assets/vip/bf-royal-l.webp'),
    loadImage('/assets/vip/bf-royal-r.webp'),
    loadImage('/assets/vip/bf-crystal.webp'),
    loadImage('/assets/vip/bf-hearts.webp'),
    loadImage('/assets/vip/bow-lilac.webp'),
  ]);

  ctx.strokeStyle = 'rgba(74, 36, 112, 0.28)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(W - 40, 20);
  ctx.bezierCurveTo(W - 140, 80, W - 210, 175, W - 250, 290);
  ctx.stroke();

  ctx.fillStyle = '#26123B';
  ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.prenom, 102, 110);

  drawBody(ctx, card.texte, { x: 102, y: 248, w: W - 204, h: 740, color: '#26123B' });
  drawFooter(ctx, { x: 102, y: 1140, w: W - 204, sig: card.signature, qr, color: '#26123B', rule: 'rgba(74, 36, 112, 0.25)' });

  drawSticker(ctx, royalL, { x: W - 268, y: 42, w: 102, angle: -6, shadow: 'rgba(38, 18, 59, 0.28)' });
  drawSticker(ctx, royalR, { x: W - 172, y: 42, w: 102, angle: 6, shadow: 'rgba(38, 18, 59, 0.28)' });
  drawSticker(ctx, bow, { x: W - 215, y: 222, w: 122, shadow: 'rgba(38, 18, 59, 0.22)' });
  drawSticker(ctx, hearts, { x: 86, y: 982, w: 146, angle: -10, shadow: 'rgba(38, 18, 59, 0.24)' });
  drawSticker(ctx, crystal, { x: W - 264, y: 988, w: 142, angle: 9, shadow: 'rgba(38, 18, 59, 0.24)' });
}

/**
 * @brief Dessine la carte rose-velours sur le canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} card Donnees.
 * @param {HTMLCanvasElement} qr QR code.
 * @return {Promise<void>}
 */
async function drawRoseVelours(ctx, card, qr) {
  const W = 1080;
  const H = 1440;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#FFF4F7');
  g.addColorStop(0.5, '#FADCE6');
  g.addColorStop(1, '#F1C1D3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#FFF9FB';
  ctx.strokeStyle = '#9E2A4B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 34);
  ctx.fill();
  ctx.stroke();

  const [bow, bat, bfPink, roses, rose] = await Promise.all([
    loadImage('/assets/vip/bow-satin.webp'),
    loadImage('/assets/vip/bat-cute.webp'),
    loadImage('/assets/vip/bf-pink.webp'),
    loadImage('/assets/vip/roses.webp'),
    loadImage('/assets/vip/rose.webp'),
  ]);

  ctx.fillStyle = '#360E1D';
  ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.prenom, 102, 134);

  drawBody(ctx, card.texte, { x: 102, y: 266, w: W - 204, h: 720, color: '#360E1D' });
  drawFooter(ctx, { x: 102, y: 1140, w: W - 204, sig: card.signature, qr, color: '#360E1D', rule: 'rgba(158, 42, 75, 0.25)' });

  drawSticker(ctx, bow, { x: W / 2 - 96, y: 16, w: 192, shadow: 'rgba(54, 14, 29, 0.28)' });
  drawSticker(ctx, bfPink, { x: W - 242, y: 74, w: 158, angle: 12, shadow: 'rgba(54, 14, 29, 0.24)' });
  drawSticker(ctx, bat, { x: 96, y: 974, w: 156, angle: -5, shadow: 'rgba(54, 14, 29, 0.24)' });
  drawSticker(ctx, roses, { x: W - 224, y: 942, w: 148, angle: 7, shadow: 'rgba(54, 14, 29, 0.24)' });
  drawSticker(ctx, rose, { x: W - 360, y: 1018, w: 96, angle: -12, shadow: 'rgba(54, 14, 29, 0.2)' });
}

/**
 * @brief Dessine la carte minimal-atelier sur le canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} card Donnees.
 * @param {HTMLCanvasElement} qr QR code.
 * @return {Promise<void>}
 */
async function drawMinimalAtelier(ctx, card, qr) {
  const W = 1080;
  const H = 1440;
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#2A292C';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 28);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(42, 41, 44, 0.25)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(62, 62, W - 124, H - 124, 20);
  ctx.stroke();

  const [hug, puppy, bfWater, flowers] = await Promise.all([
    loadImage('/assets/vip/hug-plush.webp'),
    loadImage('/assets/vip/puppy.webp'),
    loadImage('/assets/vip/bf-watercolor.webp'),
    loadImage('/assets/vip/wildflowers.webp'),
  ]);

  ctx.fillStyle = '#222124';
  ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.prenom, 102, 118);

  drawBody(ctx, card.texte, { x: 102, y: 260, w: W - 204, h: 710, color: '#222124' });
  drawFooter(ctx, { x: 102, y: 1140, w: W - 204, sig: card.signature, qr, color: '#222124', rule: 'rgba(42, 41, 44, 0.22)' });

  drawSticker(ctx, hug, { x: W - 262, y: 74, w: 164, shadow: 'rgba(34, 33, 36, 0.16)' });
  drawSticker(ctx, puppy, { x: 96, y: 970, w: 148, shadow: 'rgba(34, 33, 36, 0.16)' });
  drawSticker(ctx, bfWater, { x: W / 2 - 74, y: 988, w: 148, shadow: 'rgba(34, 33, 36, 0.14)' });
  drawSticker(ctx, flowers, { x: W - 242, y: 956, w: 122, shadow: 'rgba(34, 33, 36, 0.14)' });
}

/**
 * @brief Exporte une carte VIP en Blob PNG 1080x1440.
 * @param {{ prenom: string, texte: string, signature?: string }} card Donnees validees.
 * @param {HTMLCanvasElement} qrCanvas Canvas contenant deja le QR code.
 * @param {'papillon'|'rose-velours'|'minimal-atelier'} styleId Style VIP.
 * @return {Promise<Blob>} Blob PNG haute resolution.
 */
export async function renderVipTemplateToPngBlob(card, qrCanvas, styleId) {
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');

  const drawers = {
    papillon: drawPapillon,
    'rose-velours': drawRoseVelours,
    'minimal-atelier': drawMinimalAtelier,
  };
  const drawer = Object.hasOwn(drawers, styleId) ? drawers[styleId] : drawPapillon;
  await drawer(ctx, card, qrCanvas);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export PNG impossible'))), 'image/png');
  });
}
