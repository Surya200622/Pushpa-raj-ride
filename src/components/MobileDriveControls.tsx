import React from 'react';
import { ChevronLeft, ChevronRight, Flame, Megaphone } from 'lucide-react';
import type { BikeCC } from '../game/types';
import { TouchSteeringWheel } from './TouchSteeringWheel';

interface SharedTouchBaseProps {
  bike: BikeCC;
  touchSize: number;
  gear: number;
  hornReady: boolean;
  onHoldKey: (k: 'Up' | 'Down' | 'Left' | 'Right', down: boolean) => void;
  onHonk: () => void;
}

export interface MobileLeftControlsProps extends SharedTouchBaseProps {
  wheelieActive?: boolean;
  onWheelie?: (down: boolean) => void;
}

export interface MobileRightControlsProps extends SharedTouchBaseProps {
  forceLandscape: boolean;
  onSteer: (value: number) => void;
}

export const MobileLeftControls: React.FC<MobileLeftControlsProps> = ({
  bike,
  touchSize,
  gear,
  hornReady,
  wheelieActive = false,
  onHoldKey,
  onHonk,
  onWheelie,
}) => {
  const touchRowHeight = Math.round(48 * touchSize);
  const showWheelie = Boolean(onWheelie && bike !== 'auto' && bike !== 'pajero');

  return (
    <div
      className="relative pointer-events-auto touch-none select-none flex items-end"
      style={{ height: `${touchRowHeight}px` }}
    >
      <div
        className="flex items-center gap-2"
        style={{
          transform: `scale(${touchSize})`,
          transformOrigin: 'bottom left',
        }}
      >
        {bike === 'pajero' ? (
          <>
            <button
              onPointerDown={() => onHoldKey('Up', true)}
              onPointerUp={() => onHoldKey('Up', false)}
              onPointerLeave={() => onHoldKey('Up', false)}
              onPointerCancel={() => onHoldKey('Up', false)}
              className="px-5 h-12 rounded-xl bg-[#126b49] border border-white/15 text-[#f5f1e6] font-cond text-sm sm:text-base font-bold tracking-wider active:bg-[#17835a] shadow-lg"
            >
              GAS
            </button>
            <button
              onPointerDown={() => onHoldKey('Down', true)}
              onPointerUp={() => onHoldKey('Down', false)}
              onPointerLeave={() => onHoldKey('Down', false)}
              onPointerCancel={() => onHoldKey('Down', false)}
              className="px-4 h-12 rounded-xl bg-[#be242c]/95 border border-white/15 text-[#f5f1e6] font-cond text-sm sm:text-base font-bold tracking-wider active:bg-[#d42f36] shadow-lg"
            >
              {gear < 0 ? 'REV' : 'BRAKE / R'}
            </button>
            <button
              aria-label="Horn"
              onClick={onHonk}
              className={`w-12 h-12 rounded-xl border flex items-center justify-center shadow-lg transition-opacity ${
                hornReady
                  ? 'bg-[#101714]/90 border-white/14 text-[#f5f1e6] active:bg-[#d9a843] active:text-[#0a0f0d]'
                  : 'bg-[#101714]/55 border-white/8 text-white/35'
              }`}
            >
              <Megaphone className="w-5 h-5" />
            </button>
          </>
        ) : (
          <>
            <button
              aria-label="Steer left"
              onPointerDown={() => onHoldKey('Left', true)}
              onPointerUp={() => onHoldKey('Left', false)}
              onPointerLeave={() => onHoldKey('Left', false)}
              onPointerCancel={() => onHoldKey('Left', false)}
              className="w-16 h-12 rounded-xl bg-[#101714]/90 border border-white/14 flex items-center justify-center text-[#f5f1e6] active:bg-[#d9a843] active:text-[#0a0f0d] shadow-lg"
            >
              <ChevronLeft className="w-7 h-7" />
            </button>
            <button
              aria-label="Steer right"
              onPointerDown={() => onHoldKey('Right', true)}
              onPointerUp={() => onHoldKey('Right', false)}
              onPointerLeave={() => onHoldKey('Right', false)}
              onPointerCancel={() => onHoldKey('Right', false)}
              className="w-16 h-12 rounded-xl bg-[#101714]/90 border border-white/14 flex items-center justify-center text-[#f5f1e6] active:bg-[#d9a843] active:text-[#0a0f0d] shadow-lg"
            >
              <ChevronRight className="w-7 h-7" />
            </button>
            {showWheelie && onWheelie && (
              <button
                aria-label="Wheelie boost"
                onPointerDown={() => onWheelie(true)}
                onPointerUp={() => onWheelie(false)}
                onPointerLeave={() => onWheelie(false)}
                onPointerCancel={() => onWheelie(false)}
                className={`w-12 h-12 rounded-xl border flex items-center justify-center shadow-lg transition-colors ${
                  wheelieActive
                    ? 'bg-[#be242c] border-white/25 text-[#f5f1e6]'
                    : 'bg-[#101714]/90 border-white/14 text-[#e8c166] active:bg-[#be242c] active:text-[#f5f1e6]'
                }`}
              >
                <Flame className="w-5 h-5" />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export const MobileRightControls: React.FC<MobileRightControlsProps> = ({
  bike,
  touchSize,
  gear,
  hornReady,
  forceLandscape,
  onHoldKey,
  onHonk,
  onSteer,
}) => {
  const touchRowHeight = Math.round(48 * touchSize);

  if (bike === 'pajero') {
    return (
      <TouchSteeringWheel
        scale={touchSize}
        forceLandscape={forceLandscape}
        onSteer={onSteer}
      />
    );
  }

  return (
    <div
      className="relative pointer-events-auto touch-none select-none flex items-end"
      style={{ height: `${touchRowHeight}px` }}
    >
      <div
        className="flex items-center gap-2"
        style={{
          transform: `scale(${touchSize})`,
          transformOrigin: 'bottom right',
        }}
      >
        <button
          aria-label="Horn"
          onClick={onHonk}
          className={`w-12 h-12 rounded-xl border flex items-center justify-center shadow-lg transition-opacity ${
            hornReady
              ? 'bg-[#101714]/90 border-white/14 text-[#f5f1e6] active:bg-[#d9a843] active:text-[#0a0f0d]'
              : 'bg-[#101714]/55 border-white/8 text-white/35'
          }`}
        >
          <Megaphone className="w-5 h-5" />
        </button>
        <button
          onPointerDown={() => onHoldKey('Down', true)}
          onPointerUp={() => onHoldKey('Down', false)}
          onPointerLeave={() => onHoldKey('Down', false)}
          onPointerCancel={() => onHoldKey('Down', false)}
          className="px-4 h-12 rounded-xl bg-[#be242c]/95 border border-white/15 text-[#f5f1e6] font-cond text-sm sm:text-base font-bold tracking-wider active:bg-[#d42f36] shadow-lg"
        >
          {gear < 0 ? 'REV' : 'BRAKE / R'}
        </button>
        <button
          onPointerDown={() => onHoldKey('Up', true)}
          onPointerUp={() => onHoldKey('Up', false)}
          onPointerLeave={() => onHoldKey('Up', false)}
          onPointerCancel={() => onHoldKey('Up', false)}
          className="px-5 h-12 rounded-xl bg-[#126b49] border border-white/15 text-[#f5f1e6] font-cond text-sm sm:text-base font-bold tracking-wider active:bg-[#17835a] shadow-lg"
        >
          GAS
        </button>
      </div>
    </div>
  );
};
