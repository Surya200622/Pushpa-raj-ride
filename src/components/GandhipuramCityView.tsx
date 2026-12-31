import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  LogOut,
  Megaphone,
  Moon,
  Music,
  Navigation,
  Sunrise,
  Sunset,
} from 'lucide-react';
import {
  CITY_EW_ROADS,
  CITY_LANDMARKS,
  CITY_NS_ROADS,
  GandhipuramCityEngine,
  type GandhipuramCitySnapshot,
} from '../game/gandhipuramCity';
import { GANDHIPURAM_RAILWAY_Z } from '../game/gandhipuramTrain';
import type { GameOptions, InputKeys } from '../game/types';
import type { ShiftModeKind, ShiftWeather } from './ShiftModeModal';

interface GandhipuramCityViewProps {
  opts: GameOptions;
  landmarkStart?: string;
  shiftMode: ShiftModeKind;
  initialWeather: ShiftWeather;
  radioPlaying: boolean;
  isDesktopDevice: boolean;
  onEarnCash: (amount: number) => void;
  onToggleRadio: () => void;
  onExit: () => void;
}

const EMPTY_SNAP: GandhipuramCitySnapshot = {
  speedKmh: 0,
  gear: 0,
  streetName: 'Gandhipuram Main Blvd',
  streetTamil: 'காந்திபுரம் முதன்மை சாலை',
  x: -5.5,
  z: 42,
  yaw: 0,
  weather: 'evening',
  shiftMode: 'evening',
  shiftTimeLeft: 600,
  shiftCash: 0,
  ridesDone: 0,
  ridePhase: 'pickup',
  targetName: 'Gandhipuram Bus Stand',
  targetTamil: 'மத்திய பேருந்து நிலையம்',
  targetX: -6.2,
  targetZ: -64,
  targetDist: 106,
  gpsPath: [],
  fareMeter: 0,
  lastPayout: null,
  trainActive: true,
  trainFrontX: -220,
  trainTailX: -775,
  nearestGateClosed: false,
  nearestGateName: '',
  nearestGateDist: 999,
  turnHint: '',
  trafficDots: [],
  hornReady: true,
};

const fmtShiftClock = (sec: number | null) => {
  if (sec === null) return 'FREE RIDE';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')} left`;
};

