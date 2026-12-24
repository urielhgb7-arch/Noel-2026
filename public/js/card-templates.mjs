/**
 * @file card-templates.mjs
 * @brief Construction DOM pure (zero innerHTML) des 4 modeles de cartes collectors 9:16
 * inspires de RGPH (Passeport, Bento Tactile, Bento Grid Chic, Attestation Numerotee).
 */

import { chooseReadableInk, contrastRatio, safeHexColor } from './crypto.mjs';

export const COLLECTOR_TEMPLATES = [
  { id: 'p1', label: 'Passeport' },
  { id: 'p2', label: 'Bento' },
  { id: 'p3', label: 'Affiche' },
  { id: 'p4', label: 'Attestation' },
];

const DEFAULT_PUBLIC_BANDEAU =
  'Joyeux Noël 2026 · Minuit à l\'Abri · Paix, chaleur et lumière pour 2027';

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
  const toHex = (arr) => `#${arr.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  const mix = (a, b, w) => [a[0] * w + b[0] * (1 - w), a[1] * w + b[1] * (1 - w), a[2] * w + b[2] * (1 - w)];

  const lip = toHex(mix(rgb, [9, 16, 29], 0.56));
  const tintBg = toHex(mix(rgb, [246, 239, 226], 0.14));

  let safeRgb = rgb;
  let accentSafe = accent;
  for (let i = 0; i < 24; i += 1) {
    accentSafe = toHex(safeRgb);
    if (contrastRatio(accentSafe, '#F6EFE2') >= 4.7 && contrastRatio(accentSafe, '#ECE2CE') >= 4.5) break;
    safeRgb = mix([14, 23, 40], safeRgb, 0.16);
  }
  return {
    accent,
    accentInk,
    accentSafe,
    lip,
    tintBg,
    paper: '#F6EFE2',
    sub: '#ECE2CE',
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
 * @brief Cree le bloc canvas QR code partage avec legende.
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
 * @brief Construit une frise ou grille de 26 marqueurs lumineux (signature RGPH).
 * @param {string} className Classe du conteneur.
 * @return {HTMLElement} Conteneur peuple de 26 elements <i>.
 */
function buildBar26(className) {
  const row = el('div', className);
  row.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 26; i += 1) {
    const cell = document.createElement('i');
    if (i % 5 === 0) cell.className = 'on';
    else if (i % 2 === 0) cell.className = 'mid';
    row.appendChild(cell);
  }
  return row;
}

/**
 * @brief Construit le modele P1 : Passeport d'Hiver (tranche, 26, tampon -7deg, talon).
 * @param {object} ctx Contexte de rendu prepare.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildP1Passport(ctx) {
  const root = el('div', 'sc-card sc-p1');
  const spine = el('div', 'sc-p1-spine');
  spine.append(el('span', 'sc-p1-spine-dot'), el('span', 'sc-p1-spine-txt', 'MINUIT · 2026'), el('span', 'sc-p1-spine-dot'));

  const main = el('div', 'sc-p1-main');
  const upper = el('div', 'sc-p1-upper');
  const top = el('div', 'sc-p1-top');
  const docRow = el('div', 'sc-p1-emblem-row');
  const mark = el('span', 'sc-p1-mark');
  mark.appendChild(document.createElement('i'));
  docRow.append(mark, el('span', 'sc-p1-doc', ctx.headings.badge));
  top.append(docRow, el('span', 'sc-p1-pill', '25 DÉC'));

  const hero = el('div', 'sc-p1-hero');
  const lockup = el('div', 'sc-p1-lockup');
  lockup.append(el('span', 'sc-p1-num', '26'), el('span', 'sc-p1-den', '/27'));
  const stamp = el('div', 'sc-p1-stamp');
  stamp.append(el('span', 'sc-p1-st-top', 'ARCHE'), el('span', 'sc-p1-st-mid', 'NOËL'), el('span', 'sc-p1-st-bot', '2026'));
  hero.append(lockup, stamp);

  const title = el('h2', 'sc-p1-headline', ctx.headings.title);
  title.id = 'card-name';
  const msg = el('div', 'sc-msg');
  appendMessageParagraphs(msg, ctx.card.texte);

  const tallyWrap = el('div', 'sc-p1-tally-wrap');
  const tally = el('div', 'sc-p1-tally');
  for (let i = 0; i < 5; i += 1) {
    const s = document.createElement('span');
    if (i < (ctx.card.type === 'special' ? 5 : 4)) s.className = 'on';
    tally.appendChild(s);
  }
  tallyWrap.appendChild(tally);
  upper.append(top, hero, el('p', 'sc-eyebrow', ctx.headings.greeting), title, msg, tallyWrap);

  const perf = el('div', 'sc-p1-perf');
  perf.appendChild(el('div', 'sc-p1-perf-line'));

  const stub = el('div', 'sc-p1-stub');
  const stubGrid = el('div', 'sc-p1-stub-grid');
  const civic = el('div', 'sc-p1-civic');
  civic.append(
    el('div', 'sc-tk', 'MINUIT À L\'ABRI'),
    el('div', 'sc-p1-civic-big', ctx.signature),
    el('div', 'sc-p1-civic-sub', ctx.card.type === 'special' ? 'ÉDITION PRIVÉE' : 'ÉDITION OUVERTE')
  );
  const { wrap: qrWrap, canvas: qrCanvas } = buildQrWrap('sc-qr-wrap--compact');
  stubGrid.append(civic, qrWrap);
  stub.appendChild(stubGrid);
  const marquee = buildMarqueeEl(ctx.marqueeText);
  if (marquee) stub.appendChild(marquee);
  stub.appendChild(buildBar26('sc-p1-bar26'));

  main.append(upper, perf, stub);
  root.append(spine, main);
  return { root, qrCanvas };
}

/**
 * @brief Construit le modele P2 : Bento Tactile (tuiles en relief keycaps).
 * @param {object} ctx Contexte de rendu prepare.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildP2Bento(ctx) {
  const root = el('div', 'sc-card sc-p2');
  const head = el('div', 'sc-p2-head');
  const brand = el('div', 'sc-p2-brand');
  brand.append(el('span', 'sc-p2-logo', '26'), el('span', 'sc-p2-btxt', 'Minuit à l\'Abri'));
  head.append(brand, el('span', 'sc-p2-keycap', ctx.headings.badge));

  const hero = el('div', 'sc-p2-tile sc-p2-hero');
  const htop = el('div', 'sc-p2-htop');
  htop.append(el('span', 'sc-p2-hlbl', ctx.headings.greeting), el('span', 'sc-p2-lvl', '25 DÉC'));
  const title = el('h2', 'sc-p2-score', ctx.headings.title);
  title.id = 'card-name';
  const keys = el('div', 'sc-p2-keys');
  for (let i = 0; i < 5; i += 1) {
    const k = document.createElement('span');
    if (i < (ctx.card.type === 'special' ? 5 : 4)) k.className = 'on';
    keys.appendChild(k);
  }
  hero.append(htop, title, keys);

  const msgTile = el('div', 'sc-p2-tile sc-p2-msg');
  appendMessageParagraphs(msgTile, ctx.card.texte);

  const mid = el('div', 'sc-p2-mid');
  const fmt = el('div', 'sc-p2-tile sc-p2-fmt');
  fmt.append(el('div', 'sc-tk', 'SIGNATURE'), el('div', 'sc-p2-fmt-v', ctx.signature), el('div', 'sc-p2-fmt-s', ctx.palette.accent));
  const meta = el('div', 'sc-p2-tile sc-p2-meta');
  const { wrap: qrWrap, canvas: qrCanvas } = buildQrWrap('sc-qr-wrap--compact');
  meta.appendChild(qrWrap);
  mid.append(fmt, meta);

  root.append(head, hero, msgTile, mid);
  const marquee = buildMarqueeEl(ctx.marqueeText);
  if (marquee) {
    marquee.classList.add('sc-p2-band');
    root.appendChild(marquee);
  }
  return { root, qrCanvas };
}

/**
 * @brief Construit le modele P3 : Bento Grid Chic (grille editoriale aeree + barres lumineuses).
 * @param {object} ctx Contexte de rendu prepare.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildP3Chic(ctx) {
  const root = el('div', 'sc-card sc-p3');
  const head = el('div', 'sc-p3-head');
  const brand = el('div', 'sc-p3-brand');
  const txt = document.createElement('div');
  txt.append(el('div', 'sc-p3-title', 'Minuit à l\'Abri'), el('div', 'sc-p3-sub', '25 DÉCEMBRE 2026'));
  brand.append(el('div', 'sc-p3-badge', '26'), txt);
  head.append(brand, el('span', 'sc-p3-pill', ctx.headings.badge));

  const row1 = el('div', 'sc-p3-row1');
  const big1 = el('div', 'sc-p3-big score');
  const title = el('h2', 'sc-p3-num', ctx.headings.title);
  title.id = 'card-name';
  const bars = el('div', 'sc-p3-bars');
  for (let i = 0; i < 5; i += 1) {
    const b = document.createElement('span');
    if (i < (ctx.card.type === 'special' ? 5 : 4)) b.className = 'on';
    bars.appendChild(b);
  }
  big1.append(el('div', 'sc-tk', ctx.headings.greeting), title, bars);

  const big2 = el('div', 'sc-p3-big civic');
  big2.append(
    el('div', 'sc-tk', 'ÉDITION'),
    el('div', 'sc-p3-cval', '2026'),
    el('div', 'sc-p3-csub', ctx.signature),
    el('div', 'sc-p3-cfoot', 'L\'ARCHE ÉTOILÉE')
  );
  row1.append(big1, big2);

  const lvl = el('div', 'sc-p3-lvl');
  const msg = el('div', 'sc-msg');
  appendMessageParagraphs(msg, ctx.card.texte);
  const seg = el('div', 'sc-seg5');
  for (let i = 0; i < 5; i += 1) {
    const s = document.createElement('span');
    if (i < (ctx.card.type === 'special' ? 5 : 4)) s.className = 'on';
    seg.appendChild(s);
  }
  lvl.append(msg, seg);

  const mat = el('div', 'sc-p3-mat');
  const { wrap: qrWrap, canvas: qrCanvas } = buildQrWrap('sc-qr-wrap--row');
  mat.appendChild(qrWrap);
  const marquee = buildMarqueeEl(ctx.marqueeText);
  if (marquee) mat.appendChild(marquee);
  else mat.appendChild(buildBar26('sc-grid26'));

  root.append(head, row1, lvl, mat);
  return { root, qrCanvas };
}

/**
 * @brief Construit le modele P4 : Attestation Numerotee (cadre fin, sceau, frise hivernale).
 * @param {object} ctx Contexte de rendu prepare.
 * @return {{ root: HTMLElement, qrCanvas: HTMLCanvasElement }}
 */
function buildP4Attestation(ctx) {
  const root = el('div', 'sc-card sc-p4');
  const frame = el('div', 'sc-p4-frame');

  const head = el('div', 'sc-p4-head');
  head.appendChild(el('span', 'sc-p4-serial', 'NOEL-2026'));
  const sealGrp = el('div', 'sc-p4-seal-grp');
  sealGrp.append(el('span', 'sc-p4-btag', 'MINUIT À L\'ABRI'), el('span', 'sc-p4-seal'));
  head.appendChild(sealGrp);

  const band = el('div', 'sc-p4-band');
  band.append(el('span', '', ctx.headings.badge.toUpperCase()), el('span', '', '25 DÉCEMBRE 2026'));

  const stage = el('div', 'sc-p4-stage');
  const lockup = el('div', 'sc-p4-lockup');
  lockup.append(el('span', 'sc-p4-num', '26'), el('span', 'sc-p4-den', '✦'));
  const title = el('h2', 'sc-p4-lvl', ctx.headings.title);
  title.id = 'card-name';
  const msg = el('div', 'sc-msg sc-msg--center');
  appendMessageParagraphs(msg, ctx.card.texte);
  stage.append(el('p', 'sc-eyebrow', ctx.headings.greeting), lockup, title, msg);

  const cols = el('div', 'sc-p4-cols');
  const c1 = el('div', 'sc-p4-mcol');
  c1.append(el('span', 'sc-p4-mk', 'SIGNATURE'), el('span', 'sc-p4-mv', ctx.signature));
  const { wrap: qrWrap, canvas: qrCanvas } = buildQrWrap('sc-qr-wrap--compact');
  cols.append(c1, qrWrap);

  const footer = el('div', 'sc-p4-footer');
  const marquee = buildMarqueeEl(ctx.marqueeText);
  if (marquee) footer.appendChild(marquee);
  footer.appendChild(buildBar26('sc-p4-frieze'));

  frame.append(head, band, stage, cols, footer);
  root.appendChild(frame);
  return { root, qrCanvas };
}

/**
 * @brief Peuple la carte collector 9:16 selon le modele choisi (p1..p4) sans innerHTML.
 * @param {HTMLElement} cardEl Element hote de la carte (#collector-card).
 * @param {{ prenom: string, couleur: string, type: 'public'|'special', texte: string, signature?: string, bandeau?: string }} card Donnees validees.
 * @param {'p1'|'p2'|'p3'|'p4'} templateId Identifiant du modele collector.
 * @return {HTMLCanvasElement} Element canvas pret a recevoir le QR code.
 */
export function renderCollectorTemplate(cardEl, card, templateId = 'p1') {
  const palette = computeCollectorPalette(card.couleur);
  cardEl.style.setProperty('--sc-accent', palette.accent);
  cardEl.style.setProperty('--sc-accent-ink', palette.accentInk);
  cardEl.style.setProperty('--sc-accent-safe', palette.accentSafe);
  cardEl.style.setProperty('--sc-lip', palette.lip);
  cardEl.style.setProperty('--sc-tint', palette.tintBg);
  cardEl.dataset.cardType = card.type;
  cardEl.dataset.template = templateId;

  const ctx = {
    card,
    palette,
    headings: resolveCardHeadings(card),
    marqueeText: resolveMarqueeText(card),
    signature: card.signature ?? '25 décembre 2026',
  };

  const builders = { p1: buildP1Passport, p2: buildP2Bento, p3: buildP3Chic, p4: buildP4Attestation };
  const build = builders[templateId] ?? buildP1Passport;
  const { root, qrCanvas } = build(ctx);

  const sheen = el('div', 'tilt-sheen');
  sheen.setAttribute('aria-hidden', 'true');
  cardEl.replaceChildren(root, sheen);
  return qrCanvas;
}
