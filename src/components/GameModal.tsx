import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CloudRain,
  Compass,
  Flag,
  Flame,
  Info,
  Keyboard,
  MapPin,
  Moon,
  Music,
  Play,
  RotateCcw,
  Settings,
  Shirt,
  SkipForward,
  Sun,
  Sunrise,
  Trophy,
  X,
} from 'lucide-react';
import {
  getDailyChallenge,
  LANDMARK_CHECKPOINTS,
  levels,
  routes,
  type LandmarkCheckpoint,
} from '../game/missions';
import { countWins } from '../game/progress';
import { formatClock } from '../game/sim';
import { soundEngine } from '../game/sound';
import {
  ACHIEVEMENTS,
  formatVehicleCc,
  type CameraView,
  type GameOptions,
  type QualityMode,
  type RideEndSummary,
  type WeatherMode,
} from '../game/types';

export type ModalId =
  | null
  | 'rideMenu'
  | 'routes'
  | 'missions'
  | 'controls'
  | 'settings'
  | 'radio'
  | 'badges'
  | 'credits'
  | 'paused'
  | 'end';

interface GameModalProps {
  modal: ModalId;
  opts: GameOptions;
  summary: RideEndSummary | null;
  inRide?: boolean;
  radioPlaying: boolean;
  trackName: string;
  onClose: () => void;
  onOpen: (id: ModalId) => void;
  onOpenCharacter: () => void;
  onUpdateOpts: (patch: Partial<GameOptions>) => void;
  onToggleTilt: (enabled: boolean) => void;
  onCycleWeather: () => void;
  onStartMission: (levelIndex: number) => void;
  onStartEndless: () => void;
  onStartDaily: () => void;
  onJumpCheckpoint: (route: number, s: number) => void;
  onRestart: () => void;
  onQuit: () => void;
  onResume: () => void;
  onNextMission: () => void;
  onToggleRadio: () => void;
  onNextTrack: () => void;
  onSelectTrack: (idx: number) => void;
  onAddSongs: (files: FileList) => void;
}

const weatherMeta: Record<WeatherMode, { label: string; desc: string; icon: React.ReactNode }> = {
  morning: { label: 'Morning', desc: 'Crisp blue daylight', icon: <Sunrise className="w-4 h-4" /> },
  golden: { label: 'Golden hour', desc: 'Sunlit evening ride', icon: <Sun className="w-4 h-4" /> },
  rain: { label: 'Monsoon', desc: 'Wet roads & rain', icon: <CloudRain className="w-4 h-4" /> },
  night: { label: 'Night', desc: 'Lamps & night rush', icon: <Moon className="w-4 h-4" /> },
};

