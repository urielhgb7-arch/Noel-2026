/**
 * @file sky.mjs
 * @brief Ciel etoile, neige legere et trainee de poudre doree sur canvas 2D.
 * Respecte prefers-reduced-motion et reduit les particules sur petit telephone.
 */

/**
 * @brief Indique si l'appareil est contraint (petit ecran ou faible memoire/CPU).
 * @return {boolean} True pour limiter la charge particules.
 */
function isCompactDevice() {
  const mem = /** @type {number|undefined} */ (/** @type {any} */ (navigator).deviceMemory);
  const cpu = navigator.hardwareConcurrency;
  return window.innerWidth < 900 || (typeof mem === 'number' && mem <= 4) || (typeof cpu === 'number' && cpu <= 4);
}

/**
 * @brief Initialise le moteur atmospherique lie au canvas d'arriere-plan.
 * @param {HTMLCanvasElement} canvas Element canvas plein ecran.
 * @return {{ emitGoldTrail: (x: number, y: number, count?: number) => void, setSnowIntensity: (factor: number) => void, setParallax: (nx: number, ny: number) => void, destroy: () => void }}
 */
export function createSkyEngine(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { emitGoldTrail: () => {}, setSnowIntensity: () => {}, setParallax: () => {}, destroy: () => {} };
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moonLayer = /** @type {HTMLElement|null} */ (document.querySelector('.moon-sky-layer'));
  let width = 0;
  let height = 0;
  let dpr = 1;
  let snowIntensity = 1;
  let isDayMode = false;
  let targetParallaxX = 0;
  let targetParallaxY = 0;
  let parallaxX = 0;
  let parallaxY = 0;
  let rafId = 0;
  let lastTime = 0;
  let disposed = false;
  let maxTrail = isCompactDevice() ? 90 : 220;

  /** @type {Array<{ x: number, y: number, r: number, a: number, speed: number, phase: number, gold: boolean }>} */
  let stars = [];
  /** @type {Array<{ x: number, y: number, r: number, vx: number, vy: number, a: number, wobble: number }>} */
  let flakes = [];
  /** @type {Array<{ x: number, y: number, vx: number, vy: number, life: number, maxLife: number, r: number }>} */
  const sparks = [];

  /**
   * @brief Recalcule les etoiles et flocons proportionnellement a la surface visible.
   * @return {void}
   */
  function seedScene() {
    const area = width * height;
    const compact = isCompactDevice();
    maxTrail = compact ? 90 : 220;
    const starCount = compact
      ? Math.min(54, Math.max(28, Math.round(area / 18000)))
      : Math.min(130, Math.max(48, Math.round(area / 12000)));
    const flakeCount = compact
      ? Math.min(20, Math.max(12, Math.round(area / 32000)))
      : Math.min(68, Math.max(22, Math.round(area / 22000)));

    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.88,
      r: Math.random() < 0.14 ? 1.7 + Math.random() * 1.1 : 0.7 + Math.random() * 1.0,
      a: 0.35 + Math.random() * 0.55,
      speed: 0.6 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
      gold: Math.random() < 0.28,
    }));

    flakes = Array.from({ length: flakeCount }, () => {
      const depth = Math.random();
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.9 + depth * 2.1,
        vx: (Math.random() - 0.5) * 14,
        vy: 14 + depth * 28,
        a: 0.18 + depth * 0.38,
        wobble: Math.random() * Math.PI * 2,
      };
    });
  }

  /**
   * @brief Ajuste la taille du canvas a la fenetre en plafonnant le DPR a 2.
   * @return {void}
   */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedScene();
    drawFrame(0, 0);
  }

  /**
   * @brief Dessine une image complete (etoiles, flocons, etincelles dorees).
   * @param {number} dt Delta temps en secondes.
   * @param {number} timeSec Horloge en secondes.
   * @return {void}
   */
  function drawFrame(dt, timeSec) {
    ctx.clearRect(0, 0, width, height);

    if (!reducedMotion) {
      parallaxX += (targetParallaxX - parallaxX) * Math.min(1, dt * 6.5 || 0.12);
      parallaxY += (targetParallaxY - parallaxY) * Math.min(1, dt * 6.5 || 0.12);
      if (moonLayer) {
        moonLayer.style.transform = `translate3d(${(-parallaxX * 20).toFixed(2)}px, ${(-parallaxY * 13).toFixed(2)}px, 0)`;
      }
    }

    if (!isDayMode) {
      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const twinkle = reducedMotion ? 0.85 : 0.6 + 0.4 * Math.sin(timeSec * s.speed + s.phase);
        const depthShift = 5 + s.r * 5.5;
        const sx = ((s.x - parallaxX * depthShift) % width + width) % width;
        const sy = Math.max(2, s.y - parallaxY * depthShift * 0.7);
        ctx.globalAlpha = s.a * twinkle;
        ctx.fillStyle = s.gold ? '#E8BE6A' : '#F6EFE2';
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (!reducedMotion && snowIntensity > 0) {
      ctx.fillStyle = isDayMode ? '#FFFFFF' : '#F6EFE2';
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.wobble += dt * 0.9;
        f.x += (f.vx + Math.sin(f.wobble) * 10) * dt;
        f.y += f.vy * dt * snowIntensity;
        if (f.y > height + 6) {
          f.y = -6;
          f.x = Math.random() * width;
        }
        if (f.x < -8) f.x = width + 8;
        if (f.x > width + 8) f.x = -8;

        ctx.globalAlpha = isDayMode ? Math.min(0.85, f.a * 1.45) : f.a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const p = sparks[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 18 * dt;
      const ratio = 1 - p.life / p.maxLife;
      ctx.globalAlpha = ratio * 0.92;
      ctx.fillStyle = ratio > 0.55 ? '#F2D593' : '#E8BE6A';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.4 + 0.6 * ratio), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /**
   * @brief Boucle d'animation cadree sur requestAnimationFrame.
   * @param {number} now Timestamp fourni par le navigateur.
   * @return {void}
   */
  function tick(now) {
    if (disposed || document.hidden) {
      rafId = 0;
      return;
    }
    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;
    drawFrame(dt, now / 1000);
    rafId = window.requestAnimationFrame(tick);
  }

  /**
   * @brief Relance la boucle si autorisee et visible.
   * @return {void}
   */
  function startLoop() {
    if (reducedMotion || disposed || document.hidden || rafId) return;
    lastTime = 0;
    rafId = window.requestAnimationFrame(tick);
  }

  /**
   * @brief Stoppe la boucle lorsque l'onglet devient inactif.
   * @return {void}
   */
  function onVisibilityChange() {
    if (document.hidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      return;
    }
    startLoop();
  }

  /**
   * @brief Projette une trainee d'etincelles dorees (traineau ou ouverture de cadeau).
   * @param {number} x Coordonnee horizontale viewport (px).
   * @param {number} y Coordonnee verticale viewport (px).
   * @param {number} count Nombre de particules a emettre.
   * @return {void}
   */
  function emitGoldTrail(x, y, count = 5) {
    if (reducedMotion) return;
    for (let i = 0; i < count; i += 1) {
      if (sparks.length >= maxTrail) sparks.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = 12 + Math.random() * 44;
      sparks.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 12,
        vx: Math.cos(angle) * speed - 18,
        vy: Math.sin(angle) * speed - 10,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.9,
        r: 1.4 + Math.random() * 2.4,
      });
    }
  }

  /**
   * @brief Ajuste l'intensite de la chute de neige (0 = arretee, 1 = douce, 1.4 = vive).
   * @param {number} factor Facteur multiplicatif.
   * @return {void}
   */
  function setSnowIntensity(factor) {
    snowIntensity = Math.max(0, Math.min(2, factor));
  }

  /**
   * @brief Met a jour la cible de parallaxe inverse du ciel etoile et de la Lune.
   * @param {number} nx Coordonnee normalisee [-1..1] horizontale.
   * @param {number} ny Coordonnee normalisee [-1..1] verticale.
   * @return {void}
   */
  function setParallax(nx, ny) {
    if (reducedMotion) return;
    targetParallaxX = Math.max(-1, Math.min(1, nx));
    targetParallaxY = Math.max(-1, Math.min(1, ny));
  }

  /**
   * @brief Libere les ecouteurs et annule la boucle d'animation.
   * @return {void}
   */
  function destroy() {
    disposed = true;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (moonLayer) moonLayer.style.transform = '';
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }

  /**
   * @brief Bascule l'atmosphere canvas entre nuit etoilee et jour d'hiver lumineux.
   * @param {'day'|'night'} theme Mode desire.
   * @return {void}
   */
  function setTheme(theme) {
    isDayMode = theme === 'day';
    drawFrame(0, performance.now() / 1000);
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  startLoop();

  return { emitGoldTrail, setSnowIntensity, setParallax, setTheme, destroy };
}
