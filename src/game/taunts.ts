import { CharacterId, HUMAN_CHARACTERS, PlayerColor } from './types';

export type TauntEvent =
  | 'bot_captured_human'
  | 'human_captured_bot'
  | 'bot_roll_six'
  | 'bot_barrier'
  | 'bot_goal'
  | 'human_bad_roll';

export interface RivalTaunt {
  id: number;
  character: CharacterId;
  color: PlayerColor;
  name: string;
  text: string;
}

const CHARACTER_TAUNTS: Record<CharacterId, Record<TauntEvent, string[]>> = {
  lucia: {
    bot_captured_human: [
      '¡Uy, qué despiste! Tu ficha vuelve a casa con estilo.',
      'Lo siento cielo, esa casilla ya tenía dueña.',
    ],
    human_captured_bot: [
      '¡Ey! Eso no estaba en mi guion... ¡ya me la pagarás!',
      'Disfruta esos veinte pasos, que voy a por ti.',
    ],
    bot_roll_six: [
      '¡Un 6 impecable! Y repito tirada, faltaría más.',
      '¡Mira cómo rueda ese seis! Qué elegancia.',
    ],
    bot_barrier: [
      'Aduana cerrada por aquí. ¡A buscar otra ruta!',
      'Puente puesto y a otra cosa.',
    ],
    bot_goal: [
      '¡Directa a la Meta! Otra que ya descansa en el centro.',
      '¡Clavada perfecta! Y diez pasitos extra.',
    ],
    human_bad_roll: [
      '¿En serio? Con ese número no vas muy lejos...',
      'Jajaja, hoy el dado te está dando la espalda.',
    ],
  },
  mateo: {
    bot_captured_human: [
      'Estaba calculado al milímetro: +20 para mí.',
      'Matemática pura: casilla abierta, ficha capturada.',
    ],
    human_captured_bot: [
      'Mmm... un movimiento estadísticamente imprevisto.',
      'Bien jugado, pero la partida aún es larga.',
    ],
    bot_roll_six: [
      '¡Seis exacto! Probabilidad a mi favor.',
      'Un 6 y turno extra. La estrategia funciona.',
    ],
    bot_barrier: [
      'Bloqueo táctico activado. No se pasa.',
      'Barrera formada; replantea tu ruta.',
    ],
    bot_goal: [
      '¡Eficiencia máxima! Ficha en Meta y +10.',
      'Cuenta exacta hasta el centro. Siguiente objetivo.',
    ],
    human_bad_roll: [
      'Mala varianza con el dado, ¿eh?',
      'Con esa tirada poco margen táctico queda...',
    ],
  },
  carmen: {
    bot_captured_human: [
      'Ay cariño, no te duermas en esa casilla.',
      '¡Para casa! Años de experiencia no perdonan.',
    ],
    human_captured_bot: [
      '¡Serás pillo! Esa me la guardo para luego.',
      '¡A mí no me vas a asustar con una captura!',
    ],
    bot_roll_six: [
      '¡Seis! Aprende cómo se agita el cubilete.',
      '¡Otro seis! Hoy tengo la muñeca fina.',
    ],
    bot_barrier: [
      'Aquí no pasa ni el aire. ¡A esperar!',
      '¡Puente bien firme! A ver cómo lo saltas.',
    ],
    bot_goal: [
      '¡Adentro! Una menos y diez pasitos de regalo.',
      '¡Qué puntería! Así se cierra una ficha.',
    ],
    human_bad_roll: [
      '¿Eso es todo? ¡Agita con más ganas!',
      'Uy, qué tirada tan tímida... ¡jajaja!',
    ],
  },
  diego: {
    bot_captured_human: [
      '¡Boom! ¡Para casa sin billete de vuelta!',
      '¡Toma ya! Veinte casillas gratis, colega.',
    ],
    human_captured_bot: [
      '¡Eh, eso ha dolido! Prepárate que voy con todo.',
      '¡Buena esa, pero ahora me toca remontar!',
    ],
    bot_roll_six: [
      '¡SEIS! ¡Esto se pone eléctrico!',
      '¡Otro 6 para la cuenta! No hay quien me pare.',
    ],
    bot_barrier: [
      '¡Muro levantado! Busca otro camino.',
      '¡Cerrado el paso! Te toca dar la vuelta.',
    ],
    bot_goal: [
      '¡GOOOL! Ficha en la Meta y +10 extra.',
      '¡Pum, clavada! Ya huelo la victoria.',
    ],
    human_bad_roll: [
      'Uf, vaya tropezón con ese dado...',
      'Jajaja, ¡así no me alcanzas ni mañana!',
    ],
  },
  nora: {
    bot_captured_human: [
      '¡Ups! Te tocó volver a empezar, lo siento mucho.',
      '¡Atrapado! Qué bien me vienen estas veinte.',
    ],
    human_captured_bot: [
      '¡Nooo, justo cuando iba tan tranquila!',
      '¡Qué faena! Ahora tendré que vengarme.',
    ],
    bot_roll_six: [
      '¡Un 6! Qué alegría, vuelvo a tirar.',
      '¡Seis mágico! Hoy los dados están de buen humor.',
    ],
    bot_barrier: [
      'Montamos campamento aquí un ratito.',
      'Barrera lista, ¡a ver quién pasa primero!',
    ],
    bot_goal: [
      '¡Qué gusto! Ficha a salvo en la Meta.',
      '¡Dentro! Y diez casillas extra de propina.',
    ],
    human_bad_roll: [
      'Ánimo, en la próxima seguro que sale el bueno...',
      '¡Uy! Ese número no ayuda mucho, ¿verdad?',
    ],
  },
  hugo: {
    bot_captured_human: [
      '¡Hala, de vuelta al punto de partida!',
      'No se puede dejar una ficha tan solita por ahí.',
    ],
    human_captured_bot: [
      '¡Me cachis! Me pillaste distraído.',
      'Buen golpe, pero aún queda mucha partida.',
    ],
    bot_roll_six: [
      '¡Un 6 como una catedral! Repito tirada.',
      '¡Bien lanzado! Vamos con ese seis.',
    ],
    bot_barrier: [
      'Aquí mando yo: barrera puesta.',
      'Paso cortado. A buscar atajo por otro lado.',
    ],
    bot_goal: [
      '¡A la saca! Otra ficha dentro de la Meta.',
      '¡Exacto! Y diez casillas más de regalo.',
    ],
    human_bad_roll: [
      'Ja, vaya numerito... ¡mejor suerte luego!',
      'Con eso poco vas a avanzar este turno.',
    ],
  },
};

let tauntSeq = 1;
const lastTauntIdx: Record<string, number> = {};

export function createRivalTaunt(
  character: CharacterId,
  color: PlayerColor,
  customName: string | undefined,
  event: TauntEvent,
): RivalTaunt {
  const pool = CHARACTER_TAUNTS[character][event];
  const key = `${character}:${event}`;
  const prev = lastTauntIdx[key] ?? -1;
  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && idx === prev) {
    idx = (idx + 1) % pool.length;
  }
  lastTauntIdx[key] = idx;

  return {
    id: tauntSeq++,
    character,
    color,
    name: customName || HUMAN_CHARACTERS[character].name,
    text: pool[idx],
  };
}
