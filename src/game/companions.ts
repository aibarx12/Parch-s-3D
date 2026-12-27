import * as THREE from 'three';
import { TABLE_TOP_Y } from './boardLayout';
import {
  CharacterId,
  HUMAN_CHARACTERS,
  PLAYER_COLORS_META,
  PlayerColor,
  PlayerConfig,
} from './types';

export type CompanionReactionType =
  | 'five'
  | 'six'
  | 'capture'
  | 'goal'
  | 'victory'
  | 'triple_six';

export type CharacterThrowPhase = 'idle' | 'charging' | 'shaking' | 'released';

interface SeatTransform {
  x: number;
  y: number;
  z: number;
  inwardX: number;
  inwardZ: number;
  facingY: number;
  phase: number;
}

// Posiciones sentadas en los 4 lados de la mesa, mirando hacia el tablero central
const SEAT_TRANSFORMS: Record<PlayerColor, SeatTransform> = {
  yellow: { x: 0, y: TABLE_TOP_Y, z: 17.0, inwardX: 0, inwardZ: -1, facingY: Math.PI, phase: 0 },
  blue: { x: 17.0, y: TABLE_TOP_Y, z: 0, inwardX: -1, inwardZ: 0, facingY: -Math.PI / 2, phase: 1.55 },
  red: { x: 0, y: TABLE_TOP_Y, z: -17.0, inwardX: 0, inwardZ: 1, facingY: 0, phase: 3.1 },
  green: { x: -17.0, y: TABLE_TOP_Y, z: 0, inwardX: 1, inwardZ: 0, facingY: Math.PI / 2, phase: 4.65 },
};

interface HumanFigureRig {
  color: PlayerColor;
  character: CharacterId;
  root: THREE.Group;
  advanceGroup: THREE.Group;
  figurePivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  armLPivot: THREE.Group;
  armRPivot: THREE.Group;
  turnRingMesh: THREE.Mesh;
  turnRingMat: THREE.MeshStandardMaterial;
  seatLight: THREE.PointLight;
  seat: SeatTransform;
  disposables: { dispose: () => void }[];
}

