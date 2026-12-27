import React, { useMemo, useState } from 'react';
import {
  Bot,
  Crown,
  Dices,
  Flame,
  Play,
  Sparkles,
  Trees,
  Users,
  X,
} from 'lucide-react';
import {
  assignUniqueCharacters,
  CharacterId,
  CupStyleId,
  EnvironmentId,
  getActiveColorsForBots,
  HUMAN_CHARACTERS,
  MatchPreset,
  PLAYER_COLORS_META,
  PlayerColor,
  PlayerConfig,
  SELECTABLE_CHARACTERS,
  TOKEN_SHAPES,
  TokenShapeId,
  TURN_ORDER,
} from '../game/types';
import { HumanPortrait } from './HumanPortrait';

interface SetupModalProps {
  initialPlayers: PlayerConfig[];
  initialPreset: MatchPreset;
  initialHumanColor: PlayerColor;
  initialHumanCharacter: CharacterId;
  initialPlayerName: string;
  initialEnv: EnvironmentId;
  initialCup: CupStyleId;
  initialShape: TokenShapeId;
  canClose: boolean;
  onClose: () => void;
  onStartGame: (config: {
    players: PlayerConfig[];
    preset: MatchPreset;
    humanColor: PlayerColor;
    humanCharacter: CharacterId;
    playerName: string;
    env: EnvironmentId;
    cup: CupStyleId;
    shape: TokenShapeId;
  }) => void;
}

const PRESET_OPTIONS: {
  id: MatchPreset;
  label: string;
  sub: string;
  icon: React.ReactNode;
}[] = [
  { id: '1v1', label: '1 vs 1', sub: 'Duelo directo', icon: <Bot className="w-3.5 h-3.5" /> },
  { id: '1v2', label: '1 vs 2', sub: 'Mesa a 3', icon: <Bot className="w-3.5 h-3.5" /> },
  { id: '1v3', label: '1 vs 3', sub: 'Mesa completa', icon: <Bot className="w-3.5 h-3.5" /> },
  { id: 'local', label: 'Local', sub: '2 a 4 humanos', icon: <Users className="w-3.5 h-3.5" /> },
];

const ENV_OPTIONS: {
  id: EnvironmentId;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: 'tavern', label: 'Taberna', icon: <Flame className="w-3.5 h-3.5" /> },
  { id: 'cafe', label: 'Cafetería', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'garden', label: 'Jardín Zen', icon: <Trees className="w-3.5 h-3.5" /> },
];

const CUP_OPTIONS: { id: CupStyleId; label: string }[] = [
  { id: 'leather', label: 'Cuero' },
  { id: 'royal', label: 'Real Oro' },
  { id: 'neon', label: 'Cristal' },
];

