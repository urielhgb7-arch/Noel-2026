/**
 * @file countdown-particles.mjs
 * @brief Decompte en particules 2.5D lumineuses sur canvas (inspire de BYUNA),
 * avec echantillonnage Cormorant Garamond, or etoile sur les secondes et ressort tactile.
 */

const IVORY_RGB = [246, 239, 226];
const GOLD_RGB = [232, 190, 106];
const SCATTER_RGB = [242, 213, 147];

/**
 * @brief Calcule les unites de decompte et les positions cibles selon la largeur.
 * @param {number} targetMs Horodatage cible en millisecondes.
 * @param {number} width Largeur logique du canvas.
 * @param {number} height Hauteur logique du canvas.
 * @return {{ parts: Array<{ val: string, lbl: string, isSec: boolean }>, centers: Array<{ x: number, y: number }>, fontSize: number, step: number }}
 */
function computeLayout(targetMs, width, height) {
  const diffMs = Math.max(0, targetMs - Date.now());
  const totalSec = Math.ceil(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n) => String(Math.max(0, n)).padStart(2, '0');

  const parts = [];
  if (days > 0) parts.push({ val: pad(days), lbl: 'Jours', isSec: false });
  parts.push({ val: pad(hours), lbl: 'Heures', isSec: false });
  parts.push({ val: pad(minutes), lbl: 'Minutes', isSec: false });
  parts.push({ val: pad(seconds), lbl: 'Secondes', isSec: true });

  const isMob = width < 480;
  const mem = /** @type {number|undefined} */ (/** @type {any} */ (navigator).deviceMemory);
  const cpu = navigator.hardwareConcurrency;
  const compact = window.innerWidth < 900 || (typeof mem === 'number' && mem <= 4) || (typeof cpu === 'number' && cpu <= 4);
  const step = compact ? 4 : 3;
  if (parts.length === 4 && isMob) {
    const fs = Math.min(62, width * 0.175, height * 0.27);
    const centers = [
      { x: width * 0.28, y: height * 0.26 },
      { x: width * 0.72, y: height * 0.26 },
      { x: width * 0.28, y: height * 0.68 },
      { x: width * 0.72, y: height * 0.68 },
    ];
    return { parts, centers, fontSize: fs, step };
  }

  const fs = parts.length === 4
    ? Math.min(114, width * 0.145, height * 0.54)
    : Math.min(134, width * 0.19, height * 0.62);
  const xs = parts.length === 4 ? [0.15, 0.385, 0.615, 0.85] : [0.19, 0.5, 0.81];
  const centers = xs.map((rx) => ({ x: width * rx, y: height * 0.40 }));
  return { parts, centers, fontSize: fs, step };
}

/**
 * @brief Echantillonne les chiffres d'un bloc sur un canvas hors-ecran en billes 2.5D.
 * @param {CanvasRenderingContext2D} offCtx Contexte hors-ecran.
 * @param {object} cfg Parametres de bloc et dimensions.
 * @param {Array} pool Particules recyclees de l'emplacement.
 * @param {boolean} reduceMotion Desactive la dispersion initiale.
 * @return {Array<object>} Liste des particules du bloc.
 */
function sampleBlockParticles(offCtx, cfg, pool, reduceMotion) {
  const { part, center, fontSize, step, slot, w, h, rgb } = cfg;
  offCtx.clearRect(0, 0, w, h);
  offCtx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  offCtx.textAlign = 'center';
  offCtx.textBaseline = 'middle';
  offCtx.fillStyle = '#FFFFFF';
  offCtx.fillText(part.val, center.x, center.y);

  const bw = Math.ceil(fontSize * 1.9);
  const bh = Math.ceil(fontSize * 1.35);
  const x0 = Math.max(0, Math.floor(center.x - bw / 2));
  const y0 = Math.max(0, Math.floor(center.y - bh / 2));
  const x1 = Math.min(w, Math.ceil(center.x + bw / 2));
  const y1 = Math.min(h, Math.ceil(center.y + bh / 2));
  if (x1 <= x0 || y1 <= y0) return [];

  const data = offCtx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  const rw = x1 - x0;
  const baseR = w < 480 ? 1.08 : 1.5;
  const out = [];
  let cursor = 0;

  for (let y = 0; y < y1 - y0; y += step) {
    for (let x = 0; x < rw; x += step) {
      if (data[(y * rw + x) * 4 + 3] <= 95) continue;
      const ox = x0 + x;
      const oy = y0 + y;
      const prev = pool[cursor++];
      if (prev) {
        prev.ox = ox;
        prev.oy = oy;
        prev.tr = rgb[0];
        prev.tg = rgb[1];
        prev.tb = rgb[2];
        prev.metal = part.isSec;
        out.push(prev);
      } else {
        out.push({
          ox, oy,
          x: reduceMotion ? ox : ox + (Math.random() - 0.5) * 12,
          y: reduceMotion ? oy : oy + (Math.random() - 0.5) * 12,
          vx: 0, vy: 0, z: 0.4 + Math.random() * 0.85,
          cr: rgb[0], cg: rgb[1], cb: rgb[2],
          tr: rgb[0], tg: rgb[1], tb: rgb[2],
          metal: part.isSec, slot,
          r: baseR + Math.random() * 0.28,
        });
      }
    }
  }
  return out;
}

