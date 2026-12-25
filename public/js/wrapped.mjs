/**
 * @file wrapped.mjs
 * @brief Controleur des chapitres style Spotify Wrapped pour l'ecran 3 :
 * generation sure des slides (DOM uniquement, zero innerHTML), barres de
 * progression animees 60 fps, pause/lecture, zones tactiles et clavier.
 */

import { isVipStyle } from './card-templates-vip.mjs';

const SLIDE_DURATION_MS = 6500;

/**
 * @brief Construit la liste des chapitres d'introduction avant la carte finale.
 * Utilise les slides personnalisees si fournies, sinon genere des slides adaptees.
 * @param {{ prenom: string, type: 'public'|'special', slides?: Array<{ etiquette: string, titre: string, texte: string }> }} card Donnees de carte validees.
 * @return {Array<{ etiquette: string, titre: string, texte: string }>} Liste de 1 a 4 chapitres.
 */
export function buildWrappedSlides(card) {
  if (Array.isArray(card.slides) && card.slides.length > 0) {
    return card.slides;
  }

  const name = typeof card.prenom === 'string' ? card.prenom.trim() : '';
  if (card.type === 'special' && name.length > 0) {
    return [
      {
        etiquette: 'Pour toi · 24 décembre 2026',
        titre: `${name}, minuit t'attend`,
        texte:
          'Une année de souvenirs partagés s\'achève ce soir. Prends un instant à l\'abri avant d\'ouvrir ta carte.',
      },
      {
        etiquette: 'Chapitre 2026 · Pour toi',
        titre: 'Une présence qui compte vraiment',
        texte:
          'Certaines personnes éclairent toute une année par leur simple fidélité. Voici un mot écrit avec soin pour toi.',
      },
    ];
  }

  if (name.length > 0) {
    return [
      {
        etiquette: '24 décembre 2026 · Minuit',
        titre: `Une année s'achève, ${name}`,
        texte:
          'La nuit d\'harmattan (absent) s\'éclaire doucement. Prends un instant à l\'abri avant d\'ouvrir ton mot de Noël.',
      },
      {
        etiquette: 'Pour 2027',
        titre: 'Chaleur, calme et belles lumières',
        texte:
          'Que cette nouvelle année garde près de toi la paix des soirs doux et des tables chaleureuses.',
      },
    ];
  }

  return [
    {
      etiquette: '24 décembre 2026 · Minuit',
      titre: 'Une année s\'achève, la nuit s\'éclaire',
      texte:
        'En cette nuit d\'harmattan (absent), la fenêtre reste allumée. Prends un instant à l\'abri avant d\'ouvrir la carte de fin d\'année.',
    },
    {
      etiquette: 'Pour 2027',
      titre: 'Chaleur, élan et belles tables partagées',
      texte:
        'Que cette nouvelle année t\'apporte du calme dans les journées rapides, de la joie simple et de vrais moments entourés.',
    },
  ];
}

/**
 * @brief Cree un noeud DOM de slide d'introduction Wrapped (sans innerHTML).
 * @param {{ etiquette: string, titre: string, texte: string }} slide Contenu du chapitre.
 * @param {number} index Position zero-indexee du chapitre.
 * @param {(delta: number) => void} onStep Rappel navigation (-1 ou +1).
 * @return {HTMLElement} Element de slide pret a inserer.
 */
