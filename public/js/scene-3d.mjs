/**
 * @file scene-3d.mjs
 * @brief Scene 3D plein ecran transparente (WebGL Three.js charge dynamiquement sur PC)
 * et rendu 2.5D WebP fluide sur mobile / appareil contraint.
 * Gere : scene exterieure neige + chalet rouge + 4 sapins + 3 bonhommes 3D + jeu boule de neige,
 * puis sequence cinematographique de minuit (Pere Noel depuis la lune, cheminee + fumee, interieur + look-around).
 */

import { enhanceChaletMaterials } from './chalet-textures.mjs';
import {
  buildCabinInterior,
  createGiftMesh3D,
  setInteriorGiftsDropMode,
  stepCabinInterior,
} from './interior-3d.mjs';

const CHALET_GLB_URL = '/assets/3d/chalet.glb';
const SAPIN_GLB_URL = '/assets/3d/sapin.glb';
const BONHOMME_GLB_URL = '/assets/3d/bonhomme.glb';
const PERE_NOEL_GLB_URL = '/assets/3d/pere-noel.glb';

const CHALET_25D_URL = '/assets/25d/chalet-25d.webp';
const SAPIN_25D_URL = '/assets/25d/sapin-25d.webp';
const PERE_NOEL_25D_URL = '/assets/25d/pere-noel-25d.webp';

/** @type {{ chalet: any, sapin: any, bonhomme: any, pereNoel: any }} */
const gltfCache = { chalet: null, sapin: null, bonhomme: null, pereNoel: null };
/** @type {Promise<void>|null} */
let preloadPromise = null;
/** @type {Promise<{ THREE: any, GLTFLoader: any }>|null} */
let threeDepsPromise = null;

/**
 * @brief Charge Three.js et GLTFLoader dynamiquement uniquement sur PC capable.
 * @return {Promise<{ THREE: any, GLTFLoader: any }>} Modules Three.js charges.
 */
function loadThreeDeps() {
  if (!threeDepsPromise) {
    threeDepsPromise = Promise.all([
      import('./vendor/three/three.module.js'),
      import('./vendor/three/GLTFLoader.js'),
    ]).then(([THREE, loaderMod]) => ({
      THREE,
      GLTFLoader: loaderMod.GLTFLoader,
    }));
  }
  return threeDepsPromise;
}

/**
 * @brief Verifie si WebGL est disponible sur ce navigateur.
 * @return {boolean} True si un contexte WebGL ou WebGL2 peut etre cree.
 */
export function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * @brief Detecte un appareil contraint (RAM <= 2 Go ou CPU <= 2 coeurs).
 * @return {boolean} True si l'appareil doit rester en mode 2.5D WebP sans WebGL.
 */
export function isLowEndOrMobileDevice() {
  const mem = /** @type {number|undefined} */ (/** @type {any} */ (navigator).deviceMemory);
  const cpu = navigator.hardwareConcurrency;
  return (typeof mem === 'number' && mem <= 2) || (typeof cpu === 'number' && cpu > 0 && cpu <= 2);
}

/**
 * @brief Detecte automatiquement une connexion lente ou en mode economie de donnees.
 * Permet d'eviter le telechargement de Three.js et des fichiers GLB sur tres bas debit.
 * @return {boolean} True si la connexion est lente (saveData, slow-2g, 2g ou downlink < 0.35 Mbps).
 */
export function isSlowConnection() {
  const conn = /** @type {{ saveData?: boolean, effectiveType?: string, downlink?: number }|undefined} */ (
    /** @type {any} */ (navigator)?.connection
  );
  if (!conn) return false;
  if (conn.saveData === true) return true;
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') return true;
  return typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.35;
}

/**
 * @brief Determine si l'appareil affiche la scene 3D WebGL plein ecran ou le secours 2.5D WebP.
 * @return {boolean} True pour le mode WebGL 3D (PC et mobile moderne avec bonne connexion).
 */
export function shouldUseWebGL() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return !reducedMotion && !isLowEndOrMobileDevice() && !isSlowConnection() && isWebGLAvailable();
}

/**
 * @brief Precharge une image WebP avec promesse tolerante aux erreurs.
 * @param {string} src Chemin de l'image.
 * @return {Promise<void>}
 */
function preloadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });
}

/**
 * @brief Charge un fichier GLB via GLTFLoader et le met en cache.
 * @param {any} loader Instance GLTFLoader.
 * @param {string} url URL du modele GLB.
 * @param {'chalet'|'sapin'|'bonhomme'|'pereNoel'} key Cle du cache interne.
 * @return {Promise<any>} Racine du modele charge ou null.
 */
async function loadGlbCached(loader, url, key) {
  if (gltfCache[key]) return gltfCache[key];
  try {
    const gltf = await loader.loadAsync(url);
    gltfCache[key] = gltf.scene;
    return gltf.scene;
  } catch {
    return null;
  }
}

/**
 * @brief Precharge les assets 3D GLB (PC) ou 2.5D WebP (mobile) en signalant la progression.
 * @param {(ratio: number) => void} [onProgress] Rappel [0..1].
 * @return {Promise<void>}
 */
export function preloadSceneAssets(onProgress = () => {}) {
  if (preloadPromise) {
    return preloadPromise.then(() => onProgress(1));
  }

  if (shouldUseWebGL()) {
    preloadPromise = loadThreeDeps()
      .then(({ GLTFLoader }) => {
        const loader = new GLTFLoader();
        let done = 0;
        const total = 4;
        const step = () => {
          done += 1;
          onProgress(done / total);
        };
        return Promise.all([
          loadGlbCached(loader, CHALET_GLB_URL, 'chalet').finally(step),
          loadGlbCached(loader, SAPIN_GLB_URL, 'sapin').finally(step),
          loadGlbCached(loader, BONHOMME_GLB_URL, 'bonhomme').finally(step),
          loadGlbCached(loader, PERE_NOEL_GLB_URL, 'pereNoel').finally(step),
        ]);
      })
      .then(() => onProgress(1));
    return preloadPromise;
  }

  let done = 0;
  const total = 3;
  const step = () => {
    done += 1;
    onProgress(done / total);
  };
  preloadPromise = Promise.all([
    preloadImage(CHALET_25D_URL).finally(step),
    preloadImage(SAPIN_25D_URL).finally(step),
    preloadImage(PERE_NOEL_25D_URL).finally(step),
  ]).then(() => onProgress(1));
  return preloadPromise;
}

/**
 * @brief Calcule le pixelRatio optimal (plafonne a 1.35 sur mobile/compact, 2 sur grand ecran).
 * @return {number} Ratio de pixels adapte.
 */
function computeOptimalPixelRatio() {
  const isMobile = window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
  return Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 2);
}

/**
 * @brief Cree un renderer Three.js plein ecran 100% transparent (zero boite bleue).
 * @param {any} THREE Module Three.js.
 * @param {HTMLCanvasElement} canvas Canvas plein ecran.
 * @return {any} Renderer initialise.
 */
function createFullscreenRenderer(THREE, canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(computeOptimalPixelRatio());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  return renderer;
}

/**
 * @brief Libere geometries et materiaux d'un arbre Three.js.
 * @param {any} root Racine Three.js.
 * @return {void}
 */
function disposeObjectTree(root) {
  root.traverse((node) => {
    if (node.geometry) node.geometry.dispose();
    if (node.material) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) m.dispose();
    }
  });
}

/**
 * @brief Construit le grand vallon enneige 100% integral (bord a bord jusqu'en bas de l'ecran) et ses rochers.
 * @param {any} THREE Module Three.js.
 * @param {any} parent Groupe exterieur.
 * @return {void}
 */
/**
 * @brief Construit un pavillon/esplanade 2027 chaleureux au loin sur l'horizon 3D.
 * @param {any} THREE Module Three.js.
 * @param {any} parent Groupe parent (exteriorGroup).
 * @return {{ group: any, light: any, beamMat: any, coreMat: any, lanternMats: any[] }}
 */
function createDistantBeacon3D(THREE, parent) {
  const group = new THREE.Group();
  group.position.set(8.65, -0.02, -12.6);
  group.rotation.y = -0.46;
  group.scale.setScalar(1.18);

  const terrace = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.85, 0.18, 16),
    new THREE.MeshStandardMaterial({ color: 0xe6eef6, roughness: 0.85 })
  );
  terrace.position.y = 0.08;
  group.add(terrace);

  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.18, 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0x4b2f21, roughness: 0.72 })
  );
  deck.position.y = 0.22;
  group.add(deck);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x3b2317, roughness: 0.7 });
  for (const [px, pz] of [[-0.78, -0.52], [0.78, -0.52], [-0.78, 0.52], [0.78, 0.52]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.32, 6), postMat);
    post.position.set(px, 0.92, pz);
    group.add(post);
  }

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(1.38, 0.72, 6),
    new THREE.MeshStandardMaterial({ color: 0x7b2226, roughness: 0.65 })
  );
  roof.position.y = 1.82;
  roof.rotation.y = Math.PI / 6;
  group.add(roof);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffdf8e,
    transparent: true,
    opacity: 0.65,
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.05, 10), coreMat);
  core.position.y = 0.82;
  group.add(core);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe29a,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.42, 6.2, 12, 1, true), beamMat);
  beam.position.y = 3.85;
  group.add(beam);

  const lanternMats = [];
  const lanternGeo = new THREE.SphereGeometry(0.11, 8, 6);
  for (const [lx, ly, lz] of [[-0.92, 1.38, 0.62], [0.92, 1.38, 0.62], [-1.35, 0.62, 0.25], [1.35, 0.62, 0.25]]) {
    const lm = new THREE.MeshBasicMaterial({ color: 0xffe08a });
    const lMesh = new THREE.Mesh(lanternGeo, lm);
    lMesh.position.set(lx, ly, lz);
    group.add(lMesh);
    lanternMats.push(lm);
  }

  const light = new THREE.PointLight(0xffcb6b, 4.2, 14.0);
  light.position.set(0, 1.35, 0.35);
  group.add(light);

  parent.add(group);
  return { group, light, beamMat, coreMat, lanternMats };
}

function buildSnowGroundAndRocks(THREE, parent) {
  const geo = new THREE.PlaneGeometry(130, 100, 56, 44);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z + 1.2);
    let y = 0;
    if (dist > 2.4) {
      y = 0.13 * Math.sin(x * 0.42) * Math.cos(z * 0.46) + Math.min(0.42, (dist - 2.4) * 0.025);
    }
    if (z < -6.0) {
      const backDepth = Math.min(1, (-6.0 - z) / 26.0);
      y += backDepth * backDepth * (1.85 + 0.55 * Math.cos(x * 0.16));
    }
    if (z > 4.0) {
      y = Math.max(0.02, y * 0.35);
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();

  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8ff,
    roughness: 0.76,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(geo, snowMat);
  ground.position.set(0, -0.02, 4.0);
  parent.add(ground);

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x566882, roughness: 0.85 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf5f8fc, roughness: 0.72 });
  const rockSpots = [
    [-4.3, 0.05, 1.9, 1.05],
    [4.4, 0.05, 2.2, 0.95],
    [-3.1, 0.08, -3.4, 1.15],
  ];
  for (const [rx, ry, rz, sc] of rockSpots) {
    const cluster = new THREE.Group();
    cluster.position.set(rx, ry, rz);
    cluster.scale.setScalar(sc);
    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rockMat);
    r1.scale.set(1.2, 0.72, 1.0);
    r1.position.y = 0.18;
    const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 5), capMat);
    c1.scale.set(1.15, 0.35, 0.95);
    c1.position.y = 0.36;
    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), rockMat);
    r2.position.set(0.34, 0.12, 0.18);
    const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 5), capMat);
    c2.scale.set(1.0, 0.36, 0.9);
    c2.position.set(0.34, 0.25, 0.18);
    cluster.add(r1, c1, r2, c2);
    parent.add(cluster);
  }
}

/**
 * @brief Construit la courbe 3D fluide CatmullRomCurve3 du Pere Noel depuis la pleine Lune
 * jusqu'au passage en gros plan devant la camera puis vers la cheminee du chalet.
 * @param {any} THREE Module Three.js.
 * @param {any} camera Camera perspective active.
 * @return {any} Instance CatmullRomCurve3.
 */
