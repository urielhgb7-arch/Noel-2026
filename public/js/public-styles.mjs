/**
 * @file public-styles.mjs
 * @brief 3 styles publics supplementaires avec vrais stickers WebP (soleil, azur, envolee),
 * 3 messages amicaux/droles interchangeables et sets de particules au clic.
 */

export const PUBLIC_EXTRA_TEMPLATES = [
  { id: 'soleil', label: "Soleil d'Or" },
  { id: 'azur', label: 'Azur & Cuir' },
  { id: 'envolee', label: 'Volée de Papillons' },
];

export const PUBLIC_MESSAGES = [
  {
    styleId: 'rouge',
    label: 'Festin & vibes',
    texte:
      "Joyeux Noël à toi !\n\nPas besoin de gros manteau ici, l'harmattan est sec et il fait encore doux dehors. Aujourd'hui l'essentiel c'est une assiette bien remplie, la musique à fond et de bons moments avec ceux qui comptent. Passe une super fête !",
  },
  {
    styleId: 'neige',
    label: 'Neige imaginée',
    texte:
      "Joyeux Noël !\n\nEntre nous, la seule neige que tu verras aujourd'hui, c'est celle sur cette carte. Dehors c'est plutôt air sec et poussière fine d'harmattan (pense au baume à lèvres). Mais le cœur y est : excellente fête à toi et aux tiens !",
  },
  {
    styleId: 'nuit',
    label: 'Veillée tranquille',
    texte:
      "Une douce fête de Noël.\n\nSous un ciel clair de saison sèche, je t'envoie une pensée calme et sincère. Merci pour les échanges et les rires de cette année. Que 2027 arrive avec de la paix, de la réussite et de très beaux souvenirs.",
  },
  {
    styleId: 'soleil',
    label: 'Matin doré',
    texte:
      "Joyeux matin de Noël !\n\nLe soleil brille déjà, le vent est sec et léger : parfait pour profiter d'une vraie belle journée sans grelotter. Je te souhaite du bonheur simple, la santé et l'énergie de réussir tout ce que tu prépares.",
  },
  {
    styleId: 'azur',
    label: 'Humour 100k',
    texte:
      "Joyeux Noël mon ami(e) !\n\nJe n'avais pas le budget de 100 000 dollars pour t'offrir tout le menu de fête, donc je t'envoie cette carte collector à la place. Elle brille, elle ne sèche pas avec l'harmattan et elle prend zéro place. Bonne journée !",
  },
  {
    styleId: 'envolee',
    label: 'Court & vrai',
    texte:
      "Joyeux Noël !\n\nPas de long discours aujourd'hui : la paix, la santé, un vrai beau sourire, de l'argent (beaucoup) et zéro stress inutile. Reste lumineux(se) pour toute la suite, bonne fête !",
  },
];

/**
 * @brief Retourne l'index du message public associe a un style donne (ou 0).
 * @param {string} styleId Identifiant de style public.
 * @return {number} Index valide dans PUBLIC_MESSAGES.
 */
export function getPublicMessageIndexForStyle(styleId) {
  const idx = PUBLIC_MESSAGES.findIndex((m) => m.styleId === styleId);
  return idx >= 0 ? idx : 0;
}

export const PUBLIC_BURST_SETS = {
  soleil: [
    { src: '/assets/vip/sun-morning.webp', size: 34 },
    { src: '/assets/vip/pine-gold.webp', size: 30 },
    { color: '#E8BE6A', size: 12 },
    { color: '#A6222E', size: 10 },
  ],
  azur: [
    { src: '/assets/vip/compass-gold.webp', size: 32 },
    { color: '#E8BE6A', size: 12 },
    { color: '#7FB2E8', size: 11 },
    { color: '#DCE9F8', size: 10 },
  ],
  envolee: [
    { src: '/assets/vip/bf-pastel.webp', size: 38 },
    { src: '/assets/vip/bf-crystal.webp', size: 30 },
    { color: '#E8BE6A', size: 10 },
    { color: '#C5B0EC', size: 11 },
  ],
};

const EXTRA_IDS = new Set(PUBLIC_EXTRA_TEMPLATES.map((t) => t.id));

/**
 * @brief Indique si un style fait partie des 3 nouveaux modeles publics illustres.
 * @param {string|undefined|null} style Identifiant candidat.
 * @return {boolean} True si gere par ce module.
 */
export function isPublicExtraStyle(style) {
  return typeof style === 'string' && EXTRA_IDS.has(style);
}

/**
 * @brief Cree un element DOM avec classe et texte sur (zero innerHTML).
 * @param {string} tag Nom de balise.
 * @param {string} className Classes CSS.
 * @param {string} [text] Texte optionnel.
 * @return {HTMLElement}
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * @brief Cree une image sticker decorative WebP.
 * @param {string} fileName Nom de fichier dans /assets/vip/.
 * @param {string} className Classe CSS.
 * @return {HTMLImageElement}
 */
