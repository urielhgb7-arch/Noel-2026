/**
 * @file scene-3d.mjs
 * @brief Scene 3D plein ecran transparente (WebGL Three.js charge dynamiquement sur PC)
 * et rendu 2.5D WebP fluide sur mobile / appareil contraint.
 * Gere : scene exterieure neige + chalet rouge + 4 sapins + 3 bonhommes 3D + jeu boule de neige,
 * puis sequence cinematographique de minuit (Pere Noel depuis la lune, cheminee + fumee, interieur + look-around).
 */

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
 * @brief Detecte uniquement un appareil tres contraint en memoire (RAM <= 2 Go).
 * La vraie 3D WebGL est activee sur tous les ecrans PC, fenetres reduites et smartphones modernes.
 * @return {boolean} True uniquement si deviceMemory <= 2.
 */
export function isLowEndOrMobileDevice() {
  const mem = /** @type {number|undefined} */ (/** @type {any} */ (navigator).deviceMemory);
  return typeof mem === 'number' && mem <= 2;
}

/**
 * @brief Determine si l'appareil affiche la scene 3D WebGL plein ecran ou le secours 2.5D WebP.
 * @return {boolean} True pour le mode WebGL 3D (PC et mobile moderne).
 */
export function shouldUseWebGL() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return !reducedMotion && !isLowEndOrMobileDevice() && isWebGLAvailable();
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
 * @brief Construit un cadeau 3D festif cliquable pour l'interieur du chalet.
 * @param {any} THREE Module Three.js.
 * @param {{ w: number, h: number, d: number, boxColor: number, ribbonColor: number, x: number, z: number, rotY: number }} cfg Spec cadeau.
 * @return {any} Groupe 3D du cadeau.
 */
function createGiftMesh3D(THREE, cfg) {
  const g = new THREE.Group();
  g.position.set(cfg.x, 0, cfg.z);
  g.rotation.y = cfg.rotY;

  const boxMat = new THREE.MeshStandardMaterial({ color: cfg.boxColor, roughness: 0.42 });
  const ribMat = new THREE.MeshStandardMaterial({ color: cfg.ribbonColor, roughness: 0.25, metalness: 0.65 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d), boxMat);
  body.position.y = cfg.h * 0.5;
  body.userData.isGift = true;

  const lid = new THREE.Group();
  lid.position.y = cfg.h;
  const lidBox = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.05, 0.07, cfg.d + 0.05), boxMat);
  lidBox.userData.isGift = true;
  const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.08, 0.022, 24, 6), ribMat);
  bow.position.y = 0.07;
  bow.scale.set(1.1, 0.7, 1.1);
  bow.userData.isGift = true;
  lid.add(lidBox, bow);

  const ribA = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.03, cfg.h + 0.02, 0.06), ribMat);
  ribA.position.y = cfg.h * 0.5;
  ribA.userData.isGift = true;
  const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.06, cfg.h + 0.02, cfg.d + 0.03), ribMat);
  ribB.position.y = cfg.h * 0.5;
  ribB.userData.isGift = true;

  g.add(body, ribA, ribB, lid);
  g.userData.lid = lid;
  g.userData.isGift = true;
  return g;
}

/**
 * @brief Construit la scene interieure chaleureuse du chalet (bois chaud, cheminee, sapin et cadeaux).
 * @param {any} THREE Module Three.js.
 * @return {{ group: any, treeAnchor: any, fireLight: any, giftMeshes: any[], embers: any[] }}
 */