function buildSantaFlightCurve(THREE, camera) {
  const vw = window.innerWidth || 1;
  const vh = window.innerHeight || 1;
  const moonEl = document.querySelector('.night-moon');
  let moonNdcX = 0.72;
  let moonNdcY = 0.72;
  if (moonEl) {
    const r = moonEl.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      moonNdcX = ((r.left + r.width * 0.5) / vw) * 2 - 1;
      moonNdcY = -(((r.top + r.height * 0.5) / vh) * 2 - 1);
    }
  }

  const camY = 2.35;
  const camZ = 9.2;
  const startZ = -17.0;
  const depth = camZ - startZ;
  const halfH = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const halfW = halfH * camera.aspect;
  const moonX = moonNdcX * halfW;
  const moonY = Math.max(3.6, camY + moonNdcY * halfH);
  const spanX = Math.max(0.55, Math.min(1.15, camera.aspect * 0.88));

  return new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(moonX, moonY, startZ),
      new THREE.Vector3(moonX * 0.24 + 1.45 * spanX, 3.85, -5.5),
      new THREE.Vector3(1.85 * spanX, 2.52, 3.0),
      new THREE.Vector3(0.05 * spanX, 2.18, 6.1),
      new THREE.Vector3(-1.85 * spanX, 3.45, 1.4),
      new THREE.Vector3(-0.38, 4.56, -0.72),
      new THREE.Vector3(0.55, 4.75, -0.92),
    ],
    false,
    'centripetal',
    0.5
  );
}

/**
 * @brief Construit la courbe de survol lent au-dessus de la cheminee puis de remontee vers le ciel.
 * @param {any} THREE Module Three.js.
 * @return {any} Instance CatmullRomCurve3 prolongeant exactement la courbe de vol.
 */
function buildSantaChimneyCurve(THREE) {
  return new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.55, 4.75, -0.92),
      new THREE.Vector3(0.74, 4.78, -0.93),
      new THREE.Vector3(1.18, 4.92, -1.04),
      new THREE.Vector3(2.45, 5.58, -2.35),
      new THREE.Vector3(4.80, 6.95, -5.20),
    ],
    false,
    'centripetal',
    0.5
  );
}

/**
 * @brief Monte la vraie scene 3D plein ecran sur PC et mobile moderne.
 * @param {{
 *   countdownScreen: HTMLElement,
 *   midnightScreen: HTMLElement,
 *   isCountdownActive: () => boolean,
 *   isMidnightActive: () => boolean,
 *   isCardActive: () => boolean,
 *   isOutdoorPlay?: () => boolean,
 *   onSnowHit: () => void,
 *   onOpenGift: () => void,
 *   onSelectVinyl?: () => void,
 *   onExitSnow?: () => void,
 *   onReturnCabin?: () => void,
 *   emitGoldTrail?: (x: number, y: number, count?: number) => void,
 *   onParallax?: (nx: number, ny: number) => void
 * }} opts Configuration et callbacks.
 * @return {{ setZoom: (progress: number) => void, setMidnightPhase: (phase: string) => void, setInteriorFocus: (focus: 'tree'|'vinyl') => void, setMusicPlaying: (playing: boolean) => void, triggerGiftOpen: () => void, destroy: () => void }}
 */
