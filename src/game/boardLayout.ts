import * as THREE from 'three';
import { PLAYER_COLORS_META, PlayerColor } from './types';

// Constantes centralizadas de geometría del tablero y mesa (fuente única de verdad)
export const BOARD_PLAY_HALF = 10.0;
export const BOARD_FRAME_HALF = 10.85;
export const TABLE_TOP_Y = -0.65;
export const BOARD_BASE_HEIGHT = 0.65; // Apoyado en TABLE_TOP_Y (-0.65) hasta y = 0.0
export const BOARD_TOP_Y = 0.04; // Superficie superior jugable separada del marco para evitar z-fighting

const CENTER_HALF = 2.4; // 3 carriles de ancho 1.6 -> [-2.4, -0.8], [-0.8, 0.8], [0.8, 2.4]
const LANE_OFFSET = 1.6;
const ARM_SPAN = BOARD_PLAY_HALF - CENTER_HALF; // 7.6
const STEP_LEN = ARM_SPAN / 8; // 0.95

export const SAFE_OUTER_SQUARES = new Set<number>([
  5, 12, 17, 22, 29, 34, 39, 46, 51, 56, 63, 68,
]);

export const STAR_SAFE_SQUARES = new Set<number>([
  12, 17, 29, 34, 46, 51, 63, 68,
]);

export const EXIT_SQUARE_BY_COLOR: Record<number, PlayerColor> = {
  5: 'yellow',
  22: 'blue',
  39: 'red',
  56: 'green',
};

/** Convierte progreso (0..63) del jugador en casilla exterior (1..68) */
export function progressToOuterSquare(
  color: PlayerColor,
  progress: number,
): number {
  const exit = PLAYER_COLORS_META[color].exitSquare;
  return ((exit - 1 + progress) % 68) + 1;
}

export interface SquareCenter {
  x: number;
  z: number;
  isHorizontalArm: boolean; // Para orientar 2 fichas lado a lado perpendicular al recorrido
}

/** Coordenadas 3D exactas del centro de cada una de las 68 casillas exteriores */
const OUTER_SQUARE_POSITIONS: Record<number, SquareCenter> = {};

(function initOuterSquares() {
  // Cuadrante Sur (+Z): 1..8 suben por carril derecho (x = +1.6)
  for (let i = 1; i <= 8; i++) {
    const z = BOARD_PLAY_HALF - (i - 0.5) * STEP_LEN;
    OUTER_SQUARE_POSITIONS[i] = { x: LANE_OFFSET, z, isHorizontalArm: false };
  }
  // 9..16 salen hacia la derecha por carril inferior del brazo Este (z = +1.6)
  for (let i = 9; i <= 16; i++) {
    const step = i - 8;
    const x = CENTER_HALF + (step - 0.5) * STEP_LEN;
    OUTER_SQUARE_POSITIONS[i] = { x, z: LANE_OFFSET, isHorizontalArm: true };
  }
  // 17: casilla central del borde Este (seguro de entrada Azul)
  OUTER_SQUARE_POSITIONS[17] = {
    x: BOARD_PLAY_HALF - 0.5 * STEP_LEN,
    z: 0,
    isHorizontalArm: true,
  };

  // Cuadrantes Este, Norte y Oeste por rotación exacta de 90° CCW: (x, z) -> (z, -x)
  for (let i = 1; i <= 17; i++) {
    const src = OUTER_SQUARE_POSITIONS[i];
    OUTER_SQUARE_POSITIONS[i + 17] = {
      x: src.z,
      z: -src.x,
      isHorizontalArm: !src.isHorizontalArm,
    };
    OUTER_SQUARE_POSITIONS[i + 34] = {
      x: -src.x,
      z: -src.z,
      isHorizontalArm: src.isHorizontalArm,
    };
    OUTER_SQUARE_POSITIONS[i + 51] = {
      x: -src.z,
      z: src.x,
      isHorizontalArm: !src.isHorizontalArm,
    };
  }
})();

/** Coordenadas de las 4 casas (esquinas) */
const HOME_ANCHORS: Record<PlayerColor, [number, number]> = {
  yellow: [6.2, 6.2],
  blue: [6.2, -6.2],
  red: [-6.2, -6.2],
  green: [-6.2, 6.2],
};

const HOME_SLOT_OFFSETS: [number, number][] = [
  [-1.38, -1.38],
  [1.38, -1.38],
  [-1.38, 1.38],
  [1.38, 1.38],
];

