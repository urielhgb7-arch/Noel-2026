/**
 * @file snowball-game.mjs
 * @brief Mini-jeu interactif « Boule de Neige » sur le banc de neige de l'ecran 1 :
 * glisser pour former une boule, relacher pour la lancer sur 5 obstacles festifs.
 */

const OBSTACLE_TYPES = ['snowman', 'snowman'];
const OBSTACLE_XS = [0.28, 0.72];

/**
 * @brief Construit les zones cibles invisibles alignees sur les bonhommes du rendu 2.5D (zero sticker 2D plat).
 * @param {number} width Largeur logique du canvas.
 * @param {number} height Hauteur logique du canvas.
 * @return {Array<object>} Liste des cibles invisibles sur la neige.
 */
function buildObstacles(width, height) {
  const groundY = height * 0.42;
  const scale = width < 480 ? 0.82 : 1;
  return OBSTACLE_TYPES.map((kind, idx) => ({
    id: idx,
    kind,
    x: width * OBSTACLE_XS[idx],
    y: groundY,
    w: 44 * scale,
    h: 54 * scale,
    scale,
    state: 'standing',
    tilt: 0,
    tiltDir: idx % 2 === 0 ? 1 : -1,
    targetTilt: (idx % 2 === 0 ? 1 : -1) * 1.38,
  }));
}

/**
 * @brief Dessine un mini-sapin enneige a sa position courante.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} s Facteur d'echelle.
 * @return {void}
 */
