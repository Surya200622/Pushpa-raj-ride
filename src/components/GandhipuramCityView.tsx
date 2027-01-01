import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Coffee,
  Crown,
  Flame,
  Fuel,
  LogOut,
  MapPin,
  Moon,
  Music,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Sunrise,
  Sunset,
  TrainFront,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  CITY_LANDMARKS,
  GandhipuramCityEngine,
  type GandhipuramCitySnapshot,
} from '../game/gandhipuramCity';
import { soundEngine } from '../game/sound';
import type { GameOptions, InputKeys, QualityMode, ShiftStats } from '../game/types';
import { MobileLeftControls, MobileRightControls } from './MobileDriveControls';
import { CoffeeMenu, PetrolMenu } from './PitStopMenu';
import type { ShiftModeKind, ShiftWeather } from './ShiftModeModal';

export interface ShiftEndResult {
  shiftCash: number;
  ridesDone: number;
  bestStreak: number;
  bestSingleFare: number;
  vipDrops: number;
  pitStopsUsed: number;
}

interface GandhipuramCityViewProps {
  opts: GameOptions;
  landmarkStart?: string;
  shiftMode: ShiftModeKind;
  initialWeather: ShiftWeather;
  radioPlaying: boolean;
  trackName?: string;
  isDesktopDevice: boolean;
  forceLandscape?: boolean;
  onEarnCash: (amount: number) => void;
  onPitStopUsed?: () => void;
  onVisitLandmark?: (id: string) => void;
  onContractComplete?: () => void;
  onShiftComplete?: (result: ShiftEndResult) => ShiftStats;
  onToggleRadio: () => void;
  onSelectTrack?: (idx: number) => void;
  onToggleMute?: () => void;
  onChangeQuality?: (q: QualityMode) => void;
  onExit: () => void;
}

