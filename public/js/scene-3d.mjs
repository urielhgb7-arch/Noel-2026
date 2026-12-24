/**
 * @file scene-3d.mjs
 * @brief Rendu hybride des modeles Blender 5.3 : vraie 3D WebGL (Three.js charge
 * dynamiquement uniquement sur PC capable) et scenes 2.5D WebP ultra-legeres sur
 * petit telephone ou appareil contraint (zero telechargement three.js / GLB).
 */

const CHALET_GLB_URL = '/assets/3d/chalet.glb';
const SAPIN_GLB_URL = '/assets/3d/sapin.glb';
const CHALET_25D_URL = '/assets/25d/chalet-25d.webp';
const SAPIN_25D_URL = '/assets/25d/sapin-25d.webp';

/** @type {{ chalet: any, sapin: any }} */
const gltfCache = { chalet: null, sapin: null };
/** @type {Promise<void>|null} */
let preloadPromise = null;
/** @type {Promise<{ THREE: any, GLTFLoader: any }>|null} */
let threeDepsPromise = null;

/**
 * @brief Charge Three.js et GLTFLoader dynamiquement uniquement quand WebGL PC est actif.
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
 * @brief Detecte un petit telephone ou appareil contraint (< 900px, RAM <= 4 Go ou <= 4 coeurs).
 * @return {boolean} True pour forcer le mode 2.5D WebP sans WebGL.
 */
export function isLowEndOrMobileDevice() {
  const narrow = window.innerWidth < 900;
  const mem = /** @type {number|undefined} */ (/** @type {any} */ (navigator).deviceMemory);
  const cpu = navigator.hardwareConcurrency;
  const lowMem = typeof mem === 'number' && mem <= 4;
  const lowCpu = typeof cpu === 'number' && cpu <= 4;
  const coarse = !window.matchMedia('(pointer: fine)').matches;
  return narrow || lowMem || lowCpu || coarse;
}

/**
 * @brief Determine si l'appareil doit afficher la vraie 3D WebGL (PC) ou le 2.5D WebP.
 * @return {boolean} True pour le mode WebGL PC.
 */
export function shouldUseWebGL() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return !reducedMotion && !isLowEndOrMobileDevice() && isWebGLAvailable();
}

/**
 * @brief Charge une image statique avec promesse tolerante aux erreurs.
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
 * @param {'chalet'|'sapin'} key Cle du cache interne.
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
 * @brief Precharge les assets 3D (PC) ou 2.5D WebP (mobile) en signalant l'avancement.
 * @param {(ratio: number) => void} [onProgress] Rappel de progression [0..1].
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
        const step = () => {
          done += 1;
          onProgress(done / 2);
        };
        return Promise.all([
          loadGlbCached(loader, CHALET_GLB_URL, 'chalet').finally(step),
          loadGlbCached(loader, SAPIN_GLB_URL, 'sapin').finally(step),
        ]);
      })
      .then(() => {
        onProgress(1);
      });
    return preloadPromise;
  }

  let done = 0;
  const step = () => {
    done += 1;
    onProgress(done / 2);
  };
  preloadPromise = Promise.all([
    preloadImage(CHALET_25D_URL).finally(step),
    preloadImage(SAPIN_25D_URL).finally(step),
  ]).then(() => {
    onProgress(1);
  });
  return preloadPromise;
}

/**
 * @brief Configure un renderer Three.js transparent haute qualite.
 * @param {any} THREE Module Three.js.
 * @param {HTMLCanvasElement} canvas Canvas cible.
 * @param {HTMLElement} host Conteneur dimensionnant le canvas.
 * @return {any} Renderer initialise.
 */
function createTransparentRenderer(THREE, canvas, host) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  const w = Math.max(120, host.clientWidth || 380);
  const h = Math.max(120, host.clientHeight || 260);
  renderer.setSize(w, h, false);
  return renderer;
}

/**
 * @brief Cree un nuage de fines etincelles dorees en Three.js.
 * @param {any} THREE Module Three.js.
 * @param {number} count Nombre de particules.
 * @param {number} spread Rayon horizontal.
 * @param {number} height Hauteur maximale.
 * @return {{ points: any, baseY: Float32Array, phases: Float32Array }}
 */
