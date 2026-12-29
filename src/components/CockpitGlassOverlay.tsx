import React from 'react';
import type { BikeCC, WeatherMode } from '../game/types';

interface CockpitGlassOverlayProps {
  visible: boolean;
  bike: BikeCC;
  weather: WeatherMode;
  speedKmh: number;
  gear: number;
  steerAngle: number; // radians
}

/**
 * Realistic First-Person Glass & Cockpit Frame Overlay for ALL player vehicles:
 * - Pushpa 2 Pajero SUV: tinted windshield glass, A-pillars, rear-view mirror, Pushpa decal, live turning steering wheel & wipers in rain
 * - Pushpa 2 Auto-Rickshaw: curved glass windshield, black frame, top canvas overhang, center wiper, live handlebar tilt & meter
 * - Bikes & Scooters (100/125/250/350/500): curved polycarbonate helmet visor glass + subtle sheen + rain streaks
 */
export const CockpitGlassOverlay: React.FC<CockpitGlassOverlayProps> = ({
  visible,
  bike,
  weather,
  speedKmh,
  gear,
  steerAngle,
}) => {
  if (!visible) return null;

  const isRain = weather === 'rain';
  const isNight = weather === 'night';
  const steerDeg = Math.max(-55, Math.min(55, (steerAngle * 180) / Math.PI * 1.9));

  const glassTint = isNight
    ? 'rgba(110, 155, 195, 0.08)'
    : isRain
    ? 'rgba(145, 185, 205, 0.14)'
    : 'rgba(190, 228, 240, 0.10)';

  const rainStreakLayer = isRain && (
    <div
      className="absolute inset-0 pointer-events-none opacity-45"
      style={{
        backgroundImage:
          'repeating-linear-gradient(106deg, rgba(225,245,255,0.28) 0px, rgba(225,245,255,0.28) 1px, transparent 1px, transparent 34px), radial-gradient(circle at 22% 32%, rgba(255,255,255,0.5) 0 2px, transparent 3px), radial-gradient(circle at 74% 44%, rgba(255,255,255,0.45) 0 2.5px, transparent 3.5px), radial-gradient(circle at 48% 20%, rgba(255,255,255,0.4) 0 1.8px, transparent 2.8px)',
      }}
    />
  );

  // === 1. PUSHPA 2 PAJERO SUV FIRST-PERSON WINDSHIELD GLASS & COCKPIT ===
  if (bike === 'pajero') {
    return (
      <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden select-none">
        {/* Real tinted laminated glass pane + diagonal sky reflection */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(118deg, rgba(255,255,255,0.16) 0%, ${glassTint} 26%, transparent 52%, rgba(255,255,255,0.08) 76%, ${glassTint} 100%)`,
            boxShadow: 'inset 0 0 90px rgba(0,0,0,0.42)',
          }}
        />
        {rainStreakLayer}

        {/* Top laminated sun-visor tint band */}
        <div
          className="absolute top-0 left-0 right-0 h-[10vh]"
          style={{
            background: 'linear-gradient(180deg, rgba(14,24,26,0.72) 0%, rgba(18,36,42,0.34) 70%, transparent 100%)',
          }}
        />

        {/* Interior Rear-View Mirror at Top-Center */}
        <div className="absolute top-[2.5vh] left-1/2 -translate-x-1/2 flex flex-col items-center">
          <div className="w-1.5 h-[3vh] bg-[#16191b]" />
          <div className="w-[150px] sm:w-[210px] h-[36px] sm:h-[46px] rounded-xl bg-[#181d20] border-[3px] border-[#0e1113] shadow-2xl overflow-hidden flex items-center justify-center">
            <div
              className="w-full h-full opacity-75"
              style={{
                background: 'linear-gradient(180deg, #4b6174 0%, #7d6d5f 55%, #2b3035 100%)',
              }}
            />
          </div>
        </div>

        {/* Left & Right A-Pillars */}
        <div className="absolute top-0 bottom-0 left-0 w-[26px] sm:w-[44px] bg-gradient-to-r from-[#0d1012] via-[#1c2124] to-[#0e1113] skew-x-[7deg] -translate-x-3 shadow-2xl" />
        <div className="absolute top-0 bottom-0 right-0 w-[26px] sm:w-[44px] bg-gradient-to-l from-[#0d1012] via-[#1c2124] to-[#0e1113] -skew-x-[7deg] translate-x-3 shadow-2xl" />

        {/* Subtle PUSHPA 2 glass corner decal */}
        <div className="absolute top-[11vh] right-[48px] px-2.5 py-0.5 rounded border border-[#f6c927]/40 bg-black/30 font-cond text-[10px] sm:text-xs font-black tracking-[0.18em] text-[#ffe170]/75 uppercase">
          PUSHPA 2 · PAJERO
        </div>

        {/* Rain wiper blade silhouettes */}
        {isRain && (
          <>
            <div className="absolute bottom-[13vh] left-[28%] w-[24vw] h-[5px] bg-[#0f1214]/90 origin-left -rotate-[18deg] animate-pulse rounded-full" />
            <div className="absolute bottom-[13vh] left-[58%] w-[22vw] h-[5px] bg-[#0f1214]/90 origin-left -rotate-[22deg] animate-pulse rounded-full" />
          </>
        )}

        {/* Bottom Sculpted SUV Dashboard & Live Turning Steering Wheel */}
        <div className="absolute bottom-0 left-0 right-0 h-[14vh] min-h-[78px] bg-gradient-to-t from-[#090b0d] via-[#181c20] to-[#23282e] border-t-2 border-white/10 shadow-[0_-10px_40px_rgba(0,0,0,0.65)]">
          {/* Instrument cluster glow */}
          <div className="absolute top-2.5 right-[22%] sm:right-[28%] px-4 py-1.5 rounded-xl bg-black/80 border border-[#f6c927]/35 flex items-center gap-3">
            <span className="font-display text-xl sm:text-2xl text-[#f6c927] tabular-nums leading-none">{speedKmh}</span>
            <span className="font-cond text-[10px] text-white/60 uppercase">KM/H</span>
            <span className="px-2 py-0.5 rounded bg-[#c4242c] font-cond text-xs font-black text-white">
              {gear < 0 ? 'R' : gear === 0 ? 'N' : gear}
            </span>
          </div>
          {/* Live Turning Leather Steering Wheel (Right-Hand Drive side!) */}
          <div
            className="absolute -bottom-[52px] right-[18%] sm:right-[24%] w-[165px] h-[165px] sm:w-[210px] sm:h-[210px] rounded-full border-[14px] sm:border-[18px] border-[#15181b] shadow-2xl flex items-center justify-center transition-transform duration-75"
            style={{ transform: `rotate(${steerDeg}deg)` }}
          >
            <div className="w-full h-[10px] bg-[#1c2024] rounded-full flex items-center justify-center">
              <div className="w-11 h-11 rounded-full bg-[#111315] border-2 border-[#f6c927] flex items-center justify-center font-cond text-[9px] font-black text-[#e02828]">
                P2
              </div>
            </div>
            <div className="absolute bottom-0 w-[12px] h-1/2 bg-[#1c2024]" />
          </div>
        </div>
      </div>
    );
  }

  // === 2. PUSHPA 2 AUTO-RICKSHAW CURVED GLASS WINDSHIELD ===
  if (bike === 'auto') {
    return (
      <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden select-none">
        {/* Clear curved auto windshield glass sheen */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(124deg, rgba(255,255,255,0.18) 0%, ${glassTint} 30%, transparent 56%, rgba(255,255,255,0.10) 80%)`,
            boxShadow: 'inset 0 0 80px rgba(0,0,0,0.45)',
          }}
        />
        {rainStreakLayer}

        {/* Top Pushpa 2 Red/Black Canvas Canopy Overhang */}
        <div className="absolute top-0 left-0 right-0 h-[9vh] bg-gradient-to-b from-[#170909] via-[#2b0f12] to-[#110a0a] border-b-4 border-[#d92626] flex items-end justify-center pb-1.5 shadow-2xl">
          <span className="font-cond text-[11px] sm:text-xs font-black tracking-[0.28em] text-[#f6c927]/85 uppercase">
            PUSHPA 2 · THE RULE · AUTO
          </span>
        </div>

        {/* Left & Right Black Steel Windshield Frame Pillars */}
        <div className="absolute top-0 bottom-0 left-0 w-[22px] sm:w-[34px] bg-[#141719] border-r-2 border-[#d92626]/70 shadow-2xl" />
        <div className="absolute top-0 bottom-0 right-0 w-[22px] sm:w-[34px] bg-[#141719] border-l-2 border-[#d92626]/70 shadow-2xl" />

        {/* Single Center Auto Wiper Blade */}
        <div
          className="absolute top-[9vh] left-1/2 -translate-x-1/2 w-[5px] h-[22vh] bg-[#121518]/85 origin-top rounded-full"
          style={{ transform: `translateX(-50%) rotate(${isRain ? '24deg' : '6deg'})` }}
        />

        {/* Subtle corner sticker inside glass */}
        <div className="absolute top-[12vh] left-[42px] px-2 py-0.5 rounded bg-[#a81c20]/60 border border-[#f6c927]/50 font-cond text-[10px] font-bold tracking-widest text-[#ffe89c] uppercase">
          WILD FIRE
        </div>

        {/* Lower Red/Yellow Steel Cowl & Live Center Handlebar */}
        <div className="absolute bottom-0 left-0 right-0 h-[11vh] min-h-[64px] bg-gradient-to-t from-[#121315] via-[#a61c22] to-[#c4242c] border-t-4 border-[#f6c927] flex items-center justify-center shadow-[0_-8px_32px_rgba(0,0,0,0.6)]">
          <div
            className="flex items-center gap-12 sm:gap-20 transition-transform duration-75"
            style={{ transform: `rotate(${steerDeg * 0.45}deg)` }}
          >
            <div className="w-[72px] sm:w-[100px] h-[16px] rounded-full bg-[#191b1d] border-2 border-[#404448] shadow-lg" />
            <div className="px-3 py-1 rounded-full bg-black/85 border border-[#f6c927]/60 flex items-center gap-2">
              <span className="font-display text-lg text-[#f6c927] tabular-nums leading-none">{speedKmh}</span>
              <span className="font-cond text-[9px] text-white/65">KM/H</span>
            </div>
            <div className="w-[72px] sm:w-[100px] h-[16px] rounded-full bg-[#191b1d] border-2 border-[#404448] shadow-lg" />
          </div>
        </div>
      </div>
    );
  }

  // === 3. MOTORCYCLES & SCOOTERS — REAL HELMET VISOR & WINDSCREEN GLASS ===
  return (
    <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden select-none">
      {/* Curved polycarbonate visor glass reflection */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(8,14,18,0.62) 100%), linear-gradient(122deg, rgba(255,255,255,0.14) 0%, ${glassTint} 25%, transparent 48%, rgba(255,255,255,0.06) 76%)`,
        }}
      />
      {rainStreakLayer}

      {/* Top helmet visor dark brow seal */}
      <div
        className="absolute top-0 left-0 right-0 h-[11vh]"
        style={{
          background: 'linear-gradient(180deg, rgba(10,12,14,0.88) 0%, rgba(16,22,26,0.42) 60%, transparent 100%)',
        }}
      />

      {/* Subtle corner visor decal */}
      <div className="absolute top-[11vh] right-6 px-2 py-0.5 rounded bg-black/35 border border-[#f6c927]/35 font-cond text-[10px] font-bold tracking-[0.18em] text-[#ffe170]/75 uppercase">
        PUSHPA · {bike === 125 ? 'SCOOTER' : `${bike}CC`}
      </div>

      {/* Curved lower chin-guard / handlebar mirror edge */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[9vh] min-h-[52px]"
        style={{
          background: 'linear-gradient(0deg, rgba(10,12,14,0.92) 0%, rgba(16,18,20,0.52) 65%, transparent 100%)',
        }}
      >
        <div
          className="mx-auto mt-1 w-fit flex items-center gap-10 sm:gap-14 transition-transform duration-75"
          style={{ transform: `rotate(${steerDeg * 0.35}deg)` }}
        >
          <div className="w-[56px] sm:w-[82px] h-[11px] rounded-full bg-[#181b1f] border border-white/15" />
          <div className="w-[10px] h-[10px] rounded-full bg-[#f6c927]/70" />
          <div className="w-[56px] sm:w-[82px] h-[11px] rounded-full bg-[#181b1f] border border-white/15" />
        </div>
      </div>
    </div>
  );
};
