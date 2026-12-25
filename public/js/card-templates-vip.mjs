/**
 * @file card-templates-vip.mjs
 * @brief Construction DOM pure (zero innerHTML) des 3 cartes sur-mesure en relief 3D doux
 * avec vrais stickers WebP detoures (papillon, rose-velours, minimal-atelier).
 */

export const VIP_TEMPLATES = [
  { id: 'papillon', label: 'Papillons Violets' },
  { id: 'rose-velours', label: 'Rose Velours' },
  { id: 'minimal-atelier', label: 'Atelier Minimal' },
  { id: 'mode-africaine', label: 'Atelier Wax' },
  { id: 'bleu-multivers', label: 'Bleu Multivers' },
  { id: 'byuna-violet', label: 'Violet Royal' },
  { id: 'nuit-enneigee', label: 'Nuit Enneigée' },
];

const VIP_STYLE_IDS = new Set(VIP_TEMPLATES.map((t) => t.id));
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * @brief Indique si un identifiant de style appartient au registre VIP sur-mesure.
 * @param {string|undefined|null} style Identifiant candidat.
 * @return {boolean} True si le style est gere par ce module.
 */
export function isVipStyle(style) {
  return typeof style === 'string' && VIP_STYLE_IDS.has(style);
}

/**
 * @brief Retourne les metadonnees du style VIP actif (ou null).
 * @param {string|undefined|null} style Identifiant candidat.
 * @return {{ id: string, label: string }|null}
 */
export function getVipTemplateMeta(style) {
  if (!isVipStyle(style)) return null;
  return VIP_TEMPLATES.find((t) => t.id === style) ?? null;
}

/**
 * @brief Cree un element DOM simple avec classe et texte optionnel (sans innerHTML).
 * @param {string} tag Nom de balise HTML.
 * @param {string} className Classes CSS.
 * @param {string} [text] Texte optionnel.
 * @return {HTMLElement} Element cree.
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * @brief Cree une image decorative WebP issue de /assets/vip/.
 * @param {string} fileName Nom de fichier neutre dans /assets/vip/.
 * @param {string} className Classe CSS.
 * @return {HTMLImageElement} Element img pret a inserer.
 */
function stickerImg(fileName, className) {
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
 * @brief Assemble un papillon 3D plie avec deux ailes WebP independantes et ombre portee.
 * @param {string} prefix Prefixe neutre (ex: bf-royal, bf-crystal, bf-hearts, bf-ribbon).
 * @param {string} posClass Classe CSS de placement.
 * @return {HTMLElement} Conteneur 3D du papillon.
 */
function buildFoldedButterfly(prefix, posClass) {
  const wrap = el('span', `vip-bf3d ${posClass}`);
  wrap.setAttribute('aria-hidden', 'true');

  const shadow = el('span', 'vip-bf3d-shadow');
  shadow.append(
    stickerImg(`${prefix}-l.webp`, 'vip-bf3d-half vip-bf3d-half--l'),
    stickerImg(`${prefix}-r.webp`, 'vip-bf3d-half vip-bf3d-half--r')
  );

  const body = el('span', 'vip-bf3d-wings');
  body.append(
    stickerImg(`${prefix}-l.webp`, 'vip-bf3d-half vip-bf3d-half--l vip-bf3d-wing--l'),
    stickerImg(`${prefix}-r.webp`, 'vip-bf3d-half vip-bf3d-half--r vip-bf3d-wing--r')
  );

  wrap.append(shadow, body);
  return wrap;
}

/**
 * @brief Trace les fines branches organiques prune en arriere-plan de la carte papillon.
 * @return {SVGSVGElement} SVG vectoriel discret place sur les marges.
 */
function buildPlumBranchesSvg() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 360 480');
  svg.setAttribute('class', 'vip-branches-svg');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');

  const paths = [
    ['M360 6 C322 24, 294 58, 278 102 M324 30 C306 20, 286 14, 266 12 M302 58 C320 68, 338 78, 356 84', '1.4', '0.32'],
    ['M360 250 C334 274, 326 308, 332 346 M336 284 C318 292, 304 304, 296 318', '1.2', '0.24'],
    ['M0 434 C26 404, 52 384, 88 378 M32 406 C38 386, 46 370, 58 358', '1.2', '0.22'],
  ];
  for (const [d, sw, op] of paths) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('stroke', '#4A2470');
    p.setAttribute('stroke-width', sw);
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('opacity', op);
    svg.appendChild(p);
  }
  return svg;
}

/**
 * @brief Peuple les paragraphes du message personnel de maniere sure.
 * @param {HTMLElement} container Conteneur texte.
 * @param {string} text Corps du message.
 * @return {void}
 */