function createSparkleField(THREE, count, spread, height) {
  const positions = new Float32Array(count * 3);
  const baseY = new Float32Array(count);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const ang = Math.random() * Math.PI * 2;
    const rad = (0.38 + Math.random() * 0.62) * spread;
    positions[i * 3] = Math.cos(ang) * rad;
    const y = 0.25 + Math.random() * height;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(ang) * rad;
    baseY[i] = y;
    phases[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffd984,
    size: 0.065,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return { points: new THREE.Points(geo, mat), baseY, phases };
}

/**
 * @brief Libere proprement geometries et materiaux d'un graphe Three.js.
 * @param {any} root Racine de scene.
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
 * @brief Monte le chalet 3D interactif (WebGL) dans #chalet-horizon avec zoom au scroll.
 * @param {HTMLElement} container Conteneur #chalet-horizon.
 * @param {{ countdownScreen: HTMLElement, isActive: () => boolean }} opts Options.
 * @return {{ setZoom: (progress: number) => void, destroy: () => void }}
 */
function mountChaletWebGL(container, opts) {
  const canvas = document.createElement('canvas');
  canvas.className = 'chalet-webgl-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.classList.add('chalet-horizon--webgl');
  container.replaceChildren(canvas);

  let disposed = false;
  let targetZoom = 0;
  let currentZoom = 0;
  let cleanupInner = () => {};

  loadThreeDeps().then(({ THREE, GLTFLoader }) => {
    if (disposed) return;

    const renderer = createTransparentRenderer(THREE, canvas, container);
    const scene = new THREE.Scene();
    const w = Math.max(120, container.clientWidth || 440);
    const h = Math.max(120, container.clientHeight || 270);
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    camera.position.set(0.65, 2.25, 8.2);
    camera.lookAt(0, 1.32, 0);

    scene.add(new THREE.HemisphereLight(0x88b2ee, 0x152238, 1.25));
    const moonLight = new THREE.DirectionalLight(0xa3c6ff, 1.3);
    moonLight.position.set(-4.5, 6.2, 4.2);
    scene.add(moonLight);

    const rimGold = new THREE.DirectionalLight(0xffd88a, 1.3);
    rimGold.position.set(4.5, 4.0, -3.5);
    scene.add(rimGold);

    const windowGlow = new THREE.PointLight(0xffcb6b, 3.4, 7.8);
    windowGlow.position.set(0, 1.15, 1.85);
    scene.add(windowGlow);

    const pivot = new THREE.Group();
    scene.add(pivot);

    const sparkles = createSparkleField(THREE, 34, 2.8, 3.0);
    pivot.add(sparkles.points);

    const loader = new GLTFLoader();
    loadGlbCached(loader, CHALET_GLB_URL, 'chalet').then((chaletProto) => {
      if (disposed || !chaletProto) return;
      const chalet = chaletProto.clone(true);
      chalet.scale.setScalar(0.92);
      pivot.add(chalet);
    });

    let targetRotY = -0.22;
    let targetRotX = 0.02;
    let currentRotY = targetRotY;
    let currentRotX = targetRotX;
    let pointerIdle = true;

    const maxYaw = (14 * Math.PI) / 180;
    const maxPitch = (5 * Math.PI) / 180;

    const onMove = (ev) => {
      if (ev.pointerType !== 'mouse') return;
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const nx = Math.max(-1, Math.min(1, (ev.clientX / vw) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, (ev.clientY / vh) * 2 - 1));
      pointerIdle = false;
      targetRotY = -0.18 + nx * maxYaw;
      targetRotX = ny * maxPitch;
    };

    const onLeave = () => {
      pointerIdle = true;
      targetRotY = -0.18;
      targetRotX = 0.02;
    };

    opts.countdownScreen.addEventListener('pointermove', onMove, { passive: true });
    opts.countdownScreen.addEventListener('pointerleave', onLeave);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      const cw = Math.max(120, container.clientWidth);
      const ch = Math.max(120, container.clientHeight);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch, false);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const renderLoop = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(renderLoop);
      if (!opts.isActive()) return;

      const elapsed = clock.getElapsedTime();
      if (pointerIdle) {
        targetRotY = -0.18 + Math.sin(elapsed * 0.55) * 0.09;
        targetRotX = Math.cos(elapsed * 0.42) * 0.022;
      }
      currentRotY += (targetRotY - currentRotY) * 0.08;
      currentRotX += (targetRotX - currentRotX) * 0.08;
      currentZoom += (targetZoom - currentZoom) * 0.12;

      pivot.rotation.y = currentRotY * (1 - currentZoom * 0.55);
      pivot.rotation.x = currentRotX;

      camera.position.set(
        0.65 * (1 - currentZoom * 0.78),
        2.25 - currentZoom * 0.72,
        8.2 - currentZoom * 4.05
      );
      camera.lookAt(0, 1.32 - currentZoom * 0.34, 0);

      windowGlow.intensity = 3.1 + currentZoom * 1.45 + Math.sin(elapsed * 2.4) * 0.35;

      const posAttr = sparkles.points.geometry.getAttribute('position');
      for (let i = 0; i < sparkles.phases.length; i += 1) {
        const ph = sparkles.phases[i];
        posAttr.setY(i, sparkles.baseY[i] + Math.sin(elapsed * 0.9 + ph) * 0.14);
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(renderLoop);

    cleanupInner = () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      opts.countdownScreen.removeEventListener('pointermove', onMove);
      opts.countdownScreen.removeEventListener('pointerleave', onLeave);
      disposeObjectTree(scene);
      renderer.dispose();
    };
  });

  return {
    setZoom(progress) {
      targetZoom = Math.max(0, Math.min(1, progress));
    },
    destroy() {
      disposed = true;
      cleanupInner();
    },
  };
}

