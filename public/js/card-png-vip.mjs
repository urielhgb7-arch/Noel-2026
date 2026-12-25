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
 * @brief Dessine la carte mode-africaine sur le canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} card Donnees.
 * @param {HTMLCanvasElement} qr QR code.
 * @return {Promise<void>}
 */
async function drawModeAfricaine(ctx, card, qr) {
  const W = 1080;
  const H = 1440;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#FFF5F2');
  g.addColorStop(0.52, '#FBE0DA');
  g.addColorStop(1, '#F3C9C0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#FFF9F7';
  ctx.strokeStyle = '#8F1627';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 34);
  ctx.fill();
  ctx.stroke();

  const [bow, form, scissors, wrap, hoops, spool] = await Promise.all([
    loadImage('/assets/vip/bow-crimson.webp'),
    loadImage('/assets/vip/dress-form.webp'),
    loadImage('/assets/vip/scissors-gold.webp'),
    loadImage('/assets/vip/headwrap-red.webp'),
    loadImage('/assets/vip/hoops-comb.webp'),
    loadImage('/assets/vip/spool-tape.webp'),
  ]);

  ctx.fillStyle = '#350B14';
  ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.prenom, 102, 134);

  drawBody(ctx, card.texte, { x: 102, y: 274, w: W - 204, h: 680, color: '#350B14' });
  drawFooter(ctx, { x: 102, y: 1140, w: W - 204, sig: card.signature, qr, color: '#350B14', rule: 'rgba(143, 22, 39, 0.25)' });

  drawSticker(ctx, bow, { x: W / 2 - 90, y: 14, w: 180, shadow: 'rgba(53, 11, 20, 0.24)' });
  drawSticker(ctx, form, { x: W - 216, y: 58, w: 106, shadow: 'rgba(53, 11, 20, 0.2)' });
  drawSticker(ctx, scissors, { x: 88, y: 970, w: 126, angle: -8, shadow: 'rgba(53, 11, 20, 0.2)' });
  drawSticker(ctx, wrap, { x: 254, y: 974, w: 122, shadow: 'rgba(53, 11, 20, 0.2)' });
  drawSticker(ctx, hoops, { x: 422, y: 966, w: 132, shadow: 'rgba(53, 11, 20, 0.2)' });
  drawSticker(ctx, spool, { x: W - 232, y: 968, w: 118, shadow: 'rgba(53, 11, 20, 0.2)' });
}

/**
 * @brief Dessine la carte bleu-multivers sur le canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} card Donnees.
 * @param {HTMLCanvasElement} qr QR code.
 * @return {Promise<void>}
 */
async function drawBleuMultivers(ctx, card, qr) {
  const W = 1080;
  const H = 1440;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#F2F7FF');
  g.addColorStop(0.52, '#D8E7FC');
  g.addColorStop(1, '#BFD6F8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(250, 252, 255, 0.88)';
  ctx.strokeStyle = '#1F4F8F';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 34);
  ctx.fill();
  ctx.stroke();

  const [bow, bf, duo, heart] = await Promise.all([
    loadImage('/assets/vip/bow-sky.webp'),
    loadImage('/assets/vip/bf-sapphire.webp'),
    loadImage('/assets/vip/duo-cozy.webp'),
    loadImage('/assets/vip/heart-galaxy.webp'),
  ]);

  ctx.fillStyle = '#102447';
  ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.prenom, 102, 134);

  drawBody(ctx, card.texte, { x: 102, y: 266, w: W - 204, h: 660, color: '#102447' });
  drawFooter(ctx, { x: 102, y: 1140, w: W - 204, sig: card.signature, qr, color: '#102447', rule: 'rgba(31, 79, 143, 0.25)' });

  drawSticker(ctx, bow, { x: W / 2 - 84, y: 18, w: 168, shadow: 'rgba(16, 36, 71, 0.22)' });
  drawSticker(ctx, bf, { x: W - 260, y: 56, w: 166, angle: 9, shadow: 'rgba(16, 36, 71, 0.22)' });
  drawSticker(ctx, duo, { x: 104, y: 928, w: 280, shadow: 'rgba(16, 36, 71, 0.22)' });
  drawSticker(ctx, heart, { x: W - 260, y: 964, w: 146, shadow: 'rgba(16, 36, 71, 0.22)' });
}

