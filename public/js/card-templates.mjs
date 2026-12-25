/**
 * @file card-templates.mjs
 * @brief Construction DOM pure (zero innerHTML) des 3 modeles de cartes de Noel 9:16
 * concues pour les longs messages (Velours Rouge, Lettre d'Hiver, Nuit de Minuit).
 */

import { chooseReadableInk, contrastRatio, safeHexColor } from './crypto.mjs';

export const COLLECTOR_TEMPLATES = [
  { id: 'rouge', label: 'Velours Rouge' },
  { id: 'neige', label: "Lettre d'Hiver" },
  { id: 'nuit', label: 'Nuit de Minuit' },
];

const DEFAULT_PUBLIC_BANDEAU =
  "Joyeux Noël 2026 · Minuit à l'Abri · Paix, chaleur et lumière pour 2027";
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * @brief Determine le texte du bandeau defilant d'une carte.
 * @param {{ type: 'public'|'special', bandeau?: string }} card Donnees de carte.
 * @return {string} Texte du bandeau ou chaine vide.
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
export function resolveCardHeadings(card) {
  const cleanName = typeof card.prenom === 'string' ? card.prenom.trim() : '';
  const isAnonymousPublic = card.type === 'public' && cleanName.length === 0;
  if (isAnonymousPublic) {
    return {
      badge: '',
      greeting: 'Veillée de Noël',
      title: 'Joyeux Noël 2026',
      isAnonymousPublic: true,
    };
  }
  return {
    badge: card.type === 'special' ? 'Pour toi' : '',
    greeting: 'Joyeux Noël',
    title: cleanName,
    isAnonymousPublic: false,
  };
}

/**
 * @brief Derive une palette complete WCAG AA (>= 4.5:1) depuis la couleur preferee.
 * @param {string} hex Couleur hexadecimale #RRGGBB.
 * @return {{ accent: string, accentInk: string, accentSafe: string, lip: string, tintBg: string, paper: string, sub: string, ink: string, muted: string }}
 */
