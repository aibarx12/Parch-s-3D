import * as THREE from 'three';
import { CupStyleId, PLAYER_COLORS_META, PlayerColor } from './types';

export interface DiceCupRig {
  group: THREE.Group;
  setPlayerColor: (color: PlayerColor) => void;
  setChargeIntensity: (charge: number, auraHex: string) => void;
  dispose: () => void;
}

/** Genera una textura procedural de cuero cosido con grano y costuras */
function createLeatherTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cColor = document.createElement('canvas');
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const btx = cBump.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#4f2c17');
  grad.addColorStop(0.5, '#693c21');
  grad.addColorStop(1, '#442513');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 2.5;
    const dark = Math.random() > 0.5;
    ctx.fillStyle = dark ? 'rgba(28, 12, 4, 0.2)' : 'rgba(130, 80, 45, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    btx.fillStyle = dark ? 'rgba(40,40,40,0.35)' : 'rgba(215,215,215,0.35)';
    btx.beginPath();
    btx.arc(x, y, r, 0, Math.PI * 2);
    btx.fill();
  }

  const drawStitches = (x1: number, y1: number, x2: number, y2: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      ctx.strokeStyle = '#e6c280';
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (Math.abs(x2 - x1) > Math.abs(y2 - y1)) {
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (size / count) * 0.55, sy);
      } else {
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + (size / count) * 0.55);
      }
      ctx.stroke();

      btx.fillStyle = '#ffffff';
      btx.fillRect(sx - 2, sy - 2, 5, 5);
    }
  };

  drawStitches(0, 42, size, 42, 34);
  drawStitches(0, size - 44, size, size - 44, 34);
  drawStitches(128, 52, 128, size - 52, 26);
  drawStitches(384, 52, 384, size - 52, 26);

  const map = new THREE.CanvasTexture(cColor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/** Genera textura dorada con grabados geométricos reales */
function createRoyalGoldBump(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#dcdcdc';
  ctx.lineWidth = 4;
  const step = 64;
  for (let x = 0; x <= size; x += step) {
    for (let y = 80; y <= size - 80; y += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - step * 0.45);
      ctx.lineTo(x + step * 0.45, y);
      ctx.lineTo(x, y + step * 0.45);
      ctx.lineTo(x - step * 0.45, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(size, 56);
  ctx.moveTo(0, size - 56);
  ctx.lineTo(size, size - 56);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDiceCup(
  style: CupStyleId,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): DiceCupRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const neonMaterials: THREE.MeshStandardMaterial[] = [];
  const chargeGlowMaterials: THREE.MeshStandardMaterial[] = [];

  // Anillo luminoso de carga que envuelve el cubilete al mantener pulsado
  const chargeRingGeo = new THREE.TorusGeometry(1.18, 0.045, 10, 36);
  const chargeRingMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xfacc15,
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0,
    roughness: 0.15,
  });
  const chargeRing = new THREE.Mesh(chargeRingGeo, chargeRingMat);
  chargeRing.rotation.x = Math.PI / 2;
  chargeRing.position.y = 1.35;
  chargeRing.visible = false;
  group.add(chargeRing);
  disposables.push(chargeRingGeo, chargeRingMat);

  if (style === 'leather') {
    const { map, bumpMap } = createLeatherTextures(maxAnisotropy);
    disposables.push(map, bumpMap);

    const outerPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.84, 0),
      new THREE.Vector2(0.9, 0.14),
      new THREE.Vector2(0.88, 0.3),
      new THREE.Vector2(0.92, 1.3),
      new THREE.Vector2(1.06, 2.35),
      new THREE.Vector2(1.13, 2.5),
      new THREE.Vector2(1.03, 2.54),
      new THREE.Vector2(0.94, 2.42),
      new THREE.Vector2(0.76, 0.28),
      new THREE.Vector2(0, 0.28),
    ];
    const bodyGeo = new THREE.LatheGeometry(outerPts, 40);
    const bodyMat = new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.05,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);
    chargeGlowMaterials.push(bodyMat);
    disposables.push(bodyGeo, bodyMat);

    const liningGeo = new THREE.CylinderGeometry(0.93, 0.75, 2.15, 32, 1, true);
    const liningMat = new THREE.MeshStandardMaterial({
      color: 0x26160c,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.BackSide,
    });
    const lining = new THREE.Mesh(liningGeo, liningMat);
    lining.position.y = 1.36;
    group.add(lining);
    disposables.push(liningGeo, liningMat);

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x3b1f0e,
      roughness: 0.62,
      metalness: 0.08,
    });
    const topBandGeo = new THREE.TorusGeometry(1.09, 0.065, 12, 40);
    const topBand = new THREE.Mesh(topBandGeo, rimMat);
    topBand.rotation.x = Math.PI / 2;
    topBand.position.y = 2.44;
    topBand.castShadow = true;
    group.add(topBand);

    const botBandGeo = new THREE.TorusGeometry(0.89, 0.06, 12, 40);
    const botBand = new THREE.Mesh(botBandGeo, rimMat);
    botBand.rotation.x = Math.PI / 2;
    botBand.position.y = 0.16;
    botBand.castShadow = true;
    group.add(botBand);
    disposables.push(topBandGeo, botBandGeo, rimMat);

    const stitchGeo = new THREE.CapsuleGeometry(0.016, 0.06, 4, 6);
    const stitchMat = new THREE.MeshStandardMaterial({
      color: 0xe6c382,
      roughness: 0.7,
      metalness: 0.05,
    });
    const stitchCount = 24;
    const stitches = new THREE.InstancedMesh(stitchGeo, stitchMat, stitchCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < stitchCount; i++) {
      const a = (i / stitchCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 1.11, 2.34, Math.sin(a) * 1.11);
      dummy.rotation.set(0, -a, Math.PI / 2);
      dummy.updateMatrix();
      stitches.setMatrixAt(i, dummy.matrix);
    }
    stitches.instanceMatrix.needsUpdate = true;
    stitches.computeBoundingSphere();
    group.add(stitches);
    disposables.push(stitchGeo, stitchMat);

    const medGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.06, 20);
    const medMat = new THREE.MeshStandardMaterial({
      color: 0xc59a45,
      metalness: 0.85,
      roughness: 0.3,
    });
    const med = new THREE.Mesh(medGeo, medMat);
    med.rotation.x = Math.PI / 2;
    med.position.set(0, 1.32, 0.94);
    med.castShadow = true;
    group.add(med);
    disposables.push(medGeo, medMat);
  } else if (style === 'royal') {
    const bumpMap = createRoyalGoldBump(maxAnisotropy);
    disposables.push(bumpMap);

    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.95, 0),
      new THREE.Vector2(0.98, 0.12),
      new THREE.Vector2(0.84, 0.28),
      new THREE.Vector2(0.82, 0.55),
      new THREE.Vector2(0.94, 1.45),
      new THREE.Vector2(1.12, 2.4),
      new THREE.Vector2(1.17, 2.55),
      new THREE.Vector2(1.06, 2.58),
      new THREE.Vector2(0.96, 2.45),
      new THREE.Vector2(0.78, 0.35),
      new THREE.Vector2(0, 0.35),
    ];
    const bodyGeo = new THREE.LatheGeometry(pts, 48);
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4c44e,
      metalness: 0.94,
      roughness: 0.18,
      anisotropy: 0.75,
      bumpMap,
      bumpScale: 0.025,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, goldMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);
    chargeGlowMaterials.push(goldMat);
    disposables.push(bodyGeo, goldMat);

    const velvetGeo = new THREE.CylinderGeometry(0.94, 0.77, 2.1, 36, 1, true);
    const velvetMat = new THREE.MeshPhysicalMaterial({
      color: 0x7c0a1e,
      roughness: 0.92,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0xff4466),
      side: THREE.BackSide,
    });
    const velvet = new THREE.Mesh(velvetGeo, velvetMat);
    velvet.position.y = 1.4;
    group.add(velvet);

    const velvetFloorGeo = new THREE.CircleGeometry(0.77, 32);
    const velvetFloor = new THREE.Mesh(
      velvetFloorGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0x6b0819,
        roughness: 0.92,
        sheen: 1.0,
        sheenColor: new THREE.Color(0xff4466),
      }),
    );
    velvetFloor.rotation.x = -Math.PI / 2;
    velvetFloor.position.y = 0.36;
    group.add(velvetFloor);
    disposables.push(velvetGeo, velvetMat, velvetFloorGeo, velvetFloor.material);

    const polishedGold = new THREE.MeshStandardMaterial({
      color: 0xffd76a,
      metalness: 0.98,
      roughness: 0.1,
    });
    const ringTopGeo = new THREE.TorusGeometry(1.13, 0.055, 14, 48);
    const ringTop = new THREE.Mesh(ringTopGeo, polishedGold);
    ringTop.rotation.x = Math.PI / 2;
    ringTop.position.y = 2.48;
    group.add(ringTop);

    const ringMidGeo = new THREE.TorusGeometry(0.92, 0.045, 12, 48);
    const ringMid = new THREE.Mesh(ringMidGeo, polishedGold);
    ringMid.rotation.x = Math.PI / 2;
    ringMid.position.y = 1.25;
    group.add(ringMid);
    disposables.push(ringTopGeo, ringMidGeo, polishedGold);

    const gemGeo = new THREE.OctahedronGeometry(0.085, 0);
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: 0xc81d3d,
      metalness: 0.1,
      roughness: 0.08,
      clearcoat: 1.0,
      emissive: 0x33050e,
    });
    const gemCount = 8;
    const gems = new THREE.InstancedMesh(gemGeo, gemMat, gemCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < gemCount; i++) {
      const a = (i / gemCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 0.96, 1.25, Math.sin(a) * 0.96);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(0.7, 1.2, 1.0);
      dummy.updateMatrix();
      gems.setMatrixAt(i, dummy.matrix);
    }
    gems.instanceMatrix.needsUpdate = true;
    gems.computeBoundingSphere();
    group.add(gems);
    disposables.push(gemGeo, gemMat);
  } else {
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x262b38,
      metalness: 0.78,
      roughness: 0.3,
    });

    const baseGeo = new THREE.CylinderGeometry(0.95, 1.02, 0.34, 8);
    const baseMesh = new THREE.Mesh(baseGeo, darkMetal);
    baseMesh.position.y = 0.17;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    const crystalGeo = new THREE.CylinderGeometry(1.12, 0.92, 2.1, 8, 1, true);
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff6ff,
      metalness: 0.0,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 1.0,
      ior: 1.55,
      thickness: 0.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const crystalMesh = new THREE.Mesh(crystalGeo, crystalMat);
    crystalMesh.position.y = 1.38;
    crystalMesh.renderOrder = 2;
    group.add(crystalMesh);

    const collarGeo = new THREE.TorusGeometry(1.12, 0.055, 8, 8);
    const collarMesh = new THREE.Mesh(collarGeo, darkMetal);
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.rotation.z = Math.PI / 8;
    collarMesh.position.y = 2.44;
    collarMesh.castShadow = true;
    group.add(collarMesh);

    const neonMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xfacc15,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.3,
    });
    neonMaterials.push(neonMat);

    const botGlowGeo = new THREE.TorusGeometry(0.95, 0.032, 8, 8);
    const botGlow = new THREE.Mesh(botGlowGeo, neonMat);
    botGlow.rotation.x = Math.PI / 2;
    botGlow.rotation.z = Math.PI / 8;
    botGlow.position.y = 0.35;
    group.add(botGlow);

    const topGlowGeo = new THREE.TorusGeometry(1.07, 0.028, 8, 8);
    const topGlow = new THREE.Mesh(topGlowGeo, neonMat);
    topGlow.rotation.x = Math.PI / 2;
    topGlow.rotation.z = Math.PI / 8;
    topGlow.position.y = 2.38;
    group.add(topGlow);

    const ribGeo = new THREE.CylinderGeometry(0.02, 0.02, 2.02, 6);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 8;
      const rib = new THREE.Mesh(ribGeo, neonMat);
      rib.position.set(Math.cos(a) * 1.0, 1.36, Math.sin(a) * 1.0);
      rib.rotation.z = Math.cos(a) * -0.095;
      rib.rotation.x = Math.sin(a) * 0.095;
      group.add(rib);
    }

    disposables.push(
      darkMetal,
      baseGeo,
      crystalGeo,
      crystalMat,
      collarGeo,
      neonMat,
      botGlowGeo,
      topGlowGeo,
      ribGeo,
    );
  }

  return {
    group,
    setPlayerColor: (color: PlayerColor) => {
      if (neonMaterials.length === 0) return;
      const hex = PLAYER_COLORS_META[color].accentHex;
      for (const m of neonMaterials) {
        m.color.set(hex);
        m.emissive.set(hex);
      }
    },
    setChargeIntensity: (charge: number, auraHex: string) => {
      const c = Math.min(1, Math.max(0, charge));
      if (c > 0.02) {
        chargeRing.visible = true;
        chargeRingMat.color.set(auraHex);
        chargeRingMat.emissive.set(auraHex);
        chargeRingMat.emissiveIntensity = 1.2 + c * 2.8;
        chargeRingMat.opacity = Math.min(0.92, 0.25 + c * 0.7);
        const s = 0.96 + c * 0.22;
        chargeRing.scale.set(s, s, 1);
      } else {
        chargeRing.visible = false;
        chargeRingMat.opacity = 0;
        chargeRingMat.emissiveIntensity = 0;
      }

      for (const m of chargeGlowMaterials) {
        if (c > 0.02) {
          m.emissive.set(auraHex);
          m.emissiveIntensity = c * 0.58;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      }
      for (const m of neonMaterials) {
        if (c > 0.02) {
          m.emissive.set(auraHex);
          m.emissiveIntensity = 1.8 + c * 2.4;
        } else {
          m.emissiveIntensity = 1.8;
        }
      }
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