/**
 * @brief Monte le sapin 3D interactif (WebGL) dans .pine-wrap pour l'ecran de minuit.
 * @param {HTMLElement} container Conteneur .pine-wrap.
 * @param {{ midnightScreen: HTMLElement, isActive: () => boolean }} opts Options.
 * @return {() => void} Fonction de nettoyage.
 */
function mountSapinWebGL(container, opts) {
  const canvas = document.createElement('canvas');
  canvas.className = 'sapin-webgl-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.classList.add('pine-wrap--webgl');
  container.replaceChildren(canvas);

  let disposed = false;
  let cleanupInner = () => {};

  loadThreeDeps().then(({ THREE, GLTFLoader }) => {
    if (disposed) return;

    const renderer = createTransparentRenderer(THREE, canvas, container);
    const scene = new THREE.Scene();
    const w = Math.max(120, container.clientWidth || 260);
    const h = Math.max(140, container.clientHeight || 310);
    const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 40);
    camera.position.set(0, 2.0, 6.2);
    camera.lookAt(0, 1.65, 0);

    scene.add(new THREE.HemisphereLight(0x8bb4f0, 0x152238, 1.3));
    const keyLight = new THREE.DirectionalLight(0xa2c5ff, 1.25);
    keyLight.position.set(-3.5, 5.5, 4.0);
    scene.add(keyLight);

    const rimGold = new THREE.DirectionalLight(0xffda8b, 1.45);
    rimGold.position.set(3.8, 4.2, -3.2);
    scene.add(rimGold);

    const starGlow = new THREE.PointLight(0xffd46b, 2.5, 6.0);
    starGlow.position.set(0, 3.4, 0.9);
    scene.add(starGlow);

    const treeGroup = new THREE.Group();
    scene.add(treeGroup);

    const sparkles = createSparkleField(THREE, 46, 1.55, 3.4);
    treeGroup.add(sparkles.points);

    const loader = new GLTFLoader();
    loadGlbCached(loader, SAPIN_GLB_URL, 'sapin').then((sapinProto) => {
      if (disposed || !sapinProto) return;
      const sapin = sapinProto.clone(true);
      treeGroup.add(sapin);
    });

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      const cw = Math.max(120, container.clientWidth);
      const ch = Math.max(140, container.clientHeight);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch, false);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastPhase = '';
    let popProgress = 0;
    const clock = new THREE.Clock();

    const renderLoop = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(renderLoop);
      if (!opts.isActive()) return;

      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const phase = opts.midnightScreen.dataset.phase ?? 'idle';

      if (phase === 'idle' || phase === 'rising' || phase === 'sleigh' || phase === 'chimney' || phase === 'door') {
        popProgress = 0;
      } else if (phase !== lastPhase && phase === 'tree') {
        popProgress = 0.05;
      }
      lastPhase = phase;

      if (phase === 'tree' || phase === 'gifts' || phase === 'ready') {
        popProgress = Math.min(1, popProgress + dt * 1.45);
      }

      const ease = 1 - Math.pow(1 - popProgress, 3);
      const overshoot = popProgress < 1 ? Math.sin(popProgress * Math.PI) * 0.06 : 0;
      const sc = Math.max(0.01, ease + overshoot);
      treeGroup.scale.setScalar(sc);
      treeGroup.position.y = (1 - ease) * -1.35;
      treeGroup.rotation.y += dt * 0.42;

      const posAttr = sparkles.points.geometry.getAttribute('position');
      for (let i = 0; i < sparkles.phases.length; i += 1) {
        const ph = sparkles.phases[i];
        posAttr.setY(i, (sparkles.baseY[i] + elapsed * 0.35 + ph) % 3.5);
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(renderLoop);

    cleanupInner = () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      disposeObjectTree(scene);
      renderer.dispose();
    };
  });

  return () => {
    disposed = true;
    cleanupInner();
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

  stage.appendChild(shadow);
  stage.appendChild(glow);
  stage.appendChild(img);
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

  const onMove = (ev) => {
    if (reducedMotion || ev.pointerType !== 'mouse') return;
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const nx = Math.max(-1, Math.min(1, (ev.clientX / vw) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, (ev.clientY / vh) * 2 - 1));
    container.classList.add('is-pointer-active');
    container.style.setProperty('--chalet-rx', `${(-ny * 5).toFixed(2)}deg`);
    container.style.setProperty('--chalet-ry', `${(nx * 9).toFixed(2)}deg`);
  };

  const onLeave = () => {
    container.classList.remove('is-pointer-active');
    container.style.setProperty('--chalet-rx', '0deg');
    container.style.setProperty('--chalet-ry', '0deg');
  };

  if (!reducedMotion) {
    opts.countdownScreen.addEventListener('pointermove', onMove, { passive: true });
    opts.countdownScreen.addEventListener('pointerleave', onLeave);
  }

  return {
    setZoom(progress) {
      targetZoom = Math.max(0, Math.min(1, progress));
      if (!zoomRaf) zoomRaf = window.requestAnimationFrame(stepZoom);
    },
    destroy() {
      if (zoomRaf) window.cancelAnimationFrame(zoomRaf);
      opts.countdownScreen.removeEventListener('pointermove', onMove);
      opts.countdownScreen.removeEventListener('pointerleave', onLeave);
    },
  };
}