/**
 * @brief Dessine la carte byuna-violet sur le canvas 1080x1440.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} card Donnees.
 * @param {HTMLCanvasElement} qr QR code.
 * @return {Promise<void>}
 */
async function drawByunaViolet(ctx, card, qr) {
  const W = 1080;
  const H = 1440;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#F7F2FD');
  g.addColorStop(0.52, '#E8DCF8');
  g.addColorStop(1, '#D6C3F2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(252, 249, 255, 0.88)';
  ctx.strokeStyle = '#6B3FA0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 34);
  ctx.fill();
  ctx.stroke();

  const [bow, bf, crown, gift, kitten] = await Promise.all([
    loadImage('/assets/vip/bow-amethyst.webp'),
    loadImage('/assets/vip/bf-amethyst.webp'),
    loadImage('/assets/vip/crown-cushion.webp'),
    loadImage('/assets/vip/gift-lavender.webp'),
    loadImage('/assets/vip/kitten-lavender.webp'),
  ]);

  ctx.fillStyle = '#24113B';
  ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.prenom, 102, 134);

  drawBody(ctx, card.texte, { x: 102, y: 266, w: W - 204, h: 660, color: '#24113B' });
  drawFooter(ctx, { x: 102, y: 1140, w: W - 204, sig: card.signature, qr, color: '#24113B', rule: 'rgba(107, 63, 160, 0.25)' });

  drawSticker(ctx, bow, { x: W / 2 - 84, y: 16, w: 168, shadow: 'rgba(36, 17, 59, 0.22)' });
  drawSticker(ctx, bf, { x: W - 262, y: 56, w: 168, angle: 8, shadow: 'rgba(36, 17, 59, 0.22)' });
  drawSticker(ctx, crown, { x: 96, y: 970, w: 164, shadow: 'rgba(36, 17, 59, 0.22)' });
  drawSticker(ctx, gift, { x: W / 2 - 84, y: 962, w: 162, shadow: 'rgba(36, 17, 59, 0.22)' });
  drawSticker(ctx, kitten, { x: W - 252, y: 952, w: 148, shadow: 'rgba(36, 17, 59, 0.22)' });
}

/**
 * @brief Dessine la carte publique soleil sur le canvas logique 1080x1440 (export 2x HD).
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} card Donnees.
 * @param {HTMLCanvasElement} qr QR code.
 * @return {Promise<void>}
 */
async function drawSoleil(ctx, card, qr) {
  const W = 1080;
  const H = 1440;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#FFFDF6');
  g.addColorStop(0.52, '#FFF0D4');
  g.addColorStop(1, '#F8DDB3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,253,247,0.86)';
  ctx.strokeStyle = '#C9913B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 34);
  ctx.fill();
  ctx.stroke();

  const [sun, pine, cocoa] = await Promise.all([
    loadImage('/assets/vip/sun-morning.webp'),
    loadImage('/assets/vip/pine-gold.webp'),
    loadImage('/assets/vip/cocoa-mug.webp'),
  ]);
  ctx.fillStyle = '#2C1E10';
  ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.prenom?.trim() || 'Joyeux Noël', 102, 118);
  drawBody(ctx, card.texte, { x: 102, y: 262, w: W - 204, h: 680, color: '#2C1E10' });
  drawFooter(ctx, { x: 102, y: 1140, w: W - 204, sig: card.signature || 'Bon matin de Noël', qr, color: '#8F1627', rule: 'rgba(201,145,59,0.34)' });
  drawSticker(ctx, sun, { x: W - 244, y: 58, w: 162, shadow: 'rgba(201,145,59,0.32)' });
  drawSticker(ctx, pine, { x: 94, y: 956, w: 136, shadow: 'rgba(29,66,55,0.22)' });
  drawSticker(ctx, cocoa, { x: W - 252, y: 970, w: 130, shadow: 'rgba(53,30,16,0.2)' });
}