function createStorySlideElement(slide, index, onStep) {
  const wrap = document.createElement('div');
  wrap.className = 'wrapped-slide wrapped-slide--story';
  wrap.dataset.state = index === 0 ? 'active' : 'after';
  wrap.dataset.slideIndex = String(index);

  const card = document.createElement('article');
  card.className = 'wrapped-story-card';
  card.setAttribute('aria-label', `${slide.etiquette} : ${slide.titre}`);

  const eyebrow = document.createElement('p');
  eyebrow.className = 'wrapped-story-eyebrow';
  eyebrow.textContent = slide.etiquette;

  const title = document.createElement('h2');
  title.className = 'wrapped-story-title';
  title.textContent = slide.titre;

  const rule = document.createElement('div');
  rule.className = 'wrapped-story-rule';
  rule.setAttribute('aria-hidden', 'true');

  const body = document.createElement('p');
  body.className = 'wrapped-story-text';
  body.textContent = slide.texte;

  const hint = document.createElement('p');
  hint.className = 'wrapped-story-hint';
  hint.textContent = 'Appuyer à gauche ou à droite pour naviguer';

  const prevZone = document.createElement('button');
  prevZone.type = 'button';
  prevZone.className = 'wrapped-tap-zone wrapped-tap-zone--prev';
  prevZone.setAttribute('aria-label', 'Chapitre précédent');
  prevZone.addEventListener('click', () => onStep(-1));

  const nextZone = document.createElement('button');
  nextZone.type = 'button';
  nextZone.className = 'wrapped-tap-zone wrapped-tap-zone--next';
  nextZone.setAttribute('aria-label', 'Chapitre suivant');
  nextZone.addEventListener('click', () => onStep(1));

  card.append(eyebrow, title, rule, body, hint, prevZone, nextZone);
  wrap.appendChild(card);
  return wrap;
}

/**
 * @brief Monte les indicateurs de chapitres Wrapped personnalises selon le style VIP.
 * @param {HTMLElement} progressEl Conteneur #wrapped-progress.
 * @param {string} styleId Style VIP actif (papillon, rose-velours, minimal-atelier).
 * @param {number} totalSlides Nombre total de slides (chapitres + carte finale).
 * @param {(idx: number) => void} onJump Navigation directe au chapitre.
 * @return {HTMLElement[]} Boutons indicateurs synchronisables.
 */
function mountVipProgressIndicators(progressEl, styleId, totalSlides, onJump) {
  progressEl.dataset.wrappedStyle = styleId;
  progressEl.removeAttribute('aria-hidden');
  const indicators = [];

  if (styleId === 'rose-velours') {
    const coinBtn = document.createElement('button');
    coinBtn.type = 'button';
    coinBtn.className = 'vip-coin-btn';
    coinBtn.setAttribute('aria-label', 'Lancer la pièce Pile ou Face');
    const coin = document.createElement('span');
    coin.className = 'vip-coin';
    coin.dataset.flipped = 'false';
    const front = document.createElement('span');
    front.className = 'vip-coin-face vip-coin-face--front';
    front.textContent = 'PILE';
    const back = document.createElement('span');
    back.className = 'vip-coin-face vip-coin-face--back';
    back.textContent = 'FACE';
    coin.append(front, back);
    coinBtn.appendChild(coin);
    coinBtn.addEventListener('click', () => {
      const next = coin.dataset.flipped === 'true' ? 0 : 1;
      onJump(Math.min(next, Math.max(0, totalSlides - 2)));
    });
    progressEl.appendChild(coinBtn);
    indicators.push(coin);
    return indicators;
  }

  if (styleId === 'bleu-multivers') {
    const duoIcons = ['/assets/vip/duo-cozy.webp', '/assets/vip/heart-galaxy.webp', '/assets/vip/bf-sapphire.webp'];
    for (let i = 0; i < totalSlides; i += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = i === 0 ? 'vip-nav-duo' : 'vip-nav-bf';
      btn.dataset.active = String(i === 0);
      btn.setAttribute('aria-label', i === totalSlides - 1 ? 'Ouvrir la carte' : `Chapitre ${i + 1}`);
      const img = document.createElement('img');
      img.src = duoIcons[i % duoIcons.length];
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      btn.appendChild(img);
      btn.addEventListener('click', () => onJump(i));
      progressEl.appendChild(btn);
      indicators.push(btn);
    }
    return indicators;
  }

  if (styleId === 'byuna-violet') {
    for (let i = 0; i < totalSlides; i += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vip-nav-brand';
      btn.dataset.active = String(i === 0);
      btn.setAttribute('aria-label', i === totalSlides - 1 ? 'Ouvrir la carte' : `Chapitre ${i + 1}`);
      const img = document.createElement('img');
      img.src = '/assets/vip/emblem-mark.svg';
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      btn.appendChild(img);
      btn.addEventListener('click', () => onJump(i));
      progressEl.appendChild(btn);
      indicators.push(btn);
    }
    return indicators;
  }

  if (styleId === 'mode-africaine') {
    const waxIcons = ['/assets/vip/headwrap-red.webp', '/assets/vip/scissors-gold.webp', '/assets/vip/dress-form.webp'];
    for (let i = 0; i < totalSlides; i += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vip-nav-bf';
      btn.dataset.active = String(i === 0);
      btn.setAttribute('aria-label', i === totalSlides - 1 ? 'Ouvrir la carte' : `Chapitre ${i + 1}`);
      const img = document.createElement('img');
      img.src = waxIcons[i % waxIcons.length];
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      btn.appendChild(img);
      btn.addEventListener('click', () => onJump(i));
      progressEl.appendChild(btn);
      indicators.push(btn);
    }
    return indicators;
  }

  const bfIcons = ['/assets/vip/bf-crystal.webp', '/assets/vip/bf-hearts.webp', '/assets/vip/bf-mini.webp'];
  for (let i = 0; i < totalSlides; i += 1) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.active = String(i === 0);
    btn.setAttribute('aria-label', i === totalSlides - 1 ? 'Ouvrir la carte' : `Chapitre ${i + 1}`);
    if (styleId === 'papillon') {
      btn.className = 'vip-nav-bf';
      const img = document.createElement('img');
      img.src = bfIcons[i % bfIcons.length];
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      btn.appendChild(img);
    } else {
      btn.className = 'vip-nav-circle';
      btn.textContent = i === totalSlides - 1 ? '✦' : String(i + 1);
    }
    btn.addEventListener('click', () => onJump(i));
    progressEl.appendChild(btn);
    indicators.push(btn);
  }
  return indicators;
}