export const GameModal: React.FC<GameModalProps> = ({
  modal,
  opts,
  summary,
  inRide,
  radioPlaying,
  trackName,
  onClose,
  onOpen,
  onOpenCharacter,
  onUpdateOpts,
  onToggleTilt,
  onCycleWeather,
  onStartMission,
  onStartEndless,
  onStartDaily,
  onJumpCheckpoint,
  onRestart,
  onQuit,
  onResume,
  onNextMission,
  onToggleRadio,
  onNextTrack,
  onSelectTrack,
  onAddSongs,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedPlace, setSelectedPlace] = useState<LandmarkCheckpoint | null>(null);
  const [shiftWeather, setShiftWeather] = useState<WeatherMode>(opts.weather);
  const [shiftFree, setShiftFree] = useState<boolean>(opts.free);
  const [shiftDynamic, setShiftDynamic] = useState<boolean>(opts.dynamicWeather);

  useEffect(() => {
    if (modal !== 'routes') {
      setSelectedPlace(null);
    }
  }, [modal]);

  if (!modal) return null;

  const openPlaceChooser = (cp: LandmarkCheckpoint) => {
    setShiftWeather(opts.weather);
    setShiftFree(opts.free);
    setShiftDynamic(opts.dynamicWeather);
    setSelectedPlace(cp);
  };

  const launchFromChooser = () => {
    if (!selectedPlace) return;
    onUpdateOpts({
      route: selectedPlace.route,
      weather: shiftWeather,
      free: shiftFree,
      dynamicWeather: shiftDynamic,
    });
    const { route, s } = selectedPlace;
    setSelectedPlace(null);
    onJumpCheckpoint(route, s);
  };

  const wins = countWins(opts);
  const canDismiss = modal !== 'end' && modal !== 'paused';

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-[#050807]/80"
      onClick={(e) => {
        if (e.target === e.currentTarget && canDismiss) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl max-h-[92dvh] overflow-y-auto touch-scroll bg-[#101714] border border-white/14 text-[#f5f1e6] rounded-xl p-4 sm:p-6 md:p-8 shadow-2xl">
        {canDismiss && (
          <button
            onClick={onClose}
            aria-label="Close"
            className="sticky top-0 float-right z-10 w-9 h-9 rounded-full bg-[#19241f] border border-white/12 flex items-center justify-center hover:bg-[#24332c] hover:border-[#d9a843]/55 transition-colors"
          >
            <X className="w-4 h-4 text-[#f5f1e6]" />
          </button>
        )}

        {/* RIDE MENU */}
        {modal === 'rideMenu' && (
          <div>
            <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-1">
              Pushpa Raj Ride · Coimbatore
            </p>
            <h2 className="font-display text-3xl tracking-wide mb-6">Ride menu</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
              <button
                onClick={() => onOpen('missions')}
                className="flex items-center gap-2.5 px-4 py-3.5 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 hover:border-[#d9a843]/50 font-cond text-lg tracking-wider transition-colors"
              >
                <Flag className="w-4 h-4 text-[#d9a843]" /> MISSIONS
                <span className="ml-auto text-sm text-[#e8c166] tabular-nums">{wins}/{levels.length}</span>
              </button>
              <button
                onClick={onCycleWeather}
                className="flex items-center gap-2.5 px-4 py-3.5 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 hover:border-[#d9a843]/50 font-cond text-lg tracking-wider transition-colors"
              >
                <span className="text-[#d9a843]">{weatherMeta[opts.weather].icon}</span>
                {weatherMeta[opts.weather].label}
              </button>
              <button
                onClick={() => onOpen('settings')}
                className="flex items-center gap-2.5 px-4 py-3.5 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 hover:border-[#d9a843]/50 font-cond text-lg tracking-wider transition-colors"
              >
                <Settings className="w-4 h-4 text-[#d9a843]" /> SETTINGS
              </button>
              <button
                onClick={() => onOpen('controls')}
                className="flex items-center gap-2.5 px-4 py-3.5 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 hover:border-[#d9a843]/50 font-cond text-lg tracking-wider transition-colors"
              >
                <Keyboard className="w-4 h-4 text-[#d9a843]" /> CONTROLS
              </button>
              <button
                onClick={() => onOpen('credits')}
                className="flex items-center gap-2.5 px-4 py-3.5 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 hover:border-[#d9a843]/50 font-cond text-lg tracking-wider transition-colors"
              >
                <Info className="w-4 h-4 text-[#d9a843]" /> CREDITS
              </button>
              <button
                onClick={onStartEndless}
                className="flex items-center gap-2.5 px-4 py-3 rounded-lg bg-[#be242c] hover:bg-[#d42f36] border border-white/15 font-cond text-base tracking-wider text-[#f5f1e6] transition-colors"
              >
                <Flame className="w-4 h-4 text-[#e8c166]" /> ENDLESS RUSH
              </button>
              <button
                onClick={onStartDaily}
                className="flex items-center gap-2.5 px-4 py-3 rounded-lg bg-[#126b49] hover:bg-[#17835a] border border-white/15 font-cond text-base tracking-wider text-[#f5f1e6] transition-colors"
              >
                <Calendar className="w-4 h-4 text-[#e8c166]" /> DAILY · ₹{getDailyChallenge().reward}
              </button>
              <button
                onClick={() => onOpen('routes')}
                className="flex items-center gap-2.5 px-4 py-3 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 hover:border-[#d9a843]/50 font-cond text-base tracking-wider transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#d9a843]" /> CHECKPOINTS
              </button>
              <button
                onClick={() => onOpen('badges')}
                className="col-span-2 sm:col-span-3 flex items-center justify-between gap-2.5 px-4 py-3 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-[#d9a843]/35 font-cond text-base tracking-wider transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Trophy className="w-4 h-4 text-[#d9a843]" /> BADGES &amp; LIFETIME STATS
                </span>
                <span className="text-sm text-[#e8c166] tabular-nums">
                  {opts.achievements.length}/{ACHIEVEMENTS.length}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-lg bg-[#0b110e] border border-white/10">
              <button
                onClick={onToggleRadio}
                aria-label="Play radio"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                  radioPlaying
                    ? 'bg-[#be242c] text-[#f5f1e6]'
                    : 'bg-[#19241f] text-[#f5f1e6] hover:bg-[#24332c]'
                }`}
              >
                {radioPlaying ? <Music className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <button
                onClick={() => onOpen('radio')}
                className="flex-1 text-left"
              >
                <span className="block text-[11px] font-cond tracking-widest text-[#e8c166]">KOVAI FM</span>
                <span className="block text-base font-medium truncate text-[#f5f1e6]">{trackName}</span>
              </button>
              <button
                onClick={onNextTrack}
                aria-label="Next song"
                className="w-9 h-9 rounded-full bg-[#16201b] hover:bg-[#24332c] border border-white/10 flex items-center justify-center transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ROUTES */}
        {modal === 'routes' && !selectedPlace && (
          <div>
            <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-1">
              Select your route
            </p>
            <h2 className="font-display text-3xl tracking-wide mb-4">Coimbatore rides</h2>
            <div className="divide-y divide-white/8 mb-5">
              {routes.map((rt, idx) => {
                const selected = opts.route === idx;
                return (
                  <button
                    key={rt.label}
                    onClick={() => {
                      onUpdateOpts({ route: idx });
                      onClose();
                    }}
                    className={`w-full text-left py-3.5 px-3 rounded-lg border transition-colors flex items-center justify-between gap-4 ${
                      selected
                        ? 'bg-[#172620] border-[#d9a843]/60'
                        : 'border-transparent hover:bg-[#16201b]'
                    }`}
                  >
                    <div>
                      <div className="font-cond text-xl tracking-wide text-[#f5f1e6] flex items-center gap-2">
                        <span>{rt.from} → {rt.to}</span>
                        {selected && (
                          <span className="text-xs font-body text-[#e8c166]">Selected</span>
                        )}
                      </div>
                      <p className="text-sm text-[#9aa59d]">
                        {rt.label} · {rt.info}
                      </p>
                    </div>
                    <div className="text-right shrink-0 font-cond tabular-nums">
                      <span className="block text-lg text-[#e8c166]">
                        {(idx === 3 && opts.free ? 11.2 : rt.km / 1000).toFixed(1)} km
                      </span>
                      <span className="block text-xs text-[#8a968e]">{formatClock(rt.time)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="border-t border-white/10 pt-3 mb-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase">
                  Instant landmark checkpoints
                </p>
                <span className="text-[11px] text-[#9aa59d]">
                  Tap a place to choose shift &amp; start
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LANDMARK_CHECKPOINTS.map((cp) => (
                  <button
                    key={`${cp.route}_${cp.s}`}
                    onClick={() => openPlaceChooser(cp)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#16201b] hover:bg-[#223029] border border-white/10 hover:border-[#d9a843]/55 font-cond text-sm tracking-wide text-[#f5f1e6] flex items-center gap-1 transition-colors"
                  >
                    <MapPin className="w-3 h-3 text-[#d9a843]" />
                    <span>{cp.name}</span>
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-[#9aa59d] leading-relaxed">
              On Avinashi Road Highway in Free Ride, steer into the far-left slip lane at a signed exit
              (Gandhipuram, Valankulam, or Peelamedu) to join a city route and rejoin the highway beyond it.
              Free Ride runs to the Kaniyur toll plaza at 11.2 km.
            </p>
          </div>
        )}

        {/* SHIFT & PLACE CHOOSER (opened from any landmark in main menu map) */}
        {modal === 'routes' && selectedPlace && (() => {
          const placeRoute = routes[selectedPlace.route] || routes[0];
          const distLabel =
            selectedPlace.s >= 1000
              ? `${(selectedPlace.s / 1000).toFixed(2)} km mark`
              : `${selectedPlace.s} m mark`;
          return (
            <div className="space-y-5">
              <div>
                <button
                  onClick={() => setSelectedPlace(null)}
                  className="inline-flex items-center gap-1.5 font-cond text-xs tracking-widest uppercase text-[#e8c166] hover:text-[#f5f1e6] transition-colors mb-2"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to routes
                </button>
                <h2 className="font-display text-3xl tracking-wide">Shift &amp; place</h2>
                <div className="mt-2 flex items-center justify-between gap-3 rounded-lg bg-[#16201b] border border-[#d9a843]/40 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="font-cond text-xl tracking-wide text-[#f5f1e6] flex items-center gap-2 truncate">
                      <MapPin className="w-4 h-4 text-[#d9a843] shrink-0" />
                      <span className="truncate">{selectedPlace.name}</span>
                    </div>
                    <p className="text-xs text-[#9aa59d] truncate">
                      {placeRoute.label} · {placeRoute.from} → {placeRoute.to}
                    </p>
                  </div>
                  <span className="font-cond text-sm tracking-wider text-[#e8c166] tabular-nums shrink-0">
                    {distLabel}
                  </span>
                </div>
              </div>

              {/* Shift chooser (time & weather) */}
              <div>
                <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-2">
                  Choose shift
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['morning', 'golden', 'rain', 'night'] as WeatherMode[]).map((w) => {
                    const active = shiftWeather === w;
                    return (
                      <button
                        key={w}
                        onClick={() => setShiftWeather(w)}
                        className={`text-left p-3 rounded-lg border transition-colors ${
                          active
                            ? 'bg-[#126b49] border-[#5cd09d]/60 text-[#f5f1e6]'
                            : 'bg-[#16201b] border-white/10 hover:bg-[#1f2e27] text-[#f5f1e6]'
                        }`}
                      >
                        <div className={`mb-1.5 ${active ? 'text-[#e8c166]' : 'text-[#d9a843]'}`}>
                          {weatherMeta[w].icon}
                        </div>
                        <div className="font-cond text-base font-bold tracking-wide leading-tight">
                          {weatherMeta[w].label}
                        </div>
                        <div className={`text-[11px] mt-0.5 ${active ? 'text-[#e0f2ea]' : 'text-[#9aa59d]'}`}>
                          {weatherMeta[w].desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setShiftFree(true)}
                    className={`px-3 py-1.5 rounded-lg border font-cond text-xs font-bold tracking-wider transition-colors ${
                      shiftFree
                        ? 'bg-[#d9a843] text-[#0a0f0d] border-[#e8c166]'
                        : 'bg-[#16201b] text-[#c5cdc6] border-white/10 hover:bg-[#1f2e27]'
                    }`}
                  >
                    FREE RIDE
                  </button>
                  <button
                    onClick={() => setShiftFree(false)}
                    className={`px-3 py-1.5 rounded-lg border font-cond text-xs font-bold tracking-wider transition-colors ${
                      !shiftFree
                        ? 'bg-[#d9a843] text-[#0a0f0d] border-[#e8c166]'
                        : 'bg-[#16201b] text-[#c5cdc6] border-white/10 hover:bg-[#1f2e27]'
                    }`}
                  >
                    TIMED RIDE
                  </button>
                  <button
                    onClick={() => setShiftDynamic((v) => !v)}
                    className={`ml-auto px-3 py-1.5 rounded-lg border font-cond text-xs tracking-wider transition-colors flex items-center gap-1.5 ${
                      shiftDynamic
                        ? 'bg-[#172620] text-[#5cd09d] border-[#5cd09d]/45'
                        : 'bg-[#16201b] text-[#9aa59d] border-white/10 hover:bg-[#1f2e27]'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Dynamic weather: {shiftDynamic ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              </div>

              {/* Place chooser */}
              <div>
                <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-2">
                  Choose place
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto touch-scroll pr-1">
                  {LANDMARK_CHECKPOINTS.map((cp) => {
                    const active = cp.route === selectedPlace.route && cp.s === selectedPlace.s;
                    const rt = routes[cp.route];
                    return (
                      <button
                        key={`pick_${cp.route}_${cp.s}`}
                        onClick={() => setSelectedPlace(cp)}
                        className={`text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[#172620] border-[#d9a843]/75 text-[#f5f1e6]'
                            : 'bg-[#16201b] border-white/8 hover:bg-[#223029] text-[#c5cdc6]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-cond text-sm sm:text-base tracking-wide flex items-center gap-1.5 truncate text-[#f5f1e6]">
                            <MapPin className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#e8c166]' : 'text-[#d9a843]/75'}`} />
                            <span className="truncate">{cp.name}</span>
                          </div>
                          <div className="text-[11px] text-[#8a968e] truncate pl-5">
                            {rt?.label}
                          </div>
                        </div>
                        {active && <Check className="w-4 h-4 text-[#e8c166] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                onClick={launchFromChooser}
                className="w-full py-3 rounded-lg bg-[#be242c] hover:bg-[#d42f36] text-[#f5f1e6] font-cond text-xl font-bold tracking-wider flex items-center justify-center gap-2 transition-colors shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>START AT {selectedPlace.name.toUpperCase()}</span>
              </button>
            </div>
          );
        })()}

        {/* MISSIONS */}
        {modal === 'missions' && (
          <div>
            <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-1">
              Pushpa Raj Ride · Career
            </p>
            <h2 className="font-display text-3xl tracking-wide mb-3">Missions</h2>
            <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-white/10 mb-4 text-sm">
              <span className="font-cond text-lg text-[#5cd09d] tabular-nums">
                ₹{Math.abs(opts.cash)} {opts.cash < 0 ? 'owed' : 'available'} · {wins}/{levels.length} completed
              </span>
              <span className="text-[#9aa59d]">Win 1 · 250 cc · Win 3 · 350 cc · Win 5 · 500 cc</span>
            </div>
            <p className="text-xs text-[#9aa59d] mb-4 leading-relaxed">
              Stop in the marked bay and wait for the countdown. Pull into green filter coffee bays
              for two seconds to recover up to 25% stress. Hitting a pedestrian or reaching 100% stress ends the mission.
            </p>
            <div className="divide-y divide-white/8">
              {levels.map((m, i) => {
                const best = opts.best[i];
                const cp = opts.checkpoints[i];
                return (
                  <button
                    key={m.name}
                    onClick={() => onStartMission(i)}
                    className="w-full text-left py-3 px-2 rounded-lg hover:bg-[#16201b] transition-colors flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="font-cond text-xl text-[#f5f1e6]">
                        {i + 1}. {m.name}
                        <span className="text-sm text-[#9aa59d] ml-2 font-body">
                          · {m.place}
                          {m.weather ? ` · ${m.weather === 'rain' ? 'Monsoon' : 'Night'}` : ''}
                        </span>
                      </div>
                      <p className="text-sm text-[#9aa59d] mt-0.5">{m.desc}</p>
                    </div>
                    <div className="text-right shrink-0 font-cond tabular-nums">
                      <span className="block text-base text-[#e8c166]">
                        {best ? `Best ${formatClock(best)}` : cp ? `Stop ${cp.delivered}/${m.stops.length}` : formatClock(m.limit)}
                      </span>
                      <span className="block text-xs text-[#8a968e]">{m.length} m</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* CONTROLS */}
        {modal === 'controls' && (
          <div>
            <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-1">
              Pushpa Raj Ride · Coimbatore
            </p>
            <h2 className="font-display text-3xl tracking-wide mb-3">Controls</h2>
            <p className="text-sm text-[#b9c2ba] mb-4 leading-relaxed">
              In Free Ride you earn ₹1 per 20 m plus near-miss overtake combos (₹15–₹55 each). Hold
              Brake at a standstill to paddle backwards in Reverse (R). Honk (H) to clear crossing
              pedestrians and street cows, and pop a Wheelie (E / Shift) for a speed boost. Pull into
              green filter coffee bays to recover stress.
            </p>
            <div className="divide-y divide-white/8 text-sm mb-4">
              {[
                ['Accelerate', 'W / ↑'],
                ['Brake & Reverse', 'S / ↓ / Space'],
                ['Steer', 'A D / ← →'],
                ['Wheelie boost', 'E / Shift'],
                ['Cruise control', 'F'],
                ['Horn', 'H'],
                ['Rear view', 'B'],
                ['Camera (Chase / Helmet)', 'C'],
                ['Radio on / off', 'M'],
                ['Hide / show HUD', 'U'],
                ['Pause', 'Esc / P'],
              ].map(([label, k]) => (
                <div key={label} className="flex items-center justify-between py-2">
                  <span className="text-[#c5cdc6]">{label}</span>
                  <span className="font-cond text-base tracking-wider text-[#e8c166]">{k}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {modal === 'settings' && (
          <div>
            <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-1">
              Pushpa Raj Ride · Coimbatore
            </p>
            <h2 className="font-display text-3xl tracking-wide mb-4">Settings</h2>
            <div className="space-y-4 mb-6 text-sm text-[#f5f1e6]">
              <label className="flex items-center justify-between gap-4">
                <span>Street sounds</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={opts.fx}
                  onChange={(e) => onUpdateOpts({ fx: Number(e.target.value) })}
                  className="w-44 accent-[#d9a843]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Kovai FM music</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={opts.vol}
                  onChange={(e) => onUpdateOpts({ vol: Number(e.target.value) })}
                  className="w-44 accent-[#d9a843]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Graphics</span>
                <select
                  value={opts.quality}
                  onChange={(e) => onUpdateOpts({ quality: e.target.value as QualityMode })}
                  className="bg-[#0b110e] border border-white/14 text-[#f5f1e6] rounded-md px-3 py-1.5"
                >
                  <option value="auto">Auto</option>
                  <option value="low">Light</option>
                  <option value="high">High</option>
                </select>
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Camera</span>
                <select
                  value={opts.view}
                  onChange={(e) => onUpdateOpts({ view: e.target.value as CameraView })}
                  className="bg-[#0b110e] border border-white/14 text-[#f5f1e6] rounded-md px-3 py-1.5"
                >
                  <option value="chase">Chase</option>
                  <option value="helmet">First-Person (Cockpit)</option>
                </select>
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Show touch controls</span>
                <input
                  type="checkbox"
                  checked={opts.touchOn}
                  onChange={(e) => onUpdateOpts({ touchOn: e.target.checked })}
                  className="w-5 h-5 accent-[#d9a843]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Touch button size · {Math.round(opts.touchSize * 100)}%</span>
                <input
                  type="range"
                  min={80}
                  max={145}
                  step={5}
                  value={Math.round(opts.touchSize * 100)}
                  onChange={(e) => onUpdateOpts({ touchSize: Number(e.target.value) / 100 })}
                  className="w-44 accent-[#d9a843]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Show instruments</span>
                <input
                  type="checkbox"
                  checked={opts.instruments}
                  onChange={(e) => onUpdateOpts({ instruments: e.target.checked })}
                  className="w-5 h-5 accent-[#d9a843]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Tilt steering (mobile)</span>
                <input
                  type="checkbox"
                  checked={opts.tiltSteer}
                  onChange={(e) => onToggleTilt(e.target.checked)}
                  className="w-5 h-5 accent-[#d9a843]"
                />
              </label>
              {opts.tiltSteer && (
                <label className="flex items-center justify-between gap-4">
                  <span>Tilt sensitivity · {Math.round(opts.tiltGain * 100)}%</span>
                  <input
                    type="range"
                    min={50}
                    max={180}
                    step={10}
                    value={Math.round(opts.tiltGain * 100)}
                    onChange={(e) => onUpdateOpts({ tiltGain: Number(e.target.value) / 100 })}
                    className="w-44 accent-[#d9a843]"
                  />
                </label>
              )}
              <label className="flex items-center justify-between gap-4">
                <span>Dynamic shifting weather</span>
                <input
                  type="checkbox"
                  checked={opts.dynamicWeather}
                  onChange={(e) => onUpdateOpts({ dynamicWeather: e.target.checked })}
                  className="w-5 h-5 accent-[#d9a843]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Tamil landmark &amp; signal callouts</span>
                <input
                  type="checkbox"
                  checked={opts.callouts}
                  onChange={(e) => onUpdateOpts({ callouts: e.target.checked })}
                  className="w-5 h-5 accent-[#d9a843]"
                />
              </label>
            </div>
            <button
              onClick={onClose}
              className="w-full py-3 rounded-lg bg-[#be242c] text-[#f5f1e6] font-cond text-xl tracking-wide hover:bg-[#d42f36] transition-colors"
            >
              Done
            </button>
          </div>
        )}

        {/* RADIO */}
        {modal === 'radio' && (
          <div>
            <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-1">
              Pushpa Raj Ride · Radio
            </p>
            <h2 className="font-display text-3xl tracking-wide mb-4">Kovai FM</h2>
            <div className="divide-y divide-white/8 mb-5">
              {soundEngine.tracks.map((tr, i) => {
                const current = soundEngine.index === i && radioPlaying;
                return (
                  <button
                    key={`${tr.name}_${i}`}
                    onClick={() => onSelectTrack(i)}
                    className={`w-full text-left py-3 px-2 flex items-center justify-between gap-3 rounded-lg border transition-colors ${
                      current
                        ? 'bg-[#172620] border-[#d9a843]/55 text-[#e8c166]'
                        : 'border-transparent hover:bg-[#16201b]'
                    }`}
                  >
                    <div>
                      <span className="flex items-center gap-2 font-cond text-xl">
                        {tr.freq && (
                          <span className="text-xs tracking-widest px-1.5 py-0.5 rounded bg-[#0b110e] border border-white/10 text-[#e8c166]">
                            {tr.freq}
                          </span>
                        )}
                        <span className="text-[#f5f1e6]">{tr.name}</span>
                      </span>
                      <span className="block text-xs text-[#9aa59d] mt-0.5">{tr.vibe}</span>
                    </div>
                    {current ? <Music className="w-4 h-4 shrink-0" /> : <Play className="w-4 h-4 opacity-50 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => fileRef.current?.click()}
              className="w-full py-2.5 rounded-lg bg-[#16201b] border border-white/12 hover:bg-[#1f2e27] font-cond text-lg tracking-wide transition-colors flex items-center justify-center gap-2"
            >
              <Music className="w-4 h-4 text-[#d9a843]" /> Add local songs
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="audio/*"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) onAddSongs(e.target.files);
                e.target.value = '';
              }}
            />
            <p className="text-xs text-[#9aa59d] mt-3">
              Original synthesized grooves play offline; any songs you add stay on this device.
            </p>
          </div>
        )}

        {/* BADGES & LIFETIME STATS */}
        {modal === 'badges' && (
          <div>
            <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-1">
              Pushpa Raj Ride · Rider Log
            </p>
            <h2 className="font-display text-3xl tracking-wide mb-4">Badges &amp; stats</h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5 tabular-nums">
              {[
                ['Distance', `${(opts.totalMeters / 1000).toFixed(2)} km`],
                ['Career wins', `${wins}/${levels.length}`],
                ['Near misses', `${opts.stats.nearMisses}`],
                ['Coffee breaks', `${opts.stats.coffeeBreaks}`],
                ['Refuels', `${opts.stats.refuels}`],
                ['Rush best', `${opts.rushBestMeters} m`],
                ['Daily streak', `${opts.dailyStreak} d`],
                ['Earned total', `₹${opts.stats.totalCashEarned}`],
              ].map(([label, value]) => (
                <div key={label} className="p-2.5 rounded-lg bg-[#16201b] border border-white/10">
                  <div className="font-cond text-[11px] tracking-wider text-[#9aa59d] uppercase">{label}</div>
                  <div className="font-cond text-xl text-[#e8c166] leading-tight mt-0.5">{value}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-5">
              {ACHIEVEMENTS.map((a) => {
                const earned = opts.achievements.includes(a.id);
                return (
                  <div
                    key={a.id}
                    className={`p-3 rounded-lg border transition-colors ${
                      earned
                        ? 'bg-[#172620] border-[#d9a843]/55'
                        : 'bg-[#0b110e]/60 border-white/6 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`font-cond text-base leading-tight ${earned ? 'text-[#f5f1e6]' : 'text-[#9aa59d]'}`}>
                        {a.title}
                      </span>
                      {earned ? (
                        <Check className="w-4 h-4 text-[#5cd09d] shrink-0" />
                      ) : (
                        <Trophy className="w-3.5 h-3.5 text-[#8a968e] shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#9aa59d] leading-snug">{a.desc}</p>
                  </div>
                );
              })}
            </div>

            <button
              onClick={onClose}
              className="w-full py-3 rounded-lg bg-[#be242c] text-[#f5f1e6] font-cond text-xl tracking-wide hover:bg-[#d42f36] transition-colors"
            >
              Done
            </button>
          </div>
        )}

        {/* CREDITS */}
        {modal === 'credits' && (
          <div className="space-y-3 text-sm text-[#c5cdc6] leading-relaxed">
            <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase">
              Pushpa Raj Ride · Coimbatore
            </p>
            <h2 className="font-display text-3xl tracking-wide text-[#f5f1e6]">About this ride</h2>
            <div className="rounded-lg border border-[#d9a843]/35 bg-[#121a16] p-3.5 space-y-1.5">
              <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase">
                Original Full Game Credits
              </p>
              <p className="text-[#f5f1e6] font-semibold">
                Full open-world Shift Mode base game by <span className="text-[#e8c166]">Siddhanth Kapoor</span>.
              </p>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#121a16] p-3.5 space-y-1.5">
              <p className="font-cond text-xs tracking-widest text-[#5cd09d] uppercase">
                Remake by Surya CS · Custom Additions
              </p>
              <ul className="list-disc list-inside space-y-1 text-[#d5ddd6]">
                <li>Playable <strong>Pushpa Raj</strong> 3D character remake</li>
                <li>Custom baroque shirt <strong>outfits</strong> (Emerald, Crimson/Maroon, Sky Blue, Golden Leopard)</li>
                <li><strong>3 custom vehicles</strong>: Pushpa Auto, DJ Pushpa 2 Bus, and Pushpa 2 Pajero</li>
                <li>Continuous unlimited <strong>Bike Taxi</strong>, <strong>Auto Driver</strong>, and <strong>Bus Driver</strong> pickup &amp; drop shift jobs with full-map waypoints</li>
              </ul>
            </div>
            <p>
              Seven simulated Coimbatore routes inspired by Cross Cut Road, Valankulam Lakefront,
              Lakshmi Mills &amp; Peelamedu industrial corridor, Avinashi Road flyover up to Kaniyur
              toll plaza, Marudhamalai Ghat, Race Course Loop, and the Ooty Foothills climb.
            </p>
            <p>
              All 3D vehicles, TNSTC buses, yellow-green Kovai autos, Tamil &amp; English shopboards,
              Western Ghats skyline, wet-road shaders, filter coffee animation, and Kovai FM grooves
              are generated procedurally in real time with Three.js and Web Audio.
            </p>
          </div>
        )}

        {/* PAUSED */}
        {modal === 'paused' && (
          <div>
            <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-1">
              Pushpa Raj Ride · Coimbatore
            </p>
            <h2 className="font-display text-3xl tracking-wide mb-4">Ride paused</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
              {(['morning', 'golden', 'rain', 'night'] as WeatherMode[]).map((w) => (
                <button
                  key={w}
                  onClick={() => onUpdateOpts({ weather: w })}
                  className={`py-2.5 px-2 rounded-lg border font-cond text-sm tracking-wide flex items-center justify-center gap-1.5 transition-colors ${
                    opts.weather === w
                      ? 'bg-[#126b49] text-[#f5f1e6] border-[#5cd09d]/50'
                      : 'bg-[#16201b] border-white/10 hover:bg-[#1f2e27]'
                  }`}
                >
                  {weatherMeta[w].icon}
                  <span>{weatherMeta[w].label}</span>
                </button>
              ))}
            </div>
            <button
              onClick={onResume}
              className="w-full py-3 mb-3 rounded-lg bg-[#be242c] text-[#f5f1e6] font-cond text-xl tracking-wide hover:bg-[#d42f36] transition-colors"
            >
              Resume ride
            </button>
            {inRide && (
              <div className="mb-4 border-t border-white/10 pt-3">
                <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-2">
                  Free roam route &amp; checkpoint jump
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {LANDMARK_CHECKPOINTS.map((cp) => (
                    <button
                      key={`p_${cp.route}_${cp.s}`}
                      onClick={() => onJumpCheckpoint(cp.route, cp.s)}
                      className="px-2.5 py-1 rounded-md bg-[#16201b] hover:bg-[#223029] border border-white/10 hover:border-[#d9a843]/55 font-cond text-xs tracking-wide text-[#f5f1e6] flex items-center gap-1 transition-colors"
                    >
                      <MapPin className="w-3 h-3 text-[#d9a843]" />
                      <span>{cp.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
              <button onClick={onOpenCharacter} className="py-2.5 rounded-lg bg-[#126b49] hover:bg-[#17835a] border border-[#5cd09d]/35 flex items-center justify-center gap-1.5 font-semibold transition-colors">
                <Shirt className="w-3.5 h-3.5 text-[#e8c166]" /> Character
              </button>
              <button onClick={() => onOpen('settings')} className="py-2.5 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 transition-colors">
                Settings
              </button>
              <button onClick={() => onOpen('controls')} className="py-2.5 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 transition-colors">
                Controls
              </button>
              <button onClick={() => onOpen('radio')} className="py-2.5 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 transition-colors">
                Kovai FM
              </button>
              <button onClick={onRestart} className="py-2.5 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 flex items-center justify-center gap-1.5 transition-colors">
                <RotateCcw className="w-3.5 h-3.5" /> Restart
              </button>
              <button onClick={onQuit} className="py-2.5 rounded-lg bg-[#16201b] hover:bg-[#1f2e27] border border-white/10 transition-colors">
                Main menu
              </button>
            </div>
          </div>
        )}

        {/* RIDE END */}
        {modal === 'end' && summary && (
          <div>
            <p className="font-cond text-xs tracking-widest text-[#e8c166] uppercase mb-1">
              {summary.failure ? 'RIDE ENDED' : 'ARRIVED'} · {summary.routeTo.toUpperCase()}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl tracking-wide mb-4">
              {summary.endless
                ? summary.isNewRecord
                  ? 'New Rush record!'
                  : 'Endless Rush ended'
                : summary.daily
                ? summary.dailyCompleted
                  ? 'Daily challenge cleared!'
                  : summary.failure || 'Target not met'
                : summary.failure
                ? summary.failure
                : summary.cleanRun
                ? summary.isNewRecord
                  ? 'New personal best!'
                  : 'Clean kilometre!'
                : summary.mission
                ? 'Mission complete'
                : 'Ride complete'}
            </h2>

            {summary.unlockedBike && (
              <div className="mb-4 p-3 rounded-lg bg-[#126b49]/30 border border-[#5cd09d]/40 text-[#5cd09d] font-cond text-lg">
                Unlocked {formatVehicleCc(summary.unlockedBike)} in Garage!
              </div>
            )}
            {summary.dailyCompleted && summary.reward > 0 && (
              <div className="mb-4 p-3 rounded-lg bg-[#126b49]/30 border border-[#5cd09d]/40 text-[#5cd09d] font-cond text-lg">
                Daily reward +₹{summary.reward} · Streak: {opts.dailyStreak} day{opts.dailyStreak === 1 ? '' : 's'}!
              </div>
            )}
            {summary.newBadges && summary.newBadges.length > 0 && (
              <div className="mb-4 p-3 rounded-lg bg-[#172620] border border-[#d9a843]/55 text-[#f5f1e6] font-cond text-base">
                <div className="flex items-center gap-1.5 text-xs tracking-widest text-[#e8c166] uppercase mb-1">
                  <Trophy className="w-3.5 h-3.5" /> New badge{summary.newBadges.length > 1 ? 's' : ''} unlocked
                </div>
                <div>
                  {summary.newBadges
                    .map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title || id)
                    .join(' · ')}
                </div>
              </div>
            )}
            {summary.endless && summary.rushBestMeters != null && (
              <div className="mb-4 p-3 rounded-lg bg-[#172620] border border-white/12 text-[#e8c166] font-cond text-lg tabular-nums">
                Distance: {summary.distance} m · Best Rush: {summary.rushBestMeters} m
              </div>
            )}

            <div className="divide-y divide-white/8 text-sm mb-5 tabular-nums">
              {summary.cleanRun ? (
                <>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9aa59d]">Distance</span>
                    <span>{summary.distance} m</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9aa59d]">Time</span>
                    <span>{(summary.timeMs / 1000).toFixed(2)} s</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9aa59d]">Personal best</span>
                    <span>{summary.bestMs ? `${(summary.bestMs / 1000).toFixed(2)} s` : '—'}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9aa59d]">Distance</span>
                    <span>{(summary.distance / 1000).toFixed(2)} km</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9aa59d]">Time</span>
                    <span>{summary.timeStr} / {summary.limitStr}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9aa59d]">Peak stress</span>
                    <span>{summary.peak}%</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9aa59d]">Traffic contacts · Red lights</span>
                    <span>{summary.contacts} · {summary.reds}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9aa59d]">Filter coffee breaks</span>
                    <span>{summary.breaks}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9aa59d]">Near misses · Best combo</span>
                    <span className="text-[#e8c166]">
                      {summary.nearMissCount} · ×{summary.nearMissBest || 0}
                    </span>
                  </div>
                  {summary.policeStops > 0 && (
                    <div className="flex justify-between py-2">
                      <span className="text-[#9aa59d]">Police speed traps</span>
                      <span className="text-[#f07177]">{summary.policeStops}</span>
                    </div>
                  )}
                  {(summary.refuels > 0 || summary.fuelCost > 0) && (
                    <div className="flex justify-between py-2">
                      <span className="text-[#9aa59d]">Petrol bunk refuels</span>
                      <span className="text-[#f07177]">
                        {summary.refuels} · −₹{summary.fuelCost}
                      </span>
                    </div>
                  )}
                  {summary.free && (
                    <div className="flex justify-between py-2">
                      <span className="text-[#9aa59d]">Earnings / Fines &amp; Service</span>
                      <span className="text-[#5cd09d]">
                        +₹{summary.earnings} / −₹{summary.fines + summary.repairs}
                      </span>
                    </div>
                  )}
                  {summary.reward > 0 && (
                    <div className="flex justify-between py-2">
                      <span className="text-[#9aa59d]">Mission reward</span>
                      <span className="text-[#5cd09d]">+₹{summary.reward}</span>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="space-y-2.5">
              {summary.nextLevelAvailable && (
                <button
                  onClick={onNextMission}
                  className="w-full py-3 rounded-lg bg-[#be242c] text-[#f5f1e6] font-cond text-xl tracking-wide hover:bg-[#d42f36] transition-colors"
                >
                  Next mission
                </button>
              )}
              <button
                onClick={onRestart}
                className={`w-full py-3 rounded-lg font-cond text-xl tracking-wide transition-colors ${
                  summary.nextLevelAvailable
                    ? 'bg-[#16201b] border border-white/12 hover:bg-[#1f2e27] text-[#f5f1e6]'
                    : 'bg-[#be242c] text-[#f5f1e6] hover:bg-[#d42f36]'
                }`}
              >
                {summary.cleanRun ? 'Retry 1 km' : 'Ride again'}
              </button>
              <button
                onClick={onQuit}
                className="w-full py-2.5 rounded-lg bg-[#16201b] border border-white/12 hover:bg-[#1f2e27] font-cond text-lg tracking-wide transition-colors"
              >
                Main menu
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
