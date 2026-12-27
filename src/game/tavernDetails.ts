import * as THREE from 'three';

export interface TavernBarRig {
  group: THREE.Group;
  update: (elapsed: number, pulseEnergy: number) => void;
  dispose: () => void;
}

interface PatronAnimRig {
  torso: THREE.Group;
  head: THREE.Group;
  drinkArm: THREE.Group;
  otherArm: THREE.Group;
  phase: number;
  role: 'drinker' | 'chatter' | 'bartender';
}

interface PatronSpec {
  x: number;
  z: number;
  facingY: number;
  seatY: number;
  skin: number;
  hair: number;
  tunic: number;
  accent: number;
  role: 'drinker' | 'chatter' | 'bartender';
  phase: number;
  hasMug: boolean;
}

interface CandelabraFlame {
  mesh: THREE.Mesh;
  phase: number;
  baseY: number;
}

/** Crea texturas de cuadros rústicos de taberna (bodegón y galeón en el mar) */
function createTavernPaintingTexture(kind: 'still_life' | 'ship'): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  if (kind === 'still_life') {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#2a1d14');
    bg.addColorStop(0.65, '#3b2517');
    bg.addColorStop(1, '#1d120b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Mesa del bodegón
    ctx.fillStyle = '#5c3921';
    ctx.fillRect(0, h * 0.68, w, h * 0.32);

    // Jarra dorada
    ctx.fillStyle = '#c88c32';
    ctx.beginPath();
    ctx.ellipse(w * 0.42, h * 0.56, 26, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7b960';
    ctx.fillRect(w * 0.37, h * 0.31, 26, 28);

    // Racimo y copa de vino
    ctx.fillStyle = '#8b1e24';
    ctx.beginPath();
    ctx.arc(w * 0.66, h * 0.62, 16, 0, Math.PI * 2);
    ctx.arc(w * 0.72, h * 0.66, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.arc(w * 0.24, h * 0.66, 12, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.64);
    sky.addColorStop(0, '#1e2c44');
    sky.addColorStop(0.6, '#6d4a46');
    sky.addColorStop(1, '#d48d4d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.64);

    // Mar nocturno dorado
    const sea = ctx.createLinearGradient(0, h * 0.64, 0, h);
    sea.addColorStop(0, '#2a3e54');
    sea.addColorStop(1, '#111b29');
    ctx.fillStyle = sea;
    ctx.fillRect(0, h * 0.64, w, h * 0.36);

    // Casco y velas de galeón
    ctx.fillStyle = '#3b2416';
    ctx.beginPath();
    ctx.moveTo(w * 0.32, h * 0.64);
    ctx.lineTo(w * 0.68, h * 0.64);
    ctx.lineTo(w * 0.61, h * 0.74);
    ctx.lineTo(w * 0.38, h * 0.74);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e8dcc2';
    ctx.fillRect(w * 0.41, h * 0.3, 24, 46);
    ctx.fillRect(w * 0.54, h * 0.36, 20, 38);
  }

  // Pátina envejecida
  ctx.fillStyle = 'rgba(24, 15, 6, 0.14)';
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Construye la barra de bar 3D detallada, candelabros, vigas, escudos, cuadros y clientes animados */
export function createTavernBarAndPatrons(
  floorY: number,
  woodTex: THREE.CanvasTexture,
): TavernBarRig {
  const group = new THREE.Group();
  const disposables = new Set<{ dispose: () => void }>();

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.add(item);
    return item;
  };

  // Materiales compartidos PBR
  const barWoodMat = track(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x6b4226,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const varnishedTopMat = track(
    new THREE.MeshPhysicalMaterial({
      map: woodTex,
      color: 0x854e28,
      roughness: 0.24,
      metalness: 0.05,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
    }),
  );
  const darkOakMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b2213,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9a84e,
      metalness: 0.86,
      roughness: 0.24,
    }),
  );
  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x454a54,
      metalness: 0.68,
      roughness: 0.4,
    }),
  );
  const leatherStoolMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      roughness: 0.66,
      metalness: 0.04,
    }),
  );
  const mugWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8d5524,
      roughness: 0.65,
      metalness: 0.05,
    }),
  );
  const foamMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const ceramicPlateMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6dcc8,
      roughness: 0.34,
      metalness: 0.04,
      clearcoat: 0.45,
    }),
  );
  const shelfGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffd27d,
      emissive: 0xffa73b,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    }),
  );
  const stoneCorbelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x675e56,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );

  // =========================================================================
  // 1. BARRA DE BAR PRINCIPAL (Muro Norte, z = -40.5, longitud 42)
  // =========================================================================
  const barGroup = new THREE.Group();
  barGroup.position.set(0, floorY, -40.5);
  group.add(barGroup);

  const barWidth = 42;
  const barHeight = 6.2;
  const barDepth = 3.8;
  const barTopSurfaceY = barHeight + 0.52;

  const counterBodyGeo = track(new THREE.BoxGeometry(barWidth, barHeight, barDepth));
  const counterBody = new THREE.Mesh(counterBodyGeo, barWoodMat);
  counterBody.position.set(0, barHeight / 2, 0);
  counterBody.receiveShadow = true;
  barGroup.add(counterBody);

  const plinthGeo = track(new THREE.BoxGeometry(barWidth + 0.5, 0.7, barDepth + 0.45));
  const plinth = new THREE.Mesh(plinthGeo, darkOakMat);
  plinth.position.set(0, 0.35, 0);
  barGroup.add(plinth);

  const pilasterGeo = track(new THREE.BoxGeometry(0.55, barHeight - 0.8, 0.35));
  for (let i = -5; i <= 5; i++) {
    const pil = new THREE.Mesh(pilasterGeo, darkOakMat);
    pil.position.set(i * 4.0, barHeight / 2 + 0.1, barDepth / 2 + 0.12);
    barGroup.add(pil);
  }

  const counterTopGeo = track(new THREE.BoxGeometry(barWidth + 1.4, 0.52, barDepth + 1.5));
  const counterTop = new THREE.Mesh(counterTopGeo, varnishedTopMat);
  counterTop.position.set(0, barHeight + 0.26, 0.35);
  counterTop.receiveShadow = true;
  barGroup.add(counterTop);

  const railGeo = track(new THREE.CylinderGeometry(0.14, 0.14, barWidth + 0.4, 14));
  const footRail = new THREE.Mesh(railGeo, brassMat);
  footRail.rotation.z = Math.PI / 2;
  footRail.position.set(0, 1.05, barDepth / 2 + 0.92);
  barGroup.add(footRail);

  const railSupportGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 1.05, 8));
  for (let i = -4; i <= 4; i++) {
    const leg = new THREE.Mesh(railSupportGeo, ironMat);
    leg.position.set(i * 5.0, 0.52, barDepth / 2 + 0.92);
    barGroup.add(leg);
  }

  const tapBaseGeo = track(new THREE.CylinderGeometry(0.32, 0.44, 1.6, 12));
  const tapArmGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.85, 8));
  const tapHandleGeo = track(new THREE.CylinderGeometry(0.06, 0.09, 0.72, 8));
  [-8.5, 8.5].forEach((tx) => {
    const tapG = new THREE.Group();
    tapG.position.set(tx, barTopSurfaceY, -0.35);
    const base = new THREE.Mesh(tapBaseGeo, brassMat);
    base.position.y = 0.8;
    const arm = new THREE.Mesh(tapArmGeo, brassMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, 1.38, -0.35);
    const handle = new THREE.Mesh(tapHandleGeo, darkOakMat);
    handle.position.set(0, 1.85, -0.2);
    handle.rotation.x = 0.22;
    tapG.add(base, arm, handle);
    barGroup.add(tapG);
  });

  // =========================================================================
  // 2. ESTANTERÍA TRASERA ILUMINADA, BOTELLAS, BARRILES Y CAJAS DE MADERA
  // =========================================================================
  const backBarZ = -52.2;
  const backBarGroup = new THREE.Group();
  backBarGroup.position.set(0, floorY, backBarZ);
  group.add(backBarGroup);

  const backLowerGeo = track(new THREE.BoxGeometry(40, 5.2, 3.2));
  const backLower = new THREE.Mesh(backLowerGeo, darkOakMat);
  backLower.position.set(0, 2.6, 0);
  backBarGroup.add(backLower);

  const backPanelGeo = track(new THREE.BoxGeometry(39, 13.5, 0.5));
  const backPanel = new THREE.Mesh(backPanelGeo, barWoodMat);
  backPanel.position.set(0, 11.4, -1.3);
  backBarGroup.add(backPanel);

  const backColGeo = track(new THREE.BoxGeometry(1.1, 14.2, 2.0));
  [-19, -9.5, 0, 9.5, 19].forEach((cx) => {
    const col = new THREE.Mesh(backColGeo, darkOakMat);
    col.position.set(cx, 11.8, -0.4);
    backBarGroup.add(col);
  });
  const corniceGeo = track(new THREE.BoxGeometry(41.2, 1.0, 2.8));
  const cornice = new THREE.Mesh(corniceGeo, darkOakMat);
  cornice.position.set(0, 18.8, -0.2);
  backBarGroup.add(cornice);

  const shelfBoardGeo = track(new THREE.BoxGeometry(38.4, 0.36, 1.8));
  const glowStripGeo = track(new THREE.BoxGeometry(37.2, 0.14, 0.18));
  const shelfYs = [7.4, 11.2, 15.0];
  for (const sy of shelfYs) {
    const sb = new THREE.Mesh(shelfBoardGeo, varnishedTopMat);
    sb.position.set(0, sy, -0.35);
    backBarGroup.add(sb);

    const glow = new THREE.Mesh(glowStripGeo, shelfGlowMat);
    glow.position.set(0, sy + 0.24, -1.0);
    backBarGroup.add(glow);
  }

  const bottlePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.29, 0.95),
    new THREE.Vector2(0.14, 1.35),
    new THREE.Vector2(0.12, 1.9),
    new THREE.Vector2(0.15, 1.98),
    new THREE.Vector2(0, 1.98),
  ];
  const bottleGeo = track(new THREE.LatheGeometry(bottlePts, 10));
  const bottleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 1.0,
    }),
  );
  const bottleColors = [
    new THREE.Color(0x2f8545),
    new THREE.Color(0xc47a22),
    new THREE.Color(0x9b2226),
    new THREE.Color(0x3a6ea5),
    new THREE.Color(0xd99b26),
  ];

  const bottleCount = 54;
  const bottleInst = new THREE.InstancedMesh(bottleGeo, bottleMat, bottleCount);
  const dummy = new THREE.Object3D();
  let bIdx = 0;
  for (let r = 0; r < shelfYs.length; r++) {
    const sy = shelfYs[r] + 0.18;
    for (let c = 0; c < 18; c++) {
      const x = -17.2 + c * 2.02;
      if (Math.abs(x) < 0.7 || Math.abs(Math.abs(x) - 9.5) < 0.75) {
        dummy.position.set(x + 1.05, sy, -0.35);
      } else {
        dummy.position.set(x, sy, -0.25 + ((c + r) % 2) * 0.25);
      }
      const sc = 0.88 + ((c * 7 + r * 3) % 5) * 0.07;
      dummy.scale.set(sc, sc * (0.95 + (c % 3) * 0.1), sc);
      dummy.rotation.set(0, (c * 0.6) % Math.PI, 0);
      dummy.updateMatrix();
      bottleInst.setMatrixAt(bIdx, dummy.matrix);
      bottleInst.setColorAt(bIdx, bottleColors[(c + r * 2) % bottleColors.length]);
      bIdx++;
    }
  }
  bottleInst.instanceMatrix.needsUpdate = true;
  if (bottleInst.instanceColor) bottleInst.instanceColor.needsUpdate = true;
  bottleInst.computeBoundingSphere();
  backBarGroup.add(bottleInst);

  // Barriles de cerveza y barriles apilados extra junto a la barra y muros
  const kegGeo = track(new THREE.CylinderGeometry(1.6, 1.6, 3.6, 14));
  const kegHoopGeo = track(new THREE.TorusGeometry(1.63, 0.07, 6, 18));
  [
    [-23.5, 1.8, -44.5],
    [-23.5, 1.8, -48.2],
    [-27.1, 1.8, -46.4],
    [-25.3, 5.4, -46.4],
    [23.5, 1.8, -44.5],
    [23.5, 1.8, -48.2],
    [27.1, 1.8, -46.4],
    [25.3, 5.4, -46.4],
  ].forEach(([kx, ky, kz]) => {
    const keg = new THREE.Mesh(kegGeo, barWoodMat);
    keg.position.set(kx, floorY + ky, kz);
    group.add(keg);
    [-1.0, 1.0].forEach((hy) => {
      const h = new THREE.Mesh(kegHoopGeo, ironMat);
      h.rotation.x = Math.PI / 2;
      h.position.set(kx, floorY + ky + hy, kz);
      group.add(h);
    });
  });

  // Cajas de provisiones de madera con refuerzos oscuros (en esquinas junto a los barriles)
  const crateGeo = track(new THREE.BoxGeometry(3.2, 2.8, 3.2));
  const crateBandGeo = track(new THREE.BoxGeometry(3.32, 0.28, 3.32));
  [
    [-31.2, 1.4, -47.8, 0.18],
    [31.2, 1.4, -47.8, -0.22],
    [-47.5, 1.4, -18.5, 0.12],
    [-47.5, 1.4, 18.5, -0.15],
  ].forEach(([cx, cy, cz, ry]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, floorY + cy, cz);
    cg.rotation.y = ry;
    const box = new THREE.Mesh(crateGeo, barWoodMat);
    const bandTop = new THREE.Mesh(crateBandGeo, darkOakMat);
    bandTop.position.y = 1.1;
    const bandBot = new THREE.Mesh(crateBandGeo, darkOakMat);
    bandBot.position.y = -1.1;
    cg.add(box, bandTop, bandBot);
    group.add(cg);
  });

  // Luz cálida iluminando la barra y botellas
  const barLightL = new THREE.PointLight(0xffa94d, 48, 44, 1.35);
  barLightL.position.set(-11, floorY + 12.5, -45.5);
  const barLightR = new THREE.PointLight(0xffa94d, 48, 44, 1.35);
  barLightR.position.set(11, floorY + 12.5, -45.5);
  group.add(barLightL, barLightR);

  // =========================================================================
  // 3. TABURETES, JARRAS, PLATOS Y MONEDAS EN LA BARRA
  // =========================================================================
  const stoolSeatGeo = track(new THREE.CylinderGeometry(1.15, 1.08, 0.42, 16));
  const stoolLegGeo = track(new THREE.CylinderGeometry(0.12, 0.16, 4.35, 8));
  const stoolRingGeo = track(new THREE.TorusGeometry(0.88, 0.06, 6, 16));
  const stoolXs = [-16.5, -10.5, -4.5, 4.5, 10.5, 16.5];
  const stoolZ = -36.2;

  for (const sx of stoolXs) {
    const sg = new THREE.Group();
    sg.position.set(sx, floorY, stoolZ);

    const seat = new THREE.Mesh(stoolSeatGeo, leatherStoolMat);
    seat.position.y = 4.35;
    sg.add(seat);

    for (let l = 0; l < 4; l++) {
      const a = (l / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(stoolLegGeo, darkOakMat);
      leg.position.set(Math.cos(a) * 0.78, 2.15, Math.sin(a) * 0.78);
      leg.rotation.z = -Math.cos(a) * 0.08;
      leg.rotation.x = Math.sin(a) * 0.08;
      sg.add(leg);
    }
    const ring = new THREE.Mesh(stoolRingGeo, brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.45;
    sg.add(ring);

    group.add(sg);
  }

  const mugBodyGeo = track(new THREE.CylinderGeometry(0.32, 0.28, 0.76, 10));
  const mugHandleGeo = track(new THREE.TorusGeometry(0.2, 0.055, 6, 12, Math.PI));
  const mugFoamGeo = track(new THREE.SphereGeometry(0.31, 8, 8));

  const createMug = (): THREE.Group => {
    const mg = new THREE.Group();
    const body = new THREE.Mesh(mugBodyGeo, mugWoodMat);
    body.position.y = 0.38;
    const handle = new THREE.Mesh(mugHandleGeo, brassMat);
    handle.position.set(0.3, 0.4, 0);
    handle.rotation.z = -Math.PI / 2;
    const foam = new THREE.Mesh(mugFoamGeo, foamMat);
    foam.scale.set(1, 0.55, 1);
    foam.position.y = 0.76;
    mg.add(body, handle, foam);
    return mg;
  };

  // Jarras repartidas sobre el mostrador de la barra
  [-15.2, -9.8, -3.5, 5.2, 11.4, 15.8].forEach((mx, idx) => {
    const mug = createMug();
    mug.position.set(mx, floorY + barTopSurfaceY, -39.2 + (idx % 2) * 0.45);
    mug.rotation.y = idx * 0.9;
    group.add(mug);
  });

  // Platos de cerámica y pan/queso en la barra y mesas
  const plateGeo = track(new THREE.CylinderGeometry(0.68, 0.46, 0.1, 16));
  const plateRimGeo = track(new THREE.TorusGeometry(0.64, 0.05, 6, 16));
  const breadGeo = track(new THREE.SphereGeometry(0.26, 8, 6));
  const breadMat = track(new THREE.MeshStandardMaterial({ color: 0xc98a42, roughness: 0.85 }));

  const createPlate = (withFood: boolean): THREE.Group => {
    const pg = new THREE.Group();
    const dish = new THREE.Mesh(plateGeo, ceramicPlateMat);
    dish.position.y = 0.05;
    const rim = new THREE.Mesh(plateRimGeo, ceramicPlateMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.09;
    pg.add(dish, rim);
    if (withFood) {
      const loaf = new THREE.Mesh(breadGeo, breadMat);
      loaf.scale.set(1.2, 0.65, 0.9);
      loaf.position.set(-0.1, 0.19, 0.05);
      pg.add(loaf);
    }
    return pg;
  };

  [-12.6, -6.2, 7.6, 13.5].forEach((px, idx) => {
    const plate = createPlate(idx % 2 === 0);
    plate.position.set(px, floorY + barTopSurfaceY, -39.55);
    group.add(plate);
  });

  // =========================================================================
  // 4. CANDELABROS CON LUZ PARPADENTE Y MONEDAS INSTANCIADAS
  // =========================================================================
  const candleGeo = track(new THREE.CylinderGeometry(0.13, 0.15, 0.68, 8));
  const candleMat = track(new THREE.MeshStandardMaterial({ color: 0xf7ebd2, roughness: 0.8 }));
  const candleFlameGeo = track(new THREE.ConeGeometry(0.11, 0.34, 8));
  const candleFlameMat = track(new THREE.MeshBasicMaterial({ color: 0xffc05a }));
  const candStemGeo = track(new THREE.CylinderGeometry(0.08, 0.16, 0.78, 8));
  const candBaseGeo = track(new THREE.CylinderGeometry(0.28, 0.42, 0.18, 12));
  const candArmGeo = track(new THREE.BoxGeometry(1.15, 0.09, 0.09));
  const candCupGeo = track(new THREE.CylinderGeometry(0.2, 0.14, 0.1, 10));

  const candelabraFlames: CandelabraFlame[] = [];
  const candelabraLights: { light: THREE.PointLight; phase: number }[] = [];

  const createCandelabra = (phaseOffset: number): THREE.Group => {
    const cg = new THREE.Group();
    const base = new THREE.Mesh(candBaseGeo, brassMat);
    base.position.y = 0.09;
    const stem = new THREE.Mesh(candStemGeo, brassMat);
    stem.position.y = 0.48;
    const arm = new THREE.Mesh(candArmGeo, brassMat);
    arm.position.y = 0.78;
    cg.add(base, stem, arm);

    [-0.54, 0, 0.54].forEach((ox, ci) => {
      const cupY = ci === 1 ? 0.92 : 0.83;
      const cup = new THREE.Mesh(candCupGeo, brassMat);
      cup.position.set(ox, cupY, 0);
      const candle = new THREE.Mesh(candleGeo, candleMat);
      candle.position.set(ox, cupY + 0.34, 0);
      const flame = new THREE.Mesh(candleFlameGeo, candleFlameMat);
      const flameBaseY = cupY + 0.84;
      flame.position.set(ox, flameBaseY, 0);
      cg.add(cup, candle, flame);
      candelabraFlames.push({
        mesh: flame,
        phase: phaseOffset + ci * 1.35,
        baseY: flameBaseY,
      });
    });

    return cg;
  };

  // Candelabros en los extremos de la barra
  [-18.8, 18.8].forEach((cx, idx) => {
    const cand = createCandelabra(idx * 2.1);
    cand.position.set(cx, floorY + barTopSurfaceY, -40.1);
    cand.rotation.y = idx === 0 ? 0.25 : -0.25;
    group.add(cand);
  });

  // =========================================================================
  // 5. MESAS AUXILIARES DE LA TABERNA CON CANDELABROS, PLATOS Y SILLAS
  // =========================================================================
  const sideTableTopGeo = track(new THREE.CylinderGeometry(3.8, 3.8, 0.48, 18));
  const sideTablePostGeo = track(new THREE.CylinderGeometry(0.55, 0.85, 4.7, 12));
  const sideTableBaseGeo = track(new THREE.CylinderGeometry(2.1, 2.3, 0.35, 14));
  const chairSeatGeo = track(new THREE.BoxGeometry(2.0, 0.3, 2.0));
  const chairBackGeo = track(new THREE.BoxGeometry(2.0, 2.6, 0.26));
  const chairLegGeo = track(new THREE.BoxGeometry(0.24, 3.0, 0.24));

  const sideTables: [number, number][] = [
    [36.5, -14.0],
    [36.5, 18.0],
    [-36.5, 18.0],
  ];

  const addChair = (cx: number, cz: number, ry: number) => {
    const cg = new THREE.Group();
    cg.position.set(cx, floorY, cz);
    cg.rotation.y = ry;
    const seat = new THREE.Mesh(chairSeatGeo, darkOakMat);
    seat.position.y = 3.0;
    const back = new THREE.Mesh(chairBackGeo, darkOakMat);
    back.position.set(0, 4.4, -0.88);
    cg.add(seat, back);
    [
      [-0.78, -0.78],
      [0.78, -0.78],
      [-0.78, 0.78],
      [0.78, 0.78],
    ].forEach(([lx, lz]) => {
      const lg = new THREE.Mesh(chairLegGeo, darkOakMat);
      lg.position.set(lx, 1.5, lz);
      cg.add(lg);
    });
    group.add(cg);
  };

  sideTables.forEach(([tx, tz], tIdx) => {
    const tg = new THREE.Group();
    tg.position.set(tx, floorY, tz);
    const top = new THREE.Mesh(sideTableTopGeo, varnishedTopMat);
    top.position.y = 4.9;
    const post = new THREE.Mesh(sideTablePostGeo, darkOakMat);
    post.position.y = 2.5;
    const base = new THREE.Mesh(sideTableBaseGeo, darkOakMat);
    base.position.y = 0.18;
    tg.add(top, post, base);

    const cand = createCandelabra(tIdx * 1.9 + 0.7);
    cand.position.set(0, 5.14, 0);
    cand.rotation.y = tIdx * 0.6;
    tg.add(cand);

    const candLight = new THREE.PointLight(0xffa747, 16, 26, 1.45);
    candLight.position.set(0, 6.9, 0);
    tg.add(candLight);
    candelabraLights.push({ light: candLight, phase: tIdx * 2.3 });

    const m1 = createMug();
    m1.position.set(-1.55, 5.14, 0.85);
    const m2 = createMug();
    m2.position.set(1.6, 5.14, -0.8);
    const p1 = createPlate(true);
    p1.position.set(-1.2, 5.14, -1.25);
    const p2 = createPlate(false);
    p2.position.set(1.2, 5.14, 1.25);
    tg.add(m1, m2, p1, p2);
    group.add(tg);

    addChair(tx - 4.7, tz, Math.PI / 2);
    addChair(tx + 4.7, tz, -Math.PI / 2);
  });

  // Pilas de monedas doradas y plateadas sobre barra y mesas (InstancedMesh único)
  const coinGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.045, 10));
  const coinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.88,
      roughness: 0.22,
    }),
  );
  const coinClusters: { x: number; y: number; z: number; count: number; gold: boolean }[] = [
    { x: -13.9, y: floorY + barTopSurfaceY, z: -38.9, count: 5, gold: true },
    { x: -13.55, y: floorY + barTopSurfaceY, z: -39.05, count: 3, gold: false },
    { x: -1.6, y: floorY + barTopSurfaceY, z: -39.0, count: 4, gold: true },
    { x: 6.4, y: floorY + barTopSurfaceY, z: -38.9, count: 6, gold: true },
    { x: 14.5, y: floorY + barTopSurfaceY, z: -39.1, count: 4, gold: false },
    { x: 36.5 + 0.35, y: floorY + 5.14, z: -14.0 + 1.5, count: 5, gold: true },
    { x: 36.5 - 0.8, y: floorY + 5.14, z: 18.0 + 1.4, count: 4, gold: true },
    { x: -36.5 + 0.65, y: floorY + 5.14, z: 18.0 - 1.35, count: 5, gold: false },
  ];
  const totalCoins = coinClusters.reduce((acc, c) => acc + c.count, 0);
  const coinInst = new THREE.InstancedMesh(coinGeo, coinMat, totalCoins);
  const goldColor = new THREE.Color(0xf5c443);
  const silverColor = new THREE.Color(0xd2d8e0);
  let cIdx = 0;
  for (const cl of coinClusters) {
    for (let s = 0; s < cl.count; s++) {
      dummy.position.set(
        cl.x + Math.sin(s * 1.9) * 0.025,
        cl.y + 0.0225 + s * 0.046,
        cl.z + Math.cos(s * 2.1) * 0.025,
      );
      dummy.rotation.set(0, s * 0.7, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      coinInst.setMatrixAt(cIdx, dummy.matrix);
      coinInst.setColorAt(cIdx, cl.gold ? goldColor : silverColor);
      cIdx++;
    }
  }
  coinInst.instanceMatrix.needsUpdate = true;
  if (coinInst.instanceColor) coinInst.instanceColor.needsUpdate = true;
  group.add(coinInst);

  // =========================================================================
  // 6. VIGAS DE MADERA EN EL TECHO, MÉNSULAS, CUADROS Y ESCUDOS HERÁLDICOS
  // =========================================================================
  const beamGeo = track(new THREE.BoxGeometry(110, 2.2, 2.1));
  const crossBeamGeo = track(new THREE.BoxGeometry(1.9, 1.8, 110));
  const corbelGeo = track(new THREE.BoxGeometry(2.4, 2.8, 2.4));

  for (const bz of [-36, -18, 0, 18, 36]) {
    const beam = new THREE.Mesh(beamGeo, darkOakMat);
    beam.position.set(0, 32.0, bz);
    group.add(beam);

    // Ménsulas de piedra pegadas a los muros Este/Oeste sosteniendo cada viga
    [-53.6, 53.6].forEach((cx) => {
      const corbel = new THREE.Mesh(corbelGeo, stoneCorbelMat);
      corbel.position.set(cx, 29.8, bz);
      group.add(corbel);
    });
  }
  for (const bx of [-26, 26]) {
    const cross = new THREE.Mesh(crossBeamGeo, barWoodMat);
    cross.position.set(bx, 31.1, 0);
    group.add(cross);
  }

  // Cuadros enmarcados en paredes libres
  const stillLifeTex = track(createTavernPaintingTexture('still_life'));
  const shipTex = track(createTavernPaintingTexture('ship'));
  const paintFrameGeo = track(new THREE.BoxGeometry(8.6, 6.6, 0.45));
  const paintCanvasGeo = track(new THREE.PlaneGeometry(7.4, 5.4));
  const stillLifeMat = track(
    new THREE.MeshStandardMaterial({ map: stillLifeTex, roughness: 0.62 }),
  );
  const shipMat = track(
    new THREE.MeshStandardMaterial({ map: shipTex, roughness: 0.62 }),
  );

  const paintings: { x: number; y: number; z: number; ry: number; mat: THREE.Material }[] = [
    { x: -40, y: 11.2, z: 54.5, ry: Math.PI, mat: shipMat },
    { x: 40, y: 11.2, z: 54.5, ry: Math.PI, mat: stillLifeMat },
    { x: -54.5, y: 11.5, z: 0, ry: Math.PI / 2, mat: shipMat },
    { x: 54.5, y: 12.8, z: 0, ry: -Math.PI / 2, mat: stillLifeMat },
  ];
  for (const p of paintings) {
    const pg = new THREE.Group();
    pg.position.set(p.x, p.y, p.z);
    pg.rotation.y = p.ry;
    const frame = new THREE.Mesh(paintFrameGeo, darkOakMat);
    const canvas = new THREE.Mesh(paintCanvasGeo, p.mat);
    canvas.position.z = 0.25;
    pg.add(frame, canvas);
    group.add(pg);
  }

  // Escudos heráldicos metálicos/madera en los pilares de piedra
  const shieldBackGeo = track(new THREE.CylinderGeometry(1.7, 1.0, 0.28, 6));
  const shieldBossGeo = track(new THREE.SphereGeometry(0.45, 10, 8));
  const shieldStripeGeo = track(new THREE.BoxGeometry(0.55, 2.3, 0.34));
  const shieldSpecs: { x: number; z: number; ry: number; hex: number }[] = [
    { x: -22, z: 52.45, ry: Math.PI, hex: 0x991b1b },
    { x: 22, z: 52.45, ry: Math.PI, hex: 0x1e40af },
    { x: -52.45, z: -22, ry: Math.PI / 2, hex: 0x166534 },
    { x: -52.45, z: 22, ry: Math.PI / 2, hex: 0xb45309 },
    { x: 52.45, z: -22, ry: -Math.PI / 2, hex: 0x991b1b },
    { x: 52.45, z: 22, ry: -Math.PI / 2, hex: 0x1e40af },
  ];
  for (const sh of shieldSpecs) {
    const sg = new THREE.Group();
    sg.position.set(sh.x, 11.2, sh.z);
    sg.rotation.y = sh.ry;
    const crestMat = track(
      new THREE.MeshStandardMaterial({ color: sh.hex, roughness: 0.55, metalness: 0.12 }),
    );
    const plate = new THREE.Mesh(shieldBackGeo, ironMat);
    plate.rotation.x = Math.PI / 2;
    const stripe = new THREE.Mesh(shieldStripeGeo, crestMat);
    stripe.position.z = 0.08;
    const boss = new THREE.Mesh(shieldBossGeo, brassMat);
    boss.scale.set(1, 1, 0.55);
    boss.position.z = 0.22;
    sg.add(plate, stripe, boss);
    group.add(sg);
  }

  // =========================================================================
  // 7. PERSONAS TOMANDO ALGO (NPCs articulados y animados en bucle suave)
  // =========================================================================
  const npcTorsoGeo = track(new THREE.CylinderGeometry(0.76, 0.62, 2.35, 12));
  const npcHeadGeo = track(new THREE.SphereGeometry(0.68, 14, 12));
  const npcHairCapGeo = track(
    new THREE.SphereGeometry(0.71, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
  );
  const npcArmGeo = track(new THREE.CapsuleGeometry(0.22, 1.15, 4, 8));
  const npcLegGeo = track(new THREE.CapsuleGeometry(0.28, 1.45, 4, 8));
  const npcPantsMat = track(new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.86 }));

  const patronSpecs: PatronSpec[] = [
    {
      x: 0,
      z: -45.2,
      facingY: 0,
      seatY: floorY + 2.8,
      skin: 0xe6b892,
      hair: 0x3b2416,
      tunic: 0xd6cfc2,
      accent: 0x6b2f1a,
      role: 'bartender',
      phase: 0.4,
      hasMug: true,
    },
    {
      x: -16.5,
      z: stoolZ,
      facingY: Math.PI,
      seatY: floorY + 4.55,
      skin: 0xdca880,
      hair: 0x241a14,
      tunic: 0x7c2d12,
      accent: 0xd97706,
      role: 'drinker',
      phase: 0.0,
      hasMug: true,
    },
    {
      x: -10.5,
      z: stoolZ,
      facingY: Math.PI - 0.25,
      seatY: floorY + 4.55,
      skin: 0xf0c7a4,
      hair: 0x78350f,
      tunic: 0x1e40af,
      accent: 0x93c5fd,
      role: 'chatter',
      phase: 1.4,
      hasMug: false,
    },
    {
      x: 4.5,
      z: stoolZ,
      facingY: Math.PI + 0.2,
      seatY: floorY + 4.55,
      skin: 0xb67a52,
      hair: 0x18181b,
      tunic: 0x166534,
      accent: 0x86efac,
      role: 'drinker',
      phase: 2.6,
      hasMug: true,
    },
    {
      x: 10.5,
      z: stoolZ,
      facingY: Math.PI - 0.18,
      seatY: floorY + 4.55,
      skin: 0xebc2a0,
      hair: 0xb45309,
      tunic: 0x6b21a8,
      accent: 0xe9d5ff,
      role: 'chatter',
      phase: 3.8,
      hasMug: false,
    },
    {
      x: 31.8,
      z: -14.0,
      facingY: Math.PI / 2,
      seatY: floorY + 3.2,
      skin: 0xe4b58f,
      hair: 0x451a03,
      tunic: 0x9a3412,
      accent: 0xfdba74,
      role: 'drinker',
      phase: 1.9,
      hasMug: true,
    },
    {
      x: 41.2,
      z: -14.0,
      facingY: -Math.PI / 2,
      seatY: floorY + 3.2,
      skin: 0xd19870,
      hair: 0x1f2937,
      tunic: 0x155e75,
      accent: 0x67e8f9,
      role: 'chatter',
      phase: 3.1,
      hasMug: false,
    },
    {
      x: 31.8,
      z: 18.0,
      facingY: Math.PI / 2,
      seatY: floorY + 3.2,
      skin: 0xf2ccb0,
      hair: 0x92400e,
      tunic: 0x3f6212,
      accent: 0xbef264,
      role: 'drinker',
      phase: 4.5,
      hasMug: true,
    },
    {
      x: -31.8,
      z: 18.0,
      facingY: -Math.PI / 2,
      seatY: floorY + 3.2,
      skin: 0xc58a62,
      hair: 0x27272a,
      tunic: 0x9f1239,
      accent: 0xfda4af,
      role: 'drinker',
      phase: 5.2,
      hasMug: true,
    },
  ];

  const patrons: PatronAnimRig[] = [];

  for (const spec of patronSpecs) {
    const skinMat = track(new THREE.MeshStandardMaterial({ color: spec.skin, roughness: 0.65 }));
    const hairMat = track(new THREE.MeshStandardMaterial({ color: spec.hair, roughness: 0.8 }));
    const tunicMat = track(new THREE.MeshStandardMaterial({ color: spec.tunic, roughness: 0.78 }));

    const root = new THREE.Group();
    root.position.set(spec.x, spec.seatY, spec.z);
    root.rotation.y = spec.facingY;

    if (spec.role === 'bartender') {
      [-0.36, 0.36].forEach((lx) => {
        const leg = new THREE.Mesh(npcLegGeo, npcPantsMat);
        leg.position.set(lx, -1.35, 0);
        root.add(leg);
      });
    } else {
      [-0.38, 0.38].forEach((lx) => {
        const thigh = new THREE.Mesh(npcLegGeo, npcPantsMat);
        thigh.rotation.x = Math.PI / 2 - 0.15;
        thigh.position.set(lx, 0.1, 0.55);
        root.add(thigh);
      });
    }

    const torso = new THREE.Group();
    torso.position.y = 0.15;
    root.add(torso);

    const chest = new THREE.Mesh(npcTorsoGeo, tunicMat);
    chest.position.y = 1.18;
    torso.add(chest);

    const head = new THREE.Group();
    head.position.set(0, 2.55, 0.04);
    torso.add(head);

    const headMesh = new THREE.Mesh(npcHeadGeo, skinMat);
    headMesh.position.y = 0.5;
    const hairMesh = new THREE.Mesh(npcHairCapGeo, hairMat);
    hairMesh.position.set(0, 0.56, -0.05);
    hairMesh.rotation.x = -0.22;
    head.add(headMesh, hairMesh);

    const drinkArm = new THREE.Group();
    drinkArm.position.set(0.88, 2.1, 0.08);
    const armRMesh = new THREE.Mesh(npcArmGeo, tunicMat);
    armRMesh.position.set(0, -0.52, 0.38);
    armRMesh.rotation.x = -0.68;
    drinkArm.add(armRMesh);

    if (spec.hasMug) {
      const heldMug = createMug();
      heldMug.position.set(-0.08, -0.78, 0.96);
      heldMug.rotation.x = 0.2;
      drinkArm.add(heldMug);
    }
    torso.add(drinkArm);

    const otherArm = new THREE.Group();
    otherArm.position.set(-0.88, 2.1, 0.08);
    const armLMesh = new THREE.Mesh(npcArmGeo, tunicMat);
    armLMesh.position.set(0, -0.58, 0.25);
    armLMesh.rotation.x = -0.42;
    otherArm.add(armLMesh);
    torso.add(otherArm);

    group.add(root);
    patrons.push({
      torso,
      head,
      drinkArm,
      otherArm,
      phase: spec.phase,
      role: spec.role,
    });
  }

  return {
    group,
    update: (elapsed, pulseEnergy) => {
      const lightGlow = 48 * (1 + Math.sin(elapsed * 2.1) * 0.06 + pulseEnergy * 0.45);
      barLightL.intensity = lightGlow;
      barLightR.intensity = lightGlow;

      for (const fl of candelabraFlames) {
        const w =
          1 +
          Math.sin(elapsed * 9.4 + fl.phase) * 0.14 +
          Math.cos(elapsed * 17.2 + fl.phase) * 0.07;
        fl.mesh.scale.set(0.92 + w * 0.08, 0.88 + w * 0.22, 0.92 + w * 0.08);
        fl.mesh.position.y = fl.baseY + (w - 1) * 0.06;
      }

      for (const cl of candelabraLights) {
        const f = 1 + Math.sin(elapsed * 8.2 + cl.phase) * 0.1 + pulseEnergy * 0.35;
        cl.light.intensity = 16 * f;
      }

      for (const p of patrons) {
        const t = elapsed + p.phase;
        p.torso.rotation.x = Math.sin(t * 1.1) * 0.035;

        if (p.role === 'drinker') {
          const sipWave = Math.max(0, Math.sin(t * 0.65));
          const sip = sipWave * sipWave * sipWave;
          p.drinkArm.rotation.x = -0.18 - sip * 0.88;
          p.head.rotation.x = -sip * 0.22;
          p.head.rotation.y = Math.sin(t * 0.55) * 0.24;
          p.otherArm.rotation.x = Math.sin(t * 0.9) * 0.08;
        } else if (p.role === 'bartender') {
          p.head.rotation.y = Math.sin(t * 0.7) * 0.42;
          p.drinkArm.rotation.x = -0.3 + Math.sin(t * 2.4) * 0.22;
          p.otherArm.rotation.x = -0.25 + Math.cos(t * 2.1) * 0.2;
        } else {
          p.head.rotation.y = Math.sin(t * 1.2) * 0.34;
          p.head.rotation.x = Math.sin(t * 2.3) * 0.1;
          p.otherArm.rotation.x = -0.15 + Math.sin(t * 1.9) * 0.26;
          p.drinkArm.rotation.x = Math.cos(t * 1.5) * 0.16;
        }
      }
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
      disposables.clear();
    },
  };
}