/**
 * @brief Monte le sapin 2.5D WebP pre-rendu par Blender (mobile / appareil contraint).
 * @param {HTMLElement} container Conteneur .pine-wrap.
 * @return {() => void} Fonction de nettoyage.
 */
function mountSapin25D(container) {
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

  stage.appendChild(shadow);
  stage.appendChild(starGlow);
  stage.appendChild(img);
  container.classList.add('pine-wrap--25d');
  container.replaceChildren(stage);
  return () => {};
}

/**
 * @brief Monte les scenes hybrides Chalet (Ecran 1) et Sapin (Ecran 2).
 * @param {{
 *   countdownScreen: HTMLElement,
 *   midnightScreen: HTMLElement,
 *   isCountdownActive: () => boolean,
 *   isMidnightActive: () => boolean
 * }} opts References et predicats d'etat des ecrans.
 * @return {{ mode: 'webgl'|'25d', setChaletZoom: (progress: number) => void, destroy: () => void }}
 */
export function mountHybridScenes(opts) {
  const chaletContainer = document.getElementById('chalet-horizon');
  const sapinContainer = /** @type {HTMLElement|null} */ (opts.midnightScreen.querySelector('.pine-wrap'));
  const useWebGL = shouldUseWebGL();

  const cleanups = [];
  let setChaletZoom = /** @type {(progress: number) => void} */ (() => {});

  if (chaletContainer) {
    const chaletCtrl = useWebGL
      ? mountChaletWebGL(chaletContainer, { countdownScreen: opts.countdownScreen, isActive: opts.isCountdownActive })
      : mountChalet25D(chaletContainer, { countdownScreen: opts.countdownScreen });
    setChaletZoom = chaletCtrl.setZoom;
    cleanups.push(chaletCtrl.destroy);
  }
  if (sapinContainer) {
    cleanups.push(
      useWebGL
        ? mountSapinWebGL(sapinContainer, { midnightScreen: opts.midnightScreen, isActive: opts.isMidnightActive })
        : mountSapin25D(sapinContainer)
    );
  }

  return {
    mode: useWebGL ? 'webgl' : '25d',
    setChaletZoom,
    destroy() {
      for (const off of cleanups) off();
    },
  };
}
