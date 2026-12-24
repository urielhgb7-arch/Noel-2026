/**
 * @file interior-3d.mjs
 * @brief Construction et animation de la scene interieure du chalet WebGL :
 * parquet satine, tapis velours carmin double bordure or, fenetre etoilee,
 * cheminee en pierre/briques avec buches, braises, chaussettes et bougies,
 * guirlandes au plafond, chute elastique des cadeaux et tourne-disque vinyle 3D.
 */

/**
 * @brief Construit un cadeau 3D festif avec rubans croises et noeud.
 * @param {any} THREE Module Three.js.
 * @param {{ w: number, h: number, d: number, boxColor: number, ribbonColor: number, x: number, z: number, rotY: number }} cfg Specification.
 * @return {any} Groupe 3D du cadeau.
 */
export function createGiftMesh3D(THREE, cfg) {
  const g = new THREE.Group();
  g.position.set(cfg.x, 0, cfg.z);
  g.rotation.y = cfg.rotY;

  const boxMat = new THREE.MeshStandardMaterial({ color: cfg.boxColor, roughness: 0.42 });
  const ribMat = new THREE.MeshStandardMaterial({ color: cfg.ribbonColor, roughness: 0.24, metalness: 0.68 });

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
  g.userData.baseH = cfg.h;
  g.userData.isGift = true;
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
 * @brief Genere la texture de ciel bleu nuit etoile avec croissant de lune pour la fenetre.
 * @param {any} THREE Module Three.js.
 * @return {any} CanvasTexture prete pour l'arriere-plan de la fenetre.
 */
function createNightSkyWindowTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#071126');
    grad.addColorStop(0.6, '#0d1f40');
    grad.addColorStop(1, '#183058');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Halo lunaire et croissant de lune
    const halo = ctx.createRadialGradient(356, 140, 12, 356, 140, 140);
    halo.addColorStop(0, 'rgba(255, 244, 204, 0.65)');
    halo.addColorStop(0.45, 'rgba(182, 212, 255, 0.22)');
    halo.addColorStop(1, 'rgba(13, 31, 64, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(216, 0, 280, 280);

    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.arc(356, 140, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1b38';
    ctx.beginPath();
    ctx.arc(372, 129, 33, 0, Math.PI * 2);
    ctx.fill();

    // Etoiles scintillantes
    const stars = [
      [78, 72, 2.6], [142, 118, 1.8], [210, 62, 2.4], [272, 94, 1.6],
      [96, 212, 2.0], [184, 178, 2.8], [248, 232, 1.7], [428, 215, 2.2],
      [64, 310, 1.6], [156, 332, 2.1], [312, 294, 1.9], [438, 326, 2.5],
      [112, 412, 1.5], [228, 392, 2.0], [380, 410, 1.8], [462, 92, 2.0],
    ];
    for (const [sx, sy, sr] of stars) {
      ctx.fillStyle = 'rgba(255, 248, 224, 0.92)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
 * @brief Construit la grande fenetre a carreaux illuminee sur le mur du fond (nuit etoilee + lune + neige).
 * @param {any} THREE Module Three.js.
 * @param {any} group Groupe parent interieur.
 * @return {void}
 */
function createNightWindow3D(THREE, group) {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b1f12, roughness: 0.68 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.72 });
  const skyTex = createNightSkyWindowTexture(THREE);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex });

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

  // Plinthes et poteaux d'angle pour marquer l'architecture du chalet
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x33190d, roughness: 0.72 });
  const backSkirting = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.16, 0.08), trimMat);
  backSkirting.position.set(0, 0.08, -4.22);
  const rightSkirting = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 10), trimMat);
  rightSkirting.position.set(5.42, 0.08, 0.6);
  const cornerPostR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.0, 0.24), woodBeam);
  cornerPostR.position.set(5.42, 2.0, -4.22);
  group.add(backSkirting, rightSkirting, cornerPostR);

  createNightWindow3D(THREE, group);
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
    fireLight,
    embers,
    candleFlames,
    giftMeshes,
    giftStates,
    giftFloorHalo,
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
 * @brief Anime les braises, bougies, cadeaux rebondissants, halo et tourne-disque vinyle.
 * @param {object} interior Etat interieur issu de buildCabinInterior.
 * @param {{ dt: number, elapsed: number, musicPlaying: boolean, giftOpenAnim: boolean, giftOpenT: number, hornWorldVec: any }} state Etat frame.
 * @return {void}
 */
export function stepCabinInterior(interior, state) {
  const { dt, elapsed, musicPlaying, giftOpenAnim, giftOpenT, hornWorldVec } = state;

  interior.fireLight.intensity = 6.4 + Math.sin(elapsed * 7.5) * 0.8 + Math.cos(elapsed * 13) * 0.4;
  interior.embers.forEach((em, idx) => {
    em.scale.y = 0.85 + Math.sin(elapsed * 9 + idx * 1.7) * 0.32;
  });
  interior.candleFlames.forEach((fl, idx) => {
    fl.scale.y = 0.88 + Math.sin(elapsed * 11 + idx * 2.3) * 0.22;
  });
  interior.treeAnchor.rotation.y += dt * 0.16;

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

  // Animation du tourne-disque vinyle 3D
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
