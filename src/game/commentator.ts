import { CharacterId, PlayerColor } from './types';

export type CommentatorMood =
  | 'neutral'
  | 'excited'
  | 'mischievous'
  | 'shocked'
  | 'cheering'
  | 'impatient'
  | 'victory';

export type CommentaryEvent =
  | 'turn_human'
  | 'turn_bot'
  | 'roll_five_exit'
  | 'roll_no_exit'
  | 'roll_six'
  | 'triple_six'
  | 'capture_by_human'
  | 'capture_human_victim'
  | 'capture_bot_vs_bot'
  | 'barrier_created'
  | 'barrier_broken'
  | 'near_goal'
  | 'goal_reached'
  | 'victory'
  | 'idle_reminder'
  | 'no_moves';

export interface CommentaryLine {
  id: number;
  text: string;
  mood: CommentatorMood;
  color: PlayerColor;
  character?: CharacterId;
  actorName?: string;
}

interface CommentaryCtx {
  actor: string;
  victim?: string;
  roll?: number;
  character?: CharacterId;
}

const POOLS: Record<
  CommentaryEvent,
  { mood: CommentatorMood; lines: ((ctx: CommentaryCtx) => string)[] }
> = {
  turn_human: {
    mood: 'neutral',
    lines: [
      ({ actor }) => `¡Tu turno, ${actor}! Pulsa «Tira los dados» cuando quieras.`,
      ({ actor }) => `Toda la mesa te mira, ${actor}. ¡A por un 5 o un 6!`,
      ({ actor }) => `Te toca lanzar, ${actor}. Tú mandas con el cubilete.`,
    ],
  },
  turn_bot: {
    mood: 'mischievous',
    lines: [
      ({ actor }) => `${actor} coge el cubilete frente a ti y prepara su tirada...`,
      ({ actor }) => `Turno para ${actor}. Ojo, que juega con mucha picardía.`,
      ({ actor }) => `${actor} estudia el tablero antes de agitar el dado...`,
    ],
  },
  roll_five_exit: {
    mood: 'excited',
    lines: [
      ({ actor }) => `¡Un 5 perfecto! ${actor} saca ficha de casa y entra en juego.`,
      ({ actor }) => `¡Puerta abierta con un 5! ${actor} ya pisa el tablero.`,
      ({ actor }) => `¡Salió el 5! ${actor} pone una nueva ficha en la casilla de salida.`,
    ],
  },
  roll_no_exit: {
    mood: 'shocked',
    lines: [
      ({ actor, roll }) => `Salió un ${roll}... ${actor} tendrá que esperar al 5 en el próximo turno.`,
      ({ actor, roll }) => `¡Ay, un ${roll}! Las fichas de ${actor} siguen esperando en casa.`,
      ({ actor, roll }) => `${roll} en el dado: hoy el 5 se hace de rogar para ${actor}.`,
    ],
  },
  roll_six: {
    mood: 'excited',
    lines: [
      ({ actor }) => `¡SEIS! ${actor} avanza con fuerza y gana tirada extra.`,
      ({ actor }) => `¡Toma 6! ${actor} repite lanzamiento con sonrisa de oreja a oreja.`,
      ({ actor }) => `¡Un 6 de libro para ${actor}! Y todavía vuelve a tirar.`,
    ],
  },
  triple_six: {
    mood: 'shocked',
    lines: [
      ({ actor }) => `¡TRIPLE SEIS! Demasiada suerte junta para ${actor}: ¡ficha de vuelta a casa!`,
      ({ actor }) => `¡Tres seises seguidos! El reglamento castiga a ${actor}.`,
      ({ actor }) => `¡Tres 6! La última ficha de ${actor} regresa a casa.`,
    ],
  },
  capture_by_human: {
    mood: 'cheering',
    lines: [
      ({ actor, victim }) => `¡JUGADA MAESTRA! ${actor} se come a ${victim} y cuenta +20 casillas.`,
      ({ actor, victim }) => `¡Directo a casa, ${victim}! ${actor} celebra la captura y suma veinte.`,
      ({ actor, victim }) => `¡Qué golpe, ${actor}! ${victim} vuelve a empezar y tú avanzas 20.`,
    ],
  },
  capture_human_victim: {
    mood: 'shocked',
    lines: [
      ({ actor }) => `¡${actor} te ha comido la ficha y se lleva +20 casillas!`,
      ({ actor }) => `¡Sin compasión! ${actor} te manda a casa y avanza veinte.`,
      ({ actor }) => `¡Menudo susto! ${actor} no perdonó esa casilla.`,
    ],
  },
  capture_bot_vs_bot: {
    mood: 'mischievous',
    lines: [
      ({ actor, victim }) => `¡Duelo en la mesa! ${actor} se come a ${victim} y avanza 20.`,
      ({ actor, victim }) => `¡Qué pique! ${actor} envía a ${victim} de vuelta a casa.`,
    ],
  },
  barrier_created: {
    mood: 'mischievous',
    lines: [
      ({ actor }) => `¡Paso cerrado! ${actor} levanta una barrera en el tablero.`,
      ({ actor }) => `${actor} planta puente y frena el avance de los rivales.`,
      ({ actor }) => `¡Muro firme! Nadie puede cruzar la barrera de ${actor}.`,
    ],
  },
  barrier_broken: {
    mood: 'excited',
    lines: [
      ({ actor }) => `¡Se abre la barrera! ${actor} despeja el camino.`,
      ({ actor }) => `${actor} levanta su puente: ¡vía libre de nuevo!`,
    ],
  },
  near_goal: {
    mood: 'excited',
    lines: [
      ({ actor }) => `¡Recta final! ${actor} ya entra en su pasillo hacia la Meta.`,
      ({ actor }) => `¡A un paso de coronar! ${actor} pisa la zona segura de color.`,
      ({ actor }) => `¡Ojo en la mesa! ${actor} está a punto de meter ficha en Meta.`,
    ],
  },
  goal_reached: {
    mood: 'cheering',
    lines: [
      ({ actor }) => `¡EN LA META! ${actor} corona su ficha y suma +10 casillas.`,
      ({ actor }) => `¡Ficha dentro para ${actor}! Aplausos en la mesa y diez pasos extra.`,
      ({ actor }) => `¡Clavada exacta! ${actor} celebra en el centro y cuenta 10.`,
    ],
  },
  victory: {
    mood: 'victory',
    lines: [
      ({ actor }) => `¡CAMPEONATO EN LA MESA! ${actor} gana la partida de Parchís.`,
      ({ actor }) => `¡Partida redonda! ${actor} lleva sus cuatro fichas hasta la Meta.`,
    ],
  },
  idle_reminder: {
    mood: 'impatient',
    lines: [
      ({ actor }) => `Oye ${actor}, tus amigos esperan... ¡Dale a «Tira los dados»!`,
      ({ actor }) => `¿Pensando la estrategia, ${actor}? ¡El cubilete está listo!`,
      ({ actor }) => `Tu turno sigue activo, ${actor}. ¡Lanza cuando quieras!`,
    ],
  },
  no_moves: {
    mood: 'neutral',
    lines: [
      ({ actor, roll }) => `${actor} saca ${roll}, pero no tiene movimientos libres. Pasa turno.`,
      ({ actor, roll }) => `Con ese ${roll} no puede mover ${actor}. ¡Siguiente jugador!`,
    ],
  },
};

let commentarySeq = 1;
const lastPickedIndex: Partial<Record<CommentaryEvent, number>> = {};

export function createCommentaryLine(
  event: CommentaryEvent,
  color: PlayerColor,
  ctx: CommentaryCtx,
): CommentaryLine {
  const pool = POOLS[event];
  const prevIdx = lastPickedIndex[event] ?? -1;
  let idx = Math.floor(Math.random() * pool.lines.length);
  if (pool.lines.length > 1 && idx === prevIdx) {
    idx = (idx + 1) % pool.lines.length;
  }
  lastPickedIndex[event] = idx;

  return {
    id: commentarySeq++,
    text: pool.lines[idx](ctx),
    mood: pool.mood,
    color,
    character: ctx.character,
    actorName: ctx.actor,
  };
}