/**
 * @brief Dessine la carte publique azur (sobre-chic) sur le canvas logique 1080x1440 (export 2x HD).
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} card Donnees.
 * @param {HTMLCanvasElement} qr QR code.
 * @return {Promise<void>}
 */
async function drawAzur(ctx, card, qr) {
  const W = 1080;
  const H = 1440;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#162842');
  g.addColorStop(0.56, '#1E3554');
  g.addColorStop(1, '#132238');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#C9974C';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 34);
  ctx.stroke();

  const [compass, scarf] = await Promise.all([
    loadImage('/assets/vip/compass-gold.webp'),
    loadImage('/assets/vip/scarf-winter.webp'),
  ]);
  ctx.fillStyle = '#FFF6E6';
  ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.prenom?.trim() || 'Joyeux Noël', 102, 118);
  drawBody(ctx, card.texte, { x: 102, y: 262, w: W - 204, h: 680, color: '#EFF3F9' });
  drawFooter(ctx, { x: 102, y: 1140, w: W - 204, sig: card.signature || 'Bon matin de Noël', qr, color: '#F3CE7B', rule: 'rgba(201,151,76,0.34)' });
  drawSticker(ctx, compass, { x: W - 242, y: 62, w: 158, shadow: 'rgba(4,10,22,0.4)' });
  drawSticker(ctx, scarf, { x: 96, y: 974, w: 162, shadow: 'rgba(4,10,22,0.34)' });
}

/**
 * @brief Dessine la carte publique envolee de papillons sur le canvas logique 1080x1440 (export 2x HD).
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} card Donnees.
 * @param {HTMLCanvasElement} qr QR code.
 * @return {Promise<void>}
 */
async function drawEnvolee(ctx, card, qr) {
  const W = 1080;
  const H = 1440;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#FDFBFF');
  g.addColorStop(0.54, '#EFE6FB');
  g.addColorStop(1, '#E2EEFC');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,253,255,0.88)';
  ctx.strokeStyle = '#967CC8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 34);
  ctx.fill();
  ctx.stroke();

  const [bf1, bf2] = await Promise.all([
    loadImage('/assets/vip/bf-pastel.webp'),
    loadImage('/assets/vip/bf-crystal.webp'),
  ]);
  ctx.fillStyle = '#24193F';
  ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.prenom?.trim() || 'Joyeux Noël', 102, 118);
  drawBody(ctx, card.texte, { x: 102, y: 262, w: W - 204, h: 680, color: '#24193F' });
  drawFooter(ctx, { x: 102, y: 1140, w: W - 204, sig: card.signature || 'Bon matin de Noël', qr, color: '#4F3185', rule: 'rgba(114,86,172,0.25)' });
  drawSticker(ctx, bf1, { x: W - 262, y: 62, w: 176, angle: 10, shadow: 'rgba(36,25,63,0.22)' });
  drawSticker(ctx, bf1, { x: 96, y: 974, w: 152, angle: -14, shadow: 'rgba(36,25,63,0.2)' });
  drawSticker(ctx, bf2, { x: W - 260, y: 980, w: 138, angle: 11, shadow: 'rgba(36,25,63,0.18)' });
}

/**
 * @brief Dessine la carte privee nuit-enneigee (photo chalet + neige + stickers) en HD 2x.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} card Donnees.
 * @param {HTMLCanvasElement} qr QR code.
 * @return {Promise<void>}
 */
