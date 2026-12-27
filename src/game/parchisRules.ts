import {
  progressToOuterSquare,
  SAFE_OUTER_SQUARES,
} from './boardLayout';
import {
  PLAYER_COLORS_META,
  PlayerColor,
  TokenState,
  TURN_ORDER,
  ValidMove,
} from './types';

export function createInitialTokens(activeColors: PlayerColor[]): TokenState[] {
  const tokens: TokenState[] = [];
  for (const color of TURN_ORDER) {
    if (!activeColors.includes(color)) continue;
    for (let id = 0; id < 4; id++) {
      tokens.push({ color, id, progress: -1 });
    }
  }
  return tokens;
}

export function getTokensOnOuterSquare(
  tokens: TokenState[],
  outerSquare: number,
): TokenState[] {
  return tokens.filter(
    (t) =>
      t.progress >= 0 &&
      t.progress <= 63 &&
      progressToOuterSquare(t.color, t.progress) === outerSquare,
  );
}

function getTokensInFinalLane(
  tokens: TokenState[],
  color: PlayerColor,
  progress: number,
): TokenState[] {
  return tokens.filter((t) => t.color === color && t.progress === progress);
}

/** Calcula si existe una barrera (2 fichas en la misma casilla) entre from+1 y to */
function isPathBlockedByBarrier(
  tokens: TokenState[],
  moverColor: PlayerColor,
  fromProgress: number,
  toProgress: number,
): boolean {
  for (let p = fromProgress + 1; p <= toProgress; p++) {
    if (p <= 63) {
      const sq = progressToOuterSquare(moverColor, p);
      if (getTokensOnOuterSquare(tokens, sq).length >= 2) {
        return true;
      }
    } else if (p < 71) {
      if (getTokensInFinalLane(tokens, moverColor, p).length >= 2) {
        return true;
      }
    }
  }
  return false;
}

/** Evalúa si una ficha puede moverse exactamente `steps` casillas */
function evaluateSingleTokenAdvance(
  tokens: TokenState[],
  token: TokenState,
  steps: number,
): ValidMove | null {
  if (token.progress < 0 || token.progress === 71) return null;
  const toProgress = token.progress + steps;
  if (toProgress > 71) return null;

  if (isPathBlockedByBarrier(tokens, token.color, token.progress, toProgress)) {
    return null;
  }

  let capturedToken: { color: PlayerColor; tokenId: number } | undefined;

  if (toProgress <= 63) {
    const destSq = progressToOuterSquare(token.color, toProgress);
    const occupants = getTokensOnOuterSquare(tokens, destSq);
    if (occupants.length >= 2) return null;
    if (occupants.length === 1) {
      const occ = occupants[0];
      if (occ.color !== token.color) {
        if (SAFE_OUTER_SQUARES.has(destSq)) {
          // En casilla segura pueden convivir 2 fichas de distinto color sin captura
        } else {
          capturedToken = { color: occ.color, tokenId: occ.id };
        }
      }
    }
  } else if (toProgress < 71) {
    const laneOcc = getTokensInFinalLane(tokens, token.color, toProgress);
    if (laneOcc.length >= 2) return null;
  }

  const pathSteps: number[] = [];
  for (let p = token.progress + 1; p <= toProgress; p++) {
    pathSteps.push(p);
  }

  let opensBarrier = false;
  if (token.progress <= 63) {
    const curSq = progressToOuterSquare(token.color, token.progress);
    const sameSq = getTokensOnOuterSquare(tokens, curSq);
    if (sameSq.length === 2 && sameSq.every((s) => s.color === token.color)) {
      opensBarrier = true;
    }
  } else {
    const sameLane = getTokensInFinalLane(tokens, token.color, token.progress);
    if (sameLane.length === 2) {
      opensBarrier = true;
    }
  }

  return {
    tokenId: token.id,
    type: 'advance',
    fromProgress: token.progress,
    toProgress,
    steps,
    opensBarrier,
    capturedToken,
    pathSteps,
  };
}