export interface CompanionsRig {
  group: THREE.Group;
  setPlayers: (players: PlayerConfig[]) => void;
  setLookTarget: (x: number, y: number, z: number) => void;
  setActiveTurnColor: (color: PlayerColor) => void;
  setThrowingState: (
    color: PlayerColor,
    phase: CharacterThrowPhase,
    chargeLevel?: number,
  ) => void;
  triggerReaction: (
    type: CompanionReactionType,
    actorColor?: PlayerColor,
    victimColor?: PlayerColor,
  ) => void;
  update: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

const _lookTarget = new THREE.Vector3(0, 0.5, 0);

/** Construye un jugador humano 3D articulado sentado frente a su lado del tablero */
function buildHumanFigure(
  color: PlayerColor,
  character: CharacterId,
): HumanFigureRig {
  const seat = SEAT_TRANSFORMS[color];
  const colorMeta = PLAYER_COLORS_META[color];
  const charMeta = HUMAN_CHARACTERS[character];
  const disposables: { dispose: () => void }[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  root.position.set(seat.x, seat.y, seat.z);

  const advanceGroup = new THREE.Group();
  advanceGroup.rotation.y = seat.facingY;
  root.add(advanceGroup);

  // Materiales calibrados (sin metales negros ni superficies planas)
  const woodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b2416,
      roughness: 0.65,
      metalness: 0.08,
    }),
  );
  const cushionMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorMeta.darkHex),
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const turnRingMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorMeta.accentHex),
      emissive: new THREE.Color(colorMeta.accentHex),
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(charMeta.skinHex),
      roughness: 0.62,
      metalness: 0.02,
    }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(charMeta.hairHex),
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const outfitMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(charMeta.outfitHex),
      roughness: 0.76,
      metalness: 0.05,
    }),
  );
  const secondaryMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(charMeta.secondaryHex),
      roughness: 0.62,
      metalness: 0.08,
    }),
  );
  const pantsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1f2430,
      roughness: 0.84,
      metalness: 0.04,
    }),
  );
  const eyeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x141210,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );
  const scleraMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8f6f0,
      roughness: 0.25,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6be5c,
      metalness: 0.82,
      roughness: 0.26,
    }),
  );

  // ── 1. BASE / ASIENTO EN MESA + ARO DE TURNO DEL COLOR DEL JUGADOR ──
  const plinthGeo = track(new THREE.CylinderGeometry(2.15, 2.38, 0.26, 24));
  const plinth = new THREE.Mesh(plinthGeo, woodMat);
  plinth.position.y = 0.13;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  advanceGroup.add(plinth);

  const turnRingGeo = track(new THREE.TorusGeometry(2.26, 0.075, 10, 36));
  const turnRingMesh = new THREE.Mesh(turnRingGeo, turnRingMat);
  turnRingMesh.rotation.x = Math.PI / 2;
  turnRingMesh.position.y = 0.26;
  advanceGroup.add(turnRingMesh);

  // Cojín y respaldo elegante detrás de la persona
  const cushionGeo = track(new THREE.CylinderGeometry(1.65, 1.75, 0.34, 20));
  const cushion = new THREE.Mesh(cushionGeo, cushionMat);
  cushion.position.set(0, 0.43, -0.15);
  cushion.receiveShadow = true;
  cushion.castShadow = true;
  advanceGroup.add(cushion);

  const backrestGeo = track(new THREE.BoxGeometry(2.4, 2.45, 0.28));
  const backrest = new THREE.Mesh(backrestGeo, woodMat);
  backrest.position.set(0, 1.65, -1.55);
  backrest.rotation.x = -0.12;
  backrest.castShadow = true;
  advanceGroup.add(backrest);

  const backTrimGeo = track(new THREE.BoxGeometry(2.0, 1.7, 0.12));
  const backTrim = new THREE.Mesh(backTrimGeo, cushionMat);
  backTrim.position.set(0, 1.72, -1.4);
  backTrim.rotation.x = -0.12;
  advanceGroup.add(backTrim);

  // Luz suave propia del jugador sobre su asiento
  const seatLight = new THREE.PointLight(
    new THREE.Color(colorMeta.accentHex),
    1.8,
    13,
    1.5,
  );
  seatLight.position.set(0, 3.8, 0.9);
  advanceGroup.add(seatLight);

  // ── 2. FIGURA HUMANA 3D ARTICULADA ──
  const figurePivot = new THREE.Group();
  figurePivot.position.set(0, 0.56, -0.12);
  advanceGroup.add(figurePivot);

  const [bw, bh] = charMeta.buildScale;

  // Piernas dobladas en postura sentada sobre el cojín
  const thighGeo = track(new THREE.CapsuleGeometry(0.32 * bw, 0.72, 6, 10));
  [-0.44 * bw, 0.44 * bw].forEach((lx) => {
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.rotation.x = Math.PI / 2 - 0.15;
    thigh.position.set(lx, 0.22, 0.52);
    thigh.castShadow = true;
    figurePivot.add(thigh);
  });

  // Pivote del torso (para inclinación de turno y reacciones)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.28, -0.1);
  figurePivot.add(torsoPivot);

  // Torso principal + hombros redondeados
  const chestGeo = track(
    new THREE.CylinderGeometry(0.84 * bw, 0.68 * bw, 1.65 * bh, 16),
  );
  const chest = new THREE.Mesh(chestGeo, outfitMat);
  chest.scale.set(1, 1, 0.72);
  chest.position.y = 0.85 * bh;
  chest.castShadow = true;
  chest.receiveShadow = true;
  torsoPivot.add(chest);

  const shoulderBarGeo = track(new THREE.CapsuleGeometry(0.32, 1.25 * bw, 6, 10));
  const shoulders = new THREE.Mesh(shoulderBarGeo, outfitMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.scale.set(1, 1, 0.78);
  shoulders.position.y = 1.54 * bh;
  shoulders.castShadow = true;
  torsoPivot.add(shoulders);

  // Cuello y detalles de prenda específicos de cada persona
  const neckGeo = track(new THREE.CylinderGeometry(0.24, 0.27, 0.42, 12));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = 1.84 * bh;
  torsoPivot.add(neck);

  // Insignia / banda del color del jugador en la solapa o pecho para identificarlo de un vistazo
  const badgeGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 14));
  const badge = new THREE.Mesh(badgeGeo, turnRingMat);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(0.36 * bw, 1.32 * bh, 0.57);
  torsoPivot.add(badge);

  if (character === 'lucia') {
    // Bufanda mostaza alrededor del cuello
    const scarfGeo = track(new THREE.TorusGeometry(0.44, 0.14, 10, 20));
    const scarf = new THREE.Mesh(scarfGeo, secondaryMat);
    scarf.rotation.x = Math.PI / 2 + 0.1;
    scarf.position.set(0, 1.72 * bh, 0.05);
    torsoPivot.add(scarf);
    const scarfTailGeo = track(new THREE.BoxGeometry(0.26, 0.65, 0.12));
    const scarfTail = new THREE.Mesh(scarfTailGeo, secondaryMat);
    scarfTail.position.set(0.2, 1.36 * bh, 0.55);
    scarfTail.rotation.z = -0.14;
    torsoPivot.add(scarfTail);
  } else if (character === 'mateo') {
    // Cuello de camisa claro bajo el chaleco
    const shirtVGeo = track(new THREE.ConeGeometry(0.26, 0.46, 4));
    const shirtV = new THREE.Mesh(shirtVGeo, secondaryMat);
    shirtV.rotation.x = Math.PI;
    shirtV.rotation.y = Math.PI / 4;
    shirtV.position.set(0, 1.5 * bh, 0.48);
    torsoPivot.add(shirtV);
  } else if (character === 'diego') {
    // Auriculares descansando sobre los hombros
    const hpBandGeo = track(new THREE.TorusGeometry(0.46, 0.075, 8, 18, Math.PI * 1.25));
    const hpBand = new THREE.Mesh(hpBandGeo, secondaryMat);
    hpBand.rotation.x = Math.PI / 2 + 0.35;
    hpBand.rotation.z = -Math.PI * 0.12;
    hpBand.position.set(0, 1.72 * bh, 0.12);
    torsoPivot.add(hpBand);
    const hpCupGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 12));
    const cupMat = track(
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 }),
    );
    [-0.36, 0.36].forEach((hx) => {
      const cup = new THREE.Mesh(hpCupGeo, cupMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(hx, 1.58 * bh, 0.44);
      torsoPivot.add(cup);
    });
  } else if (character === 'nora') {
    // Peto vaquero con tirantes sobre camiseta crema
    const bibGeo = track(new THREE.BoxGeometry(0.75 * bw, 0.85, 0.12));
    const bib = new THREE.Mesh(bibGeo, secondaryMat);
    bib.position.set(0, 1.25 * bh, 0.52);
    torsoPivot.add(bib);
  } else if (character === 'hugo') {
    // Solapas de americana y camisa blanca
    const shirtGeo = track(new THREE.BoxGeometry(0.38, 0.72, 0.14));
    const shirt = new THREE.Mesh(shirtGeo, scleraMat);
    shirt.position.set(0, 1.38 * bh, 0.52);
    torsoPivot.add(shirt);
  }

  // ── BRAZOS ARTICULADOS ──
  const buildArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (0.92 * bw), 1.5 * bh, 0.04);

    const upperGeo = track(new THREE.CapsuleGeometry(0.21, 0.65, 6, 10));
    const upper = new THREE.Mesh(upperGeo, outfitMat);
    upper.position.set(0, -0.36, 0.18);
    upper.rotation.x = -0.52;
    upper.castShadow = true;
    pivot.add(upper);

    const foreGeo = track(new THREE.CapsuleGeometry(0.18, 0.56, 6, 10));
    const fore = new THREE.Mesh(foreGeo, skinMat);
    fore.position.set(0, -0.68, 0.62);
    fore.rotation.x = -1.08;
    fore.castShadow = true;
    pivot.add(fore);

    const handGeo = track(new THREE.SphereGeometry(0.2, 10, 10));
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.78, 0.98);
    hand.castShadow = true;
    pivot.add(hand);

    torsoPivot.add(pivot);
    return pivot;
  };

  const armLPivot = buildArm(-1);
  const armRPivot = buildArm(1);

  // ── CABEZA ARTICULADA + PEINADOS Y ACCESORIOS ──
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.02 * bh, 0.04);
  torsoPivot.add(headPivot);

  const headGeo = track(new THREE.SphereGeometry(0.7, 20, 18));
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.scale.set(0.95, 1.06, 0.96);
  headMesh.position.y = 0.52;
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  // Orejas
  const earGeo = track(new THREE.SphereGeometry(0.14, 10, 10));
  [-0.66, 0.66].forEach((ex) => {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.65, 1, 0.75);
    ear.position.set(ex, 0.5, 0);
    headPivot.add(ear);
  });

  // Ojos expresivos
  const eyeWhiteGeo = track(new THREE.SphereGeometry(0.105, 10, 10));
  const pupilGeo = track(new THREE.SphereGeometry(0.065, 8, 8));
  const browGeo = track(new THREE.BoxGeometry(0.2, 0.048, 0.06));
  [-0.24, 0.24].forEach((ex) => {
    const ew = new THREE.Mesh(eyeWhiteGeo, scleraMat);
    ew.scale.set(1, 1, 0.55);
    ew.position.set(ex, 0.56, 0.62);
    headPivot.add(ew);

    const pupil = new THREE.Mesh(pupilGeo, eyeMat);
    pupil.position.set(ex, 0.56, 0.66);
    headPivot.add(pupil);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(ex, 0.71, 0.63);
    brow.rotation.z = ex < 0 ? 0.08 : -0.08;
    headPivot.add(brow);
  });

  // Nariz sutil
  const noseGeo = track(new THREE.SphereGeometry(0.085, 8, 8));
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.scale.set(0.9, 1.1, 1.2);
  nose.position.set(0, 0.44, 0.69);
  headPivot.add(nose);

  // Peinados y accesorios únicos por cada personaje
  if (character === 'lucia') {
    // Rizos laterales + boina burdeos inclinada + gafas redondas doradas
    const curlGeo = track(new THREE.SphereGeometry(0.32, 12, 12));
    [
      [-0.56, 0.56, -0.15],
      [0.56, 0.56, -0.15],
      [-0.48, 0.34, -0.34],
      [0.48, 0.34, -0.34],
      [0, 0.52, -0.58],
    ].forEach(([cx, cy, cz]) => {
      const c = new THREE.Mesh(curlGeo, hairMat);
      c.position.set(cx, cy, cz);
      headPivot.add(c);
    });

    const beretGeo = track(new THREE.SphereGeometry(0.76, 18, 12));
    const beret = new THREE.Mesh(beretGeo, outfitMat);
    beret.scale.set(1.12, 0.44, 1.1);
    beret.position.set(0.12, 1.06, -0.05);
    beret.rotation.z = -0.22;
    beret.castShadow = true;
    headPivot.add(beret);

    const rimGeo = track(new THREE.TorusGeometry(0.155, 0.02, 8, 18));
    [-0.24, 0.24].forEach((gx) => {
      const rim = new THREE.Mesh(rimGeo, brassMat);
      rim.position.set(gx, 0.56, 0.67);
      headPivot.add(rim);
    });
    const bridgeGeo = track(new THREE.BoxGeometry(0.16, 0.022, 0.022));
    const bridge = new THREE.Mesh(bridgeGeo, brassMat);
    bridge.position.set(0, 0.57, 0.68);
    headPivot.add(bridge);
  } else if (character === 'mateo') {
    // Pelo corto peinado + gafas rectangulares de pasta oscura
    const hairCapGeo = track(
      new THREE.SphereGeometry(0.73, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    );
    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.position.set(0, 0.56, -0.05);
    hairCap.rotation.x = -0.22;
    headPivot.add(hairCap);

    const quiffGeo = track(new THREE.BoxGeometry(0.78, 0.24, 0.45));
    const quiff = new THREE.Mesh(quiffGeo, hairMat);
    quiff.position.set(0.06, 1.08, 0.25);
    quiff.rotation.z = -0.14;
    headPivot.add(quiff);

    const frameMat = track(
      new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.35 }),
    );
    const lensRingGeo = track(new THREE.TorusGeometry(0.16, 0.026, 6, 4));
    [-0.24, 0.24].forEach((gx) => {
      const f = new THREE.Mesh(lensRingGeo, frameMat);
      f.rotation.z = Math.PI / 4;
      f.position.set(gx, 0.56, 0.67);
      headPivot.add(f);
    });
    const bridgeGeo = track(new THREE.BoxGeometry(0.16, 0.032, 0.03));
    const bridge = new THREE.Mesh(bridgeGeo, frameMat);
    bridge.position.set(0, 0.58, 0.68);
    headPivot.add(bridge);
  } else if (character === 'carmen') {
    // Cabello plateado recogido en moño alto + pendientes dorados
    const hairCapGeo = track(
      new THREE.SphereGeometry(0.73, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    );
    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.position.set(0, 0.56, -0.06);
    hairCap.rotation.x = -0.25;
    headPivot.add(hairCap);

    const bunGeo = track(new THREE.SphereGeometry(0.32, 14, 14));
    const bun = new THREE.Mesh(bunGeo, hairMat);
    bun.position.set(0, 1.24, -0.26);
    bun.castShadow = true;
    headPivot.add(bun);

    const earringGeo = track(new THREE.TorusGeometry(0.1, 0.022, 8, 16));
    [-0.68, 0.68].forEach((ex) => {
      const er = new THREE.Mesh(earringGeo, brassMat);
      er.rotation.y = Math.PI / 2;
      er.position.set(ex, 0.34, 0.02);
      headPivot.add(er);
    });
  } else if (character === 'diego') {
    // Gorra deportiva con visera ladeada
    const capMat = track(
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.68 }),
    );
    const brimMat = track(
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.68 }),
    );
    const capDomeGeo = track(
      new THREE.SphereGeometry(0.74, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    );
    const capDome = new THREE.Mesh(capDomeGeo, capMat);
    capDome.position.set(0, 0.66, -0.02);
    capDome.rotation.y = 0.35;
    capDome.castShadow = true;
    headPivot.add(capDome);

    const brimGeo = track(new THREE.CylinderGeometry(0.66, 0.7, 0.07, 16, 1, false, -0.8, 1.6));
    const brim = new THREE.Mesh(brimGeo, brimMat);
    brim.position.set(0.24, 0.74, 0.42);
    brim.rotation.y = 0.42;
    brim.rotation.x = 0.14;
    headPivot.add(brim);

    const fadeGeo = track(
      new THREE.SphereGeometry(0.71, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
    );
    const fade = new THREE.Mesh(fadeGeo, hairMat);
    fade.position.set(0, 0.52, -0.08);
    fade.rotation.x = -0.35;
    headPivot.add(fade);
  } else if (character === 'nora') {
    // Melena cobriza ondulada hasta los hombros + cinta bohemia
    const hairTopGeo = track(
      new THREE.SphereGeometry(0.74, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    );
    const hairTop = new THREE.Mesh(hairTopGeo, hairMat);
    hairTop.position.set(0, 0.56, -0.06);
    hairTop.rotation.x = -0.25;
    headPivot.add(hairTop);

    const hairBackGeo = track(new THREE.CylinderGeometry(0.66, 0.78, 1.05, 16));
    const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
    hairBack.position.set(0, 0.16, -0.28);
    hairBack.scale.set(1.02, 1, 0.68);
    hairBack.castShadow = true;
    headPivot.add(hairBack);

    const headbandGeo = track(new THREE.TorusGeometry(0.71, 0.065, 8, 24));
    const headbandMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 }),
    );
    const headband = new THREE.Mesh(headbandGeo, headbandMat);
    headband.rotation.x = Math.PI / 2 - 0.36;
    headband.position.set(0, 0.8, 0.06);
    headPivot.add(headband);
  } else {
    // Hugo: Barba cuidada + sombrero fedora clásico
    const beardGeo = track(
      new THREE.SphereGeometry(0.69, 16, 12, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
    );
    const beard = new THREE.Mesh(beardGeo, hairMat);
    beard.scale.set(0.98, 1.08, 1.02);
    beard.position.set(0, 0.44, 0.05);
    headPivot.add(beard);

    const hatMat = track(
      new THREE.MeshStandardMaterial({ color: 0x3f1d0b, roughness: 0.82 }),
    );
    const brimGeo = track(new THREE.CylinderGeometry(1.06, 1.08, 0.07, 24));
    const brim = new THREE.Mesh(brimGeo, hatMat);
    brim.position.set(0, 0.96, 0);
    brim.rotation.x = -0.08;
    brim.castShadow = true;
    headPivot.add(brim);

    const crownGeo = track(new THREE.CylinderGeometry(0.56, 0.68, 0.54, 20));
    const crown = new THREE.Mesh(crownGeo, hatMat);
    crown.position.set(0, 1.24, -0.02);
    crown.rotation.x = -0.08;
    crown.castShadow = true;
    headPivot.add(crown);

    const ribbonGeo = track(new THREE.CylinderGeometry(0.65, 0.67, 0.12, 20));
    const ribbon = new THREE.Mesh(ribbonGeo, secondaryMat);
    ribbon.position.set(0, 1.04, -0.01);
    ribbon.rotation.x = -0.08;
    headPivot.add(ribbon);
  }

  return {
    color,
    character,
    root,
    advanceGroup,
    figurePivot,
    torsoPivot,
    headPivot,
    armLPivot,
    armRPivot,
    turnRingMesh,
    turnRingMat,
    seatLight,
    seat,
    disposables,
  };
}

