import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Dices,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Settings2,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CommentatorBanner } from './components/CommentatorBanner';
import { HumanPortrait } from './components/HumanPortrait';
import { RivalTauntBubble } from './components/RivalTauntBubble';
import { RulesModal } from './components/RulesModal';
import { SetupModal } from './components/SetupModal';
import { TurnIndicator } from './components/TurnIndicator';
import { progressToOuterSquare, getTokenWorldPos } from './game/boardLayout';
import {
  CommentaryEvent,
  CommentaryLine,
  createCommentaryLine,
} from './game/commentator';
import { ParchisSceneController } from './game/ParchisScene';
import {
  chooseBotMove,
  createInitialTokens,
  getNextActiveColor,
  getSlotInfoForToken,
  getTokensOnOuterSquare,
  getValidMoves,
} from './game/parchisRules';
import { soundEngine } from './game/soundEngine';
import { createRivalTaunt, RivalTaunt, TauntEvent } from './game/taunts';
import {
  assignUniqueCharacters,
  CameraPreset,
  CharacterId,
  CupStyleId,
  EnvironmentId,
  GamePhase,
  HUMAN_CHARACTERS,
  MatchPreset,
  PLAYER_COLORS_META,
  PlayerColor,
  PlayerConfig,
  TOKEN_SHAPES,
  TokenShapeId,
  TokenState,
  TURN_ORDER,
  ValidMove,
} from './game/types';

function readStoredPlayerName(): string {
  try {
    return window.localStorage.getItem('parchis_player_name')?.trim() ?? '';
  } catch {
    return '';
  }
}