function mountFullscreenWebGL(opts) {
  const canvas = document.createElement('canvas');
  canvas.id = 'scene-3d-canvas';
  canvas.className = 'scene-3d-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.classList.add('mode-webgl');
  document.body.insertBefore(canvas, document.getElementById('stage'));

  const snowCounterEl = document.getElementById('snow-counter');
  const snowResetBtn = document.getElementById('btn-snow-reset');
  const snowGuideEl = document.getElementById('snow-guide');
  const orbitGuideEl = document.getElementById('orbit-guide');
  const salonLookGuideEl = document.getElementById('salon-look-guide');
  const markGuideUsed = (el) => {
    if (el && el.dataset.used !== 'true') el.dataset.used = 'true';
  };
  const totalTargets = 3;

  let disposed = false;
  let targetZoom = 0;
  let currentZoom = 0;
  let midnightPhase = 'idle';
  let phaseElapsed = 0;
  let giftOpenAnim = false;
  let giftOpenT = 0;
  let interiorFocus = /** @type {'tree'|'vinyl'} */ ('tree');
  let focusBlend = 0;
  let musicPlaying = false;
  let isDayTheme = false;
  let newYearUrgency = 0.16;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pendingDropMode = /** @type {'reset'|'start'|'settle'|null} */ (null);
  /** @type {any} */
  let interiorRef = null;
  /** @type {any} */
  let santaCurve = null;
  /** @type {any} */
  let santaChimneyCurve = null;
  let cleanupInner = () => {};
  let resetSnowmenFn = () => {};
  let startCabinEntryFn = /** @type {(mode: 'door'|'window'|'chimney', winSide?: 'left'|'right'|'attic') => boolean} */ (() => false);
  const chimneyPlunged = [false, false, false];
  /** @type {Array<{ x: number, y: number, z: number }|null>} */
  const chimneyGiftOrigins = [null, null, null];
  let chimneyFlash = 0;

  const updateSnowHud = (knocked) => {
    if (snowCounterEl) {
      snowCounterEl.textContent =
        knocked >= totalTargets
          ? `${totalTargets}/${totalTargets} · Bravo ! Secoue encore les sapins`
          : `${knocked}/${totalTargets} · Glisse en bas · Secoue sapins & bonhommes`;
    }
    if (snowResetBtn) {
      snowResetBtn.dataset.complete = String(knocked >= totalTargets);
    }
  };
  updateSnowHud(0);

  loadThreeDeps().then(({ THREE, GLTFLoader }) => {
    if (disposed) return;

    let renderer;
    try {
      renderer = createFullscreenRenderer(THREE, canvas);
    } catch {
      opts.onWebGLFallback?.();
      return;
    }
    const onContextLost = (ev) => {
      ev.preventDefault();
      if (!disposed) opts.onWebGLFallback?.();
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);
    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
    camera.position.set(0, 2.8, 11.4);
    camera.lookAt(0, 3.05, -0.4);

    // Eclairage lumineux, feerique et chaleureux (adapte dynamiquement jour / nuit)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x7c93b8, 1.85);
    scene.add(hemiLight);
    const moonDir = new THREE.DirectionalLight(0xeef6ff, 1.65);
    moonDir.position.set(-5.5, 9.0, 6.0);
    scene.add(moonDir);

    const warmRim = new THREE.DirectionalLight(0xffe0a3, 1.25);
    warmRim.position.set(5.5, 5.0, -4.5);
    scene.add(warmRim);

    const windowGlow = new THREE.PointLight(0xffd27a, 4.4, 12.0);
    windowGlow.position.set(0, 1.35, 1.4);
    scene.add(windowGlow);

    // Groupe Exterieur (Ecran 1 + debut Ecran 2)
    const exteriorGroup = new THREE.Group();
    scene.add(exteriorGroup);
    const entryHoverLight = new THREE.PointLight(0xffe29a, 0, 3.6);
    exteriorGroup.add(entryHoverLight);
    buildSnowGroundAndRocks(THREE, exteriorGroup);
    const distantBeacon = createDistantBeacon3D(THREE, exteriorGroup);

    // 3 Bonhommes de neige 3D cibles
    const snowmanTargets = [
      { x: -2.25, z: 2.35, scale: 0.78, rotY: 0.25 },
      { x: 1.45, z: 2.75, scale: 0.76, rotY: -0.18 },
      { x: 3.05, z: 1.95, scale: 0.74, rotY: -0.38 },
    ].map((cfg) => {
      const pivot = new THREE.Group();
      pivot.position.set(cfg.x, 0, cfg.z);
      pivot.rotation.y = cfg.rotY;
      exteriorGroup.add(pivot);
      return { pivot, cfg, state: 'standing', fallAngle: 0, fallDir: 1 };
    });

    // 4 Sapins 3D autour du chalet
    const treePositions = [
      { x: -3.55, z: -2.15, scale: 0.92, wobble: 0 },
      { x: 3.65, z: -1.95, scale: 0.98, wobble: 0 },
      { x: -4.9, z: 0.35, scale: 0.76, wobble: 0 },
      { x: 4.85, z: 0.55, scale: 0.80, wobble: 0 },
    ];
    const treeAnchors = treePositions.map((tp) => {
      const g = new THREE.Group();
      g.position.set(tp.x, 0, tp.z);
      g.scale.setScalar(tp.scale);
      exteriorGroup.add(g);
      return { group: g, wobble: 0, hitCooldown: 0 };
    });

    // Pere Noel + traineau 3D + lumiere hero rapprochee + sillage d'etoiles 3D
    const santaPivot = new THREE.Group();
    santaPivot.visible = false;
    scene.add(santaPivot);

    const santaHeroLight = new THREE.PointLight(0xffe4a8, 0, 11.0);
    scene.add(santaHeroLight);

    /** @type {any} */
    let reindeerWing = null;
    /** @type {any} */
    let reindeerLead = null;

    const sleighSparks = [];
    const sparkGeoStar = new THREE.OctahedronGeometry(0.055, 0);
    const sparkMatBright = new THREE.MeshBasicMaterial({ color: 0xffe89e });
    const sparkMatWarm = new THREE.MeshBasicMaterial({ color: 0xe8be6a });
    const emitSleighSparks3D = (origin, count) => {
      for (let i = 0; i < count; i += 1) {
        if (sleighSparks.length >= 84) {
          const oldest = sleighSparks.shift();
          if (oldest) scene.remove(oldest.mesh);
        }
        const mesh = new THREE.Mesh(sparkGeoStar, i % 2 === 0 ? sparkMatBright : sparkMatWarm);
        mesh.position.set(
          origin.x + (Math.random() - 0.5) * 0.48,
          origin.y + (Math.random() - 0.5) * 0.32 + 0.12,
          origin.z + (Math.random() - 0.5) * 0.48
        );
        scene.add(mesh);
        sleighSparks.push({
          mesh,
          vx: (Math.random() - 0.5) * 0.9,
          vy: -0.25 + Math.random() * 0.75,
          vz: (Math.random() - 0.5) * 0.9,
          spin: (Math.random() - 0.5) * 8,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.55,
        });
      }
    };

    // Cadeaux 3D avec rubans et noeud tombant dans la cheminee + anneau/flash dore + fumee
    const chimneyGiftSpecs = [
      { w: 0.34, h: 0.28, d: 0.34, boxColor: 0xc82333, ribbonColor: 0xe8be6a, x: 0, z: 0, rotY: 0.2 },
      { w: 0.30, h: 0.25, d: 0.30, boxColor: 0x1b5e3f, ribbonColor: 0xe8be6a, x: 0, z: 0, rotY: -0.3 },
      { w: 0.30, h: 0.25, d: 0.30, boxColor: 0xfffdf9, ribbonColor: 0xc82333, x: 0, z: 0, rotY: 0.45 },
    ];
    const chimneyGifts = chimneyGiftSpecs.map((spec) => {
      const gm = createGiftMesh3D(THREE, spec);
      gm.scale.setScalar(1.05);
      gm.visible = false;
      exteriorGroup.add(gm);
      return gm;
    });

    const chimneyRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe29a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const chimneyRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.34, 24), chimneyRingMat);
    chimneyRing.rotation.x = -Math.PI / 2;
    chimneyRing.position.set(0.72, 3.16, -0.92);
    chimneyRing.visible = false;
    exteriorGroup.add(chimneyRing);

    const chimneyFlashLight = new THREE.PointLight(0xffcb6b, 0, 5.5);
    chimneyFlashLight.position.set(0.72, 3.28, -0.92);
    exteriorGroup.add(chimneyFlashLight);

    const smokePuffs = [];
    for (let i = 0; i < 9; i += 1) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshBasicMaterial({
          color: 0xeef5ff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      puff.visible = false;
      exteriorGroup.add(puff);
      smokePuffs.push({ mesh: puff, life: i / 9 });
    }

    // Interieur du chalet (Ecran 2 phase tree/gifts/ready)
    const interior = buildCabinInterior(THREE);
    interiorRef = interior;
    if (pendingDropMode) {
      setInteriorGiftsDropMode(interior, pendingDropMode);
      pendingDropMode = null;
    }
    scene.add(interior.group);
    renderer.compile(scene, camera);

    // Chargement des 4 GLB
    const chaletMeshes = [];
    const loader = new GLTFLoader();
    loadGlbCached(loader, CHALET_GLB_URL, 'chalet').then((proto) => {
      if (disposed || !proto) return;
      const chalet = proto.clone(true);
      chalet.position.set(0, -0.02, -1.15);
      chalet.scale.setScalar(1.06);
      chalet.traverse((node) => {
        if (node.isMesh) {
          node.userData.isChalet = true;
          const nm = node.name || '';
          if (nm.includes('Chimney')) {
            node.userData.entryMode = 'chimney';
          } else if (nm.includes('Win')) {
            node.userData.entryMode = 'window';
            node.userData.winSide = nm.includes('FrontL') || nm.includes('SideL')
              ? 'left'
              : nm.includes('Attic')
                ? 'attic'
                : 'right';
          } else {
            node.userData.entryMode = 'door';
          }
          chaletMeshes.push(node);
        }
      });
      enhanceChaletMaterials(THREE, chalet);
      exteriorGroup.add(chalet);
    });
    loadGlbCached(loader, SAPIN_GLB_URL, 'sapin').then((proto) => {
      if (disposed || !proto) return;
      for (const ta of treeAnchors) {
        ta.group.add(proto.clone(true));
      }
      const bigTree = proto.clone(true);
      bigTree.scale.setScalar(0.72);
      interior.treeAnchor.add(bigTree);
    });
    loadGlbCached(loader, BONHOMME_GLB_URL, 'bonhomme').then((proto) => {
      if (disposed || !proto) return;
      for (const sm of snowmanTargets) {
        const model = proto.clone(true);
        model.scale.setScalar(sm.cfg.scale);
        sm.pivot.add(model);
      }
    });
    loadGlbCached(loader, PERE_NOEL_GLB_URL, 'pereNoel').then((proto) => {
      if (disposed || !proto) return;
      const santa = proto.clone(true);
      santa.scale.setScalar(0.76);
      reindeerWing = santa.getObjectByName('Reindeer_1_Group') || null;
      reindeerLead = santa.getObjectByName('Reindeer_2_Group') || null;
      santaPivot.add(santa);
    });

    // Boules de neige 3D et particules d'eclat
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
    const particleMatSnow = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const particleMatGold = new THREE.MeshBasicMaterial({ color: 0xffd26a });
    const previewBall = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), ballMat);
    previewBall.visible = false;
    exteriorGroup.add(previewBall);

    const activeBalls = [];
    const burstParticles = [];
    const snowSplats = [];
    const snowTracks = [];
    const splatMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.72, metalness: 0.0 });
    const splatGeo = new THREE.SphereGeometry(0.18, 10, 7);
    const splatDropGeo = new THREE.SphereGeometry(0.06, 7, 5);
    const trackCanvas = document.createElement('canvas');
    trackCanvas.width = 64;
    trackCanvas.height = 64;
    const tCtx = trackCanvas.getContext('2d');
    if (tCtx) {
      const grad = tCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0, 'rgba(112, 130, 154, 0.56)');
      grad.addColorStop(0.55, 'rgba(144, 162, 186, 0.32)');
      grad.addColorStop(1, 'rgba(205, 220, 238, 0)');
      tCtx.fillStyle = grad;
      tCtx.fillRect(0, 0, 64, 64);
    }
    const trackTex = new THREE.CanvasTexture(trackCanvas);
    const trackMatBase = new THREE.MeshBasicMaterial({
      map: trackTex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const trackGeo = new THREE.CircleGeometry(0.18, 12);
    const lastTrackPos = new THREE.Vector3(999, 0, 999);
    const ballRaycaster = new THREE.Raycaster();
    const segDir = new THREE.Vector3();
    const prevBallPos = new THREE.Vector3();
    const worldNormal = new THREE.Vector3();
    const splatTarget = new THREE.Vector3();
    let knockedCount = 0;

    const addSnowTrack3D = (pos, scaleFactor) => {
      if (lastTrackPos.distanceTo(pos) < 0.11) return;
      lastTrackPos.copy(pos);
      if (snowTracks.length >= 160) {
        const old = snowTracks.shift();
        exteriorGroup.remove(old.mesh);
        old.mesh.material.dispose();
      }
      const mat = trackMatBase.clone();
      const disc = new THREE.Mesh(trackGeo, mat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(pos.x, 0.095, pos.z);
      disc.scale.set(0.6 + scaleFactor * 0.52, 0.6 + scaleFactor * 0.52, 1);
      disc.renderOrder = 2;
      exteriorGroup.add(disc);
      snowTracks.push({ mesh: disc, life: 0, maxLife: 4.2 });
    };

    const spawnChaletSplat3D = (hitPoint, normal, scaleFactor) => {
      if (snowSplats.length >= 32) {
        const old = snowSplats.shift();
        exteriorGroup.remove(old);
      }
      const g = new THREE.Group();
      const main = new THREE.Mesh(splatGeo, splatMat);
      main.scale.set(0.95 + scaleFactor * 0.35, 0.88 + scaleFactor * 0.25, 0.09);
      g.add(main);
      for (let k = 0; k < 2; k += 1) {
        const drop = new THREE.Mesh(splatDropGeo, splatMat);
        const ang = (k === 0 ? 0.9 : 3.7) + Math.random() * 1.1;
        drop.position.set(Math.cos(ang) * 0.20, Math.sin(ang) * 0.18, 0.01);
        drop.scale.set(1, 0.85, 0.14);
        g.add(drop);
      }
      g.position.copy(hitPoint).addScaledVector(normal, 0.025);
      splatTarget.copy(g.position).add(normal);
      g.lookAt(splatTarget);
      exteriorGroup.add(g);
      snowSplats.push(g);
    };

    const spawnBurst3D = (origin, count) => {
      for (let i = 0; i < count; i += 1) {
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 5, 4),
          i % 4 === 0 ? particleMatGold : particleMatSnow
        );
        mesh.position.copy(origin);
        exteriorGroup.add(mesh);
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 3.4;
        burstParticles.push({
          mesh,
          vx: Math.cos(ang) * spd,
          vy: 2.0 + Math.random() * 3.2,
          vz: Math.sin(ang) * spd,
          life: 0,
          maxLife: 0.7 + Math.random() * 0.4,
        });
      }
    };

    resetSnowmenFn = () => {
      knockedCount = 0;
      for (const sm of snowmanTargets) {
        sm.state = 'standing';
        sm.fallAngle = 0;
        sm.pivot.rotation.set(0, sm.cfg.rotY, 0);
      }
      for (const sp of snowSplats) exteriorGroup.remove(sp);
      snowSplats.length = 0;
      for (const tr of snowTracks) {
        exteriorGroup.remove(tr.mesh);
        tr.mesh.material.dispose();
      }
      snowTracks.length = 0;
      lastTrackPos.set(999, 0, 999);
      updateSnowHud(0);
    };
    snowResetBtn?.addEventListener('click', resetSnowmenFn);

    // Interactions : Orbite / Look-around / Jeu boule de neige / Raycast cadeau
    const raycaster = new THREE.Raycaster();
    const snowPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.18);
    const ndc = new THREE.Vector2();
    const hitPoint = new THREE.Vector3();

    let orbitYaw = 0;
    let orbitPitch = 0;
    let targetOrbitYaw = 0;
    let targetOrbitPitch = 0;
    let interiorYaw = 0;
    let interiorPitch = 0;
    let targetInteriorYaw = 0;
    let targetInteriorPitch = 0;
    let isDoorHovered = false;

    const drag = {
      mode: /** @type {'none'|'snow'|'orbit'|'look'} */ ('none'),
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      dist: 0,
      vx: 0,
      vy: 0,
      hitTarget: /** @type {'none'|'gift'|'vinyl'|'door'|'chalet'} */ ('none'),
      entryChoice: /** @type {{ mode: 'door'|'window'|'chimney', winSide: 'left'|'right'|'attic' }} */ ({ mode: 'door', winSide: 'right' }),
    };

    const entryDive = {
      active: false,
      mode: /** @type {'door'|'window'|'chimney'} */ ('door'),
      winSide: /** @type {'left'|'right'|'attic'} */ ('right'),
      t: 0,
      flashed: false,
      startCam: new THREE.Vector3(),
      startLook: new THREE.Vector3(0, 1.8, -0.8),
      targetCam: new THREE.Vector3(),
      targetLook: new THREE.Vector3(),
      apexCam: new THREE.Vector3(),
    };
    const interiorEntry = {
      active: false,
      t: 0,
      fromCam: new THREE.Vector3(),
      fromLook: new THREE.Vector3(),
    };
    let hoverEntryIntensity = 0;

    const getEntryCoords = (mode, winSide) => {
      if (mode === 'chimney') {
        return {
          apex: new THREE.Vector3(0.72, 4.95, 1.15),
          end: new THREE.Vector3(0.72, 3.08, -0.90),
          look: new THREE.Vector3(0.72, 1.2, -0.92),
          insideCam: new THREE.Vector3(-2.35, 1.18, 0.92),
          insideLook: new THREE.Vector3(0.15, 1.48, -1.0),
        };
      }
      if (mode === 'window') {
        const wx = winSide === 'left' ? -0.78 : winSide === 'attic' ? 0.0 : 0.78;
        const wy = winSide === 'attic' ? 2.10 : 1.00;
        const insideX = winSide === 'left' ? -1.85 : winSide === 'attic' ? 0.2 : 1.85;
        const insideY = winSide === 'attic' ? 2.55 : 2.02;
        return {
          apex: new THREE.Vector3(wx * 1.15, wy + 0.42, 2.35),
          end: new THREE.Vector3(wx, wy, 0.35),
          look: new THREE.Vector3(wx, wy, -0.45),
          insideCam: new THREE.Vector3(insideX, insideY, 1.68),
          insideLook: new THREE.Vector3(-wx * 0.22, 1.22, -1.0),
        };
      }
      return {
        apex: new THREE.Vector3(0, 1.42, 2.8),
        end: new THREE.Vector3(0, 0.88, 0.36),
        look: new THREE.Vector3(0, 0.84, -0.45),
        insideCam: new THREE.Vector3(-1.58, 1.82, 3.35),
        insideLook: new THREE.Vector3(0.05, 1.28, -1.0),
      };
    };

    const startEntryDive3D = (mode, winSide = 'right') => {
      if (entryDive.active) return false;
      const cfg = getEntryCoords(mode, winSide);
      entryDive.active = true;
      entryDive.mode = mode;
      entryDive.winSide = winSide;
      entryDive.t = 0;
      entryDive.flashed = false;
      entryDive.startCam.copy(camera.position);
      entryDive.startLook.set(0, 1.75, -0.65);
      entryDive.apexCam.copy(cfg.apex);
      entryDive.targetCam.copy(cfg.end);
      entryDive.targetLook.copy(cfg.look);
      interiorEntry.fromCam.copy(cfg.insideCam);
      interiorEntry.fromLook.copy(cfg.insideLook);
      targetInteriorYaw = 0;
      targetInteriorPitch = 0;
      interiorYaw = 0;
      interiorPitch = 0;
      hoverEntryIntensity = 0;
      previewBall.visible = false;
      return true;
    };
    startCabinEntryFn = startEntryDive3D;

    const projectScreenToSnow = (clientX, clientY, outVec) => {
      ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.ray.intersectPlane(snowPlane, outVec);
      if (!hit) {
        outVec.set(ndc.x * 4.5, 0.2, 4.5);
      }
      outVec.x = Math.max(-6, Math.min(6, outVec.x));
      outVec.z = Math.max(0.5, Math.min(6.4, outVec.z));
      outVec.y = 0.22;
    };

    const hitTestInterior = (clientX, clientY) => {
      if (!interior.group.visible) return 'none';
      ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.intersectObjects(interior.giftMeshes, true).length > 0) return 'gift';
      if (raycaster.intersectObjects(interior.vinylMeshes, true).length > 0) return 'vinyl';
      if (interior.doorMeshes?.length && raycaster.intersectObjects(interior.doorMeshes, true).length > 0) return 'door';
      return 'none';
    };

    const hitTestChaletEntry = (clientX, clientY) => {
      if (!chaletMeshes.length || !exteriorGroup.visible) return null;
      ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(chaletMeshes, true);
      if (!hits.length) return null;
      const pt = hits[0].point;
      const nm = hits[0].object.name || '';
      if (nm.includes('Brick') || pt.y >= 2.25) {
        return { mode: /** @type {'chimney'} */ ('chimney'), winSide: /** @type {'right'} */ ('right'), point: pt };
      }
      if (nm.includes('Window') || Math.abs(pt.x) >= 0.45 && pt.y >= 0.72 && pt.y <= 1.45) {
        const winSide = pt.x < -0.35 ? 'left' : pt.y >= 1.7 ? 'attic' : 'right';
        return { mode: /** @type {'window'} */ ('window'), winSide: /** @type {'left'|'right'|'attic'} */ (winSide), point: pt };
      }
      return { mode: /** @type {'door'} */ ('door'), winSide: /** @type {'right'} */ ('right'), point: pt };
    };

    const onPointerDown = (ev) => {
      if (opts.isCardActive() || entryDive.active) return;
      if (ev.pointerType === 'touch') {
        try {
          canvas.setPointerCapture(ev.pointerId);
        } catch {
          // Ignore si le pointeur ne supporte pas la capture.
        }
      }
      drag.startX = ev.clientX;
      drag.startY = ev.clientY;
      drag.lastX = ev.clientX;
      drag.lastY = ev.clientY;
      drag.dist = 0;
      drag.hitTarget = 'none';

      if (opts.isMidnightActive()) {
        if (midnightPhase === 'choose-entry') {
          const chaletHit = hitTestChaletEntry(ev.clientX, ev.clientY);
          if (chaletHit) {
            drag.hitTarget = 'chalet';
            drag.entryChoice = { mode: chaletHit.mode, winSide: chaletHit.winSide };
            canvas.style.cursor = 'pointer';
          }
          return;
        }
        drag.hitTarget = hitTestInterior(ev.clientX, ev.clientY);
        drag.mode = 'look';
        canvas.style.cursor = drag.hitTarget === 'none' ? 'grabbing' : 'pointer';
        return;
      }

      if (!opts.isCountdownActive()) return;
      const chaletHit = opts.isOutdoorPlay?.() ? hitTestChaletEntry(ev.clientX, ev.clientY) : null;
      const isChalet = Boolean(chaletHit);
      if (chaletHit) {
        drag.hitTarget = 'chalet';
        drag.entryChoice = { mode: chaletHit.mode, winSide: chaletHit.winSide };
      }
      if (ev.clientY >= window.innerHeight * 0.52) {
        drag.mode = 'snow';
        drag.vx = 0;
        drag.vy = 0;
        projectScreenToSnow(ev.clientX, ev.clientY, hitPoint);
        previewBall.position.copy(hitPoint);
        previewBall.scale.setScalar(0.52);
        previewBall.visible = true;
        lastTrackPos.set(999, 0, 999);
        addSnowTrack3D(hitPoint, 0.52);
      } else {
        drag.mode = 'orbit';
        canvas.style.cursor = isChalet ? 'pointer' : 'grabbing';
      }
    };

    const onPointerMove = (ev) => {
      if (opts.isCardActive()) {
        canvas.style.cursor = '';
        isDoorHovered = false;
        return;
      }

      if (opts.isMidnightActive()) {
        if (midnightPhase === 'choose-entry' && !entryDive.active) {
          const hoverHit = hitTestChaletEntry(ev.clientX, ev.clientY);
          if (hoverHit) {
            canvas.style.cursor = 'pointer';
            entryHoverLight.position.copy(hoverHit.point).add(new THREE.Vector3(0, 0.12, 0.45));
            hoverEntryIntensity = hoverHit.mode === 'chimney' ? 4.2 : 3.2;
          } else {
            hoverEntryIntensity = 0;
            canvas.style.cursor = '';
          }
          return;
        }
        if (drag.mode === 'look') {
          const dx = ev.clientX - drag.lastX;
          const dy = ev.clientY - drag.lastY;
          drag.dist += Math.hypot(dx, dy);
          targetInteriorYaw = Math.max(-0.52, Math.min(0.52, targetInteriorYaw - dx * 0.004));
          targetInteriorPitch = Math.max(-0.22, Math.min(0.24, targetInteriorPitch - dy * 0.003));
          drag.lastX = ev.clientX;
          drag.lastY = ev.clientY;
          if (drag.dist > 8) markGuideUsed(salonLookGuideEl);
          opts.onParallax?.(targetInteriorYaw / 0.52, -targetInteriorPitch / 0.24);
          return;
        }
        // Simple deplacement de la souris : curseur stable, uniquement hover sur objets 3D
        const hovered = hitTestInterior(ev.clientX, ev.clientY);
        isDoorHovered = hovered === 'door';
        canvas.style.cursor = hovered === 'none' ? 'grab' : 'pointer';
        return;
      }

      isDoorHovered = false;
      if (!opts.isCountdownActive()) {
        canvas.style.cursor = '';
        return;
      }
      if (drag.mode === 'snow') {
        const step = Math.hypot(ev.clientX - drag.lastX, ev.clientY - drag.lastY);
        drag.vx = ev.clientX - drag.lastX;
        drag.vy = ev.clientY - drag.lastY;
        drag.lastX = ev.clientX;
        drag.lastY = ev.clientY;
        drag.dist += step;
        projectScreenToSnow(ev.clientX, ev.clientY, hitPoint);
        previewBall.position.copy(hitPoint);
        // Croissance progressive et naturelle de la boule de neige en roulant
        const ballScale = Math.min(1.52, 0.52 + drag.dist * 0.0022);
        previewBall.scale.setScalar(ballScale);
        addSnowTrack3D(hitPoint, ballScale);
      } else if (drag.mode === 'orbit') {
        const dx = ev.clientX - drag.lastX;
        const dy = ev.clientY - drag.lastY;
        drag.dist += Math.hypot(dx, dy);
        targetOrbitYaw = Math.max(-0.45, Math.min(0.45, targetOrbitYaw + dx * 0.0035));
        targetOrbitPitch = Math.max(-0.14, Math.min(0.14, targetOrbitPitch + dy * 0.002));
        drag.lastX = ev.clientX;
        drag.lastY = ev.clientY;
        if (drag.dist > 8) markGuideUsed(orbitGuideEl);
        opts.onParallax?.(targetOrbitYaw / 0.45, -targetOrbitPitch / 0.14);
      } else if (opts.isOutdoorPlay?.() && !entryDive.active) {
        const hoverHit = hitTestChaletEntry(ev.clientX, ev.clientY);
        if (hoverHit) {
          canvas.style.cursor = 'pointer';
          entryHoverLight.position.copy(hoverHit.point).add(new THREE.Vector3(0, 0.12, 0.45));
          hoverEntryIntensity = hoverHit.mode === 'chimney' ? 4.2 : 3.2;
        } else {
          hoverEntryIntensity = 0;
          canvas.style.cursor = ev.clientY >= window.innerHeight * 0.52 ? 'crosshair' : 'grab';
        }
      } else {
        hoverEntryIntensity = 0;
        canvas.style.cursor = ev.clientY >= window.innerHeight * 0.52 ? 'crosshair' : 'grab';
      }
    };

    const onDeviceOrientation = (ev) => {
      if (opts.isCardActive() || ev.gamma === null || ev.beta === null) return;
      const gx = Math.max(-1, Math.min(1, ev.gamma / 28));
      const gy = Math.max(-1, Math.min(1, (ev.beta - 46) / 28));
      opts.onParallax?.(gx, gy);
      if (opts.isCountdownActive() && drag.mode === 'none') {
        targetOrbitYaw = gx * 0.32;
        targetOrbitPitch = -gy * 0.11;
      } else if (opts.isMidnightActive() && drag.mode === 'none') {
        targetInteriorYaw = -gx * 0.38;
        targetInteriorPitch = -gy * 0.16;
      }
    };

    const launch3DBall = (releaseClientX) => {
      previewBall.visible = false;
      markGuideUsed(snowGuideEl);
      const startPos = previewBall.position.clone();
      const scale = previewBall.scale.x;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.18 * scale, 12, 8), ballMat);
      ball.position.copy(startPos);
      exteriorGroup.add(ball);

      // Viser dans la scene (vers -Z) selon le glissement ou le prochain bonhomme debout
      const standing = snowmanTargets.find((s) => s.state === 'standing');
      const swipeX = drag.vx || (releaseClientX - drag.startX) * 0.16;
      let vx = Math.max(-8, Math.min(8, swipeX * 0.24));
      let vz = -6.8 - Math.min(4.2, Math.max(0, -drag.vy) * 0.30);
      let vy = 4.4;

      if (Math.hypot(drag.vx, drag.vy) < 4 && standing) {
        const dx = standing.pivot.position.x - startPos.x;
        const dz = standing.pivot.position.z - startPos.z;
        const flightTime = 0.62;
        vx = dx / flightTime;
        vz = dz / flightTime;
        vy = (0.75 - startPos.y + 0.5 * 13.5 * flightTime * flightTime) / flightTime;
      }

      activeBalls.push({ mesh: ball, vx, vy, vz, radius: 0.18 * scale, life: 0 });
    };

    const onPointerUp = (ev) => {
      const wasClick = drag.dist < 10;
      const hit = drag.hitTarget;
      const mode = drag.mode;
      drag.mode = 'none';
      drag.hitTarget = 'none';

      if (wasClick && hit === 'chalet' && (opts.isOutdoorPlay?.() || midnightPhase === 'choose-entry')) {
        previewBall.visible = false;
        opts.onReturnCabin?.(drag.entryChoice.mode, drag.entryChoice.winSide);
        return;
      }
      if (mode === 'snow') {
        launch3DBall(ev.clientX);
        return;
      }
      if (wasClick) {
        if (hit === 'gift') opts.onOpenGift();
        else if (hit === 'vinyl') opts.onSelectVinyl?.();
        else if (hit === 'door') opts.onExitSnow?.();
      }
      canvas.style.cursor = opts.isMidnightActive() || opts.isCountdownActive() ? 'grab' : '';
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });

    const applyResponsiveCameraFov = () => {
      const aspect = (window.innerWidth || 1) / (window.innerHeight || 1);
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? Math.min(48, 40 + (1 - aspect) * 14) : 40;
      camera.updateProjectionMatrix();
      santaCurve = null;
    };
    applyResponsiveCameraFov();

    const onResize = () => {
      if (disposed) return;
      renderer.setPixelRatio(computeOptimalPixelRatio());
      applyResponsiveCameraFov();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    };
    window.addEventListener('resize', onResize, { passive: true });

    let rafId = 0;
    const clock = new THREE.Clock();
    const tmpVec = new THREE.Vector3();
    const aheadVec = new THREE.Vector3();
    const behindVec = new THREE.Vector3();
    const tPrevVec = new THREE.Vector3();
    const tNextVec = new THREE.Vector3();
    const treeCamPos = new THREE.Vector3(0, 1.92, 4.15);
    const vinylCamPos = new THREE.Vector3(1.66, 1.48, 0.08);
    const treeLookVec = new THREE.Vector3();
    const vinylLookVec = new THREE.Vector3();
    const blendedLookVec = new THREE.Vector3();
    const hornWorldVec = new THREE.Vector3();
    let chimneySparkCooldown = 0;
    let lastWallMs = performance.now();

    const stepSleighSparks = (dt) => {
      for (let i = sleighSparks.length - 1; i >= 0; i -= 1) {
        const sp = sleighSparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          scene.remove(sp.mesh);
          sleighSparks.splice(i, 1);
          continue;
        }
        const ratio = 1 - sp.life / sp.maxLife;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.mesh.rotation.y += sp.spin * dt;
        sp.mesh.rotation.z += sp.spin * 0.7 * dt;
        sp.mesh.scale.setScalar(ratio * (0.65 + 0.35 * Math.sin(sp.life * 22)));
      }
    };

    const stepSnowballPhysics = (dt) => {
      for (let i = snowTracks.length - 1; i >= 0; i -= 1) {
        const tr = snowTracks[i];
        tr.life += dt;
        if (tr.life >= tr.maxLife) {
          exteriorGroup.remove(tr.mesh);
          tr.mesh.material.dispose();
          snowTracks.splice(i, 1);
          continue;
        }
        const fade = 1 - tr.life / tr.maxLife;
        tr.mesh.material.opacity = 0.66 * Math.min(1, fade * 1.4);
      }

      for (let i = activeBalls.length - 1; i >= 0; i -= 1) {
        const b = activeBalls[i];
        b.life += dt;
        prevBallPos.copy(b.mesh.position);
        b.vy -= 13.5 * dt;
        b.mesh.position.x += b.vx * dt;
        b.mesh.position.y += b.vy * dt;
        b.mesh.position.z += b.vz * dt;

        // Collision exacte avec le chalet : stoppe la boule et laisse une tache blanche
        if (chaletMeshes.length > 0) {
          segDir.subVectors(b.mesh.position, prevBallPos);
          const segLen = segDir.length();
          if (segLen > 0.0001) {
            segDir.multiplyScalar(1 / segLen);
            ballRaycaster.set(prevBallPos, segDir);
            ballRaycaster.near = 0;
            ballRaycaster.far = segLen + b.radius * 0.85;
            const hits = ballRaycaster.intersectObjects(chaletMeshes, true);
            if (hits.length > 0) {
              const hit = hits[0];
              if (hit.face?.normal) {
                worldNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
              } else {
                worldNormal.set(0, 0, 1);
              }
              spawnChaletSplat3D(hit.point, worldNormal, b.radius / 0.18);
              spawnBurst3D(hit.point, 14);
              opts.onSnowHit?.();
              exteriorGroup.remove(b.mesh);
              activeBalls.splice(i, 1);
              continue;
            }
          }
        }

        if (b.mesh.position.y < b.radius) {
          b.mesh.position.y = b.radius;
          b.vy = Math.abs(b.vy) * 0.35;
          b.vx *= 0.85;
          b.vz *= 0.85;
          if (b.vy < 0.6) b.vy = 0;
        }

        // Collision avec les 3 bonhommes 3D
        for (const sm of snowmanTargets) {
          if (sm.state !== 'standing') continue;
          const dx = b.mesh.position.x - sm.pivot.position.x;
          const dz = b.mesh.position.z - sm.pivot.position.z;
          if (Math.hypot(dx, dz) < 0.68 && b.mesh.position.y < 1.6) {
            sm.state = 'falling';
            sm.fallDir = b.vx >= 0 ? -1 : 1;
            knockedCount += 1;
            updateSnowHud(knockedCount);
            opts.onSnowHit();
            spawnBurst3D(new THREE.Vector3(sm.pivot.position.x, 0.8, sm.pivot.position.z), 24);
            b.vx *= 0.45;
            b.vz *= 0.45;
          }
        }

        // Collision bonus avec les 4 sapins (secousse douce 2 axes + neige)
        for (const ta of treeAnchors) {
          if (ta.hitCooldown > 0) continue;
          const dx = b.mesh.position.x - ta.group.position.x;
          const dz = b.mesh.position.z - ta.group.position.z;
          if (Math.hypot(dx, dz) < 1.15 && b.mesh.position.y < 3.2) {
            ta.wobble = 0.24;
            ta.hitCooldown = 0.35;
            opts.onSnowHit?.();
            spawnBurst3D(
              new THREE.Vector3(ta.group.position.x, Math.max(0.9, b.mesh.position.y), ta.group.position.z),
              18
            );
            b.vz *= -0.28;
            b.vx *= 0.65;
          }
        }

        if (b.life > 3.5 || b.mesh.position.z < -8) {
          exteriorGroup.remove(b.mesh);
          activeBalls.splice(i, 1);
        }
      }

      for (const sm of snowmanTargets) {
        if (sm.state === 'falling') {
          sm.fallAngle += (1.36 - sm.fallAngle) * Math.min(1, dt * 8.5);
          sm.pivot.rotation.z = sm.fallDir * sm.fallAngle;
          if (sm.fallAngle > 1.32) sm.state = 'fallen';
        }
      }

      for (const ta of treeAnchors) {
        if (ta.hitCooldown > 0) ta.hitCooldown = Math.max(0, ta.hitCooldown - dt);
        if (ta.wobble > 0.002) {
          ta.wobble *= Math.pow(0.08, dt);
          ta.group.rotation.z = Math.sin(clock.elapsedTime * 26) * ta.wobble;
          ta.group.rotation.x = Math.cos(clock.elapsedTime * 21) * ta.wobble * 0.55;
        } else {
          ta.group.rotation.z = 0;
          ta.group.rotation.x = 0;
        }
      }

      for (let i = burstParticles.length - 1; i >= 0; i -= 1) {
        const p = burstParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          exteriorGroup.remove(p.mesh);
          burstParticles.splice(i, 1);
          continue;
        }
        p.vy -= 9.5 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.04, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(1 - p.life / p.maxLife);
      }
    };

    const stepEntryDive = (dt, realDt) => {
      entryDive.t = Math.min(1, entryDive.t + realDt / 1.02);
      const u = entryDive.t;
      const ease = u * u * (3 - 2 * u);
      const inv = 1 - ease;
      // Courbe quadratique de Bezier : fluidite naturelle vers porte, fenetre ou haut de cheminee
      camera.position.set(
        inv * inv * entryDive.startCam.x + 2 * inv * ease * entryDive.apexCam.x + ease * ease * entryDive.targetCam.x,
        inv * inv * entryDive.startCam.y + 2 * inv * ease * entryDive.apexCam.y + ease * ease * entryDive.targetCam.y,
        inv * inv * entryDive.startCam.z + 2 * inv * ease * entryDive.apexCam.z + ease * ease * entryDive.targetCam.z
      );
      tmpVec.lerpVectors(entryDive.startLook, entryDive.targetLook, ease);
      camera.lookAt(tmpVec);
      if (entryDive.mode === 'chimney') {
        for (const sp of smokePuffs) {
          sp.life = (sp.life + dt * 0.72) % 1.0;
          sp.mesh.visible = true;
          sp.mesh.position.set(0.72 - sp.life * 0.42, 3.16 + sp.life * 1.9, -0.92 + Math.cos(sp.life * 4) * 0.1);
          sp.mesh.scale.setScalar(0.38 + sp.life * 0.85);
          sp.mesh.material.opacity = Math.sin(sp.life * Math.PI) * 0.28;
        }
      } else {
        for (const sp of smokePuffs) sp.mesh.visible = false;
      }
      if (u >= 0.68 && !entryDive.flashed) {
        entryDive.flashed = true;
        emitSleighSparks3D(entryDive.targetCam, 14);
        opts.onEntryFlash?.(true, entryDive.mode);
      }
      if (u >= 1) {
        entryDive.active = false;
        interiorEntry.active = true;
        interiorEntry.t = 0;
        opts.onEntryComplete?.(entryDive.mode);
      }
      stepSleighSparks(dt);
      renderer.render(scene, camera);
    };

    const renderLoop = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(renderLoop);

      try {
      if (opts.isCardActive()) {
        canvas.style.display = 'none';
        return;
      }
      canvas.style.display = 'block';

      const dt = Math.min(0.05, clock.getDelta());
      const nowWallMs = performance.now();
      const realDt = Math.min(0.25, Math.max(0.001, (nowWallMs - lastWallMs) / 1000));
      lastWallMs = nowWallMs;
      const elapsed = clock.elapsedTime;
      const targetHemi = isDayTheme ? 2.55 : 1.85;
      const targetDir = isDayTheme ? 2.35 : 1.65;
      const targetRim = isDayTheme ? 0.9 : 1.25;
      hemiLight.intensity += (targetHemi - hemiLight.intensity) * 0.08;
      moonDir.intensity += (targetDir - moonDir.intensity) * 0.08;
      moonDir.color.setHex(isDayTheme ? 0xfff4d4 : 0xeef6ff);
      warmRim.intensity += (targetRim - warmRim.intensity) * 0.08;
      windowGlow.intensity = (isDayTheme ? 2.4 : 4.2) + currentZoom * 1.4 + Math.sin(elapsed * 2.5) * 0.3;
      const beaconPulse = prefersReducedMotion ? 1 : 0.9 + Math.sin(elapsed * (1.8 + newYearUrgency * 2.4)) * (0.08 + newYearUrgency * 0.12);
      distantBeacon.light.intensity = (isDayTheme ? 2.6 : 4.4 + newYearUrgency * 6.5) * beaconPulse;
      distantBeacon.beamMat.opacity = (isDayTheme ? 0.08 : 0.12 + newYearUrgency * 0.22) * beaconPulse;
      distantBeacon.coreMat.opacity = Math.min(0.95, (0.5 + newYearUrgency * 0.45) * beaconPulse);

      if (opts.isCountdownActive()) {
        exteriorGroup.visible = true;
        interior.group.visible = false;
        santaPivot.visible = false;
        santaHeroLight.intensity = 0;
        for (const cg of chimneyGifts) cg.visible = false;
        chimneyRing.visible = false;
        chimneyFlashLight.intensity = 0;
        entryHoverLight.intensity += (hoverEntryIntensity - entryHoverLight.intensity) * 0.16;

        if (entryDive.active) {
          stepEntryDive(dt, realDt);
          return;
        }

        for (const sp of smokePuffs) sp.mesh.visible = false;

        currentZoom += (targetZoom - currentZoom) * 0.1;
        orbitYaw += (targetOrbitYaw - orbitYaw) * 0.08;
        orbitPitch += (targetOrbitPitch - orbitPitch) * 0.08;

        const portraitFactor = camera.aspect < 1 ? Math.min(1, (1 - camera.aspect) * 1.8) : 0;
        const baseDist = 11.4 + portraitFactor * 2.1 - currentZoom * 5.6;
        const baseY = 2.8 + portraitFactor * 0.35 - currentZoom * 1.05 + orbitPitch * 2.2;
        const lookBaseY = 3.02 + portraitFactor * 0.42 - currentZoom * 1.75;
        camera.position.set(Math.sin(orbitYaw) * baseDist, baseY, Math.cos(orbitYaw) * baseDist);
        camera.lookAt(0, lookBaseY, -0.4);

        stepSnowballPhysics(dt);
        stepSleighSparks(dt);
        renderer.render(scene, camera);
        return;
      }

      if (opts.isMidnightActive()) {
        phaseElapsed += realDt;
        stepSleighSparks(dt);
        const inInterior = midnightPhase === 'tree' || midnightPhase === 'gifts' || midnightPhase === 'ready';

        if (!inInterior) {
          exteriorGroup.visible = true;
          interior.group.visible = false;

          if (midnightPhase === 'rising' || midnightPhase === 'sleigh') {
            camera.position.set(0, 2.35, 9.2);
            camera.lookAt(0, 2.35, -1.8);
            if (!santaCurve) {
              santaCurve = buildSantaFlightCurve(THREE, camera);
            }
            const t = Math.min(1, phaseElapsed / 3.6);
            santaPivot.visible = midnightPhase === 'sleigh';
            if (santaPivot.visible) {
              const u = Math.max(0, Math.min(1, t + 0.085 * Math.sin(t * Math.PI * 2)));
              santaCurve.getPointAt(u, tmpVec);
              santaCurve.getPointAt(Math.min(1, u + 0.018), aheadVec);
              santaCurve.getPointAt(Math.max(0, u - 0.018), behindVec);

              santaPivot.position.copy(tmpVec);
              santaPivot.lookAt(aheadVec);

              tPrevVec.subVectors(tmpVec, behindVec).normalize();
              tNextVec.subVectors(aheadVec, tmpVec).normalize();
              const turnY = tPrevVec.z * tNextVec.x - tPrevVec.x * tNextVec.z;
              const bankRoll = THREE.MathUtils.clamp(turnY * 3.6, -0.42, 0.42);
              santaPivot.rotateZ(bankRoll);

              if (reindeerWing) {
                reindeerWing.position.y = Math.sin(elapsed * 9.5) * 0.055;
                reindeerWing.rotation.x = Math.cos(elapsed * 9.5) * 0.085;
              }
              if (reindeerLead) {
                reindeerLead.position.y = Math.sin(elapsed * 9.5 + 1.35) * 0.062;
                reindeerLead.rotation.x = Math.cos(elapsed * 9.5 + 1.35) * 0.095;
              }

              const sc = 0.18 + 0.54 * Math.sin(Math.pow(u, 0.72) * Math.PI * 0.80);
              santaPivot.scale.setScalar(sc);

              santaHeroLight.intensity = 4.6;
              santaHeroLight.position.set(tmpVec.x * 0.7, tmpVec.y + 1.05, Math.min(8.8, tmpVec.z + 2.2));

              emitSleighSparks3D(tmpVec, 3);
              aheadVec.copy(tmpVec).project(camera);
              const screenX = (aheadVec.x * 0.5 + 0.5) * window.innerWidth;
              const screenY = (-aheadVec.y * 0.5 + 0.5) * window.innerHeight;
              if (screenX > -80 && screenX < window.innerWidth + 80) {
                opts.emitGoldTrail?.(screenX, screenY, 5);
              }
            } else {
              santaHeroLight.intensity = 0;
            }
          } else if (midnightPhase === 'chimney' || midnightPhase === 'door' || midnightPhase === 'choose-entry') {
            if (!santaChimneyCurve) {
              santaChimneyCurve = buildSantaChimneyCurve(THREE);
            }
            entryHoverLight.intensity += (hoverEntryIntensity - entryHoverLight.intensity) * 0.16;

            if (midnightPhase === 'choose-entry') {
              if (entryDive.active) {
                stepEntryDive(dt, realDt);
                return;
              }
              const dtExit = Math.min(1, phaseElapsed / 1.4);
              santaPivot.visible = dtExit < 0.92;
              if (santaPivot.visible) {
                santaPivot.position.set(4.8 + dtExit * 3.8, 6.95 + dtExit * 2.5, -5.2 - dtExit * 3.2);
                santaPivot.scale.setScalar(0.24 * (1 - dtExit * 0.48));
                santaHeroLight.intensity = 2.0 * (1 - dtExit);
              } else {
                santaHeroLight.intensity = 0;
              }
              for (const cg of chimneyGifts) cg.visible = false;
              const heroPos = tmpVec.set(0, 2.35, 9.2);
              camera.position.lerp(heroPos, Math.min(1, realDt * 2.6));
              camera.lookAt(0, 1.98, -0.85);
            } else if (midnightPhase === 'chimney') {
              const ct = Math.min(1, phaseElapsed / 2.1);
              const su = Math.min(1, 0.42 * ct + 0.58 * Math.pow(ct, 2.2));
              santaChimneyCurve.getPointAt(su, tmpVec);
              santaChimneyCurve.getPointAt(Math.min(1, su + 0.02), aheadVec);
              santaChimneyCurve.getPointAt(Math.max(0, su - 0.02), behindVec);

              santaPivot.visible = true;
              santaPivot.position.copy(tmpVec);
              santaPivot.lookAt(aheadVec);

              tPrevVec.subVectors(tmpVec, behindVec).normalize();
              tNextVec.subVectors(aheadVec, tmpVec).normalize();
              const turnY = tPrevVec.z * tNextVec.x - tPrevVec.x * tNextVec.z;
              santaPivot.rotateZ(THREE.MathUtils.clamp(turnY * 2.8, -0.32, 0.32));

              if (reindeerWing) {
                reindeerWing.position.y = Math.sin(elapsed * 9.5) * 0.055;
                reindeerWing.rotation.x = Math.cos(elapsed * 9.5) * 0.085;
              }
              if (reindeerLead) {
                reindeerLead.position.y = Math.sin(elapsed * 9.5 + 1.35) * 0.062;
                reindeerLead.rotation.x = Math.cos(elapsed * 9.5 + 1.35) * 0.095;
              }

              const sc = 0.52 * (1 - 0.52 * Math.pow(ct, 1.6));
              santaPivot.scale.setScalar(sc);
              santaHeroLight.intensity = 5.4;
              santaHeroLight.position.set(tmpVec.x * 0.85, tmpVec.y + 0.35, tmpVec.z + 2.4);
              emitSleighSparks3D(tmpVec, 2);

              // Cadrage simultane Pere Noel au-dessus + cadeaux dessous + cheminee puis amorce de plongee
              if (ct <= 0.72) {
                const u0 = Math.min(1, ct / 0.35);
                const s0 = u0 * u0 * (3 - 2 * u0);
                camera.position.set(0.36 * s0, 2.35 + 1.05 * s0, 9.2 - 3.05 * s0);
                camera.lookAt(0.72 * s0, 2.35 + 1.55 * s0, -1.8 + 0.88 * s0);
              } else {
                const u1 = (ct - 0.72) / 0.28;
                const s1 = u1 * u1 * (3 - 2 * u1);
                camera.position.set(0.36 + 0.16 * s1, 3.40 - 0.45 * s1, 6.15 - 2.60 * s1);
                camera.lookAt(0.72 - 0.37 * s1, 3.90 - 1.65 * s1, -0.92 - 0.13 * s1);
              }

              // 3 cadeaux detaches directement sous la caisse du traineau vers le conduit (0.72, 3.12, -0.92)
              chimneySparkCooldown -= dt;
              const emitThisFrame = chimneySparkCooldown <= 0;
              if (emitThisFrame) chimneySparkCooldown = 0.045;
              chimneyGifts.forEach((cg, idx) => {
                const gt = Math.max(0, Math.min(1, (phaseElapsed - (0.08 + idx * 0.28)) / 0.78));
                cg.visible = gt > 0 && gt < 1;
                if (cg.visible) {
                  if (!chimneyGiftOrigins[idx]) {
                    chimneyGiftOrigins[idx] = {
                      x: santaPivot.position.x,
                      y: santaPivot.position.y - 0.28,
                      z: santaPivot.position.z,
                    };
                  }
                  const orig = chimneyGiftOrigins[idx];
                  const px = orig.x + (0.72 + (idx - 1) * 0.04 - orig.x) * gt;
                  const pz = orig.z + (-0.92 - orig.z) * gt;
                  const py = orig.y + (3.12 - orig.y) * (gt * gt) + Math.sin(gt * Math.PI) * 0.12;
                  cg.position.set(px, py, pz);
                  cg.rotation.y += dt * 3.8;
                  cg.rotation.x = Math.sin(gt * Math.PI * 1.5) * 0.28;
                  if (emitThisFrame) emitSleighSparks3D(cg.position, 1);
                  if (gt >= 0.88 && !chimneyPlunged[idx]) {
                    chimneyPlunged[idx] = true;
                    chimneyFlash = 1.0;
                    emitSleighSparks3D(tmpVec.set(0.72, 3.22, -0.92), 10);
                  }
                }
              });
            } else {
              // Phase door : le Pere Noel continue de s'elever hors champ pendant la plongee finale
              const dtDoor = Math.min(1, phaseElapsed / 0.7);
              santaPivot.visible = dtDoor < 0.85;
              if (santaPivot.visible) {
                santaPivot.position.set(4.8 + dtDoor * 3.5, 6.95 + dtDoor * 2.4, -5.2 - dtDoor * 3.0);
                santaPivot.scale.setScalar(0.24 * (1 - dtDoor * 0.45));
                santaHeroLight.intensity = 2.0 * (1 - dtDoor);
              } else {
                santaHeroLight.intensity = 0;
              }
              for (const cg of chimneyGifts) cg.visible = false;
              const sd = dtDoor * dtDoor * (3 - 2 * dtDoor);
              camera.position.set(0.52 - 0.34 * sd, 2.95 - 1.17 * sd, 3.55 - 3.90 * sd);
              camera.lookAt(0.35 - 0.35 * sd, 2.25 - 0.73 * sd, -1.05 - 0.20 * sd);
            }

            if (chimneyFlash > 0.01) {
              chimneyFlash = Math.max(0, chimneyFlash - dt * 2.1);
              chimneyRing.visible = true;
              const ringScale = 0.65 + (1 - chimneyFlash) * 1.45;
              chimneyRing.scale.setScalar(ringScale);
              chimneyRingMat.opacity = chimneyFlash * 0.9;
              chimneyFlashLight.intensity = chimneyFlash * 5.2;
            } else {
              chimneyRing.visible = false;
              chimneyFlashLight.intensity = 0;
            }

            // Fumee vaporeuse et discrete qui derive au vent sans masquer les cadeaux
            for (const sp of smokePuffs) {
              sp.life = (sp.life + dt * 0.42) % 1.0;
              sp.mesh.visible = true;
              sp.mesh.position.set(
                0.72 - sp.life * 0.48 + Math.sin(sp.life * 4.5 + elapsed) * 0.1,
                3.22 + sp.life * 1.85,
                -0.96 + Math.cos(sp.life * 3.5) * 0.08
              );
              sp.mesh.scale.setScalar(0.32 + sp.life * 0.72);
              sp.mesh.material.opacity = Math.sin(sp.life * Math.PI) * 0.16;
            }
          }
        } else {
          // Interieur du chalet face au grand sapin 3D + Look-Around + Focus Vinyle fluide
          exteriorGroup.visible = false;
          interior.group.visible = true;
          santaPivot.visible = false;
          santaHeroLight.intensity = 0;
          for (const cg of chimneyGifts) cg.visible = false;

          interiorYaw += (targetInteriorYaw - interiorYaw) * 0.08;
          interiorPitch += (targetInteriorPitch - interiorPitch) * 0.08;

          const targetBlend = interiorFocus === 'vinyl' ? 1 : 0;
          focusBlend += (targetBlend - focusBlend) * Math.min(1, realDt * 4.2);
          if (Math.abs(targetBlend - focusBlend) < 0.001) focusBlend = targetBlend;
          const eased = focusBlend * focusBlend * (3 - 2 * focusBlend);

          treeLookVec.set(
            Math.sin(interiorYaw) * 4.4,
            1.32 + interiorPitch * 2.6,
            -1.0 - (1 - Math.cos(interiorYaw)) * 1.4
          );
          vinylLookVec.set(2.45 + interiorYaw * 0.14, 0.96 + interiorPitch * 0.12, -1.15);

          if (interiorEntry.active && interiorFocus === 'tree') {
            interiorEntry.t = Math.min(1, interiorEntry.t + realDt / 0.88);
            const eIn = 1 - Math.pow(1 - interiorEntry.t, 3);
            camera.position.lerpVectors(interiorEntry.fromCam, treeCamPos, eIn);
            blendedLookVec.lerpVectors(interiorEntry.fromLook, treeLookVec, eIn);
            camera.lookAt(blendedLookVec);
            if (interiorEntry.t >= 1) interiorEntry.active = false;
          } else {
            interiorEntry.active = false;
            camera.position.lerpVectors(treeCamPos, vinylCamPos, eased);
            blendedLookVec.lerpVectors(treeLookVec, vinylLookVec, eased);
            camera.lookAt(blendedLookVec);
          }

          if (giftOpenAnim) {
            giftOpenT = Math.min(1, giftOpenT + dt * 2.2);
          }
          stepCabinInterior(interior, {
            dt: Math.min(0.22, realDt),
            elapsed,
            musicPlaying,
            giftOpenAnim,
            giftOpenT,
            hornWorldVec,
            isDoorHovered,
            isDay: isDayTheme,
            newYearUrgency,
          });
        }
        renderer.render(scene, camera);
      }
      } catch {
        disposed = true;
        opts.onWebGLFallback?.();
      }
    };
    rafId = window.requestAnimationFrame(renderLoop);

    cleanupInner = () => {
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      snowResetBtn?.removeEventListener('click', resetSnowmenFn);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      window.removeEventListener('resize', onResize);
      disposeObjectTree(scene);
      renderer.dispose();
      canvas.remove();
      document.body.classList.remove('mode-webgl');
    };
  }).catch(() => {
    if (!disposed) opts.onWebGLFallback?.();
  });

  return {
    setZoom(progress) {
      targetZoom = Math.max(0, Math.min(1, progress));
    },
    setMidnightPhase(phase) {
      if (midnightPhase !== phase) {
        const prevPhase = midnightPhase;
        midnightPhase = phase;
        phaseElapsed = 0;
        if (phase === 'sleigh') {
          santaCurve = null;
        }
        if (phase === 'chimney') {
          chimneyPlunged[0] = false;
          chimneyPlunged[1] = false;
          chimneyPlunged[2] = false;
          chimneyGiftOrigins[0] = null;
          chimneyGiftOrigins[1] = null;
          chimneyGiftOrigins[2] = null;
          chimneyFlash = 0;
        }
        if (phase === 'idle' || phase === 'rising') {
          santaCurve = null;
          santaChimneyCurve = null;
          giftOpenAnim = false;
          giftOpenT = 0;
          interiorFocus = 'tree';
          focusBlend = 0;
        }
        let dropMode = /** @type {'reset'|'start'|'settle'|null} */ (null);
        if (phase === 'gifts') {
          dropMode = 'start';
        } else if (phase === 'ready') {
          dropMode = prevPhase === 'gifts' || prevPhase === 'ready' ? 'start' : 'settle';
        } else {
          dropMode = 'reset';
        }
        if (interiorRef) setInteriorGiftsDropMode(interiorRef, dropMode);
        else pendingDropMode = dropMode;
      }
    },
    setInteriorFocus(focus) {
      interiorFocus = focus === 'vinyl' ? 'vinyl' : 'tree';
    },
    setMusicPlaying(playing) {
      musicPlaying = Boolean(playing);
    },
    setTheme(theme) {
      isDayTheme = theme === 'day';
    },
    setNewYearUrgency(urgency) {
      newYearUrgency = Math.max(0, Math.min(1, Number.isFinite(urgency) ? urgency : 0.16));
    },
    triggerGiftOpen() {
      giftOpenAnim = true;
      giftOpenT = 0;
    },
    startCabinEntry(mode = 'door', winSide = 'right') {
      return startCabinEntryFn(mode, winSide);
    },
    destroy() {
      disposed = true;
      cleanupInner();
      canvas.remove();
      document.body.classList.remove('mode-webgl');
    },
  };
}