export function computeCollectorPalette(hex) {
  const accent = safeHexColor(hex);
  const accentInk = chooseReadableInk(accent);
  const clean = accent.slice(1);
  const rgb = [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
  const toHex = (arr) =>
    `#${arr.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  const mix = (a, b, w) => [
    a[0] * w + b[0] * (1 - w),
    a[1] * w + b[1] * (1 - w),
    a[2] * w + b[2] * (1 - w),
  ];

  const lip = toHex(mix(rgb, [9, 16, 29], 0.56));
  const tintBg = toHex(mix(rgb, [255, 253, 249], 0.12));

  let safeRgb = rgb;
  let accentSafe = accent;
  for (let i = 0; i < 24; i += 1) {
    accentSafe = toHex(safeRgb);
    if (contrastRatio(accentSafe, '#FFFDF9') >= 4.7 && contrastRatio(accentSafe, '#ECE2CE') >= 4.5) break;
    safeRgb = mix([14, 23, 40], safeRgb, 0.16);
  }
  return {
    accent,
    accentInk,
    accentSafe,
    lip,
    tintBg,
    paper: '#FFFDF9',
    sub: '#F5EFE3',
    ink: '#162033',
    muted: '#3D4A61',
  };
}

/**
 * @brief Cree un element DOM avec classe et texte optionnel (sans innerHTML).
 * @param {string} tag Nom de balise HTML.
 * @param {string} className Classes CSS.
 * @param {string} [text] Contenu texte optionnel.
 * @return {HTMLElement} Element cree.
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * @brief Cree une image sticker decorative WebP sans alt ni glissement.
 * @param {string} fileName Nom de fichier dans /assets/vip/.
 * @param {string} className Classes CSS.
 * @return {HTMLImageElement} Element img pret a inserer.
 */
function createStickerImg(fileName, className) {
  const img = document.createElement('img');
  img.src = `/assets/vip/${fileName}`;
  img.alt = '';
  img.className = className;
  img.setAttribute('aria-hidden', 'true');
  img.decoding = 'async';
  img.draggable = false;
  return img;
}

/**
 * @brief Assemble un papillon 3D plie avec deux ailes WebP saphir.
 * @param {string} posClass Classe de positionnement CSS.
 * @return {HTMLElement} Element papillon 3D anime.
 */
function buildSapphireButterfly3d(posClass) {
  const wrap = el('span', `vip-bf3d ${posClass}`);
  wrap.setAttribute('aria-hidden', 'true');
  const shadow = el('span', 'vip-bf3d-shadow');
  shadow.append(
    createStickerImg('bf-sapphire-l.webp', 'vip-bf3d-half vip-bf3d-half--l'),
    createStickerImg('bf-sapphire-r.webp', 'vip-bf3d-half vip-bf3d-half--r')
  );
  const wings = el('span', 'vip-bf3d-wings');
  wings.append(
    createStickerImg('bf-sapphire-l.webp', 'vip-bf3d-half vip-bf3d-half--l vip-bf3d-wing--l'),
    createStickerImg('bf-sapphire-r.webp', 'vip-bf3d-half vip-bf3d-half--r vip-bf3d-wing--r')
  );
  wrap.append(shadow, wings);
  return wrap;
}

/**
 * @brief Genere des particules ambiantes CSS (neige, etincelles or) sans canvas.
 * @param {string} className Classe du calque.
 * @param {string} itemClass Classe de chaque particule.
 * @param {number} count Nombre de particules.
 * @return {HTMLElement} Calque decoratif aria-hidden.
 */
function buildAmbientLayer(className, itemClass, count) {
  const layer = el('div', className);
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 1; i <= count; i += 1) {
    layer.appendChild(el('span', `${itemClass} ${itemClass}--${i}`));
  }
  return layer;
}

/**
 * @brief Cree un embleme etoile/flocon SVG dore via createElementNS (zero innerHTML).
 * @param {string} className Classe CSS du SVG.
 * @return {SVGSVGElement} Element SVG vectoriel.
 */
function createStarEmblemSvg(className) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 36 36');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');

  const ring = document.createElementNS(SVG_NS, 'circle');
  ring.setAttribute('cx', '18');
  ring.setAttribute('cy', '18');
  ring.setAttribute('r', '15');
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', 'currentColor');
  ring.setAttribute('stroke-width', '1.2');
  ring.setAttribute('opacity', '0.55');

  const star = document.createElementNS(SVG_NS, 'path');
  star.setAttribute('d', 'M18 4 L20.4 14.2 L30 18 L20.4 21.8 L18 32 L15.6 21.8 L6 18 L15.6 14.2 Z');
  star.setAttribute('fill', 'currentColor');

  const diag = document.createElementNS(SVG_NS, 'path');
  diag.setAttribute('d', 'M11 11 L25 25 M25 11 L11 25');
  diag.setAttribute('stroke', 'currentColor');
  diag.setAttribute('stroke-width', '1.1');
  diag.setAttribute('stroke-linecap', 'round');
  diag.setAttribute('opacity', '0.75');

  svg.append(ring, star, diag);
  return svg;
}

/**
 * @brief Peuple le conteneur du corps de message avec retours a la ligne surs.
 * @param {HTMLElement} container Conteneur cible.
 * @param {string} text Texte de la carte.
 * @return {void}
 */
function appendMessageParagraphs(container, text) {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  for (const para of paragraphs) {
    const p = document.createElement('p');
    const lines = para.split('\n');
    lines.forEach((line, idx) => {
      if (idx > 0) p.appendChild(document.createElement('br'));
      p.appendChild(document.createTextNode(line));
    });
    container.appendChild(p);
  }
}

/**
 * @brief Cree un bandeau defilant accessible (ou null si vide).
 * @param {string} marqueeText Texte du bandeau.
 * @return {HTMLElement|null} Element marquee pret a inserer.
 */
function buildMarqueeEl(marqueeText) {
  if (!marqueeText) return null;
  const wrap = el('div', 'sc-marquee');
  const track = el('div', 'sc-marquee-track');
  const unit = `${marqueeText}  ·  ✦  ·  `;
  track.appendChild(el('span', 'sc-marquee-txt', unit));
  const clone = el('span', 'sc-marquee-txt', unit);
  clone.setAttribute('aria-hidden', 'true');
  track.appendChild(clone);
  wrap.appendChild(track);
  return wrap;
}

/**
 * @brief Cree le bloc canvas QR code sur cartouche ivoire propre avec legende.
 * @param {string} [extraClass] Classe additionnelle optionnelle.
 * @return {{ wrap: HTMLElement, canvas: HTMLCanvasElement }}
 */
function buildQrWrap(extraClass = '') {
  const wrap = el('figure', `sc-qr-wrap ${extraClass}`.trim());
  const canvas = document.createElement('canvas');
  canvas.id = 'card-qr';
  canvas.className = 'sc-qr';
  canvas.width = 168;
  canvas.height = 168;
  canvas.setAttribute('aria-label', 'QR code du lien de cette carte');
  wrap.append(canvas, el('figcaption', 'sc-qr-cap', 'Scanner'));
  return { wrap, canvas };
}

/**
 * @brief Construit le pied de carte commun (signature + QR sur cartouche ivoire).
 * @param {object} ctx Contexte de rendu.
 * @return {{ foot: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildCardFooter(ctx) {
  const foot = el('div', 'sc-foot');
  const meta = el('div', 'sc-foot-meta');
  meta.append(
    el('span', 'sc-foot-kicker', 'MINUIT À L\'ABRI · 2026'),
    el('span', 'sc-foot-sig', ctx.signature)
  );
  const { wrap: qrWrap, canvas: qrCanvas } = buildQrWrap();
  foot.append(meta, qrWrap);
  return { foot, qrCanvas };
}

/**
 * @brief Modele 1 : Velours Rouge (fond degrade rouge Noel, double filet or, long texte ivoire).
 * @param {object} ctx Contexte de rendu prepare.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildRougeCard(ctx) {
  const root = el('div', 'sc-card sc-rouge');
  const frame = el('div', 'sc-rouge-frame');

  const head = el('div', 'sc-rouge-head');
  const topRow = el('div', 'sc-top-row');
  if (ctx.headings.badge) {
    topRow.appendChild(el('span', 'sc-badge-gold', ctx.headings.badge));
  }
  topRow.appendChild(el('span', 'sc-date-tag', '25 DÉC'));

  const emblem = el('div', 'sc-emblem-gold');
  emblem.appendChild(createStarEmblemSvg('sc-emblem-svg'));

  const title = el('h2', 'sc-title-hero sc-title-hero--light', ctx.headings.title);
  title.id = 'card-name';
  head.append(topRow, emblem, el('p', 'sc-greeting sc-greeting--gold', ctx.headings.greeting), title);

  const rule = el('div', 'sc-gold-rule');
  rule.setAttribute('aria-hidden', 'true');

  const msg = el('div', 'sc-msg sc-msg--editorial sc-msg--light');
  appendMessageParagraphs(msg, ctx.card.texte);

  const { foot, qrCanvas } = buildCardFooter(ctx);
  frame.append(buildAmbientLayer('sc-ambient-sparks', 'sc-spark', 6), head, rule, msg, foot);
  const marquee = buildMarqueeEl(ctx.marqueeText);
  if (marquee) frame.appendChild(marquee);

  const ornaments = el('div', 'sc-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  ornaments.append(
    createStickerImg('bow-crimson.webp', 'sc-sticker sc-anim-sway sc-pos-rouge-bow'),
    createStickerImg('pine-gold.webp', 'sc-sticker sc-anim-float sc-pos-rouge-pine'),
    createStickerImg('rose.webp', 'sc-sticker sc-anim-float-slow sc-pos-rouge-rose')
  );

  root.append(frame, ornaments);
  return { root, qrCanvas };
}

/**
 * @brief Modele 2 : Lettre d'Hiver (papier blanc neige, bordure postale rouge/sapin, timbre Pole Nord).
 * @param {object} ctx Contexte de rendu prepare.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildNeigeCard(ctx) {
  const root = el('div', 'sc-card sc-neige');
  const border = el('div', 'sc-neige-postal-border');
  const inner = el('div', 'sc-neige-inner');

  const head = el('div', 'sc-neige-head');
  const left = el('div', 'sc-neige-head-left');
  if (ctx.headings.badge) {
    left.appendChild(el('span', 'sc-neige-kicker', ctx.headings.badge));
  }
  left.appendChild(el('p', 'sc-greeting sc-greeting--pine', ctx.headings.greeting));
  const title = el('h2', 'sc-title-hero sc-title-hero--ink', ctx.headings.title);
  title.id = 'card-name';
  left.appendChild(title);

  const stamp = el('div', 'sc-neige-stamp');
  stamp.append(
    el('span', 'sc-stamp-top', 'PÔLE NORD'),
    el('span', 'sc-stamp-mid', '✦'),
    el('span', 'sc-stamp-bot', 'NOËL')
  );
  head.append(left, stamp);

  const rule = el('div', 'sc-neige-rule');
  rule.setAttribute('aria-hidden', 'true');

  const msg = el('div', 'sc-msg sc-msg--editorial sc-msg--ink');
  appendMessageParagraphs(msg, ctx.card.texte);

  const { foot, qrCanvas } = buildCardFooter(ctx);
  inner.append(buildAmbientLayer('sc-ambient-snow', 'sc-flake', 8), head, rule, msg, foot);
  const marquee = buildMarqueeEl(ctx.marqueeText);
  if (marquee) inner.appendChild(marquee);

  const ornaments = el('div', 'sc-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  ornaments.append(
    createStickerImg('bow-sky.webp', 'sc-sticker sc-anim-sway sc-pos-neige-bow'),
    createStickerImg('scarf-winter.webp', 'sc-sticker sc-anim-float-slow sc-pos-neige-scarf'),
    createStickerImg('cocoa-mug.webp', 'sc-sticker sc-anim-float sc-pos-neige-cocoa')
  );

  border.appendChild(inner);
  root.append(border, ornaments);
  return { root, qrCanvas };
}

/**
 * @brief Modele 3 : Nuit de Minuit (bleu nuit etoile, halo vert sapin, filets dores).
 * @param {object} ctx Contexte de rendu prepare.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildNuitCard(ctx) {
  const root = el('div', 'sc-card sc-nuit');
  const frame = el('div', 'sc-nuit-frame');

  const stars = el('div', 'sc-nuit-stars');
  stars.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 6; i += 1) {
    stars.appendChild(el('span', `sc-nuit-star sc-nuit-star--${i + 1}`, '✦'));
  }

  const head = el('div', 'sc-nuit-head');
  const topRow = el('div', 'sc-top-row');
  if (ctx.headings.badge) {
    topRow.appendChild(el('span', 'sc-badge-pine', ctx.headings.badge));
  }
  topRow.appendChild(el('span', 'sc-date-tag', 'MINUIT'));

  const emblem = el('div', 'sc-emblem-gold');
  emblem.appendChild(createStarEmblemSvg('sc-emblem-svg'));

  const title = el('h2', 'sc-title-hero sc-title-hero--light', ctx.headings.title);
  title.id = 'card-name';
  head.append(topRow, emblem, el('p', 'sc-greeting sc-greeting--gold', ctx.headings.greeting), title);

  const rule = el('div', 'sc-gold-rule');
  rule.setAttribute('aria-hidden', 'true');

  const msg = el('div', 'sc-msg sc-msg--editorial sc-msg--light');
  appendMessageParagraphs(msg, ctx.card.texte);

  const { foot, qrCanvas } = buildCardFooter(ctx);
  frame.append(stars, head, rule, msg, foot);
  const marquee = buildMarqueeEl(ctx.marqueeText);
  if (marquee) frame.appendChild(marquee);

  const ornaments = el('div', 'sc-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  ornaments.append(
    createStickerImg('heart-galaxy.webp', 'sc-sticker sc-anim-pulse sc-pos-nuit-heart'),
    buildSapphireButterfly3d('sc-pos-nuit-bf'),
    createStickerImg('compass-gold.webp', 'sc-sticker sc-anim-sway-slow sc-pos-nuit-compass')
  );

  root.append(frame, ornaments);
  return { root, qrCanvas };
}

/**
 * @brief Modele 4 : Couleur Preferee (met a l'honneur la couleur de l'ami avec finition doree).
 * @param {object} ctx Contexte de rendu prepare.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildSignatureCard(ctx) {
  const root = el('div', 'sc-card sc-signature');
  const halo = el('div', 'sc-sig-halo');
  halo.setAttribute('aria-hidden', 'true');

  const banner = el('div', 'sc-sig-banner');
  const topRow = el('div', 'sc-top-row');
  if (ctx.headings.badge) {
    topRow.appendChild(el('span', 'sc-sig-pill', ctx.headings.badge));
  }
  topRow.appendChild(el('span', 'sc-sig-hex', ctx.sigPalette.accent));

  const title = el('h2', 'sc-title-hero sc-sig-title', ctx.headings.title);
  title.id = 'card-name';
  banner.append(topRow, el('p', 'sc-greeting sc-sig-greeting', ctx.headings.greeting), title);

  const bodyWrap = el('div', 'sc-sig-body');
  const msg = el('div', 'sc-msg sc-msg--editorial sc-msg--ink');
  appendMessageParagraphs(msg, ctx.card.texte);

  const { foot, qrCanvas } = buildCardFooter(ctx);
  bodyWrap.append(msg, foot);
  const marquee = buildMarqueeEl(ctx.marqueeText);
  if (marquee) bodyWrap.appendChild(marquee);

  root.append(halo, banner, bodyWrap);
  return { root, qrCanvas };
}

/**
 * @brief Peuple la carte collector 9:16 selon le modele choisi (rouge, neige, nuit) sans innerHTML.
 * @param {HTMLElement} cardEl Element hote de la carte (#collector-card).
 * @param {{ prenom: string, couleur: string, type: 'public'|'special', texte: string, signature?: string, bandeau?: string }} card Donnees validees.
 * @param {'rouge'|'neige'|'nuit'} [templateId] Identifiant du modele Noel.
 * @return {HTMLCanvasElement} Element canvas pret a recevoir le QR code.
 */
export function renderCollectorTemplate(cardEl, card, templateId = 'rouge') {
  const isAnonPublic = card.type === 'public' && (!card.prenom || card.prenom.trim() === '');
  const signatureHex = isAnonPublic ? '#9E1B24' : card.couleur;
  const palette = computeCollectorPalette(card.couleur);
  const sigPalette = computeCollectorPalette(signatureHex);

  cardEl.style.setProperty('--sc-accent', sigPalette.accent);
  cardEl.style.setProperty('--sc-accent-ink', sigPalette.accentInk);
  cardEl.style.setProperty('--sc-accent-safe', sigPalette.accentSafe);
  cardEl.style.setProperty('--sc-lip', sigPalette.lip);
  cardEl.style.setProperty('--sc-tint', sigPalette.tintBg);
  cardEl.dataset.cardType = card.type;
  cardEl.dataset.template = templateId;

  const ctx = {
    card,
    palette,
    sigPalette,
    headings: resolveCardHeadings(card),
    marqueeText: resolveMarqueeText(card),
    signature: card.signature ?? '25 décembre 2026',
  };

  const builders = {
    rouge: buildRougeCard,
    neige: buildNeigeCard,
    nuit: buildNuitCard,
    signature: buildSignatureCard,
  };
  const build = builders[templateId] ?? buildRougeCard;
  const { root, qrCanvas } = build(ctx);

  const sheen = el('div', 'tilt-sheen');
  sheen.setAttribute('aria-hidden', 'true');
  cardEl.replaceChildren(root, sheen);
  return qrCanvas;
}
