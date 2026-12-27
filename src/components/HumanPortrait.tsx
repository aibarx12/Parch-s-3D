import React, { useId } from 'react';
import {
  CharacterId,
  HUMAN_CHARACTERS,
  PLAYER_COLORS_META,
  PlayerColor,
} from '../game/types';

interface HumanPortraitProps {
  character: CharacterId;
  playerColor?: PlayerColor;
  size?: number;
  variant?: 'circle' | 'card';
  active?: boolean;
  className?: string;
}

export const HumanPortrait: React.FC<HumanPortraitProps> = ({
  character,
  playerColor,
  size = 44,
  variant = 'circle',
  active = false,
  className = '',
}) => {
  const gradientId = useId();
  const charMeta = HUMAN_CHARACTERS[character];
  const colorMeta = playerColor ? PLAYER_COLORS_META[playerColor] : null;
  const ringHex = colorMeta ? colorMeta.accentHex : charMeta.accentHex;

  const isCircle = variant === 'circle';
  const radiusClass = isCircle ? 'rounded-full' : 'rounded-xl';

  return (
    <div
      className={`relative shrink-0 overflow-hidden select-none bg-gradient-to-b from-[#2b241d] to-[#171310] ${radiusClass} ${className}`}
      style={{
        width: size,
        height: size,
        border: `2px solid ${ringHex}`,
        boxShadow: active
          ? `0 0 14px ${ringHex}99, inset 0 0 8px rgba(255,255,255,0.14)`
          : '0 2px 8px rgba(0,0,0,0.45)',
      }}
      title={charMeta.name}
    >
      <svg
        viewBox="0 0 64 64"
        className="w-full h-full block"
        aria-label={charMeta.name}
      >
        {/* Fondo sutil personalizado */}
        <defs>
          <radialGradient id={gradientId} cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor={ringHex} stopOpacity="0.28" />
            <stop offset="100%" stopColor="#171310" stopOpacity="0.95" />
          </radialGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#${gradientId})`} />

        {/* Cabello trasero (Melena de Nora o rizos de Lucía) */}
        {character === 'nora' && (
          <path
            d="M15 28 C14 42, 16 54, 21 56 L43 56 C48 54, 50 42, 49 28 Z"
            fill={charMeta.hairHex}
          />
        )}
        {character === 'lucia' && (
          <g fill={charMeta.hairHex}>
            <circle cx="17" cy="30" r="6" />
            <circle cx="47" cy="30" r="6" />
            <circle cx="16" cy="38" r="5" />
            <circle cx="48" cy="38" r="5" />
          </g>
        )}
        {character === 'carmen' && (
          <circle cx="32" cy="11" r="8" fill={charMeta.hairHex} />
        )}

        {/* Hombros y atuendo */}
        <path
          d="M10 64 C11 50, 20 45, 32 45 C44 45, 53 50, 54 64 Z"
          fill={charMeta.outfitHex}
        />

        {/* Detalles de cuello / prenda */}
        {character === 'lucia' && (
          <path
            d="M20 47 Q32 54 44 47 L41 55 Q32 60 23 55 Z"
            fill={charMeta.secondaryHex}
          />
        )}
        {character === 'mateo' && (
          <polygon points="24,46 40,46 32,57" fill={charMeta.secondaryHex} />
        )}
        {character === 'diego' && (
          <g>
            <path
              d="M20 46 Q32 54 44 46"
              fill="none"
              stroke={charMeta.secondaryHex}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <rect x="16" y="45" width="6" height="9" rx="2.5" fill="#111827" />
            <rect x="42" y="45" width="6" height="9" rx="2.5" fill="#111827" />
          </g>
        )}
        {character === 'nora' && (
          <rect
            x="21"
            y="49"
            width="22"
            height="15"
            rx="3"
            fill={charMeta.secondaryHex}
          />
        )}
        {character === 'hugo' && (
          <polygon points="26,46 38,46 32,58" fill="#f8f6f0" />
        )}

        {/* Cuello y orejas */}
        <rect x="27" y="38" width="10" height="10" rx="4" fill={charMeta.skinHex} />
        <circle cx="18" cy="30" r="3.5" fill={charMeta.skinHex} />
        <circle cx="46" cy="30" r="3.5" fill={charMeta.skinHex} />

        {/* Pendientes dorados de Carmen */}
        {character === 'carmen' && (
          <g fill="none" stroke="#eab308" strokeWidth="1.8">
            <circle cx="18" cy="35" r="2.4" />
            <circle cx="46" cy="35" r="2.4" />
          </g>
        )}

        {/* Rostro */}
        <ellipse cx="32" cy="29" rx="13.5" ry="15" fill={charMeta.skinHex} />

        {/* Pecas sutiles de Nora */}
        {character === 'nora' && (
          <g fill="#b45309" opacity="0.55">
            <circle cx="24" cy="32" r="0.9" />
            <circle cx="26.5" cy="33" r="0.8" />
            <circle cx="38" cy="32" r="0.9" />
            <circle cx="40" cy="33" r="0.8" />
          </g>
        )}

        {/* Barba cuidada de Hugo */}
        {character === 'hugo' && (
          <path
            d="M19 30 C19 42, 25 45, 32 45 C39 45, 45 42, 45 30 C43 34, 38 36, 32 36 C26 36, 21 34, 19 30 Z"
            fill={charMeta.hairHex}
          />
        )}

        {/* Ojos y cejas */}
        <g fill="#18181b">
          <circle cx="26" cy="28.5" r="2.1" />
          <circle cx="38" cy="28.5" r="2.1" />
        </g>
        <g fill="#ffffff">
          <circle cx="26.6" cy="27.8" r="0.65" />
          <circle cx="38.6" cy="27.8" r="0.65" />
        </g>
        <path
          d="M22.5 24 Q26 22.5 29.2 24.2"
          fill="none"
          stroke={charMeta.hairHex}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M34.8 24.2 Q38 22.5 41.5 24"
          fill="none"
          stroke={charMeta.hairHex}
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* Sonrisa */}
        <path
          d="M27.5 36.2 Q32 39.2 36.5 36.2"
          fill="none"
          stroke={character === 'hugo' ? '#e7d6c6' : '#7c3f2c'}
          strokeWidth="1.7"
          strokeLinecap="round"
        />

        {/* Gafas */}
        {character === 'lucia' && (
          <g fill="none" stroke="#eab308" strokeWidth="1.7">
            <circle cx="26" cy="28.5" r="4.3" />
            <circle cx="38" cy="28.5" r="4.3" />
            <line x1="30.3" y1="28.5" x2="33.7" y2="28.5" />
          </g>
        )}
        {character === 'mateo' && (
          <g fill="none" stroke="#18181b" strokeWidth="1.9">
            <rect x="21" y="25" width="9.5" height="6.8" rx="1.6" />
            <rect x="33.5" y="25" width="9.5" height="6.8" rx="1.6" />
            <line x1="30.5" y1="28" x2="33.5" y2="28" />
          </g>
        )}

        {/* Peinados / Sombreros superiores */}
        {character === 'lucia' && (
          <g>
            <path
              d="M16 21 C18 11, 45 9, 49 20 C41 18, 24 19, 16 21 Z"
              fill={charMeta.outfitHex}
            />
            <ellipse
              cx="34"
              cy="13"
              rx="14"
              ry="5.5"
              transform="rotate(-8 34 13)"
              fill={charMeta.outfitHex}
            />
          </g>
        )}
        {character === 'mateo' && (
          <path
            d="M18 23 C18 12, 46 10, 46 23 C42 18, 30 16, 18 23 Z"
            fill={charMeta.hairHex}
          />
        )}
        {character === 'carmen' && (
          <path
            d="M18 23 C18 13, 46 13, 46 23 C40 19, 24 19, 18 23 Z"
            fill={charMeta.hairHex}
          />
        )}
        {character === 'diego' && (
          <g>
            <path d="M18 22 C19 11, 45 11, 46 22 Z" fill="#ea580c" />
            <path d="M25 21 L52 19 L49 23 L24 23 Z" fill="#9a3412" />
          </g>
        )}
        {character === 'nora' && (
          <g>
            <path
              d="M18 24 C19 12, 45 12, 46 24 C40 19, 24 19, 18 24 Z"
              fill={charMeta.hairHex}
            />
            <path
              d="M19 20 Q32 16 45 20"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </g>
        )}
        {character === 'hugo' && (
          <g>
            <path d="M21 19 L24 8 L40 8 L43 19 Z" fill="#3f1d0b" />
            <rect x="22" y="16" width="20" height="3" fill={charMeta.secondaryHex} />
            <ellipse cx="32" cy="19.5" rx="18" ry="3.2" fill="#291206" />
          </g>
        )}
      </svg>
    </div>
  );
};
