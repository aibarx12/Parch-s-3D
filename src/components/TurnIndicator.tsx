import React from 'react';
import { PLAYER_COLORS_META, PlayerConfig } from '../game/types';
import { HumanPortrait } from './HumanPortrait';

interface TurnIndicatorProps {
  player: PlayerConfig;
  turnKey: number;
  transitioning: boolean;
}

export const TurnIndicator: React.FC<TurnIndicatorProps> = ({
  player,
  turnKey,
  transitioning,
}) => {
  const colorMeta = PLAYER_COLORS_META[player.color];

  if (transitioning) {
    return (
      <div
        key={`banner-${turnKey}`}
        className="pointer-events-none fixed inset-x-0 top-[20%] sm:top-[18%] z-20 flex justify-center px-4"
        aria-live="polite"
      >
        <div
          className="turn-banner-enter flex items-center gap-3.5 px-5 py-3.5 rounded-3xl border-2 bg-[#16120e]/95 shadow-[0_22px_54px_rgba(0,0,0,0.78)] max-w-sm w-full sm:w-auto"
          style={{ borderColor: colorMeta.accentHex }}
        >
          <HumanPortrait
            character={player.character}
            playerColor={player.color}
            size={54}
            active
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: colorMeta.accentHex }}
              />
              <span
                className="text-[11px] font-bold uppercase tracking-widest"
                style={{ color: colorMeta.lightHex }}
              >
                Color {colorMeta.label}
              </span>
            </div>
            <div className="font-display text-xl sm:text-2xl font-extrabold text-amber-50 truncate leading-tight">
              Turno de {player.name}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      key={`dock-${turnKey}`}
      className="turn-dock-enter pointer-events-none inline-flex items-center gap-2 px-2.5 py-1.5 rounded-2xl border bg-[#14100c]/92 shadow-[0_10px_28px_rgba(0,0,0,0.52)] max-w-[235px] sm:max-w-[270px]"
      style={{ borderColor: `${colorMeta.accentHex}80` }}
      aria-live="polite"
    >
      <HumanPortrait
        character={player.character}
        playerColor={player.color}
        size={32}
        active
      />
      <div className="min-w-0 leading-tight">
        <div className="flex items-center gap-1">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: colorMeta.accentHex }}
          />
          <span
            className="text-[10px] font-bold uppercase tracking-wider"
            style={{ color: colorMeta.lightHex }}
          >
            {colorMeta.label}
          </span>
        </div>
        <div className="text-xs sm:text-[13px] font-bold text-amber-50 truncate">
          Turno de {player.name}
        </div>
      </div>
    </div>
  );
};