/** Devuelve todos los movimientos legales siguiendo el reglamento del Parchís Español */
export function getValidMoves(
  tokens: TokenState[],
  color: PlayerColor,
  roll: number,
  isBonus = false,
): ValidMove[] {
  const myTokens = tokens.filter((t) => t.color === color);
  const homeTokens = myTokens.filter((t) => t.progress === -1);
  const exitSq = PLAYER_COLORS_META[color].exitSquare;
  const exitOccupants = getTokensOnOuterSquare(tokens, exitSq);

  // 1. Regla de salida con 5: obligatoria si hay fichas en casa y la casilla de salida tiene hueco (<2)
  if (!isBonus && roll === 5 && homeTokens.length > 0 && exitOccupants.length < 2) {
    // Si hay una ficha rival en nuestra casilla de salida al sacar 5, se come al salir
    const enemyOnExit = exitOccupants.find((t) => t.color !== color);
    const tokenToExit = homeTokens[0];
    return [
      {
        tokenId: tokenToExit.id,
        type: 'exit_home',
        fromProgress: -1,
        toProgress: 0,
        steps: 5,
        opensBarrier: false,
        capturedToken: enemyOnExit
          ? { color: enemyOnExit.color, tokenId: enemyOnExit.id }
          : undefined,
        pathSteps: [0],
      },
    ];
  }

  const allAdvances: ValidMove[] = [];
  for (const tok of myTokens) {
    const mv = evaluateSingleTokenAdvance(tokens, tok, roll);
    if (mv) allAdvances.push(mv);
  }

  // 2. Regla de abrir barrera con 6: obligatorio si el jugador tiene una barrera propia que puede moverse
  if (!isBonus && roll === 6) {
    const barrierMoves = allAdvances.filter((m) => m.opensBarrier);
    if (barrierMoves.length > 0) {
      return barrierMoves;
    }
  }

  return allAdvances;
}

/** Calcula índice y total de ranura cuando dos fichas comparten casilla o meta */
export function getSlotInfoForToken(
  tokens: TokenState[],
  token: TokenState,
): { slotIndex: number; slotCount: number } {
  if (token.progress < 0) return { slotIndex: token.id, slotCount: 1 };
  if (token.progress === 71) {
    const goalGroup = tokens
      .filter((t) => t.color === token.color && t.progress === 71)
      .sort((a, b) => a.id - b.id);
    return {
      slotIndex: Math.max(
        0,
        goalGroup.findIndex((t) => t.id === token.id),
      ),
      slotCount: goalGroup.length,
    };
  }
  if (token.progress <= 63) {
    const sq = progressToOuterSquare(token.color, token.progress);
    const same = getTokensOnOuterSquare(tokens, sq).sort((a, b) =>
      a.color === b.color
        ? a.id - b.id
        : a.color.localeCompare(b.color),
    );
    return {
      slotIndex: Math.max(
        0,
        same.findIndex((t) => t.color === token.color && t.id === token.id),
      ),
      slotCount: same.length,
    };
  }
  const sameLane = getTokensInFinalLane(tokens, token.color, token.progress).sort(
    (a, b) => a.id - b.id,
  );
  return {
    slotIndex: Math.max(
      0,
      sameLane.findIndex((t) => t.id === token.id),
    ),
    slotCount: sameLane.length,
  };
}

/** IA táctica para bots */
export function chooseBotMove(
  tokens: TokenState[],
  color: PlayerColor,
  validMoves: ValidMove[],
): ValidMove {
  if (validMoves.length === 1) return validMoves[0];

  let bestMove = validMoves[0];
  let bestScore = -Infinity;

  for (const mv of validMoves) {
    let score = 0;
    if (mv.type === 'exit_home') score += 90;
    if (mv.capturedToken) score += 120;
    if (mv.toProgress === 71) score += 110;
    if (mv.toProgress >= 64 && mv.fromProgress < 64) score += 65;

    if (mv.toProgress <= 63) {
      const destSq = progressToOuterSquare(color, mv.toProgress);
      if (SAFE_OUTER_SQUARES.has(destSq)) score += 32;
      const ownThere = getTokensOnOuterSquare(tokens, destSq).some(
        (t) => t.color === color,
      );
      if (ownThere) score += 26; // Formar barrera
    }

    score += mv.toProgress * 0.45;
    score += Math.random() * 4;

    if (score > bestScore) {
      bestScore = score;
      bestMove = mv;
    }
  }

  return bestMove;
}

export function getNextActiveColor(
  current: PlayerColor,
  activeColors: PlayerColor[],
): PlayerColor {
  const idx = TURN_ORDER.indexOf(current);
  for (let i = 1; i <= 4; i++) {
    const candidate = TURN_ORDER[(idx + i) % 4];
    if (activeColors.includes(candidate)) return candidate;
  }
  return current;
}