function sticker(fileName, className) {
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
 * @brief Assemble un papillon 3D plie avec deux ailes WebP.
 * @param {string} posClass Classe de position.
 * @return {HTMLElement}
 */
function buildPastelButterfly3d(posClass) {
  const wrap = el('span', `vip-bf3d ${posClass}`);
  wrap.setAttribute('aria-hidden', 'true');

  const shadow = el('span', 'vip-bf3d-shadow');
  shadow.append(
    sticker('bf-pastel-l.webp', 'vip-bf3d-half vip-bf3d-half--l'),
    sticker('bf-pastel-r.webp', 'vip-bf3d-half vip-bf3d-half--r')
  );
  const wings = el('span', 'vip-bf3d-wings');
  wings.append(
    sticker('bf-pastel-l.webp', 'vip-bf3d-half vip-bf3d-half--l vip-bf3d-wing--l'),
    sticker('bf-pastel-r.webp', 'vip-bf3d-half vip-bf3d-half--r vip-bf3d-wing--r')
  );
  wrap.append(shadow, wings);
  return wrap;
}

/**
 * @brief Peuple le texte de la carte sans innerHTML.
 * @param {HTMLElement} box Conteneur cible.
 * @param {string} text Texte source.
 * @return {void}
 */
function appendParagraphs(box, text) {
  const paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  for (const para of paras) {
    const p = document.createElement('p');
    const lines = para.split('\n');
    lines.forEach((line, idx) => {
      if (idx > 0) p.appendChild(document.createElement('br'));
      p.appendChild(document.createTextNode(line));
    });
    box.appendChild(p);
  }
}

/**
 * @brief Rend l'un des 3 nouveaux modeles publics dans #collector-card.
 * @param {HTMLElement} cardEl Element hote.
 * @param {{ prenom: string, type: 'public'|'special', texte: string, signature?: string }} card Donnees de carte.
 * @param {'soleil'|'azur'|'envolee'} styleId Modele public choisi.
 * @return {HTMLCanvasElement} Canvas QR code pret.
 */
export function renderPublicExtraTemplate(cardEl, card, styleId) {
  const root = el('div', `sc-card pub-card pub-card--${styleId}`);
  const slab = el('span', 'vip-slab');
  slab.setAttribute('aria-hidden', 'true');

  const surface = el('div', 'vip-surface');
  const inner = el('div', `vip-inner pub-inner--${styleId}`);

  const titleText = card.prenom?.trim() ? card.prenom.trim() : 'Joyeux Noël';
  const title = el('h2', `vip-title pub-title--${styleId}`, titleText);
  title.id = 'card-name';

  const msg = el('div', `vip-msg pub-msg--${styleId}`);
  appendParagraphs(msg, card.texte);

  const foot = el('div', 'vip-foot');
  const sig = el('span', 'vip-sig', card.signature?.trim() || 'Bon matin de Noël');
  const qrWrap = el('figure', 'vip-qr-wrap');
  const qrCanvas = document.createElement('canvas');
  qrCanvas.id = 'card-qr';
  qrCanvas.className = 'vip-qr';
  qrCanvas.width = 168;
  qrCanvas.height = 168;
  qrCanvas.setAttribute('aria-label', 'QR code souvenir de cette carte');
  qrWrap.appendChild(qrCanvas);
  foot.append(sig, qrWrap);

  inner.append(title, msg, foot);
  surface.appendChild(inner);

  const ornaments = el('div', 'vip-ornaments');
  ornaments.setAttribute('aria-hidden', 'true');
  if (styleId === 'soleil') {
    ornaments.append(
      sticker('sun-morning.webp', 'vip-sticker pub-pos-sun'),
      sticker('pine-gold.webp', 'vip-sticker pub-pos-pine'),
      sticker('cocoa-mug.webp', 'vip-sticker pub-pos-cocoa')
    );
  } else if (styleId === 'azur') {
    ornaments.append(
      sticker('compass-gold.webp', 'vip-sticker pub-pos-compass'),
      sticker('scarf-winter.webp', 'vip-sticker pub-pos-scarf')
    );
  } else {
    ornaments.append(
      buildPastelButterfly3d('pub-pos-env-top'),
      sticker('bf-pastel.webp', 'vip-sticker pub-pos-env-mid'),
      sticker('bf-crystal.webp', 'vip-sticker pub-pos-env-bot')
    );
  }

  root.append(slab, surface, ornaments);

  cardEl.dataset.cardType = card.type;
  cardEl.dataset.template = styleId;
  cardEl.dataset.vip = 'true';
  cardEl.closest('.tilt-stage')?.classList.add('tilt-stage--vip');

  const sheen = el('div', 'tilt-sheen');
  sheen.setAttribute('aria-hidden', 'true');
  cardEl.replaceChildren(root, sheen);
  return qrCanvas;
}
