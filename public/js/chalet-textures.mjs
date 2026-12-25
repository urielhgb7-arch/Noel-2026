/**
 * @file chalet-textures.mjs
 * @brief Textures procedurales Canvas 2D (bardage bois rouge scandinave, chene sombre,
 * briques de cheminee et pierre taillee) et projection UV cubique pour chalet.glb.
 */

/**
 * @brief Recalcule des UV plans sans etirement a partir des normales locales de chaque triangle.
 * @param {any} THREE Module Three.js.
 * @param {any} mesh Maillage cible.
 * @param {number} [scale=0.85] Echelle de repetition en unites monde.
 * @return {void}
 */
function applyBoxProjectedUVs(THREE, mesh, scale = 0.85) {
  const geo = mesh.geometry;
  if (!geo?.attributes?.position) return;
  const pos = geo.attributes.position;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    let u;
    let v;
    if (nx > ny && nx > nz) {
      u = z * scale;
      v = y * scale;
    } else if (ny > nz) {
      u = x * scale;
      v = z * scale;
    } else {
      u = x * scale;
      v = y * scale;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * @brief Genere une texture de bardage horizontal rouge scandinave avec veinage bois et bump map.
 * @param {any} THREE Module Three.js.
 * @return {{ map: any, bumpMap: any }} Paire albedo + relief.
 */
function createRedSidingTextures(THREE) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  if (ctx && bCtx) {
    const planks = 9;
    const ph = size / planks;
    for (let p = 0; p < planks; p += 1) {
      const y = p * ph;
      const shade = ((p * 47) % 34) - 17;
      const r = Math.min(255, Math.max(0, 168 + shade));
      const g = Math.min(255, Math.max(0, 26 + Math.round(shade * 0.3)));
      const b = Math.min(255, Math.max(0, 34 + Math.round(shade * 0.25)));

      const grad = ctx.createLinearGradient(0, y, 0, y + ph);
      grad.addColorStop(0, `rgb(${Math.min(255, r + 24)}, ${g + 12}, ${b + 10})`);
      grad.addColorStop(0.72, `rgb(${r}, ${g}, ${b})`);
      grad.addColorStop(1, `rgb(${Math.max(0, r - 64)}, ${Math.max(0, g - 18)}, ${Math.max(0, b - 20)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, size, ph);

      // Veines horizontales bien marquees du bois
      for (let gLine = 0; gLine < 16; gLine += 1) {
        const gy = y + 4 + ((gLine * 3.5 + p * 2.3) % (ph - 10));
        ctx.strokeStyle = gLine % 3 === 0 ? 'rgba(255, 200, 175, 0.14)' : 'rgba(52, 6, 10, 0.24)';
        ctx.lineWidth = gLine % 4 === 0 ? 2.0 : 1.1;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.33, gy + Math.sin(p + gLine) * 3.0, size * 0.66, gy - Math.cos(p + gLine) * 3.0, size, gy);
        ctx.stroke();
      }

      // Rainure sombre profonde entre deux planches
      ctx.fillStyle = 'rgba(28, 4, 8, 0.94)';
      ctx.fillRect(0, y + ph - 6, size, 6);

      // Joints verticaux et petites tetes de clous
      const jointX = ((p * 173 + 90) % (size - 80)) + 40;
      ctx.fillStyle = 'rgba(30, 5, 9, 0.72)';
      ctx.fillRect(jointX, y, 3, ph - 5);
      ctx.fillStyle = 'rgba(20, 14, 14, 0.62)';
      for (const ny of [y + ph * 0.3, y + ph * 0.64]) {
        ctx.beginPath();
        ctx.arc(jointX - 10, ny, 2.2, 0, Math.PI * 2);
        ctx.arc(jointX + 12, ny, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Relief bump map
      const bGrad = bCtx.createLinearGradient(0, y, 0, y + ph);
      bGrad.addColorStop(0, '#c8c8c8');
      bGrad.addColorStop(0.84, '#9a9a9a');
      bGrad.addColorStop(1, '#1a1a1a');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(0, y, size, ph);
      bCtx.fillStyle = '#0d0d0d';
      bCtx.fillRect(0, y + ph - 4, size, 4);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

/**
 * @brief Genere une texture de bois de chene sombre sculpte (poutres, porte, boiseries).
 * @param {any} THREE Module Three.js.
 * @return {{ map: any, bumpMap: any }} Paire albedo + relief.
 */
function createDarkOakTextures(THREE) {
  const size = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext('2d');
  const bCtx = b.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#5c311b';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 48; i += 1) {
      const y = (i / 48) * size;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(138, 86, 52, 0.28)' : 'rgba(32, 14, 7, 0.34)';
      ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.35, y + Math.sin(i * 0.9) * 3, size * 0.7, y - Math.cos(i * 0.7) * 3, size, y);
      ctx.stroke();

      bCtx.strokeStyle = i % 3 === 0 ? 'rgba(200,200,200,0.22)' : 'rgba(40,40,40,0.28)';
      bCtx.lineWidth = 1.4;
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.lineTo(size, y);
      bCtx.stroke();
    }

    // Rainures de planches verticales subtiles
    for (let x = 0; x < size; x += 64) {
      ctx.fillStyle = 'rgba(24, 10, 5, 0.55)';
      ctx.fillRect(x, 0, 2.5, size);
      bCtx.fillStyle = '#181818';
      bCtx.fillRect(x, 0, 3, size);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

/**
 * @brief Genere une texture de briques rouges de cheminee avec joints clairs.
 * @param {any} THREE Module Three.js.
 * @return {{ map: any, bumpMap: any }} Paire albedo + relief.
 */
function createBrickTextures(THREE) {
  const size = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext('2d');
  const bCtx = b.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#e6ddd2';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r += 1) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col += 1) {
        const bx = col * cw + offset + 3.5;
        const by = r * rh + 3.5;
        const shade = ((r * 23 + col * 37 + 100) % 34) - 17;
        ctx.fillStyle = `rgb(${144 + shade}, ${48 + Math.round(shade * 0.4)}, ${40 + Math.round(shade * 0.35)})`;
        ctx.fillRect(bx, by, cw - 7, rh - 7);
        bCtx.fillStyle = '#cccccc';
        bCtx.fillRect(bx, by, cw - 7, rh - 7);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

/**
 * @brief Enrichit les materiaux du chalet 3D (bardage bois, chene sombre, briques) avec relief.
 * @param {any} THREE Module Three.js.
 * @param {any} chalet Groupe racine du chalet charge depuis chalet.glb.
 * @return {void}
 */
export function enhanceChaletMaterials(THREE, chalet) {
  const redSiding = createRedSidingTextures(THREE);
  const darkOak = createDarkOakTextures(THREE);
  const brick = createBrickTextures(THREE);

  chalet.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    const nm = node.name || '';
    const matName = node.material.name || '';
    if (nm.includes('WallRed') || matName === 'ChaletWallRed' || nm === 'Chalet_MainBody' || nm === 'Chalet_Gable') {
      applyBoxProjectedUVs(THREE, node, 0.92);
      node.material = new THREE.MeshStandardMaterial({
        map: redSiding.map,
        bumpMap: redSiding.bumpMap,
        bumpScale: 0.085,
        roughness: 0.72,
        metalness: 0.04,
      });
    } else if (
      nm.includes('Timber') ||
      nm.includes('Roof') && !nm.includes('Snow') ||
      matName === 'ChaletTimber' ||
      matName === 'ChaletRoof' ||
      nm === 'Chalet_DoorLeaf' ||
      nm.startsWith('Chalet_HorizBeam') ||
      nm.startsWith('Chalet_Post') ||
      nm.startsWith('Chalet_RoofWood')
    ) {
      applyBoxProjectedUVs(THREE, node, 1.15);
      node.material = new THREE.MeshStandardMaterial({
        map: darkOak.map,
        bumpMap: darkOak.bumpMap,
        bumpScale: 0.045,
        roughness: 0.68,
        metalness: 0.05,
      });
    } else if (nm.includes('Brick') || matName === 'ChaletBrick' || nm === 'Chalet_Chimney') {
      applyBoxProjectedUVs(THREE, node, 1.4);
      node.material = new THREE.MeshStandardMaterial({
        map: brick.map,
        bumpMap: brick.bumpMap,
        bumpScale: 0.06,
        roughness: 0.86,
        metalness: 0.02,
      });
    }
  });
}