function buildInitialPlayers(
  humanColor: PlayerColor,
  humanCharacter: CharacterId,
  customName: string,
): PlayerConfig[] {
  const assigned = assignUniqueCharacters(humanColor, humanCharacter);
  return TURN_ORDER.map((color) => {
    const ch = assigned[color];
    const isHuman = color === humanColor;
    return {
      color,
      character: ch,
      name: isHuman ? customName || HUMAN_CHARACTERS[ch].name : HUMAN_CHARACTERS[ch].name,
      isBot: !isHuman,
      active: true,
    };
  });
}

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ParchisSceneController | null>(null);

  const [preset, setPreset] = useState<MatchPreset>('1v3');
  const [humanColor, setHumanColor] = useState<PlayerColor>('yellow');
  const [humanCharacter, setHumanCharacter] = useState<CharacterId>('lucia');
  const [playerName, setPlayerName] = useState<string>(() => readStoredPlayerName());
  const [players, setPlayers] = useState<PlayerConfig[]>(() =>
    buildInitialPlayers('yellow', 'lucia', readStoredPlayerName()),
  );

  const [env, setEnv] = useState<EnvironmentId>('tavern');
  const [cupStyle, setCupStyle] = useState<CupStyleId>('leather');
  const [tokenShape, setTokenShape] = useState<TokenShapeId>('classic');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');

  const [phase, setPhase] = useState<GamePhase>('setup');
  const [showSetup, setShowSetup] = useState(true);
  const [showRules, setShowRules] = useState(false);
  const [hudMinimized, setHudMinimized] = useState(true);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [muted, setMuted] = useState(false);

  const [tokens, setTokens] = useState<TokenState[]>(() =>
    createInitialTokens(TURN_ORDER),
  );
  const [turnColor, setTurnColor] = useState<PlayerColor>('yellow');
  const [turnTransitioning, setTurnTransitioning] = useState(false);
  const [turnKey, setTurnKey] = useState(0);
  const [currentRoll, setCurrentRoll] = useState<number | null>(null);
  const [bonusQueue, setBonusQueue] = useState<number[]>([]);
  const [consecutiveSixes, setConsecutiveSixes] = useState(0);
  const [lastMovedTokenId, setLastMovedTokenId] = useState<number | null>(null);
  const [validMoves, setValidMoves] = useState<ValidMove[]>([]);
  const [hoveredTokenId, setHoveredTokenId] = useState<number | null>(null);
  const [winner, setWinner] = useState<PlayerColor | null>(null);
  const [commentary, setCommentary] = useState<CommentaryLine | null>(null);
  const [rivalTaunt, setRivalTaunt] = useState<RivalTaunt | null>(null);

  // Registro de cuántas tiradas reales lleva cada jugador en la partida actual (solo ronda 1 usa 70% de 5)
  const rollsTakenRef = useRef<Record<PlayerColor, number>>({
    yellow: 0,
    blue: 0,
    red: 0,
    green: 0,
  });

  const activeColors = useMemo(
    () => players.filter((p) => p.active).map((p) => p.color),
    [players],
  );
  const currentPlayer = useMemo(
    () => players.find((p) => p.color === turnColor) ?? players[0],
    [players, turnColor],
  );
  const primaryHumanPlayer = useMemo(
    () =>
      players.find((p) => p.active && !p.isBot && p.color === humanColor) ??
      players.find((p) => p.active && !p.isBot) ??
      players.find((p) => p.active) ??
      players[0],
    [players, humanColor],
  );

  // Refs para callbacks síncronos del canvas 3D
  const stateRef = useRef({
    phase,
    players,
    tokens,
    turnColor,
    turnTransitioning,
    activeColors,
    bonusQueue,
    consecutiveSixes,
    lastMovedTokenId,
    validMoves,
  });
  stateRef.current = {
    phase,
    players,
    tokens,
    turnColor,
    turnTransitioning,
    activeColors,
    bonusQueue,
    consecutiveSixes,
    lastMovedTokenId,
    validMoves,
  };

  const tauntTimerRef = useRef<number | null>(null);
  const turnTimerRef = useRef<number | null>(null);
  const isChargingManualRef = useRef(false);
  const chargePointerIdRef = useRef<number | null>(null);
  const lastDragYRef = useRef(0);

  const triggerTurnTransition = useCallback(() => {
    if (turnTimerRef.current !== null) {
      window.clearTimeout(turnTimerRef.current);
    }
    setTurnTransitioning(true);
    setTurnKey((k) => k + 1);
    turnTimerRef.current = window.setTimeout(() => {
      setTurnTransitioning(false);
      turnTimerRef.current = null;
    }, 1500);
  }, []);

  useEffect(() => {
    return () => {
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
      }
      if (tauntTimerRef.current !== null) {
        window.clearTimeout(tauntTimerRef.current);
      }
    };
  }, []);

  const pushCommentary = useCallback(
    (
      event: CommentaryEvent,
      color: PlayerColor,
      extra?: { victim?: string; roll?: number },
    ) => {
      const p = stateRef.current.players.find((pl) => pl.color === color);
      const actor = p?.name ?? PLAYER_COLORS_META[color].label;
      setCommentary(
        createCommentaryLine(event, color, {
          actor,
          character: p?.character,
          victim: extra?.victim,
          roll: extra?.roll,
        }),
      );
    },
    [],
  );

  const pushRivalTaunt = useCallback(
    (
      character: CharacterId,
      color: PlayerColor,
      name: string,
      event: TauntEvent,
    ) => {
      if (tauntTimerRef.current !== null) {
        window.clearTimeout(tauntTimerRef.current);
      }
      setRivalTaunt(createRivalTaunt(character, color, name, event));
      tauntTimerRef.current = window.setTimeout(() => {
        setRivalTaunt(null);
        tauntTimerRef.current = null;
      }, 4200);
    },
    [],
  );

  const advanceTurnTo = useCallback(
    (nextColor: PlayerColor) => {
      setTurnColor(nextColor);
      setCurrentRoll(null);
      setBonusQueue([]);
      setConsecutiveSixes(0);
      setLastMovedTokenId(null);
      setValidMoves([]);
      setPhase('waiting_roll');
      sceneRef.current?.setActiveTurnColor(nextColor);
      triggerTurnTransition();

      const nextPlayer = stateRef.current.players.find((p) => p.color === nextColor);
      if (nextPlayer && !nextPlayer.isBot && stateRef.current.players.filter((p) => p.active && !p.isBot).length > 1) {
        sceneRef.current?.setSeatColor(nextColor);
      }
      pushCommentary(nextPlayer?.isBot ? 'turn_bot' : 'turn_human', nextColor);
    },
    [pushCommentary, triggerTurnTransition],
  );

  const finishTurnOrContinue = useCallback(
    (
      updatedTokens: TokenState[],
      actorColor: PlayerColor,
      wasSix: boolean,
      remainingBonuses: number[],
    ) => {
      // Comprobar victoria (4 fichas en Meta = 71)
      const finishedCount = updatedTokens.filter(
        (t) => t.color === actorColor && t.progress === 71,
      ).length;
      if (finishedCount === 4) {
        if (turnTimerRef.current !== null) {
          window.clearTimeout(turnTimerRef.current);
          turnTimerRef.current = null;
        }
        setTurnTransitioning(false);
        setWinner(actorColor);
        setPhase('finished');
        soundEngine.playVictory();
        sceneRef.current?.triggerCompanionReaction('victory', actorColor);
        pushCommentary('victory', actorColor);
        return;
      }

      // Procesar bonos (+20 captura o +10 meta) si quedan en cola
      if (remainingBonuses.length > 0) {
        const [nextBonus, ...rest] = remainingBonuses;
        setBonusQueue(rest);
        const bonusMoves = getValidMoves(updatedTokens, actorColor, nextBonus, true);
        if (bonusMoves.length > 0) {
          setCurrentRoll(nextBonus);
          setValidMoves(bonusMoves);
          setPhase('choosing_move');
          return;
        }
        // Si el bono no se puede aplicar, seguir comprobando
        finishTurnOrContinue(updatedTokens, actorColor, wasSix, rest);
        return;
      }

      if (wasSix) {
        setCurrentRoll(null);
        setValidMoves([]);
        setPhase('waiting_roll');
        return;
      }

      const nextColor = getNextActiveColor(actorColor, stateRef.current.activeColors);
      advanceTurnTo(nextColor);
    },
    [advanceTurnTo, pushCommentary],
  );

  const executeMove = useCallback(
    (move: ValidMove) => {
      const {
        tokens: curTokens,
        turnColor: actorColor,
        currentRoll: activeRoll,
        bonusQueue: curBonusQueue,
        players: curPlayers,
      } = {
        ...stateRef.current,
        currentRoll,
      };

      const actorPlayer = curPlayers.find((p) => p.color === actorColor);
      setPhase('animating_move');
      setValidMoves([]);
      setHoveredTokenId(null);

      const slotsByStep = move.pathSteps.map((stepProg) => {
        const simulated = curTokens.map((t) =>
          t.color === actorColor && t.id === move.tokenId
            ? { ...t, progress: stepProg }
            : t,
        );
        const targetTok = simulated.find(
          (t) => t.color === actorColor && t.id === move.tokenId,
        )!;
        return getSlotInfoForToken(simulated, targetTok);
      });

      sceneRef.current?.animateTokenPath(
        actorColor,
        move.tokenId,
        move.pathSteps,
        slotsByStep,
        () => {
          const nextTokens = curTokens.map((t) => {
            if (t.color === actorColor && t.id === move.tokenId) {
              return { ...t, progress: move.toProgress };
            }
            if (
              move.capturedToken &&
              t.color === move.capturedToken.color &&
              t.id === move.capturedToken.tokenId
            ) {
              return { ...t, progress: -1 };
            }
            return t;
          });

          setTokens(nextTokens);
          setLastMovedTokenId(move.tokenId);

          const extraBonuses = [...curBonusQueue];

          if (move.opensBarrier) {
            pushCommentary('barrier_broken', actorColor);
          }

          // Comprobar si forma barrera nueva en el recorrido exterior
          if (move.toProgress >= 0 && move.toProgress <= 63 && !move.capturedToken) {
            const sq = progressToOuterSquare(actorColor, move.toProgress);
            const onSq = getTokensOnOuterSquare(nextTokens, sq);
            if (onSq.length === 2 && onSq.every((t) => t.color === actorColor)) {
              pushCommentary('barrier_created', actorColor);
              if (actorPlayer?.isBot) {
                pushRivalTaunt(
                  actorPlayer.character,
                  actorColor,
                  actorPlayer.name,
                  'bot_barrier',
                );
              }
            }
          }

          // Captura (+20)
          if (move.capturedToken) {
            const victim = move.capturedToken;
            const victimPlayer = curPlayers.find((p) => p.color === victim.color);
            const wp = getTokenWorldPos(actorColor, move.tokenId, move.toProgress);
            sceneRef.current?.triggerCaptureBurst(wp.x, wp.z, victim.color);
            extraBonuses.push(20);

            if (actorPlayer && !actorPlayer.isBot && victimPlayer?.isBot) {
              pushCommentary('capture_by_human', actorColor, {
                victim: victimPlayer.name,
              });
              pushRivalTaunt(
                victimPlayer.character,
                victim.color,
                victimPlayer.name,
                'human_captured_bot',
              );
            } else if (actorPlayer?.isBot && victimPlayer && !victimPlayer.isBot) {
              pushCommentary('capture_human_victim', actorColor);
              pushRivalTaunt(
                actorPlayer.character,
                actorColor,
                actorPlayer.name,
                'bot_captured_human',
              );
            } else {
              pushCommentary('capture_bot_vs_bot', actorColor, {
                victim: victimPlayer?.name ?? PLAYER_COLORS_META[victim.color].label,
              });
            }
          } else if (move.toProgress === 71) {
            const wp = getTokenWorldPos(actorColor, move.tokenId, 71);
            sceneRef.current?.triggerGoalBurst(wp.x, wp.z, actorColor);
            extraBonuses.push(10);
            pushCommentary('goal_reached', actorColor);
            if (actorPlayer?.isBot) {
              pushRivalTaunt(
                actorPlayer.character,
                actorColor,
                actorPlayer.name,
                'bot_goal',
              );
            }
          } else if (move.fromProgress < 64 && move.toProgress >= 64) {
            pushCommentary('near_goal', actorColor);
          }

          const wasSix = activeRoll === 6;
          finishTurnOrContinue(nextTokens, actorColor, wasSix, extraBonuses);
        },
      );
    },
    [
      currentRoll,
      finishTurnOrContinue,
      pushCommentary,
      pushRivalTaunt,
    ],
  );

  const executeMoveRef = useRef(executeMove);
  executeMoveRef.current = executeMove;

  const handleDiceResult = useCallback(
    (value: number) => {
      const {
        phase: curPhase,
        tokens: curTokens,
        turnColor: actorColor,
        consecutiveSixes: curSixes,
        lastMovedTokenId: lastTokId,
        players: curPlayers,
      } = stateRef.current;
      if (curPhase !== 'rolling') return;

      const actorPlayer = curPlayers.find((p) => p.color === actorColor);
      setCurrentRoll(value);

      // Comprobar triple 6 consecutivo
      const nextSixes = value === 6 ? curSixes + 1 : 0;
      setConsecutiveSixes(nextSixes);

      if (nextSixes >= 3) {
        sceneRef.current?.triggerCompanionReaction('triple_six', actorColor);
        pushCommentary('triple_six', actorColor);

        let updatedTokens = curTokens;
        if (lastTokId !== null) {
          const target = curTokens.find(
            (t) => t.color === actorColor && t.id === lastTokId,
          );
          if (target && target.progress >= 0 && target.progress <= 63) {
            updatedTokens = curTokens.map((t) =>
              t.color === actorColor && t.id === lastTokId
                ? { ...t, progress: -1 }
                : t,
            );
            setTokens(updatedTokens);
          }
        }
        const nextColor = getNextActiveColor(actorColor, stateRef.current.activeColors);
        window.setTimeout(() => advanceTurnTo(nextColor), 1200);
        return;
      }

      if (value === 6) {
        sceneRef.current?.triggerCompanionReaction('six', actorColor);
        pushCommentary('roll_six', actorColor);
        if (actorPlayer?.isBot) {
          pushRivalTaunt(
            actorPlayer.character,
            actorColor,
            actorPlayer.name,
            'bot_roll_six',
          );
        }
      } else if (value === 5) {
        sceneRef.current?.triggerCompanionReaction('five', actorColor);
      }

      const moves = getValidMoves(curTokens, actorColor, value, false);

      if (moves.length === 0) {
        const allInHome = curTokens
          .filter((t) => t.color === actorColor)
          .every((t) => t.progress < 0);

        if (allInHome) {
          pushCommentary('roll_no_exit', actorColor, { roll: value });
        } else {
          pushCommentary('no_moves', actorColor, { roll: value });
        }

        // Si el humano saca mala tirada o se queda sin movimiento, un bot activo comenta brevemente
        if (actorPlayer && !actorPlayer.isBot) {
          const bots = curPlayers.filter((p) => p.active && p.isBot);
          if (bots.length > 0) {
            const speaker = bots[Math.floor(Math.random() * bots.length)];
            pushRivalTaunt(speaker.character, speaker.color, speaker.name, 'human_bad_roll');
          }
        }

        const nextColor =
          value === 6
            ? actorColor
            : getNextActiveColor(actorColor, stateRef.current.activeColors);
        window.setTimeout(() => {
          if (value === 6) {
            setCurrentRoll(null);
            setValidMoves([]);
            setPhase('waiting_roll');
          } else {
            advanceTurnTo(nextColor);
          }
        }, 1050);
        return;
      }

      // Si el humano saca 1 o 2 (incluso con fichas fuera), ocasionalmente un rival hace una broma breve
      if (actorPlayer && !actorPlayer.isBot && value <= 2 && Math.random() < 0.65) {
        const bots = curPlayers.filter((p) => p.active && p.isBot);
        if (bots.length > 0) {
          const speaker = bots[Math.floor(Math.random() * bots.length)];
          pushRivalTaunt(speaker.character, speaker.color, speaker.name, 'human_bad_roll');
        }
      }

      if (moves[0].type === 'exit_home') {
        pushCommentary('roll_five_exit', actorColor);
      }

      // Si solo hay un movimiento único obligatorio para humano, ejecutarlo tras breve lectura del dado
      setValidMoves(moves);
      setPhase('choosing_move');
      if (actorPlayer && !actorPlayer.isBot && moves.length === 1) {
        window.setTimeout(() => {
          if (stateRef.current.phase === 'choosing_move') {
            executeMoveRef.current(moves[0]);
          }
        }, 620);
      }
    },
    [advanceTurnTo, pushCommentary, pushRivalTaunt],
  );

  const handleRollDice = useCallback(() => {
    const {
      phase: curPhase,
      turnColor: actorColor,
      turnTransitioning: isBannerActive,
    } = stateRef.current;
    if (curPhase !== 'waiting_roll' || isBannerActive) return;
    setPhase('rolling');
    setCurrentRoll(null);
    setValidMoves([]);

    // Regla ronda 1: exactamente en la 1ª tirada de cada jugador, 70% de probabilidad de sacar un 5
    const preferFive = rollsTakenRef.current[actorColor] === 0 && Math.random() < 0.7;
    rollsTakenRef.current[actorColor] += 1;

    const auraHex = PLAYER_COLORS_META[actorColor].accentHex;
    sceneRef.current?.triggerDiceRoll(auraHex, preferFive);
  }, []);

  // Montar escena 3D una sola vez
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new ParchisSceneController(
      el,
      players,
      env,
      cupStyle,
      tokenShape,
      {
        onTokenClick: (color, tokenId) => {
          const {
            phase: curPhase,
            turnColor: curTurn,
            players: curPlayers,
            validMoves: curMoves,
          } = stateRef.current;
          if (curPhase !== 'choosing_move' || color !== curTurn) return;
          const activeP = curPlayers.find((p) => p.color === curTurn);
          if (activeP?.isBot) return;
          const found = curMoves.find((m) => m.tokenId === tokenId);
          if (found) executeMoveRef.current(found);
        },
        onDiceResult: (value) => {
          handleDiceResult(value);
        },
        onDiceClick: () => {
          const {
            phase: curPhase,
            turnColor: curTurn,
            players: curPlayers,
            turnTransitioning: isBannerActive,
          } = stateRef.current;
          const activeP = curPlayers.find((p) => p.color === curTurn);
          if (curPhase === 'waiting_roll' && !isBannerActive && activeP && !activeP.isBot) {
            handleRollDice();
          }
        },
      },
    );

    sceneRef.current = controller;
    return () => {
      controller.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincronizar fichas 3D
  useEffect(() => {
    sceneRef.current?.syncTokens(
      tokens,
      phase === 'choosing_move' ? validMoves : [],
      hoveredTokenId,
      (t) => getSlotInfoForToken(tokens, t),
    );
  }, [tokens, validMoves, phase, hoveredTokenId]);

  // Desactivar OrbitControls cuando hay algún modal abierto para garantizar scroll táctil móvil
  useEffect(() => {
    const modalOpen = showSetup || showRules || phase === 'finished';
    sceneRef.current?.setControlsEnabled(!modalOpen);
  }, [showSetup, showRules, phase]);

  // Ritmo pausado y natural para los turnos de los bots (espera a que termine la transición de turno)
  useEffect(() => {
    if (showSetup || showRules || turnTransitioning) return;
    if (!currentPlayer?.active || !currentPlayer.isBot) return;

    if (phase === 'waiting_roll') {
      const t = window.setTimeout(() => {
        handleRollDice();
      }, 1250);
      return () => window.clearTimeout(t);
    }

    if (phase === 'choosing_move' && validMoves.length > 0) {
      const t = window.setTimeout(() => {
        const chosen = chooseBotMove(tokens, turnColor, validMoves);
        executeMoveRef.current(chosen);
      }, 1200);
      return () => window.clearTimeout(t);
    }
  }, [
    phase,
    currentPlayer,
    validMoves,
    tokens,
    turnColor,
    showSetup,
    showRules,
    turnTransitioning,
    handleRollDice,
  ]);

  // Recordatorio amable si el humano tarda más de 11s sin tirar (sin auto-tirar nunca)
  useEffect(() => {
    if (showSetup || showRules || turnTransitioning || phase !== 'waiting_roll') return;
    if (!currentPlayer || currentPlayer.isBot) return;

    const timer = window.setTimeout(() => {
      pushCommentary('idle_reminder', turnColor);
    }, 11500);
    return () => window.clearTimeout(timer);
  }, [phase, turnColor, currentPlayer, showSetup, showRules, turnTransitioning, pushCommentary]);

  // Atajo con Barra Espaciadora para el jugador humano
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || showSetup || showRules) return;
      const {
        phase: curPhase,
        players: curPlayers,
        turnColor: curTurn,
        turnTransitioning: isBannerActive,
      } = stateRef.current;
      const activeP = curPlayers.find((p) => p.color === curTurn);
      if (curPhase === 'waiting_roll' && !isBannerActive && activeP && !activeP.isBot) {
        e.preventDefault();
        handleRollDice();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSetup, showRules, handleRollDice]);

  const handleStartNewGame = (cfg: {
    players: PlayerConfig[];
    preset: MatchPreset;
    humanColor: PlayerColor;
    humanCharacter: CharacterId;
    playerName: string;
    env: EnvironmentId;
    cup: CupStyleId;
    shape: TokenShapeId;
  }) => {
    if (tauntTimerRef.current !== null) {
      window.clearTimeout(tauntTimerRef.current);
      tauntTimerRef.current = null;
    }
    setRivalTaunt(null);

    rollsTakenRef.current = { yellow: 0, blue: 0, red: 0, green: 0 };

    const active = cfg.players.filter((p) => p.active).map((p) => p.color);
    const firstColor = active.includes(cfg.humanColor)
      ? cfg.humanColor
      : (active[0] ?? 'yellow');

    setPlayers(cfg.players);
    setPreset(cfg.preset);
    setHumanColor(cfg.humanColor);
    setHumanCharacter(cfg.humanCharacter);
    setPlayerName(cfg.playerName);
    setEnv(cfg.env);
    setCupStyle(cfg.cup);
    setTokenShape(cfg.shape);

    const freshTokens = createInitialTokens(active);
    setTokens(freshTokens);
    setTurnColor(firstColor);
    setCurrentRoll(null);
    setBonusQueue([]);
    setConsecutiveSixes(0);
    setLastMovedTokenId(null);
    setValidMoves([]);
    setWinner(null);
    setShowSetup(false);
    setPhase('waiting_roll');
    setCameraPreset('overview');

    const ctrl = sceneRef.current;
    if (ctrl) {
      ctrl.setPlayers(cfg.players);
      ctrl.setEnvironment(cfg.env);
      ctrl.setCupStyle(cfg.cup);
      ctrl.setTokenShape(cfg.shape);
      ctrl.setSeatColor(firstColor);
      ctrl.setActiveTurnColor(firstColor);
    }

    triggerTurnTransition();

    const firstP = cfg.players.find((p) => p.color === firstColor);
    const actor = firstP?.name ?? PLAYER_COLORS_META[firstColor].label;
    setCommentary(
      createCommentaryLine(firstP?.isBot ? 'turn_bot' : 'turn_human', firstColor, {
        actor,
        character: firstP?.character,
      }),
    );
  };

  // Manejadores de pulsación/arrastre del botón «Tira los dados»
  const canHumanRoll =
    !showSetup &&
    !showRules &&
    !turnTransitioning &&
    phase === 'waiting_roll' &&
    Boolean(currentPlayer && !currentPlayer.isBot);

  const handleRollPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canHumanRoll) return;
    isChargingManualRef.current = true;
    chargePointerIdRef.current = e.pointerId;
    lastDragYRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
    sceneRef.current?.beginManualCharge(PLAYER_COLORS_META[turnColor].accentHex);
  };

  const handleRollPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isChargingManualRef.current || chargePointerIdRef.current !== e.pointerId) return;
    const dy = e.clientY - lastDragYRef.current;
    lastDragYRef.current = e.clientY;
    sceneRef.current?.updateManualCharge(dy || 8);
  };

  const handleRollPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isChargingManualRef.current || chargePointerIdRef.current !== e.pointerId) return;
    isChargingManualRef.current = false;
    chargePointerIdRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (stateRef.current.phase !== 'waiting_roll') {
      sceneRef.current?.cancelManualCharge();
      return;
    }

    setPhase('rolling');
    setCurrentRoll(null);
    setValidMoves([]);

    const preferFive = rollsTakenRef.current[turnColor] === 0 && Math.random() < 0.7;
    rollsTakenRef.current[turnColor] += 1;

    sceneRef.current?.releaseChargedRoll(preferFive);
  };

  const handleRollPointerCancel = () => {
    if (!isChargingManualRef.current) return;
    isChargingManualRef.current = false;
    chargePointerIdRef.current = null;
    sceneRef.current?.cancelManualCharge();
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const cycleCameraPreset = () => {
    const order: CameraPreset[] = ['overview', 'top', 'dice'];
    const next = order[(order.indexOf(cameraPreset) + 1) % order.length];
    setCameraPreset(next);
    sceneRef.current?.setCameraPreset(next);
  };

  const activePlayersList = players.filter((p) => p.active);
  const activeSeatColor = currentPlayer && !currentPlayer.isBot ? currentPlayer.color : primaryHumanPlayer.color;
  const activeSeatPlayer =
    players.find((p) => p.color === activeSeatColor) ?? primaryHumanPlayer;
  const turnMeta = PLAYER_COLORS_META[turnColor];

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#120e0b] text-stone-100 select-none">
      {/* Canvas 3D fijo al fondo */}
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {/* Capa HUD no bloqueante */}
      <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4">
        {/* Fila superior: Marcador minimizable + Indicador de turno + Narrador + Botones rápidos */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col items-start gap-2">
            {/* Marcador de fichas minimizable */}
            <div className="pointer-events-auto rounded-2xl border border-white/12 bg-[#14100c]/90 shadow-lg overflow-hidden max-w-[235px] sm:max-w-[270px]">
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: turnMeta.accentHex }}
                />
                <span className="text-[11px] font-bold truncate">
                  {hudMinimized ? 'Marcador' : `Turno: ${currentPlayer?.name}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setHudMinimized((v) => !v)}
                className="p-1 rounded-lg bg-white/8 hover:bg-white/16 text-stone-200 cursor-pointer"
                aria-label={hudMinimized ? 'Expandir marcador' : 'Minimizar marcador'}
              >
                {hudMinimized ? <Plus className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
              </button>
            </div>

            {hudMinimized ? (
              <div className="flex items-center gap-2 px-2.5 pb-1.5 text-[11px] font-mono-num">
                {activePlayersList.map((p) => {
                  const cm = PLAYER_COLORS_META[p.color];
                  const goal = tokens.filter(
                    (t) => t.color === p.color && t.progress === 71,
                  ).length;
                  return (
                    <div
                      key={p.color}
                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md ${
                        p.color === turnColor ? 'bg-white/14' : 'bg-white/4'
                      }`}
                      title={p.name}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: cm.accentHex }}
                      />
                      <span className="font-bold text-stone-100">{goal}/4</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="px-2.5 pb-2.5 pt-1 space-y-1.5 border-t border-white/10">
                {activePlayersList.map((p) => {
                  const cm = PLAYER_COLORS_META[p.color];
                  const mine = tokens.filter((t) => t.color === p.color);
                  const home = mine.filter((t) => t.progress < 0).length;
                  const goal = mine.filter((t) => t.progress === 71).length;
                  const board = 4 - home - goal;
                  const isTurn = p.color === turnColor;
                  return (
                    <div
                      key={p.color}
                      className={`flex items-center gap-2 p-1.5 rounded-xl border ${
                        isTurn
                          ? 'border-amber-400/50 bg-amber-500/12'
                          : 'border-white/5 bg-white/4'
                      }`}
                    >
                      <HumanPortrait
                        character={p.character}
                        playerColor={p.color}
                        size={28}
                        active={isTurn}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold truncate leading-tight">
                          {p.name}
                        </div>
                        <div className="text-[10px] text-stone-400 font-mono-num">
                          Casa {home} · Tab {board} · Meta{' '}
                          <span style={{ color: cm.lightHex }} className="font-bold">
                            {goal}/4
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </div>

            {/* Indicador de turno: banner animado 1.5s que luego se acopla en esta esquina */}
            {!showSetup && phase !== 'setup' && phase !== 'finished' && currentPlayer && (
              <TurnIndicator
                player={currentPlayer}
                turnKey={turnKey}
                transitioning={turnTransitioning}
              />
            )}
          </div>

          {/* Narrador en desktop centrado */}
          <div className="hidden md:block flex-1 max-w-xl">
            <CommentatorBanner line={commentary} />
          </div>

          {/* Controles rápidos arriba derecha */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={cycleCameraPreset}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl border border-white/12 bg-[#14100c]/90 hover:bg-[#221b14] text-xs font-semibold cursor-pointer"
              title="Cambiar vista de cámara"
            >
              <Camera className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">
                {cameraPreset === 'overview'
                  ? 'Mesa'
                  : cameraPreset === 'top'
                    ? 'Cenital'
                    : 'Dado'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl border border-white/12 bg-[#14100c]/90 hover:bg-[#221b14] text-xs font-semibold cursor-pointer"
              title="Personalizar mundo, fichas y cubilete"
            >
              <Palette className="w-3.5 h-3.5 text-amber-300" />
              {customizeOpen ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className="p-2 rounded-xl border border-white/12 bg-[#14100c]/90 hover:bg-[#221b14] cursor-pointer"
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-300" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="p-2 rounded-xl border border-white/12 bg-[#14100c]/90 hover:bg-[#221b14] cursor-pointer"
              aria-label="Ver reglamento"
            >
              <BookOpen className="w-4 h-4 text-stone-200" />
            </button>

            <button
              type="button"
              onClick={() => setShowSetup(true)}
              className="p-2 rounded-xl border border-white/12 bg-[#14100c]/90 hover:bg-[#221b14] cursor-pointer"
              aria-label="Configurar partida"
            >
              <Settings2 className="w-4 h-4 text-stone-200" />
            </button>
          </div>
        </div>

        {/* Narrador en móvil bajo el marcador */}
        <div className="md:hidden mt-1.5">
          <CommentatorBanner line={commentary} />
        </div>

        {/* Panel rápido de personalización en partida */}
        {customizeOpen && (
          <div className="pointer-events-auto self-end mt-2 w-72 rounded-2xl border border-amber-400/25 bg-[#16120e]/95 p-3 shadow-2xl space-y-2.5">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1">
                Fichas 3D
              </div>
              <div className="grid grid-cols-3 gap-1">
                {TOKEN_SHAPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setTokenShape(s.id);
                      sceneRef.current?.setTokenShape(s.id);
                    }}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      tokenShape === s.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-white/10 bg-white/5 text-stone-300'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1">
                Escenario 360°
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['tavern', 'Taberna'],
                    ['cafe', 'Cafetería'],
                    ['garden', 'Jardín'],
                  ] as [EnvironmentId, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setEnv(id);
                      sceneRef.current?.setEnvironment(id);
                    }}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      env === id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-white/10 bg-white/5 text-stone-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1">
                Cubilete
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['leather', 'Cuero'],
                    ['royal', 'Real'],
                    ['neon', 'Cristal'],
                  ] as [CupStyleId, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setCupStyle(id);
                      sceneRef.current?.setCupStyle(id);
                    }}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      cupStyle === id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-white/10 bg-white/5 text-stone-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Zona inferior: Globos de diálogo rival + Selección rápida de fichas + Retrato humano & Botón "Tira los dados" */}
        <div className="mt-auto flex flex-col items-center gap-2">
          {/* Bocadillo de reacción de los rivales */}
          {rivalTaunt && (
            <div className="self-end sm:mr-2">
              <RivalTauntBubble taunt={rivalTaunt} />
            </div>
          )}

          {/* Selector de fichas movibles cuando hay más de una opción */}
          {phase === 'choosing_move' &&
            currentPlayer &&
            !currentPlayer.isBot &&
            validMoves.length > 0 && (
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl border border-amber-400/35 bg-[#15110d]/92 shadow-xl">
                <span className="text-[11px] font-bold text-amber-200 mr-1">
                  Elige ficha ({currentRoll}):
                </span>
                {validMoves.map((mv) => (
                  <button
                    key={mv.tokenId}
                    type="button"
                    onMouseEnter={() => setHoveredTokenId(mv.tokenId)}
                    onMouseLeave={() => setHoveredTokenId(null)}
                    onClick={() => executeMove(mv)}
                    className="px-2.5 py-1 rounded-xl border border-white/15 bg-white/10 hover:bg-amber-500/25 text-xs font-bold transition cursor-pointer"
                  >
                    Ficha #{mv.tokenId + 1}
                    {mv.capturedToken ? ' (Comer)' : mv.toProgress === 71 ? ' (Meta)' : ''}
                  </button>
                ))}
              </div>
            )}

          {/* Retrato de tu personaje + Botón principal "Tira los dados" justo debajo */}
          {!showSetup && phase !== 'finished' && (
            <div className="pointer-events-auto flex flex-col items-center">
              <div className="flex items-center gap-2.5 px-3 py-1.5 mb-1.5 rounded-2xl border border-white/12 bg-[#14100c]/92 shadow-lg">
                <HumanPortrait
                  character={activeSeatPlayer.character}
                  playerColor={activeSeatPlayer.color}
                  size={40}
                  active={turnColor === activeSeatPlayer.color}
                />
                <div className="leading-tight">
                  <div className="text-xs font-bold text-stone-100">
                    {activeSeatPlayer.name}
                  </div>
                  <div className="text-[11px] text-stone-400 flex items-center gap-1.5">
                    <span>
                      {turnColor === activeSeatPlayer.color && !currentPlayer?.isBot
                        ? turnTransitioning
                          ? 'Preparando turno...'
                          : phase === 'waiting_roll'
                            ? 'Tu turno para lanzar'
                            : phase === 'rolling'
                              ? 'Dado rodando...'
                              : phase === 'choosing_move'
                                ? 'Elige una ficha'
                                : 'Moviendo ficha...'
                        : `Turno de ${currentPlayer?.name}`}
                    </span>
                    {currentRoll !== null && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-mono-num font-bold">
                        Dado: {currentRoll}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!canHumanRoll}
                onPointerDown={handleRollPointerDown}
                onPointerMove={handleRollPointerMove}
                onPointerUp={handleRollPointerUp}
                onPointerCancel={handleRollPointerCancel}
                className={`min-w-[215px] sm:min-w-[240px] px-6 py-3 rounded-2xl font-display text-base sm:text-lg font-extrabold flex items-center justify-center gap-2.5 shadow-[0_14px_30px_rgba(0,0,0,0.55)] transition cursor-pointer ${
                  canHumanRoll
                    ? 'btn-roll-active text-[#1c1205] border border-amber-200/70'
                    : 'bg-[#221c17]/90 text-stone-400 border border-white/10 cursor-not-allowed'
                }`}
              >
                <Dices className="w-5 h-5" />
                Tira los dados
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modales */}
      {showSetup && (
        <SetupModal
          initialPlayers={players}
          initialPreset={preset}
          initialHumanColor={humanColor}
          initialHumanCharacter={humanCharacter}
          initialPlayerName={playerName}
          initialEnv={env}
          initialCup={cupStyle}
          initialShape={tokenShape}
          canClose={phase !== 'setup'}
          onClose={() => setShowSetup(false)}
          onStartGame={handleStartNewGame}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}

      {phase === 'finished' && winner && (
        <div className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-md rounded-3xl border border-amber-400/40 bg-[#18130f]/96 p-6 text-center shadow-2xl space-y-4">
            <div className="flex justify-center">
              <HumanPortrait
                character={
                  players.find((p) => p.color === winner)?.character ?? humanCharacter
                }
                playerColor={winner}
                size={84}
                active
              />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300 mb-1">
                <Trophy className="w-4 h-4" />
                Victoria en el Parchís
              </div>
              <h2 className="font-display text-2xl font-extrabold text-amber-100">
                ¡{players.find((p) => p.color === winner)?.name} gana la partida!
              </h2>
              <p className="text-xs text-stone-400 mt-1">
                Las cuatro fichas han coronado la Meta central.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSetup(true)}
              className="w-full py-3 rounded-2xl font-display font-bold text-[#1a1207] bg-gradient-to-r from-amber-300 to-orange-400 flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Jugar otra partida
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