export const SetupModal: React.FC<SetupModalProps> = ({
  initialPlayers,
  initialPreset,
  initialHumanColor,
  initialHumanCharacter,
  initialPlayerName,
  initialEnv,
  initialCup,
  initialShape,
  canClose,
  onClose,
  onStartGame,
}) => {
  const [preset, setPreset] = useState<MatchPreset>(initialPreset);
  const [humanColor, setHumanColor] = useState<PlayerColor>(initialHumanColor);
  const [humanCharacter, setHumanCharacter] = useState<CharacterId>(initialHumanCharacter);
  const [customName, setCustomName] = useState<string>(initialPlayerName);
  const [env, setEnv] = useState<EnvironmentId>(initialEnv);
  const [cup, setCup] = useState<CupStyleId>(initialCup);
  const [shape, setShape] = useState<TokenShapeId>(initialShape);
  const [localActive, setLocalActive] = useState<Record<PlayerColor, boolean>>(() => {
    const map: Record<PlayerColor, boolean> = {
      yellow: true,
      blue: true,
      red: true,
      green: true,
    };
    for (const p of initialPlayers) {
      map[p.color] = p.active;
    }
    return map;
  });

  const trimmedCustomName = customName.trim();

  const previewPlayers = useMemo<PlayerConfig[]>(() => {
    const assigned = assignUniqueCharacters(humanColor, humanCharacter);
    if (preset === 'local') {
      return TURN_ORDER.map((color) => {
        const ch = assigned[color];
        const isPrimaryHuman = color === humanColor;
        return {
          color,
          character: ch,
          name: isPrimaryHuman
            ? trimmedCustomName || HUMAN_CHARACTERS[ch].name
            : HUMAN_CHARACTERS[ch].name,
          isBot: false,
          active: localActive[color],
        };
      });
    }
    const botCount: 1 | 2 | 3 = preset === '1v1' ? 1 : preset === '1v2' ? 2 : 3;
    const activeSet = new Set(getActiveColorsForBots(humanColor, botCount));
    return TURN_ORDER.map((color) => {
      const ch = assigned[color];
      const isHuman = color === humanColor;
      return {
        color,
        character: ch,
        name: isHuman ? trimmedCustomName || HUMAN_CHARACTERS[ch].name : HUMAN_CHARACTERS[ch].name,
        isBot: !isHuman,
        active: activeSet.has(color),
      };
    });
  }, [preset, humanColor, humanCharacter, trimmedCustomName, localActive]);

  const activeCount = previewPlayers.filter((p) => p.active).length;

  const toggleLocalColor = (color: PlayerColor) => {
    if (preset !== 'local') return;
    setLocalActive((prev) => {
      const next = { ...prev, [color]: !prev[color] };
      const count = TURN_ORDER.filter((c) => next[c]).length;
      if (count < 2) return prev;
      return next;
    });
  };

  const handleStart = () => {
    try {
      window.localStorage.setItem('parchis_player_name', trimmedCustomName);
    } catch {
      // Ignorar si el almacenamiento local no está disponible
    }
    onStartGame({
      players: previewPlayers,
      preset,
      humanColor,
      humanCharacter,
      playerName: trimmedCustomName,
      env,
      cup,
      shape,
    });
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-2.5 sm:p-4 bg-black/72">
      <div className="relative w-full max-w-2xl max-h-[90dvh] touch-scroll rounded-3xl border border-amber-500/30 bg-[#18130f]/96 text-stone-100 shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
        {/* Cabecera sticky ligera */}
        <div className="flex items-center justify-between px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
              <Crown className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-amber-100 leading-tight">
                Parchís Clásico 3D
              </h1>
              <p className="text-[11px] sm:text-xs text-stone-400">
                Elige tu jugador, rivalidad en mesa, fichas y escenario 360°
              </p>
            </div>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/12 text-stone-300 transition"
              aria-label="Cerrar configuración"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {/* Campo de nombre personalizado + Selector de personaje */}
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="player-custom-name"
                  className="text-xs font-bold uppercase tracking-wider text-amber-300"
                >
                  Tu nombre
                </label>
                <span className="text-[11px] text-stone-400">
                  {trimmedCustomName
                    ? `Usando "${trimmedCustomName}" en la mesa`
                    : `Por defecto: ${HUMAN_CHARACTERS[humanCharacter].name}`}
                </span>
              </div>
              <div className="relative">
                <input
                  id="player-custom-name"
                  type="text"
                  maxLength={18}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Escribe tu nombre..."
                  className="w-full px-3.5 py-2.5 pr-9 rounded-xl border border-white/15 bg-black/35 text-sm font-semibold text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-400 transition"
                />
                {customName.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCustomName('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-white/10 cursor-pointer"
                    aria-label="Borrar nombre"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  1. Tu personaje en la mesa
                </span>
                <span className="text-[11px] text-stone-400">
                  {HUMAN_CHARACTERS[humanCharacter].trait}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {SELECTABLE_CHARACTERS.map((charId) => {
                  const meta = HUMAN_CHARACTERS[charId];
                  const selected = humanCharacter === charId;
                  const cardLabel = selected && trimmedCustomName ? trimmedCustomName : meta.name;
                  return (
                    <button
                      key={charId}
                      type="button"
                      onClick={() => setHumanCharacter(charId)}
                      className={`flex flex-col items-center p-2 rounded-2xl border transition cursor-pointer ${
                        selected
                          ? 'border-amber-400 bg-amber-500/18 shadow-[0_0_16px_rgba(251,191,36,0.22)]'
                          : 'border-white/10 bg-white/4 hover:bg-white/8'
                      }`}
                    >
                      <HumanPortrait
                        character={charId}
                        playerColor={selected ? humanColor : undefined}
                        size={48}
                        variant="card"
                        active={selected}
                      />
                      <span className="mt-1.5 text-xs font-bold text-stone-100 truncate max-w-full">
                        {cardLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. Modo de partida + Tu color */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
                2. Participantes
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_OPTIONS.map((opt) => {
                  const active = preset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPreset(opt.id)}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/18 text-amber-100'
                          : 'border-white/10 bg-white/4 text-stone-300 hover:bg-white/8'
                      }`}
                    >
                      <span className="text-amber-300">{opt.icon}</span>
                      <div>
                        <div className="text-xs font-bold leading-tight">{opt.label}</div>
                        <div className="text-[10px] text-stone-400">{opt.sub}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
                3. Tu color y asiento
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {TURN_ORDER.map((c) => {
                  const cm = PLAYER_COLORS_META[c];
                  const isMine = humanColor === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setHumanColor(c);
                        if (preset === 'local') {
                          setLocalActive((prev) => ({ ...prev, [c]: true }));
                        }
                      }}
                      className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border transition cursor-pointer ${
                        isMine
                          ? 'border-white bg-white/15 shadow-md'
                          : 'border-white/10 bg-white/4 hover:bg-white/8'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-white/40 mb-1"
                        style={{ backgroundColor: cm.hex }}
                      />
                      <span className="text-[11px] font-bold">{cm.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Vista previa de la mesa */}
          <div className="rounded-2xl border border-white/10 bg-black/28 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-300">
                Mesa actual ({activeCount} jugadores)
              </span>
              {preset === 'local' && (
                <span className="text-[10px] text-amber-300">
                  Pulsa un asiento para activar/desactivar
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {previewPlayers.map((p) => {
                const cm = PLAYER_COLORS_META[p.color];
                return (
                  <button
                    key={p.color}
                    type="button"
                    disabled={preset !== 'local'}
                    onClick={() => toggleLocalColor(p.color)}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-left transition ${
                      p.active
                        ? 'border-white/15 bg-white/6 opacity-100'
                        : 'border-white/5 bg-white/2 opacity-40'
                    } ${preset === 'local' ? 'cursor-pointer hover:bg-white/10' : 'cursor-default'}`}
                  >
                    <HumanPortrait
                      character={p.character}
                      playerColor={p.color}
                      size={32}
                      active={p.active}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{p.name}</div>
                      <div className="text-[10px] flex items-center gap-1 text-stone-400">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: cm.accentHex }}
                        />
                        {p.active
                          ? p.color === humanColor
                            ? 'Tú · Humano'
                            : p.isBot
                              ? 'Bot IA'
                              : 'Humano'
                          : 'Inactivo'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Modelo de fichas 3D */}
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
              4. Diseño de fichas 3D
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {TOKEN_SHAPES.map((s) => {
                const active = shape === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setShape(s.id)}
                    className={`px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-500/18 text-amber-100'
                        : 'border-white/10 bg-white/4 text-stone-300 hover:bg-white/8'
                    }`}
                  >
                    <div className="text-xs font-bold">{s.label}</div>
                    <div className="text-[10px] text-stone-400 leading-tight">{s.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Escenario 360° y Cubilete */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
                5. Escenario 360°
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {ENV_OPTIONS.map((e) => {
                  const active = env === e.id;
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setEnv(e.id)}
                      className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/18 text-amber-100'
                          : 'border-white/10 bg-white/4 text-stone-300 hover:bg-white/8'
                      }`}
                    >
                      {e.icon}
                      {e.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
                6. Cubilete
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {CUP_OPTIONS.map((c) => {
                  const active = cup === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCup(c.id)}
                      className={`flex items-center justify-center gap-1 px-2 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/18 text-amber-100'
                          : 'border-white/10 bg-white/4 text-stone-300 hover:bg-white/8'
                      }`}
                    >
                      <Dices className="w-3.5 h-3.5" />
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Botón de comienzo */}
          <button
            type="button"
            onClick={handleStart}
            className="w-full py-3.5 rounded-2xl font-display text-base sm:text-lg font-extrabold text-[#1a1207] bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 shadow-[0_12px_28px_rgba(245,158,11,0.35)] hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            Empezar partida en 3D
          </button>
        </div>
      </div>
    </div>
  );
};
