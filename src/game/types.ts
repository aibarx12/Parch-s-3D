export type PlayerColor = 'yellow' | 'blue' | 'red' | 'green';

export type EnvironmentId = 'tavern' | 'cafe' | 'garden';

export type CupStyleId = 'leather' | 'royal' | 'neon';

export type TokenShapeId = 'classic' | 'dragon' | 'horse' | 'wolf' | 'eagle';

export interface TokenShapeMeta {
  id: TokenShapeId;
  label: string;
  description: string;
}

export const TOKEN_SHAPES: TokenShapeMeta[] = [
  { id: 'classic', label: 'Normales', description: 'Peón clásico lacado' },
  { id: 'dragon', label: 'Dragones', description: 'Alas móviles y cresta' },
  { id: 'horse', label: 'Caballos', description: 'Corcel épico de batalla' },
  { id: 'wolf', label: 'Lobos', description: 'Lobo rúnico acechante' },
  { id: 'eagle', label: 'Águilas', description: 'Rapaz alada dorada' },
];

export type CameraPreset = 'overview' | 'top' | 'dice';

export type MatchPreset = '1v1' | '1v2' | '1v3' | 'local';

export type CharacterId =
  | 'lucia'
  | 'mateo'
  | 'carmen'
  | 'diego'
  | 'nora'
  | 'hugo';

export type CharacterAccessory =
  | 'beret_glasses'
  | 'square_glasses'
  | 'bun_earrings'
  | 'cap_headphones'
  | 'headband_freckles'
  | 'fedora_beard';

export interface HumanCharacterMeta {
  id: CharacterId;
  name: string;
  shortName: string;
  trait: string;
  skinHex: string;
  hairHex: string;
  outfitHex: string;
  accentHex: string;
  secondaryHex: string;
  buildScale: [number, number];
  accessory: CharacterAccessory;
}

/** Catálogo oficial de los 6 jugadores humanos con identidades y estilos propios */
export const HUMAN_CHARACTERS: Record<CharacterId, HumanCharacterMeta> = {
  lucia: {
    id: 'lucia',
    name: 'Lucía',
    shortName: 'Lucía',
    trait: 'Boina burdeos y gafas doradas',
    skinHex: '#e8b896',
    hairHex: '#3b2314',
    outfitHex: '#881337',
    accentHex: '#fb7185',
    secondaryHex: '#eab308',
    buildScale: [0.94, 0.98],
    accessory: 'beret_glasses',
  },
  mateo: {
    id: 'mateo',
    name: 'Mateo',
    shortName: 'Mateo',
    trait: 'Gafas de pasta y chaleco marino',
    skinHex: '#f4d2b8',
    hairHex: '#523823',
    outfitHex: '#1e3a5f',
    accentHex: '#60a5fa',
    secondaryHex: '#e2e8f0',
    buildScale: [1.0, 1.02],
    accessory: 'square_glasses',
  },
  carmen: {
    id: 'carmen',
    name: 'Carmen',
    shortName: 'Carmen',
    trait: 'Moño plateado y chaqueta esmeralda',
    skinHex: '#dfb08a',
    hairHex: '#cbd5e1',
    outfitHex: '#065f46',
    accentHex: '#34d399',
    secondaryHex: '#facc15',
    buildScale: [0.96, 1.0],
    accessory: 'bun_earrings',
  },
  diego: {
    id: 'diego',
    name: 'Diego',
    shortName: 'Diego',
    trait: 'Gorra ladeada y auriculares',
    skinHex: '#a56b46',
    hairHex: '#18181b',
    outfitHex: '#334155',
    accentHex: '#f97316',
    secondaryHex: '#38bdf8',
    buildScale: [1.06, 1.01],
    accessory: 'cap_headphones',
  },
  nora: {
    id: 'nora',
    name: 'Nora',
    shortName: 'Nora',
    trait: 'Melena cobriza y cinta bohemia',
    skinHex: '#f3c6a8',
    hairHex: '#b45309',
    outfitHex: '#1d4ed8',
    accentHex: '#f59e0b',
    secondaryHex: '#fef3c7',
    buildScale: [0.93, 0.97],
    accessory: 'headband_freckles',
  },
  hugo: {
    id: 'hugo',
    name: 'Hugo',
    shortName: 'Hugo',
    trait: 'Sombrero clásico y barba cuidada',
    skinHex: '#c98e63',
    hairHex: '#29201b',
    outfitHex: '#78350f',
    accentHex: '#a78bfa',
    secondaryHex: '#d97706',
    buildScale: [1.1, 1.04],
    accessory: 'fedora_beard',
  },
};