async function drawNuitEnneigee(ctx, card, qr) {
  const W = 1080;
  const H = 1440;
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#2B4C7E');
  bgGrad.addColorStop(0.5, '#1D3358');
  bgGrad.addColorStop(1, '#0F1C33');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const [cabin, bowSky, pine, cocoa] = await Promise.all([
    loadImage('/assets/vip/winter-cabin.webp'),
    loadImage('/assets/vip/bow-sky.webp'),
    loadImage('/assets/vip/pine-gold.webp'),
    loadImage('/assets/vip/cocoa-mug.webp'),
  ]);

  if (cabin && cabin.naturalWidth) {
    const targetW = W;
    const targetH = (cabin.naturalHeight / cabin.naturalWidth) * targetW;
    ctx.drawImage(cabin, 0, 0, targetW, Math.max(targetH, 680));
  }

  const scrim = ctx.createLinearGradient(0, 260, 0, H);
  scrim.addColorStop(0, 'rgba(14, 26, 48, 0.14)');
  scrim.addColorStop(0.38, 'rgba(12, 23, 44, 0.72)');
  scrim.addColorStop(1, 'rgba(10, 19, 36, 0.94)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  // Flocons realistes disperses
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  const flakes = [
    [90, 120, 6], [240, 210, 4], [420, 95, 5], [610, 180, 7], [780, 110, 4],
    [940, 230, 6], [160, 390, 5], [330, 440, 3], [880, 410, 5], [1000, 520, 4],
    [110, 680, 4], [970, 760, 5], [520, 320, 4], [700, 350, 6], [190, 910, 3],
  ];
  for (const [fx, fy, fr] of flakes) {
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(232, 206, 150, 0.52)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(42, 42, W - 84, H - 84, 34);
  ctx.stroke();

  drawSticker(ctx, bowSky, { x: 54, y: 40, w: 148, angle: -10, shadow: 'rgba(6,12,26,0.45)' });

  ctx.fillStyle = '#FFFDF9';
  ctx.font = '700 88px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.prenom?.trim() || 'Joyeux Noël', 102, 460);
  drawBody(ctx, card.texte, { x: 102, y: 584, w: W - 204, h: 470, color: '#F2F6FC' });
  drawFooter(ctx, { x: 102, y: 1140, w: W - 204, sig: card.signature || 'Avec chaleur', qr, color: '#F5D993', rule: 'rgba(232,206,150,0.34)' });
  drawSticker(ctx, pine, { x: 88, y: 974, w: 120, shadow: 'rgba(6,12,26,0.42)' });
  drawSticker(ctx, cocoa, { x: W - 252, y: 972, w: 122, shadow: 'rgba(6,12,26,0.42)' });
}

/**
 * @brief Exporte une carte VIP ou publique illustree en Blob PNG HD 2x (2160x2880).
 * @param {{ prenom: string, texte: string, signature?: string }} card Donnees validees.
 * @param {HTMLCanvasElement} qrCanvas Canvas contenant deja le QR code.
 * @param {string} styleId Style actif.
 * @return {Promise<Blob>} Blob PNG haute resolution 2x.
 */
export async function renderVipTemplateToPngBlob(card, qrCanvas, styleId) {
  if (document.fonts?.ready) await document.fonts.ready;
  const HD_SCALE = 2; // Export HD 2160x2880 (2x Retina)
  const canvas = document.createElement('canvas');
  canvas.width = 1080 * HD_SCALE;
  canvas.height = 1440 * HD_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  ctx.scale(HD_SCALE, HD_SCALE);

  const drawers = {
    papillon: drawPapillon,
    'rose-velours': drawRoseVelours,
    'minimal-atelier': drawMinimalAtelier,
    'mode-africaine': drawModeAfricaine,
    'bleu-multivers': drawBleuMultivers,
    'byuna-violet': drawByunaViolet,
    'nuit-enneigee': drawNuitEnneigee,
    soleil: drawSoleil,
    azur: drawAzur,
    envolee: drawEnvolee,
  };
  const drawer = Object.hasOwn(drawers, styleId) ? drawers[styleId] : drawPapillon;
  await drawer(ctx, card, qrCanvas);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export PNG impossible'))), 'image/png');
  });
}
