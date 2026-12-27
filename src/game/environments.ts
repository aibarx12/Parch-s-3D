import * as THREE from 'three';
import { TABLE_TOP_Y } from './boardLayout';
import { createTavernBarAndPatrons } from './tavernDetails';
import { EnvironmentId } from './types';

export interface EnvironmentRig {
  group: THREE.Group;
  update: (elapsed: number, delta: number) => void;
  triggerPulse: (kind: 'five' | 'six' | 'capture' | 'goal') => void;
  applyLighting: (
    scene: THREE.Scene,
    keyLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    rimLight: THREE.DirectionalLight,
  ) => void;
  dispose: () => void;
}

/** Textura procedural de madera de mesa (roble, nogal o cedro) */
function createWoodTexture(
  baseHex: string,
  grainHex: string,
  plankCount: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const plankH = size / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(0, y0, size, plankH);

    ctx.strokeStyle = grainHex;
    for (let i = 0; i < 40; i++) {
      const y = y0 + Math.random() * plankH;
      ctx.globalAlpha = 0.08 + Math.random() * 0.14;
      ctx.lineWidth = 1 + Math.random() * 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      const wave = (Math.random() - 0.5) * 18;
      ctx.bezierCurveTo(
        size * 0.33,
        y + wave,
        size * 0.66,
        y - wave,
        size,
        y + (Math.random() - 0.5) * 8,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(12, 7, 3, 0.45)';
    ctx.fillRect(0, y0, size, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Textura procedural de piedra cálida para paredes 360° */
function createStoneWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d2621';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 62 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(${shade + 8}, ${shade + 2}, ${shade - 4})`;
      ctx.fillRect(c * cw + offset + 3, r * rh + 3, cw - 6, rh - 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Textura procedural de pizarra de cafetería */
function createChalkboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1f2822';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(245, 240, 225, 0.38)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.fillStyle = '#f3ebd8';
  ctx.font = '700 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAFÉ & PARCHÍS', w / 2, 66);

  ctx.font = '500 20px sans-serif';
  ctx.fillStyle = '#d8cfb8';
  ctx.fillText('Espresso · Cortado · Capuchino', w / 2, 120);
  ctx.fillText('Croissant Artesanal · Té Chai', w / 2, 160);
  ctx.fillStyle = '#e5b34b';
  ctx.fillText('★ Mesa de Juego 360° ★', w / 2, 210);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Textura de cúpula celeste 360° para el Jardín Zen al atardecer */
function createSunsetSkyTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#1e193b');
  grad.addColorStop(0.28, '#442b52');
  grad.addColorStop(0.46, '#90445e');
  grad.addColorStop(0.58, '#de7452');
  grad.addColorStop(0.68, '#f7b267');
  grad.addColorStop(0.78, '#533345');
  grad.addColorStop(1.0, '#271c2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const sunX = w * 0.25;
  const sunY = h * 0.62;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  sunGlow.addColorStop(0, 'rgba(255, 248, 210, 0.95)');
  sunGlow.addColorStop(0.25, 'rgba(255, 198, 110, 0.65)');
  sunGlow.addColorStop(1, 'rgba(255, 130, 70, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);

  for (let i = 0; i < 24; i++) {
    const cx = Math.random() * w;
    const cy = h * (0.34 + Math.random() * 0.24);
    const rw = 50 + Math.random() * 110;
    const rh = 8 + Math.random() * 16;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
    cg.addColorStop(0, 'rgba(255, 200, 150, 0.28)');
    cg.addColorStop(1, 'rgba(255, 150, 110, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Textura radial suave para partículas */
function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Textura procedural de alfombra tejida para la Cafetería */
function createCafeRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#5c2c24';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#c89b5e';
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  ctx.strokeStyle = '#263849';
  ctx.lineWidth = 24;
  ctx.strokeRect(46, 46, size - 92, size - 92);

  ctx.fillStyle = '#73382d';
  ctx.fillRect(68, 68, size - 136, size - 136);

  ctx.strokeStyle = '#d6b278';
  ctx.lineWidth = 6;
  ctx.strokeRect(84, 84, size - 168, size - 168);

  // Medallón geométrico central sutil
  ctx.fillStyle = '#2b3f52';
  ctx.beginPath();
  ctx.moveTo(size / 2, 118);
  ctx.lineTo(size - 118, size / 2);
  ctx.lineTo(size / 2, size - 118);
  ctx.lineTo(118, size / 2);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#cfa366';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Trama sutil de tejido
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < size; y += 6) {
    ctx.fillRect(0, y, size, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Esfera procedural del reloj vintage de pared */
function createCafeClockTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f2e7d3';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#2b2018';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#2b2018';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const x1 = 128 + Math.cos(a) * 90;
    const y1 = 128 + Math.sin(a) * 90;
    ctx.beginPath();
    ctx.arc(x1, y1, i % 3 === 0 ? 6 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Manecillas marcando las 10:10
  ctx.strokeStyle = '#1f1610';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(86, 98);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(186, 86);
  ctx.stroke();

  ctx.fillStyle = '#b48335';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createEnvironment(
  envId: EnvironmentId,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): EnvironmentRig {
  const group = new THREE.Group();
  const disposables = new Set<{ dispose: () => void }>();
  const updaters: ((elapsed: number, delta: number) => void)[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.add(item);
    return item;
  };

  let pulseEnergy = 0;

  if (envId === 'tavern') {
    // =========================================================================
    // 1. TABERNA RÚSTICA 360° (Con barra de bar detallada, botellas y clientes)
    // =========================================================================
    const floorY = -10.8;
    const woodTex = track(createWoodTexture('#4c2d19', '#211007', 8, maxAnisotropy));
    const stoneTex = track(createStoneWallTexture(maxAnisotropy));
    const glowTex = track(createSoftGlowTexture());

    // Mesa central de roble (42x42) sólidamente apoyada con 4 patas y travesaños hasta el suelo
    const tableGeo = track(new THREE.BoxGeometry(42, 1.4, 42));
    const tableMat = track(
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.68,
        metalness: 0.05,
      }),
    );
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.y = TABLE_TOP_Y - 0.7;
    table.receiveShadow = true;
    group.add(table);

    const legHeight = TABLE_TOP_Y - 1.4 - floorY; // 8.75 exactos hasta floorY
    const legGeo = track(new THREE.BoxGeometry(2.2, legHeight, 2.2));
    const darkWoodMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x331c0e,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );
    [
      [-18, -18],
      [18, -18],
      [-18, 18],
      [18, 18],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, darkWoodMat);
      leg.position.set(lx, floorY + legHeight / 2, lz);
      group.add(leg);
    });

    const ironMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x454b56,
        metalness: 0.66,
        roughness: 0.4,
      }),
    );
    const bracketGeo = track(new THREE.BoxGeometry(2.5, 1.5, 2.5));
    [
      [-20.2, -20.2],
      [20.2, -20.2],
      [-20.2, 20.2],
      [20.2, 20.2],
    ].forEach(([bx, bz]) => {
      const b = new THREE.Mesh(bracketGeo, ironMat);
      b.position.set(bx, TABLE_TOP_Y - 0.72, bz);
      group.add(b);
    });

    // Suelo empedrado continuo 360°
    const floorGeo = track(new THREE.PlaneGeometry(140, 140));
    const floorMat = track(
      new THREE.MeshStandardMaterial({
        map: stoneTex,
        color: 0x807469,
        roughness: 0.88,
        metalness: 0.04,
      }),
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY;
    group.add(floor);

    // Muros de piedra en los 4 puntos cardinales a ±56
    const stoneWallMat = track(
      new THREE.MeshStandardMaterial({
        map: stoneTex,
        color: 0x908277,
        roughness: 0.84,
        metalness: 0.04,
      }),
    );
    const wallDist = 56;
    const wallSpan = 114;
    const wallH = 44;
    const wallGeo = track(new THREE.BoxGeometry(wallSpan, wallH, 2.4));

    const wallDefs: { x: number; z: number; ry: number }[] = [
      { x: 0, z: -wallDist, ry: 0 },
      { x: 0, z: wallDist, ry: Math.PI },
      { x: -wallDist, z: 0, ry: Math.PI / 2 },
      { x: wallDist, z: 0, ry: -Math.PI / 2 },
    ];
    for (const w of wallDefs) {
      const wall = new THREE.Mesh(wallGeo, stoneWallMat);
      wall.position.set(w.x, 11.2, w.z);
      wall.rotation.y = w.ry;
      group.add(wall);
    }

    // Pilares perimetrales en esquinas y laterales
    const pillarGeo = track(new THREE.BoxGeometry(3.2, wallH, 3.2));
    const pillarCoords: [number, number][] = [
      [-54, -54],
      [54, -54],
      [-54, 54],
      [54, 54],
      [-26, -54.2],
      [26, -54.2],
      [-22, 54.2],
      [22, 54.2],
      [-54.2, -22],
      [-54.2, 22],
      [54.2, -22],
      [54.2, 22],
    ];
    for (const [px, pz] of pillarCoords) {
      const p = new THREE.Mesh(pillarGeo, stoneWallMat);
      p.position.set(px, 11.2, pz);
      group.add(p);
    }

    // Techo de vigas (FrontSide hacia abajo para no bloquear vistas elevadas)
    const ceilingGeo = track(new THREE.PlaneGeometry(118, 118));
    const ceilingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x2b1c12,
        roughness: 0.9,
        side: THREE.FrontSide,
      }),
    );
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 33.2;
    group.add(ceiling);

    // Norte alto: Ventanales iluminados por la luna por encima de la estantería de la barra
    const stainedGlassMat = track(new THREE.MeshBasicMaterial({ color: 0x5d87bd }));
    const windowGeo = track(new THREE.PlaneGeometry(7.2, 8.8));
    const mullionGeo = track(new THREE.BoxGeometry(0.45, 9.0, 0.45));
    [-38, 0, 38].forEach((wx) => {
      const win = new THREE.Mesh(windowGeo, stainedGlassMat);
      win.position.set(wx, 20.5, -54.5);
      group.add(win);
      const mullion = new THREE.Mesh(mullionGeo, ironMat);
      mullion.position.set(wx, 20.5, -54.2);
      group.add(mullion);
    });

    // BARRA DE BAR 3D DETALLADA + ESTANTERÍA DE BOTELLAS + MESAS Y CLIENTES ANIMADOS
    const tavernBarRig = track(createTavernBarAndPatrons(floorY, woodTex));
    group.add(tavernBarRig.group);

    // Sur: Chimenea de piedra con brasas vivas
    const hearthGroup = new THREE.Group();
    hearthGroup.position.set(0, floorY, 53.2);
    const hearthArchGeo = track(new THREE.BoxGeometry(16, 14, 3.6));
    const hearthArch = new THREE.Mesh(hearthArchGeo, stoneWallMat);
    hearthArch.position.y = 7;
    const hearthHoleGeo = track(new THREE.BoxGeometry(9.2, 7.6, 3.9));
    const hearthHoleMat = track(new THREE.MeshBasicMaterial({ color: 0x1c0f08 }));
    const hearthHole = new THREE.Mesh(hearthHoleGeo, hearthHoleMat);
    hearthHole.position.y = 3.8;
    const emberGeo = track(new THREE.BoxGeometry(7.4, 1.4, 2.6));
    const emberMat = track(new THREE.MeshBasicMaterial({ color: 0xff6b22 }));
    const emberMesh = new THREE.Mesh(emberGeo, emberMat);
    emberMesh.position.y = 0.8;
    const mantelGeo = track(new THREE.BoxGeometry(18, 1.4, 4.6));
    const mantel = new THREE.Mesh(mantelGeo, darkWoodMat);
    mantel.position.y = 14.4;
    const hearthLight = new THREE.PointLight(0xff7730, 56, 68, 1.25);
    hearthLight.position.set(0, 4.2, -3.5);
    hearthGroup.add(hearthArch, hearthHole, emberMesh, mantel, hearthLight);
    group.add(hearthGroup);

    // Oeste: Barriles de roble apilados (sentados exactamente en floorY = -10.8)
    const barrelGeo = track(new THREE.CylinderGeometry(2.1, 2.1, 4.6, 16));
    const barrelMat = track(new THREE.MeshStandardMaterial({ color: 0x62391e, roughness: 0.76 }));
    const hoopGeo = track(new THREE.TorusGeometry(2.12, 0.09, 6, 20));
    [
      [-51.2, floorY + 2.3, -14],
      [-51.2, floorY + 2.3, -8],
      [-51.2, floorY + 2.3, -2],
      [-51.2, floorY + 2.3, 8],
      [-51.2, floorY + 2.3, 14],
      [-51.2, floorY + 6.9, -11],
      [-51.2, floorY + 6.9, 11],
    ].forEach(([bx, by, bz]) => {
      const b = new THREE.Mesh(barrelGeo, barrelMat);
      b.position.set(bx, by, bz);
      group.add(b);
      const h1 = new THREE.Mesh(hoopGeo, ironMat);
      h1.rotation.x = Math.PI / 2;
      h1.position.set(bx, by + 1.2, bz);
      const h2 = new THREE.Mesh(hoopGeo, ironMat);
      h2.rotation.x = Math.PI / 2;
      h2.position.set(bx, by - 1.2, bz);
      group.add(h1, h2);
    });

    // Este: Estantería de taberna con libros y tarros
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(52.8, floorY, 0);
    const shelfFrameGeo = track(new THREE.BoxGeometry(2.8, 18, 28));
    const shelfFrame = new THREE.Mesh(shelfFrameGeo, darkWoodMat);
    shelfFrame.position.y = 9;
    shelfGroup.add(shelfFrame);
    const bookColors = [0x992424, 0x225a3a, 0x2b4e84, 0x8d6124];
    const bookGeo = track(new THREE.BoxGeometry(1.6, 2.5, 1.0));
    bookColors.forEach((hex, idx) => {
      const bMat = track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72 }));
      for (let row = 0; row < 4; row++) {
        const bk = new THREE.Mesh(bookGeo, bMat);
        bk.position.set(-1.1, 2.6 + row * 4.0, -10 + idx * 6.0 + (row % 2) * 1.0);
        shelfGroup.add(bk);
      }
    });
    group.add(shelfGroup);

    // 8 Antorchas en los 4 muros con llamas vivas
    const torchPositions: [number, number, number][] = [
      [-32, 9.5, -53.2],
      [32, 9.5, -53.2],
      [-18, 9.5, 53.2],
      [18, 9.5, 53.2],
      [-53.2, 9.5, -18],
      [-53.2, 9.5, 18],
      [53.2, 9.5, -18],
      [53.2, 9.5, 18],
    ];
    const sconceGeo = track(new THREE.CylinderGeometry(0.24, 0.12, 1.8, 8));
    const flameGeo = track(new THREE.ConeGeometry(0.46, 1.3, 10));
    const flameMat = track(new THREE.MeshBasicMaterial({ color: 0xffa438 }));
    const torchRig: { light: THREE.PointLight | null; phase: number; flame: THREE.Mesh }[] = [];

    torchPositions.forEach(([tx, ty, tz], idx) => {
      const sconce = new THREE.Mesh(sconceGeo, ironMat);
      sconce.position.set(tx, ty - 0.5, tz);
      group.add(sconce);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(tx, ty + 0.65, tz);
      group.add(flame);

      let pLight: THREE.PointLight | null = null;
      if (idx % 2 === 0) {
        pLight = new THREE.PointLight(0xff8e35, 62, 72, 1.25);
        pLight.position.set(tx * 0.86, ty + 1.4, tz * 0.86);
        group.add(pLight);
      }
      torchRig.push({ light: pLight, phase: idx * 1.4, flame });
    });

    // 4 Faroles colgantes elevados (y = 16.5 para enmarcar sin tapar el tablero)
    const lanternGeo = track(new THREE.CylinderGeometry(0.75, 0.58, 1.5, 6));
    const lanternGlowMat = track(new THREE.MeshBasicMaterial({ color: 0xffcf73 }));
    const chainGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 16.5, 6));
    const hangingLanterns: { pivot: THREE.Group; phase: number }[] = [];
    [
      [-24, -24],
      [24, -24],
      [-24, 24],
      [24, 24],
    ].forEach(([lx, lz], idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 33.2, lz);
      const chain = new THREE.Mesh(chainGeo, ironMat);
      chain.position.y = -8.25;
      const body = new THREE.Mesh(lanternGeo, lanternGlowMat);
      body.position.y = -16.5;
      pivot.add(chain, body);
      group.add(pivot);
      hangingLanterns.push({ pivot, phase: idx * 1.5 });
    });

    // Tapices ondulantes en paredes laterales y Sur (Norte despejado para la barra)
    const bannerGeo = track(new THREE.PlaneGeometry(4.8, 11.5, 6, 16));
    const bannerRedMat = track(
      new THREE.MeshStandardMaterial({ color: 0x912121, roughness: 0.84, side: THREE.DoubleSide }),
    );
    const bannerGoldMat = track(
      new THREE.MeshStandardMaterial({ color: 0xa65315, roughness: 0.84, side: THREE.DoubleSide }),
    );
    const bannerBlueMat = track(
      new THREE.MeshStandardMaterial({ color: 0x22488a, roughness: 0.84, side: THREE.DoubleSide }),
    );
    const bannerGreenMat = track(
      new THREE.MeshStandardMaterial({ color: 0x21683c, roughness: 0.84, side: THREE.DoubleSide }),
    );
    const baseBannerPos = bannerGeo.attributes.position.array.slice() as Float32Array;

    const banners: { x: number; z: number; ry: number; mat: THREE.Material }[] = [
      { x: -28, z: 54.0, ry: Math.PI, mat: bannerBlueMat },
      { x: 28, z: 54.0, ry: Math.PI, mat: bannerGreenMat },
      { x: -54.0, z: -28, ry: Math.PI / 2, mat: bannerGoldMat },
      { x: -54.0, z: 28, ry: Math.PI / 2, mat: bannerRedMat },
      { x: 54.0, z: -28, ry: -Math.PI / 2, mat: bannerGreenMat },
      { x: 54.0, z: 28, ry: -Math.PI / 2, mat: bannerBlueMat },
    ];
    for (const b of banners) {
      const m = new THREE.Mesh(bannerGeo, b.mat);
      m.position.set(b.x, 10.5, b.z);
      m.rotation.y = b.ry;
      group.add(m);
    }

    // Partículas 360° de chispas cálidas y motas suaves de polvo iluminado
    const sparkCount = 220;
    const sparkPos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkPos[i * 3] = (Math.random() - 0.5) * 90;
      sparkPos[i * 3 + 1] = -5 + Math.random() * 24;
      sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const sparkGeo = track(new THREE.BufferGeometry());
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = track(
      new THREE.PointsMaterial({
        color: 0xffbe68,
        size: 0.34,
        map: glowTex,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    group.add(new THREE.Points(sparkGeo, sparkMat));

    const dustCount = 135;
    const dustPos = new Float32Array(dustCount * 3);
    const dustSeeds = Array.from({ length: dustCount }, () => ({
      x: (Math.random() - 0.5) * 92,
      y: -6 + Math.random() * 25,
      z: (Math.random() - 0.5) * 92,
      phase: Math.random() * Math.PI * 2,
    }));
    const dustGeo = track(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = track(
      new THREE.PointsMaterial({
        color: 0xffe8c2,
        size: 0.22,
        map: glowTex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    group.add(new THREE.Points(dustGeo, dustMat));

    updaters.push((elapsed, delta) => {
      tavernBarRig.update(elapsed, pulseEnergy);

      const surge = 1 + pulseEnergy * 0.8;
      for (const t of torchRig) {
        const flicker =
          1 +
          Math.sin(elapsed * 8.5 + t.phase) * 0.13 +
          Math.sin(elapsed * 16.7 + t.phase * 1.9) * 0.08;
        if (t.light) t.light.intensity = 62 * flicker * surge;
        const fScale = (0.9 + flicker * 0.12) * (1 + pulseEnergy * 0.3);
        t.flame.scale.set(fScale, (0.85 + flicker * 0.25) * (1 + pulseEnergy * 0.4), fScale);
      }
      hearthLight.intensity =
        (56 + Math.sin(elapsed * 9.5) * 6 + Math.cos(elapsed * 15) * 4) * surge;

      for (const l of hangingLanterns) {
        l.pivot.rotation.z = Math.sin(elapsed * 0.9 + l.phase) * 0.045;
        l.pivot.rotation.x = Math.cos(elapsed * 0.7 + l.phase) * 0.03;
      }

      const posAttr = bannerGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = baseBannerPos[i * 3];
        const by = baseBannerPos[i * 3 + 1];
        const weight = Math.max(0, (5.75 - by) / 11.5);
        posAttr.setZ(i, Math.sin(elapsed * 1.85 + by * 0.65 + bx * 0.35) * 0.3 * weight);
      }
      posAttr.needsUpdate = true;

      const sAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      const sparkSpeedBoost = 1 + pulseEnergy * 1.3;
      for (let i = 0; i < sparkCount; i++) {
        let y = sAttr.getY(i) + delta * (0.42 + (i % 5) * 0.11) * sparkSpeedBoost;
        const x = sAttr.getX(i) + Math.sin(elapsed * 1.3 + i) * delta * 0.28;
        if (y > 19) y = -5;
        sAttr.setXY(i, x, y);
      }
      sAttr.needsUpdate = true;

      const dAttr = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const ds = dustSeeds[i];
        dAttr.setXYZ(
          i,
          ds.x + Math.sin(elapsed * 0.42 + ds.phase) * 1.4,
          ds.y + Math.cos(elapsed * 0.35 + ds.phase * 1.3) * 0.9,
          ds.z + Math.sin(elapsed * 0.38 + ds.phase * 0.7) * 1.2,
        );
      }
      dAttr.needsUpdate = true;
    });
  } else if (envId === 'cafe') {
    // =========================================================================
    // 2. CAFETERÍA ACOGEDORA EN DÍA LLUVIOSO 360° (Mesa apoyada y muros cerrados)
    // =========================================================================
    const floorY = -10.0;
    const woodTex = track(createWoodTexture('#623f2b', '#331d11', 6, maxAnisotropy));
    const chalkTex = track(createChalkboardTexture(maxAnisotropy));
    const bokehTex = track(createSoftGlowTexture());

    // Mesa bistró de nogal (42x42) con patas sólidas apoyadas hasta el suelo (-10.0)
    const tableGeo = track(new THREE.BoxGeometry(42, 1.3, 42));
    const tableMat = track(
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.44,
        metalness: 0.05,
      }),
    );
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.y = TABLE_TOP_Y - 0.65;
    table.receiveShadow = true;
    group.add(table);

    const walnutMat = track(new THREE.MeshStandardMaterial({ color: 0x3a2216, roughness: 0.56 }));
    const cafeLegH = TABLE_TOP_Y - 1.3 - floorY; // 8.05
    const cafeLegGeo = track(new THREE.CylinderGeometry(0.95, 1.15, cafeLegH, 16));
    [
      [-17.5, -17.5],
      [17.5, -17.5],
      [-17.5, 17.5],
      [17.5, 17.5],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(cafeLegGeo, walnutMat);
      leg.position.set(lx, floorY + cafeLegH / 2, lz);
      group.add(leg);
    });
    const stretcherGeo = track(new THREE.BoxGeometry(35, 0.85, 0.85));
    const st1 = new THREE.Mesh(stretcherGeo, walnutMat);
    st1.position.set(0, floorY + 2.2, 0);
    const st2 = new THREE.Mesh(stretcherGeo, walnutMat);
    st2.rotation.y = Math.PI / 2;
    st2.position.set(0, floorY + 2.2, 0);
    group.add(st1, st2);

    // Suelo cálido de parqué + alfombra tejida bajo la mesa central
    const floorGeo = track(new THREE.PlaneGeometry(126, 126));
    const floorMat = track(
      new THREE.MeshStandardMaterial({
        map: woodTex,
        color: 0x86634b,
        roughness: 0.66,
      }),
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY;
    group.add(floor);

    const rugTex = track(createCafeRugTexture(maxAnisotropy));
    const rugGeo = track(new THREE.PlaneGeometry(54, 54));
    const rugMat = track(new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92 }));
    const rug = new THREE.Mesh(rugGeo, rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = floorY + 0.03;
    group.add(rug);

    // Techo cálido con vigas de nogal (FrontSide hacia abajo)
    const ceilingGeo = track(new THREE.PlaneGeometry(116, 116));
    const ceilingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x322219,
        roughness: 0.85,
        side: THREE.FrontSide,
      }),
    );
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 32;
    group.add(ceiling);

    const rafterGeo = track(new THREE.BoxGeometry(108, 1.6, 1.5));
    for (const rz of [-36, -18, 0, 18, 36]) {
      const rafter = new THREE.Mesh(rafterGeo, walnutMat);
      rafter.position.set(0, 31.1, rz);
      group.add(rafter);
    }

    const plasterMat = track(new THREE.MeshStandardMaterial({ color: 0x4c3b31, roughness: 0.8 }));
    const wainscotMat = track(new THREE.MeshStandardMaterial({ color: 0x312016, roughness: 0.6 }));
    const frameMat = track(
      new THREE.MeshStandardMaterial({ color: 0x2a2522, roughness: 0.48, metalness: 0.25 }),
    );
    const brassMat = track(
      new THREE.MeshStandardMaterial({ color: 0xdca74d, metalness: 0.85, roughness: 0.25 }),
    );

    // Paredes Sur (+Z=54) y Este (+X=54) solapadas en esquinas sin huecos
    const solidWallGeo = track(new THREE.BoxGeometry(114, 42, 2.2));
    const southWall = new THREE.Mesh(solidWallGeo, plasterMat);
    southWall.position.set(0, 11, 54);
    const eastWall = new THREE.Mesh(solidWallGeo, plasterMat);
    eastWall.rotation.y = -Math.PI / 2;
    eastWall.position.set(54, 11, 0);
    group.add(southWall, eastWall);

    const wainscotGeo = track(new THREE.BoxGeometry(112, 10, 2.4));
    const wSouth = new THREE.Mesh(wainscotGeo, wainscotMat);
    wSouth.position.set(0, -5.0, 53.6);
    const wEast = new THREE.Mesh(wainscotGeo, wainscotMat);
    wEast.rotation.y = -Math.PI / 2;
    wEast.position.set(53.6, -5.0, 0);
    group.add(wSouth, wEast);

    // Sur: Barra de café con cafetera espresso, vitrina de repostería, reloj y estantería
    const counterGeo = track(new THREE.BoxGeometry(32, 8.2, 6.2));
    const counter = new THREE.Mesh(counterGeo, wainscotMat);
    counter.position.set(0, floorY + 4.1, 47.5);
    const counterTopGeo = track(new THREE.BoxGeometry(33.2, 0.55, 6.9));
    const counterTop = new THREE.Mesh(counterTopGeo, tableMat);
    counterTop.position.set(0, floorY + 8.45, 47.5);
    const espressoGeo = track(new THREE.BoxGeometry(4.8, 3.6, 3.0));
    const espressoBody = new THREE.Mesh(espressoGeo, brassMat);
    espressoBody.position.set(-5, floorY + 10.5, 47.5);
    const chalkGeo = track(new THREE.PlaneGeometry(18, 9));
    const chalkMat = track(new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.85 }));
    const chalkboard = new THREE.Mesh(chalkGeo, chalkMat);
    chalkboard.position.set(0, 9.5, 52.7);
    chalkboard.rotation.y = Math.PI;
    group.add(counter, counterTop, espressoBody, chalkboard);

    // Vitrina de repostería con croissants y tarros sobre la barra
    const trayGeo = track(new THREE.CylinderGeometry(2.1, 2.0, 0.22, 18));
    const domeGeo = track(new THREE.SphereGeometry(1.9, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5));
    const domeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe6f2ff,
        roughness: 0.1,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
    );
    const croissantGeo = track(new THREE.TorusGeometry(0.45, 0.18, 8, 12, Math.PI * 1.15));
    const pastryMat = track(new THREE.MeshStandardMaterial({ color: 0xc98338, roughness: 0.72 }));
    const pastryGroup = new THREE.Group();
    pastryGroup.position.set(7.4, floorY + 8.72, 47.5);
    const pTray = new THREE.Mesh(trayGeo, tableMat);
    pTray.position.y = 0.11;
    const pDome = new THREE.Mesh(domeGeo, domeMat);
    pDome.position.y = 0.22;
    pastryGroup.add(pTray, pDome);
    [-0.7, 0.2, 0.9].forEach((cx, ci) => {
      const cr = new THREE.Mesh(croissantGeo, pastryMat);
      cr.rotation.x = Math.PI / 2;
      cr.rotation.z = ci * 0.8;
      cr.position.set(cx, 0.4, (ci % 2 === 0 ? 1 : -1) * 0.5);
      pastryGroup.add(cr);
    });
    group.add(pastryGroup);

    // Reloj vintage en pared Sur + Librería con libros en la esquina Sur-Este
    const clockTex = track(createCafeClockTexture(maxAnisotropy));
    const clockRimGeo = track(new THREE.CylinderGeometry(3.2, 3.2, 0.6, 24));
    const clockFaceGeo = track(new THREE.CircleGeometry(2.85, 24));
    const clockFaceMat = track(new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.42 }));
    const clockRim = new THREE.Mesh(clockRimGeo, brassMat);
    clockRim.rotation.x = Math.PI / 2;
    clockRim.position.set(-23, 12.6, 52.7);
    const clockFace = new THREE.Mesh(clockFaceGeo, clockFaceMat);
    clockFace.rotation.y = Math.PI;
    clockFace.position.set(-23, 12.6, 52.35);
    group.add(clockRim, clockFace);

    const cafeShelfGroup = new THREE.Group();
    cafeShelfGroup.position.set(27, floorY, 51.6);
    const shelfBoxGeo = track(new THREE.BoxGeometry(10, 14, 2.2));
    const shelfBack = new THREE.Mesh(shelfBoxGeo, wainscotMat);
    shelfBack.position.y = 7;
    cafeShelfGroup.add(shelfBack);
    const cafeBookGeo = track(new THREE.BoxGeometry(0.62, 1.8, 1.2));
    const cafeBookColors = [0x9e3528, 0x2c5c4a, 0xc7923a, 0x35537a, 0x6d3b5b];
    const cafeBookMats = cafeBookColors.map((hex) =>
      track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72 })),
    );
    for (let row = 0; row < 3; row++) {
      for (let b = 0; b < 8; b++) {
        const bk = new THREE.Mesh(cafeBookGeo, cafeBookMats[(row + b) % cafeBookMats.length]);
        bk.position.set(-3.5 + b * 0.96, 2.8 + row * 3.8, -0.55);
        bk.rotation.z = b === 7 ? 0.14 : 0;
        cafeShelfGroup.add(bk);
      }
    }
    group.add(cafeShelfGroup);

    // Este: Cuadros enmarcados y apliques cálidos de pared
    const artColors = [0xb45f40, 0x437085, 0xc79b4d];
    const artFrameGeo = track(new THREE.BoxGeometry(0.45, 10.2, 8.2));
    const artGeo = track(new THREE.PlaneGeometry(7.2, 9.2));
    artColors.forEach((hex, i) => {
      const f = new THREE.Mesh(artFrameGeo, frameMat);
      f.position.set(52.7, 9.0, -18 + i * 18);
      const cMat = track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.68 }));
      const canvasMesh = new THREE.Mesh(artGeo, cMat);
      canvasMesh.rotation.y = -Math.PI / 2;
      canvasMesh.position.set(52.4, 9.0, -18 + i * 18);
      group.add(f, canvasMesh);
    });

    const sconceArmGeo = track(new THREE.BoxGeometry(1.1, 0.25, 0.25));
    const sconceGlobeGeo = track(new THREE.SphereGeometry(0.62, 12, 10));
    const sconceGlobeMat = track(new THREE.MeshBasicMaterial({ color: 0xffe09c }));
    [-28, -9, 9, 28].forEach((sz) => {
      const arm = new THREE.Mesh(sconceArmGeo, brassMat);
      arm.position.set(52.4, 11.2, sz);
      const globe = new THREE.Mesh(sconceGlobeGeo, sconceGlobeMat);
      globe.position.set(51.8, 11.8, sz);
      group.add(arm, globe);
    });

    // Mesitas bistró secundarias con sillas, tazas y pilas de libros (fuera del tablero central)
    const bistroTopGeo = track(new THREE.CylinderGeometry(3.2, 3.2, 0.36, 18));
    const bistroPostGeo = track(new THREE.CylinderGeometry(0.42, 0.56, 4.8, 10));
    const bistroBaseGeo = track(new THREE.CylinderGeometry(1.8, 1.9, 0.28, 14));
    const bistroSeatGeo = track(new THREE.CylinderGeometry(1.2, 1.15, 0.26, 14));
    const bistroChairLegGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 2.9, 8));
    const bistroBackGeo = track(new THREE.BoxGeometry(1.9, 2.1, 0.22));
    const smallBookGeo = track(new THREE.BoxGeometry(1.1, 0.24, 1.45));
    const smallCupGeo = track(new THREE.CylinderGeometry(0.32, 0.24, 0.48, 10));
    const smallCupMat = track(new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.3 }));

    const addBistroChair = (cx: number, cz: number, ry: number) => {
      const cg = new THREE.Group();
      cg.position.set(cx, floorY, cz);
      cg.rotation.y = ry;
      const seat = new THREE.Mesh(bistroSeatGeo, walnutMat);
      seat.position.y = 2.9;
      const back = new THREE.Mesh(bistroBackGeo, walnutMat);
      back.position.set(0, 4.1, -1.05);
      cg.add(seat, back);
      [
        [-0.75, -0.75],
        [0.75, -0.75],
        [-0.75, 0.75],
        [0.75, 0.75],
      ].forEach(([lx, lz]) => {
        const lg = new THREE.Mesh(bistroChairLegGeo, frameMat);
        lg.position.set(lx, 1.45, lz);
        cg.add(lg);
      });
      group.add(cg);
    };

    [
      [36.5, -16.0],
      [36.5, 18.0],
      [-36.5, 24.0],
    ].forEach(([bx, bz], idx) => {
      const tg = new THREE.Group();
      tg.position.set(bx, floorY, bz);
      const top = new THREE.Mesh(bistroTopGeo, tableMat);
      top.position.y = 4.95;
      const post = new THREE.Mesh(bistroPostGeo, frameMat);
      post.position.y = 2.5;
      const base = new THREE.Mesh(bistroBaseGeo, frameMat);
      base.position.y = 0.14;
      const cup = new THREE.Mesh(smallCupGeo, smallCupMat);
      cup.position.set(-0.9, 5.36, 0.4);
      const book1 = new THREE.Mesh(smallBookGeo, cafeBookMats[idx % cafeBookMats.length]);
      book1.position.set(0.9, 5.25, -0.4);
      book1.rotation.y = 0.35;
      const book2 = new THREE.Mesh(smallBookGeo, cafeBookMats[(idx + 2) % cafeBookMats.length]);
      book2.position.set(0.86, 5.5, -0.35);
      book2.rotation.y = -0.15;
      tg.add(top, post, base, cup, book1, book2);
      group.add(tg);

      addBistroChair(bx - 4.2, bz, Math.PI / 2);
      addBistroChair(bx + 4.2, bz, -Math.PI / 2);
    });

    // Norte (-Z=-52) y Oeste (-X=-52): Ventanales sellados en las esquinas
    const sillGeo = track(new THREE.BoxGeometry(110, 7.6, 2.2));
    const northSill = new THREE.Mesh(sillGeo, wainscotMat);
    northSill.position.set(1, floorY + 3.8, -52);
    const westSill = new THREE.Mesh(sillGeo, wainscotMat);
    westSill.rotation.y = Math.PI / 2;
    westSill.position.set(-52, floorY + 3.8, 1);
    group.add(northSill, westSill);

    const mullionVGeo = track(new THREE.BoxGeometry(0.75, 34, 0.9));
    const mullionHGeo = track(new THREE.BoxGeometry(110, 0.75, 0.9));
    for (const pos of [-52, -32, -12, 12, 32, 52]) {
      const mn = new THREE.Mesh(mullionVGeo, frameMat);
      mn.position.set(pos, 14.5, -52);
      const mw = new THREE.Mesh(mullionVGeo, frameMat);
      mw.rotation.y = Math.PI / 2;
      mw.position.set(-52, 14.5, pos);
      group.add(mn, mw);
    }
    for (const my of [2, 13, 24]) {
      const hn = new THREE.Mesh(mullionHGeo, frameMat);
      hn.position.set(1, my, -52);
      const hw = new THREE.Mesh(mullionHGeo, frameMat);
      hw.rotation.y = Math.PI / 2;
      hw.position.set(-52, my, 1);
      group.add(hw, hn);
    }

    const glassGeo = track(new THREE.PlaneGeometry(110, 34));
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x8bb8e6,
        roughness: 0.12,
        transparent: true,
        opacity: isSoftwareGl ? 0.18 : 0.14,
        depthWrite: false,
      }),
    );
    const northGlass = new THREE.Mesh(glassGeo, glassMat);
    northGlass.position.set(1, 14.5, -52.2);
    const westGlass = new THREE.Mesh(glassGeo, glassMat);
    westGlass.rotation.y = Math.PI / 2;
    westGlass.position.set(-52.2, 14.5, 1);
    group.add(northGlass, westGlass);

    // Edificios lluviosos fuera de los ventanales
    const buildingMat = track(new THREE.MeshStandardMaterial({ color: 0x162236, roughness: 0.88 }));
    const litWinMat = track(new THREE.MeshBasicMaterial({ color: 0xffd27d }));
    const bldgGeo = track(new THREE.BoxGeometry(12, 36, 10));
    const litWinGeo = track(new THREE.PlaneGeometry(1.4, 1.8));
    const bldgPositions: [number, number][] = [
      [-45, -72],
      [-24, -76],
      [-3, -72],
      [18, -78],
      [38, -72],
      [-72, -36],
      [-76, -12],
      [-72, 14],
      [-75, 36],
    ];
    for (const [bx, bz] of bldgPositions) {
      const b = new THREE.Mesh(bldgGeo, buildingMat);
      b.position.set(bx, 6, bz);
      group.add(b);
      for (let w = 0; w < 3; w++) {
        const lw = new THREE.Mesh(litWinGeo, litWinMat);
        if (bz < -58) {
          lw.position.set(bx - 2.6 + w * 2.6, 5 + (w % 2) * 4.5, bz + 5.15);
        } else {
          lw.rotation.y = Math.PI / 2;
          lw.position.set(bx + 5.15, 5 + (w % 2) * 4.5, bz - 2.6 + w * 2.6);
        }
        group.add(lw);
      }
    }

    // Lluvia cayendo tras ambos ventanales
    const rainCount = 240;
    const dropGeo = track(new THREE.CylinderGeometry(0.028, 0.028, 1.9, 4));
    const dropMat = track(
      new THREE.MeshBasicMaterial({ color: 0xc2e2ff, transparent: true, opacity: 0.55 }),
    );
    const rainMesh = new THREE.InstancedMesh(dropGeo, dropMat, rainCount);
    rainMesh.frustumCulled = false;
    const rainData = Array.from({ length: rainCount }, (_, i) => {
      const isNorth = i % 2 === 0;
      return {
        isNorth,
        x: isNorth ? (Math.random() - 0.5) * 96 : -54.5 - Math.random() * 10,
        y: -2 + Math.random() * 30,
        z: isNorth ? -54.5 - Math.random() * 10 : (Math.random() - 0.5) * 96,
        speed: 21 + Math.random() * 10,
      };
    });
    group.add(rainMesh);

    // Lámparas colgantes Edison (DoubleSide en pantalla abierta + elevadas a y = 16.5)
    const cordGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 15.5, 6));
    const shadeGeo = track(new THREE.ConeGeometry(1.3, 1.2, 16, 1, true));
    const shadeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xdca74d,
        metalness: 0.85,
        roughness: 0.25,
        side: THREE.DoubleSide,
      }),
    );
    const bulbGeo = track(new THREE.SphereGeometry(0.34, 10, 10));
    const bulbMat = track(new THREE.MeshBasicMaterial({ color: 0xffd58c }));
    const pendants: { pivot: THREE.Group; phase: number }[] = [];
    [
      [-23, -23],
      [23, -23],
      [-23, 23],
      [23, 23],
    ].forEach(([px, pz], idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(px, 32, pz);
      const cord = new THREE.Mesh(cordGeo, frameMat);
      cord.position.y = -7.75;
      const shade = new THREE.Mesh(shadeGeo, shadeMat);
      shade.position.y = -15.5;
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.y = -15.9;
      pivot.add(cord, shade, bulb);
      group.add(pivot);
      pendants.push({ pivot, phase: idx * 1.4 });
    });

    // Plantas de interior en macetas apoyadas en floorY
    const potMat = track(new THREE.MeshStandardMaterial({ color: 0xa45b3d, roughness: 0.76 }));
    const leafMat = track(
      new THREE.MeshStandardMaterial({ color: 0x357842, roughness: 0.54, side: THREE.DoubleSide }),
    );
    const potGeo = track(new THREE.CylinderGeometry(1.6, 1.1, 2.6, 14));
    const leafGeo = track(new THREE.PlaneGeometry(1.8, 3.0));
    const plantGroups: { g: THREE.Group; phase: number }[] = [];
    [
      [42, -40],
      [42, 40],
      [-40, 40],
    ].forEach(([px, pz], idx) => {
      const pg = new THREE.Group();
      pg.position.set(px, floorY, pz);
      const pot = new THREE.Mesh(potGeo, potMat);
      pot.position.y = 1.3;
      pg.add(pot);
      for (let l = 0; l < 6; l++) {
        const a = (l / 6) * Math.PI * 2;
        const lf = new THREE.Mesh(leafGeo, leafMat);
        lf.position.set(Math.cos(a) * 1.0, 3.8 + (l % 2) * 0.9, Math.sin(a) * 1.0);
        lf.rotation.set(0.45, -a, 0.25);
        pg.add(lf);
      }
      group.add(pg);
      plantGroups.push({ g: pg, phase: idx * 1.8 });
    });

    // Tazas de café humeantes apoyadas en las esquinas de la mesa
    const mug1Pos = { x: -16.2, z: 11.4 };
    const mug2Pos = { x: 16.2, z: -11.4 };
    const porcelainMat = track(
      new THREE.MeshPhysicalMaterial({ color: 0xf7f2ea, roughness: 0.16, clearcoat: 0.85 }),
    );
    const saucerGeo = track(new THREE.CylinderGeometry(1.45, 0.9, 0.18, 28));
    const cupPts = [
      new THREE.Vector2(0, 0.18),
      new THREE.Vector2(0.65, 0.18),
      new THREE.Vector2(0.95, 1.25),
      new THREE.Vector2(0.87, 1.28),
      new THREE.Vector2(0.6, 0.28),
      new THREE.Vector2(0, 0.28),
    ];
    const cupGeo = track(new THREE.LatheGeometry(cupPts, 28));
    const handleGeo = track(new THREE.TorusGeometry(0.32, 0.075, 10, 20, Math.PI * 1.15));
    const espressoCircleGeo = track(new THREE.CircleGeometry(0.83, 24));
    const espressoMat = track(new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.22 }));

    [mug1Pos, mug2Pos].forEach((pos, idx) => {
      const cg = new THREE.Group();
      cg.position.set(pos.x, TABLE_TOP_Y, pos.z);
      cg.rotation.y = idx === 0 ? 0.35 : -2.4;
      const saucer = new THREE.Mesh(saucerGeo, porcelainMat);
      saucer.position.y = 0.09;
      saucer.castShadow = true;
      const cup = new THREE.Mesh(cupGeo, porcelainMat);
      cup.castShadow = true;
      const handle = new THREE.Mesh(handleGeo, porcelainMat);
      handle.position.set(0.88, 0.82, 0);
      handle.rotation.z = -Math.PI / 2;
      const espresso = new THREE.Mesh(espressoCircleGeo, espressoMat);
      espresso.rotation.x = -Math.PI / 2;
      espresso.position.y = 1.14;
      cg.add(saucer, cup, handle, espresso);
      group.add(cg);
    });

    // Vapor animado emergiendo de ambas tazas
    const steamCount = 56;
    const steamPos = new Float32Array(steamCount * 3);
    for (let i = 0; i < steamCount; i++) {
      const src = i % 2 === 0 ? mug1Pos : mug2Pos;
      steamPos[i * 3] = src.x + (Math.random() - 0.5) * 0.6;
      steamPos[i * 3 + 1] = TABLE_TOP_Y + 1.3 + Math.random() * 3.0;
      steamPos[i * 3 + 2] = src.z + (Math.random() - 0.5) * 0.6;
    }
    const steamGeo = track(new THREE.BufferGeometry());
    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
    const steamMat = track(
      new THREE.PointsMaterial({
        color: 0xf4eee6,
        size: 0.7,
        map: bokehTex,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    group.add(new THREE.Points(steamGeo, steamMat));

    // Gotas sobre los cristales (clamp estricto por encima del alféizar y >= -2.0)
    const glassDropCount = 72;
    const glassDropGeo = track(new THREE.CapsuleGeometry(0.05, 0.36, 4, 6));
    const glassDropMat = track(
      new THREE.MeshBasicMaterial({ color: 0xd4ebff, transparent: true, opacity: 0.62 }),
    );
    const glassDropsMesh = new THREE.InstancedMesh(glassDropGeo, glassDropMat, glassDropCount);
    glassDropsMesh.frustumCulled = false;
    const glassDropData = Array.from({ length: glassDropCount }, (_, i) => {
      const isNorth = i % 2 === 0;
      return {
        isNorth,
        posAlong: (Math.random() - 0.5) * 92,
        y: -1.8 + Math.random() * 26,
        speed: 1.5 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
      };
    });
    group.add(glassDropsMesh);

    // Motas cálidas flotando 360°
    const moteCount = 150;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 86;
      motePos[i * 3 + 1] = -2 + Math.random() * 18;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 86;
    }
    const moteGeo = track(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = track(
      new THREE.PointsMaterial({
        color: 0xffe0ad,
        size: 0.28,
        map: bokehTex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    group.add(new THREE.Points(moteGeo, moteMat));

    const cafeLamp = new THREE.PointLight(0xffbe7a, 82, 85, 1.2);
    cafeLamp.position.set(0, 16, 2);
    const cafeBackLight = new THREE.PointLight(0xffbe7a, 46, 72, 1.25);
    cafeBackLight.position.set(28, 12, 28);
    group.add(cafeLamp, cafeBackLight);

    const dummy = new THREE.Object3D();
    updaters.push((elapsed, delta) => {
      for (let i = 0; i < rainCount; i++) {
        const d = rainData[i];
        d.y -= d.speed * delta;
        if (d.isNorth) d.x -= 2.2 * delta;
        else d.z -= 2.2 * delta;
        if (d.y < -2.2) {
          d.y = 26;
          if (d.isNorth) d.x = (Math.random() - 0.5) * 96;
          else d.z = (Math.random() - 0.5) * 96;
        }
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.set(0, 0, -0.14);
        dummy.updateMatrix();
        rainMesh.setMatrixAt(i, dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < glassDropCount; i++) {
        const g = glassDropData[i];
        const stutter = 0.65 + 0.55 * Math.sin(elapsed * 4.5 + g.phase);
        g.y -= g.speed * Math.max(0.15, stutter) * delta;
        if (g.y < -1.8) {
          g.y = 24.5;
          g.posAlong = (Math.random() - 0.5) * 92;
        }
        const wobble = Math.sin(elapsed * 2.5 + g.phase + g.y) * 0.08;
        if (g.isNorth) {
          dummy.position.set(g.posAlong + wobble, g.y, -51.7);
          dummy.rotation.set(0, 0, 0);
        } else {
          dummy.position.set(-51.7, g.y, g.posAlong + wobble);
          dummy.rotation.set(0, Math.PI / 2, 0);
        }
        dummy.updateMatrix();
        glassDropsMesh.setMatrixAt(i, dummy.matrix);
      }
      glassDropsMesh.instanceMatrix.needsUpdate = true;

      for (const p of pendants) {
        p.pivot.rotation.z = Math.sin(elapsed * 0.8 + p.phase) * 0.036;
      }
      for (const pl of plantGroups) {
        pl.g.rotation.z = Math.sin(elapsed * 1.1 + pl.phase) * 0.028;
      }

      const lampPulse = 1 + Math.sin(elapsed * 2.6) * 0.05 + pulseEnergy * 0.65;
      cafeLamp.intensity = 82 * lampPulse;
      bulbMat.color.setHex(pulseEnergy > 0.25 ? 0xffe8b0 : 0xffd58c);

      const sAttr = steamGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < steamCount; i++) {
        const src = i % 2 === 0 ? mug1Pos : mug2Pos;
        let y = sAttr.getY(i) + delta * 0.78;
        if (y > TABLE_TOP_Y + 4.8) y = TABLE_TOP_Y + 1.25;
        const hNorm = (y - (TABLE_TOP_Y + 1.25)) / 3.55;
        sAttr.setXYZ(
          i,
          src.x + Math.sin(elapsed * 2.1 + i * 0.7) * (0.24 + hNorm * 0.44),
          y,
          src.z + Math.cos(elapsed * 1.7 + i * 0.9) * (0.22 + hNorm * 0.38),
        );
      }
      sAttr.needsUpdate = true;

      const mAttr = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const y = mAttr.getY(i) + Math.sin(elapsed * 0.65 + i) * delta * 0.24;
        const x = mAttr.getX(i) + Math.cos(elapsed * 0.55 + i) * delta * 0.18;
        mAttr.setXY(i, x, y);
      }
      mAttr.needsUpdate = true;
    });
  } else {
    // =========================================================================
    // 3. JARDÍN ZEN / TERRAZA AL ATARDECER 360° (Mesa con patas, islotes y vistas limpias)
    // =========================================================================
    const terraceTopY = -7.7;
    const cedarTex = track(createWoodTexture('#7c4d2b', '#4d2b14', 7, maxAnisotropy));
    const skyTex = track(createSunsetSkyTexture());
    const glowTex = track(createSoftGlowTexture());

    // Cúpula panorámica 360°
    const skyGeo = track(new THREE.SphereGeometry(185, 36, 24));
    const skyMat = track(
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    group.add(new THREE.Mesh(skyGeo, skyMat));

    // Mesa de cedro (42x42) sólidamente apoyada sobre la terraza con 4 patas y travesaños
    const tableGeo = track(new THREE.BoxGeometry(42, 1.25, 42));
    const tableMat = track(
      new THREE.MeshStandardMaterial({
        map: cedarTex,
        roughness: 0.56,
        metalness: 0.04,
      }),
    );
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.y = TABLE_TOP_Y - 0.625;
    table.receiveShadow = true;
    group.add(table);

    const cedarDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x4b2a14, roughness: 0.72 }));
    const gardenLegH = TABLE_TOP_Y - 1.25 - terraceTopY; // 5.8 exactos hasta terraceTopY
    const gardenLegGeo = track(new THREE.BoxGeometry(2.1, gardenLegH, 2.1));
    [
      [-17.2, -17.2],
      [17.2, -17.2],
      [-17.2, 17.2],
      [17.2, 17.2],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(gardenLegGeo, cedarDarkMat);
      leg.position.set(lx, terraceTopY + gardenLegH / 2, lz);
      group.add(leg);
    });

    // Terraza circular de piedra (top en -7.7)
    const terraceGeo = track(new THREE.CylinderGeometry(26, 27.5, 1.8, 48));
    const terraceMat = track(new THREE.MeshStandardMaterial({ color: 0x4f443d, roughness: 0.86 }));
    const terrace = new THREE.Mesh(terraceGeo, terraceMat);
    terrace.position.y = terraceTopY - 0.9;
    group.add(terrace);

    // Suelo base continuo hasta las montañas (evita huecos oscuros hacia el horizonte)
    const valleyFloorGeo = track(new THREE.CircleGeometry(155, 48));
    const valleyFloorMat = track(
      new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.94 }),
    );
    const valleyFloor = new THREE.Mesh(valleyFloorGeo, valleyFloorMat);
    valleyFloor.rotation.x = -Math.PI / 2;
    valleyFloor.position.y = -9.45;
    group.add(valleyFloor);

    // Orilla exterior ajardinada rodeando el estanque (r = 56..125)
    const bankGeo = track(new THREE.RingGeometry(56, 125, 64));
    const bankMat = track(new THREE.MeshStandardMaterial({ color: 0x354736, roughness: 0.92 }));
    const bank = new THREE.Mesh(bankGeo, bankMat);
    bank.rotation.x = -Math.PI / 2;
    bank.position.y = -9.05;
    group.add(bank);

    // Estanque Koi rodeando la terraza (y = -9.15, separado de suelos y nenúfares)
    const pondGeo = track(new THREE.RingGeometry(25.5, 58, 64));
    const pondMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x2b4d66,
        roughness: 0.16,
        metalness: 0.18,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
      }),
    );
    const pond = new THREE.Mesh(pondGeo, pondMat);
    pond.rotation.x = -Math.PI / 2;
    pond.position.y = -9.15;
    group.add(pond);

    // Montañas lejanas en 360° alrededor del horizonte
    const mtnMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2740, roughness: 0.94 }));
    const mtnGeo = track(new THREE.ConeGeometry(28, 32, 7));
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const dist = 86 + (i % 3) * 10;
      const m = new THREE.Mesh(mtnGeo, mtnMat);
      m.position.set(Math.cos(a) * dist, 1.5, Math.sin(a) * dist);
      m.scale.set(1.15 + (i % 3) * 0.35, 0.72 + (i % 4) * 0.25, 1.15);
      m.rotation.y = a;
      group.add(m);
    }

    // Peces Koi nadando en círculo
    const koiGeo = track(new THREE.CapsuleGeometry(0.32, 1.2, 4, 8));
    const koiOrangeMat = track(new THREE.MeshBasicMaterial({ color: 0xff7b36 }));
    const koiWhiteMat = track(new THREE.MeshBasicMaterial({ color: 0xf7efe4 }));
    const koiList: { mesh: THREE.Mesh; radius: number; speed: number; phase: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const k = new THREE.Mesh(koiGeo, i % 2 === 0 ? koiOrangeMat : koiWhiteMat);
      k.rotation.x = Math.PI / 2;
      group.add(k);
      koiList.push({
        mesh: k,
        radius: 30 + (i % 3) * 4.2,
        speed: (i % 2 === 0 ? 1 : -1) * (0.14 + (i % 4) * 0.03),
        phase: (i / 8) * Math.PI * 2,
      });
    }

    // Nenúfares flotantes (y = -8.98)
    const padGeo = track(new THREE.CircleGeometry(1.3, 14, 0, Math.PI * 1.85));
    const padMat = track(new THREE.MeshStandardMaterial({ color: 0x3e7539, roughness: 0.58 }));
    const lilyPads: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      const r = 29 + (i % 4) * 4;
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = a;
      pad.position.set(Math.cos(a) * r, -8.98, Math.sin(a) * r);
      group.add(pad);
      lilyPads.push({ mesh: pad, baseY: -8.98, phase: i * 0.9 });
    }

    // 4 Linternas japonesas de piedra apoyadas en las esquinas de la mesa
    const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x7a756e, roughness: 0.88 }));
    const lGlowMat = track(new THREE.MeshBasicMaterial({ color: 0xffcf70 }));
    const lBaseGeo = track(new THREE.CylinderGeometry(0.95, 1.15, 0.45, 6));
    const lPostGeo = track(new THREE.CylinderGeometry(0.42, 0.52, 1.5, 8));
    const lBoxGeo = track(new THREE.BoxGeometry(1.1, 0.9, 1.1));
    const lGlowGeo = track(new THREE.BoxGeometry(0.75, 0.65, 0.75));
    const lRoofGeo = track(new THREE.ConeGeometry(1.35, 0.85, 6));
    const lanternLights: THREE.PointLight[] = [];
    [
      [18.5, -18.5],
      [-18.5, -18.5],
      [18.5, 18.5],
      [-18.5, 18.5],
    ].forEach(([lx, lz], idx) => {
      const lg = new THREE.Group();
      lg.position.set(lx, TABLE_TOP_Y, lz);
      const b = new THREE.Mesh(lBaseGeo, stoneMat);
      b.position.y = 0.22;
      const p = new THREE.Mesh(lPostGeo, stoneMat);
      p.position.y = 1.2;
      const bx = new THREE.Mesh(lBoxGeo, stoneMat);
      bx.position.y = 2.3;
      const gl = new THREE.Mesh(lGlowGeo, lGlowMat);
      gl.position.y = 2.3;
      const rf = new THREE.Mesh(lRoofGeo, stoneMat);
      rf.position.y = 3.15;
      lg.add(b, p, bx, gl, rf);
      if (idx % 2 === 0) {
        const lt = new THREE.PointLight(0xffaa44, 28, 36, 1.3);
        lt.position.y = 2.4;
        lg.add(lt);
        lanternLights.push(lt);
      }
      group.add(lg);
    });

    // Ondas expansivas y flores de loto sobre el estanque (y = -9.06)
    const rippleGeo = track(new THREE.RingGeometry(0.7, 0.92, 28));
    const pondRipples: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.35;
      const r = 30.5 + (i % 3) * 4.2;
      const rMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xbde6ff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
        }),
      );
      const rMesh = new THREE.Mesh(rippleGeo, rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(Math.cos(a) * r, -9.06, Math.sin(a) * r);
      group.add(rMesh);
      pondRipples.push({ mesh: rMesh, mat: rMat, phase: i * 0.45 });
    }

    const lotusGeo = track(new THREE.ConeGeometry(0.45, 0.38, 7));
    const lotusMat = track(new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.52 }));
    const lotusInst = new THREE.InstancedMesh(lotusGeo, lotusMat, 8);
    const zenDummy = new THREE.Object3D();
    for (let i = 0; i < 8; i++) {
      const lp = lilyPads[i * 2].mesh;
      zenDummy.position.set(lp.position.x, -8.84, lp.position.z);
      zenDummy.rotation.set(Math.PI, i * 0.8, 0);
      zenDummy.scale.setScalar(1);
      zenDummy.updateMatrix();
      lotusInst.setMatrixAt(i, zenDummy.matrix);
    }
    lotusInst.instanceMatrix.needsUpdate = true;
    group.add(lotusInst);

    // Puente japonés arqueado sobre el estanque + Puerta Torii tradicional en la orilla
    const bridgeAngle = Math.PI * 0.14;
    const bridgeGroup = new THREE.Group();
    bridgeGroup.rotation.y = -bridgeAngle;
    const plankGeo = track(new THREE.BoxGeometry(1.15, 0.34, 6.2));
    const railPostGeo = track(new THREE.BoxGeometry(0.32, 2.4, 0.32));
    const bridgeRedMat = track(new THREE.MeshStandardMaterial({ color: 0x9b2c2c, roughness: 0.65 }));
    for (let s = 0; s < 22; s++) {
      const t = s / 21;
      const r = 25.4 + t * 32.2;
      const archY = -7.65 + Math.sin(t * Math.PI) * 3.1 - t * 1.15;
      const plank = new THREE.Mesh(plankGeo, cedarDarkMat);
      plank.position.set(r, archY, 0);
      plank.rotation.z = Math.cos(t * Math.PI) * 0.18;
      bridgeGroup.add(plank);
      if (s % 5 === 0 || s === 21) {
        [-2.85, 2.85].forEach((oz) => {
          const post = new THREE.Mesh(railPostGeo, bridgeRedMat);
          post.position.set(r, archY + 1.25, oz);
          bridgeGroup.add(post);
        });
      }
    }
    group.add(bridgeGroup);

    const toriiDist = 63.5;
    const toriiGroup = new THREE.Group();
    toriiGroup.position.set(
      Math.cos(bridgeAngle) * toriiDist,
      -9.05,
      Math.sin(bridgeAngle) * toriiDist,
    );
    toriiGroup.rotation.y = -bridgeAngle + Math.PI / 2;
    const toriiPillarGeo = track(new THREE.CylinderGeometry(0.62, 0.78, 13.5, 12));
    const toriiBeamTopGeo = track(new THREE.BoxGeometry(13.8, 1.05, 1.4));
    const toriiBeamSubGeo = track(new THREE.BoxGeometry(10.6, 0.72, 0.95));
    const toriiBaseGeo = track(new THREE.BoxGeometry(2.0, 1.1, 2.0));
    [-3.6, 3.6].forEach((tx) => {
      const base = new THREE.Mesh(toriiBaseGeo, stoneMat);
      base.position.set(tx, 0.55, 0);
      const pil = new THREE.Mesh(toriiPillarGeo, bridgeRedMat);
      pil.position.set(tx, 6.75, 0);
      toriiGroup.add(base, pil);
    });
    const tTop = new THREE.Mesh(toriiBeamTopGeo, bridgeRedMat);
    tTop.position.set(0, 13.4, 0);
    const tSub = new THREE.Mesh(toriiBeamSubGeo, cedarDarkMat);
    tSub.position.set(0, 11.1, 0);
    toriiGroup.add(tTop, tSub);
    group.add(toriiGroup);

    // Pagoda tallada de piedra y fuente Tsukubai sobre islotes entre los cerezos
    const pagodaIsletGeo = track(new THREE.CylinderGeometry(4.4, 5.4, 1.4, 14));
    const mossMat = track(new THREE.MeshStandardMaterial({ color: 0x45583a, roughness: 0.9 }));
    const pagAng = -Math.PI * 0.56;
    const pagX = Math.cos(pagAng) * 38;
    const pagZ = Math.sin(pagAng) * 38;
    const pagIslet = new THREE.Mesh(pagodaIsletGeo, mossMat);
    pagIslet.position.set(pagX, -8.85, pagZ);
    group.add(pagIslet);

    const pagGroup = new THREE.Group();
    pagGroup.position.set(pagX, -8.15, pagZ);
    const pagBase = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 1.2, 4.2)), stoneMat);
    pagBase.position.y = 0.6;
    pagGroup.add(pagBase);
    for (let tier = 0; tier < 3; tier++) {
      const s = 1 - tier * 0.22;
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(2.4 * s, 1.8, 2.4 * s)), stoneMat);
      body.position.y = 2.1 + tier * 2.55;
      const roof = new THREE.Mesh(track(new THREE.ConeGeometry(2.7 * s, 0.95, 4)), stoneMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 3.35 + tier * 2.55;
      pagGroup.add(body, roof);
    }
    const pagSpire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.28, 1.8, 8)), stoneMat);
    pagSpire.position.y = 9.5;
    pagGroup.add(pagSpire);
    group.add(pagGroup);

    // Muelle de madera con cojines, tetera zen y farol Andon en la orilla Oeste-Sur
    const dockAng = Math.PI * 0.86;
    const dockGroup = new THREE.Group();
    dockGroup.rotation.y = -dockAng;
    const dockDeck = new THREE.Mesh(track(new THREE.BoxGeometry(9.2, 0.55, 8.6)), cedarDarkMat);
    dockDeck.position.set(29.8, -7.85, 0);
    const cushionMat = track(new THREE.MeshStandardMaterial({ color: 0x9b3b3b, roughness: 0.85 }));
    const cushionGeo = track(new THREE.BoxGeometry(2.1, 0.36, 2.1));
    [-1.9, 1.9].forEach((cz) => {
      const cush = new THREE.Mesh(cushionGeo, cushionMat);
      cush.position.set(30.2, -7.4, cz);
      dockGroup.add(cush);
    });
    const teaTable = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.85, 2.8)), tableMat);
    teaTable.position.set(30.2, -7.15, 0);
    const teapot = new THREE.Mesh(track(new THREE.SphereGeometry(0.45, 12, 10)), stoneMat);
    teapot.position.set(30.1, -6.45, 0);
    const andonFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 2.4, 1.1)), lGlowMat);
    andonFrame.position.set(32.8, -6.4, -2.9);
    dockGroup.add(dockDeck, teaTable, teapot, andonFrame);
    group.add(dockGroup);

    // Rocas zen instanciadas rodeando terraza, islotes y orilla del estanque
    const rockGeo = track(new THREE.DodecahedronGeometry(1.0, 1));
    const rockMat = track(new THREE.MeshStandardMaterial({ color: 0x5c5852, roughness: 0.92 }));
    const rockCount = 38;
    const rocksInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2 + 0.12;
      const onOuter = i % 2 === 0;
      const r = onOuter ? 56.5 + (i % 4) * 1.4 : 26.2 + (i % 3) * 0.6;
      zenDummy.position.set(Math.cos(a) * r, onOuter ? -8.6 : -7.95, Math.sin(a) * r);
      const sx = 0.8 + ((i * 7) % 5) * 0.34;
      const sy = 0.55 + ((i * 3) % 4) * 0.24;
      const sz = 0.75 + ((i * 5) % 5) * 0.3;
      zenDummy.scale.set(sx, sy, sz);
      zenDummy.rotation.set((i % 3) * 0.3, a, (i % 2) * 0.2);
      zenDummy.updateMatrix();
      rocksInst.setMatrixAt(i, zenDummy.matrix);
    }
    rocksInst.instanceMatrix.needsUpdate = true;
    group.add(rocksInst);

    // Árboles de Cerezo enraizados sobre islotes de piedra y musgo (cero árboles flotando en agua)
    const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x4e3125, roughness: 0.88 }));
    const blossomMat = track(new THREE.MeshStandardMaterial({ color: 0xf7a8be, roughness: 0.7 }));
    const isletMat = track(new THREE.MeshStandardMaterial({ color: 0x45583a, roughness: 0.9 }));
    const isletGeo = track(new THREE.CylinderGeometry(4.2, 5.4, 1.4, 14));
    const trunkGeo = track(new THREE.CylinderGeometry(0.65, 1.25, 14, 8));
    const canopyGeo = track(new THREE.IcosahedronGeometry(4.6, 1));
    const sakuraTrees: { g: THREE.Group; phase: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const dist = 46 + (i % 2) * 5;
      const gx = Math.cos(a) * dist;
      const gz = Math.sin(a) * dist;

      const islet = new THREE.Mesh(isletGeo, isletMat);
      islet.position.set(gx, -8.85, gz);
      group.add(islet);

      const tg = new THREE.Group();
      tg.position.set(gx, -8.25, gz);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 7;
      trunk.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
      const c1 = new THREE.Mesh(canopyGeo, blossomMat);
      c1.position.set(0, 14.5, 0);
      c1.scale.set(1.25, 0.72, 1.15);
      const c2 = new THREE.Mesh(canopyGeo, blossomMat);
      c2.position.set(2.8, 13.0, 1.2);
      c2.scale.set(0.85, 0.62, 0.85);
      const c3 = new THREE.Mesh(canopyGeo, blossomMat);
      c3.position.set(-2.5, 13.5, -1.0);
      c3.scale.set(0.9, 0.65, 0.9);
      tg.add(trunk, c1, c2, c3);
      group.add(tg);
      sakuraTrees.push({ g: tg, phase: i * 1.1 });
    }

    // Bosquecillos de bambú en las 4 diagonales (fuera de las 4 líneas de cámara cardinales)
    const bambooMat = track(new THREE.MeshStandardMaterial({ color: 0x4b7035, roughness: 0.55 }));
    const leafMat = track(
      new THREE.MeshStandardMaterial({ color: 0x5c8c3e, roughness: 0.6, side: THREE.DoubleSide }),
    );
    const stalkGeo = track(new THREE.CylinderGeometry(0.22, 0.28, 15.5, 8));
    const leafGeo = track(new THREE.PlaneGeometry(1.5, 0.42));
    const planterGeo = track(new THREE.CylinderGeometry(2.1, 2.4, 1.2, 12));
    const bambooStalks: { group: THREE.Group; phase: number }[] = [];

    const diagAngles = [
      Math.PI * 0.25,
      Math.PI * 0.75,
      Math.PI * 1.25,
      Math.PI * 1.75,
    ];
    diagAngles.forEach((baseA, dIdx) => {
      const px = Math.cos(baseA) * 25.0;
      const pz = Math.sin(baseA) * 25.0;
      const planter = new THREE.Mesh(planterGeo, stoneMat);
      planter.position.set(px, terraceTopY + 0.45, pz);
      group.add(planter);

      for (let s = 0; s < 3; s++) {
        const offA = baseA + (s - 1) * 0.08;
        const r = 24.7 + (s % 2) * 0.6;
        const bg = new THREE.Group();
        bg.position.set(Math.cos(offA) * r, terraceTopY + 0.9, Math.sin(offA) * r);
        const stalk = new THREE.Mesh(stalkGeo, bambooMat);
        stalk.position.y = 7.75;
        bg.add(stalk);
        for (let l = 0; l < 4; l++) {
          const lf = new THREE.Mesh(leafGeo, leafMat);
          lf.position.set((l % 2 === 0 ? 1 : -1) * 0.65, 7 + l * 1.7, 0);
          lf.rotation.set(0.3, l * 1.1, l % 2 === 0 ? -0.4 : 0.4);
          bg.add(lf);
        }
        group.add(bg);
        bambooStalks.push({ group: bg, phase: dIdx * 1.4 + s * 0.7 });
      }
    });

    // Pétalos de cerezo flotando en 360°
    const petalCount = 180;
    const petalGeo = track(new THREE.PlaneGeometry(0.36, 0.24));
    const petalMat = track(
      new THREE.MeshStandardMaterial({ color: 0xfbb6c8, roughness: 0.62, side: THREE.DoubleSide }),
    );
    const petals = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
    petals.frustumCulled = false;
    const petalData = Array.from({ length: petalCount }, () => ({
      x: (Math.random() - 0.5) * 64,
      y: Math.random() * 18,
      z: (Math.random() - 0.5) * 64,
      speed: 0.65 + Math.random() * 0.72,
      phase: Math.random() * Math.PI * 2,
    }));
    group.add(petals);

    // Luciérnagas doradas en 360°
    const fireflyCount = 110;
    const fireflyPos = new Float32Array(fireflyCount * 3);
    const fireflySeeds = Array.from({ length: fireflyCount }, () => ({
      x: (Math.random() - 0.5) * 60,
      y: 0.4 + Math.random() * 9.5,
      z: (Math.random() - 0.5) * 60,
      phase: Math.random() * Math.PI * 2,
    }));
    const fireflyGeo = track(new THREE.BufferGeometry());
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
    const fireflyMat = track(
      new THREE.PointsMaterial({
        color: 0xffe484,
        size: 0.48,
        map: glowTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    group.add(new THREE.Points(fireflyGeo, fireflyMat));

    const dummy = new THREE.Object3D();
    updaters.push((elapsed, delta) => {
      for (const b of bambooStalks) {
        b.group.rotation.z = Math.sin(elapsed * 1.15 + b.phase) * 0.04;
        b.group.rotation.x = Math.cos(elapsed * 0.85 + b.phase) * 0.025;
      }
      for (const tr of sakuraTrees) {
        tr.g.rotation.z = Math.sin(elapsed * 0.7 + tr.phase) * 0.022;
      }
      for (const k of koiList) {
        const a = elapsed * k.speed + k.phase;
        k.mesh.position.set(Math.cos(a) * k.radius, -9.04, Math.sin(a) * k.radius);
        k.mesh.rotation.z = -a;
      }
      for (const lp of lilyPads) {
        lp.mesh.position.y = lp.baseY + Math.sin(elapsed * 1.6 + lp.phase) * 0.05;
      }
      for (const rp of pondRipples) {
        const cycle = (elapsed * 0.48 + rp.phase) % 1;
        rp.mesh.scale.setScalar(0.8 + cycle * 2.9);
        rp.mat.opacity = (1 - cycle) * 0.42;
      }

      const lanternIntensity = 28 * (1 + Math.sin(elapsed * 2.2) * 0.08 + pulseEnergy * 0.8);
      for (const lt of lanternLights) {
        lt.intensity = lanternIntensity;
      }

      for (let i = 0; i < petalCount; i++) {
        const p = petalData[i];
        p.y -= p.speed * delta;
        p.x += Math.sin(elapsed * 1.3 + p.phase) * delta * (0.95 + pulseEnergy * 0.6);
        p.z += Math.cos(elapsed * 0.9 + p.phase) * delta * 0.55;
        if (p.y < TABLE_TOP_Y + 0.25) {
          p.y = 18;
          p.x = (Math.random() - 0.5) * 64;
          p.z = (Math.random() - 0.5) * 64;
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(
          elapsed * 1.5 + p.phase,
          elapsed * 1.1 + p.phase,
          Math.sin(elapsed + p.phase),
        );
        dummy.updateMatrix();
        petals.setMatrixAt(i, dummy.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;

      const fAttr = fireflyGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fireflyCount; i++) {
        const f = fireflySeeds[i];
        fAttr.setXYZ(
          i,
          f.x + Math.sin(elapsed * 0.85 + f.phase) * 1.35,
          f.y + Math.sin(elapsed * 1.5 + f.phase * 1.7) * 0.72,
          f.z + Math.cos(elapsed * 0.78 + f.phase) * 1.35,
        );
      }
      fAttr.needsUpdate = true;
    });
  }

  return {
    group,
    triggerPulse: (kind) => {
      const target =
        kind === 'capture' || kind === 'goal' ? 1.0 : kind === 'six' ? 0.82 : 0.55;
      pulseEnergy = Math.max(pulseEnergy, target);
    },
    update: (elapsed, delta) => {
      if (pulseEnergy > 0.001) {
        pulseEnergy = THREE.MathUtils.damp(pulseEnergy, 0, 2.4, delta);
      } else {
        pulseEnergy = 0;
      }
      for (const u of updaters) u(elapsed, delta);
    },
    applyLighting: (scene, keyLight, hemiLight, rimLight) => {
      if (envId === 'tavern') {
        scene.background = new THREE.Color(0x1f140d);
        scene.fog = new THREE.FogExp2(0x1f140d, 0.0052);
        keyLight.color.setHex(0xffd299);
        keyLight.intensity = 2.15;
        hemiLight.color.setHex(0xffdfba);
        hemiLight.groundColor.setHex(0x3c271a);
        hemiLight.intensity = 1.05;
        rimLight.color.setHex(0x88aae0);
        rimLight.intensity = 0.88;
      } else if (envId === 'cafe') {
        scene.background = new THREE.Color(0x182538);
        scene.fog = new THREE.FogExp2(0x182538, 0.0052);
        keyLight.color.setHex(0xffe1be);
        keyLight.intensity = 2.08;
        hemiLight.color.setHex(0xa8cff5);
        hemiLight.groundColor.setHex(0x4d3526);
        hemiLight.intensity = 1.04;
        rimLight.color.setHex(0x8bc4ff);
        rimLight.intensity = 0.96;
      } else {
        scene.background = new THREE.Color(0x3e2537);
        scene.fog = new THREE.FogExp2(0x4b2a3c, 0.0044);
        keyLight.color.setHex(0xffc07a);
        keyLight.intensity = 2.15;
        hemiLight.color.setHex(0xffccc0);
        hemiLight.groundColor.setHex(0x3c2938);
        hemiLight.intensity = 1.08;
        rimLight.color.setHex(0xd6a4fa);
        rimLight.intensity = 0.88;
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