function drawMiniTree(ctx, s) {
  ctx.fillStyle = '#4A2516';
  ctx.fillRect(-3 * s, -8 * s, 6 * s, 8 * s);
  ctx.fillStyle = '#1D5C43';
  ctx.strokeStyle = '#F5F8FC';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -44 * s);
  ctx.lineTo(-16 * s, -8 * s);
  ctx.lineTo(16 * s, -8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#C82333';
  ctx.beginPath();
  ctx.arc(-4 * s, -18 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.arc(5 * s, -24 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F0C66B';
  ctx.beginPath();
  ctx.arc(0, -44 * s, 2.8 * s, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * @brief Dessine un bonhomme de neige festif avec bonnet rouge et echarpe vert sapin.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} s Facteur d'echelle.
 * @return {void}
 */
function drawSnowman(ctx, s) {
  ctx.fillStyle = '#F5F8FC';
  ctx.strokeStyle = 'rgba(22, 32, 51, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, -12 * s, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -28 * s, 7.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Echarpe vert sapin
  ctx.fillStyle = '#1B5E3F';
  ctx.fillRect(-8 * s, -22 * s, 16 * s, 3.8 * s);
  // Bonnet du Pere Noel rouge + pompon blanc
  ctx.fillStyle = '#B9232E';
  ctx.beginPath();
  ctx.moveTo(-7.5 * s, -34 * s);
  ctx.lineTo(0, -45 * s);
  ctx.lineTo(7.5 * s, -34 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(-8 * s, -35.5 * s, 16 * s, 3 * s);
  ctx.beginPath();
  ctx.arc(0, -46 * s, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();
  // Nez carotte orange
  ctx.fillStyle = '#EB6B1F';
  ctx.beginPath();
  ctx.moveTo(0, -28.5 * s);
  ctx.lineTo(7.5 * s, -27 * s);
  ctx.lineTo(0, -25.5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#181C24';
  ctx.beginPath();
  ctx.arc(-2.6 * s, -30 * s, 1.2 * s, 0, Math.PI * 2);
  ctx.arc(2.6 * s, -30 * s, 1.2 * s, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * @brief Dessine une pile de petits cadeaux de Noel sur la neige.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} s Facteur d'echelle.
 * @return {void}
 */
function drawGiftPile(ctx, s) {
  ctx.fillStyle = '#B91C2C';
  ctx.fillRect(-13 * s, -17 * s, 16 * s, 17 * s);
  ctx.fillStyle = '#1B5E3F';
  ctx.fillRect(0, -13 * s, 13 * s, 13 * s);
  ctx.fillStyle = '#E8BE6A';
  ctx.fillRect(-7 * s, -17 * s, 3 * s, 17 * s);
  ctx.fillRect(-13 * s, -10 * s, 16 * s, 3 * s);
  ctx.fillRect(5 * s, -13 * s, 2.5 * s, 13 * s);
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(-7 * s, -29 * s, 12 * s, 12 * s);
  ctx.fillStyle = '#B91C2C';
  ctx.fillRect(-2 * s, -29 * s, 2.5 * s, 12 * s);
}

/**
 * @brief Dessine un obstacle selon son type et son angle de bascule.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {object} obs Obstacle a dessiner.
 * @return {void}
 */
function drawObstacle(ctx, obs) {
  ctx.save();
  ctx.translate(obs.x, obs.y);
  ctx.rotate(obs.tilt);
  ctx.globalAlpha = obs.state === 'fallen' ? 0.84 : 1;
  if (obs.kind === 'tree') drawMiniTree(ctx, obs.scale);
  else if (obs.kind === 'snowman') drawSnowman(ctx, obs.scale);
  else drawGiftPile(ctx, obs.scale);
  ctx.restore();
}

/**
 * @brief Emet des eclats de neige lors d'un impact ou d'un glissement.
 * @param {Array<object>} particles Tableau des particules actives.
 * @param {number} x Origine X.
 * @param {number} y Origine Y.
 * @param {number} count Nombre de flocons.
 * @param {boolean} burst True pour un eclat d'impact vif.
 * @return {void}
 */
function spawnSnowParticles(particles, x, y, count, burst) {
  for (let i = 0; i < count; i += 1) {
    if (particles.length > 140) particles.shift();
    const angle = burst ? Math.random() * Math.PI * 2 : -Math.PI * (0.2 + Math.random() * 0.6);
    const speed = burst ? 45 + Math.random() * 140 : 18 + Math.random() * 45;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (burst ? 45 : 15),
      r: burst ? 2 + Math.random() * 2.8 : 1.4 + Math.random() * 1.8,
      life: 0,
      maxLife: burst ? 0.65 + Math.random() * 0.35 : 0.4 + Math.random() * 0.25,
      gold: burst && i % 4 === 0,
    });
  }
}

/**
 * @brief Met a jour la physique des boules lancees et detecte les impacts.
 * @param {object} state Etat mutable du mini-jeu.
 * @param {number} dt Delta temps en secondes.
 * @return {void}
 */
function stepSnowballs(state, dt) {
  const floorY = state.h * 0.68;
  for (let i = state.balls.length - 1; i >= 0; i -= 1) {
    const b = state.balls[i];
    b.vy += 420 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y + b.r > floorY) {
      b.y = floorY - b.r;
      b.vy = -Math.abs(b.vy) * 0.38;
      b.vx *= 0.94;
      if (Math.abs(b.vy) < 18) b.vy = 0;
    }
    b.life += dt;
    // Collision 2.5D avec la facade du chalet au centre : tache blanche persistante
    if (b.vy < 0 && b.y < state.h * 0.44 && b.x > state.w * 0.33 && b.x < state.w * 0.67) {
      const stage = document.querySelector('#chalet-horizon .chalet-25d-stage');
      if (stage && stage.querySelectorAll('.chalet-25d-splat').length < 18) {
        const splat = document.createElement('span');
        splat.className = 'chalet-25d-splat';
        const px = 28 + Math.random() * 44;
        const py = 30 + Math.random() * 44;
        splat.style.left = `${px.toFixed(1)}%`;
        splat.style.top = `${py.toFixed(1)}%`;
        const sz = Math.round(12 + b.r * 0.55);
        splat.style.width = `${sz}px`;
        splat.style.height = `${Math.round(sz * 0.88)}px`;
        stage.appendChild(splat);
      }
      spawnSnowParticles(state.particles, b.x, b.y, 14, true);
      state.onHit?.(state.knocked);
      state.balls.splice(i, 1);
      continue;
    }
    for (const obs of state.obstacles) {
      if (obs.state !== 'standing') continue;
      const dx = b.x - obs.x;
      const dy = b.y - (obs.y - obs.h * 0.45);
      if (Math.hypot(dx, dy) < b.r + obs.w * 0.62) {
        obs.state = 'falling';
        obs.tiltDir = b.vx >= 0 ? 1 : -1;
        obs.targetTilt = obs.tiltDir * 1.38;
        b.vx *= 0.72;
        spawnSnowParticles(state.particles, obs.x, obs.y - obs.h * 0.5, 18, true);
        state.knocked += 1;
        state.syncHud();
        state.onHit?.(state.knocked);
      }
    }
    if (b.x < -40 || b.x > state.w + 40 || b.life > 4.2 || (Math.abs(b.vx) < 10 && b.y >= floorY - b.r - 1)) {
      // Effet bonus 2.5D : une boule pres des bords secoue le chalet/sapins en fond.
      if (b.x < state.w * 0.25 || b.x > state.w * 0.75) {
        const horizon = document.getElementById('chalet-horizon');
        if (horizon && !horizon.classList.contains('is-tree-shaking')) {
          horizon.classList.add('is-tree-shaking');
          window.setTimeout(() => horizon.classList.remove('is-tree-shaking'), 540);
          spawnSnowParticles(state.particles, Math.max(18, Math.min(state.w - 18, b.x)), Math.max(18, b.y - 16), 14, true);
          state.onHit?.(state.knocked);
        }
      }
      state.balls.splice(i, 1);
    }
  }
}

/**
 * @brief Dessine la boule en cours de formation, le sillage, les boules et les particules.
 * @param {object} state Etat mutable du mini-jeu.
 * @param {number} dt Delta temps en secondes.
 * @return {void}
 */
function renderGameFrame(state, dt) {
  const { ctx, w, h } = state;
  ctx.clearRect(0, 0, w, h);

  // Ombre douce gris-bleu creusee dans la neige (sillage actif + fondu progressif)
  const drawDarkTrack = (pts, alpha) => {
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha;
    // Bord d'ombre 3D leger
    ctx.strokeStyle = 'rgba(132, 152, 176, 0.34)';
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineWidth = Math.max(5, (pts[i].w ?? 7) + 2);
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    // Creux central adouci
    ctx.strokeStyle = 'rgba(164, 184, 206, 0.28)';
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineWidth = Math.max(2.5, (pts[i].w ?? 7) * 0.52);
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y + 1);
      ctx.lineTo(pts[i].x, pts[i].y + 1);
      ctx.stroke();
    }
    ctx.restore();
  };

  for (let i = state.fadeTrails.length - 1; i >= 0; i -= 1) {
    const ft = state.fadeTrails[i];
    ft.life += dt;
    if (ft.life >= ft.maxLife) {
      state.fadeTrails.splice(i, 1);
      continue;
    }
    drawDarkTrack(ft.pts, Math.max(0, 1 - ft.life / ft.maxLife));
  }
  drawDarkTrack(state.trail, 1);

  for (const obs of state.obstacles) {
    if (obs.state === 'falling') {
      obs.tilt += (obs.targetTilt - obs.tilt) * Math.min(1, dt * 11);
      if (Math.abs(obs.targetTilt - obs.tilt) < 0.04) {
        obs.tilt = obs.targetTilt;
        obs.state = 'fallen';
      }
    }
  }

  const drawBall = (x, y, r) => {
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, '#DCE7F6');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  if (state.drag.active) drawBall(state.drag.x, state.drag.y, state.drag.r);
  for (const b of state.balls) drawBall(b.x, b.y, b.r);

  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      state.particles.splice(i, 1);
      continue;
    }
    p.vy += 240 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.globalAlpha = 1 - p.life / p.maxLife;
    ctx.fillStyle = p.gold ? '#E8BE6A' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * @brief Lance une boule de neige a partir du geste glisser-lacher actif.
 * @param {object} state Etat mutable du mini-jeu.
 * @return {void}
 */
function launchSnowball(state) {
  const d = state.drag;
  if (!d.active) return;
  d.active = false;
  const guide = document.getElementById('snow-guide');
  if (guide && guide.dataset.used !== 'true') guide.dataset.used = 'true';
  if (state.trail.length > 1) {
    state.fadeTrails.push({ pts: state.trail.slice(), life: 0, maxLife: 4.5 });
    if (state.fadeTrails.length > 6) state.fadeTrails.shift();
  }
  state.trail = [];
  let vx = d.vx * 24;
  let vy = d.vy * 20 - 110;
  if (Math.hypot(vx, vy + 110) < 120) {
    const target = state.obstacles.find((o) => o.state === 'standing');
    let dirX = d.x < state.w / 2 ? 1 : -1;
    if (target) {
      dirX = Math.sign(target.x - d.x) || 1;
    }
    vx = dirX * 290;
    vy = -170;
  }
  state.balls.push({ x: d.x, y: d.y, vx, vy, r: d.r, life: 0 });
}

/**
 * @brief Attache les ecouteurs pointeur, redimensionnement et reinitialisation.
 * @param {HTMLCanvasElement} canvas Canvas du jeu.
 * @param {object} state Etat mutable du jeu.
 * @param {object} opts Options contenant resetBtn.
 * @param {() => void} resize Callback de redimensionnement.
 * @param {() => void} reset Callback de remise a zero.
 * @return {() => void} Fonction de nettoyage des ecouteurs.
 */
function bindSnowballEvents(canvas, state, opts, resize, reset) {
  const onDown = (ev) => {
    const r = canvas.getBoundingClientRect();
    const x = ev.clientX - r.left;
    const y = ev.clientY - r.top;
    state.drag = { active: true, startX: x, startY: y, x, y, vx: 0, vy: 0, r: 7, dist: 0 };
    state.trail = [{ x, y, w: 6 }];
    canvas.setPointerCapture?.(ev.pointerId);
  };
  const onMove = (ev) => {
    if (!state.drag.active) return;
    const r = canvas.getBoundingClientRect();
    const nx = ev.clientX - r.left;
    const ny = ev.clientY - r.top;
    const step = Math.hypot(nx - state.drag.x, ny - state.drag.y);
    state.drag.vx = Math.max(-24, Math.min(24, nx - state.drag.x));
    state.drag.vy = Math.max(-24, Math.min(24, ny - state.drag.y));
    state.drag.x = nx;
    state.drag.y = ny;
    state.drag.dist += step;
    // Croissance progressive et naturelle de la boule de neige en roulant
    state.drag.r = Math.min(24, 7 + state.drag.dist * 0.048);
    state.trail.push({ x: nx, y: ny, w: Math.min(20, state.drag.r * 0.85) });
    if (state.trail.length > 48) state.trail.shift();
    if (step > 4) spawnSnowParticles(state.particles, nx, ny + state.drag.r * 0.5, 2, false);
  };
  const onUp = () => launchSnowball(state);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  opts.resetBtn?.addEventListener('click', reset);
  window.addEventListener('resize', resize, { passive: true });
  return () => {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    opts.resetBtn?.removeEventListener('click', reset);
    window.removeEventListener('resize', resize);
  };
}

/**
 * @brief Initialise le mini-jeu interactif « Boule de Neige » sur le banc de neige.
 * @param {HTMLCanvasElement} canvas Canvas transparent de la zone basse.
 * @param {{ statusEl?: HTMLElement|null, resetBtn?: HTMLElement|null, isActive?: () => boolean, onHit?: (count: number) => void }} opts References UI.
 * @return {{ reset: () => void, destroy: () => void }} Controleur du mini-jeu.
 */
export function createSnowballGame(canvas, opts) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { reset: () => {}, destroy: () => {} };

  const state = {
    ctx, w: 0, h: 0, dpr: 1,
    obstacles: [], balls: [], particles: [], trail: [], fadeTrails: [],
    knocked: 0, disposed: false, rafId: 0, lastTime: 0,
    onHit: opts.onHit,
    drag: { active: false, startX: 0, startY: 0, x: 0, y: 0, vx: 0, vy: 0, r: 7, dist: 0 },
    syncHud() {
      if (opts.statusEl) {
        opts.statusEl.textContent = state.knocked >= 2
          ? '2/2 · Bravo ! Continue à secouer les sapins'
          : `${state.knocked}/2 · Glisse en bas · Secoue sapins & bonhommes`;
      }
      if (opts.resetBtn) opts.resetBtn.dataset.complete = String(state.knocked >= 2);
    },
  };

  const reset = () => {
    state.knocked = 0;
    state.balls = [];
    state.particles = [];
    state.trail = [];
    state.fadeTrails = [];
    document.querySelectorAll('.chalet-25d-splat').forEach((el) => el.remove());
    state.obstacles = buildObstacles(state.w, state.h);
    state.syncHud();
    renderGameFrame(state, 0.016);
  };
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    state.w = Math.max(1, Math.round(rect.width));
    state.h = Math.max(1, Math.round(rect.height));
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = state.w * state.dpr;
    canvas.height = state.h * state.dpr;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    reset();
  };
  const tick = (now) => {
    if (state.disposed) return;
    if (document.hidden || (opts.isActive && !opts.isActive())) {
      state.lastTime = 0;
      state.rafId = window.requestAnimationFrame(tick);
      return;
    }
    const dt = state.lastTime ? Math.min(0.05, (now - state.lastTime) / 1000) : 0.016;
    state.lastTime = now;
    stepSnowballs(state, dt);
    renderGameFrame(state, dt);
    state.rafId = window.requestAnimationFrame(tick);
  };

  const unbind = bindSnowballEvents(canvas, state, opts, resize, reset);
  resize();
  state.rafId = window.requestAnimationFrame(tick);
  return {
    reset,
    destroy() {
      state.disposed = true;
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
      unbind();
    },
  };
}