function appendBodyText(container, text) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  for (const block of blocks) {
    const p = document.createElement('p');
    const lines = block.split('\n');
    lines.forEach((line, idx) => {
      if (idx > 0) p.appendChild(document.createElement('br'));
      p.appendChild(document.createTextNode(line));
    });
    container.appendChild(p);
  }
}

/**
 * @brief Construit le pied minimaliste (signature sobre + QR code discret sans date).
 * @param {{ signature?: string }} card Donnees de carte.
 * @return {{ foot: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildVipFooter(card) {
  const foot = el('div', 'vip-foot');
  const sig = el('span', 'vip-sig', card.signature?.trim() || '');

  const qrWrap = el('figure', 'vip-qr-wrap');
  const qrCanvas = document.createElement('canvas');
  qrCanvas.id = 'card-qr';
  qrCanvas.className = 'vip-qr';
  qrCanvas.width = 168;
  qrCanvas.height = 168;
  qrCanvas.setAttribute('aria-label', 'QR code souvenir de cette carte');
  qrWrap.appendChild(qrCanvas);

  foot.append(sig, qrWrap);
  return { foot, qrCanvas };
}

/**
 * @brief Cree une epingle de couturiere nacree en CSS pur (relief 3D).
 * @param {string} extraClass Classe de placement.
 * @return {HTMLElement} Noeud decoratif epingle.
 */
function buildPearlPin(extraClass) {
  const pin = el('span', `vip-pin ${extraClass}`);
  pin.setAttribute('aria-hidden', 'true');
  pin.append(el('span', 'vip-pin-shaft'), el('span', 'vip-pin-head'));
  return pin;
}