/**
 * @brief Echantillonne tous les chiffres et libelles dans l'etat du moteur.
 * @param {object} state Etat mutable du moteur de particules.
 * @return {void}
 */
function sampleAllDigits(state) {
  if (state.w <= 0 || state.h <= 0) return;
  const layout = computeLayout(state.targetMs, state.w, state.h);
  state.offscreen.width = state.w;
  state.offscreen.height = state.h;
  const pools = new Map();
  for (const p of state.particles) {
    const list = pools.get(p.slot) ?? [];
    list.push(p);
    pools.set(p.slot, list);
  }
  const next = [];
  layout.parts.forEach((part, idx) => {
    const slot = `u${idx}`;
    const rgb = part.isSec ? GOLD_RGB : IVORY_RGB;
    const list = sampleBlockParticles(
      state.offCtx,
      { part, center: layout.centers[idx], fontSize: layout.fontSize, step: layout.step, slot, w: state.w, h: state.h, rgb },
      pools.get(slot) ?? [],
      state.reduceMotion
    );
    next.push(...list);
  });
  state.particles = next;
  const labelOffset = layout.parts.length === 4 && state.w < 480
    ? layout.fontSize * 0.60
    : Math.min(64, layout.fontSize * 0.56);
  state.labels = layout.parts.map((p, i) => ({
    x: layout.centers[i].x,
    y: Math.min(state.h - 12, layout.centers[i].y + labelOffset),
    text: p.lbl,
    isSec: p.isSec,
  }));
}

/**
 * @brief Met a jour la physique et dessine les particules et libelles pour une frame.
 * @param {object} state Etat mutable du moteur de particules.
 * @param {number} time Horloge animation ms.
 * @param {number} stepScale Facteur de normalisation 60 fps.
 * @return {void}
 */
