import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Camera,
  CloudRain,
  Footprints,
  Mountain,
  Music,
  RotateCcw,
  Sun,
  Moon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HillRideEngine, type HillMapId, type HillRideSnapshot } from '../game/hillRideEngine';
import { formatVehicleCc, type BikeCC, type GameOptions, type InputKeys, type WeatherMode } from '../game/types';
import { CockpitGlassOverlay } from './CockpitGlassOverlay';

interface HillRideViewProps {
  mapId: HillMapId;
  opts: GameOptions;
  radioPlaying: boolean;
  isDesktopDevice?: boolean;
  onUpdateOpts: (patch: Partial<GameOptions>) => void;
  onToggleRadio: () => void;
  onExit: () => void;
}

export const HillRideView: React.FC<HillRideViewProps> = ({
  mapId,
  opts,
  radioPlaying,
  isDesktopDevice = true,
  onUpdateOpts,
  onToggleRadio,
  onExit,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<HillRideEngine | null>(null);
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

  const [snap, setSnap] = useState<HillRideSnapshot>({
    mapId,
    title: mapId === 'ooty' ? 'Ooty 7-Hairpin Ghat' : 'Marudhamalai Hill Temple',
    tamil: mapId === 'ooty' ? 'உதகமண்டலம் மலைப்பாதை' : 'மருதமலை முருகன் கோவில்',
    phase: 'toSummit',
    distMeters: mapId === 'ooty' ? 580 : 400,
    altitudeM: 0,
    laps: 0,
    speedKmh: 0,
    gear: 0,
    rpm: 1200,
    steerAngle: 0,
    x: 0,
    z: 0,
    y: 0,
    heading: 0,
    bike: opts.bike,
    weather: opts.weather,
    camMode: 'chase',
    onFoot: false,
    notice: '',
  });
  const [contextLost, setContextLost] = useState(false);

  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const eng = new HillRideEngine(el, mapId, optsRef.current, keysRef.current, {
      onSnapshot: (s) => setSnap(s),
      onContextLost: (lost) => setContextLost(lost),
    });
    engineRef.current = eng;
    const onResize = () => eng.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      eng.dispose();
      engineRef.current = null;
    };
  }, [mapId]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        keysRef.current.Up = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        keysRef.current.Down = true;
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (snap.onFoot) engineRef.current?.jump();
        else keysRef.current.Down = true;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        keysRef.current.Left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        keysRef.current.Right = true;
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        engineRef.current?.setRunning(true);
      } else if (!e.repeat) {
        if (e.code === 'KeyE') engineRef.current?.toggleOnFoot();
        else if (e.code === 'KeyC') engineRef.current?.cycleCamera();
        else if (e.code === 'KeyR') engineRef.current?.resetCameraLook();
        else if (e.code === 'KeyH') engineRef.current?.honk();
        else if (e.code === 'KeyM') onToggleRadio();
        else if (e.code === 'Escape') {
          if (document.pointerLockElement) document.exitPointerLock?.();
          else onExit();
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keysRef.current.Up = false;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') keysRef.current.Down = false;
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.Left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.Right = false;
      else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') engineRef.current?.setRunning(false);
    };
    const clear = () => {
      keysRef.current.Up = false;
      keysRef.current.Down = false;
      keysRef.current.Left = false;
      keysRef.current.Right = false;
      engineRef.current?.setRunning(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, [onExit, onToggleRadio, snap.onFoot]);

  const hold = useCallback((k: 'Up' | 'Down' | 'Left' | 'Right', val: boolean) => {
    keysRef.current[k] = val;
  }, []);

  const cycleVehicle = useCallback(() => {
    const order: BikeCC[] = [100, 125, 250, 350, 500, 'auto', 'pajero'];
    const next = order[(order.indexOf(opts.bike) + 1) % order.length];
    onUpdateOpts({ bike: next });
    engineRef.current?.switchVehicle(next, opts.paint, opts.outfit);
  }, [onUpdateOpts, opts.bike, opts.outfit, opts.paint]);

  const cycleWeather = useCallback(() => {
    const order: WeatherMode[] = ['golden', 'rain', 'night'];
    const next = order[(order.indexOf(opts.weather) + 1) % order.length];
    onUpdateOpts({ weather: next });
    engineRef.current?.setWeather(next);
  }, [onUpdateOpts, opts.weather]);

  const mm = engineRef.current?.getMinimapSvgPoints(100, 100);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0f0d] text-[#f5f1e6] select-none">
      <div ref={hostRef} className="w-full h-full" />

      {/* Real First-Person Glass & Cockpit Overlay (Pajero, Auto, Bikes & Scooters) */}
      <CockpitGlassOverlay
        visible={snap.camMode === 'helmet' && !snap.onFoot}
        bike={snap.bike}
        weather={snap.weather}
        timeOfDay={snap.weather === 'night' ? 'night' : 'golden'}
        speedKmh={snap.speedKmh}
        gear={snap.gear}
        steerAngle={snap.steerAngle}
      />

      {/* Top-Left Hill Map Title + Minimap */}
      <div className="absolute top-3 left-3 z-20 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={onExit}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0e1512]/90 border border-white/15 hover:bg-[#1a2520] font-cond text-xs font-bold tracking-wider uppercase shadow"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>
          <div className="px-3.5 py-1.5 rounded-xl bg-[#0e1512]/90 border border-[#f6c927]/45 shadow">
            <div className="flex items-center gap-2 font-cond text-[10px] font-bold tracking-[0.14em] text-[#f6c927] uppercase">
              <Mountain className="w-3 h-3" />
              <span>{snap.tamil}</span>
            </div>
            <div className="font-cond text-sm font-bold leading-tight">{snap.title}</div>
          </div>
        </div>

        {/* Phase Pill */}
        <div
          className={`px-3.5 py-1.5 rounded-xl border shadow flex items-center justify-between gap-4 ${
            snap.phase === 'toSummit'
              ? 'bg-[#664b0a]/90 border-[#f6c927]'
              : 'bg-[#0e4f36]/90 border-[#38ef7d]'
          }`}
        >
          <div>
            <div className="font-cond text-[10px] font-bold uppercase tracking-wider text-white/80">
              {snap.phase === 'toSummit' ? 'CLIMB UP TO DROP' : 'RETURN DOWNHILL'}
            </div>
            <div className="font-cond text-xs sm:text-sm font-bold">
              {snap.phase === 'toSummit'
                ? mapId === 'ooty'
                  ? 'Ooty Hilltop Bus Stand'
                  : 'Murugan Temple Top'
                : 'Bottom Bus Stand'}
            </div>
          </div>
          <div className="text-right tabular-nums">
            <div className="font-cond text-sm font-bold text-[#ffe678]">{snap.distMeters} m</div>
            <div className="text-[10px] text-white/75">Alt {snap.altitudeM} m</div>
          </div>
        </div>

        {/* Medium-Size Hill Minimap */}
        {mm && (
          <div className="w-[180px] h-[126px] sm:w-[216px] sm:h-[150px] rounded-2xl overflow-hidden bg-[#0e1a15]/92 border border-white/20 shadow-2xl relative">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              <polyline
                points={mm.path}
                fill="none"
                stroke={mapId === 'ooty' ? '#6ee7b7' : '#ff9d42'}
                strokeWidth="3.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <circle cx={mm.tx} cy={mm.tz} r="4.2" fill={snap.phase === 'toSummit' ? '#f6c927' : '#1ee07c'} />
              <circle cx={mm.px} cy={mm.pz} r="3.4" fill="#ffffff" stroke="#c8242c" strokeWidth="1.2" />
            </svg>
            <div className="absolute bottom-1 left-1.5 text-[8px] font-bold tracking-wider text-white/75">
              LOOP {snap.laps} · {mapId === 'ooty' ? 'OOTY GHAT' : 'MARUDHAMALAI'}
            </div>
          </div>
        )}
      </div>

      {/* Notice Banner */}
      {snap.notice && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-4 py-1.5 rounded-xl bg-[#0d1412]/90 border border-[#f6c927]/50 font-cond text-xs sm:text-sm shadow-lg text-center max-w-[90vw]">
          {snap.notice}
        </div>
      )}

      {/* Top-Right Quick Actions */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        <button
          onClick={cycleVehicle}
          title="Switch Vehicle"
          className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#164a38]/95 border border-[#f6c927]/55 hover:bg-[#1e6049] font-cond text-[11px] font-bold tracking-wider shadow"
        >
          <Bike className="w-3.5 h-3.5 text-[#f6c927]" />
          <span>{formatVehicleCc(opts.bike)}</span>
        </button>
        <button
          onClick={cycleWeather}
          title="Cycle Weather"
          className="w-9 h-9 rounded-full bg-[#0e1512]/90 border border-white/15 hover:bg-[#1a2520] flex items-center justify-center shadow"
        >
          {opts.weather === 'rain' ? (
            <CloudRain className="w-4 h-4 text-[#7dd3fc]" />
          ) : opts.weather === 'night' ? (
            <Moon className="w-4 h-4 text-[#fde68a]" />
          ) : (
            <Sun className="w-4 h-4 text-[#f6c927]" />
          )}
        </button>
        <button
          onClick={() => engineRef.current?.resetToBusStand()}
          title="Reset to Bus Stand"
          className="w-9 h-9 rounded-full bg-[#0e1512]/90 border border-white/15 hover:bg-[#1a2520] flex items-center justify-center shadow"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          onClick={() => engineRef.current?.cycleCamera()}
          title="Camera (C)"
          className="w-9 h-9 rounded-full bg-[#0e1512]/90 border border-white/15 hover:bg-[#1a2520] flex items-center justify-center shadow"
        >
          <Camera className="w-4 h-4" />
        </button>
        <button
          onClick={onToggleRadio}
          title="Radio (M)"
          className={`w-9 h-9 rounded-full border flex items-center justify-center shadow ${
            radioPlaying ? 'bg-[#be242c] border-white/25' : 'bg-[#0e1512]/90 border-white/15 hover:bg-[#1a2520]'
          }`}
        >
          <Music className="w-4 h-4" />
        </button>
        <button
          onClick={() => onUpdateOpts({ muted: !opts.muted })}
          aria-label="Toggle mute"
          className="w-9 h-9 rounded-full bg-[#0e1512]/90 border border-white/15 hover:bg-[#1a2520] flex items-center justify-center shadow"
        >
          {opts.muted ? <VolumeX className="w-4 h-4 text-[#f07177]" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Bottom-Left Speedometer */}
      <div className="absolute bottom-3 left-3 z-20 flex items-center gap-3 px-4 py-2 rounded-2xl bg-[#0e1512]/90 border border-[#f6c927]/35 shadow-xl">
        <div className="text-center tabular-nums">
          <div className="font-display text-3xl leading-none text-white">{snap.onFoot ? 'WALK' : snap.speedKmh}</div>
          <div className="text-[9px] font-cond tracking-widest text-white/60 uppercase">
            {snap.onFoot ? 'ON FOOT' : 'KM/H'}
          </div>
        </div>
        {!snap.onFoot && (
          <div className="w-7 h-7 rounded-lg bg-[#f6c927] text-[#121614] font-cond font-black flex items-center justify-center text-sm">
            {snap.gear < 0 ? 'R' : snap.gear === 0 ? 'N' : snap.gear}
          </div>
        )}
        <button
          onClick={() => engineRef.current?.toggleOnFoot()}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-cond text-[11px] font-bold"
        >
          <Footprints className="w-3.5 h-3.5" />
          <span>{snap.onFoot ? 'DRIVE (E)' : 'EXIT (E)'}</span>
        </button>
      </div>

      {/* Desktop Controls Hint */}
      {isDesktopDevice && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-[#0e1512]/80 border border-white/10 text-[10px] font-cond tracking-wider text-white/80">
          <span>WASD Drive</span>·<span>E Exit/Enter</span>·<span>Space {snap.onFoot ? 'Jump' : 'Brake'}</span>·<span>C Cam</span>·<span>R Recenter</span>
        </div>
      )}

      {/* Touch Controls on Mobile */}
      {!isDesktopDevice && (
        <div className="absolute bottom-3 right-3 z-20 flex items-center gap-2">
          <button
            onPointerDown={() => hold('Left', true)}
            onPointerUp={() => hold('Left', false)}
            onPointerCancel={() => hold('Left', false)}
            className="w-12 h-12 rounded-xl bg-black/55 border border-white/20 text-lg font-bold"
          >
            ←
          </button>
          <button
            onPointerDown={() => hold('Right', true)}
            onPointerUp={() => hold('Right', false)}
            onPointerCancel={() => hold('Right', false)}
            className="w-12 h-12 rounded-xl bg-black/55 border border-white/20 text-lg font-bold"
          >
            →
          </button>
          <button
            onPointerDown={() => (snap.onFoot ? engineRef.current?.jump() : hold('Down', true))}
            onPointerUp={() => hold('Down', false)}
            onPointerCancel={() => hold('Down', false)}
            className="px-3 h-12 rounded-xl bg-[#be242c]/85 border border-white/25 font-cond text-xs font-bold"
          >
            {snap.onFoot ? 'JUMP' : 'BRAKE'}
          </button>
          <button
            onPointerDown={() => hold('Up', true)}
            onPointerUp={() => hold('Up', false)}
            onPointerCancel={() => hold('Up', false)}
            className="px-4 h-12 rounded-xl bg-[#16965e]/90 border border-white/25 font-cond text-xs font-bold"
          >
            GAS
          </button>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center font-cond text-lg">
          WebGL context lost — restoring…
        </div>
      )}
    </div>
  );
};