/**
 * @brief Monte les chapitres d'intro et les segments de progression (ou indicateurs VIP) dans le DOM.
 * @param {HTMLElement} stageEl Conteneur de la scene Wrapped.
 * @param {HTMLElement} cardSlideEl Slide finale contenant la carte 3D.
 * @param {HTMLElement} progressEl Conteneur des barres de progression.
 * @param {Array<{ etiquette: string, titre: string, texte: string }>} storyData Chapitres.
 * @param {(delta: number) => void} onStep Rappel navigation.
 * @param {string|undefined} vipStyle Style VIP actif eventuel.
 * @param {(idx: number) => void} onJump Navigation directe.
 * @return {{ slides: HTMLElement[], segments: HTMLElement[], fills: HTMLElement[], gems: HTMLElement[], vipIndicators: HTMLElement[], vipStyle: string|null }}
 */
function mountWrappedElements(stageEl, cardSlideEl, progressEl, storyData, onStep, vipStyle, onJump) {
  const slides = [];
  const segments = [];
  const fills = [];
  const gems = [];
  progressEl.replaceChildren();

  storyData.forEach((story, idx) => {
    const el = createStorySlideElement(story, idx, onStep);
    stageEl.insertBefore(el, cardSlideEl);
    slides.push(el);
  });
  slides.push(cardSlideEl);

  if (vipStyle && isVipStyle(vipStyle)) {
    const vipIndicators = mountVipProgressIndicators(progressEl, vipStyle, slides.length, onJump);
    return { slides, segments, fills, gems, vipIndicators, vipStyle };
  }

  for (let i = 0; i < slides.length; i += 1) {
    if (i > 0) {
      const gem = document.createElement('span');
      gem.className = 'wrapped-step-gem';
      gem.setAttribute('aria-hidden', 'true');
      gem.dataset.lit = 'false';
      progressEl.appendChild(gem);
      gems.push(gem);
    }
    const seg = document.createElement('div');
    seg.className = 'wrapped-segment';
    seg.dataset.progressState = i === 0 ? 'active' : 'pending';
    const fill = document.createElement('div');
    fill.className = 'wrapped-segment-fill';
    seg.appendChild(fill);
    progressEl.appendChild(seg);
    segments.push(seg);
    fills.push(fill);
  }
  return { slides, segments, fills, gems, vipIndicators: [], vipStyle: null };
}