function drawParticleFrame(state, time, stepScale) {
  const { ctx, w, h, pointer, reduceMotion } = state;
  ctx.clearRect(0, 0, w, h);
  const radius = w < 480 ? 64 : 96;
  const damp = Math.pow(0.7, stepScale);
  const spring = 0.28 * stepScale;
  const colStep = Math.min(1, 0.25 * stepScale);
  const parX = !reduceMotion && pointer.active ? (pointer.x / w - 0.5) * 4 : 0;
  const parY = !reduceMotion && pointer.active ? (pointer.y / h - 0.5) * 3 : 0;

  for (let i = 0; i < state.particles.length; i += 1) {
    const p = state.particles[i];
    if (!reduceMotion && pointer.active) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < radius && dist > 0.1) {
        const ratio = 1 - dist / radius;
        const push = ratio * ratio * 14;
        p.vx += (dx / dist) * push + pointer.vx * ratio * 0.22;
        p.vy += (dy / dist) * push + pointer.vy * ratio * 0.22;
      }
    }
    p.vx = (p.vx + (p.ox - p.x) * spring) * damp;
    p.vy = (p.vy + (p.oy - p.y) * spring) * damp;
    p.x += p.vx * stepScale;
    p.y += p.vy * stepScale;
    if (!pointer.active && Math.abs(p.ox - p.x) < 0.35 && Math.abs(p.oy - p.y) < 0.35) {
      p.x = p.ox;
      p.y = p.oy;
      p.vx = 0;
      p.vy = 0;
    }
    p.cr += (p.tr - p.cr) * colStep;
    p.cg += (p.tg - p.cg) * colStep;
    p.cb += (p.tb - p.cb) * colStep;

    const px = p.x + parX;
    const py = p.y + parY;
    let rC = Math.round(p.cr);
    let gC = Math.round(p.cg);
    let bC = Math.round(p.cb);
    if (p.metal && !reduceMotion) {
      const glint = Math.sin(time * 0.0045 + px * 0.045 + py * 0.025) * 26;
      rC = Math.max(0, Math.min(255, Math.round(rC + glint)));
      gC = Math.max(0, Math.min(255, Math.round(gC + glint)));
      bC = Math.max(0, Math.min(255, Math.round(bC + glint * 0.7)));
    }
    if (Math.hypot(p.x - p.ox, p.y - p.oy) > 14) [rC, gC, bC] = SCATTER_RGB;

    ctx.beginPath();
    ctx.arc(px, py, p.r * (0.86 + p.z * 0.18), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(9, 16, 29, 0.72)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = `rgb(${rC},${gC},${bC})`;
    ctx.fill();
  }

  ctx.font = `600 ${w < 480 ? 11 : 12}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const l of state.labels) {
    ctx.fillStyle = l.isSec ? 'rgba(232, 190, 106, 0.92)' : 'rgba(200, 190, 172, 0.88)';
    ctx.fillText(l.text.toUpperCase(), l.x, l.y);
  }
  pointer.vx *= 0.85;
  pointer.vy *= 0.85;
}

/**
 * @brief Initialise le moteur de particules 2.5D du decompte sur canvas.
 * @param {HTMLCanvasElement} canvas Canvas cible de l'ecran 1.
 * @param {{ targetDate: Date, isActive?: () => boolean }} opts Options de cible et visibilite.
 * @return {{ refresh: () => void, destroy: () => void }} Controleur du decompte 2.5D.
 */
export function createCountdownParticles(canvas, opts) {
  const ctx = canvas.getContext('2d');
  const offscreen = document.createElement('canvas');
  const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
  if (!ctx || !offCtx) return { refresh: () => {}, destroy: () => {} };

  const state = {
    ctx, offscreen, offCtx,
    reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    targetMs: opts.targetDate.getTime(),
    pointer: { x: -9999, y: -9999, vx: 0, vy: 0, active: false },
    w: 0, h: 0, dpr: 1,
    particles: [], labels: [],
    lastSecKey: '', lastTime: 0, rafId: 0, disposed: false,
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    state.w = Math.max(1, Math.round(rect.width));
    state.h = Math.max(1, Math.round(rect.height));
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = state.w * state.dpr;
    canvas.height = state.h * state.dpr;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    sampleAllDigits(state);
  };

  const tick = (time) => {
    if (state.disposed) return;
    if (document.hidden || (opts.isActive && !opts.isActive())) {
      state.lastTime = 0;
      state.rafId = window.requestAnimationFrame(tick);
      return;
    }
    const dt = state.lastTime ? Math.min(0.05, (time - state.lastTime) / 1000) : 0.016;
    state.lastTime = time;
    const secKey = String(Math.ceil(Math.max(0, state.targetMs - Date.now()) / 1000));
    if (secKey !== state.lastSecKey) {
      state.lastSecKey = secKey;
      sampleAllDigits(state);
    }
    drawParticleFrame(state, time, Math.min(2.4, dt * 60));
    state.rafId = window.requestAnimationFrame(tick);
  };

  const updatePointer = (ev) => {
    if (ev.pointerType !== 'mouse' && ev.buttons === 0 && ev.type !== 'pointerdown') return;
    const rect = canvas.getBoundingClientRect();
    const nx = ev.clientX - rect.left;
    const ny = ev.clientY - rect.top;
    if (state.pointer.active) {
      state.pointer.vx = Math.max(-24, Math.min(24, nx - state.pointer.x));
      state.pointer.vy = Math.max(-24, Math.min(24, ny - state.pointer.y));
    }
    state.pointer.x = nx;
    state.pointer.y = ny;
    state.pointer.active = true;
  };
  const clearPointer = () => {
    state.pointer.active = false;
    state.pointer.vx = 0;
    state.pointer.vy = 0;
  };

  canvas.addEventListener('pointerdown', updatePointer);
  canvas.addEventListener('pointermove', updatePointer);
  canvas.addEventListener('pointerup', clearPointer);
  canvas.addEventListener('pointercancel', clearPointer);
  canvas.addEventListener('pointerleave', clearPointer);
  window.addEventListener('resize', resize, { passive: true });

  resize();
  state.rafId = window.requestAnimationFrame(tick);
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (!state.disposed) sampleAllDigits(state);
    }).catch(() => {}); // Police systeme de repli conservee.
  }

  return {
    refresh: () => sampleAllDigits(state),
    destroy() {
      state.disposed = true;
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
      canvas.removeEventListener('pointerdown', updatePointer);
      canvas.removeEventListener('pointermove', updatePointer);
      canvas.removeEventListener('pointerup', clearPointer);
      canvas.removeEventListener('pointercancel', clearPointer);
      canvas.removeEventListener('pointerleave', clearPointer);
      window.removeEventListener('resize', resize);
    },
  };
}
