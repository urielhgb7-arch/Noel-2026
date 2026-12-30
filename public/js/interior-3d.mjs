/**
 * @file interior-3d.mjs
 * @brief Construction et animation de la scene interieure du chalet WebGL :
 * parquet satine, tapis velours carmin double bordure or, fenetre etoilee,
 * cheminee en pierre/briques avec buches, braises, chaussettes et bougies,
 * guirlandes au plafond, chute elastique des cadeaux et tourne-disque vinyle 3D.
 */

/** @type {WeakMap<object, { papers: Map<string, any>, ribbons: Map<number, any>, tagTex: any }>} */
const giftTextureCache = new WeakMap();

/**
 * @brief Retourne ou initialise le cache de textures de cadeaux pour l'instance Three.js.
 * @param {any} THREE Module Three.js.
 * @return {{ papers: Map<string, any>, ribbons: Map<number, any>, tagTex: any }}
 */
function getGiftAssetCache(THREE) {
  let cache = giftTextureCache.get(THREE);
  if (!cache) {
    cache = {
      papers: new Map(),
      ribbons: new Map(),
      tagTex: createGiftTagTexture(THREE),
    };
    giftTextureCache.set(THREE, cache);
  }
  return cache;
}

/**
 * @brief Determine le style de papier cadeau a partir de la couleur demandee.
 * @param {number} boxColor Couleur hexadecimale.
 * @return {'red'|'green'|'ivory'} Style de papier.
 */
function resolvePaperStyle(boxColor) {
  const r = (boxColor >> 16) & 0xff;
  const g = (boxColor >> 8) & 0xff;
  const b = boxColor & 0xff;
  if (r > 210 && g > 205 && b > 195) return 'ivory';
  if (g > r + 15) return 'green';
  return 'red';
}

/**
 * @brief Dessine un petit flocon ou etoile doree sur un contexte Canvas 2D.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} x Centre X.
 * @param {number} y Centre Y.
 * @param {number} r Rayon.
 * @param {string} color Couleur.
 * @return {void}
 */
function drawTinyStarOrFlake(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, r * 0.24), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * @brief Dessine un brin de houx (2 feuilles vertes et 3 baies rouges) sur papier ivoire.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} x Centre X.
 * @param {number} y Centre Y.
 * @param {number} angle Rotation en radians.
 * @return {void}
 */
function drawHollySprig(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#1b5e3f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * 9, -7, side * 14, 0);
    ctx.quadraticCurveTo(side * 8, 6, 0, 0);
    ctx.fill();
  }
  ctx.fillStyle = '#c82333';
  for (const [bx, by] of [[0, -2.5], [-2.8, 1.8], [2.8, 1.8]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * @brief Genere et met en cache une texture procedurale 512x512 de papier cadeau festif.
 * @param {any} THREE Module Three.js.
 * @param {'red'|'green'|'ivory'} style Style du papier.
 * @return {any} CanvasTexture SRGB.
 */
function getWrappedPaperTexture(THREE, style) {
  const cache = getGiftAssetCache(THREE);
  if (cache.papers.has(style)) return cache.papers.get(style);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (style === 'red') {
      const grad = ctx.createLinearGradient(0, 0, 512, 512);
      grad.addColorStop(0, '#9e1322');
      grad.addColorStop(0.5, '#be1c2d');
      grad.addColorStop(1, '#981120');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Rayures diagonales satinees + lisere or discret
      for (let i = -512; i < 1024; i += 48) {
        ctx.fillStyle = 'rgba(255, 224, 210, 0.09)';
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 20, 0);
        ctx.lineTo(i - 492, 512);
        ctx.lineTo(i - 512, 512);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(232, 190, 106, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(i + 22, 0);
        ctx.lineTo(i - 490, 512);
        ctx.stroke();
      }
      for (let y = 32; y < 512; y += 64) {
        for (let x = ((y / 64) % 2) * 32 + 24; x < 512; x += 64) {
          drawTinyStarOrFlake(ctx, x, y, 7, 'rgba(255, 232, 165, 0.52)');
        }
      }
    } else if (style === 'green') {
      const grad = ctx.createLinearGradient(0, 0, 512, 512);
      grad.addColorStop(0, '#134a31');
      grad.addColorStop(0.5, '#1d6443');
      grad.addColorStop(1, '#12462e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Tartan / losanges festifs dores et rouges
      ctx.lineWidth = 2;
      for (let i = -512; i < 1024; i += 64) {
        ctx.strokeStyle = 'rgba(232, 190, 106, 0.34)';
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 512, 512);
        ctx.moveTo(i + 512, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();
      }
      ctx.lineWidth = 3;
      for (let i = 32; i < 512; i += 64) {
        ctx.strokeStyle = 'rgba(185, 28, 44, 0.30)';
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
      }
      for (let y = 32; y < 512; y += 64) {
        for (let x = 32; x < 512; x += 64) {
          drawTinyStarOrFlake(ctx, x, y, 5.5, 'rgba(255, 235, 175, 0.58)');
        }
      }
    } else {
      const grad = ctx.createLinearGradient(0, 0, 512, 512);
      grad.addColorStop(0, '#fffdf7');
      grad.addColorStop(0.5, '#f8f0e0');
      grad.addColorStop(1, '#f4e9d6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Pois dores et brins de houx
      for (let y = 26; y < 512; y += 56) {
        for (let x = 28; x < 512; x += 56) {
          const ox = x + ((Math.floor(y / 56) % 2) * 26);
          if (((x + y) / 56) % 2 === 0) {
            ctx.fillStyle = 'rgba(220, 172, 74, 0.62)';
            ctx.beginPath();
            ctx.arc(ox % 512, y, 4.2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            drawHollySprig(ctx, ox % 512, y, ((x * 7 + y) % 10) * 0.25);
          }
        }
      }
    }

    // Ombrage doux de pliage papier sur les bords
    const edgeAlpha = style === 'ivory' ? 0.12 : 0.24;
    const vTop = ctx.createLinearGradient(0, 0, 0, 26);
    vTop.addColorStop(0, `rgba(12, 6, 8, ${edgeAlpha})`);
    vTop.addColorStop(1, 'rgba(12, 6, 8, 0)');
    ctx.fillStyle = vTop;
    ctx.fillRect(0, 0, 512, 26);
    const vBot = ctx.createLinearGradient(0, 512, 0, 486);
    vBot.addColorStop(0, `rgba(12, 6, 8, ${edgeAlpha})`);
    vBot.addColorStop(1, 'rgba(12, 6, 8, 0)');
    ctx.fillStyle = vBot;
    ctx.fillRect(0, 486, 512, 26);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.papers.set(style, tex);
  return tex;
}

/**
 * @brief Genere et met en cache une texture de ruban satin tisse a double lisere dore.
 * @param {any} THREE Module Three.js.
 * @param {number} ribbonColor Couleur hexadecimale du ruban.
 * @return {any} CanvasTexture SRGB.
 */
function getSatinRibbonTexture(THREE, ribbonColor) {
  const cache = getGiftAssetCache(THREE);
  if (cache.ribbons.has(ribbonColor)) return cache.ribbons.get(ribbonColor);

  const r = (ribbonColor >> 16) & 0xff;
  const g = (ribbonColor >> 8) & 0xff;
  const b = ribbonColor & 0xff;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const baseGrad = ctx.createLinearGradient(0, 0, 256, 0);
    baseGrad.addColorStop(0, `rgb(${Math.round(r * 0.72)}, ${Math.round(g * 0.72)}, ${Math.round(b * 0.72)})`);
    baseGrad.addColorStop(0.5, `rgb(${Math.min(255, Math.round(r * 1.12))}, ${Math.min(255, Math.round(g * 1.12))}, ${Math.min(255, Math.round(b * 1.12))})`);
    baseGrad.addColorStop(1, `rgb(${Math.round(r * 0.72)}, ${Math.round(g * 0.72)}, ${Math.round(b * 0.72)})`);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 256, 256);

    // Fin tissage soyeux
    ctx.strokeStyle = 'rgba(255, 250, 232, 0.10)';
    ctx.lineWidth = 1;
    for (let y = 2; y < 256; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }

    // Double lisere dore sur les deux bords
    ctx.fillStyle = 'rgba(255, 238, 178, 0.92)';
    ctx.fillRect(10, 0, 7, 256);
    ctx.fillRect(239, 0, 7, 256);
    ctx.fillStyle = 'rgba(176, 128, 38, 0.78)';
    ctx.fillRect(20, 0, 3, 256);
    ctx.fillRect(233, 0, 3, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.ribbons.set(ribbonColor, tex);
  return tex;
}

/**
 * @brief Genere une etiquette cadeau ivoire bordee d'or avec oeillet metallique.
 * @param {any} THREE Module Three.js.
 * @return {any} CanvasTexture SRGB.
 */
function createGiftTagTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fff9ec';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#d4a644';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 144);
    ctx.strokeStyle = '#e8be6a';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 224, 128);

    // Oeillet dore et motif festif minimal
    ctx.strokeStyle = '#c89532';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(38, 80, 9, 0, Math.PI * 2);
    ctx.stroke();

    drawTinyStarOrFlake(ctx, 82, 62, 10, '#c89532');
    ctx.fillStyle = '#8b242c';
    ctx.fillRect(108, 56, 106, 6);
    ctx.fillStyle = 'rgba(139, 36, 44, 0.55)';
    ctx.fillRect(108, 76, 86, 4);
    ctx.fillRect(108, 92, 64, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Construit un chou couture a 6 boucles, noeud bombe et 2 queues en V sur le couvercle.
 * @param {any} THREE Module Three.js.
 * @param {any} ribMat Materiau ruban satin.
 * @param {number} s Facteur d'echelle proportionnel a la boite.
 * @return {any} Groupe 3D de la rosace.
 */
function buildBowRosette3D(THREE, ribMat, s) {
  const bowGroup = new THREE.Group();
  const loopGeo = new THREE.TorusGeometry(0.052 * s, 0.015 * s, 10, 20);
  for (let i = 0; i < 6; i += 1) {
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI) / 3 + 0.22;
    const loop = new THREE.Mesh(loopGeo, ribMat);
    loop.scale.set(0.58, 1.0, 1.38);
    loop.rotation.x = 0.48;
    loop.position.set(0, 0.028 * s, 0.052 * s);
    holder.add(loop);
    bowGroup.add(holder);
  }

  const centerKnot = new THREE.Mesh(new THREE.SphereGeometry(0.032 * s, 12, 10), ribMat);
  centerKnot.scale.set(1.18, 0.78, 1.18);
  centerKnot.position.y = 0.026 * s;
  bowGroup.add(centerKnot);

  // 2 pans de ruban ondules decoupes en queue d'aronde (swallowtail)
  const tailShape = new THREE.Shape();
  const len = 0.175 * s;
  const hw = 0.026 * s;
  tailShape.moveTo(0, -hw * 0.65);
  tailShape.lineTo(len, -hw * 1.15);
  tailShape.lineTo(len - 0.036 * s, 0);
  tailShape.lineTo(len, hw * 1.15);
  tailShape.lineTo(0, hw * 0.65);
  tailShape.closePath();

  const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.004 * s, bevelEnabled: false, curveSegments: 6 });
  tailGeo.rotateX(-Math.PI / 2);
  const pos = tailGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    pos.setY(i, pos.getY(i) + Math.sin((px / len) * Math.PI * 1.4) * 0.014 * s);
  }
  tailGeo.computeVertexNormals();

  for (const ang of [0.42, -0.48]) {
    const tail = new THREE.Mesh(tailGeo, ribMat);
    tail.position.y = 0.006 * s;
    tail.rotation.y = ang + Math.PI * 0.25;
    bowGroup.add(tail);
  }

  return bowGroup;
}

