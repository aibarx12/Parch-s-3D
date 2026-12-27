import React from 'react';
import { BookOpen, X } from 'lucide-react';

interface RulesModalProps {
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-3 bg-black/75">
      <div className="w-full max-w-lg max-h-[90dvh] touch-scroll rounded-3xl border border-amber-500/30 bg-[#18130f]/96 text-stone-100 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-300" />
            <h2 className="font-display text-lg font-bold text-amber-100">
              Reglamento del Parchís Español
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/12 text-stone-300 cursor-pointer"
            aria-label="Cerrar reglas"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="space-y-3 text-xs sm:text-sm text-stone-200 leading-relaxed">
          <li>
            <strong className="text-amber-300">Salida con 5:</strong> Si tienes fichas en casa y tu casilla de salida tiene hueco (&lt; 2 fichas), al sacar un <strong>5</strong> sale automáticamente una ficha al tablero.
          </li>
          <li>
            <strong className="text-amber-300">Repetición con 6 y Triple 6:</strong> Sacar un <strong>6</strong> otorga otra tirada. Tres <strong>6</strong> seguidos devuelven a casa la última ficha movida (salvo que ya esté en su pasillo final).
          </li>
          <li>
            <strong className="text-amber-300">Barreras (Puentes):</strong> Dos fichas en una misma casilla bloquean el paso a todas las demás. Si sacas un <strong>6</strong> y tienes una barrera propia, es obligatorio abrirla.
          </li>
          <li>
            <strong className="text-amber-300">Casillas Seguras:</strong> Las 4 salidas y las 8 estrellas son seguras; en ellas no se puede comer ninguna ficha.
          </li>
          <li>
            <strong className="text-amber-300">Comer (+20) y Meta (+10):</strong> Capturar una ficha rival fuera de seguro la envía a casa y te premia con <strong>+20 casillas</strong>. Meter ficha exacta en la Meta suma <strong>+10 casillas</strong>.
          </li>
          <li>
            <strong className="text-amber-300">Controles 3D:</strong> Arrastra para orbitar los 360°, pellizca o usa la rueda para zoom, y pulsa <strong>«Tira los dados»</strong> (o barra espaciadora) en tu turno.
          </li>
        </ul>
      </div>
    </div>
  );
};
