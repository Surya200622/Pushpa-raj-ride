import React, { useState } from 'react';
import {
  BatteryCharging,
  Bike,
  Camera,
  ChevronLeft,
  CloudRain,
  Compass,
  Flashlight,
  Grid2x2,
  Home,
  MapPin,
  Megaphone,
  Moon,
  Music,
  Navigation,
  Phone,
  ShieldCheck,
  Signal,
  Smartphone,
  Star,
  Sun,
  TrainFront,
  Volume2,
  VolumeX,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import {
  LANDMARKS,
  OPEN_WORLD_SHOPS,
  RAILWAY_Z,
  ROAD_SEGMENTS,
  WORLD_BOUNDS,
  type LandmarkDef,
  type OpenWorldShopDef,
} from '../game/openWorldData';
import type { OpenWorldSnapshot } from '../game/openWorldEngine';
import { BIKE_SPECS, formatVehicleCc, type BikeCC, type WeatherMode } from '../game/types';

type PhoneApp = 'home' | 'ride' | 'map' | 'garage' | 'wallet' | 'train' | 'tools';

interface PushpaPhoneProps {
  open: boolean;
  onToggleOpen: () => void;
  snap: OpenWorldSnapshot;
  muted: boolean;
  radioPlaying: boolean;
  onAcceptJob: () => void;
  onSkipJob: () => void;
  onCancelJob: () => void;
  onToggleOnline: () => void;
  onSwitchVehicle: (cc: BikeCC) => void;
  onFastTravel: (lm: LandmarkDef) => void;
  onFastTravelShop: (sh: OpenWorldShopDef) => void;
  onDispatchTrain: () => void;
  onToggleHeadlights: () => void;
  onCycleCamera: () => void;
  onHonk: () => void;
  onSetWeather: (w: WeatherMode) => void;
  onToggleRadio: () => void;
  onToggleMute: () => void;
}

const mapX = (wx: number) => ((wx - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * 100;
const mapZ = (wz: number) => ((wz - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ)) * 100;

export const PushpaPhone: React.FC<PushpaPhoneProps> = ({
  open,
  onToggleOpen,
  snap,
  muted,
  radioPlaying,
  onAcceptJob,
  onSkipJob,
  onCancelJob,
  onToggleOnline,
  onSwitchVehicle,
  onFastTravel,
  onFastTravelShop,
  onDispatchTrain,
  onToggleHeadlights,
  onCycleCamera,
  onHonk,
  onSetWeather,
  onToggleRadio,
  onToggleMute,
}) => {
  const [app, setApp] = useState<PhoneApp>('ride');

  const now = new Date();
  const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  if (!open) {
    // Sleek floating iPhone pill button with live Dynamic Island status
    return (
      <button
        onClick={onToggleOpen}
        aria-label="Open Pushpa Raj iPhone"
        className="group flex items-center gap-2.5 pl-2 pr-3.5 py-2 rounded-full bg-[#0c1012]/92 border border-white/20 hover:border-[#f5c428] shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md transition-all pointer-events-auto"
      >
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#f6c927] to-[#e09314] flex items-center justify-center shadow-inner">
          <Smartphone className="w-4 h-4 text-[#111]" />
        </div>
        <div className="text-left leading-tight">
          <div className="font-cond text-[10px] font-bold tracking-[0.14em] text-[#f6c927] uppercase flex items-center gap-1.5">
            <span>PUSHPA RAJ APP</span>
            {(snap.offeredJob || snap.activeJob) && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#1ee07c] animate-pulse" />
            )}
          </div>
          <div className="font-cond text-xs font-semibold text-white/90">
            {snap.activeJob
              ? `${snap.passengerOnboard ? 'DROP' : 'PICK'} · ${snap.jobDistMeters}m`
              : snap.offeredJob
              ? `NEW RIDE · ₹${snap.offeredJob.baseFare}`
              : 'Open iPhone (P)'}
          </div>
        </div>
      </button>
    );
  }

  return (
    <div
      className="relative w-[292px] sm:w-[310px] h-[570px] sm:h-[600px] max-h-[82vh] rounded-[42px] p-[9px] bg-gradient-to-b from-[#3f444a] via-[#1c1f24] to-[#2e3238] shadow-[0_26px_64px_rgba(0,0,0,0.75)] border border-white/25 pointer-events-auto flex flex-col select-none"
      aria-label="Pushpa Raj iPhone"
    >
      {/* Side titanium buttons */}
      <div className="absolute -left-[3px] top-24 w-[3px] h-7 rounded-l bg-[#52575e]" />
      <div className="absolute -left-[3px] top-36 w-[3px] h-11 rounded-l bg-[#52575e]" />
      <div className="absolute -right-[3px] top-32 w-[3px] h-14 rounded-r bg-[#52575e]" />

      {/* Inner OLED screen */}
      <div className="relative flex-1 rounded-[34px] overflow-hidden bg-[#0a0f12] flex flex-col text-white border border-black">
        {/* Status Bar + Dynamic Island */}
        <div className="relative z-20 flex items-center justify-between px-5 pt-2.5 pb-1.5 text-[11px] font-semibold bg-black/50 backdrop-blur-sm">
          <span className="tabular-nums">{timeLabel}</span>

          {/* Dynamic Island */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black border border-white/10 min-w-[92px] justify-center shadow-inner">
            {snap.nearestGateClosed ? (
              <>
                <TrainFront className="w-3 h-3 text-[#ff5a4f] animate-pulse" />
                <span className="text-[9px] font-bold tracking-wider text-[#ff8b82]">LC CLOSED</span>
              </>
            ) : snap.activeJob ? (
              <>
                <Navigation className="w-3 h-3 text-[#1ee07c]" />
                <span className="text-[9px] font-bold tabular-nums text-[#8effc4]">
                  {snap.jobDistMeters}m
                </span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-[#1a1d22] border border-white/15" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#10293d]" />
              </>
            )}
          </div>

          <div className="flex items-center gap-1">
            <Signal className="w-3 h-3" />
            <Wifi className="w-3 h-3" />
            <BatteryCharging className="w-3.5 h-3.5 text-[#34d399]" />
          </div>
        </div>

        {/* App Header Bar */}
        <div className="flex items-center justify-between px-3.5 py-1.5 border-b border-white/10 bg-[#10161a]/90">
          {app !== 'home' ? (
            <button
              onClick={() => setApp('home')}
              className="flex items-center gap-0.5 text-xs text-[#f6c927] font-semibold hover:opacity-80"
            >
              <ChevronLeft className="w-4 h-4" /> Home
            </button>
          ) : (
            <span className="text-[11px] font-bold tracking-wider text-white/60">PUSHPA iOS</span>
          )}
          <span className="font-cond text-xs font-bold tracking-wider uppercase text-white/90 truncate max-w-[140px]">
            {app === 'ride'
              ? 'Pushpa Raj Ride App'
              : app === 'map'
              ? 'GPS Live Map'
              : app === 'garage'
              ? 'Switch Vehicle'
              : app === 'wallet'
              ? 'Earnings & Wallet'
              : app === 'train'
              ? 'Indian Railways'
              : app === 'tools'
              ? 'Quick Controls'
              : 'Home Screen'}
          </span>
          <button
            onClick={onToggleOpen}
            aria-label="Close iPhone"
            className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* === APP BODY === */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-2.5 space-y-2.5 scrollbar-thin">
          {/* HOME SCREEN */}
          {app === 'home' && (
            <div className="space-y-4 py-1">
              <div className="rounded-2xl p-3 bg-gradient-to-br from-[#193b2d] to-[#0f1f18] border border-[#5cd09d]/30">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold tracking-wider text-[#5cd09d] uppercase">
                      {snap.zone === 'bridge' ? 'SKYWAY BRIDGE' : snap.zone.toUpperCase()}
                    </div>
                    <div className="font-cond text-xl font-bold leading-tight">{snap.district}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-white/60">WALLET</div>
                    <div className="font-cond text-lg font-bold text-[#f6c927] tabular-nums">
                      ₹{snap.totalCash}
                    </div>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-white/80">
                  <span>{formatVehicleCc(snap.bike)}</span>
                  <span className="flex items-center gap-1 text-[#f6c927]">
                    <Star className="w-3 h-3 fill-current" /> {snap.driverRating.toFixed(1)} · {snap.ridesCompleted} rides
                  </span>
                </div>
              </div>

              {/* iPhone App Icon Grid */}
              <div className="grid grid-cols-3 gap-3 text-center">
                {[
                  { id: 'ride' as PhoneApp, label: 'Pushpa Ride', icon: Navigation, grad: 'from-[#f6c927] to-[#d98c10]', fg: 'text-black' },
                  { id: 'map' as PhoneApp, label: 'GPS Map', icon: MapPin, grad: 'from-[#16965e] to-[#0c5c39]', fg: 'text-white' },
                  { id: 'garage' as PhoneApp, label: 'Vehicles', icon: Bike, grad: 'from-[#c72830] to-[#7f151b]', fg: 'text-white' },
                  { id: 'wallet' as PhoneApp, label: 'Wallet', icon: Wallet, grad: 'from-[#2863b8] to-[#17396e]', fg: 'text-white' },
                  { id: 'train' as PhoneApp, label: 'Train Radar', icon: TrainFront, grad: 'from-[#1b6d3c] to-[#0f4524]', fg: 'text-[#f2ca2a]' },
                  { id: 'tools' as PhoneApp, label: 'Controls', icon: Grid2x2, grad: 'from-[#4c545e] to-[#272b30]', fg: 'text-white' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setApp(item.id)}
                    className="flex flex-col items-center gap-1.5 group"
                  >
                    <div
                      className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${item.grad} flex items-center justify-center shadow-lg border border-white/15 group-active:scale-95 transition-transform`}
                    >
                      <item.icon className={`w-7 h-7 ${item.fg}`} />
                    </div>
                    <span className="text-[10px] font-medium text-white/90">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* === PUSHPA RAJ RIDE APP (RAPIDO-STYLE ENDLESS JOBS) === */}
          {app === 'ride' && (
            <div className="space-y-2.5">
              {/* Brand Banner & Online Toggle */}
              <div className="rounded-2xl p-3 bg-gradient-to-r from-[#f6c927] to-[#e4a612] text-[#111] shadow-md">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display italic text-lg leading-none tracking-tight">
                      PUSHPA RAJ
                    </div>
                    <div className="font-cond text-[11px] font-bold tracking-[0.14em] uppercase opacity-80">
                      RIDE APP · RAPIDO UNLIMITED
                    </div>
                  </div>
                  <button
                    onClick={onToggleOnline}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase shadow transition-colors ${
                      snap.appOnline ? 'bg-[#0e6b43] text-white' : 'bg-[#2b2d30] text-white/75'
                    }`}
                  >
                    {snap.appOnline ? '● ONLINE' : 'OFFLINE'}
                  </button>
                </div>
                <div className="mt-2 pt-2 border-t border-black/15 flex items-center justify-between text-[11px] font-bold">
                  <span>{formatVehicleCc(snap.bike)}</span>
                  <span className="tabular-nums">Today: ₹{snap.sessionEarnings}</span>
                </div>
              </div>

              {/* Active Ongoing Ride */}
              {snap.activeJob && (
                <div className="rounded-2xl p-3 bg-[#12261d] border border-[#1ee07c]/45 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-[#1ee07c]/20 text-[#5ce8a2] text-[9px] font-bold tracking-wider uppercase">
                      {snap.activeJob.phase === 'toPickup' ? 'GO TO PICKUP' : 'PASSENGER ONBOARD'}
                    </span>
                    <span className="font-cond text-sm font-bold text-[#f6c927] tabular-nums">
                      ₹{snap.activeJob.baseFare}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#1ee07c]/15 border border-[#1ee07c]/40 flex items-center justify-center shrink-0">
                      <Navigation
                        className="w-5 h-5 text-[#1ee07c] transition-transform"
                        style={{ transform: `rotate(${(-snap.jobBearingRel * 180) / Math.PI}deg)` }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] text-white/60 uppercase tracking-wider">
                        {snap.activeJob.phase === 'toPickup' ? 'Pickup Point' : 'Drop-off Point'}
                      </div>
                      <div className="font-cond text-base font-bold leading-tight truncate">
                        {snap.activeJob.phase === 'toPickup'
                          ? snap.activeJob.pickup.name
                          : snap.activeJob.dropoff.name}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-display italic text-lg leading-none text-[#1ee07c] tabular-nums">
                        {snap.jobDistMeters >= 1000
                          ? `${(snap.jobDistMeters / 1000).toFixed(1)}k`
                          : `${snap.jobDistMeters}m`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-white/75 border-t border-white/10 pt-2">
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3 text-[#5ce8a2]" />
                      {snap.activeJob.passengerName} · ★ {snap.activeJob.rating}
                    </span>
                    <span className="text-[10px]">{snap.activeJob.distanceKm} km</span>
                  </div>

                  <div className="flex gap-1.5">
                    <button
                      onClick={() =>
                        onFastTravel(
                          snap.activeJob!.phase === 'toPickup'
                            ? snap.activeJob!.pickup
                            : snap.activeJob!.dropoff,
                        )
                      }
                      className="flex-1 py-1.5 rounded-lg bg-[#1c4b37] hover:bg-[#235c44] text-[10px] font-bold tracking-wider uppercase"
                    >
                      GPS Jump
                    </button>
                    <button
                      onClick={onCancelJob}
                      className="px-3 py-1.5 rounded-lg bg-[#4d1c20] hover:bg-[#66252a] text-[10px] font-bold tracking-wider uppercase text-[#ffadb2]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Incoming Endless Long-Distance Ride Request */}
              {!snap.activeJob && snap.offeredJob && (
                <div className="rounded-2xl p-3 bg-[#151c22] border border-[#f6c927]/55 space-y-2.5 shadow-lg">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-[#f6c927]/20 text-[#f6c927] text-[9px] font-bold tracking-wider">
                      {snap.offeredJob.tag} · {snap.offeredJob.vehicleLabel}
                    </span>
                    <span className="font-display italic text-xl text-[#5ce8a2] tabular-nums">
                      ₹{snap.offeredJob.baseFare}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">{snap.offeredJob.passengerName}</span>
                    <span className="flex items-center gap-0.5 text-[#f6c927] text-[11px]">
                      <Star className="w-3 h-3 fill-current" /> {snap.offeredJob.rating}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11px] bg-black/30 rounded-xl p-2 border border-white/10">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#1ee07c] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[9px] text-white/50 uppercase">Pickup</div>
                        <div className="font-semibold truncate">{snap.offeredJob.pickup.name}</div>
                      </div>
                    </div>
                    <div className="ml-1 border-l border-dashed border-white/25 h-2.5" />
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#f6c927] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[9px] text-white/50 uppercase">Long-Distance Drop</div>
                        <div className="font-semibold truncate">{snap.offeredJob.dropoff.name}</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-white/70">
                    <span className="uppercase">{snap.offeredJob.pickup.zone} → {snap.offeredJob.dropoff.zone}</span>
                    <span className="font-bold text-white tabular-nums">{snap.offeredJob.distanceKm} km</span>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={onSkipJob}
                      className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 font-cond text-xs font-bold tracking-wider uppercase"
                    >
                      Skip
                    </button>
                    <button
                      onClick={onAcceptJob}
                      className="flex-1 py-2 rounded-xl bg-[#16965e] hover:bg-[#1bb06f] font-cond text-sm font-bold tracking-wider uppercase shadow-md"
                    >
                      Accept Ride
                    </button>
                  </div>
                </div>
              )}

              {/* Quick action tiles */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setApp('map')}
                  className="p-2 rounded-xl bg-[#141b20] border border-white/10 hover:border-[#f6c927]/50 text-left"
                >
                  <div className="text-[10px] text-[#5ce8a2] font-bold">GPS MAP</div>
                  <div className="text-[11px] font-semibold">Fast Travel</div>
                </button>
                <button
                  onClick={() => setApp('train')}
                  className="p-2 rounded-xl bg-[#141b20] border border-white/10 hover:border-[#f6c927]/50 text-left"
                >
                  <div className="text-[10px] text-[#f6c927] font-bold">25-COACH TRAIN</div>
                  <div className="text-[11px] font-semibold">
                    {snap.nearestGateClosed ? 'Gate CLOSED' : 'Track Express'}
                  </div>
                </button>
              </div>
              <button
                onClick={() => setApp('garage')}
                className="w-full py-2 px-3 rounded-xl bg-[#1c2329] hover:bg-[#252e36] border border-white/10 flex items-center justify-between text-xs"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <Bike className="w-4 h-4 text-[#f6c927]" /> Switch Bike / Auto / Pajero
                </span>
                <span className="text-[10px] text-[#f6c927]">{formatVehicleCc(snap.bike)} ›</span>
              </button>
            </div>
          )}

          {/* === LIVE GPS MAP APP === */}
          {app === 'map' && (
            <div className="space-y-2">
              <div className="relative rounded-2xl overflow-hidden bg-[#13221c] border border-white/15 h-[225px]">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  {/* Ocean East (Marina Beach) */}
                  <rect x="94" y="0" width="6" height="100" fill="#126896" />
                  {/* River Channel */}
                  <rect x="48" y="0" width="5" height="100" fill="#1d5f82" opacity="0.7" />
                  {/* Valankulam Lake */}
                  <ellipse cx="42" cy="83" rx="6" ry="7" fill="#1d5f82" opacity="0.85" />

                  {/* All Roads */}
                  {ROAD_SEGMENTS.map((seg) =>
                    seg.axis === 'x' ? (
                      <line
                        key={seg.id}
                        x1={mapX(seg.from)}
                        y1={mapZ(seg.coord)}
                        x2={mapX(seg.to)}
                        y2={mapZ(seg.coord)}
                        stroke={seg.elevation ? '#f5c428' : seg.kind === 'street' ? '#6d7772' : '#cfd6d2'}
                        strokeWidth={seg.kind === 'highway' ? 2.1 : seg.kind === 'street' ? 0.8 : 1.3}
                      />
                    ) : (
                      <line
                        key={seg.id}
                        x1={mapX(seg.coord)}
                        y1={mapZ(seg.from)}
                        x2={mapX(seg.coord)}
                        y2={mapZ(seg.to)}
                        stroke={seg.kind === 'street' ? '#6d7772' : '#cfd6d2'}
                        strokeWidth={seg.kind === 'highway' ? 1.9 : seg.kind === 'street' ? 0.8 : 1.25}
                      />
                    ),
                  )}

                  {/* Railway Line */}
                  <line
                    x1="0"
                    y1={mapZ(RAILWAY_Z)}
                    x2="100"
                    y2={mapZ(RAILWAY_Z)}
                    stroke="#f2ca2a"
                    strokeDasharray="1.8 1.2"
                    strokeWidth="1.2"
                  />

                  {/* Moving 25-Coach Train Bar */}
                  {snap.trainActive && (
                    <line
                      x1={Math.max(0, Math.min(100, mapX(snap.trainTailX)))}
                      y1={mapZ(RAILWAY_Z)}
                      x2={Math.max(0, Math.min(100, mapX(snap.trainFrontX)))}
                      y2={mapZ(RAILWAY_Z)}
                      stroke="#ff3d30"
                      strokeWidth="2.8"
                    />
                  )}

                  {/* LC Gates */}
                  {snap.gates.map((g) => (
                    <circle
                      key={g.def.id}
                      cx={mapX(g.def.x)}
                      cy={mapZ(g.def.z)}
                      r="1.7"
                      fill={g.closed ? '#ff3d30' : '#1ee07c'}
                    />
                  ))}

                  {/* Active road-following GPS route polyline */}
                  {snap.activeJob && snap.waypoints.length >= 2 && (
                    <polyline
                      points={snap.waypoints.map((p) => `${mapX(p.x)},${mapZ(p.z)}`).join(' ')}
                      fill="none"
                      stroke={snap.activeJob.phase === 'toPickup' ? '#1ee07c' : '#f6c927'}
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  )}
                  {snap.activeJob && snap.waypoints.length < 2 && (
                    <line
                      x1={mapX(snap.x)}
                      y1={mapZ(snap.z)}
                      x2={mapX(
                        snap.activeJob.phase === 'toPickup'
                          ? snap.activeJob.pickup.x
                          : snap.activeJob.dropoff.x,
                      )}
                      y2={mapZ(
                        snap.activeJob.phase === 'toPickup'
                          ? snap.activeJob.pickup.z
                          : snap.activeJob.dropoff.z,
                      )}
                      stroke={snap.activeJob.phase === 'toPickup' ? '#1ee07c' : '#f6c927'}
                      strokeWidth="1.5"
                      strokeDasharray="2 1.5"
                    />
                  )}

                  {/* Target beacon pin */}
                  {snap.activeJob && (
                    <circle
                      cx={mapX(
                        snap.activeJob.phase === 'toPickup'
                          ? snap.activeJob.pickup.x
                          : snap.activeJob.dropoff.x,
                      )}
                      cy={mapZ(
                        snap.activeJob.phase === 'toPickup'
                          ? snap.activeJob.pickup.z
                          : snap.activeJob.dropoff.z,
                      )}
                      r="3"
                      fill={snap.activeJob.phase === 'toPickup' ? '#1ee07c' : '#f6c927'}
                      stroke="#000"
                      strokeWidth="0.6"
                    />
                  )}

                  {/* Player arrow */}
                  <circle cx={mapX(snap.x)} cy={mapZ(snap.z)} r="2.8" fill="#ffffff" stroke="#c8242c" strokeWidth="1.2" />

                  <text x="12" y="10" fill="#ffd86b" fontSize="5" fontWeight="bold">COIMBATORE</text>
                  <text x="64" y="10" fill="#8fd3ff" fontSize="5" fontWeight="bold">CHENNAI</text>
                  <text x="41" y="47" fill="#f6c927" fontSize="3.8" fontWeight="bold">SKYWAY</text>
                </svg>
              </div>

              <div className="text-[10px] font-bold tracking-wider text-white/60 uppercase px-1">
                Tap landmark to Fast Travel
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {LANDMARKS.map((lm) => (
                  <button
                    key={lm.id}
                    onClick={() => onFastTravel(lm)}
                    className="p-2 rounded-xl bg-[#141c21] hover:bg-[#1e2a31] border border-white/10 text-left transition-colors"
                  >
                    <div className="text-[9px] font-bold uppercase tracking-wider text-[#f6c927]">
                      {lm.category === 'crossing' ? 'LC GATE' : lm.zone}
                    </div>
                    <div className="text-[11px] font-semibold truncate">{lm.shortName}</div>
                  </button>
                ))}
              </div>
              <div className="text-[10px] font-bold tracking-wider text-[#5ce8a2] uppercase px-1 pt-1">
                Tea Shops &amp; Local Stores (Walk In!)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {OPEN_WORLD_SHOPS.map((sh) => (
                  <button
                    key={sh.id}
                    onClick={() => onFastTravelShop(sh)}
                    className="p-2 rounded-xl bg-[#11241c] hover:bg-[#1a3529] border border-[#1ee07c]/30 text-left transition-colors"
                  >
                    <div className="text-[9px] font-bold uppercase tracking-wider text-[#5ce8a2]">
                      {sh.kind}
                    </div>
                    <div className="text-[11px] font-semibold truncate">{sh.name}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* === GARAGE / SWITCH VEHICLE APP === */}
          {app === 'garage' && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold tracking-wider text-white/60 uppercase px-1">
                All Vehicles Unlocked · Instant Switch
              </div>
              {BIKE_SPECS.map((spec) => {
                const active = snap.bike === spec.cc;
                return (
                  <button
                    key={String(spec.cc)}
                    onClick={() => onSwitchVehicle(spec.cc)}
                    className={`w-full p-2.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-[#193b2d] border-[#1ee07c]'
                        : 'bg-[#141b20] border-white/10 hover:border-[#f6c927]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-cond text-sm font-bold">{spec.name}</span>
                      <span className={`text-[10px] font-bold ${active ? 'text-[#5ce8a2]' : 'text-[#f6c927]'}`}>
                        {active ? 'ACTIVE' : formatVehicleCc(spec.cc)}
                      </span>
                    </div>
                    <div className="text-[10px] text-white/60 mt-0.5">{spec.info}</div>
                  </button>
                );
              })}
            </div>
          )}

          {/* === WALLET / EARNINGS APP === */}
          {app === 'wallet' && (
            <div className="space-y-2.5">
              <div className="rounded-2xl p-3 bg-gradient-to-br from-[#1d4c8f] to-[#10264a] border border-white/15">
                <div className="text-[10px] text-white/70 uppercase tracking-wider">Total Wallet Balance</div>
                <div className="font-display italic text-3xl text-[#f6c927] tabular-nums">
                  ₹{snap.totalCash}
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] border-t border-white/15 pt-2">
                  <span>Session: +₹{snap.sessionEarnings}</span>
                  <span>{snap.ridesCompleted} drops</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-center">
                <div className="rounded-xl p-2 bg-[#141c21] border border-white/10">
                  <div className="text-[10px] text-white/60">Distance</div>
                  <div className="font-cond text-base font-bold">{snap.totalKm} km</div>
                </div>
                <div className="rounded-xl p-2 bg-[#141c21] border border-white/10">
                  <div className="text-[10px] text-white/60">Rating</div>
                  <div className="font-cond text-base font-bold text-[#f6c927]">★ {snap.driverRating.toFixed(1)}</div>
                </div>
              </div>

              <div className="text-[10px] font-bold tracking-wider text-white/60 uppercase px-1">
                Recent Long-Distance Drops
              </div>
              {snap.rideHistory.length === 0 ? (
                <div className="text-[11px] text-white/50 text-center py-4 bg-[#12181d] rounded-xl border border-white/10">
                  Accept a ride in Pushpa Raj Ride App to start earning!
                </div>
              ) : (
                snap.rideHistory.map((h) => (
                  <div key={h.id} className="p-2 rounded-xl bg-[#12181d] border border-white/10 text-[11px]">
                    <div className="flex items-center justify-between font-bold">
                      <span>{h.from} → {h.to}</span>
                      <span className="text-[#5ce8a2]">+₹{h.fare + h.tip}</span>
                    </div>
                    <div className="text-[10px] text-white/60 mt-0.5">
                      {h.passengerName} · {h.distanceKm} km · {h.vehicleLabel}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* === TRAIN RADAR APP (25-COACH EXPRESS) === */}
          {app === 'train' && (
            <div className="space-y-2.5">
              <div className="rounded-2xl p-3 bg-gradient-to-br from-[#1b6d3c] to-[#114224] border border-[#f2ca2a]/50 space-y-2">
                <div className="flex items-center gap-2">
                  <TrainFront className="w-6 h-6 text-[#f2ca2a]" />
                  <div>
                    <div className="font-cond text-sm font-bold text-[#f2ca2a]">
                      INDIAN RAILWAYS · KJM 43304
                    </div>
                    <div className="text-[10px] text-white/85">
                      Twin Loco + 25 Passenger Coaches Express
                    </div>
                  </div>
                </div>
                <button
                  onClick={onDispatchTrain}
                  className="w-full py-2 rounded-xl bg-[#f2ca2a] hover:bg-[#ffd84d] text-[#111] font-cond text-xs font-bold tracking-wider uppercase shadow"
                >
                  Dispatch 25-Coach Train Here Now
                </button>
              </div>

              <div className="space-y-1.5">
                {snap.gates.map((g) => (
                  <div
                    key={g.def.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-[#141c21] border border-white/10"
                  >
                    <div>
                      <div className="text-[11px] font-semibold">{g.def.name}</div>
                      <div className="text-[9px] text-white/55 uppercase">
                        {g.def.zone} · x={g.def.x}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        g.trainHere
                          ? 'bg-[#d42f36] text-white animate-pulse'
                          : g.closed
                          ? 'bg-[#f6c927] text-black'
                          : 'bg-[#126b49] text-white'
                      }`}
                    >
                      {g.trainHere ? 'PASSING' : g.closed ? 'CLOSED' : 'OPEN'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* === TOOLS / QUICK CONTROLS === */}
          {app === 'tools' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={onToggleHeadlights}
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1 ${
                    snap.headlights ? 'bg-[#f6c927] text-black border-[#f6c927]' : 'bg-[#141c21] border-white/10'
                  }`}
                >
                  <Flashlight className="w-5 h-5" />
                  <span className="text-[10px] font-bold">Torch / Beam</span>
                </button>
                <button
                  onClick={onHonk}
                  className="p-3 rounded-2xl bg-[#141c21] hover:bg-[#1e2930] border border-white/10 flex flex-col items-center gap-1"
                >
                  <Megaphone className="w-5 h-5 text-[#f6c927]" />
                  <span className="text-[10px] font-bold">Horn</span>
                </button>
                <button
                  onClick={onCycleCamera}
                  className="p-3 rounded-2xl bg-[#141c21] hover:bg-[#1e2930] border border-white/10 flex flex-col items-center gap-1"
                >
                  <Camera className="w-5 h-5 text-[#5ce8a2]" />
                  <span className="text-[10px] font-bold">Cam: {snap.camMode}</span>
                </button>
                <button
                  onClick={onToggleRadio}
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1 ${
                    radioPlaying ? 'bg-[#be242c] border-white/25' : 'bg-[#141c21] border-white/10'
                  }`}
                >
                  <Music className="w-5 h-5" />
                  <span className="text-[10px] font-bold">Kovai FM</span>
                </button>
              </div>

              <div className="rounded-2xl p-2.5 bg-[#141c21] border border-white/10 space-y-1.5">
                <div className="text-[10px] font-bold text-white/60 uppercase tracking-wider">Weather & Time</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'golden' as WeatherMode, label: 'Golden', icon: Sun },
                    { id: 'rain' as WeatherMode, label: 'Rain', icon: CloudRain },
                    { id: 'night' as WeatherMode, label: 'Night', icon: Moon },
                  ]).map((w) => (
                    <button
                      key={w.id}
                      onClick={() => onSetWeather(w.id)}
                      className={`py-2 rounded-xl text-[10px] font-bold flex flex-col items-center gap-1 border ${
                        snap.weather === w.id
                          ? 'bg-[#193b2d] border-[#1ee07c] text-[#5ce8a2]'
                          : 'bg-black/25 border-white/10'
                      }`}
                    >
                      <w.icon className="w-4 h-4" />
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={onToggleMute}
                className="w-full py-2.5 px-3 rounded-xl bg-[#141c21] border border-white/10 flex items-center justify-between text-xs font-semibold"
              >
                <span className="flex items-center gap-2">
                  {muted ? <VolumeX className="w-4 h-4 text-[#f07177]" /> : <Volume2 className="w-4 h-4 text-[#5ce8a2]" />}
                  Audio
                </span>
                <span>{muted ? 'Muted' : 'Active'}</span>
              </button>

              <div className="rounded-xl p-2.5 bg-black/30 border border-white/10 text-[10px] text-white/70 space-y-0.5">
                <div className="font-bold text-[#f6c927] flex items-center gap-1">
                  <Compass className="w-3 h-3" /> OPEN WORLD CONTROLS
                </div>
                <div>W / ↑ Gas · S / ↓ Brake & Reverse</div>
                <div>A / D or ← / → Left & Right Turns</div>
                <div>P Phone · H Horn · C Camera · M Radio</div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom iPhone Dock */}
        <div className="px-4 py-2 bg-black/75 border-t border-white/10 flex items-center justify-between">
          <button onClick={() => setApp('ride')} className={`p-1.5 rounded-xl ${app === 'ride' ? 'bg-[#f6c927] text-black' : 'text-white/70 hover:text-white'}`} title="Pushpa Ride App">
            <Navigation className="w-4 h-4" />
          </button>
          <button onClick={() => setApp('map')} className={`p-1.5 rounded-xl ${app === 'map' ? 'bg-[#16965e] text-white' : 'text-white/70 hover:text-white'}`} title="Live GPS Map">
            <MapPin className="w-4 h-4" />
          </button>
          <button onClick={() => setApp('home')} className={`p-1.5 rounded-xl ${app === 'home' ? 'bg-white/20 text-white' : 'text-white/70 hover:text-white'}`} title="Home">
            <Home className="w-4 h-4" />
          </button>
          <button onClick={() => setApp('garage')} className={`p-1.5 rounded-xl ${app === 'garage' ? 'bg-[#c72830] text-white' : 'text-white/70 hover:text-white'}`} title="Switch Vehicle">
            <Bike className="w-4 h-4" />
          </button>
          <button onClick={() => setApp('train')} className={`p-1.5 rounded-xl ${app === 'train' ? 'bg-[#1b6d3c] text-[#f2ca2a]' : 'text-white/70 hover:text-white'}`} title="25-Coach Train Radar">
            <TrainFront className="w-4 h-4" />
          </button>
        </div>

        {/* Home Indicator Bar */}
        <div className="bg-black py-1.5 flex justify-center">
          <button
            onClick={() => setApp('home')}
            aria-label="Home indicator"
            className="w-28 h-1 rounded-full bg-white/45 hover:bg-white/75"
          />
        </div>
      </div>

      {/* Subtle safety/anti-clip badge */}
      <div className="sr-only">
        <ShieldCheck />
      </div>
    </div>
  );
};
