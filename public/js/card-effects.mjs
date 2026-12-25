/**
 * @file card-effects.mjs
 * @brief Effet interactif magique au clic sur chaque carte VIP :
 * envolee de papillons violets, ballons coeurs/noeuds roses ou papillons aquarelle.
 */

import { PUBLIC_BURST_SETS } from './public-styles.mjs';

const BURST_LIFETIME_MS = 1850;
const PARTICLE_COUNT = 10;

const VIP_BURST_SETS = {
  papillon: [
    { src: '/assets/vip/bf-crystal.webp', size: 36 },
    { src: '/assets/vip/bf-hearts.webp', size: 38 },
    { src: '/assets/vip/bf-mini.webp', size: 28 },
  ],
  'rose-velours': [
    { src: '/assets/vip/heart-balloon.webp', size: 36 },
    { src: '/assets/vip/bow-pink.webp', size: 28 },
    { src: '/assets/vip/bf-pink.webp', size: 32 },
  ],
  'minimal-atelier': [
    { src: '/assets/vip/bf-watercolor.webp', size: 34 },
    { src: '/assets/vip/wildflowers.webp', size: 28 },
    { color: '#C26A5A', size: 12 },
    { color: '#6B8471', size: 11 },
    { color: '#C89F62', size: 11 },
  ],
  'mode-africaine': [
    { src: '/assets/vip/bow-crimson.webp', size: 34 },
    { src: '/assets/vip/scissors-gold.webp', size: 30 },
    { src: '/assets/vip/headwrap-red.webp', size: 30 },
    { color: '#C4923A', size: 12 },
    { color: '#8F1627', size: 11 },
  ],
  'bleu-multivers': [
    { src: '/assets/vip/heart-galaxy.webp', size: 34 },
    { src: '/assets/vip/bf-sapphire.webp', size: 36 },
    { src: '/assets/vip/bow-sky.webp', size: 30 },
    { color: '#6FA8EE', size: 11 },
    { color: '#E8F2FF', size: 10 },
  ],
  'byuna-violet': [
    { src: '/assets/vip/bf-amethyst.webp', size: 36 },
    { src: '/assets/vip/bow-amethyst.webp', size: 32 },
    { src: '/assets/vip/crown-cushion.webp', size: 30 },
    { color: '#C89B4B', size: 11 },
    { color: '#8E62C4', size: 12 },
  ],
  'nuit-enneigee': [
    { src: '/assets/vip/bow-sky.webp', size: 32 },
    { src: '/assets/vip/pine-gold.webp', size: 28 },
    { src: '/assets/vip/cocoa-mug.webp', size: 26 },
    { color: '#FFFFFF', size: 12 },
    { color: '#CFE7FF', size: 10 },
    { color: '#FFE59E', size: 9 },
  ],
};

const CLASSIC_BURST_SETS = {
  rouge: [
    { src: '/assets/vip/bow-crimson.webp', size: 34 },
    { src: '/assets/vip/pine-gold.webp', size: 30 },
    { src: '/assets/vip/rose.webp', size: 28 },
    { color: '#E8BE6A', size: 12 },
    { color: '#C92434', size: 10 },
  ],
  neige: [
    { src: '/assets/vip/bow-sky.webp', size: 34 },
    { src: '/assets/vip/cocoa-mug.webp', size: 30 },
    { color: '#B7DCF8', size: 12 },
    { color: '#FFFFFF', size: 10 },
    { color: '#9E1B24', size: 9 },
  ],
  nuit: [
    { src: '/assets/vip/heart-galaxy.webp', size: 34 },
    { src: '/assets/vip/bf-sapphire.webp', size: 36 },
    { src: '/assets/vip/compass-gold.webp', size: 28 },
    { color: '#F3CE7B', size: 11 },
    { color: '#7FB2E8', size: 10 },
  ],
};

const BURST_SETS = {
  ...VIP_BURST_SETS,
  ...PUBLIC_BURST_SETS,
  ...CLASSIC_BURST_SETS,
};

/**
 * @brief Lance une gerbe de particules adaptee au style VIP depuis un point ecran.
 * @param {number} originX Abscisse client d'origine.
 * @param {number} originY Ordonnee client d'origine.
 * @param {string} styleId Style actif (papillon, rose-velours, minimal-atelier).
 * @return {void}
 */
export function triggerCardBurst(originX, originY, styleId) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const set = Object.hasOwn(BURST_SETS, styleId) ? BURST_SETS[styleId] : null;
  if (reduced || !set) return;

  const layer = document.createElement('div');
  layer.className = 'vip-burst-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);

  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    const spec = set[i % set.length];
    const angle = (-Math.PI * 0.88) + (Math.PI * 0.76) * (i / (PARTICLE_COUNT - 1)) + (Math.random() - 0.5) * 0.25;
    const dist = 70 + Math.random() * 125;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - (styleId === 'rose-velours' ? 55 : 28);
    const rot = (Math.random() - 0.5) * 58;
    const delay = Math.round(Math.random() * 130);

    let node;
    if (spec.src) {
      node = document.createElement('img');
      node.src = spec.src;
      node.alt = '';
      node.className = 'vip-burst-item vip-burst-img';
      node.style.width = `${spec.size}px`;
    } else {
      node = document.createElement('span');
      node.className = 'vip-burst-item vip-burst-dot';
      node.style.width = `${spec.size}px`;
      node.style.height = `${spec.size}px`;
      node.style.background = spec.color;
    }

    node.style.left = `${originX}px`;
    node.style.top = `${originY}px`;
    node.style.setProperty('--dx', `${dx.toFixed(1)}px`);
    node.style.setProperty('--dy', `${dy.toFixed(1)}px`);
    node.style.setProperty('--rot', `${rot.toFixed(1)}deg`);
    node.style.animationDelay = `${delay}ms`;
    layer.appendChild(node);
  }

  window.setTimeout(() => {
    layer.remove();
  }, BURST_LIFETIME_MS);
}

/**
 * @brief Attache le declenchement de l'animation magique au clic direct sur la carte.
 * @param {HTMLElement} cardEl Element .collector-card.
 * @param {() => string} getActiveStyle Retourne l'identifiant de style courant.
 * @return {() => void} Fonction de nettoyage.
 */
export function attachCardBurstEffect(cardEl, getActiveStyle) {
  const onClick = (ev) => {
    const style = getActiveStyle();
    if (!Object.hasOwn(BURST_SETS, style)) return;
    const rect = cardEl.getBoundingClientRect();
    const x = ev.clientX > 0 ? ev.clientX : rect.left + rect.width / 2;
    const y = ev.clientY > 0 ? ev.clientY : rect.top + rect.height / 2;
    triggerCardBurst(x, y, style);
  };

  cardEl.addEventListener('click', onClick);
  return () => cardEl.removeEventListener('click', onClick);
}