const EMPTY_SNAP: GandhipuramCitySnapshot = {
  speedKmh: 0,
  gear: 0,
  streetName: 'Gandhipuram Main Blvd',
  streetTamil: 'காந்திபுரம் முதன்மை சாலை',
  districtId: 'crosscut',
  districtName: 'Cross Cut & Hub',
  districtTamil: 'காந்திபுரம் & கிராஸ் கட்',
  districtColor: '#f6c927',
  surgeDistrictId: 'crosscut',
  surgeDistrictName: 'Cross Cut & Hub',
  surgeBonusActive: false,
  visitedCount: 1,
  totalLandmarks: CITY_LANDMARKS.length,
  contracts: [
    { id: 'rides', label: 'Complete 3 rides', progress: 0, goal: 3, reward: 150, done: false },
    { id: 'vip', label: 'Finish 1 VIP rush', progress: 0, goal: 1, reward: 175, done: false },
    { id: 'districts', label: 'Explore 3 districts', progress: 1, goal: 3, reward: 120, done: false },
  ],
  landmarkToast: null,
  x: -5.5,
  z: 42,
  yaw: 0,
  weather: 'evening',
  shiftMode: 'evening',
  shiftTimeLeft: 600,
  shiftEnded: false,
  shiftCash: 0,
  ridesDone: 0,
  vipDrops: 0,
  pitStopsUsed: 0,
  streak: 0,
  bestStreak: 0,
  bestSingleFare: 0,
  isVip: false,
  patience: 100,
  fuel: 100,
  damage: 0,
  pitMenu: 'none',
  nearestPitName: 'Cross Cut Petrol Bunk',
  nearestPitKind: 'petrol',
  nearestPitDist: 45,
  paxBanner: '',
  paxBannerTamil: '',
  ridePhase: 'pickup',
  targetName: 'Gandhipuram',
  targetTamil: 'காந்திபுரம்',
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
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const GandhipuramCityView: React.FC<GandhipuramCityViewProps> = ({
  opts,
  landmarkStart,
  shiftMode,
  initialWeather,
  radioPlaying,
  isDesktopDevice,
  forceLandscape = false,
  onEarnCash,
  onPitStopUsed,
  onVisitLandmark,
  onContractComplete,
  onShiftComplete,
  onToggleRadio,
  onSelectTrack,
  onToggleMute,
  onChangeQuality,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const mapCanvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GandhipuramCityEngine | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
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
  const [paused, setPaused] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [trackIdx, setTrackIdx] = useState(soundEngine.index);
  const [quality, setQuality] = useState<QualityMode>(opts.quality);
  const [shiftSummary, setShiftSummary] = useState<{
    result: ShiftEndResult;
    newBestCash: boolean;
    newBestStreak: boolean;
    newBestFare: boolean;
  } | null>(null);

  const clearKeys = useCallback(() => {
    keysRef.current.Up = false;
    keysRef.current.Down = false;
    keysRef.current.Left = false;
    keysRef.current.Right = false;
    keysRef.current.wheel = 0;
  }, []);

  const openPause = useCallback(() => {
    if (shiftSummary) return;
    clearKeys();
    setConfirmExit(false);
    setPaused(true);
    engineRef.current?.setPaused(true);
  }, [clearKeys, shiftSummary]);

  const resumeGame = useCallback(() => {
    setPaused(false);
    setConfirmExit(false);
    engineRef.current?.setPaused(false);
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const prevBestCash = optsRef.current.shiftStats.bestShiftCash;
    const prevBestStreak = optsRef.current.shiftStats.bestStreak;
    const prevBestFare = optsRef.current.shiftStats.bestFare;

    const eng = new GandhipuramCityEngine(
      el,
      optsRef.current,
      keysRef.current,
      landmarkStart,
      shiftMode,
      initialWeather,
      (s) => setSnap(s),
      onEarnCash,
      (result) => {
        clearKeys();
        onShiftComplete?.(result);
        setShiftSummary({
          result,
          newBestCash: result.shiftCash > prevBestCash && result.shiftCash > 0,
          newBestStreak: result.bestStreak > prevBestStreak && result.bestStreak > 1,
          newBestFare: result.bestSingleFare > prevBestFare && result.bestSingleFare > 0,
        });
      },
      onPitStopUsed,
      onVisitLandmark,
      onContractComplete,
    );
    eng.setMinimapCanvas(mapCanvasRef.current);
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
      else if (e.code === 'Escape' && !e.repeat) {
        if (snapRef.current.pitMenu !== 'none') {
          eng.closePitMenu();
        } else {
          setPaused((prev) => {
            const next = !prev;
            eng.setPaused(next);
            if (next) {
              clearKeys();
              setConfirmExit(false);
            }
            return next;
          });
        }
      }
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

  const snapRef = useRef(snap);
  snapRef.current = snap;

  const setQualityDirect = (q: QualityMode) => {
    setQuality(q);
    engineRef.current?.setQuality(q);
    onChangeQuality?.(q);
  };

  const cycleWeather = () => {
    const order: ShiftWeather[] = ['morning', 'evening', 'monsoon', 'night'];
    const next = order[(order.indexOf(snap.weather) + 1) % order.length];
    engineRef.current?.setWeather(next);
  };

  const setWeatherDirect = (w: ShiftWeather) => {
    engineRef.current?.setWeather(w);
  };

  const stepTrack = (delta: number) => {
    const total = soundEngine.tracks.length;
    const next = (trackIdx + delta + total) % total;
    setTrackIdx(next);
    if (onSelectTrack) onSelectTrack(next);
    else soundEngine.playTrack(next, true, true);
  };

  const pickTrack = (idx: number) => {
    setTrackIdx(idx);
    if (onSelectTrack) onSelectTrack(idx);
    else soundEngine.playTrack(idx, true, true);
  };

  const handleRestartShift = () => {
    setShiftSummary(null);
    setPaused(false);
    setConfirmExit(false);
    clearKeys();
    engineRef.current?.restartShift();
  };

  const holdKey = (k: 'Up' | 'Down' | 'Left' | 'Right', down: boolean) => {
    keysRef.current[k] = down;
  };

  const isPickup = snap.ridePhase === 'pickup' || snap.ridePhase === 'boarding';
  const isDropoff = snap.ridePhase === 'dropoff';
  const showTouchControls = !isDesktopDevice && opts.touchOn;
  const activeTrack = soundEngine.tracks[trackIdx] ?? soundEngine.tracks[0];
  const patienceCol = snap.patience >= 55 ? 'bg-[#28d17c]' : snap.patience >= 28 ? 'bg-[#f6c927]' : 'bg-[#ff4d2e]';
  const lowFuel = snap.fuel <= 20;
  const highDamage = snap.damage >= 65;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#101412]">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top-left: Side-by-side on short landscape phones for max road visibility! */}
      <div className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-20 flex flex-row [@media(min-height:560px)]:flex-col items-start gap-2 pointer-events-none">
        <canvas
          ref={mapCanvasRef}
          width={144}
          height={144}
          className="w-[78px] h-[78px] [@media(min-height:560px)]:w-[126px] [@media(min-height:560px)]:h-[126px] rounded-full shadow-2xl shrink-0"
        />
        <div className="bg-[#101714]/92 border border-[#f6c927]/55 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-xl tabular-nums">
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-xl sm:text-2xl leading-none text-[#f6c927]">₹{snap.shiftCash}</span>
            {snap.streak >= 2 && (
              <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-xs font-cond font-extrabold text-[#5cd09d] bg-[#0f3827] border border-[#28d17c]/40 rounded px-1.5 py-0.5 leading-none">
                <Flame className="w-3 h-3" /> {snap.streak}×
              </span>
            )}
          </div>
          <div className="font-cond text-[11px] tracking-wider text-[#d9d0bd] flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
            <span className={snap.shiftTimeLeft !== null && snap.shiftTimeLeft <= 60 ? 'text-[#ff6b57] font-bold animate-pulse' : ''}>
              {fmtShiftClock(snap.shiftTimeLeft)}
            </span>
            <span>· {snap.ridesDone} rides</span>
          </div>
          <div className="font-cond text-[10px] font-bold flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: snap.districtColor }} />
            <span className="text-[#f5f1e6] truncate max-w-[116px]">{snap.districtName}</span>
            <span className="text-[#38bdf8]">{snap.visitedCount}/{snap.totalLandmarks}</span>
          </div>
        </div>
      </div>

      {/* Center-top: High-contrast Destination Pill + Patience Bar + VIP badge + Passenger Voice Cue */}
      <div className="absolute top-2.5 sm:top-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 pointer-events-none max-w-[46vw] sm:max-w-md">
        <div
          className={`bg-[#101714]/92 border rounded-2xl px-3 py-1 sm:px-4 sm:py-1.5 shadow-xl w-fit max-w-full ${
            snap.isVip ? 'border-[#ff5630]' : 'border-[#f6c927]/65'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center shrink-0 ${
                snap.isVip
                  ? 'bg-[#ff5630] text-white'
                  : isPickup
                  ? 'bg-[#f6c927] text-[#14120e]'
                  : 'bg-[#28d17c] text-[#092114]'
              }`}
            >
              {snap.isVip ? <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Navigation className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />}
            </span>
            <div className="min-w-0">
              <div className="font-cond text-xs sm:text-sm font-extrabold tracking-wide text-[#f5f1e6] leading-tight truncate">
                {snap.ridePhase === 'boarding'
                  ? 'BOARDING...'
                  : snap.ridePhase === 'alighting'
                  ? 'DROPPING OFF...'
                  : snap.ridePhase === 'paying'
                  ? 'COLLECTING FARE ₹...'
                  : isPickup
                  ? `${snap.isVip ? 'VIP ' : ''}PICKUP: ${snap.targetName}`
                  : `${snap.isVip ? 'VIP ' : ''}DROP: ${snap.targetName}`}
              </div>
              <div className="font-tamil text-[10px] text-[#e8c166] leading-tight truncate hidden [@media(min-height:460px)]:block">
                {snap.targetTamil}
              </div>
            </div>
            <span className="font-cond text-sm sm:text-base font-extrabold text-[#f6c927] tabular-nums pl-0.5 whitespace-nowrap shrink-0">
              {snap.targetDist}m
            </span>
          </div>

          {isDropoff && (
            <div className="mt-1 flex items-center gap-1.5">
              <span className="font-cond text-[9px] font-bold tracking-widest text-[#cfc4ae] uppercase">
                Patience
              </span>
              <div className="flex-1 h-1.5 bg-white/15 rounded-full overflow-hidden min-w-[72px]">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${patienceCol}`}
                  style={{ width: `${snap.patience}%` }}
                />
              </div>
              <span className="font-cond text-[10px] font-bold tabular-nums text-[#f5f1e6]">
                {snap.patience}%
              </span>
            </div>
          )}
        </div>

        {snap.nearestGateClosed && snap.nearestGateDist < 120 && (
          <div className="bg-[#7a161b]/95 border border-[#f6c927] rounded-lg px-2.5 py-0.5 font-cond text-[11px] sm:text-xs font-bold tracking-wider text-[#ffe999] animate-pulse whitespace-nowrap">
            {snap.nearestGateName} CLOSED · 25-COACH EXPRESS
          </div>
        )}
        {!snap.nearestGateClosed && snap.paxBanner && (
          <div className="bg-[#101714]/94 border border-[#f6c927]/45 rounded-lg px-2.5 py-1 text-center shadow-lg max-w-full">
            <div className="font-cond text-[11px] sm:text-xs font-bold text-[#f8f3e6] leading-tight truncate">
              {snap.paxBanner}
            </div>
            <div className="font-tamil text-[10px] text-[#e8c166] leading-tight truncate hidden [@media(min-height:460px)]:block">
              {snap.paxBannerTamil}
            </div>
          </div>
        )}
        {!snap.nearestGateClosed && !snap.paxBanner && snap.turnHint && (
          <div className="bg-[#101714]/84 border border-white/12 rounded-lg px-2.5 py-0.5 font-cond text-[10px] sm:text-[11px] font-semibold tracking-widest text-[#e8c166] whitespace-nowrap">
            {snap.turnHint}
          </div>
        )}
        {snap.landmarkToast && (
          <div className="bg-[#0e3f2d]/95 border-2 border-[#38bdf8] rounded-xl px-3.5 py-1.5 font-cond text-center shadow-2xl">
            <div className="text-xs sm:text-sm font-extrabold text-[#ffe878] leading-tight flex items-center justify-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#38bdf8]" />
              {snap.landmarkToast.name}
              {snap.landmarkToast.bonus > 0 ? ` · +₹${snap.landmarkToast.bonus}` : ''}
            </div>
            <div className="font-tamil text-[10px] text-[#d5f5ff] leading-tight hidden [@media(min-height:460px)]:block">
              {snap.landmarkToast.tamil}
            </div>
          </div>
        )}
        {snap.lastPayout && (
          <div
            className={`rounded-xl px-3.5 py-1.5 font-cond text-center shadow-2xl border-2 ${
              snap.lastPayout.happy
                ? 'bg-[#116b43]/96 border-[#f6c927] animate-bounce'
                : 'bg-[#6e1f1c]/95 border-[#ff8066]'
            }`}
          >
            <div className="text-base sm:text-lg font-extrabold text-[#ffe878] leading-tight">
              +₹{snap.lastPayout.fare + snap.lastPayout.tip} {snap.lastPayout.isVip ? 'VIP!' : 'PAID!'}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#e8fff0] whitespace-nowrap">
              Fare ₹{snap.lastPayout.fare} + Tip ₹{snap.lastPayout.tip}
              {snap.lastPayout.streak >= 2 ? ` · ${snap.lastPayout.streak}× streak` : ''}
            </div>
          </div>
        )}
      </div>

      {/* Top-right: Crisp Touch Toolbar + Digital Fare Meter */}
      <div className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 z-20 flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            onClick={cycleWeather}
            title="Switch Weather"
            aria-label="Switch weather"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101714]/90 border border-white/16 hover:bg-[#1c2823] flex items-center justify-center text-[#f6c927] shadow"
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
            aria-label="Toggle camera"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101714]/90 border border-white/16 hover:bg-[#1c2823] flex items-center justify-center text-[#f5f1e6] shadow"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleRadio}
            title="Kovai FM (M)"
            aria-label="Toggle radio"
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center shadow ${
              radioPlaying ? 'bg-[#be242c] border-white/25 text-white' : 'bg-[#101714]/90 border-white/16 text-[#f5f1e6]'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            onClick={openPause}
            title="Pause (Esc)"
            aria-label="Pause shift"
            className="flex items-center gap-1 px-2.5 sm:px-3.5 h-9 sm:h-10 rounded-full bg-[#101714]/92 border border-[#f6c927]/50 hover:bg-[#f6c927] hover:text-[#14100b] font-cond text-xs font-extrabold tracking-wider text-[#f6c927] shadow transition-colors"
          >
            <Pause className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PAUSE</span>
          </button>
        </div>

        <div className="pointer-events-none bg-[#161311]/94 border border-[#f6c927]/45 rounded-xl px-3 py-1 shadow-xl text-right tabular-nums">
          <div className="font-tamil text-[9px] text-[#c7bba4] leading-none">
            {snap.surgeBonusActive ? 'SURGE 1.75× · FARE' : 'மீட்டர் · FARE'}
          </div>
          <div className={`font-display text-xl sm:text-2xl leading-tight ${snap.surgeBonusActive ? 'text-[#f6c927]' : 'text-[#ff5c38]'}`}>
            ₹{snap.fareMeter}
          </div>
        </div>

        {/* Compact Live Shift Contracts + Surge District tag */}
        <div className="pointer-events-none hidden [@media(min-height:520px)]:flex flex-col items-end gap-1 bg-[#101714]/86 border border-white/12 rounded-xl px-2.5 py-1.5 shadow-lg max-w-[178px]">
          <div className="flex items-center gap-1 font-cond text-[10px] font-bold tracking-wider text-[#f6c927]">
            <Flame className="w-3 h-3" />
            <span className="truncate">SURGE: {snap.surgeDistrictName}</span>
          </div>
          {snap.contracts.map((c) => (
            <div key={c.id} className="w-full flex items-center justify-between gap-2 font-cond text-[10px] text-[#d9d0bd] tabular-nums">
              <span className={`flex items-center gap-1 truncate ${c.done ? 'text-[#5cd09d] line-through opacity-80' : ''}`}>
                {c.done && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                {c.label}
              </span>
              <span className="shrink-0 font-bold text-[#ffe878]">{c.done ? '✓' : `${c.progress}/${c.goal}`}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom-left: Compact Speed + Fuel + Damage + Nearest Pit Stop cleanly above touch controls */}
      <div className="absolute bottom-2.5 left-2.5 sm:bottom-4 sm:left-4 z-20 flex flex-col items-start gap-1.5 pointer-events-none">
        {(lowFuel || highDamage || snap.nearestPitDist <= 55) && snap.pitMenu === 'none' && (
          <div
            className={`px-2.5 py-0.5 rounded-lg border font-cond text-[10px] sm:text-xs font-bold tracking-wider flex items-center gap-1.5 shadow tabular-nums ${
              lowFuel || highDamage
                ? 'bg-[#7a161b]/95 border-[#ff8066] text-[#fff0c4] animate-pulse'
                : 'bg-[#101714]/90 border-white/15 text-[#d9d0bd]'
            }`}
          >
            {snap.nearestPitKind === 'petrol' ? (
              <Fuel className="w-3.5 h-3.5 text-[#ff9f43]" />
            ) : (
              <Coffee className="w-3.5 h-3.5 text-[#36d9b8]" />
            )}
            <span>
              {snap.nearestPitName} · {snap.nearestPitDist}m
            </span>
          </div>
        )}

        <div className="bg-[#101714]/92 border border-white/16 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-xl flex items-center gap-2.5 tabular-nums">
          <div className="text-center">
            <span className="font-display italic text-2xl sm:text-3xl leading-none text-[#f5f1e6]">{snap.speedKmh}</span>
            <span className="block font-cond text-[9px] tracking-widest text-[#9aa59d]">KM/H</span>
          </div>
          <div className="h-7 w-px bg-white/14" />
          <div className="font-cond text-[11px] sm:text-xs space-y-0.5">
            <div className="flex items-center gap-2">
              <span className={`flex items-center gap-1 font-bold ${lowFuel ? 'text-[#ff6b57]' : 'text-[#5cd09d]'}`}>
                <Fuel className="w-3 h-3" /> {snap.fuel}%
              </span>
              <span className={`flex items-center gap-1 font-bold ${highDamage ? 'text-[#ff6b57]' : 'text-[#d9d0bd]'}`}>
                <Wrench className="w-3 h-3" /> {snap.damage}%
              </span>
            </div>
            <div className="text-[#f5f1e6] font-bold leading-none max-w-[130px] sm:max-w-[175px] truncate">
              {snap.streetName}
            </div>
          </div>
        </div>

        {showTouchControls && (
          <MobileLeftControls
            bike={opts.bike}
            touchSize={opts.touchSize}
            gear={snap.gear}
            hornReady={snap.hornReady}
            onHoldKey={holdKey}
            onHonk={() => engineRef.current?.honk()}
          />
        )}
      </div>

      {/* Bottom-right: Clean desktop controls bar or generous mobile touch controls */}
      <div className="absolute bottom-2.5 right-2.5 sm:bottom-4 sm:right-4 z-20 flex flex-col items-end gap-1.5 pointer-events-none">
        {isDesktopDevice && !paused && !shiftSummary && (
          <div className="bg-[#101714]/84 border border-white/12 rounded-lg px-3 py-1 font-cond text-[11px] tracking-wider text-[#c5cdc6]">
            WASD / ARROWS drive · Stop at beacon to pick/drop · H horn · C cam · ESC pause
          </div>
        )}

        {showTouchControls && (
          <MobileRightControls
            bike={opts.bike}
            touchSize={opts.touchSize}
            gear={snap.gear}
            hornReady={snap.hornReady}
            forceLandscape={forceLandscape}
            onHoldKey={holdKey}
            onHonk={() => engineRef.current?.honk()}
            onSteer={(val) => { keysRef.current.wheel = val; }}
          />
        )}
      </div>

      {/* In-City Coffee Stall Menu */}
      {snap.pitMenu === 'coffee' && !paused && !shiftSummary && (
        <CoffeeMenu
          cash={opts.cash}
          stress={Math.max(0, 100 - snap.patience)}
          free={true}
          onOrder={(drink) => engineRef.current?.orderCoffee(drink.price, drink.relief)}
          onClose={() => engineRef.current?.closePitMenu()}
        />
      )}

      {/* In-City Petrol Bunk Menu */}
      {snap.pitMenu === 'petrol' && !paused && !shiftSummary && (
        <PetrolMenu
          cash={opts.cash}
          fuelPct={snap.fuel}
          cc={opts.bike}
          damage={snap.damage}
          free={true}
          onBuyFuel={(cost, targetPct) => engineRef.current?.buyFuel(cost, targetPct)}
          onRepair={(cost) => engineRef.current?.repairBike(cost)}
          onClose={() => engineRef.current?.closePitMenu()}
        />
      )}

      {/* SHIFT PAUSE MENU (with Radio Track Switcher, Weather, Restart, and two-step Exit Confirm!) */}
      {paused && !shiftSummary && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-3 bg-black/80"
          onClick={(e) => {
            if (e.target === e.currentTarget) resumeGame();
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto touch-scroll rounded-2xl border-2 border-[#f6c927] bg-[#141916] text-[#f8f3e6] shadow-2xl p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-white/12 pb-2.5">
              <div>
                <h2 className="font-display text-2xl tracking-wide text-[#f6c927] leading-none">
                  SHIFT PAUSED
                </h2>
                <div className="font-cond text-xs text-[#cfc4ae] mt-0.5 tabular-nums">
                  ₹{snap.shiftCash} earned · {snap.ridesDone} rides · {fmtShiftClock(snap.shiftTimeLeft)}
                </div>
              </div>
              <button
                onClick={resumeGame}
                className="px-4 py-2 rounded-xl bg-[#f6c927] hover:bg-[#ffd647] text-[#14100b] font-cond text-sm font-extrabold tracking-wider flex items-center gap-1.5"
              >
                <Play className="w-4 h-4 fill-current" /> RESUME
              </button>
            </div>

            {/* Kovai FM & Pushpa 2 BGM Radio Track Switcher */}
            <div className="rounded-xl bg-[#1b221e] border border-white/12 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-cond text-xs font-bold tracking-widest text-[#e8c166]">
                  <Music className="w-3.5 h-3.5" /> KOVAI FM &amp; BGM
                </div>
                <div className="flex items-center gap-1.5">
                  {onToggleMute && (
                    <button
                      onClick={onToggleMute}
                      className="w-8 h-8 rounded-lg bg-[#26302a] hover:bg-[#314037] flex items-center justify-center text-[#f5f1e6]"
                      title={opts.muted ? 'Unmute' : 'Mute'}
                    >
                      {opts.muted ? <VolumeX className="w-4 h-4 text-[#ff6b57]" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  )}
                  <button
                    onClick={onToggleRadio}
                    className={`px-2.5 h-8 rounded-lg font-cond text-xs font-bold tracking-wider ${
                      radioPlaying ? 'bg-[#be242c] text-white' : 'bg-[#126b49] text-white'
                    }`}
                  >
                    {radioPlaying ? 'PAUSE' : 'PLAY'}
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => stepTrack(-1)}
                  aria-label="Previous track"
                  className="w-8 h-8 rounded-lg bg-[#26302a] hover:bg-[#314037] flex items-center justify-center shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex-1 min-w-0 text-center">
                  <div className="font-cond text-sm font-bold text-[#f8f3e6] truncate">
                    {activeTrack?.name ?? 'Pushpa 2 BGM'}
                  </div>
                  <div className="text-[10px] text-[#9aa59d] truncate">
                    {activeTrack?.freq ?? 'FM'} · {activeTrack?.vibe ?? ''}
                  </div>
                </div>
                <button
                  onClick={() => stepTrack(1)}
                  aria-label="Next track"
                  className="w-8 h-8 rounded-lg bg-[#26302a] hover:bg-[#314037] flex items-center justify-center shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <select
                value={trackIdx}
                onChange={(e) => pickTrack(Number(e.target.value))}
                className="w-full rounded-lg bg-[#121714] border border-white/14 px-2.5 py-1.5 font-cond text-xs text-[#f5f1e6]"
              >
                {soundEngine.tracks.map((tr, i) => (
                  <option key={`${tr.name}_${i}`} value={i}>
                    {tr.freq ? `${tr.freq} · ` : ''}{tr.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Weather & Actions */}
            <div className="grid grid-cols-4 gap-1.5">
              {([
                ['morning', 'Morning'],
                ['evening', 'Evening'],
                ['monsoon', 'Monsoon'],
                ['night', 'Night'],
              ] as Array<[ShiftWeather, string]>).map(([w, lbl]) => (
                <button
                  key={w}
                  onClick={() => setWeatherDirect(w)}
                  className={`py-1.5 rounded-lg font-cond text-xs font-bold border transition-colors ${
                    snap.weather === w
                      ? 'bg-[#f6c927] text-[#14100b] border-[#fff0b0]'
                      : 'bg-[#1b221e] text-[#d9d0bd] border-white/12 hover:border-[#f6c927]/50'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* Graphics Smoothness / Quality Switcher */}
            <div className="flex items-center gap-1.5">
              <span className="font-cond text-[11px] font-bold tracking-widest text-[#bcae98] pr-1 shrink-0">
                GRAPHICS
              </span>
              {([
                ['low', 'Smooth'],
                ['auto', 'Auto'],
                ['high', 'High'],
              ] as Array<[QualityMode, string]>).map(([q, lbl]) => (
                <button
                  key={q}
                  onClick={() => setQualityDirect(q)}
                  className={`flex-1 py-1.5 rounded-lg font-cond text-xs font-bold border transition-colors ${
                    quality === q
                      ? 'bg-[#126b49] text-[#e8fff0] border-[#5cd09d]'
                      : 'bg-[#1b221e] text-[#d9d0bd] border-white/12 hover:border-[#f6c927]/50'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* Instant Fast-Travel Jump to ANY of the 18 Greater Coimbatore Landmarks */}
            <div className="rounded-xl bg-[#1b221e] border border-white/12 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between font-cond text-[11px] font-bold tracking-widest text-[#38bdf8]">
                <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> JUMP TO LANDMARK</span>
                <span>{snap.visitedCount}/{snap.totalLandmarks} visited</span>
              </div>
              <select
                defaultValue=""
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id) return;
                  engineRef.current?.jumpToLandmark(id);
                  resumeGame();
                }}
                className="w-full rounded-lg bg-[#121714] border border-white/14 px-2.5 py-1.5 font-cond text-xs text-[#f5f1e6]"
              >
                <option value="">Choose location to teleport...</option>
                {CITY_LANDMARKS.map((lm) => (
                  <option key={lm.id} value={lm.id}>
                    {lm.name} — {lm.tamil}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  engineRef.current?.dispatchTrain();
                  resumeGame();
                }}
                className="py-2 rounded-xl bg-[#1b221e] hover:bg-[#26312b] border border-white/14 font-cond text-xs font-bold tracking-wider flex items-center justify-center gap-1.5 text-[#f6c927]"
              >
                <TrainFront className="w-4 h-4" /> CALL EXPRESS
              </button>
              <button
                onClick={handleRestartShift}
                className="py-2 rounded-xl bg-[#1b221e] hover:bg-[#26312b] border border-white/14 font-cond text-xs font-bold tracking-wider flex items-center justify-center gap-1.5 text-[#f5f1e6]"
              >
                <RotateCcw className="w-4 h-4" /> RESTART SHIFT
              </button>
            </div>

            {/* Two-step Exit Confirmation (prevents accidental loss of Shift run!) */}
            {!confirmExit ? (
              <button
                onClick={() => setConfirmExit(true)}
                className="w-full py-2.5 rounded-xl bg-[#2c191a] hover:bg-[#491d1f] border border-[#ff6b57]/40 font-cond text-sm font-bold tracking-wider text-[#ff9f94] flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" /> EXIT TO MAIN MENU
              </button>
            ) : (
              <div className="rounded-xl bg-[#3c1515] border border-[#ff6b57] p-2.5 space-y-2 text-center">
                <div className="font-cond text-xs font-bold tracking-wider text-[#ffe2dd]">
                  End this shift and return to menu? (Earnings already saved to wallet)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setConfirmExit(false)}
                    className="py-1.5 rounded-lg bg-[#1c231f] font-cond text-xs font-bold text-[#f5f1e6]"
                  >
                    CANCEL
                  </button>
                  <button
                    onClick={onExit}
                    className="py-1.5 rounded-lg bg-[#be242c] hover:bg-[#d42f36] font-cond text-xs font-bold text-white"
                  >
                    YES, EXIT
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* END-OF-SHIFT SUMMARY CARD */}
      {shiftSummary && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-3 bg-black/82">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto touch-scroll rounded-2xl border-2 border-[#f6c927] bg-[#161310] text-[#f8f3e6] shadow-2xl">
            <div className="rounded-t-[14px] bg-gradient-to-r from-[#f8cf3b] via-[#f2b31d] to-[#e89d14] text-[#17120c] px-5 py-3 flex items-center justify-between">
              <div>
                <div className="font-display text-2xl leading-none">SHIFT COMPLETE!</div>
                <div className="font-tamil text-xs font-bold">ஷிப்ட் முடிந்தது · நன்றி!</div>
              </div>
              <Award className="w-8 h-8 text-[#17120c]" />
            </div>

            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="text-center rounded-xl bg-[#221c14] border border-[#f6c927]/45 p-3 tabular-nums">
                <div className="font-cond text-xs tracking-widest text-[#cfc4ae]">TOTAL SHIFT EARNINGS</div>
                <div className="font-display text-4xl text-[#f6c927] leading-tight">
                  ₹{shiftSummary.result.shiftCash}
                </div>
                {shiftSummary.newBestCash && (
                  <div className="inline-block mt-1 px-2.5 py-0.5 rounded bg-[#126b49] font-cond text-[11px] font-bold tracking-wider text-[#e8fff0]">
                    NEW BEST SHIFT RECORD!
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 font-cond tabular-nums">
                <div className="rounded-xl bg-[#1e1a15] border border-white/10 p-2.5">
                  <div className="text-[10px] tracking-widest text-[#bcae98]">RIDES COMPLETED</div>
                  <div className="text-xl font-extrabold text-[#f8f3e6]">{shiftSummary.result.ridesDone}</div>
                </div>
                <div className="rounded-xl bg-[#1e1a15] border border-white/10 p-2.5">
                  <div className="text-[10px] tracking-widest text-[#bcae98]">BEST STREAK</div>
                  <div className="text-xl font-extrabold text-[#5cd09d] flex items-center gap-1">
                    {shiftSummary.result.bestStreak}×
                    {shiftSummary.newBestStreak && <span className="text-[9px] text-[#f6c927]">BEST</span>}
                  </div>
                </div>
                <div className="rounded-xl bg-[#1e1a15] border border-white/10 p-2.5">
                  <div className="text-[10px] tracking-widest text-[#bcae98]">BEST FARE</div>
                  <div className="text-xl font-extrabold text-[#f6c927]">
                    ₹{shiftSummary.result.bestSingleFare}
                    {shiftSummary.newBestFare && <span className="ml-1 text-[9px] text-[#5cd09d]">BEST</span>}
                  </div>
                </div>
                <div className="rounded-xl bg-[#1e1a15] border border-white/10 p-2.5">
                  <div className="text-[10px] tracking-widest text-[#bcae98]">STAMPS / CONTRACTS</div>
                  <div className="text-xl font-extrabold text-[#38bdf8]">
                    {snap.visitedCount}/{snap.totalLandmarks} · {snap.contracts.filter((c) => c.done).length}/3
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={handleRestartShift}
                  className="py-2.5 rounded-xl bg-[#126b49] hover:bg-[#17835a] font-cond text-sm font-extrabold tracking-wider text-white flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" /> PLAY AGAIN
                </button>
                <button
                  onClick={onExit}
                  className="py-2.5 rounded-xl bg-[#2a2117] hover:bg-[#3a2e20] border border-[#f6c927]/55 font-cond text-sm font-extrabold tracking-wider text-[#f6c927] flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" /> MAIN MENU
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