/** Coordenadas del centro del pasillo final (laneIdx 0..6, de fuera hacia Meta) */
function getFinalLaneSquare(
  color: PlayerColor,
  laneIdx: number,
): SquareCenter {
  const distFromCenter = BOARD_PLAY_HALF - (laneIdx + 1.5) * STEP_LEN;
  switch (color) {
    case 'yellow':
      return { x: 0, z: distFromCenter, isHorizontalArm: false };
    case 'blue':
      return { x: distFromCenter, z: 0, isHorizontalArm: true };
    case 'red':
      return { x: 0, z: -distFromCenter, isHorizontalArm: false };
    case 'green':
      return { x: -distFromCenter, z: 0, isHorizontalArm: true };
  }
}

/** Coordenadas dentro de la Meta central para cada color */
const GOAL_BASE_POS: Record<PlayerColor, [number, number]> = {
  yellow: [0, 1.32],
  blue: [1.32, 0],
  red: [0, -1.32],
  green: [-1.32, 0],
};

/** Calcula la posición exacta 3D de una ficha según su progreso y ranura en casilla */
export function getTokenWorldPos(
  color: PlayerColor,
  tokenId: number,
  progress: number,
  slotIndex = 0,
  slotCount = 1,
): { x: number; z: number } {
  if (progress < 0) {
    const [hx, hz] = HOME_ANCHORS[color];
    const [ox, oz] = HOME_SLOT_OFFSETS[tokenId % 4];
    return { x: hx + ox, z: hz + oz };
  }

  if (progress === 71) {
    const [gx, gz] = GOAL_BASE_POS[color];
    const perp = color === 'yellow' || color === 'red';
    const spread = (slotIndex - (slotCount - 1) / 2) * 0.56;
    return perp ? { x: gx + spread, z: gz } : { x: gx, z: gz + spread };
  }

  let center: SquareCenter;
  if (progress <= 63) {
    const sq = progressToOuterSquare(color, progress);
    center = OUTER_SQUARE_POSITIONS[sq];
  } else {
    center = getFinalLaneSquare(color, progress - 64);
  }

  if (slotCount <= 1) {
    return { x: center.x, z: center.z };
  }

  const offsetAmt = slotIndex === 0 ? -0.41 : 0.41;
  return center.isHorizontalArm
    ? { x: center.x, z: center.z + offsetAmt }
    : { x: center.x + offsetAmt, z: center.z };
}

/** Dibuja una estrella de 5 puntas nítida en el canvas del tablero */
function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke?: string,
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