/**
 * @brief Construit un cadeau 3D luxueusement emballe (papier a motifs, satin a lisere or, chou 6 boucles, etiquette).
 * @param {any} THREE Module Three.js.
 * @param {{ w: number, h: number, d: number, boxColor: number, ribbonColor: number, x: number, z: number, rotY: number }} cfg Specification.
 * @return {any} Groupe 3D du cadeau.
 */
export function createGiftMesh3D(THREE, cfg) {
  const g = new THREE.Group();
  g.position.set(cfg.x, 0, cfg.z);
  g.rotation.y = cfg.rotY;

  const style = resolvePaperStyle(cfg.boxColor);
  const paperTex = getWrappedPaperTexture(THREE, style);
  const ribbonTex = getSatinRibbonTexture(THREE, cfg.ribbonColor);
  const cache = getGiftAssetCache(THREE);

  const boxMat = new THREE.MeshStandardMaterial({
    map: paperTex,
    roughness: 0.34,
    metalness: 0.08,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    map: ribbonTex,
    roughness: 0.2,
    metalness: 0.55,
  });
  const lidShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0b0507,
    transparent: true,
    opacity: 0.34,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d), boxMat);
  body.position.y = cfg.h * 0.5;

  // Ombre fine sous le rebord du couvercle pour le relief volumetrique
  const underLidShadow = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.008, 0.024, cfg.d + 0.008), lidShadowMat);
  underLidShadow.position.y = cfg.h - 0.026;

  const ribW = Math.max(0.052, Math.min(cfg.w, cfg.d) * 0.145);
  const ribBodyA = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.012, cfg.h + 0.004, ribW), ribMat);
  ribBodyA.position.y = cfg.h * 0.5;
  const ribBodyB = new THREE.Mesh(new THREE.BoxGeometry(ribW, cfg.h + 0.004, cfg.d + 0.012), ribMat);
  ribBodyB.position.y = cfg.h * 0.5;

  // Couvercle emboite + rubans croises + chou 6 boucles + etiquette ivoire bordee d'or
  const lid = new THREE.Group();
  lid.position.y = cfg.h;
  const lidH = Math.max(0.06, cfg.h * 0.18);
  const lidW = cfg.w + 0.04;
  const lidD = cfg.d + 0.04;
  const lidCenterY = lidH * 0.5 - 0.018;

  const lidBox = new THREE.Mesh(new THREE.BoxGeometry(lidW, lidH, lidD), boxMat);
  lidBox.position.y = lidCenterY;
  const ribLidA = new THREE.Mesh(new THREE.BoxGeometry(lidW + 0.012, lidH + 0.01, ribW * 1.04), ribMat);
  ribLidA.position.y = lidCenterY + 0.001;
  const ribLidB = new THREE.Mesh(new THREE.BoxGeometry(ribW * 1.04, lidH + 0.01, lidD + 0.012), ribMat);
  ribLidB.position.y = lidCenterY + 0.001;

  const scaleFactor = Math.max(0.75, Math.min(cfg.w, cfg.d) / 0.42);
  const bow = buildBowRosette3D(THREE, ribMat, scaleFactor);
  bow.position.y = lidH - 0.012;

  const tagMat = new THREE.MeshStandardMaterial({ map: cache.tagTex, roughness: 0.45, metalness: 0.08 });
  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.125 * scaleFactor, 0.005, 0.076 * scaleFactor), tagMat);
  tag.position.set(cfg.w * 0.22, lidH - 0.008, cfg.d * 0.22);
  tag.rotation.set(0.04, 0.48, -0.05);

  lid.add(lidBox, ribLidA, ribLidB, bow, tag);
  g.add(body, underLidShadow, ribBodyA, ribBodyB, lid);

  g.traverse((node) => {
    node.userData.isGift = true;
  });
  g.userData.lid = lid;
  g.userData.baseH = cfg.h;
  return g;
}

/**
 * @brief Genere une texture procedurale de lames de parquet bois chaud.
 * @param {any} THREE Module Three.js.
 * @return {any} Texture Three.js configuree en repetition.
 */
function createWoodPlankTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6c3a22';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8;
    const rowH = 512 / rows;
    const shades = ['#69371f', '#744026', '#5e301b', '#7b452a'];
    for (let r = 0; r < rows; r += 1) {
      const y = r * rowH;
      const offset = (r % 2) * 128;
      for (let c = -1; c < 3; c += 1) {
        const x = c * 256 + offset;
        ctx.fillStyle = shades[(r + c + 4) % shades.length];
        ctx.fillRect(x + 2, y + 2, 252, rowH - 4);
        ctx.strokeStyle = 'rgba(255, 206, 150, 0.09)';
        ctx.lineWidth = 1.5;
        for (let g = 8; g < rowH - 6; g += 12) {
          ctx.beginPath();
          ctx.moveTo(x + 4, y + g);
          ctx.lineTo(x + 250, y + g + ((r % 2) * 3 - 1.5));
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(28, 12, 6, 0.55)';
      ctx.fillRect(0, y, 512, 2.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/**
 * @brief Dessine un renne articule en silhouette noire avec cycle de galop fluide et bois mobiles.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} x Centre X.
 * @param {number} y Centre Y.
 * @param {number} phase Phase de galop en radians.
 * @param {number} sc Echelle.
 * @return {void}
 */
function drawReindeerSilhouette(ctx, x, y, phase, sc) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.rotate(Math.sin(phase) * 0.11);

  ctx.fillStyle = '#090e1a';
  ctx.strokeStyle = '#090e1a';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Corps elance + croupe + queue
  ctx.beginPath();
  ctx.ellipse(0, 0, 11.5, 4.4, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-10.5, -1.5);
  ctx.lineTo(-14.5, -4.5);
  ctx.lineTo(-12.2, -0.2);
  ctx.closePath();
  ctx.fill();

  // Cou dresse + tete + bois ramifies avec leger hochement
  const headNod = Math.cos(phase) * 0.11;
  ctx.save();
  ctx.translate(8.5, -2.5);
  ctx.rotate(headNod);
  ctx.beginPath();
  ctx.moveTo(-2.5, 2.5);
  ctx.quadraticCurveTo(2.2, -5.5, 5.2, -10.5);
  ctx.lineTo(8.5, -10.2);
  ctx.quadraticCurveTo(6.2, -3.5, 2.4, 3.2);
  ctx.closePath();
  ctx.fill();

  // Museau fin
  ctx.beginPath();
  ctx.ellipse(9.2, -10.0, 4.8, 2.1, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Bois ramifies
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.moveTo(5.6, -12.0);
  ctx.quadraticCurveTo(2.2, -19.5, -1.8, -22.2);
  ctx.moveTo(3.4, -16.8);
  ctx.lineTo(6.8, -19.8);
  ctx.moveTo(1.2, -19.6);
  ctx.lineTo(2.5, -23.5);
  ctx.moveTo(6.4, -12.2);
  ctx.quadraticCurveTo(5.5, -18.2, 3.8, -21.0);
  ctx.stroke();
  ctx.restore();

  // 4 pattes articulees (avant + arriere en dephasage de galop)
  const legPairs = [
    { hipX: 6.5, hipY: 2.2, p: phase, dir: 1 },
    { hipX: 5.0, hipY: 2.4, p: phase + 0.65, dir: 1 },
    { hipX: -7.5, hipY: 2.0, p: phase + Math.PI * 0.85, dir: -1 },
    { hipX: -9.0, hipY: 2.2, p: phase + Math.PI * 0.85 + 0.65, dir: -1 },
  ];
  ctx.lineWidth = 2.0;
  for (const leg of legPairs) {
    const s = Math.sin(leg.p);
    const kneeX = leg.hipX + s * 6.5 + leg.dir * 2.4;
    const kneeY = leg.hipY + 6.4 - Math.max(0, s * leg.dir) * 2.8;
    const hoofX = kneeX + (s * 4.5 - leg.dir * 1.4);
    const hoofY = kneeY + 5.6 - Math.max(0, -s) * 2.6;
    ctx.beginPath();
    ctx.moveTo(leg.hipX, leg.hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(hoofX, hoofY);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * @brief Dessine la silhouette du Pere Noel dans son traineau tire par 2 rennes devant la Pleine Lune.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} cx Centre Lune X.
 * @param {number} cy Centre Lune Y.
 * @param {number} t Temps ecoule en secondes.
 * @return {void}
 */
function drawSantaMoonSilhouette(ctx, cx, cy, t) {
  const bobY = Math.sin(t * 3.4) * 2.3;
  const pitch = Math.cos(t * 3.4) * 0.032;

  ctx.save();
  ctx.translate(cx - 2, cy + bobY);
  ctx.rotate(pitch);

  // 2 rennes au galop (renne arriere dephase de 1.85 rad)
  drawReindeerSilhouette(ctx, 17, -4, t * 9.2 + 1.85, 0.92);
  drawReindeerSilhouette(ctx, 35, 2, t * 9.2, 1.02);

  ctx.fillStyle = '#090e1a';
  ctx.strokeStyle = '#090e1a';

  // Traineau courbe + patins + hotte + Pere Noel + bonnet flottant
  ctx.save();
  ctx.translate(-25, 4);
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, 9.5);
  ctx.lineTo(13, 9.5);
  ctx.quadraticCurveTo(21, 9.2, 19, 3.2);
  ctx.moveTo(-12, 9.5);
  ctx.lineTo(-10, 4.5);
  ctx.moveTo(6, 9.5);
  ctx.lineTo(7, 4.5);
  ctx.stroke();

  // Caisse du traineau + hotte
  ctx.beginPath();
  ctx.moveTo(-16, 4.5);
  ctx.quadraticCurveTo(-18, -3.5, -13, -5.0);
  ctx.lineTo(-4, -2.5);
  ctx.quadraticCurveTo(3, -1.5, 11, -3.2);
  ctx.quadraticCurveTo(14, 2.5, 9.5, 5.2);
  ctx.lineTo(-14, 5.2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(-9.5, -4.6, 5.2, 0, Math.PI * 2);
  ctx.fill();

  // Corps et tete du Pere Noel + bonnet ondulant au vent
  ctx.beginPath();
  ctx.ellipse(0.5, -5.2, 4.8, 5.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1.8, -11.4, 3.2, 0, Math.PI * 2);
  ctx.fill();

  const hatFlutter = Math.sin(t * 7.8) * 2.2;
  ctx.beginPath();
  ctx.moveTo(-0.5, -13.2);
  ctx.quadraticCurveTo(-4.5, -17.5 + hatFlutter * 0.4, -8.5, -14.2 + hatFlutter);
  ctx.lineTo(-0.8, -10.8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-9.0, -14.0 + hatFlutter, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Renes souples reliant la main du Pere Noel aux colliers des 2 rennes
  const handX = -19;
  const handY = -2;
  const reinWave = Math.sin(t * 6.5) * 2.0;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.quadraticCurveTo(1, 3.5 + reinWave, 23, -6);
  ctx.moveTo(handX, handY);
  ctx.quadraticCurveTo(8, 5.5 - reinWave * 0.7, 41, -1);
  ctx.stroke();

  ctx.restore();
}

/**
 * @brief Initialise l'etat et les couches pre-rendues du canevas anime 384x384 de la fenetre.
 * @param {any} THREE Module Three.js.
 * @return {object} Etat d'animation de la fenetre nocturne.
 */
function createNightSkyWindowState(THREE) {
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Carreau superieur droit (x in [198..384], y in [0..162]) : Pleine Lune nette sans meneau
  const moonX = 288;
  const moonY = 86;
  const moonR = 54;

  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = size;
  bgCanvas.height = size;
  const bgCtx = bgCanvas.getContext('2d');
  if (bgCtx) {
    const grad = bgCtx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#050d1f');
    grad.addColorStop(0.58, '#0c1d3d');
    grad.addColorStop(1, '#172e57');
    bgCtx.fillStyle = grad;
    bgCtx.fillRect(0, 0, size, size);

    const halo = bgCtx.createRadialGradient(moonX, moonY, moonR * 0.65, moonX, moonY, 155);
    halo.addColorStop(0, 'rgba(255, 244, 204, 0.52)');
    halo.addColorStop(0.45, 'rgba(176, 208, 255, 0.18)');
    halo.addColorStop(1, 'rgba(12, 29, 61, 0)');
    bgCtx.fillStyle = halo;
    bgCtx.fillRect(moonX - 160, 0, 320, 260);
  }

  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = 128;
  moonCanvas.height = 128;
  const mCtx = moonCanvas.getContext('2d');
  if (mCtx) {
    const mGrad = mCtx.createRadialGradient(56, 54, 10, 64, 64, moonR);
    mGrad.addColorStop(0, '#fffdf2');
    mGrad.addColorStop(0.68, '#ffefc4');
    mGrad.addColorStop(1, '#e8ca85');
    mCtx.fillStyle = mGrad;
    mCtx.beginPath();
    mCtx.arc(64, 64, moonR, 0, Math.PI * 2);
    mCtx.fill();

    // Legers crateres lunaires subtils
    mCtx.fillStyle = 'rgba(164, 140, 96, 0.18)';
    for (const [cx, cy, cr] of [[44, 46, 11], [78, 42, 8], [56, 82, 13], [84, 78, 7], [40, 70, 6]]) {
      mCtx.beginPath();
      mCtx.arc(cx, cy, cr, 0, Math.PI * 2);
      mCtx.fill();
    }
  }

  const stars = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 53 + 17) % size,
    y: (i * 37 + 19) % size,
    r: 1.0 + (i % 3) * 0.65,
    speed: 10 + (i % 4) * 5.5,
    phase: i * 1.1,
  }));
  const clouds = Array.from({ length: 6 }, (_, i) => ({
    x: (i * 84) % size,
    y: 44 + (i % 4) * 56,
    w: 96 + (i % 3) * 34,
    h: 12 + (i % 2) * 6,
    speed: 24 + (i % 3) * 11,
    alpha: 0.11 + (i % 2) * 0.06,
  }));
  const moonDust = Array.from({ length: 14 }, (_, i) => ({
    x: (i * 23) % 130,
    y: moonY - moonR * 0.72 + ((i * 19) % Math.round(moonR * 1.44)),
    len: 6 + (i % 4) * 4,
    speed: 78 + (i % 4) * 24,
  }));

  const skyTex = new THREE.CanvasTexture(canvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const winState = {
    size,
    moonX,
    moonY,
    moonR,
    canvas,
    ctx,
    bgCanvas,
    moonCanvas,
    stars,
    clouds,
    moonDust,
    skyTex,
    accum: 0,
  };
  updateNightWindowCanvas(winState, 0);
  return winState;
}

/**
 * @brief Dessine au loin dans la fenetre l'esplanade illuminee du Nouvel An 2027.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D.
 * @param {number} size Taille du canvas (384).
 * @param {number} t Temps ecoule en secondes.
 * @param {number} urgency Intensite evolutive [0..1] a l'approche de minuit.
 * @param {boolean} isDay True en ambiance diurne.
 * @return {void}
 */
function drawDistantEsplanade(ctx, size, t, urgency, isDay) {
  const u = Math.max(0, Math.min(1, Number.isFinite(urgency) ? urgency : 0.16));
  const pulse = 0.92 + Math.sin(t * (1.8 + u * 2.2)) * (0.06 + u * 0.08);
  const bx = size * 0.72;
  const by = size * 0.84;

  // Faisceau vertical tres doux vers le ciel nocturne/matinal
  const beamAlpha = (isDay ? 0.14 : 0.24) + u * (isDay ? 0.18 : 0.34);
  const beamGrad = ctx.createLinearGradient(bx, by, bx, by - (95 + u * 70));
  beamGrad.addColorStop(0, `rgba(255, 224, 146, ${(beamAlpha * pulse).toFixed(3)})`);
  beamGrad.addColorStop(1, 'rgba(255, 224, 146, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(bx - 16, by);
  ctx.lineTo(bx + 16, by);
  ctx.lineTo(bx + 36 + u * 16, by - (95 + u * 70));
  ctx.lineTo(bx - 36 - u * 16, by - (95 + u * 70));
  ctx.closePath();
  ctx.fill();

  // Halo chaleureux du rassemblement
  const haloR = 38 + u * 34;
  const halo = ctx.createRadialGradient(bx, by, 2, bx, by, haloR);
  halo.addColorStop(0, `rgba(255, 240, 190, ${Math.min(0.92, (0.48 + u * 0.42) * pulse).toFixed(3)})`);
  halo.addColorStop(0.45, `rgba(244, 188, 92, ${(0.28 + u * 0.26).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(244, 188, 92, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(bx, by, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Crete enneigee au loin
  ctx.fillStyle = isDay ? 'rgba(220, 234, 248, 0.94)' : 'rgba(20, 34, 62, 0.92)';
  ctx.beginPath();
  ctx.moveTo(0, size);
  ctx.lineTo(0, size * 0.85);
  ctx.quadraticCurveTo(size * 0.35, size * 0.78, bx, by + 2);
  ctx.quadraticCurveTo(size * 0.9, size * 0.87, size, size * 0.82);
  ctx.lineTo(size, size);
  ctx.closePath();
  ctx.fill();

  // Silhouette de l'abri/pavillon illumine + guirlande de lanternes
  ctx.fillStyle = isDay ? 'rgba(130, 82, 46, 0.85)' : '#1a1412';
  ctx.fillRect(bx - 13, by - 12, 26, 13);
  ctx.beginPath();
  ctx.moveTo(bx - 17, by - 11);
  ctx.lineTo(bx, by - 22);
  ctx.lineTo(bx + 17, by - 11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = `rgba(255, 224, 140, ${Math.min(1, 0.72 + u * 0.28).toFixed(2)})`;
  ctx.fillRect(bx - 8, by - 9, 5, 7);
  ctx.fillRect(bx + 3, by - 9, 5, 7);

  for (let i = -2; i <= 2; i += 1) {
    if (i === 0) continue;
    const lx = bx + i * 11;
    const ly = by - 2 + Math.abs(i) * 1.4;
    const flicker = 0.78 + 0.22 * Math.sin(t * 3.1 + i * 1.9);
    ctx.fillStyle = `rgba(255, 222, 138, ${Math.min(1, (0.55 + u * 0.42) * flicker).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(lx, ly, 2 + u * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * @brief Redessine le ciel nocturne anime, la Pleine Lune, la parallaxe et l'ombre du Pere Noel.
 * @param {object} win Etat issu de createNightSkyWindowState.
 * @param {number} t Temps ecoule en secondes.
 * @param {number} [newYearUrgency=0.16] Intensite du point de liaison lumineux [0..1].
 * @return {void}
 */
function updateNightWindowCanvas(win, t, newYearUrgency = 0.16) {
  const { ctx, size, moonX, moonY, moonR, bgCanvas, moonCanvas, stars, clouds, moonDust } = win;
  if (!ctx) return;

  ctx.drawImage(bgCanvas, 0, 0);

  // Etoiles en parallaxe douce vers l'arriere (-X)
  for (const st of stars) {
    const sx = ((st.x - t * st.speed) % size + size) % size;
    const alpha = 0.55 + 0.42 * Math.sin(t * 2.6 + st.phase);
    ctx.fillStyle = `rgba(255, 248, 224, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Disque Pleine Lune
  ctx.drawImage(moonCanvas, moonX - 64, moonY - 64);

  // Filaments de brume et poussiere d'etoiles filant devant la Lune derriere la silhouette
  ctx.save();
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 252, 236, 0.58)';
  ctx.lineWidth = 1.4;
  for (const d of moonDust) {
    const dx = moonX + 64 - ((d.x + t * d.speed) % 136);
    ctx.beginPath();
    ctx.moveTo(dx, d.y);
    ctx.lineTo(dx + d.len, d.y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(22, 40, 74, 0.14)';
  for (let i = 0; i < 3; i += 1) {
    const cx = moonX + 75 - ((t * (38 + i * 14) + i * 48) % 160);
    const cy = moonY - 26 + i * 26;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 32, 5.5, -0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Voiles de brume nocturne glissant sur le ciel
  for (const cl of clouds) {
    const cx = ((cl.x - t * cl.speed) % (size + cl.w) + (size + cl.w)) % (size + cl.w) - cl.w * 0.5;
    ctx.fillStyle = `rgba(190, 214, 248, ${cl.alpha})`;
    ctx.beginPath();
    ctx.ellipse(cx, cl.y, cl.w * 0.5, cl.h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ombre du Pere Noel et ses 2 rennes galopant devant la Pleine Lune
  drawSantaMoonSilhouette(ctx, moonX, moonY, t);

  // Esplanade lumineuse du Nouvel An 2027 a l'horizon de la fenetre
  drawDistantEsplanade(ctx, size, t, newYearUrgency, false);
}

/**
 * @brief Redessine la fenetre du salon en mode jour : ciel matinal d'hiver, soleil rayonnant et nuages doux.
 * @param {object} win Etat issu de createNightSkyWindowState.
 * @param {number} t Temps ecoule en secondes.
 * @param {number} [newYearUrgency=0.16] Intensite du point de liaison lumineux [0..1].
 * @return {void}
 */
function updateDayWindowCanvas(win, t, newYearUrgency = 0.16) {
  const { ctx, size, moonX, moonY, clouds } = win;
  if (!ctx) return;

  const sky = ctx.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, '#4f93d4');
  sky.addColorStop(0.55, '#a8d5f5');
  sky.addColorStop(1, '#f4f9ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);

  // Halo + rayons doux du petit soleil d'hiver
  const sunR = 42;
  const halo = ctx.createRadialGradient(moonX, moonY, sunR * 0.45, moonX, moonY, 152);
  halo.addColorStop(0, 'rgba(255, 244, 196, 0.95)');
  halo.addColorStop(0.35, 'rgba(255, 224, 138, 0.45)');
  halo.addColorStop(1, 'rgba(255, 224, 138, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 160, 0, 320, 260);

  ctx.save();
  ctx.translate(moonX, moonY);
  ctx.rotate(t * 0.14);
  ctx.strokeStyle = 'rgba(255, 242, 188, 0.58)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (sunR + 8), Math.sin(a) * (sunR + 8));
    ctx.lineTo(Math.cos(a) * (sunR + 22), Math.sin(a) * (sunR + 22));
    ctx.stroke();
  }
  ctx.restore();

  const sunGrad = ctx.createRadialGradient(moonX - 8, moonY - 8, 6, moonX, moonY, sunR);
  sunGrad.addColorStop(0, '#fffef7');
  sunGrad.addColorStop(0.65, '#ffe794');
  sunGrad.addColorStop(1, '#f5c056');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(moonX, moonY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Petits nuages blancs qui glissent calmement
  for (const cl of clouds) {
    const cx = ((cl.x + t * cl.speed * 0.7) % (size + cl.w) + (size + cl.w)) % (size + cl.w) - cl.w * 0.5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.beginPath();
    ctx.ellipse(cx, Math.max(125, cl.y), cl.w * 0.42, cl.h * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Horizon enneige doux en bas de la fenetre + point de liaison 2027
  ctx.fillStyle = 'rgba(244, 249, 255, 0.92)';
  ctx.beginPath();
  ctx.moveTo(0, size - 48);
  ctx.quadraticCurveTo(size * 0.3, size - 78, size * 0.62, size - 54);
  ctx.quadraticCurveTo(size * 0.85, size - 38, size, size - 60);
  ctx.lineTo(size, size);
  ctx.lineTo(0, size);
  ctx.closePath();
  ctx.fill();
  drawDistantEsplanade(ctx, size, t, newYearUrgency, true);
}

/**
 * @brief Genere une texture radiale doree douce pour le halo respirant sous les cadeaux.
 * @param {any} THREE Module Three.js.
 * @return {any} CanvasTexture.
 */
function createGoldHaloTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
    grad.addColorStop(0, 'rgba(255, 232, 152, 0.65)');
    grad.addColorStop(0.5, 'rgba(232, 190, 106, 0.28)');
    grad.addColorStop(1, 'rgba(232, 190, 106, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Construit la porte 3D du chalet sur le mur du fond a gauche du sapin
 * (cadre moulure, battant articule sur gonds, lucarne givree, couronne, poignee laiton et lanterne).
 * @param {any} THREE Module Three.js.
 * @param {any} group Groupe parent interieur.
 * @return {{ root: any, leafPivot: any, crackLight: any, crackGlowMat: any, meshes: any[] }}
 */
function createCabinDoor3D(THREE, group) {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b1f12, roughness: 0.66 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x6e3920, roughness: 0.56 });
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x572a16, roughness: 0.62 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9ad52, roughness: 0.24, metalness: 0.8 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x241914, roughness: 0.5, metalness: 0.6 });
  const wreathMat = new THREE.MeshStandardMaterial({ color: 0x1b5e3f, roughness: 0.78 });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xc82333, roughness: 0.38 });
  const frostMat = new THREE.MeshStandardMaterial({
    color: 0x9ec5ff,
    emissive: 0x7cb0f7,
    emissiveIntensity: 0.72,
    roughness: 0.32,
  });

  const meshes = [];
  const markDoor = (obj) => {
    obj.userData.isDoor = true;
    meshes.push(obj);
    return obj;
  };

  const doorGroup = new THREE.Group();
  doorGroup.position.set(-1.78, 0, -4.22);

  // Encadrement bois massif moulure + linteau + seuil
  const leftJamb = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.22, 0.14), frameMat));
  leftJamb.position.set(-0.525, 1.11, 0);
  const rightJamb = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.22, 0.14), frameMat));
  rightJamb.position.set(0.525, 1.11, 0);
  const lintel = markDoor(new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 0.18), frameMat));
  lintel.position.set(0, 2.26, 0.01);
  const cornice = markDoor(new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.06, 0.22), frameMat));
  cornice.position.set(0, 2.35, 0.02);
  const threshold = markDoor(new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.24), frameMat));
  threshold.position.set(0, 0.03, 0.04);
  doorGroup.add(leftJamb, rightJamb, lintel, cornice, threshold);

  // Lueur bleutee de neige dehors visible dans l'entrebaillement
  const crackGlowMat = new THREE.MeshBasicMaterial({ color: 0x9ec5ff, transparent: true, opacity: 0.1 });
  const crackPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 2.12), crackGlowMat);
  crackPlane.position.set(0, 1.12, -0.025);
  const crackLight = new THREE.PointLight(0x9ec5ff, 0, 2.8);
  crackLight.position.set(0.42, 1.15, 0.18);
  doorGroup.add(crackPlane, crackLight);

  // Battant articule sur ses gonds a gauche
  const leafPivot = new THREE.Group();
  leafPivot.position.set(-0.47, 0.06, 0.02);
  const leaf = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.94, 2.12, 0.06), leafMat));
  leaf.position.set(0.47, 1.06, 0);
  const lowPanel = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.72, 0.025), panelMat));
  lowPanel.position.set(0.47, 0.56, 0.032);
  const midRail = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.09, 0.025), frameMat));
  midRail.position.set(0.47, 1.04, 0.032);
  const frostFrame = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.028), frameMat));
  frostFrame.position.set(0.47, 1.62, 0.028);
  const frostPane = markDoor(new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.44), frostMat));
  frostPane.position.set(0.47, 1.62, 0.044);
  const frostCrossV = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.015), frameMat));
  frostCrossV.position.set(0.47, 1.62, 0.048);
  const frostCrossH = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.015), frameMat));
  frostCrossH.position.set(0.47, 1.62, 0.048);
  leafPivot.add(leaf, lowPanel, midRail, frostFrame, frostPane, frostCrossV, frostCrossH);

  // Couronne de Noel verte a baies rouges + poignee laiton + gonds
  const wreath = markDoor(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.042, 8, 20), wreathMat));
  wreath.position.set(0.47, 1.12, 0.068);
  leafPivot.add(wreath);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const berry = markDoor(new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), berryMat));
    berry.position.set(0.47 + Math.cos(a) * 0.15, 1.12 + Math.sin(a) * 0.15, 0.105);
    leafPivot.add(berry);
  }

  const plate = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.17, 0.018), brassMat));
  plate.position.set(0.84, 0.98, 0.038);
  const handle = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.045), brassMat));
  handle.position.set(0.80, 1.0, 0.062);
  for (const hy of [0.42, 1.72]) {
    const hinge = markDoor(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8), ironMat));
    hinge.position.set(0.01, hy, 0.036);
    leafPivot.add(hinge);
  }
  leafPivot.add(plate, handle);
  doorGroup.add(leafPivot);

  // Petite lanterne ambree chaude au-dessus du linteau
  const bracket = markDoor(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.18), ironMat));
  bracket.position.set(0, 2.58, 0.09);
  const lanternCap = markDoor(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.08, 4), ironMat));
  lanternCap.rotation.y = Math.PI / 4;
  lanternCap.position.set(0, 2.58, 0.17);
  const lanternGlass = markDoor(
    new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.12, 6), new THREE.MeshBasicMaterial({ color: 0xffcf77 }))
  );
  lanternGlass.position.set(0, 2.49, 0.17);
  const lanternLight = new THREE.PointLight(0xffcb6b, 1.35, 3.8);
  lanternLight.position.set(0, 2.48, 0.28);
  doorGroup.add(bracket, lanternCap, lanternGlass, lanternLight);

  group.add(doorGroup);
  return { root: doorGroup, leafPivot, crackLight, crackGlowMat, meshes };
}

/**
 * @brief Construit la cheminee en pierre/briques enrichie (buches, braises, chaussettes, bougies).
 * @param {any} THREE Module Three.js.
 * @param {any} group Groupe parent interieur.
 * @return {{ fireLight: any, embers: any[], candleFlames: any[] }}
 */
function createHearth3D(THREE, group) {
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4b5565, roughness: 0.86 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x7e2e24, roughness: 0.82 });
  const woodCarved = new THREE.MeshStandardMaterial({ color: 0x562816, roughness: 0.56 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3b1f12, roughness: 0.92 });
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff5a18 });
  const sockRed = new THREE.MeshStandardMaterial({ color: 0xb91c2c, roughness: 0.78 });
  const cuffWhite = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.85 });

  const hearth = new THREE.Group();
  hearth.position.set(-3.18, 0, -2.75);
  hearth.rotation.y = 0.48;

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 1.15), stoneMat);
  base.position.set(0, 0.08, 0.1);
  const surround = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.48, 0.88), stoneMat);
  surround.position.y = 0.82;
  const mantelShelf = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.13, 1.02), woodCarved);
  mantelShelf.position.set(0, 1.6, 0.06);
  const flue = new THREE.Mesh(new THREE.BoxGeometry(1.26, 3.0, 0.72), brickMat);
  flue.position.y = 3.1;
  const backGlow = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.84, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x3e1206 })
  );
  backGlow.position.set(0, 0.56, 0.38);
  hearth.add(base, surround, mantelShelf, flue, backGlow);

  // Buches croisees et lit de braises incandescentes
  const logA = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.78, 8), barkMat);
  logA.position.set(-0.04, 0.28, 0.46);
  logA.rotation.set(0.1, 0.22, Math.PI / 2 - 0.12);
  const logB = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.74, 8), barkMat);
  logB.position.set(0.06, 0.32, 0.48);
  logB.rotation.set(-0.08, -0.28, Math.PI / 2 + 0.16);
  hearth.add(logA, logB);

  for (let i = 0; i < 6; i += 1) {
    const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07, 0), emberMat);
    coal.position.set(-0.32 + i * 0.13, 0.2, 0.48 + (i % 2) * 0.06);
    hearth.add(coal);
  }

  // Flammes multi-couches
  const embers = [];
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xff6f1c });
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xffd564 });
  for (let i = 0; i < 5; i += 1) {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.44, 6), outerMat);
    outer.position.set(-0.26 + i * 0.13, 0.45, 0.49);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 6), innerMat);
    inner.position.set(-0.26 + i * 0.13, 0.41, 0.51);
    hearth.add(outer, inner);
    embers.push(outer, inner);
  }

  // 2 Chaussettes de Noel rouges a revers blanc sur le manteau
  for (const sx of [-0.55, 0.55]) {
    const sock = new THREE.Group();
    sock.position.set(sx, 1.44, 0.54);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.08, 12), cuffWhite);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 12), sockRed);
    leg.position.y = -0.15;
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.1, 4, 8), sockRed);
    foot.position.set(0.06, -0.27, 0.02);
    foot.rotation.z = Math.PI * 0.42;
    sock.add(cuff, leg, foot);
    hearth.add(sock);
  }

  // Bougies chaudes posees sur le manteau
  const candleFlames = [];
  const candleMat = new THREE.MeshStandardMaterial({ color: 0xfff3dc, roughness: 0.55 });
  const cFlameMat = new THREE.MeshBasicMaterial({ color: 0xffd770 });
  const candles = [
    [-0.78, 0.22],
    [-0.64, 0.15],
    [0.74, 0.2],
  ];
  for (const [cx, ch] of candles) {
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, ch, 10), candleMat);
    wax.position.set(cx, 1.66 + ch * 0.5, 0.36);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 6), cFlameMat);
    fl.position.set(cx, 1.66 + ch + 0.04, 0.36);
    hearth.add(wax, fl);
    candleFlames.push(fl);
  }

  group.add(hearth);

  const fireLight = new THREE.PointLight(0xff9b40, 6.8, 13.5);
  fireLight.position.set(-2.65, 1.05, -2.05);
  group.add(fireLight);

  return { fireLight, embers, candleFlames };
}

/**
 * @brief Construit la grande fenetre a carreaux illuminee sur le mur du fond (Pleine Lune + silhouette Pere Noel animee).
 * @param {any} THREE Module Three.js.
 * @param {any} group Groupe parent interieur.
 * @return {object} Etat d'animation de la fenetre.
 */
function createNightWindow3D(THREE, group) {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b1f12, roughness: 0.68 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.72 });
  const windowAnim = createNightSkyWindowState(THREE);
  const skyMat = new THREE.MeshBasicMaterial({ map: windowAnim.skyTex });

  const win = new THREE.Group();
  win.position.set(1.65, 2.25, -4.22);

  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 1.92), skyMat);
  pane.position.z = -0.02;
  win.add(pane);

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 0.14), frameMat);
  topBar.position.y = 1.0;
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.14, 0.22), frameMat);
  botBar.position.set(0, -1.0, 0.04);
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.14), frameMat);
  leftBar.position.x = -0.91;
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.14), frameMat);
  rightBar.position.x = 0.91;
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.92, 0.08), frameMat);
  mullionV.position.z = 0.02;
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.08), frameMat);
  mullionH.position.set(0, 0.12, 0.02);
  win.add(topBar, botBar, leftBar, rightBar, mullionV, mullionH);

  // Neige douce sur le rebord de la fenetre
  const sillSnow = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 1.56, 4, 8), snowMat);
  sillSnow.rotation.z = Math.PI / 2;
  sillSnow.position.set(0, -0.89, 0.06);
  win.add(sillSnow);

  group.add(win);

  const moonFill = new THREE.PointLight(0x88b4ff, 1.35, 6.2);
  moonFill.position.set(1.65, 2.3, -3.55);
  group.add(moonFill);

  windowAnim.fillLight = moonFill;
  return windowAnim;
}

/**
 * @brief Suspend des guirlandes lumineuses chaudes en arcs doux entre les poutres du plafond.
 * @param {any} THREE Module Three.js.
 * @param {any} group Groupe parent interieur.
 * @return {void}
 */
function createCeilingGarlands3D(THREE, group) {
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.8 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe29a });
  const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);

  const spans = [
    { z: -3.25, yHigh: 3.55, yLow: 2.98 },
    { z: -2.05, yHigh: 3.58, yLow: 3.06 },
  ];
  for (const span of spans) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-3.3, span.yHigh, span.z),
      new THREE.Vector3(0, span.yLow, span.z),
      new THREE.Vector3(3.3, span.yHigh, span.z)
    );
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.014, 5, false), cordMat);
    group.add(tube);

    for (let i = 1; i <= 11; i += 1) {
      const pt = curve.getPoint(i / 12);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(pt.x, pt.y - 0.04, pt.z);
      group.add(bulb);
    }
  }
}

/**
 * @brief Construit la console ronde en bois noble, la lampe ambre et le tourne-disque vinyle 3D.
 * @param {any} THREE Module Three.js.
 * @param {any} group Groupe parent interieur.
 * @return {{ root: any, vinylDisc: any, tonearmPivot: any, hornMouthOffset: any, meshes: any[] }}
 */
function createVinylTurntable3D(THREE, group) {
  const mahogany = new THREE.MeshStandardMaterial({ color: 0x4b1f12, roughness: 0.36, metalness: 0.08 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9ad52, roughness: 0.24, metalness: 0.78 });
  const platterMat = new THREE.MeshStandardMaterial({ color: 0xc2c7cf, roughness: 0.3, metalness: 0.72 });
  const vinylMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.22, metalness: 0.32 });
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x262a34, roughness: 0.28, metalness: 0.45 });
  const labelRed = new THREE.MeshStandardMaterial({ color: 0xb91c2c, roughness: 0.45 });

  const meshes = [];
  const markVinyl = (obj) => {
    obj.userData.isVinyl = true;
    meshes.push(obj);
    return obj;
  };

  const root = new THREE.Group();
  root.position.set(2.45, 0, -1.15);
  root.rotation.y = -0.46;

  // Table console ronde en bois noble
  const plinth = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 24), mahogany));
  plinth.position.y = 0.04;
  const stem = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 0.68, 16), mahogany));
  stem.position.y = 0.41;
  const collar = markVinyl(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 20), brass));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.56;
  const tableTop = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.50, 0.05, 32), mahogany));
  tableTop.position.y = 0.77;
  const tableRim = markVinyl(new THREE.Mesh(new THREE.TorusGeometry(0.515, 0.012, 8, 36), brass));
  tableRim.rotation.x = Math.PI / 2;
  tableRim.position.y = 0.77;
  root.add(plinth, stem, collar, tableTop, tableRim);

  // Petite lampe ambre douce sur la console
  const lampBase = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.03, 14), brass));
  lampBase.position.set(-0.27, 0.81, -0.18);
  const lampPole = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.24, 10), brass));
  lampPole.position.set(-0.27, 0.94, -0.18);
  const lampShade = markVinyl(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.11, 0.13, 16),
      new THREE.MeshBasicMaterial({ color: 0xffcf77 })
    )
  );
  lampShade.position.set(-0.27, 1.08, -0.18);
  const lampLight = new THREE.PointLight(0xffcb6b, 1.9, 3.8);
  lampLight.position.set(-0.24, 1.06, -0.14);
  root.add(lampBase, lampPole, lampShade, lampLight);

  // Chassis du tourne-disque acajou + filets laiton
  const chassis = markVinyl(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.10, 0.42), mahogany));
  chassis.position.set(0.05, 0.845, 0.04);
  const trim = markVinyl(new THREE.Mesh(new THREE.BoxGeometry(0.535, 0.022, 0.435), brass));
  trim.position.set(0.05, 0.805, 0.04);
  const plaque = markVinyl(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.01), brass));
  plaque.position.set(0.05, 0.845, 0.252);
  root.add(chassis, trim, plaque);

  // Plateau metallique + Disque vinyle 33 tours rotatif
  const platter = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.175, 0.02, 32), platterMat));
  platter.position.set(0.01, 0.905, 0.05);
  root.add(platter);

  const vinylDisc = new THREE.Group();
  vinylDisc.position.set(0.01, 0.919, 0.05);
  const discMesh = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.008, 36), vinylMat));
  vinylDisc.add(discMesh);
  for (const r of [0.135, 0.11, 0.085]) {
    const groove = markVinyl(new THREE.Mesh(new THREE.RingGeometry(r - 0.003, r, 32), grooveMat));
    groove.rotation.x = -Math.PI / 2;
    groove.position.y = 0.0046;
    vinylDisc.add(groove);
  }
  const centerLabel = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.009, 24), labelRed));
  centerLabel.position.y = 0.001;
  const goldRing = markVinyl(new THREE.Mesh(new THREE.RingGeometry(0.046, 0.051, 24), brass));
  goldRing.rotation.x = -Math.PI / 2;
  goldRing.position.y = 0.006;
  const spindle = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.024, 10), platterMat));
  spindle.position.y = 0.012;
  vinylDisc.add(centerLabel, goldRing, spindle);
  root.add(vinylDisc);

  // Bras de lecture dore articule
  const tonearmPivot = new THREE.Group();
  tonearmPivot.position.set(0.24, 0.92, -0.09);
  const gimbal = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.05, 14), brass));
  const armTube = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 8), brass));
  armTube.rotation.x = Math.PI / 2;
  armTube.position.set(-0.02, 0.022, 0.09);
  armTube.rotation.z = 0.18;
  const counterWeight = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.032, 12), brass));
  counterWeight.rotation.x = Math.PI / 2;
  counterWeight.position.set(0.005, 0.022, -0.025);
  const headshell = markVinyl(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.042), brass));
  headshell.position.set(-0.044, 0.018, 0.195);
  tonearmPivot.add(gimbal, armTube, counterWeight, headshell);
  root.add(tonearmPivot);

  // Pavillon dore en laiton courbe (DoubleSide pour voir l'interieur evase)
  const brassHorn = new THREE.MeshStandardMaterial({
    color: 0xe2b659,
    roughness: 0.22,
    metalness: 0.82,
    side: THREE.DoubleSide,
  });
  const hornGroup = new THREE.Group();
  hornGroup.position.set(-0.14, 0.90, -0.10);
  const hornElbow = markVinyl(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.14, 12), brass));
  hornElbow.position.y = 0.07;
  const bellPts = [
    new THREE.Vector2(0.018, 0),
    new THREE.Vector2(0.028, 0.05),
    new THREE.Vector2(0.062, 0.12),
    new THREE.Vector2(0.125, 0.19),
    new THREE.Vector2(0.15, 0.21),
  ];
  const hornBell = markVinyl(new THREE.Mesh(new THREE.LatheGeometry(bellPts, 28), brassHorn));
  hornBell.position.set(0.01, 0.14, 0.03);
  hornBell.rotation.set(1.16, 0, -0.32);
  hornGroup.add(hornElbow, hornBell);
  root.add(hornGroup);

  group.add(root);

  const hornMouthOffset = new THREE.Vector3(-0.07, 1.16, 0.12);
  return { root, vinylDisc, tonearmPivot, hornMouthOffset, meshes };
}

/**
 * @brief Cree les systemes de particules interieures (sapin, impact cadeaux, notes du vinyle).
 * @param {any} THREE Module Three.js.
 * @param {any} group Groupe parent interieur.
 * @return {object} Etat et fonctions d'emission de particules.
 */
function createInteriorSparksPool(THREE, group) {
  const starGeo = new THREE.OctahedronGeometry(0.026, 0);
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xffe596 });
  const impactMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

  const treeMotes = [];
  for (let i = 0; i < 24; i += 1) {
    const mesh = new THREE.Mesh(starGeo, moteMat);
    const angle = (i / 24) * Math.PI * 2;
    const radius = 0.40 + (i % 5) * 0.13;
    const baseY = 0.42 + (i / 24) * 1.85;
    mesh.position.set(Math.cos(angle) * radius, baseY, -1.45 + Math.sin(angle) * radius);
    group.add(mesh);
    treeMotes.push({ mesh, angle, radius, baseY, speed: 0.24 + (i % 4) * 0.08, phase: i * 0.7 });
  }

  const sparks = [];
  const emit = (x, y, z, count, isMusic = false) => {
    for (let i = 0; i < count; i += 1) {
      if (sparks.length >= 96) {
        const old = sparks.shift();
        if (old) group.remove(old.mesh);
      }
      const mesh = new THREE.Mesh(starGeo, isMusic ? moteMat : impactMat);
      mesh.position.set(x, y, z);
      group.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = isMusic ? 0.12 + Math.random() * 0.25 : 0.7 + Math.random() * 1.9;
      sparks.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: isMusic ? 0.48 + Math.random() * 0.45 : 1.1 + Math.random() * 1.8,
        vz: Math.sin(ang) * spd,
        gravity: isMusic ? -0.05 : 5.4,
        life: 0,
        maxLife: isMusic ? 1.35 + Math.random() * 0.55 : 0.6 + Math.random() * 0.35,
      });
    }
  };

  return { treeMotes, sparks, emit };
}

/**
 * @brief Construit la scene interieure chaleureuse et animee du chalet.
 * @param {any} THREE Module Three.js.
 * @return {object} References de la scene interieure et de ses elements interactifs.
 */
export function buildCabinInterior(THREE) {
  const group = new THREE.Group();
  group.visible = false;

  const woodDark = new THREE.MeshStandardMaterial({ color: 0x462214, roughness: 0.78 });
  const woodBeam = new THREE.MeshStandardMaterial({ color: 0x5c2e1b, roughness: 0.68 });
  const floorMat = new THREE.MeshStandardMaterial({
    map: createWoodPlankTexture(THREE),
    roughness: 0.52,
    metalness: 0.06,
  });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x8e1620, roughness: 0.88 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xe8be6a, roughness: 0.32, metalness: 0.6 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.84 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  // Grand tapis rond velours carmin a double bordure doree
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.03, 36), rugMat);
  rug.position.set(0, 0.015, -0.75);
  group.add(rug);
  for (const r of [2.26, 2.06]) {
    const border = new THREE.Mesh(new THREE.RingGeometry(r - 0.04, r, 48), goldTrimMat);
    border.rotation.x = -Math.PI / 2;
    border.position.set(0, 0.032, -0.75);
    group.add(border);
  }

  // Jupe/socle enneige et dore au pied du sapin
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.78, 0.05, 28), skirtMat);
  skirt.position.set(0, 0.042, -1.45);
  const skirtRim = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.79, 32), goldTrimMat);
  skirtRim.rotation.x = -Math.PI / 2;
  skirtRim.position.set(0, 0.068, -1.45);
  group.add(skirt, skirtRim);

  // Murs et plafond visibles avec poutres
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.4, 0.3), woodDark);
  backWall.position.set(0, 2.7, -4.4);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.4, 14), woodDark);
  leftWall.position.set(-5.6, 2.7, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.4, 14), woodDark);
  rightWall.position.set(5.6, 2.7, 0);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), woodDark);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 3.92;
  group.add(backWall, leftWall, rightWall, ceiling);

  for (let i = -2; i <= 2; i += 1) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 12), woodBeam);
    beam.position.set(i * 2.2, 3.72, -0.5);
    group.add(beam);
  }

  // Plinthes et poteaux d'angle pour marquer l'architecture du chalet (interrompus au seuil de la porte)
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x33190d, roughness: 0.72 });
  const backSkirtingLeft = new THREE.Mesh(new THREE.BoxGeometry(3.34, 0.16, 0.08), trimMat);
  backSkirtingLeft.position.set(-4.03, 0.08, -4.22);
  const backSkirtingRight = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.16, 0.08), trimMat);
  backSkirtingRight.position.set(2.25, 0.08, -4.22);
  const rightSkirting = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 10), trimMat);
  rightSkirting.position.set(5.42, 0.08, 0.6);
  const cornerPostR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.0, 0.24), woodBeam);
  cornerPostR.position.set(5.42, 2.0, -4.22);
  group.add(backSkirtingLeft, backSkirtingRight, rightSkirting, cornerPostR);

  const door = createCabinDoor3D(THREE, group);
  const windowAnim = createNightWindow3D(THREE, group);
  createCeilingGarlands3D(THREE, group);
  const { fireLight, embers, candleFlames } = createHearth3D(THREE, group);

  // Eclairage 3 points chaleureux sur le sapin
  const warmOverhead = new THREE.PointLight(0xffe0a3, 3.8, 14);
  warmOverhead.position.set(0, 3.4, 0.8);
  const treeKeySpot = new THREE.SpotLight(0xffe2a8, 5.2, 10, Math.PI * 0.28, 0.45, 1.2);
  treeKeySpot.position.set(1.8, 3.1, 2.1);
  treeKeySpot.target.position.set(0, 1.1, -1.45);
  group.add(warmOverhead, treeKeySpot, treeKeySpot.target);

  const treeAnchor = new THREE.Group();
  treeAnchor.position.set(0, 0, -1.45);
  group.add(treeAnchor);

  // Halo dore respirant au sol sous les cadeaux
  const haloMat = new THREE.MeshBasicMaterial({
    map: createGoldHaloTexture(THREE),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const giftFloorHalo = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 1.25), haloMat);
  giftFloorHalo.rotation.x = -Math.PI / 2;
  giftFloorHalo.position.set(0, 0.036, -0.14);
  group.add(giftFloorHalo);

  const giftSpecs = [
    { w: 0.52, h: 0.40, d: 0.52, boxColor: 0xb91c2c, ribbonColor: 0xe8be6a, x: 0.0, z: -0.02, rotY: 0.14 },
    { w: 0.42, h: 0.34, d: 0.42, boxColor: 0x1b5e3f, ribbonColor: 0xe8be6a, x: -0.84, z: -0.24, rotY: -0.35 },
    { w: 0.40, h: 0.32, d: 0.40, boxColor: 0xfffdf9, ribbonColor: 0xc82333, x: 0.84, z: -0.20, rotY: 0.42 },
  ];
  const giftMeshes = giftSpecs.map((spec) => {
    const gm = createGiftMesh3D(THREE, spec);
    group.add(gm);
    return gm;
  });
  const giftStates = giftMeshes.map((_, idx) => ({
    delay: idx * 0.14,
    elapsed: 0,
    y: 0,
    vy: 0,
    bounceCount: 0,
    squash: 0,
    landed: true,
    active: false,
  }));

  const vinyl = createVinylTurntable3D(THREE, group);
  const sparksPool = createInteriorSparksPool(THREE, group);

  return {
    group,
    treeAnchor,
    windowAnim,
    fireLight,
    embers,
    candleFlames,
    giftMeshes,
    giftStates,
    giftFloorHalo,
    door,
    doorMeshes: door.meshes,
    vinyl,
    vinylMeshes: vinyl.meshes,
    sparksPool,
    musicEmitCooldown: 0,
  };
}

/**
 * @brief Reinitialise ou fige l'etat de chute des cadeaux selon la phase de minuit.
 * @param {object} interior Objet retourne par buildCabinInterior.
 * @param {'reset'|'start'|'settle'} mode Mode de transition.
 * @return {void}
 */
export function setInteriorGiftsDropMode(interior, mode) {
  interior.giftMeshes.forEach((gm, idx) => {
    const st = interior.giftStates[idx];
    if (mode === 'reset') {
      gm.visible = false;
      st.elapsed = 0;
      st.y = 3.2;
      st.vy = 0;
      st.bounceCount = 0;
      st.squash = 0;
      st.landed = false;
      st.active = false;
      gm.position.y = 3.2;
      gm.scale.set(1, 1, 1);
    } else if (mode === 'start') {
      if (!st.active) {
        st.active = true;
        st.elapsed = 0;
        st.y = 3.2;
        st.vy = 0;
        st.bounceCount = 0;
        st.squash = 0;
        st.landed = false;
      }
    } else {
      gm.visible = true;
      st.active = true;
      st.landed = true;
      st.y = 0;
      st.vy = 0;
      st.squash = 0;
      gm.position.y = 0;
      gm.scale.set(1, 1, 1);
    }
  });
}

/**
 * @brief Anime les braises, bougies, porte 3D au survol, cadeaux rebondissants, halo et tourne-disque vinyle.
 * @param {object} interior Etat interieur issu de buildCabinInterior.
 * @param {{ dt: number, elapsed: number, musicPlaying: boolean, giftOpenAnim: boolean, giftOpenT: number, hornWorldVec: any, isDoorHovered?: boolean }} state Etat frame.
 * @return {void}
 */
export function stepCabinInterior(interior, state) {
  const {
    dt,
    elapsed,
    musicPlaying,
    giftOpenAnim,
    giftOpenT,
    hornWorldVec,
    isDoorHovered = false,
    isDay = false,
    newYearUrgency = 0.16,
  } = state;

  interior.fireLight.intensity = 6.4 + Math.sin(elapsed * 7.5) * 0.8 + Math.cos(elapsed * 13) * 0.4;
  interior.embers.forEach((em, idx) => {
    em.scale.y = 0.85 + Math.sin(elapsed * 9 + idx * 1.7) * 0.32;
  });
  interior.candleFlames.forEach((fl, idx) => {
    fl.scale.y = 0.88 + Math.sin(elapsed * 11 + idx * 2.3) * 0.22;
  });
  interior.treeAnchor.rotation.y += dt * 0.16;

  // Rafraichissement a ~26 fps du ciel (lune nocturne ou soleil matinal) dans la fenetre
  if (interior.windowAnim) {
    if (interior.windowAnim.fillLight) {
      interior.windowAnim.fillLight.color.setHex(isDay ? 0xfff1c9 : 0x88b4ff);
      interior.windowAnim.fillLight.intensity = isDay ? 3.2 : 1.35;
    }
    interior.windowAnim.accum += dt;
    if (interior.windowAnim.accum >= 0.038) {
      interior.windowAnim.accum %= 0.038;
      if (isDay) updateDayWindowCanvas(interior.windowAnim, elapsed, newYearUrgency);
      else updateNightWindowCanvas(interior.windowAnim, elapsed, newYearUrgency);
      interior.windowAnim.skyTex.needsUpdate = true;
    }
  }

  for (const mote of interior.sparksPool.treeMotes) {
    const a = mote.angle + elapsed * mote.speed;
    mote.mesh.position.x = Math.cos(a) * mote.radius;
    mote.mesh.position.z = -1.45 + Math.sin(a) * mote.radius;
    mote.mesh.position.y = mote.baseY + Math.sin(elapsed * 1.6 + mote.phase) * 0.14;
    mote.mesh.scale.setScalar(0.65 + 0.4 * Math.sin(elapsed * 3.2 + mote.phase));
  }

  // Physique de chute elastique des cadeaux + etincelles au contact du tapis
  let allLanded = true;
  interior.giftMeshes.forEach((gm, idx) => {
    const st = interior.giftStates[idx];
    if (!st.active) {
      allLanded = false;
      return;
    }
    st.elapsed += dt;
    if (st.elapsed < st.delay) {
      gm.visible = false;
      allLanded = false;
      return;
    }
    gm.visible = true;
    if (!st.landed) {
      allLanded = false;
      const steps = dt > 0.05 ? Math.ceil(dt / 0.04) : 1;
      const subDt = dt / steps;
      for (let s = 0; s < steps && !st.landed; s += 1) {
        st.vy -= 22.0 * subDt;
        st.y += st.vy * subDt;
        if (st.y <= 0) {
          st.y = 0;
          st.squash = 1;
          interior.sparksPool.emit(gm.position.x, 0.08, gm.position.z, st.bounceCount === 0 ? 14 : 6, false);
          if (st.bounceCount < 2) {
            st.vy = Math.max(1.8, Math.abs(st.vy) * 0.42);
            st.bounceCount += 1;
          } else {
            st.vy = 0;
            st.landed = true;
          }
        }
      }
      gm.position.y = st.y;
    }
    if (st.squash > 0.005) {
      st.squash *= Math.pow(0.015, dt);
      gm.scale.set(1 + 0.22 * st.squash, 1 - 0.26 * st.squash, 1 + 0.22 * st.squash);
    } else {
      gm.scale.set(1, 1, 1);
    }

    const lid = gm.userData.lid;
    const baseH = gm.userData.baseH ?? 0.44;
    if (lid) {
      lid.position.y = giftOpenAnim ? baseH + giftOpenT * 0.55 : baseH;
      lid.rotation.x = giftOpenAnim ? -giftOpenT * 0.65 : 0;
    }
  });

  // Halo dore respirant sous les cadeaux
  if (interior.giftFloorHalo) {
    const pulse = allLanded ? 0.58 + 0.26 * Math.sin(elapsed * 2.6) : 0.15;
    interior.giftFloorHalo.material.opacity = pulse;
    const hs = allLanded ? 0.96 + 0.06 * Math.sin(elapsed * 2.6) : 0.85;
    interior.giftFloorHalo.scale.set(hs, hs, 1);
  }

  // Animation du tourne-disque vinyle 3D et de la porte du chalet au survol
  if (interior.door) {
    const targetDoorRot = isDoorHovered ? -0.18 : 0;
    interior.door.leafPivot.rotation.y += (targetDoorRot - interior.door.leafPivot.rotation.y) * Math.min(1, dt * 8);
    const openRatio = Math.min(1, Math.abs(interior.door.leafPivot.rotation.y) / 0.18);
    interior.door.crackGlowMat.opacity = 0.08 + openRatio * 0.74;
    interior.door.crackLight.intensity = openRatio * 1.45;
  }

  const { vinylDisc, tonearmPivot, root, hornMouthOffset } = interior.vinyl;
  if (musicPlaying) {
    vinylDisc.rotation.y -= dt * 2.2;
    tonearmPivot.rotation.y += (-0.36 - tonearmPivot.rotation.y) * Math.min(1, dt * 6);
    tonearmPivot.rotation.x += (0.04 - tonearmPivot.rotation.x) * Math.min(1, dt * 6);
    interior.musicEmitCooldown -= dt;
    if (interior.musicEmitCooldown <= 0) {
      interior.musicEmitCooldown = 0.22;
      hornWorldVec.copy(hornMouthOffset).applyMatrix4(root.matrixWorld);
      interior.sparksPool.emit(hornWorldVec.x, hornWorldVec.y, hornWorldVec.z, 1, true);
    }
  } else {
    tonearmPivot.rotation.y += (0.05 - tonearmPivot.rotation.y) * Math.min(1, dt * 5);
    tonearmPivot.rotation.x += (-0.1 - tonearmPivot.rotation.x) * Math.min(1, dt * 5);
  }

  // Mise a jour des particules d'etincelles / notes musicales
  const sparks = interior.sparksPool.sparks;
  for (let i = sparks.length - 1; i >= 0; i -= 1) {
    const sp = sparks[i];
    sp.life += dt;
    if (sp.life >= sp.maxLife) {
      interior.group.remove(sp.mesh);
      sparks.splice(i, 1);
      continue;
    }
    sp.vy -= sp.gravity * dt;
    sp.mesh.position.x += sp.vx * dt;
    sp.mesh.position.y += sp.vy * dt;
    sp.mesh.position.z += sp.vz * dt;
    sp.mesh.rotation.y += dt * 4.5;
    sp.mesh.scale.setScalar(Math.max(0.01, (1 - sp.life / sp.maxLife) * 1.15));
  }
}