export const GandhipuramCityView: React.FC<GandhipuramCityViewProps> = ({
  opts,
  landmarkStart,
  shiftMode,
  initialWeather,
  radioPlaying,
  isDesktopDevice,
  onEarnCash,
  onToggleRadio,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const mapCanvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GandhipuramCityEngine | null>(null);
  const keysRef = useRef<InputKeys>({
    Up: false,
    Down: false,
    Left: false,
    Right: false,
    rear: false,
    tilt: 0,
    wheel: 0,
    wheelie: false,
  });
  const [snap, setSnap] = useState<GandhipuramCitySnapshot>({
    ...EMPTY_SNAP,
    weather: initialWeather,
    shiftMode,
    shiftTimeLeft: shiftMode === 'free' ? null : 600,
  });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const eng = new GandhipuramCityEngine(
      el,
      opts,
      keysRef.current,
      landmarkStart,
      shiftMode,
      initialWeather,
      (s) => setSnap(s),
      onEarnCash,
    );
    engineRef.current = eng;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); keysRef.current.Up = true; }
      else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') { e.preventDefault(); keysRef.current.Down = true; }
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); keysRef.current.Left = true; }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); keysRef.current.Right = true; }
      else if (e.code === 'KeyH' && !e.repeat) eng.honk();
      else if (e.code === 'KeyC' && !e.repeat) eng.toggleCamera();
      else if (e.code === 'KeyT' && !e.repeat) eng.dispatchTrain();
      else if (e.code === 'KeyM' && !e.repeat) onToggleRadio();
      else if (e.code === 'Escape') onExit();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keysRef.current.Up = false;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') keysRef.current.Down = false;
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.Left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.Right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      eng.dispose();
      engineRef.current = null;
    };
    // Mount once per shift session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Draw crisp circular 360° rotating minimap with live target beacon & 25-coach train!
  useEffect(() => {
    const cv = mapCanvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const size = cv.width;
    const r = size * 0.5;
    const scale = 0.52;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 3, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = snap.weather === 'night' ? '#1b2028' : snap.weather === 'morning' ? '#6a8294' : '#322f2a';
    ctx.fillRect(0, 0, size, size);

    ctx.translate(r, r);
    ctx.rotate(snap.yaw);

    ctx.fillStyle = snap.weather === 'night' ? '#2c323b' : '#585042';
    for (const [bx, bz, bw, bd] of [
      [-131, -130, 119, 119],
      [12, -130, 119, 119],
      [-131, 11, 119, 119],
      [12, 11, 119, 119],
    ]) {
      ctx.fillRect((bx - snap.x) * scale, (bz - snap.z) * scale, bw * scale, bd * scale);
    }

    // Highlight BIG Gandhipuram Central Bus Stand pad
    ctx.fillStyle = '#1b6aa8';
    ctx.fillRect((-42 - snap.x) * scale, (-92 - snap.z) * scale, 28 * scale, 56 * scale);

    ctx.fillStyle = '#d4b46c';
    for (const road of CITY_NS_ROADS) {
      ctx.fillRect(
        (road.pos - road.width * 0.5 - snap.x) * scale,
        (road.min - snap.z) * scale,
        road.width * scale,
        (road.max - road.min) * scale,
      );
      ctx.fillStyle = '#3b6d2c';
      ctx.fillRect(
        (road.pos - road.medianW * 0.5 - snap.x) * scale,
        (road.min + 14 - snap.z) * scale,
        road.medianW * scale,
        (road.max - road.min - 28) * scale,
      );
      ctx.fillStyle = '#d4b46c';
    }
    for (const road of CITY_EW_ROADS) {
      ctx.fillRect(
        (road.min - snap.x) * scale,
        (road.pos - road.width * 0.5 - snap.z) * scale,
        (road.max - road.min) * scale,
        road.width * scale,
      );
      ctx.fillStyle = '#3b6d2c';
      ctx.fillRect(
        (road.min + 14 - snap.x) * scale,
        (road.pos - road.medianW * 0.5 - snap.z) * scale,
        (road.max - road.min - 28) * scale,
        road.medianW * scale,
      );
      ctx.fillStyle = '#d4b46c';
    }

    ctx.strokeStyle = '#9aa6b4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo((-320 - snap.x) * scale, (GANDHIPURAM_RAILWAY_Z - snap.z) * scale);
    ctx.lineTo((320 - snap.x) * scale, (GANDHIPURAM_RAILWAY_Z - snap.z) * scale);
    ctx.stroke();

    if (snap.trainActive) {
      ctx.strokeStyle = '#ff4d2e';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo((snap.trainTailX - snap.x) * scale, (GANDHIPURAM_RAILWAY_Z - snap.z) * scale);
      ctx.lineTo((snap.trainFrontX - snap.x) * scale, (GANDHIPURAM_RAILWAY_Z - snap.z) * scale);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffe27a';
    for (const dot of snap.trafficDots) {
      ctx.beginPath();
      ctx.arc((dot.x - snap.x) * scale, (dot.z - snap.z) * scale, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp GPS route line on minimap following exact road grid (dark outline + glowing yellow/emerald stroke!)
    const targetCol = snap.ridePhase === 'pickup' || snap.ridePhase === 'boarding' ? '#f6c927' : '#28d17c';
    if (snap.gpsPath.length >= 2) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      snap.gpsPath.forEach((pt, idx) => {
        const px = (pt.x - snap.x) * scale;
        const py = (pt.z - snap.z) * scale;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = 'rgba(12,14,16,0.85)';
      ctx.lineWidth = 7.5;
      ctx.stroke();
      ctx.strokeStyle = targetCol;
      ctx.lineWidth = 4.2;
      ctx.stroke();
    }

    // Active pickup (gold) or drop-off (emerald) beacon pin
    ctx.fillStyle = targetCol;
    ctx.beginPath();
    ctx.arc((snap.targetX - snap.x) * scale, (snap.targetZ - snap.z) * scale, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f1412';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Subtle secondary landmark pins
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (const lm of CITY_LANDMARKS) {
      ctx.beginPath();
      ctx.arc((lm.x - snap.x) * scale, (lm.z - snap.z) * scale, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#f6c927';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(r, r, r - 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#d82828';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r, r - 9);
    ctx.lineTo(r + 6, r + 7);
    ctx.lineTo(r, r + 3);
    ctx.lineTo(r - 6, r + 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }, [snap]);

  const cycleWeather = () => {
    const order: ShiftWeather[] = ['morning', 'evening', 'monsoon', 'night'];
    const next = order[(order.indexOf(snap.weather) + 1) % order.length];
    engineRef.current?.setWeather(next);
  };

  const holdKey = (k: 'Up' | 'Down' | 'Left' | 'Right', down: boolean) => {
    keysRef.current[k] = down;
  };

  const isPickup = snap.ridePhase === 'pickup' || snap.ridePhase === 'boarding';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#101412]">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top-left Shift Earnings Card + Circular Minimap */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex flex-col gap-2 pointer-events-none">
        <div className="bg-[#101714]/92 border border-[#f6c927]/55 rounded-xl px-3 py-1.5 shadow-xl tabular-nums">
          <div className="font-display text-2xl leading-none text-[#f6c927]">₹{snap.shiftCash}</div>
          <div className="font-cond text-[11px] tracking-wider text-[#d9d0bd] flex items-center gap-2 mt-0.5">
            <span>{fmtShiftClock(snap.shiftTimeLeft)}</span>
            <span>· {snap.ridesDone} rides</span>
          </div>
        </div>
        <canvas
          ref={mapCanvasRef}
          width={144}
          height={144}
          className="w-[104px] h-[104px] sm:w-[132px] sm:h-[132px] rounded-full shadow-2xl"
        />
      </div>

      {/* Center-top Mumbai-Auto–style Target Destination Pill */}
      <div className="absolute top-3 sm:top-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
        <div className="bg-[#101714]/92 border border-[#f6c927]/60 rounded-full px-4 py-1.5 shadow-xl flex items-center gap-2.5">
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
              isPickup ? 'bg-[#f6c927] text-[#14120e]' : 'bg-[#28d17c] text-[#092114]'
            }`}
          >
            <Navigation className="w-4 h-4 fill-current" />
          </span>
          <div>
            <div className="font-cond text-xs sm:text-sm font-bold tracking-wide text-[#f5f1e6] leading-tight whitespace-nowrap">
              {snap.ridePhase === 'boarding'
                ? 'PASSENGER GETTING IN...'
                : snap.ridePhase === 'alighting'
                ? 'PASSENGER GETTING OUT...'
                : snap.ridePhase === 'paying'
                ? 'COLLECTING FARE ₹...'
                : isPickup
                ? `PICKUP: ${snap.targetName}`
                : `DROP: ${snap.targetName}`}
            </div>
            <div className="font-tamil text-[10px] text-[#e8c166] leading-tight">{snap.targetTamil}</div>
          </div>
          <span className="font-cond text-sm sm:text-base font-extrabold text-[#f6c927] tabular-nums pl-1 whitespace-nowrap">
            {snap.targetDist} m
          </span>
        </div>

        {snap.nearestGateClosed && snap.nearestGateDist < 120 && (
          <div className="bg-[#7a161b]/95 border border-[#f6c927] rounded-lg px-3 py-1 font-cond text-xs sm:text-sm font-bold tracking-wider text-[#ffe999] animate-pulse whitespace-nowrap">
            {snap.nearestGateName} CLOSED · 25-COACH EXPRESS
          </div>
        )}
        {!snap.nearestGateClosed && snap.turnHint && (
          <div className="bg-[#101714]/86 border border-white/15 rounded-lg px-3 py-0.5 font-cond text-[11px] font-semibold tracking-widest text-[#e8c166] whitespace-nowrap">
            {snap.turnHint}
          </div>
        )}
        {snap.lastPayout && (
          <div className="bg-[#116b43]/96 border-2 border-[#f6c927] rounded-xl px-4 py-2 font-cond text-center shadow-2xl animate-bounce">
            <div className="text-lg font-extrabold text-[#ffe878]">
              +₹{snap.lastPayout.fare + snap.lastPayout.tip} PAID!
            </div>
            <div className="text-[11px] text-[#e8fff0]">
              Fare ₹{snap.lastPayout.fare} + Tip ₹{snap.lastPayout.tip} · {snap.lastPayout.destName}
            </div>
          </div>
        )}
      </div>

      {/* Top-right Toolbar + Live Fare Meter */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5">
          <button
            onClick={cycleWeather}
            title="Switch Weather (Morning / Evening / Monsoon / Night)"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101714]/88 border border-white/14 hover:bg-[#1c2823] flex items-center justify-center text-[#f6c927] shadow"
          >
            {snap.weather === 'morning' ? (
              <Sunrise className="w-4 h-4" />
            ) : snap.weather === 'monsoon' ? (
              <CloudRain className="w-4 h-4" />
            ) : snap.weather === 'night' ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sunset className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={() => engineRef.current?.toggleCamera()}
            title="Camera (C)"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101714]/88 border border-white/14 hover:bg-[#1c2823] flex items-center justify-center text-[#f5f1e6] shadow"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleRadio}
            title="Kovai FM (M)"
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center shadow ${
              radioPlaying ? 'bg-[#be242c] border-white/25 text-white' : 'bg-[#101714]/88 border-white/14 text-[#f5f1e6]'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            onClick={onExit}
            title="Back to Main Menu (Esc)"
            className="flex items-center gap-1 px-2.5 sm:px-3.5 h-9 sm:h-10 rounded-full bg-[#101714]/90 border border-white/14 hover:bg-[#be242c] font-cond text-xs font-bold tracking-wider text-[#f5f1e6] shadow"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">MENU</span>
          </button>
        </div>

        {/* Digital Fare Meter */}
        <div className="pointer-events-none bg-[#161311]/94 border border-[#f6c927]/45 rounded-xl px-3.5 py-1.5 shadow-xl text-right tabular-nums">
          <div className="font-tamil text-[10px] text-[#c7bba4]">மீட்டர் · FARE</div>
          <div className="font-display text-2xl leading-none text-[#ff5c38]">
            ₹{snap.fareMeter > 0 ? snap.fareMeter : 0}
          </div>
        </div>
      </div>

      {/* Bottom-left Speed & Street Name Card */}
      <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-20 pointer-events-none bg-[#101714]/92 border border-white/14 rounded-xl px-3.5 py-2 shadow-xl flex items-center gap-3 tabular-nums">
        <div>
          <span className="font-display italic text-3xl leading-none text-[#f5f1e6]">{snap.speedKmh}</span>
          <span className="block font-cond text-[10px] tracking-widest text-[#9aa59d]">KM/H</span>
        </div>
        <div className="h-8 w-px bg-white/12" />
        <div className="font-cond text-xs">
          <div className="text-[#f5f1e6] font-bold">{snap.streetName}</div>
          <div className="font-tamil text-[10px] text-[#e8c166]">{snap.streetTamil}</div>
        </div>
      </div>

      {/* Desktop quick hint */}
      {isDesktopDevice && (
        <div className="absolute bottom-4 right-4 z-20 pointer-events-none bg-[#101714]/84 border border-white/12 rounded-lg px-3 py-1.5 font-cond text-xs tracking-wider text-[#c5cdc6]">
          WASD / ARROWS drive &amp; turn · Stop at beacon to pick/drop · H horn · C cam · T train · ESC menu
        </div>
      )}

      {/* Mobile touch controls */}
      {!isDesktopDevice && (
        <div className="absolute bottom-3 inset-x-3 z-20 flex items-end justify-between pointer-events-none touch-none select-none">
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              aria-label="Steer left"
              onPointerDown={() => holdKey('Left', true)}
              onPointerUp={() => holdKey('Left', false)}
              onPointerLeave={() => holdKey('Left', false)}
              className="w-14 h-12 rounded-xl bg-[#101714]/90 border border-white/15 flex items-center justify-center text-white"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              aria-label="Steer right"
              onPointerDown={() => holdKey('Right', true)}
              onPointerUp={() => holdKey('Right', false)}
              onPointerLeave={() => holdKey('Right', false)}
              className="w-14 h-12 rounded-xl bg-[#101714]/90 border border-white/15 flex items-center justify-center text-white"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              aria-label="Horn"
              onClick={() => engineRef.current?.honk()}
              className="w-12 h-12 rounded-xl bg-[#101714]/90 border border-white/15 flex items-center justify-center text-[#f6c927]"
            >
              <Megaphone className="w-5 h-5" />
            </button>
            <button
              onPointerDown={() => holdKey('Down', true)}
              onPointerUp={() => holdKey('Down', false)}
              onPointerLeave={() => holdKey('Down', false)}
              className="px-4 h-12 rounded-xl bg-[#be242c]/95 border border-white/15 font-cond font-bold text-sm text-white"
            >
              BRAKE / R
            </button>
            <button
              onPointerDown={() => holdKey('Up', true)}
              onPointerUp={() => holdKey('Up', false)}
              onPointerLeave={() => holdKey('Up', false)}
              className="px-5 h-12 rounded-xl bg-[#126b49] border border-white/15 font-cond font-bold text-sm text-white"
            >
              GAS
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