/** Genera la textura nítida 2048x2048 del tablero clásico español del Parchís */
export function createParchisBoardTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 2048;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const toPx = (worldCoord: number) =>
    ((worldCoord + BOARD_PLAY_HALF) / (BOARD_PLAY_HALF * 2)) * size;
  const scalePx = size / (BOARD_PLAY_HALF * 2);

  // Fondo marfil cálido de alta legibilidad
  ctx.fillStyle = '#f8f2e4';
  ctx.fillRect(0, 0, size, size);

  const cellW = 1.6 * scalePx;
  const stepPx = STEP_LEN * scalePx;

  // 1. Dibujar las 68 casillas exteriores en cruz
  for (let sq = 1; sq <= 68; sq++) {
    const pos = OUTER_SQUARE_POSITIONS[sq];
    const px = toPx(pos.x);
    const pz = toPx(pos.z);

    const w = pos.isHorizontalArm ? stepPx : cellW;
    const h = pos.isHorizontalArm ? cellW : stepPx;

    const exitColor = EXIT_SQUARE_BY_COLOR[sq];
    const isStarSafe = STAR_SAFE_SQUARES.has(sq);

    let bg = '#fcf8ef';
    if (exitColor) {
      bg = PLAYER_COLORS_META[exitColor].lightHex;
    } else if (isStarSafe) {
      bg = '#efe3c6';
    }

    ctx.fillStyle = bg;
    ctx.fillRect(px - w / 2, pz - h / 2, w, h);

    // Borde oscuro bien definido en cada casilla
    ctx.strokeStyle = '#3f3021';
    ctx.lineWidth = 4;
    ctx.strokeRect(px - w / 2, pz - h / 2, w, h);

    if (exitColor) {
      // Casilla de salida: medallón del color del jugador con borde blanco
      const owner = PLAYER_COLORS_META[exitColor];
      ctx.fillStyle = owner.hex;
      ctx.beginPath();
      ctx.arc(px, pz, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Etiqueta de número blanca contrastada
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(sq), px, pz + 1);
    } else if (isStarSafe) {
      // Casilla de Seguro: aro sutil + estrella dorada + número legible
      ctx.beginPath();
      ctx.arc(px, pz, 35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(217, 165, 52, 0.22)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#b4822c';
      ctx.stroke();

      drawStar(ctx, px, pz, 31, 14, '#d99e26', '#7c5310');

      ctx.fillStyle = '#2b1d0d';
      ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(sq), px, pz + 2);
    } else {
      ctx.fillStyle = '#3c2e20';
      ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(sq), px, pz + 1);
    }
  }

  // 2. Dibujar los 4 pasillos finales de 7 casillas de color
  (['yellow', 'blue', 'red', 'green'] as PlayerColor[]).forEach((color) => {
    const meta = PLAYER_COLORS_META[color];
    for (let laneIdx = 0; laneIdx < 7; laneIdx++) {
      const pos = getFinalLaneSquare(color, laneIdx);
      const px = toPx(pos.x);
      const pz = toPx(pos.z);
      const w = pos.isHorizontalArm ? stepPx : cellW;
      const h = pos.isHorizontalArm ? cellW : stepPx;

      ctx.fillStyle = meta.hex;
      ctx.fillRect(px - w / 2, pz - h / 2, w, h);
      ctx.strokeStyle = '#2c2015';
      ctx.lineWidth = 4;
      ctx.strokeRect(px - w / 2, pz - h / 2, w, h);

      // Marco interior luminoso y numeración del pasillo (1..7)
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px - w / 2 + 7, pz - h / 2 + 7, w - 14, h - 14);

      ctx.fillStyle = 'rgba(255,255,255,0.26)';
      ctx.beginPath();
      ctx.arc(px, pz, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color === 'yellow' ? '#2c1e05' : '#ffffff';
      ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(laneIdx + 1), px, pz + 1);
    }
  });

  // 3. Dibujar las 4 Casas / Cárceles en las esquinas
  (['yellow', 'blue', 'red', 'green'] as PlayerColor[]).forEach((color) => {
    const meta = PLAYER_COLORS_META[color];
    const [hx, hz] = HOME_ANCHORS[color];
    const cx = toPx(hx);
    const cz = toPx(hz);
    const houseSize = ARM_SPAN * scalePx;

    // Fondo del color de la casa
    ctx.fillStyle = meta.hex;
    ctx.fillRect(cx - houseSize / 2, cz - houseSize / 2, houseSize, houseSize);

    // Filete interior decorativo
    ctx.strokeStyle = '#261a10';
    ctx.lineWidth = 8;
    ctx.strokeRect(cx - houseSize / 2, cz - houseSize / 2, houseSize, houseSize);

    // Patio interior marfil redondeado
    const innerSize = houseSize * 0.78;
    ctx.fillStyle = '#fcf8ef';
    ctx.fillRect(cx - innerSize / 2, cz - innerSize / 2, innerSize, innerSize);
    ctx.strokeStyle = meta.darkHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(cx - innerSize / 2, cz - innerSize / 2, innerSize, innerSize);

    // Emblema sutil central en la casa
    ctx.beginPath();
    ctx.arc(cx, cz, 44, 0, Math.PI * 2);
    ctx.fillStyle = `${meta.hex}22`;
    ctx.fill();
    drawStar(ctx, cx, cz, 26, 11, `${meta.hex}66`);

    // 4 círculos exactos para las 4 fichas en casa
    for (const [ox, oz] of HOME_SLOT_OFFSETS) {
      const sx = toPx(hx + ox);
      const sz = toPx(hz + oz);
      ctx.beginPath();
      ctx.arc(sx, sz, 70, 0, Math.PI * 2);
      ctx.fillStyle = meta.lightHex;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = meta.darkHex;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx, sz, 54, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.stroke();
    }
  });

  // 4. Meta central (4 triángulos de colores convergentes)
  const cMid = toPx(0);
  const cMin = toPx(-CENTER_HALF);
  const cMax = toPx(CENTER_HALF);

  const drawGoalTri = (
    p1: [number, number],
    p2: [number, number],
    colorHex: string,
  ) => {
    ctx.beginPath();
    ctx.moveTo(cMid, cMid);
    ctx.lineTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.closePath();
    ctx.fillStyle = colorHex;
    ctx.fill();
    ctx.strokeStyle = '#261a10';
    ctx.lineWidth = 6;
    ctx.stroke();
  };

  drawGoalTri([cMin, cMax], [cMax, cMax], PLAYER_COLORS_META.yellow.hex);
  drawGoalTri([cMax, cMin], [cMax, cMax], PLAYER_COLORS_META.blue.hex);
  drawGoalTri([cMin, cMin], [cMax, cMin], PLAYER_COLORS_META.red.hex);
  drawGoalTri([cMin, cMin], [cMin, cMax], PLAYER_COLORS_META.green.hex);

  // Medallón dorado central "META"
  ctx.beginPath();
  ctx.arc(cMid, cMid, 76, 0, Math.PI * 2);
  ctx.fillStyle = '#fcf4df';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#b4822c';
  ctx.stroke();
  drawStar(ctx, cMid, cMid, 48, 20, '#e3a82b', '#7c5310');

  // Marco exterior del tablero impreso
  ctx.strokeStyle = '#2c1f12';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}