/**
 * @brief Met a jour la vue active (attributs ARIA, etats de slide, segments/losanges, compteur et boutons).
 * @param {object} ctx Etat et references DOM du controleur.
 * @param {number} nextIndex Index cible.
 * @return {number} Index borne applique.
 */
function applySlideState(ctx, nextIndex) {
  const clamped = Math.max(0, Math.min(ctx.slides.length - 1, nextIndex));
  ctx.slides.forEach((node, idx) => {
    let state = 'active';
    if (idx < clamped) state = 'before';
    else if (idx > clamped) state = 'after';
    node.dataset.state = state;
    const isCurrent = idx === clamped;
    node.setAttribute('aria-hidden', String(!isCurrent));
    if ('inert' in node) {
      /** @type {any} */ (node).inert = !isCurrent;
    }
  });

  ctx.segments.forEach((seg, idx) => {
    let pState = 'pending';
    if (idx < clamped) pState = 'done';
    else if (idx === clamped) pState = 'active';
    seg.dataset.progressState = pState;
  });
  ctx.gems.forEach((gem, idx) => {
    gem.dataset.lit = String(clamped >= idx + 1);
  });
  if (ctx.vipStyle === 'rose-velours' && ctx.vipIndicators[0]) {
    ctx.vipIndicators[0].dataset.flipped = String(clamped >= 1);
  } else if (ctx.vipIndicators.length > 0) {
    ctx.vipIndicators.forEach((node, idx) => {
      node.dataset.active = String(idx === clamped);
    });
  }

  if (ctx.counterEl) {
    const cur = String(clamped + 1).padStart(2, '0');
    const tot = String(ctx.slides.length).padStart(2, '0');
    ctx.counterEl.textContent = `${cur} / ${tot}`;
  }
  if (ctx.btnPrev) {
    if (!ctx.hasBackFromFirst && clamped === 0) ctx.btnPrev.setAttribute('disabled', 'true');
    else ctx.btnPrev.removeAttribute('disabled');
  }
  if (ctx.btnNext) {
    const isLast = clamped === ctx.slides.length - 1;
    ctx.btnNext.hidden = isLast;
    if (!isLast) {
      const nextText = clamped === ctx.slides.length - 2 ? 'Ouvrir la carte' : 'Suivant';
      if (ctx.nextLabelEl) ctx.nextLabelEl.textContent = nextText;
      else ctx.btnNext.textContent = nextText;
    }
  }
  return clamped;
}

/**
 * @brief Met a jour le remplissage des barres de progression Wrapped.
 * @param {HTMLElement[]} fills Elements internes des barres.
 * @param {number} activeIndex Index courant.
 * @param {number} total Nombre total de slides.
 * @param {number} activeRatio Fraction ecoulee [0..1].
 * @param {boolean} reducedMotion Mode mouvement reduit.
 * @return {void}
 */
function updateProgressFills(fills, activeIndex, total, activeRatio, reducedMotion) {
  for (let i = 0; i < fills.length; i += 1) {
    let ratio = 0;
    if (i < activeIndex || (i === activeIndex && activeIndex === total - 1)) {
      ratio = 1;
    } else if (i === activeIndex) {
      ratio = reducedMotion ? 1 : Math.max(0, Math.min(1, activeRatio));
    }
    fills[i].style.transform = `scaleX(${ratio.toFixed(4)})`;
  }
}

/**
 * @brief Initialise le lecteur Stories/Wrapped autour des chapitres et de la carte finale.
 * @param {{
 *   stageEl: HTMLElement,
 *   cardSlideEl: HTMLElement,
 *   progressEl: HTMLElement,
 *   counterEl: HTMLElement|null,
 *   btnPrev: HTMLElement|null,
 *   btnNext: HTMLElement|null,
 *   btnPause: HTMLElement|null,
 *   card: { prenom: string, type: 'public'|'special', slides?: Array<{ etiquette: string, titre: string, texte: string }> },
 *   reducedMotion: boolean,
 *   isScreenActive: () => boolean,
 *   onAnnounce?: (msg: string) => void,
 *   onEnterCard?: () => void,
 *   onBackFromFirst?: () => void
 * }} opts Configuration et elements DOM.
 * @return {{ start: () => void, stop: () => void, goTo: (idx: number) => void, destroy: () => void }}
 */