export const SELECTABLE_CHARACTERS: CharacterId[] = [
  'lucia',
  'mateo',
  'carmen',
  'diego',
  'nora',
  'hugo',
];

const RIVAL_CHARACTER_POOL: CharacterId[] = [
  'carmen',
  'diego',
  'mateo',
  'nora',
  'hugo',
  'lucia',
];

export function getOppositeColor(color: PlayerColor): PlayerColor {
  switch (color) {
    case 'yellow':
      return 'red';
    case 'red':
      return 'yellow';
    case 'blue':
      return 'green';
    case 'green':
      return 'blue';
  }
}

/** Devuelve los colores activos en el tablero según el número de participantes y el color del jugador */
export function getActiveColorsForBots(
  humanColor: PlayerColor,
  botCount: 1 | 2 | 3,
): PlayerColor[] {
  const opp = getOppositeColor(humanColor);
  if (botCount === 1) {
    return TURN_ORDER.filter((c) => c === humanColor || c === opp);
  }
  if (botCount === 2) {
    const idx = TURN_ORDER.indexOf(humanColor);
    const side = TURN_ORDER[(idx + 1) % 4];
    return TURN_ORDER.filter((c) => c === humanColor || c === opp || c === side);
  }
  return [...TURN_ORDER];
}

/** Asigna personajes humanos únicos a cada jugador activo evitando repetidos */
export function assignUniqueCharacters(
  humanColor: PlayerColor,
  humanCharacter: CharacterId,
): Record<PlayerColor, CharacterId> {
  const result: Partial<Record<PlayerColor, CharacterId>> = {
    [humanColor]: humanCharacter,
  };
  const used = new Set<CharacterId>([humanCharacter]);

  const opp = getOppositeColor(humanColor);
  const assignOrder: PlayerColor[] = [
    opp,
    ...TURN_ORDER.filter((c) => c !== humanColor && c !== opp),
  ];

  for (const color of assignOrder) {
    const next =
      RIVAL_CHARACTER_POOL.find((c) => !used.has(c)) ??
      SELECTABLE_CHARACTERS.find((c) => !used.has(c)) ??
      'mateo';
    used.add(next);
    result[color] = next;
  }

  return result as Record<PlayerColor, CharacterId>;
}

export type GamePhase =
  | 'setup'
  | 'waiting_roll'
  | 'rolling'
  | 'choosing_move'
  | 'animating_move'
  | 'finished';

export interface PlayerConfig {
  color: PlayerColor;
  name: string;
  isBot: boolean;
  active: boolean;
  character: CharacterId;
}

export interface TokenState {
  id: number; // 0..3
  color: PlayerColor;
  /**
   * -1 = en casa (home)
   * 0..63 = recorrido exterior (steps desde su casilla de salida)
   * 64..70 = pasillo final (1..7)
   * 71 = meta central
   */
  progress: number;
}

export interface ValidMove {
  tokenId: number;
  type: 'exit_home' | 'advance';
  fromProgress: number;
  toProgress: number;
  steps: number;
  opensBarrier: boolean;
  capturedToken?: { color: PlayerColor; tokenId: number };
  pathSteps: number[];
}

export interface ColorMeta {
  id: PlayerColor;
  label: string;
  hex: string;
  darkHex: string;
  lightHex: string;
  accentHex: string;
  exitSquare: number; // 5, 22, 39, 56
  entrySquare: number; // 68, 17, 34, 51
}

export const PLAYER_COLORS_META: Record<PlayerColor, ColorMeta> = {
  yellow: {
    id: 'yellow',
    label: 'Amarillo',
    hex: '#eab308',
    darkHex: '#a16207',
    lightHex: '#fef08a',
    accentHex: '#facc15',
    exitSquare: 5,
    entrySquare: 68,
  },
  blue: {
    id: 'blue',
    label: 'Azul',
    hex: '#2563eb',
    darkHex: '#1d4ed8',
    lightHex: '#bfdbfe',
    accentHex: '#3b82f6',
    exitSquare: 22,
    entrySquare: 17,
  },
  red: {
    id: 'red',
    label: 'Rojo',
    hex: '#dc2626',
    darkHex: '#991b1b',
    lightHex: '#fecaca',
    accentHex: '#ef4444',
    exitSquare: 39,
    entrySquare: 34,
  },
  green: {
    id: 'green',
    label: 'Verde',
    hex: '#16a34a',
    darkHex: '#15803d',
    lightHex: '#bbf7d0',
    accentHex: '#22c55e',
    exitSquare: 56,
    entrySquare: 51,
  },
};

export const TURN_ORDER: PlayerColor[] = ['yellow', 'blue', 'red', 'green'];