export function createCompanions(initialPlayers: PlayerConfig[]): CompanionsRig {
  const group = new THREE.Group();
  const container = new THREE.Group();
  group.add(container);

  let figures: HumanFigureRig[] = [];

  const rebuildPlayers = (players: PlayerConfig[]) => {
    for (const f of figures) {
      container.remove(f.root);
      for (const d of f.disposables) d.dispose();
    }
    figures = [];
    for (const p of players) {
      if (!p.active) continue;
      const rig = buildHumanFigure(p.color, p.character);
      figures.push(rig);
      container.add(rig.root);
    }
  };

  rebuildPlayers(initialPlayers);

  let activeTurnColor: PlayerColor = 'yellow';
  let throwingColor: PlayerColor = 'yellow';
  let throwingPhase: CharacterThrowPhase = 'idle';
  let throwingCharge = 0;

  let reactionTime = 0;
  let reactionDuration = 0;
  let reactionType: CompanionReactionType = 'five';
  let reactionActor: PlayerColor | undefined;
  let reactionVictim: PlayerColor | undefined;

  return {
    group,
    setPlayers: (players) => {
      rebuildPlayers(players);
    },
    setLookTarget: (x, y, z) => {
      _lookTarget.set(x, y, z);
    },
    setActiveTurnColor: (color) => {
      activeTurnColor = color;
    },
    setThrowingState: (color, phase, chargeLevel = 0) => {
      throwingColor = color;
      throwingPhase = phase;
      throwingCharge = chargeLevel;
    },
    triggerReaction: (type, actorColor, victimColor) => {
      reactionType = type;
      reactionActor = actorColor;
      reactionVictim = victimColor;
      reactionDuration =
        type === 'victory'
          ? 3.0
          : type === 'capture'
            ? 2.0
            : type === 'six' || type === 'goal'
              ? 1.65
              : 1.25;
      reactionTime = reactionDuration;
    },
    update: (elapsed, delta) => {
      if (reactionTime > 0) {
        reactionTime = Math.max(0, reactionTime - delta);
      }
      const reactNorm = reactionDuration > 0 ? reactionTime / reactionDuration : 0;
      const reactEnv = Math.sin(reactNorm * Math.PI);

      for (const fig of figures) {
        const colorMeta = PLAYER_COLORS_META[fig.color];
        const isTurn = activeTurnColor === fig.color;
        const isThrowing = throwingColor === fig.color && throwingPhase !== 'idle';
        const isActor = reactionActor === fig.color;
        const isVictim = reactionType === 'capture' && reactionVictim === fig.color;

        // 1. Ligero acercamiento a la mesa cuando es su turno
        const advanceDist = isThrowing ? 0.65 : isTurn ? 0.35 : 0;
        fig.advanceGroup.position.x = THREE.MathUtils.damp(
          fig.advanceGroup.position.x,
          fig.seat.inwardX * advanceDist,
          5,
          delta,
        );
        fig.advanceGroup.position.z = THREE.MathUtils.damp(
          fig.advanceGroup.position.z,
          fig.seat.inwardZ * advanceDist,
          5,
          delta,
        );

        // 2. Respiración e inclinación natural del torso
        const idleBreath = Math.sin(elapsed * 1.9 + fig.seat.phase) * 0.028;
        let torsoPitch = isTurn ? 0.14 : 0.02 + idleBreath;
        let torsoRoll = Math.sin(elapsed * 1.1 + fig.seat.phase) * 0.022;
        let headYaw = 0;
        let headPitch = 0.08; // Mirando ligeramente hacia el tablero
        let armLRotX = 0;
        let armRRotX = 0;
        let armLRotZ = 0.08;
        let armRRotZ = -0.08;
        let jumpY = 0;

        // Orientación sutil de la cabeza hacia la jugada / dado actual
        const dx = _lookTarget.x - fig.seat.x;
        const dz = _lookTarget.z - fig.seat.z;
        const desiredWorldYaw = Math.atan2(dx, dz);
        let relYaw = desiredWorldYaw - fig.seat.facingY;
        while (relYaw > Math.PI) relYaw -= Math.PI * 2;
        while (relYaw < -Math.PI) relYaw += Math.PI * 2;
        headYaw = THREE.MathUtils.clamp(relYaw, -0.52, 0.52);

        // Animación al agitar y lanzar el cubilete
        if (isThrowing) {
          const freq = 20 + throwingCharge * 24;
          torsoPitch = 0.24;
          armRRotX = -0.95 + Math.sin(elapsed * freq) * 0.45;
          armRRotZ = -0.22 + Math.cos(elapsed * freq * 0.8) * 0.15;
          armLRotX = -0.35;
        }

        let targetLightIntensity = isTurn ? 8.2 : 1.8;
        let targetLightColorHex = colorMeta.accentHex;
        let targetRingEmissive = isTurn ? 2.2 + Math.sin(elapsed * 5) * 0.4 : 0.45;

        if (reactNorm > 0 && isVictim) {
          // Al perder una ficha: se echa hacia atrás y niega con la cabeza
          torsoPitch = -0.22 * reactEnv;
          headYaw = Math.sin(elapsed * 18) * 0.42 * reactEnv;
          armLRotX = -0.65 * reactEnv;
          armRRotX = -0.65 * reactEnv;
          armLRotZ = 0.42 * reactEnv;
          armRRotZ = -0.42 * reactEnv;
          targetLightIntensity = 14 * reactEnv;
          targetLightColorHex = '#ff4444';
          targetRingEmissive = 2.6 * reactEnv;
        } else if (reactNorm > 0 && (isActor || reactionType === 'victory')) {
          if (reactionType === 'triple_six' && isActor) {
            torsoPitch = -0.18 * reactEnv;
            headYaw = Math.sin(elapsed * 14) * 0.35 * reactEnv;
          } else {
            // Celebración alegre con brazos alzados
            const cheer = Math.abs(Math.sin(elapsed * 8.5 + fig.seat.phase)) * reactEnv;
            jumpY = cheer * 0.35;
            torsoPitch = 0.16 * reactEnv;
            armLRotX = -1.45 * reactEnv - cheer * 0.3;
            armRRotX = -1.45 * reactEnv - cheer * 0.3;
            armLRotZ = 0.38 * reactEnv;
            armRRotZ = -0.38 * reactEnv;
            targetLightIntensity = 16 * reactEnv;
            targetLightColorHex = '#ffd75e';
            targetRingEmissive = 2.8;
          }
        }

        fig.figurePivot.position.y = THREE.MathUtils.damp(
          fig.figurePivot.position.y,
          0.56 + jumpY,
          12,
          delta,
        );
        fig.torsoPivot.rotation.x = THREE.MathUtils.damp(
          fig.torsoPivot.rotation.x,
          torsoPitch,
          9,
          delta,
        );
        fig.torsoPivot.rotation.z = THREE.MathUtils.damp(
          fig.torsoPivot.rotation.z,
          torsoRoll,
          9,
          delta,
        );
        fig.headPivot.rotation.y = THREE.MathUtils.damp(
          fig.headPivot.rotation.y,
          headYaw,
          7,
          delta,
        );
        fig.headPivot.rotation.x = THREE.MathUtils.damp(
          fig.headPivot.rotation.x,
          headPitch,
          7,
          delta,
        );
        fig.armLPivot.rotation.x = THREE.MathUtils.damp(
          fig.armLPivot.rotation.x,
          armLRotX,
          10,
          delta,
        );
        fig.armRPivot.rotation.x = THREE.MathUtils.damp(
          fig.armRPivot.rotation.x,
          armRRotX,
          10,
          delta,
        );
        fig.armLPivot.rotation.z = THREE.MathUtils.damp(
          fig.armLPivot.rotation.z,
          armLRotZ,
          10,
          delta,
        );
        fig.armRPivot.rotation.z = THREE.MathUtils.damp(
          fig.armRPivot.rotation.z,
          armRRotZ,
          10,
          delta,
        );

        fig.turnRingMat.emissiveIntensity = THREE.MathUtils.damp(
          fig.turnRingMat.emissiveIntensity,
          targetRingEmissive,
          8,
          delta,
        );
        fig.seatLight.color.set(targetLightColorHex);
        fig.seatLight.intensity = THREE.MathUtils.damp(
          fig.seatLight.intensity,
          targetLightIntensity,
          8,
          delta,
        );
      }
    },
    dispose: () => {
      for (const f of figures) {
        for (const d of f.disposables) d.dispose();
      }
    },
  };
}
