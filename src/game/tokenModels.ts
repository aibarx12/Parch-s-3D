import * as THREE from 'three';
import { PLAYER_COLORS_META, PlayerColor, TokenShapeId } from './types';

export interface TokenModelRig {
  shape: TokenShapeId;
  group: THREE.Group;
  bodyTiltGroup: THREE.Group;
  ring: THREE.Mesh;
  hitMesh: THREE.Mesh;
  wingL?: THREE.Group;
  wingR?: THREE.Group;
  disposables: { dispose: () => void }[];
}

export function createTokenModel(
  shape: TokenShapeId,
  color: PlayerColor,
  id: number,
): TokenModelRig {
  const meta = PLAYER_COLORS_META[color];
  const disposables: { dispose: () => void }[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();

  // Escala general ampliada ~40% sobre el tamaño base original para mayor presencia y legibilidad táctil
  const bodyTiltGroup = new THREE.Group();
  bodyTiltGroup.scale.setScalar(1.42);
  group.add(bodyTiltGroup);

  // Orientación inicial mirando hacia el centro del tablero según el color
  const defaultFacing: Record<PlayerColor, number> = {
    yellow: Math.PI,
    blue: -Math.PI / 2,
    red: 0,
    green: Math.PI / 2,
  };
  bodyTiltGroup.rotation.y = defaultFacing[color];

  const mainMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(meta.hex),
      roughness: 0.22,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    }),
  );

  const darkMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(meta.darkHex),
      roughness: 0.35,
      metalness: 0.2,
    }),
  );

  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4cf6b,
      metalness: 0.86,
      roughness: 0.22,
    }),
  );

  const eyeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff8d6,
      emissive: new THREE.Color(meta.accentHex),
      emissiveIntensity: 0.85,
      roughness: 0.18,
    }),
  );

  // Base pedestal común a todas las fichas para asentamiento firme sobre las casillas
  const baseGeo = track(new THREE.CylinderGeometry(0.24, 0.29, 0.12, 22));
  const baseMesh = new THREE.Mesh(baseGeo, mainMat);
  baseMesh.position.y = 0.06;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  bodyTiltGroup.add(baseMesh);

  const rimGeo = track(new THREE.TorusGeometry(0.245, 0.024, 8, 24));
  const rimMesh = new THREE.Mesh(rimGeo, goldMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = 0.11;
  bodyTiltGroup.add(rimMesh);

  let wingL: THREE.Group | undefined;
  let wingR: THREE.Group | undefined;

  if (shape === 'classic') {
    const pts = [
      new THREE.Vector2(0, 0.11),
      new THREE.Vector2(0.23, 0.11),
      new THREE.Vector2(0.24, 0.22),
      new THREE.Vector2(0.16, 0.3),
      new THREE.Vector2(0.12, 0.56),
      new THREE.Vector2(0.17, 0.63),
      new THREE.Vector2(0.13, 0.69),
      new THREE.Vector2(0.19, 0.83),
      new THREE.Vector2(0.14, 0.96),
      new THREE.Vector2(0.05, 1.03),
      new THREE.Vector2(0, 1.04),
    ];
    const pawnGeo = track(new THREE.LatheGeometry(pts, 28));
    const pawn = new THREE.Mesh(pawnGeo, mainMat);
    pawn.castShadow = true;
    pawn.receiveShadow = true;
    bodyTiltGroup.add(pawn);

    const ringTopGeo = track(new THREE.TorusGeometry(0.155, 0.02, 8, 22));
    const ringTop = new THREE.Mesh(ringTopGeo, goldMat);
    ringTop.rotation.x = Math.PI / 2;
    ringTop.position.y = 0.63;
    bodyTiltGroup.add(ringTop);
  } else if (shape === 'dragon') {
    const torsoGeo = track(new THREE.ConeGeometry(0.21, 0.68, 12));
    const torso = new THREE.Mesh(torsoGeo, mainMat);
    torso.position.y = 0.46;
    torso.castShadow = true;
    bodyTiltGroup.add(torso);

    const neckGeo = track(new THREE.CylinderGeometry(0.08, 0.13, 0.34, 10));
    const neck = new THREE.Mesh(neckGeo, mainMat);
    neck.position.set(0, 0.72, 0.08);
    neck.rotation.x = 0.45;
    neck.castShadow = true;
    bodyTiltGroup.add(neck);

    const headGeo = track(new THREE.BoxGeometry(0.18, 0.15, 0.28));
    const head = new THREE.Mesh(headGeo, mainMat);
    head.position.set(0, 0.89, 0.18);
    head.castShadow = true;
    bodyTiltGroup.add(head);

    const hornGeo = track(new THREE.ConeGeometry(0.032, 0.2, 6));
    [-0.06, 0.06].forEach((hx) => {
      const horn = new THREE.Mesh(hornGeo, goldMat);
      horn.position.set(hx, 0.99, 0.1);
      horn.rotation.x = -0.55;
      bodyTiltGroup.add(horn);
    });

    const eyeGeo = track(new THREE.SphereGeometry(0.026, 6, 6));
    [-0.075, 0.075].forEach((ex) => {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.91, 0.26);
      bodyTiltGroup.add(eye);
    });

    const tailGeo = track(new THREE.ConeGeometry(0.07, 0.38, 8));
    const tail = new THREE.Mesh(tailGeo, darkMat);
    tail.position.set(0, 0.28, -0.2);
    tail.rotation.x = -1.15;
    bodyTiltGroup.add(tail);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(0.38, 0.24);
    wingShape.lineTo(0.3, -0.14);
    wingShape.lineTo(0.08, -0.08);
    wingShape.closePath();
    const wingGeo = track(
      new THREE.ExtrudeGeometry(wingShape, { depth: 0.025, bevelEnabled: false }),
    );
    wingL = new THREE.Group();
    wingL.position.set(-0.1, 0.56, -0.04);
    const wlMesh = new THREE.Mesh(wingGeo, darkMat);
    wlMesh.scale.set(-1, 1, 1);
    wlMesh.castShadow = true;
    wingL.add(wlMesh);
    wingL.rotation.z = -0.35;

    wingR = new THREE.Group();
    wingR.position.set(0.1, 0.56, -0.04);
    const wrMesh = new THREE.Mesh(wingGeo, darkMat);
    wrMesh.castShadow = true;
    wingR.add(wrMesh);
    wingR.rotation.z = 0.35;

    bodyTiltGroup.add(wingL, wingR);
  } else if (shape === 'horse') {
    const chestGeo = track(new THREE.CylinderGeometry(0.14, 0.21, 0.44, 14));
    const chest = new THREE.Mesh(chestGeo, mainMat);
    chest.position.y = 0.33;
    chest.castShadow = true;
    bodyTiltGroup.add(chest);

    const neckGeo = track(new THREE.BoxGeometry(0.16, 0.42, 0.2));
    const neck = new THREE.Mesh(neckGeo, mainMat);
    neck.position.set(0, 0.63, 0.05);
    neck.rotation.x = 0.36;
    neck.castShadow = true;
    bodyTiltGroup.add(neck);

    const headGeo = track(new THREE.BoxGeometry(0.15, 0.16, 0.3));
    const head = new THREE.Mesh(headGeo, mainMat);
    head.position.set(0, 0.85, 0.18);
    head.rotation.x = 0.28;
    head.castShadow = true;
    bodyTiltGroup.add(head);

    const maneGeo = track(new THREE.BoxGeometry(0.05, 0.46, 0.1));
    const mane = new THREE.Mesh(maneGeo, goldMat);
    mane.position.set(0, 0.69, -0.05);
    mane.rotation.x = 0.26;
    bodyTiltGroup.add(mane);

    const earGeo = track(new THREE.ConeGeometry(0.032, 0.12, 6));
    [-0.055, 0.055].forEach((ex) => {
      const ear = new THREE.Mesh(earGeo, darkMat);
      ear.position.set(ex, 0.96, 0.1);
      bodyTiltGroup.add(ear);
    });
  } else if (shape === 'wolf') {
    const bodyGeo = track(new THREE.CylinderGeometry(0.15, 0.2, 0.44, 12));
    const body = new THREE.Mesh(bodyGeo, mainMat);
    body.position.y = 0.33;
    body.castShadow = true;
    bodyTiltGroup.add(body);

    const ruffGeo = track(new THREE.DodecahedronGeometry(0.21, 0));
    const ruff = new THREE.Mesh(ruffGeo, darkMat);
    ruff.position.set(0, 0.56, 0.02);
    ruff.scale.set(1.05, 0.75, 1.05);
    ruff.castShadow = true;
    bodyTiltGroup.add(ruff);

    const headGeo = track(new THREE.BoxGeometry(0.2, 0.18, 0.22));
    const head = new THREE.Mesh(headGeo, mainMat);
    head.position.set(0, 0.76, 0.06);
    head.castShadow = true;
    bodyTiltGroup.add(head);

    const snoutGeo = track(new THREE.ConeGeometry(0.09, 0.22, 6));
    const snout = new THREE.Mesh(snoutGeo, darkMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.74, 0.23);
    bodyTiltGroup.add(snout);

    const earGeo = track(new THREE.ConeGeometry(0.042, 0.16, 5));
    [-0.075, 0.075].forEach((ex) => {
      const ear = new THREE.Mesh(earGeo, mainMat);
      ear.position.set(ex, 0.91, 0.03);
      bodyTiltGroup.add(ear);
    });

    const eyeGeo = track(new THREE.SphereGeometry(0.025, 6, 6));
    [-0.065, 0.065].forEach((ex) => {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.79, 0.16);
      bodyTiltGroup.add(eye);
    });
  } else {
    // 'eagle': Águila real con alas desplegadas y pico dorado
    const bodyGeo = track(new THREE.CylinderGeometry(0.14, 0.19, 0.52, 12));
    const body = new THREE.Mesh(bodyGeo, mainMat);
    body.position.y = 0.37;
    body.castShadow = true;
    bodyTiltGroup.add(body);

    const headGeo = track(new THREE.SphereGeometry(0.135, 14, 14));
    const head = new THREE.Mesh(headGeo, mainMat);
    head.position.set(0, 0.76, 0.04);
    head.castShadow = true;
    bodyTiltGroup.add(head);

    const beakGeo = track(new THREE.ConeGeometry(0.055, 0.18, 6));
    const beak = new THREE.Mesh(beakGeo, goldMat);
    beak.rotation.x = Math.PI / 2 + 0.25;
    beak.position.set(0, 0.74, 0.19);
    bodyTiltGroup.add(beak);

    const crestGeo = track(new THREE.ConeGeometry(0.04, 0.14, 5));
    const crest = new THREE.Mesh(crestGeo, goldMat);
    crest.position.set(0, 0.9, -0.02);
    crest.rotation.x = -0.35;
    bodyTiltGroup.add(crest);

    const wingGeo = track(new THREE.BoxGeometry(0.38, 0.22, 0.045));
    wingL = new THREE.Group();
    wingL.position.set(-0.14, 0.5, -0.02);
    const wl = new THREE.Mesh(wingGeo, darkMat);
    wl.position.set(-0.17, 0.06, 0);
    wl.castShadow = true;
    wingL.add(wl);
    wingL.rotation.z = -0.32;

    wingR = new THREE.Group();
    wingR.position.set(0.14, 0.5, -0.02);
    const wr = new THREE.Mesh(wingGeo, darkMat);
    wr.position.set(0.17, 0.06, 0);
    wr.castShadow = true;
    wingR.add(wr);
    wingR.rotation.z = 0.32;

    bodyTiltGroup.add(wingL, wingR);
  }

  // Halo de selección bajo la ficha (escalado para fichas grandes)
  const ringGeo = track(new THREE.RingGeometry(0.36, 0.5, 28));
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(meta.lightHex),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  );
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.visible = false;
  group.add(ring);

  // Cilindro invisible de impacto para clics/toques cómodos
  const hitGeo = track(new THREE.CylinderGeometry(0.48, 0.48, 1.55, 12));
  const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 0.78;
  hitMesh.userData = { tokenColor: color, tokenId: id };
  group.add(hitMesh);

  return {
    shape,
    group,
    bodyTiltGroup,
    ring,
    hitMesh,
    wingL,
    wingR,
    disposables,
  };
}