/**
 * @brief Construit la carte papillon (lavande multi-teintes + 3 papillons 3D plies).
 * @param {{ prenom: string, texte: string, signature?: string }} card Donnees validees.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildPapillonCard(card) {
  const root = el('div', 'sc-card vip-card vip-card--papillon');
  const slab = el('span', 'vip-slab');
  slab.setAttribute('aria-hidden', 'true');

  const surface = el('div', 'vip-surface');
  surface.appendChild(buildPlumBranchesSvg());

  const inner = el('div', 'vip-inner');
  const title = el('h2', 'vip-title vip-title--papillon', card.prenom);
  title.id = 'card-name';

  const msg = el('div', 'vip-msg vip-msg--papillon');
  appendBodyText(msg, card.texte);

  const { foot, qrCanvas } = buildVipFooter(card);
  inner.append(title, msg, foot);
  surface.appendChild(inner);

  const ornaments = el('div', 'vip-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  ornaments.append(
    buildFoldedButterfly('bf-royal', 'vip-pos-royal'),
    stickerImg('bow-lilac.webp', 'vip-sticker vip-pos-bow-lilac'),
    buildFoldedButterfly('bf-hearts', 'vip-pos-hearts'),
    buildFoldedButterfly('bf-crystal', 'vip-pos-crystal')
  );

  root.append(slab, surface, ornaments);
  return { root, qrCanvas };
}

/**
 * @brief Construit la carte rose-velours (rose adouci, noeud satin, epingles, fleurs, chauve-souris).
 * @param {{ prenom: string, texte: string, signature?: string }} card Donnees validees.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildRoseVeloursCard(card) {
  const root = el('div', 'sc-card vip-card vip-card--rose-velours');
  const slab = el('span', 'vip-slab');
  slab.setAttribute('aria-hidden', 'true');

  const surface = el('div', 'vip-surface');
  const inner = el('div', 'vip-inner vip-inner--rose');
  const title = el('h2', 'vip-title vip-title--rose', card.prenom);
  title.id = 'card-name';

  const msg = el('div', 'vip-msg vip-msg--rose');
  appendBodyText(msg, card.texte);

  const { foot, qrCanvas } = buildVipFooter(card);
  inner.append(title, msg, foot);
  surface.appendChild(inner);

  const ornaments = el('div', 'vip-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  ornaments.append(
    buildPearlPin('vip-pin--1'),
    buildPearlPin('vip-pin--2'),
    stickerImg('bow-satin.webp', 'vip-sticker vip-pos-bow-satin'),
    buildFoldedButterfly('bf-ribbon', 'vip-pos-ribbon'),
    stickerImg('bat-cute.webp', 'vip-sticker vip-pos-bat'),
    stickerImg('roses.webp', 'vip-sticker vip-pos-roses'),
    stickerImg('rose.webp', 'vip-sticker vip-pos-rose-single')
  );

  root.append(slab, surface, ornaments);
  return { root, qrCanvas };
}

/**
 * @brief Construit la carte minimal-atelier (coton chaud, fusain, chien, calin, papillons, fleurs).
 * @param {{ prenom: string, texte: string, signature?: string }} card Donnees validees.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildMinimalAtelierCard(card) {
  const root = el('div', 'sc-card vip-card vip-card--minimal-atelier');
  const slab = el('span', 'vip-slab');
  slab.setAttribute('aria-hidden', 'true');

  const surface = el('div', 'vip-surface');
  const inner = el('div', 'vip-inner vip-inner--atelier');
  const title = el('h2', 'vip-title vip-title--atelier', card.prenom);
  title.id = 'card-name';

  const msg = el('div', 'vip-msg vip-msg--atelier');
  appendBodyText(msg, card.texte);

  const { foot, qrCanvas } = buildVipFooter(card);
  inner.append(title, msg, foot);
  surface.appendChild(inner);

  const ornaments = el('div', 'vip-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  ornaments.append(
    stickerImg('hug-plush.webp', 'vip-sticker vip-pos-hug'),
    stickerImg('puppy.webp', 'vip-sticker vip-pos-puppy'),
    stickerImg('bf-watercolor.webp', 'vip-sticker vip-pos-bf-water'),
    stickerImg('wildflowers.webp', 'vip-sticker vip-pos-flowers')
  );

  root.append(slab, surface, ornaments);
  return { root, qrCanvas };
}

/**
 * @brief Construit la carte mode-africaine (rouge & or, couture africaine & coiffure).
 * @param {{ prenom: string, texte: string, signature?: string }} card Donnees validees.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildModeAfricaineCard(card) {
  const root = el('div', 'sc-card vip-card vip-card--mode-africaine');
  const slab = el('span', 'vip-slab');
  slab.setAttribute('aria-hidden', 'true');

  const surface = el('div', 'vip-surface');
  const inner = el('div', 'vip-inner vip-inner--wax');
  const title = el('h2', 'vip-title vip-title--wax', card.prenom);
  title.id = 'card-name';

  const msg = el('div', 'vip-msg vip-msg--wax');
  appendBodyText(msg, card.texte);

  const { foot, qrCanvas } = buildVipFooter(card);
  inner.append(title, msg, foot);
  surface.appendChild(inner);

  const ornaments = el('div', 'vip-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  ornaments.append(
    stickerImg('bow-crimson.webp', 'vip-sticker vip-pos-wax-bow'),
    stickerImg('dress-form.webp', 'vip-sticker vip-pos-wax-form'),
    stickerImg('scissors-gold.webp', 'vip-sticker vip-pos-wax-scissors'),
    stickerImg('headwrap-red.webp', 'vip-sticker vip-pos-wax-wrap'),
    stickerImg('hoops-comb.webp', 'vip-sticker vip-pos-wax-hoops'),
    stickerImg('spool-tape.webp', 'vip-sticker vip-pos-wax-spool')
  );

  root.append(slab, surface, ornaments);
  return { root, qrCanvas };
}

/**
 * @brief Construit la carte bleu-multivers (bleu doux, duo anime cozy & etoiles).
 * @param {{ prenom: string, texte: string, signature?: string }} card Donnees validees.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildBleuMultiversCard(card) {
  const root = el('div', 'sc-card vip-card vip-card--bleu-multivers');
  const slab = el('span', 'vip-slab');
  slab.setAttribute('aria-hidden', 'true');

  const surface = el('div', 'vip-surface');
  const inner = el('div', 'vip-inner vip-inner--bleu');
  const title = el('h2', 'vip-title vip-title--bleu', card.prenom);
  title.id = 'card-name';

  const msg = el('div', 'vip-msg vip-msg--bleu');
  appendBodyText(msg, card.texte);

  const { foot, qrCanvas } = buildVipFooter(card);
  inner.append(title, msg, foot);
  surface.appendChild(inner);

  const ornaments = el('div', 'vip-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  ornaments.append(
    stickerImg('bow-sky.webp', 'vip-sticker vip-pos-bleu-bow'),
    buildFoldedButterfly('bf-sapphire', 'vip-pos-bleu-bf'),
    stickerImg('duo-cozy.webp', 'vip-sticker vip-pos-bleu-duo'),
    stickerImg('heart-galaxy.webp', 'vip-sticker vip-pos-bleu-heart')
  );

  root.append(slab, surface, ornaments);
  return { root, qrCanvas };
}

/**
 * @brief Construit la carte byuna-violet (violet royal & or champagne, papillon 3D, couronne, cadeau, chaton).
 * @param {{ prenom: string, texte: string, signature?: string }} card Donnees validees.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildByunaVioletCard(card) {
  const root = el('div', 'sc-card vip-card vip-card--byuna-violet');
  const slab = el('span', 'vip-slab');
  slab.setAttribute('aria-hidden', 'true');

  const surface = el('div', 'vip-surface');
  const inner = el('div', 'vip-inner vip-inner--royal');
  const title = el('h2', 'vip-title vip-title--royal', card.prenom);
  title.id = 'card-name';

  const msg = el('div', 'vip-msg vip-msg--royal');
  appendBodyText(msg, card.texte);

  const { foot, qrCanvas } = buildVipFooter(card);
  inner.append(title, msg, foot);
  surface.appendChild(inner);

  const ornaments = el('div', 'vip-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  ornaments.append(
    stickerImg('bow-amethyst.webp', 'vip-sticker vip-pos-royal-bow'),
    buildFoldedButterfly('bf-amethyst', 'vip-pos-royal-bf'),
    stickerImg('crown-cushion.webp', 'vip-sticker vip-pos-royal-crown'),
    stickerImg('gift-lavender.webp', 'vip-sticker vip-pos-royal-gift'),
    stickerImg('kitten-lavender.webp', 'vip-sticker vip-pos-royal-kitten')
  );

  root.append(slab, surface, ornaments);
  return { root, qrCanvas };
}

/**
 * @brief Construit la carte privee nuit-enneigee (chalet sous la neige reelle + stickers).
 * @param {{ prenom: string, texte: string, signature?: string }} card Donnees validees.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildNuitEnneigeeCard(card) {
  const root = el('div', 'sc-card vip-card vip-card--nuit-enneigee');
  const slab = el('span', 'vip-slab');
  slab.setAttribute('aria-hidden', 'true');

  const surface = el('div', 'vip-surface');
  const photo = stickerImg('winter-cabin.webp', 'vip-snow-bg');
  const scrim = el('span', 'vip-snow-scrim');
  scrim.setAttribute('aria-hidden', 'true');

  const snowLayer = el('div', 'vip-snow-layer');
  snowLayer.setAttribute('aria-hidden', 'true');
  for (let i = 1; i <= 18; i += 1) {
    snowLayer.appendChild(el('span', `vip-snow-flake vip-snow-flake--${i}`));
  }

  const inner = el('div', 'vip-inner vip-inner--snow');
  const titleText = card.prenom?.trim() ? card.prenom.trim() : 'Joyeux Noël';
  const title = el('h2', 'vip-title vip-title--snow', titleText);
  title.id = 'card-name';

  const msg = el('div', 'vip-msg vip-msg--snow');
  appendBodyText(msg, card.texte);

  const { foot, qrCanvas } = buildVipFooter(card);
  inner.append(title, msg, foot);
  surface.append(photo, scrim, snowLayer, inner);

  const ornaments = el('div', 'vip-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  ornaments.append(
    stickerImg('bow-sky.webp', 'vip-sticker vip-pos-snow-bow'),
    stickerImg('pine-gold.webp', 'vip-sticker vip-pos-snow-pine'),
    stickerImg('cocoa-mug.webp', 'vip-sticker vip-pos-snow-cocoa')
  );

  root.append(slab, surface, ornaments);
  return { root, qrCanvas };
}

const VIP_BUILDERS = {
  papillon: buildPapillonCard,
  'rose-velours': buildRoseVeloursCard,
  'minimal-atelier': buildMinimalAtelierCard,
  'mode-africaine': buildModeAfricaineCard,
  'bleu-multivers': buildBleuMultiversCard,
  'byuna-violet': buildByunaVioletCard,
  'nuit-enneigee': buildNuitEnneigeeCard,
};

/**
 * @brief Rend la carte VIP selectionnee dans #collector-card (DOM pur sans innerHTML).
 * @param {HTMLElement} cardEl Element hote (#collector-card).
 * @param {{ prenom: string, couleur: string, type: 'public'|'special', texte: string, signature?: string }} card Donnees validees.
 * @param {'papillon'|'rose-velours'|'minimal-atelier'} styleId Identifiant de style VIP.
 * @return {HTMLCanvasElement} Element canvas pret pour le QR code.
 */
export function renderVipTemplate(cardEl, card, styleId) {
  const builder = Object.hasOwn(VIP_BUILDERS, styleId) ? VIP_BUILDERS[styleId] : buildPapillonCard;
  const { root, qrCanvas } = builder(card);

  cardEl.dataset.cardType = card.type;
  cardEl.dataset.template = styleId;
  cardEl.dataset.vip = 'true';

  const stageEl = cardEl.closest('.tilt-stage');
  stageEl?.classList.add('tilt-stage--vip');

  const sheen = el('div', 'tilt-sheen');
  sheen.setAttribute('aria-hidden', 'true');
  cardEl.replaceChildren(root, sheen);
  return qrCanvas;
}