function buildCabinInterior(THREE) {
  const group = new THREE.Group();
  group.visible = false;

  const woodDark = new THREE.MeshStandardMaterial({ color: 0x4a2516, roughness: 0.78 });
  const woodWarm = new THREE.MeshStandardMaterial({ color: 0x6b3822, roughness: 0.72 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x9e1b24, roughness: 0.85 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x454f5e, roughness: 0.86 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x7c2c24, roughness: 0.82 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), woodWarm);
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.03, 28), rugMat);
  rug.position.set(0, 0.015, -0.4);
  group.add(rug);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 0.3), woodDark);
  backWall.position.set(0, 3.5, -4.4);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7, 14), woodDark);
  leftWall.position.set(-5.6, 3.5, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7, 14), woodDark);
  rightWall.position.set(5.6, 3.5, 0);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), woodDark);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 6.2;
  group.add(backWall, leftWall, rightWall, ceiling);

  // Poutres plafond
  for (let i = -2; i <= 2; i += 1) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 12), woodWarm);
    beam.position.set(i * 2.2, 5.9, -0.5);
    group.add(beam);
  }

  // Cheminee chaleureuse a gauche
  const hearth = new THREE.Group();
  hearth.position.set(-3.4, 0, -2.9);
  hearth.rotation.y = 0.45;
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 0.9), stoneMat);
  mantel.position.y = 0.75;
  const flue = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.4, 0.7), brickMat);
  flue.position.y = 3.6;
  const firebox = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.75, 0.25),
    new THREE.MeshBasicMaterial({ color: 0xff8a2b })
  );
  firebox.position.set(0, 0.45, 0.36);
  hearth.add(mantel, flue, firebox);
  group.add(hearth);

  // Braises/flammes animees
  const embers = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc654 });
  for (let i = 0; i < 4; i += 1) {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 6), flameMat);
    fl.position.set(-3.4 + (i - 1.5) * 0.16, 0.42, -2.5);
    group.add(fl);
    embers.push(fl);
  }

  const fireLight = new THREE.PointLight(0xff9d42, 6.5, 13);
  fireLight.position.set(-2.9, 1.0, -2.1);
  group.add(fireLight);

  const warmOverhead = new THREE.PointLight(0xffe0a3, 4.0, 14);
  warmOverhead.position.set(0, 4.2, 0.8);
  group.add(warmOverhead);

  const treeAnchor = new THREE.Group();
  treeAnchor.position.set(0, 0, -0.7);
  group.add(treeAnchor);

  const giftSpecs = [
    { w: 0.56, h: 0.44, d: 0.56, boxColor: 0xb91c2c, ribbonColor: 0xe8be6a, x: 0.0, z: 0.72, rotY: 0.12 },
    { w: 0.46, h: 0.36, d: 0.46, boxColor: 0x1b5e3f, ribbonColor: 0xe8be6a, x: -0.95, z: 0.42, rotY: -0.35 },
    { w: 0.44, h: 0.34, d: 0.44, boxColor: 0xfffdf9, ribbonColor: 0xc82333, x: 0.96, z: 0.46, rotY: 0.42 },
  ];
  const giftMeshes = giftSpecs.map((spec) => {
    const gm = createGiftMesh3D(THREE, spec);
    group.add(gm);
    return gm;
  });

  return { group, treeAnchor, fireLight, giftMeshes, embers };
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
      new THREE.Vector3(moonX * 0.22 - 1.85 * spanX, 3.95, -6.4),
      new THREE.Vector3(-1.95 * spanX, 2.48, 2.5),
      new THREE.Vector3(0.06 * spanX, 2.22, 6.25),
      new THREE.Vector3(1.75 * spanX, 3.18, 2.4),
      new THREE.Vector3(0.72, 3.42, -0.94),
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
 *   onSnowHit: () => void,
 *   onOpenGift: () => void,
 *   emitGoldTrail?: (x: number, y: number, count?: number) => void,
 *   onParallax?: (nx: number, ny: number) => void
 * }} opts Configuration et callbacks.
 * @return {{ setZoom: (progress: number) => void, setMidnightPhase: (phase: string) => void, triggerGiftOpen: () => void, destroy: () => void }}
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
  const totalTargets = 3;

  let disposed = false;
  let targetZoom = 0;
  let currentZoom = 0;
  let midnightPhase = 'idle';
  let phaseElapsed = 0;
  let giftOpenAnim = false;
  let giftOpenT = 0;
  let cleanupInner = () => {};
  let resetSnowmenFn = () => {};

  const updateSnowHud = (knocked) => {
    if (snowCounterEl) {
      snowCounterEl.textContent =
        knocked >= totalTargets
          ? `${totalTargets}/${totalTargets} · Tous renversés !`
          : `${knocked}/${totalTargets} · Glisse sur la neige pour lancer une boule`;
    }
    if (snowResetBtn) {
      snowResetBtn.dataset.complete = String(knocked >= totalTargets);
    }
  };
  updateSnowHud(0);

  loadThreeDeps().then(({ THREE, GLTFLoader }) => {
    if (disposed) return;

    const renderer = createFullscreenRenderer(THREE, canvas);
    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
    camera.position.set(0, 2.8, 11.4);
    camera.lookAt(0, 3.05, -0.4);

    // Eclairage lumineux, feerique et chaleureux
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x7c93b8, 1.85));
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
    buildSnowGroundAndRocks(THREE, exteriorGroup);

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
      return { group: g, wobble: 0 };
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
    /** @type {any} */
    let santaCurve = null;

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

    // Cadeaux tombant dans la cheminee + particules de fumee
    const chimneyGifts = [];
    const giftColors = [0xc82333, 0x1b5e3f, 0xe8be6a];
    for (let i = 0; i < 3; i += 1) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.22, 0.24),
        new THREE.MeshStandardMaterial({ color: giftColors[i], roughness: 0.4 })
      );
      box.visible = false;
      exteriorGroup.add(box);
      chimneyGifts.push(box);
    }

    const smokePuffs = [];
    for (let i = 0; i < 16; i += 1) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xf6f9ff, transparent: true, opacity: 0, roughness: 0.95 })
      );
      puff.visible = false;
      exteriorGroup.add(puff);
      smokePuffs.push({ mesh: puff, life: i * 0.14 });
    }

    // Interieur du chalet (Ecran 2 phase tree/gifts/ready)
    const interior = buildCabinInterior(THREE);
    scene.add(interior.group);

    // Chargement des 4 GLB
    const loader = new GLTFLoader();
    loadGlbCached(loader, CHALET_GLB_URL, 'chalet').then((proto) => {
      if (disposed || !proto) return;
      const chalet = proto.clone(true);
      chalet.position.set(0, -0.02, -1.15);
      chalet.scale.setScalar(1.06);
      exteriorGroup.add(chalet);
    });
    loadGlbCached(loader, SAPIN_GLB_URL, 'sapin').then((proto) => {
      if (disposed || !proto) return;
      for (const ta of treeAnchors) {
        ta.group.add(proto.clone(true));
      }
      const bigTree = proto.clone(true);
      bigTree.scale.setScalar(1.22);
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
    let knockedCount = 0;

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

    const drag = {
      mode: /** @type {'none'|'snow'|'orbit'|'look'} */ ('none'),
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      dist: 0,
      vx: 0,
      vy: 0,
    };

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

    const onPointerDown = (ev) => {
      if (opts.isCardActive()) return;
      if (opts.isMidnightActive()) {
        // Test clic sur un cadeau 3D dans l'interieur
        if (interior.group.visible) {
          ndc.set((ev.clientX / window.innerWidth) * 2 - 1, -(ev.clientY / window.innerHeight) * 2 + 1);
          raycaster.setFromCamera(ndc, camera);
          const hits = raycaster.intersectObjects(interior.giftMeshes, true);
          if (hits.length > 0) {
            opts.onOpenGift();
            return;
          }
        }
        drag.mode = 'look';
        drag.lastX = ev.clientX;
        drag.lastY = ev.clientY;
        return;
      }

      if (!opts.isCountdownActive()) return;
      if (ev.clientY >= window.innerHeight * 0.52) {
        drag.mode = 'snow';
        drag.startX = ev.clientX;
        drag.startY = ev.clientY;
        drag.lastX = ev.clientX;
        drag.lastY = ev.clientY;
        drag.dist = 0;
        drag.vx = 0;
        drag.vy = 0;
        projectScreenToSnow(ev.clientX, ev.clientY, hitPoint);
        previewBall.position.copy(hitPoint);
        previewBall.scale.setScalar(0.75);
        previewBall.visible = true;
      } else {
        drag.mode = 'orbit';
        drag.lastX = ev.clientX;
        drag.lastY = ev.clientY;
      }
    };

    const onPointerMove = (ev) => {
      if (opts.isCardActive()) return;
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const nx = Math.max(-1, Math.min(1, (ev.clientX / vw) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, (ev.clientY / vh) * 2 - 1));
      opts.onParallax?.(nx, ny);

      if (opts.isMidnightActive()) {
        if (drag.mode === 'look') {
          targetInteriorYaw = Math.max(-0.52, Math.min(0.52, targetInteriorYaw - (ev.clientX - drag.lastX) * 0.004));
          targetInteriorPitch = Math.max(-0.22, Math.min(0.24, targetInteriorPitch - (ev.clientY - drag.lastY) * 0.003));
          drag.lastX = ev.clientX;
          drag.lastY = ev.clientY;
        } else if (ev.pointerType === 'mouse') {
          targetInteriorYaw = -nx * 0.36;
          targetInteriorPitch = -ny * 0.16;
        }
        return;
      }

      if (!opts.isCountdownActive()) return;
      if (drag.mode === 'snow') {
        const step = Math.hypot(ev.clientX - drag.lastX, ev.clientY - drag.lastY);
        drag.vx = ev.clientX - drag.lastX;
        drag.vy = ev.clientY - drag.lastY;
        drag.lastX = ev.clientX;
        drag.lastY = ev.clientY;
        drag.dist += step;
        projectScreenToSnow(ev.clientX, ev.clientY, hitPoint);
        previewBall.position.copy(hitPoint);
        previewBall.scale.setScalar(Math.min(1.45, 0.75 + drag.dist * 0.006));
      } else if (drag.mode === 'orbit') {
        targetOrbitYaw = Math.max(-0.45, Math.min(0.45, targetOrbitYaw + (ev.clientX - drag.lastX) * 0.0035));
        targetOrbitPitch = Math.max(-0.14, Math.min(0.14, targetOrbitPitch + (ev.clientY - drag.lastY) * 0.002));
        drag.lastX = ev.clientX;
        drag.lastY = ev.clientY;
        opts.onParallax?.(targetOrbitYaw / 0.45, -targetOrbitPitch / 0.14);
      } else if (ev.pointerType === 'mouse') {
        targetOrbitYaw = nx * 0.28;
        targetOrbitPitch = -ny * 0.09;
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
      const startPos = previewBall.position.clone();
      const scale = previewBall.scale.x;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.18 * scale, 12, 8), ballMat);
      ball.position.copy(startPos);
      exteriorGroup.add(ball);

      // Viser dans la scene (vers -Z) selon l'elancement ou le prochain bonhomme debout
      const standing = snowmanTargets.find((s) => s.state === 'standing');
      let vx = (drag.vx || (releaseClientX - drag.startX) * 0.15) * 0.18;
      let vz = -6.8 - Math.min(3.5, Math.max(0, -drag.vy) * 0.28);
      let vy = 4.3;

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
      if (drag.mode === 'snow') {
        launch3DBall(ev.clientX);
      }
      drag.mode = 'none';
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
      for (let i = activeBalls.length - 1; i >= 0; i -= 1) {
        const b = activeBalls[i];
        b.life += dt;
        b.vy -= 13.5 * dt;
        b.mesh.position.x += b.vx * dt;
        b.mesh.position.y += b.vy * dt;
        b.mesh.position.z += b.vz * dt;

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

        // Collision bonus avec les 4 sapins (tremblement)
        for (const ta of treeAnchors) {
          const dx = b.mesh.position.x - ta.group.position.x;
          const dz = b.mesh.position.z - ta.group.position.z;
          if (Math.hypot(dx, dz) < 0.72 && b.mesh.position.y < 2.2) {
            ta.wobble = 0.22;
            spawnBurst3D(new THREE.Vector3(ta.group.position.x, 1.1, ta.group.position.z), 10);
            b.vz *= -0.3;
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
        if (ta.wobble > 0.002) {
          ta.wobble *= Math.pow(0.08, dt);
          ta.group.rotation.z = Math.sin(clock.elapsedTime * 28) * ta.wobble;
        } else {
          ta.group.rotation.z = 0;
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

    const renderLoop = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(renderLoop);

      if (opts.isCardActive()) {
        canvas.style.display = 'none';
        return;
      }
      canvas.style.display = 'block';

      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      windowGlow.intensity = 4.2 + currentZoom * 1.4 + Math.sin(elapsed * 2.5) * 0.3;

      if (opts.isCountdownActive()) {
        exteriorGroup.visible = true;
        interior.group.visible = false;
        santaPivot.visible = false;
        santaHeroLight.intensity = 0;
        for (const cg of chimneyGifts) cg.visible = false;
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
        phaseElapsed += dt;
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
            const t = Math.min(1, phaseElapsed / 3.8);
            santaPivot.visible = midnightPhase === 'sleigh';
            if (santaPivot.visible) {
              const u = Math.max(0, Math.min(1, t + 0.085 * Math.sin(t * Math.PI * 2)));
              santaCurve.getPointAt(u, tmpVec);
              santaCurve.getPointAt(Math.min(1, u + 0.018), aheadVec);
              santaCurve.getPointAt(Math.max(0, u - 0.018), behindVec);

              santaPivot.position.copy(tmpVec);
              santaPivot.lookAt(aheadVec);

              // Inclinaison naturelle dans le virage (roll + pitch) + galop ondulant des 2 rennes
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

              const sc = 0.16 + 0.56 * Math.sin(Math.pow(u, 0.76) * Math.PI * 0.86);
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
          } else if (midnightPhase === 'chimney' || midnightPhase === 'door') {
            santaPivot.visible = false;
            santaHeroLight.intensity = 0;
            const ct = Math.min(1, phaseElapsed / 2.0);
            // Plongee vers la cheminee (0.72, 3.1, -0.92)
            const cx = 0.35 + ct * 0.37;
            const cy = 2.8 + Math.sin(ct * Math.PI) * 1.7 - ct * 0.3;
            const cz = 6.2 - ct * 6.9;
            camera.position.set(cx, cy, cz);
            camera.lookAt(0.72, 2.75 - ct * 0.9, -0.92);

            // Cadeaux tombant dans la cheminee
            chimneyGifts.forEach((cg, idx) => {
              const gt = Math.max(0, Math.min(1, (phaseElapsed - idx * 0.24) / 0.85));
              cg.visible = gt > 0 && gt < 1;
              if (cg.visible) {
                cg.position.set(0.72 + (idx - 1) * 0.08, 4.9 - gt * 2.1, -0.92);
                cg.rotation.y += dt * 3.5;
              }
            });

            // Fumee douce qui monte
            for (const sp of smokePuffs) {
              sp.life = (sp.life + dt * 0.55) % 1.0;
              sp.mesh.visible = true;
              sp.mesh.position.set(
                0.72 + Math.sin(sp.life * 5 + elapsed) * 0.14,
                3.25 + sp.life * 2.2,
                -0.92 + Math.cos(sp.life * 4) * 0.1
              );
              sp.mesh.scale.setScalar(0.55 + sp.life * 1.8);
              sp.mesh.material.opacity = Math.sin(sp.life * Math.PI) * 0.45;
            }
          }
        } else {
          // Interieur du chalet face au grand sapin 3D + Look-Around
          exteriorGroup.visible = false;
          interior.group.visible = true;
          santaPivot.visible = false;

          interiorYaw += (targetInteriorYaw - interiorYaw) * 0.08;
          interiorPitch += (targetInteriorPitch - interiorPitch) * 0.08;

          camera.position.set(0, 1.85, 3.6);
          const lookX = Math.sin(interiorYaw) * 4.4;
          const lookY = 1.65 + interiorPitch * 3.2;
          const lookZ = -0.6 - (1 - Math.cos(interiorYaw)) * 1.6;
          camera.lookAt(lookX, lookY, lookZ);

          interior.fireLight.intensity = 6.2 + Math.sin(elapsed * 7.5) * 0.8 + Math.cos(elapsed * 13) * 0.4;
          interior.embers.forEach((em, idx) => {
            em.scale.y = 0.85 + Math.sin(elapsed * 9 + idx * 1.7) * 0.35;
          });
          interior.treeAnchor.rotation.y += dt * 0.16;

          if (giftOpenAnim) {
            giftOpenT = Math.min(1, giftOpenT + dt * 2.2);
            for (const gm of interior.giftMeshes) {
              const lid = gm.userData.lid;
              if (lid) {
                lid.position.y = 0.44 + giftOpenT * 0.55;
                lid.rotation.x = -giftOpenT * 0.65;
              }
            }
          } else {
            for (const gm of interior.giftMeshes) {
              const lid = gm.userData.lid;
              if (lid) {
                lid.position.y = gm === interior.giftMeshes[0] ? 0.44 : gm === interior.giftMeshes[1] ? 0.36 : 0.34;
                lid.rotation.x = 0;
              }
            }
          }
        }
        renderer.render(scene, camera);
      }
    };
    rafId = window.requestAnimationFrame(renderLoop);

    cleanupInner = () => {
      window.cancelAnimationFrame(rafId);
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
  });

  return {
    setZoom(progress) {
      targetZoom = Math.max(0, Math.min(1, progress));
    },
    setMidnightPhase(phase) {
      if (midnightPhase !== phase) {
        midnightPhase = phase;
        phaseElapsed = 0;
        if (phase === 'sleigh') {
          santaCurve = null;
        }
        if (phase === 'idle' || phase === 'rising') {
          santaCurve = null;
          giftOpenAnim = false;
          giftOpenT = 0;
        }
      }
    },
    triggerGiftOpen() {
      giftOpenAnim = true;
      giftOpenT = 0;
    },
    destroy() {
      disposed = true;
      cleanupInner();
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

  stage.append(shadow, glow, img);
  zoomWrap.appendChild(stage);
  container.classList.add('chalet-horizon--25d');
  container.style.setProperty('--chalet-zoom', '0');
  container.replaceChildren(zoomWrap);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let targetZoom = 0;
  let currentZoom = 0;
  let zoomRaf = 0;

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
    destroy() {
      if (zoomRaf) window.cancelAnimationFrame(zoomRaf);
    },
  };
}

/**
 * @brief Monte les elements 2.5D WebP de l'ecran de minuit (Pere Noel + Sapin + look-around tactile).
 * @param {HTMLElement} midnightScreen Section #screen-midnight.
 * @return {() => void} Fonction de nettoyage.
 */
function mountMidnight25D(midnightScreen) {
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
    stage.append(shadow, starGlow, img);
    sapinContainer.classList.add('pine-wrap--25d');
    sapinContainer.replaceChildren(stage);
  }

  const sleighEl = document.getElementById('sleigh');
  if (sleighEl) {
    const santaImg = document.createElement('img');
    santaImg.className = 'sleigh-25d-img';
    santaImg.src = PERE_NOEL_25D_URL;
    santaImg.alt = '';
    santaImg.decoding = 'async';
    sleighEl.replaceChildren(santaImg);
  }

  // Look-around tactile/souris doux dans l'interieur 2.5D
  const interiorEl = /** @type {HTMLElement|null} */ (midnightScreen.querySelector('.midnight-interior'));
  const onMove = (ev) => {
    if (!interiorEl) return;
    const nx = Math.max(-1, Math.min(1, (ev.clientX / (window.innerWidth || 1)) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, (ev.clientY / (window.innerHeight || 1)) * 2 - 1));
    interiorEl.style.setProperty('--look-x', `${(-nx * 14).toFixed(1)}px`);
    interiorEl.style.setProperty('--look-y', `${(-ny * 8).toFixed(1)}px`);
  };
  midnightScreen.addEventListener('pointermove', onMove, { passive: true });
  return () => {
    midnightScreen.removeEventListener('pointermove', onMove);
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
 *   onSnowHit: () => void,
 *   onOpenGift: () => void,
 *   emitGoldTrail?: (x: number, y: number, count?: number) => void,
 *   onParallax?: (nx: number, ny: number) => void
 * }} opts References et callbacks applicatifs.
 * @return {{ mode: 'webgl'|'25d', setChaletZoom: (progress: number) => void, setMidnightPhase: (phase: string) => void, triggerGiftOpen: () => void, destroy: () => void }}
 */
export function mountHybridScenes(opts) {
  const useWebGL = shouldUseWebGL();

  if (useWebGL) {
    const ctrl = mountFullscreenWebGL(opts);
    return {
      mode: 'webgl',
      setChaletZoom: ctrl.setZoom,
      setMidnightPhase: ctrl.setMidnightPhase,
      triggerGiftOpen: ctrl.triggerGiftOpen,
      destroy: ctrl.destroy,
    };
  }

  document.body.classList.add('mode-25d');
  const cleanups = [];
  let setChaletZoom = /** @type {(progress: number) => void} */ (() => {});
  const chaletContainer = document.getElementById('chalet-horizon');
  if (chaletContainer) {
    const chaletCtrl = mountChalet25D(chaletContainer, { countdownScreen: opts.countdownScreen });
    setChaletZoom = chaletCtrl.setZoom;
    cleanups.push(chaletCtrl.destroy);
  }
  cleanups.push(mountMidnight25D(opts.midnightScreen));

  const apply25DParallax = (nx, ny) => {
    opts.onParallax?.(nx, ny);
    if (chaletContainer && opts.isCountdownActive()) {
      chaletContainer.classList.add('is-pointer-active');
      chaletContainer.style.setProperty('--chalet-ry', `${(nx * 6.5).toFixed(2)}deg`);
      chaletContainer.style.setProperty('--chalet-rx', `${(-ny * 3.5).toFixed(2)}deg`);
    }
  };
  const onMove25D = (ev) => {
    if (opts.isCardActive()) return;
    const nx = Math.max(-1, Math.min(1, (ev.clientX / (window.innerWidth || 1)) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, (ev.clientY / (window.innerHeight || 1)) * 2 - 1));
    apply25DParallax(nx, ny);
  };
  const onGyro25D = (ev) => {
    if (opts.isCardActive() || ev.gamma === null || ev.beta === null) return;
    apply25DParallax(Math.max(-1, Math.min(1, ev.gamma / 28)), Math.max(-1, Math.min(1, (ev.beta - 46) / 28)));
  };
  window.addEventListener('pointermove', onMove25D, { passive: true });
  window.addEventListener('deviceorientation', onGyro25D, { passive: true });
  cleanups.push(() => {
    window.removeEventListener('pointermove', onMove25D);
    window.removeEventListener('deviceorientation', onGyro25D);
  });

  return {
    mode: '25d',
    setChaletZoom,
    setMidnightPhase: () => {},
    triggerGiftOpen: () => {},
    destroy() {
      document.body.classList.remove('mode-25d');
      for (const off of cleanups) off();
    },
  };
}
