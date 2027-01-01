import React, { useEffect, useRef } from 'react';
import { LogOut } from 'lucide-react';
import type { GameOptions } from '../game/types';
import type { ShiftModeKind, ShiftWeather } from './ShiftModeModal';

interface GandhipuramCityViewProps {
  opts?: GameOptions;
  landmarkStart?: string;
  shiftMode?: ShiftModeKind;
  initialWeather?: ShiftWeather;
  radioPlaying?: boolean;
  isDesktopDevice?: boolean;
  forceLandscape?: boolean;
  onEarnCash?: (amount: number) => void;
  onToggleRadio?: () => void;
  onExit: () => void;
}

/**
 * Full, exact, unmodified GTA Kanpur (Kanpur: Bhaukaal City) game mounted as Shift Mode.
 * PC / Laptop only (strictly hidden on all Android & iOS mobile devices in App.tsx).
 */
export const GandhipuramCityView: React.FC<GandhipuramCityViewProps> = ({ onExit }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    // Auto-focus the Kanpur WebGL canvas frame so keyboard controls work right away
    const t = window.setTimeout(() => {
      iframeRef.current?.focus();
    }, 200);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0c0f]">
      <iframe
        ref={iframeRef}
        src="/kanpur-game/play.html"
        title="GTA Kanpur — Shift Mode"
        className="w-full h-full border-0 block bg-[#0b0c0f]"
        allow="autoplay; fullscreen; gamepad; pointer-lock"
        allowFullScreen
      />

      {/* Floating Exit button back to Coimbatore Main Menu */}
      <button
        onClick={onExit}
        title="Return to Main Menu"
        className="absolute top-3 right-3 z-50 flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0b0c0f]/82 hover:bg-[#be242c] text-white border border-white/25 backdrop-blur-sm font-cond text-xs font-bold tracking-wider shadow-2xl transition-colors cursor-pointer"
      >
        <LogOut className="w-3.5 h-3.5" />
        <span>EXIT SHIFT MODE</span>
      </button>
    </div>
  );
};
