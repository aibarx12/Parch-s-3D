import React from 'react';
import { MessageCircle } from 'lucide-react';
import { RivalTaunt } from '../game/taunts';
import { PLAYER_COLORS_META } from '../game/types';
import { HumanPortrait } from './HumanPortrait';

interface RivalTauntBubbleProps {
  taunt: RivalTaunt | null;
}

export const RivalTauntBubble: React.FC<RivalTauntBubbleProps> = ({ taunt }) => {
  if (!taunt) return null;

  const colorMeta = PLAYER_COLORS_META[taunt.color];

  return (
    <div
      key={taunt.id}
      className="taunt-pop pointer-events-none max-w-[270px] sm:max-w-[310px] flex items-start gap-2.5 px-3 py-2 rounded-2xl border bg-[#16120f]/95 shadow-[0_12px_28px_rgba(0,0,0,0.58)]"
      style={{ borderColor: `${colorMeta.accentHex}66` }}
    >
      <HumanPortrait
        character={taunt.character}
        playerColor={taunt.color}
        size={38}
        active
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 mb-0.5">
          <MessageCircle
            className="w-3 h-3 shrink-0"
            style={{ color: colorMeta.accentHex }}
          />
          <span
            className="text-[11px] font-extrabold tracking-wide truncate"
            style={{ color: colorMeta.lightHex }}
          >
            {taunt.name}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-stone-400">
            · {colorMeta.label}
          </span>
        </div>
        <p className="text-xs text-stone-100 leading-snug font-medium">
          “{taunt.text}”
        </p>
      </div>
    </div>
  );
};