/**
 * @brief Monte le chalet 2.5D WebP pre-rendu par Blender (mobile / appareil contraint).
 * @param {HTMLElement} container Conteneur #chalet-horizon.
 * @param {{ countdownScreen: HTMLElement }} opts Options.
 * @return {{ setZoom: (progress: number) => void, destroy: () => void }}
 */
function mountChalet25D(container, opts) {
  const zoomWrap = document.createElement('div');
  zoomWrap.className = 'chalet-25d-zoom';

  const stage = document.createElement('div');
  stage.className = 'chalet-25d-stage';

  const shadow = document.createElement('div');
  shadow.className = 'chalet-25d-shadow';
  shadow.setAttribute('aria-hidden', 'true');

  const glow = document.createElement('div');
  glow.className = 'chalet-25d-glow';
  glow.setAttribute('aria-hidden', 'true');

  const img = document.createElement('img');
  img.className = 'chalet-25d-img';
  img.src = CHALET_25D_URL;
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  const onChaletClick = () => {
    if (opts.isOutdoorPlay?.()) opts.onReturnCabin?.();
  };
  img.style.pointerEvents = 'auto';
  img.addEventListener('click', onChaletClick);

  const hotspots = [
    { cls: 'chalet-25d-hotspot--door', label: 'Entrer par la porte', mode: 'door', winSide: 'right' },
    { cls: 'chalet-25d-hotspot--window', label: 'Entrer par la fenêtre de droite', mode: 'window', winSide: 'right' },
    { cls: 'chalet-25d-hotspot--window-left', label: 'Entrer par la fenêtre de gauche', mode: 'window', winSide: 'left' },
    { cls: 'chalet-25d-hotspot--chimney', label: 'Entrer par la cheminée', mode: 'chimney', winSide: 'right' },
  ].map((cfg) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chalet-25d-hotspot ${cfg.cls}`;
    btn.setAttribute('aria-label', cfg.label);
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (opts.isOutdoorPlay?.()) opts.onReturnCabin?.(cfg.mode, cfg.winSide);
    });
    return btn;
  });

  stage.append(shadow, glow, img, ...hotspots);
  zoomWrap.appendChild(stage);
  container.classList.add('chalet-horizon--25d');
  container.style.setProperty('--chalet-zoom', '0');
  container.replaceChildren(zoomWrap);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let targetZoom = 0;
  let currentZoom = 0;
  let zoomRaf = 0;
  let entryTimer = 0;
  let flashTimer = 0;

  const clearEntryClasses = () => {
    container.classList.remove(
      'is-entering-door',
      'is-entering-window',
      'is-entering-window-left',
      'is-entering-chimney'
    );
  };

  const stepZoom = () => {
    zoomRaf = 0;
    const diff = targetZoom - currentZoom;
    if (reducedMotion || Math.abs(diff) < 0.003) {
      currentZoom = targetZoom;
      container.style.setProperty('--chalet-zoom', currentZoom.toFixed(4));
      return;
    }
    currentZoom += diff * 0.16;
    container.style.setProperty('--chalet-zoom', currentZoom.toFixed(4));
    zoomRaf = window.requestAnimationFrame(stepZoom);
  };

  return {
    setZoom(progress) {
      targetZoom = Math.max(0, Math.min(1, progress));
      if (!zoomRaf) zoomRaf = window.requestAnimationFrame(stepZoom);
    },
    startEntry(mode, winSide = 'right') {
      if (reducedMotion) return false;
      window.clearTimeout(entryTimer);
      window.clearTimeout(flashTimer);
      clearEntryClasses();
      const cls =
        mode === 'window' && winSide === 'left'
          ? 'is-entering-window-left'
          : `is-entering-${mode}`;
      void container.offsetWidth;
      container.classList.add(cls);
      flashTimer = window.setTimeout(() => {
        opts.onEntryFlash?.(true, mode);
      }, 420);
      entryTimer = window.setTimeout(() => {
        clearEntryClasses();
        opts.onEntryComplete?.(mode);
      }, 720);
      return true;
    },
    destroy() {
      if (zoomRaf) window.cancelAnimationFrame(zoomRaf);
      window.clearTimeout(entryTimer);
      window.clearTimeout(flashTimer);
      clearEntryClasses();
      img.removeEventListener('click', onChaletClick);
    },
  };
}

/**
 * @brief Construit une platine vinyle SVG animee (mode 2.5D) via createElementNS (zero innerHTML).
 * @return {SVGSVGElement} Element SVG de platine vinyle.
 */
function buildVinyl25DSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  };
  const svg = el('svg', { viewBox: '0 0 220 180', class: 'vinyl-25d-svg', 'aria-hidden': 'true' });

  // Pavillon dore en haut a gauche
  const horn = el('g', { class: 'vinyl-25d-horn' });
  horn.append(
    el('path', { d: 'M 48 64 Q 44 36 72 22 L 106 10 Q 114 28 96 44 L 62 56 Z', fill: '#d9ad52', stroke: '#ffe694', 'stroke-width': '1.2' }),
    el('ellipse', { cx: '101', cy: '27', rx: '9', ry: '18', transform: 'rotate(-26 101 27)', fill: '#7c5316', stroke: '#ffe694', 'stroke-width': '1.4' })
  );

  // Chassis bois acajou + filets laiton
  const body = el('rect', { x: '26', y: '56', width: '168', height: '102', rx: '12', fill: '#4b1f12', stroke: '#d9ad52', 'stroke-width': '2' });

  // Disque vinyle rotatif + sillons + macaron rouge & or
  const discGroup = el('g', { class: 'vinyl-25d-disc' });
  discGroup.append(
    el('circle', { cx: '100', cy: '107', r: '44', fill: '#111318', stroke: '#c2c7cf', 'stroke-width': '2' }),
    el('circle', { cx: '100', cy: '107', r: '36', fill: 'none', stroke: '#2c3240', 'stroke-width': '1' }),
    el('circle', { cx: '100', cy: '107', r: '28', fill: 'none', stroke: '#2c3240', 'stroke-width': '1' }),
    el('circle', { cx: '100', cy: '107', r: '15', fill: '#b91c2c', stroke: '#e8be6a', 'stroke-width': '1.5' }),
    el('circle', { cx: '100', cy: '107', r: '3.2', fill: '#e8be6a' }),
    el('path', { d: 'M 100 69 A 38 38 0 0 1 132 88', fill: 'none', stroke: 'rgba(255,255,255,0.22)', 'stroke-width': '2', 'stroke-linecap': 'round' })
  );

  // Bras de lecture dore
  const arm = el('g', { class: 'vinyl-25d-arm' });
  arm.append(
    el('circle', { cx: '166', cy: '78', r: '8', fill: '#d9ad52' }),
    el('path', { d: 'M 166 78 L 150 120 L 134 128', fill: 'none', stroke: '#ffe29a', 'stroke-width': '3.4', 'stroke-linecap': 'round' }),
    el('rect', { x: '128', y: '124', width: '10', height: '6', rx: '2', transform: 'rotate(-22 133 127)', fill: '#d9ad52' })
  );

  // Notes musicales ascendantes
  const notes = el('g', { class: 'vinyl-25d-notes' });
  const n1 = el('text', { x: '116', y: '24', fill: '#ffe596', 'font-size': '14', class: 'vinyl-note vinyl-note--1' });
  n1.textContent = '♪';
  const n2 = el('text', { x: '134', y: '18', fill: '#e8be6a', 'font-size': '12', class: 'vinyl-note vinyl-note--2' });
  n2.textContent = '♫';
  notes.append(n1, n2);

  svg.append(body, horn, discGroup, arm, notes);
  return /** @type {SVGSVGElement} */ (svg);
}

/**
 * @brief Monte les elements 2.5D WebP de l'ecran de minuit (Pere Noel + Sapin + platine vinyle + look-around).
 * @param {HTMLElement} midnightScreen Section #screen-midnight.
 * @return {() => void} Fonction de nettoyage.
 */
function mountMidnight25D(midnightScreen, opts) {
  const sapinContainer = /** @type {HTMLElement|null} */ (midnightScreen.querySelector('.pine-wrap'));
  if (sapinContainer) {
    const stage = document.createElement('div');
    stage.className = 'sapin-25d-stage';
    const starGlow = document.createElement('div');
    starGlow.className = 'sapin-25d-star-glow';
    starGlow.setAttribute('aria-hidden', 'true');
    const shadow = document.createElement('div');
    shadow.className = 'sapin-25d-shadow';
    shadow.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.className = 'sapin-25d-img';
    img.src = SAPIN_25D_URL;
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    stage.append(shadow, starGlow, img);
    sapinContainer.classList.add('pine-wrap--25d');
    sapinContainer.replaceChildren(stage);
  }

  const vinylSlot = document.getElementById('vinyl-25d-slot');
  if (vinylSlot) {
    vinylSlot.replaceChildren(buildVinyl25DSvg());
  }

  const sleighEl = document.getElementById('sleigh');
  if (sleighEl) {
    const santaImg = document.createElement('img');
    santaImg.className = 'sleigh-25d-img';
    santaImg.src = PERE_NOEL_25D_URL;
    santaImg.alt = '';
    santaImg.decoding = 'async';
    santaImg.draggable = false;
    sleighEl.replaceChildren(santaImg);
  }

  // Look-around uniquement au glisser dans l'interieur 2.5D (curseur stable au survol)
  const interiorEl = /** @type {HTMLElement|null} */ (midnightScreen.querySelector('.midnight-interior'));
  let dragActive25D = false;
  let dragDist25D = 0;
  let lastX25D = 0;
  let lastY25D = 0;
  const salonLookGuide25D = document.getElementById('salon-look-guide');
  const onDown25D = (ev) => {
    if (ev.target?.closest?.('button, a, .vinyl-jukebox, .sound-menu')) return;
    dragActive25D = true;
    dragDist25D = 0;
    lastX25D = ev.clientX;
    lastY25D = ev.clientY;
  };
  const onUp25D = () => { dragActive25D = false; };
  const onMove = (ev) => {
    if (!interiorEl || !dragActive25D) return;
    dragDist25D += Math.hypot(ev.clientX - lastX25D, ev.clientY - lastY25D);
    lastX25D = ev.clientX;
    lastY25D = ev.clientY;
    if (dragDist25D > 8 && salonLookGuide25D) salonLookGuide25D.dataset.used = 'true';
    const nx = Math.max(-1, Math.min(1, (ev.clientX / (window.innerWidth || 1)) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, (ev.clientY / (window.innerHeight || 1)) * 2 - 1));
    interiorEl.style.setProperty('--look-x', `${(-nx * 14).toFixed(1)}px`);
    interiorEl.style.setProperty('--look-y', `${(-ny * 8).toFixed(1)}px`);
  };
  const portalEl = document.getElementById('midnight-chalet-portal');
  const portalCleanups = [];
  if (portalEl) {
    const portalTargets = [
      { sel: '.portal-chimney', mode: 'chimney', winSide: 'right' },
      { sel: '.portal-win--right', mode: 'window', winSide: 'right' },
      { sel: '.portal-win--left', mode: 'window', winSide: 'left' },
      { sel: '.portal-doorway', mode: 'door', winSide: 'right' },
    ];
    for (const item of portalTargets) {
      const node = portalEl.querySelector(item.sel);
      if (!node) continue;
      const handler = (ev) => {
        if (midnightScreen.dataset.phase !== 'choose-entry') return;
        ev.stopPropagation();
        opts?.onReturnCabin?.(item.mode, item.winSide);
      };
      node.addEventListener('click', handler);
      portalCleanups.push(() => node.removeEventListener('click', handler));
    }
  }

  midnightScreen.addEventListener('pointerdown', onDown25D, { passive: true });
  window.addEventListener('pointerup', onUp25D, { passive: true });
  window.addEventListener('pointercancel', onUp25D, { passive: true });
  window.addEventListener('pointermove', onMove, { passive: true });
  return () => {
    midnightScreen.removeEventListener('pointerdown', onDown25D);
    window.removeEventListener('pointerup', onUp25D);
    window.removeEventListener('pointercancel', onUp25D);
    window.removeEventListener('pointermove', onMove);
    for (const off of portalCleanups) off();
  };
}

/**
 * @brief Monte la scene 3D plein ecran (PC et mobile moderne WebGL) ou les scenes 2.5D WebP.
 * @param {{
 *   countdownScreen: HTMLElement,
 *   midnightScreen: HTMLElement,
 *   isCountdownActive: () => boolean,
 *   isMidnightActive: () => boolean,
 *   isCardActive: () => boolean,
 *   isOutdoorPlay?: () => boolean,
 *   onSnowHit: () => void,
 *   onOpenGift: () => void,
 *   onSelectVinyl?: () => void,
 *   onExitSnow?: () => void,
 *   onReturnCabin?: () => void,
 *   emitGoldTrail?: (x: number, y: number, count?: number) => void,
 *   onParallax?: (nx: number, ny: number) => void
 * }} opts References et callbacks applicatifs.
 * @return {{ mode: 'webgl'|'25d', setChaletZoom: (progress: number) => void, setMidnightPhase: (phase: string) => void, setInteriorFocus: (focus: 'tree'|'vinyl') => void, setMusicPlaying: (playing: boolean) => void, triggerGiftOpen: () => void, destroy: () => void }}
 */
/**
 * @brief Monte les scenes 2.5D WebP ultra-legeres (sans three.js ni WebGL).
 * @param {object} opts References et callbacks applicatifs.
 * @return {{ mode: '25d', setChaletZoom: (progress: number) => void, setMidnightPhase: (phase: string) => void, setInteriorFocus: (focus: 'tree'|'vinyl') => void, setMusicPlaying: (playing: boolean) => void, triggerGiftOpen: () => void, destroy: () => void }}
 */
function mountMode25D(opts) {
  document.body.classList.add('mode-25d');
  const cleanups = [];
  let setChaletZoom = /** @type {(progress: number) => void} */ (() => {});
  let startChaletEntry = /** @type {(mode: 'door'|'window'|'chimney', winSide?: 'left'|'right'|'attic') => boolean} */ (() => false);
  const chaletContainer = document.getElementById('chalet-horizon');
  if (chaletContainer) {
    const chaletCtrl = mountChalet25D(chaletContainer, {
      countdownScreen: opts.countdownScreen,
      isOutdoorPlay: opts.isOutdoorPlay,
      onReturnCabin: opts.onReturnCabin,
      onEntryFlash: opts.onEntryFlash,
      onEntryComplete: opts.onEntryComplete,
    });
    setChaletZoom = chaletCtrl.setZoom;
    startChaletEntry = chaletCtrl.startEntry;
    cleanups.push(chaletCtrl.destroy);
  }
  cleanups.push(mountMidnight25D(opts.midnightScreen, opts));

  const apply25DParallax = (nx, ny) => {
    opts.onParallax?.(nx, ny);
    if (chaletContainer && opts.isCountdownActive()) {
      chaletContainer.classList.add('is-pointer-active');
      chaletContainer.style.setProperty('--chalet-ry', `${(nx * 6.5).toFixed(2)}deg`);
      chaletContainer.style.setProperty('--chalet-rx', `${(-ny * 3.5).toFixed(2)}deg`);
    }
  };
  let isDragging25D = false;
  let outerDragDist25D = 0;
  let outerLastX25D = 0;
  let outerLastY25D = 0;
  const orbitGuide25D = document.getElementById('orbit-guide');
  const onDownOuter25D = (ev) => {
    if (!opts.isCountdownActive()) return;
    if (ev.target?.closest?.('.snow-playground, button, a, .sound-menu')) return;
    isDragging25D = true;
    outerDragDist25D = 0;
    outerLastX25D = ev.clientX;
    outerLastY25D = ev.clientY;
  };
  const onUpOuter25D = () => { isDragging25D = false; };
  const onMove25D = (ev) => {
    if (opts.isCardActive() || !isDragging25D || !opts.isCountdownActive()) return;
    outerDragDist25D += Math.hypot(ev.clientX - outerLastX25D, ev.clientY - outerLastY25D);
    outerLastX25D = ev.clientX;
    outerLastY25D = ev.clientY;
    if (outerDragDist25D > 8 && orbitGuide25D) {
      orbitGuide25D.dataset.used = 'true';
    }
    const nx = Math.max(-1, Math.min(1, (ev.clientX / (window.innerWidth || 1)) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, (ev.clientY / (window.innerHeight || 1)) * 2 - 1));
    apply25DParallax(nx, ny);
  };
  const onGyro25D = (ev) => {
    if (opts.isCardActive() || ev.gamma === null || ev.beta === null) return;
    apply25DParallax(Math.max(-1, Math.min(1, ev.gamma / 28)), Math.max(-1, Math.min(1, (ev.beta - 46) / 28)));
  };
  window.addEventListener('pointerdown', onDownOuter25D, { passive: true });
  window.addEventListener('pointerup', onUpOuter25D, { passive: true });
  window.addEventListener('pointercancel', onUpOuter25D, { passive: true });
  window.addEventListener('pointermove', onMove25D, { passive: true });
  window.addEventListener('deviceorientation', onGyro25D, { passive: true });
  cleanups.push(() => {
    window.removeEventListener('pointerdown', onDownOuter25D);
    window.removeEventListener('pointerup', onUpOuter25D);
    window.removeEventListener('pointercancel', onUpOuter25D);
    window.removeEventListener('pointermove', onMove25D);
    window.removeEventListener('deviceorientation', onGyro25D);
  });

  return {
    mode: '25d',
    setChaletZoom,
    setMidnightPhase: () => {},
    setInteriorFocus: (focus) => {
      opts.midnightScreen.dataset.focus = focus === 'vinyl' ? 'vinyl' : 'tree';
    },
    setMusicPlaying: (playing) => {
      opts.midnightScreen.dataset.musicPlaying = String(Boolean(playing));
    },
    setTheme: () => {},
    setNewYearUrgency: (urgency) => {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(urgency) ? urgency : 0.16));
      document.documentElement.style.setProperty('--ny-urgency', clamped.toFixed(3));
    },
    triggerGiftOpen: () => {},
    startCabinEntry: (mode = 'door', winSide = 'right') => {
      if (opts.isMidnightActive()) {
        const portal = document.getElementById('midnight-chalet-portal');
        if (!portal) return false;
        const cls =
          mode === 'window' && winSide === 'left'
            ? 'is-entering-window-left'
            : `is-entering-${mode}`;
        portal.classList.remove(
          'is-entering-door',
          'is-entering-window',
          'is-entering-window-left',
          'is-entering-chimney'
        );
        void portal.offsetWidth;
        portal.classList.add(cls);
        window.setTimeout(() => opts.onEntryFlash?.(true, mode), 420);
        window.setTimeout(() => {
          portal.classList.remove(cls);
          opts.onEntryComplete?.(mode);
        }, 720);
        return true;
      }
      return startChaletEntry(mode, winSide);
    },
    destroy() {
      document.body.classList.remove('mode-25d');
      for (const off of cleanups) off();
    },
  };
}

export function mountHybridScenes(opts) {
  let active = /** @type {ReturnType<typeof mountMode25D>|null} */ (null);
  let lastFocus = /** @type {'tree'|'vinyl'} */ ('tree');
  let lastPlaying = false;
  let lastZoom = 0;
  let lastTheme = /** @type {'day'|'night'} */ ('night');
  let lastUrgency = 0.16;

  if (shouldUseWebGL()) {
    const ctrl = mountFullscreenWebGL({
      ...opts,
      onWebGLFallback: () => {
        ctrl.destroy();
        if (active) return;
        const fb = mountMode25D(opts);
        fb.setChaletZoom(lastZoom);
        fb.setInteriorFocus(lastFocus);
        fb.setMusicPlaying(lastPlaying);
        fb.setTheme(lastTheme);
        fb.setNewYearUrgency(lastUrgency);
        active = fb;
      },
    });
    return {
      mode: 'webgl',
      setChaletZoom: (progress) => {
        lastZoom = progress;
        if (active) active.setChaletZoom(progress);
        else ctrl.setZoom(progress);
      },
      setMidnightPhase: (phase) => {
        if (!active) ctrl.setMidnightPhase(phase);
      },
      setInteriorFocus: (focus) => {
        lastFocus = focus;
        opts.midnightScreen.dataset.focus = focus;
        if (active) active.setInteriorFocus(focus);
        else ctrl.setInteriorFocus(focus);
      },
      setMusicPlaying: (playing) => {
        lastPlaying = Boolean(playing);
        opts.midnightScreen.dataset.musicPlaying = String(lastPlaying);
        if (active) active.setMusicPlaying(lastPlaying);
        else ctrl.setMusicPlaying(lastPlaying);
      },
      setTheme: (theme) => {
        lastTheme = theme === 'day' ? 'day' : 'night';
        if (active) active.setTheme(lastTheme);
        else ctrl.setTheme(lastTheme);
      },
      setNewYearUrgency: (urgency) => {
        lastUrgency = Math.max(0, Math.min(1, Number.isFinite(urgency) ? urgency : 0.16));
        if (active) active.setNewYearUrgency(lastUrgency);
        else ctrl.setNewYearUrgency(lastUrgency);
      },
      triggerGiftOpen: () => {
        if (!active) ctrl.triggerGiftOpen();
      },
      startCabinEntry: (mode = 'door', winSide = 'right') => {
        if (active) return active.startCabinEntry(mode, winSide);
        return ctrl.startCabinEntry(mode, winSide);
      },
      destroy: () => {
        if (active) active.destroy();
        else ctrl.destroy();
      },
    };
  }

  return mountMode25D(opts);
}