export function createWrappedController(opts) {
  const storyData = buildWrappedSlides(opts.card);
  let activeIndex = 0;
  let running = false;
  let paused = opts.reducedMotion;
  let elapsedMs = 0;
  let lastTick = 0;
  let rafId = 0;

  let goTo = (_idx) => {};
  const step = (delta) => {
    if (delta < 0 && activeIndex === 0 && opts.onBackFromFirst) {
      opts.onBackFromFirst();
      return;
    }
    if (delta > 0 && activeIndex === slides.length - 1) goTo(0);
    else goTo(activeIndex + delta);
  };

  const { slides, segments, fills, gems, vipIndicators, vipStyle } = mountWrappedElements(
    opts.stageEl,
    opts.cardSlideEl,
    opts.progressEl,
    storyData,
    step,
    opts.card.style,
    (idx) => goTo(idx)
  );
  const nextLabelEl = opts.btnNext?.querySelector('#wrapped-next-label') ?? null;

  const syncPauseUi = () => {
    if (!opts.btnPause) return;
    opts.btnPause.setAttribute('aria-pressed', String(paused));
    opts.btnPause.setAttribute(
      'aria-label',
      paused ? 'Reprendre le défilement des chapitres' : 'Mettre en pause le défilement'
    );
  };

  goTo = (nextIndex) => {
    activeIndex = applySlideState(
      {
        slides,
        segments,
        gems,
        vipIndicators,
        vipStyle,
        counterEl: opts.counterEl,
        btnPrev: opts.btnPrev,
        btnNext: opts.btnNext,
        nextLabelEl,
        hasBackFromFirst: Boolean(opts.onBackFromFirst),
      },
      nextIndex
    );
    elapsedMs = 0;
    lastTick = performance.now();
    updateProgressFills(fills, activeIndex, slides.length, 0, opts.reducedMotion);
    if (activeIndex === slides.length - 1) opts.onEnterCard?.();
    else if (storyData[activeIndex]) opts.onAnnounce?.(`${storyData[activeIndex].etiquette} : ${storyData[activeIndex].titre}`);
  };

  const tick = (now) => {
    if (!running) {
      rafId = 0;
      return;
    }
    if (!paused && !opts.reducedMotion && activeIndex < slides.length - 1 && opts.isScreenActive()) {
      elapsedMs += Math.min(120, Math.max(0, now - lastTick));
      const ratio = elapsedMs / SLIDE_DURATION_MS;
      if (ratio >= 1) goTo(activeIndex + 1);
      else updateProgressFills(fills, activeIndex, slides.length, ratio, false);
    }
    lastTick = now;
    rafId = window.requestAnimationFrame(tick);
  };

  const onPrevClick = () => step(-1);
  const onNextClick = () => step(1);
  const onPauseClick = () => {
    paused = !paused;
    lastTick = performance.now();
    syncPauseUi();
    opts.onAnnounce?.(paused ? 'Défilement en pause.' : 'Défilement repris.');
  };
  const onKeyDown = (ev) => {
    if (!opts.isScreenActive()) return;
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); step(-1); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); step(1); }
  };

  opts.btnPrev?.addEventListener('click', onPrevClick);
  opts.btnNext?.addEventListener('click', onNextClick);
  opts.btnPause?.addEventListener('click', onPauseClick);
  document.addEventListener('keydown', onKeyDown);
  syncPauseUi();
  goTo(0);

  return {
    start() {
      goTo(0);
      running = true;
      lastTick = performance.now();
      if (!rafId && !opts.reducedMotion) rafId = window.requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
    },
    goTo,
    destroy() {
      running = false;
      if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
      opts.btnPrev?.removeEventListener('click', onPrevClick);
      opts.btnNext?.removeEventListener('click', onNextClick);
      opts.btnPause?.removeEventListener('click', onPauseClick);
      document.removeEventListener('keydown', onKeyDown);
    },
  };
}
