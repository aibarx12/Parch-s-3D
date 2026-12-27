import React, { useEffect, useState } from 'react';
import { Mic, Sparkles } from 'lucide-react';
import { CommentaryLine } from '../game/commentator';
import { soundEngine } from '../game/soundEngine';
import { HUMAN_CHARACTERS, PLAYER_COLORS_META } from '../game/types';
import { HumanPortrait } from './HumanPortrait';

interface CommentatorBannerProps {
  line: CommentaryLine | null;
}

export const CommentatorBanner: React.FC<CommentatorBannerProps> = ({ line }) => {
  const [displayedText, setDisplayedText] = useState('');
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (!line) {
      setDisplayedText('');
      setTyping(false);
      return;
    }

    const fullText = line.text;
    let idx = 0;
    setDisplayedText('');
    setTyping(true);

    const timer = window.setInterval(() => {
      idx += 2;
      if (idx >= fullText.length) {
        setDisplayedText(fullText);
        setTyping(false);
        window.clearInterval(timer);
      } else {
        setDisplayedText(fullText.slice(0, idx));
        if (idx % 6 === 0) {
          soundEngine.playTypewriterTick();
        }
      }
    }, 24);

    return () => window.clearInterval(timer);
  }, [line]);

  if (!line) return null;

  const colorMeta = PLAYER_COLORS_META[line.color];
  const charMeta = line.character ? HUMAN_CHARACTERS[line.character] : null;
  const speakerName = line.actorName ?? charMeta?.name;
  const moodTag =
    line.mood === 'victory'
      ? 'FINAL'
      : line.mood === 'cheering'
        ? 'JUGADA'
        : line.mood === 'excited'
          ? 'ACCIÓN'
          : line.mood === 'shocked'
            ? 'GIRO'
            : line.mood === 'impatient'
              ? 'TURNO'
              : 'MESA';

  return (
    <div className="pointer-events-none flex justify-center w-full px-2">
      <div
        key={line.id}
        className="commentator-pop max-w-xl w-full flex items-center gap-2.5 sm:gap-3 px-3 py-2 rounded-2xl border border-amber-400/25 bg-[#15110d]/92 shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
      >
        {line.character ? (
          <HumanPortrait
            character={line.character}
            playerColor={line.color}
            size={40}
            active={typing}
          />
        ) : (
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border border-amber-400/40"
            style={{ backgroundColor: `${colorMeta.hex}33` }}
          >
            <Mic className="w-4 h-4 text-amber-300" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: colorMeta.accentHex }}
            />
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
              {speakerName ? `${speakerName} · ${moodTag}` : `Narrador · ${moodTag}`}
            </span>
            {typing && <Sparkles className="w-3 h-3 text-amber-300" />}
          </div>
          <p className="text-xs sm:text-sm font-semibold text-amber-50 leading-snug">
            {displayedText}
            {typing && <span className="inline-block w-1.5 h-3.5 ml-0.5 bg-amber-300 align-middle" />}
          </p>
        </div>
      </div>
    </div>
  );
};
