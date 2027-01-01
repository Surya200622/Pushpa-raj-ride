import React, { useEffect, useMemo, useState } from 'react';
import { Check, CloudRain, Flame, MapPin, Moon, Shuffle, Sun, Sunrise, Sunset, X } from 'lucide-react';
import {
  COIMBATORE_DISTRICTS,
  UNIFIED_EW_ROADS,
  UNIFIED_LANDMARKS,
  UNIFIED_NS_ROADS,
  type DistrictId,
} from '../game/coimbatoreDistricts';
import { routes } from '../game/missions';
import type { ShiftStats } from '../game/types';

export type ShiftModeKind = 'morning' | 'evening' | 'night' | 'monsoon' | 'free';
export type ShiftWeather = 'morning' | 'evening' | 'night' | 'monsoon';

export interface ShiftPlaceDef {
  id: string;
  keyNum: string;
  name: string;
  tamil: string;
  desc: string;
  district?: DistrictId;
  primary?: boolean;
  x?: number;
  z?: number;
}

export const SHIFT_PLACES: ReadonlyArray<ShiftPlaceDef> = UNIFIED_LANDMARKS.map((lm) => ({
  id: lm.id,
  keyNum: lm.keyNum,
  name: lm.name,
  tamil: lm.tamil,
  desc: lm.desc,
  district: lm.district,
  primary: lm.primary,
  x: lm.x,
  z: lm.z,
}));

export const START_RIDE_PLACES: ReadonlyArray<ShiftPlaceDef> = routes.map((r, idx) => ({
  id: String(idx),
  keyNum: String(idx + 1),
  name: r.label,
  tamil: `${r.from} → ${r.to}`,
  desc: r.info,
}));

const SHIFT_ITEMS: ReadonlyArray<{
  id: ShiftModeKind;
  title: string;
  desc: string;
  action: string;
}> = [
  { id: 'morning', title: 'Morning', desc: '8 to 11. Soft crisp light, cool dry streets.', action: 'Drive' },
  { id: 'evening', title: 'Evening', desc: '5 to 8. Golden sunset light, full busy streets.', action: 'Drive' },
  { id: 'night', title: 'Night', desc: '11 to 2. Quiet glowing streets, +25% night fare.', action: 'Drive' },
  { id: 'monsoon', title: 'Monsoon', desc: '3 to 6. Rainy wet roads, slippery & best tips.', action: 'Drive' },
  { id: 'free', title: 'Free Ride', desc: 'No clock and no rent. Choose your sky & ride all 7 districts.', action: 'Choose' },
];

// Schematic SVG coordinate projection matching real Greater Coimbatore world bounds
const MAP_W = 520;
const MAP_H = 340;
const WORLD_MIN_X = -380;
const WORLD_MAX_X = 380;
const WORLD_MIN_Z = -450;
const WORLD_MAX_Z = 450;
const pxX = (wx: number) => ((wx - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X)) * MAP_W;
const pxY = (wz: number) => ((wz - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * MAP_H;

interface ShiftModeModalProps {
  open: boolean;
  mode?: 'shift' | 'startRide';
  shiftStats?: ShiftStats;
  onClose: () => void;
  onLaunch: (shift: ShiftModeKind, weather: ShiftWeather, placeId: string) => void;
}

export const ShiftModeModal: React.FC<ShiftModeModalProps> = ({
  open,
  mode = 'shift',
  shiftStats,
  onClose,
  onLaunch,
}) => {
  const isStartRide = mode === 'startRide';
  const places = isStartRide ? START_RIDE_PLACES : SHIFT_PLACES;
  const [step, setStep] = useState<'shifts' | 'places' | 'freeSky'>('shifts');
  const [chosenShift, setChosenShift] = useState<ShiftModeKind>('evening');
  const [freeWeather, setFreeWeather] = useState<ShiftWeather>('morning');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [districtFilter, setDistrictFilter] = useState<DistrictId | 'all'>('all');

  const visitedSet = useMemo(
    () => new Set(shiftStats?.visitedLandmarks ?? []),
    [shiftStats?.visitedLandmarks],
  );
  const surgeDistrict = useMemo(
    () => COIMBATORE_DISTRICTS[Math.floor(Date.now() / 180000) % COIMBATORE_DISTRICTS.length],
    [open],
  );

  useEffect(() => {
    if (!open) {
      setStep('shifts');
      setSelectedIdx(0);
      setDistrictFilter('all');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (step !== 'shifts') setStep('shifts');
        else onClose();
        return;
      }
      if (step === 'places') {
        if (e.code === 'ArrowRight') setSelectedIdx((i) => (i + 1) % places.length);
        else if (e.code === 'ArrowLeft') setSelectedIdx((i) => (i - 1 + places.length) % places.length);
        else if (e.code === 'ArrowDown') setSelectedIdx((i) => (i + 3) % places.length);
        else if (e.code === 'ArrowUp') setSelectedIdx((i) => (i - 3 + places.length) % places.length);
        else if (e.code === 'Enter') {
          const w: ShiftWeather = chosenShift === 'free' ? freeWeather : chosenShift;
          onLaunch(chosenShift, w, places[selectedIdx].id);
        } else {
          const found = places.findIndex((p) => e.key.toUpperCase() === p.keyNum.toUpperCase());
          if (found >= 0) {
            setSelectedIdx(found);
            const w: ShiftWeather = chosenShift === 'free' ? freeWeather : chosenShift;
            onLaunch(chosenShift, w, places[found].id);
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step, selectedIdx, chosenShift, freeWeather, places, onLaunch, onClose]);

  if (!open) return null;

  const pickShift = (kind: ShiftModeKind) => {
    setChosenShift(kind);
    if (kind === 'free') setStep('freeSky');
    else setStep('places');
  };

  const launchPlace = (placeId: string) => {
    const w: ShiftWeather = chosenShift === 'free' ? freeWeather : chosenShift;
    onLaunch(chosenShift, w, placeId);
  };

  const activePlace = places[selectedIdx] ?? places[0];
  const filteredPlaces = !isStartRide && districtFilter !== 'all'
    ? places.filter((p) => p.district === districtFilter)
    : places;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/84"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[94dvh] flex flex-col rounded-2xl overflow-hidden border-2 border-[#f6c927] bg-[#16120e] text-[#f8f3e6] shadow-2xl">
        {/* Saffron Auto-Rickshaw Header */}
        <div className="bg-gradient-to-r from-[#f8cf3b] via-[#f2b31d] to-[#e89d14] text-[#17120c] px-4 py-2.5 flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <div className="font-tamil text-sm sm:text-base font-bold leading-tight truncate">
              {step === 'shifts'
                ? isStartRide
                  ? 'காலை-இரவு · Weather & Time'
                  : 'காலை-இரவு · Greater Coimbatore 360°'
                : step === 'freeSky'
                ? 'வானிலை தேர்வு · Free Ride Sky'
                : isStartRide
                ? 'எந்த சாலை? · Choose Your Map'
                : 'எங்கிருந்து ஆரம்பம்? · Pick Start Location on Map'}
            </div>
          </div>
          <button
            onClick={() => (step === 'shifts' ? onClose() : setStep('shifts'))}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#19140f] text-[#f8f3e6] font-cond text-xs font-bold tracking-wider hover:bg-[#2c2219] shrink-0"
          >
            {step === 'shifts' ? (
              <>
                <X className="w-3.5 h-3.5" /> Back
              </>
            ) : (
              'Back'
            )}
          </button>
        </div>

        <div
          className="h-2 w-full shrink-0"
          style={{
            background:
              'repeating-linear-gradient(135deg, #c92a22 0px, #c92a22 8px, #126b49 8px, #126b49 16px)',
          }}
        />

        {/* Step 1: SHIFTS */}
        {step === 'shifts' && (
          <div className="p-3 sm:p-5 space-y-2 flex-1 min-h-0 overflow-y-auto touch-scroll">
            {!isStartRide && shiftStats && (
              <div className="grid grid-cols-4 gap-2 mb-2 p-2.5 rounded-xl bg-[#221b13] border border-[#f6c927]/35 font-cond text-center tabular-nums">
                <div>
                  <div className="text-[10px] tracking-widest text-[#cfc4ae]">BEST SHIFT</div>
                  <div className="text-base sm:text-lg font-extrabold text-[#f6c927] leading-tight">₹{shiftStats.bestShiftCash}</div>
                </div>
                <div>
                  <div className="text-[10px] tracking-widest text-[#cfc4ae]">BEST STREAK</div>
                  <div className="text-base sm:text-lg font-extrabold text-[#5cd09d] leading-tight">{shiftStats.bestStreak}×</div>
                </div>
                <div>
                  <div className="text-[10px] tracking-widest text-[#cfc4ae]">STAMPS</div>
                  <div className="text-base sm:text-lg font-extrabold text-[#38bdf8] leading-tight">
                    {visitedSet.size}/{UNIFIED_LANDMARKS.length}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] tracking-widest text-[#cfc4ae]">CONTRACTS</div>
                  <div className="text-base sm:text-lg font-extrabold text-[#f8f3e6] leading-tight">
                    {shiftStats.contractsCompleted ?? 0}
                  </div>
                </div>
              </div>
            )}
            <p className="text-xs sm:text-sm text-[#cfc4ae] mb-1">
              {isStartRide
                ? 'Choose your time & weather, then pick any Coimbatore map to ride.'
                : 'All 7 Coimbatore routes merged into one 360° open world! Tap any landmark to start, chase 1.75× Surge fares, collect discovery stamps, and finish live shift contracts.'}
            </p>
            <div className="divide-y divide-white/10">
              {SHIFT_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => pickShift(item.id)}
                  className="w-full py-2.5 px-2 flex items-center justify-between gap-4 text-left hover:bg-white/5 rounded-lg transition-colors"
                >
                  <div>
                    <div className="font-cond text-base sm:text-lg font-bold tracking-wide text-[#f8f3e6]">
                      {item.title}
                    </div>
                    <div className="text-xs sm:text-sm text-[#c2b7a1]">{item.desc}</div>
                  </div>
                  <span className="shrink-0 px-4 py-1.5 rounded-lg border border-[#f6c927]/55 bg-[#2a2117] font-cond text-sm font-bold text-[#f6c927] hover:bg-[#f6c927] hover:text-black transition-colors">
                    {item.action}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 1b: FREE RIDE SKY PICKER */}
        {step === 'freeSky' && (
          <div className="p-4 sm:p-5 space-y-4">
            <p className="text-sm text-[#cfc4ae]">
              {isStartRide
                ? 'Choose any sky & weather for your Free Ride:'
                : 'Choose any sky & weather for your unlimited 360° Greater Coimbatore drive:'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {([
                ['morning', 'Morning', '8 AM · Crisp blue sky', <Sunrise key="m" className="w-5 h-5" />],
                ['evening', 'Evening', '6 PM · Golden dusk', <Sunset key="e" className="w-5 h-5" />],
                ['monsoon', 'Monsoon', 'Wet rain & puddles', <CloudRain key="r" className="w-5 h-5" />],
                ['night', 'Night', 'Lamps & headlights', <Moon key="n" className="w-5 h-5" />],
              ] as Array<[ShiftWeather, string, string, React.ReactNode]>).map(([id, lbl, sub, icon]) => (
                <button
                  key={id}
                  onClick={() => setFreeWeather(id)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    freeWeather === id
                      ? 'bg-[#f6c927] text-[#17120c] border-[#ffe89a]'
                      : 'bg-[#261e16] text-[#f8f3e6] border-white/12 hover:border-[#f6c927]/60'
                  }`}
                >
                  <div className="mb-1.5">{icon}</div>
                  <div className="font-cond text-base font-bold">{lbl}</div>
                  <div className={`text-[11px] ${freeWeather === id ? 'text-[#2b2012]' : 'text-[#bcae98]'}`}>{sub}</div>
                </button>
              ))}
            </div>
            <button
              onClick={() => setStep('places')}
              className="w-full py-2.5 rounded-xl bg-[#f6c927] hover:bg-[#ffd647] text-[#17120c] font-cond text-lg font-extrabold tracking-wider flex items-center justify-center gap-2"
            >
              <Sun className="w-4 h-4" /> {isStartRide ? 'NEXT · CHOOSE MAP' : 'NEXT · PICK START ON MAP'}
            </button>
          </div>
        )}

        {/* Step 2a: SHIFT MODE INTERACTIVE 2D GREATER COIMBATORE MAP PICKER */}
        {step === 'places' && !isStartRide && (
          <div className="p-2.5 sm:p-3.5 flex flex-col gap-2 flex-1 min-h-0 overflow-y-auto touch-scroll">
            {/* Compact District Legend / Filter Row + Live Surge Callout */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setDistrictFilter('all')}
                className={`px-2 py-0.5 rounded-md font-cond text-[11px] font-bold border transition-colors ${
                  districtFilter === 'all'
                    ? 'bg-[#f6c927] text-[#17120c] border-[#fff0b0]'
                    : 'bg-[#241c14] text-[#d9d0bd] border-white/15 hover:border-[#f6c927]/50'
                }`}
              >
                All 7 ({UNIFIED_LANDMARKS.length})
              </button>
              {COIMBATORE_DISTRICTS.map((d) => {
                const isSurge = d.id === surgeDistrict.id;
                const active = districtFilter === d.id;
                return (
                  <button
                    key={d.id}
                    onClick={() => {
                      setDistrictFilter(active ? 'all' : d.id);
                      const first = places.findIndex((p) => p.district === d.id);
                      if (first >= 0) setSelectedIdx(first);
                    }}
                    className={`px-2 py-0.5 rounded-md font-cond text-[11px] font-bold border flex items-center gap-1 transition-colors ${
                      active
                        ? 'bg-white text-[#14100b] border-white'
                        : isSurge
                        ? 'bg-[#382b08] text-[#ffe878] border-[#f6c927]'
                        : 'bg-[#221b13] text-[#e6dcc6] border-white/12 hover:border-white/40'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                    <span>{d.name.split(' ')[0]}</span>
                    {isSurge && <Flame className="w-3 h-3 text-[#f6c927]" />}
                  </button>
                );
              })}
              <span className="ml-auto font-cond text-[11px] font-bold text-[#38bdf8] tabular-nums">
                Stamps: {visitedSet.size}/{UNIFIED_LANDMARKS.length}
              </span>
            </div>

            {/* Split View: Interactive SVG Map + Synced Landmark Details List */}
            <div className="grid grid-cols-1 md:grid-cols-[1.35fr_1fr] gap-2.5 min-h-0">
              <div className="relative rounded-xl border border-white/15 bg-[#101816] overflow-hidden select-none">
                <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="w-full h-auto block max-h-[46dvh]">
                  {/* District Regions */}
                  {COIMBATORE_DISTRICTS.map((d) => {
                    const isSurge = d.id === surgeDistrict.id;
                    const x = pxX(d.minX);
                    const y = pxY(d.minZ);
                    const w = pxX(d.maxX) - x;
                    const h = pxY(d.maxZ) - y;
                    return (
                      <g key={d.id} opacity={districtFilter === 'all' || districtFilter === d.id ? 1 : 0.25}>
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          rx={8}
                          fill={d.color}
                          fillOpacity={isSurge ? 0.22 : 0.1}
                          stroke={isSurge ? '#f6c927' : d.color}
                          strokeWidth={isSurge ? 2.2 : 1}
                          strokeDasharray={isSurge ? '6 3' : undefined}
                        />
                        <text
                          x={x + 6}
                          y={y + 12}
                          fill={d.color}
                          fontSize={8.5}
                          fontWeight={700}
                          style={{ fontFamily: 'sans-serif', letterSpacing: 0.4 }}
                        >
                          {d.name.toUpperCase()}
                        </text>
                      </g>
                    );
                  })}

                  {/* Structured Coimbatore Outer Block Pads matching 3D geometry */}
                  <g opacity={0.42}>
                    <rect x={pxX(-288)} y={pxY(-128)} width={pxX(-152) - pxX(-288)} height={pxY(-13) - pxY(-128)} rx={2} fill="#4b4236" />
                    <rect x={pxX(-288)} y={pxY(13)} width={pxX(-152) - pxX(-288)} height={pxY(128) - pxY(13)} rx={2} fill="#5c4732" />
                    <rect x={pxX(-288)} y={pxY(152)} width={pxX(-152) - pxX(-288)} height={pxY(258) - pxY(152)} rx={2} fill="#4b4236" />
                    <rect x={pxX(-288)} y={pxY(282)} width={pxX(-152) - pxX(-288)} height={pxY(374) - pxY(282)} rx={2} fill="#5a4534" />
                    <rect x={pxX(-129)} y={pxY(-379)} width={pxX(-14) - pxX(-129)} height={pxY(-286) - pxY(-379)} rx={2} fill="#2f4f46" />
                    <rect x={pxX(14)} y={pxY(-379)} width={pxX(129) - pxX(14)} height={pxY(-286) - pxY(-379)} rx={2} fill="#2c5c4a" />
                    <rect x={pxX(152)} y={pxY(-128)} width={pxX(287) - pxX(152)} height={pxY(-13) - pxY(-128)} rx={2} fill="#4d443b" />
                    <rect x={pxX(152)} y={pxY(13)} width={pxX(287) - pxX(152)} height={pxY(128) - pxY(13)} rx={2} fill="#26633d" />
                    <rect x={pxX(152)} y={pxY(152)} width={pxX(287) - pxX(152)} height={pxY(258) - pxY(152)} rx={2} fill="#4c424b" />
                    <rect x={pxX(-130)} y={pxY(152)} width={pxX(-13) - pxX(-130)} height={pxY(258) - pxY(152)} rx={2} fill="#26633d" />
                    <ellipse
                      cx={pxX(219)}
                      cy={pxY(70)}
                      rx={pxX(48) - pxX(0)}
                      ry={pxY(36) - pxY(0)}
                      fill="none"
                      stroke="#d48252"
                      strokeWidth={1.1}
                    />
                  </g>

                  {/* Valankulam Lake Water Body (split cleanly around the Floating Bridge) */}
                  <rect
                    x={pxX(-130)}
                    y={pxY(282)}
                    width={pxX(64) - pxX(-130)}
                    height={pxY(380) - pxY(282)}
                    rx={4}
                    fill="#1672a8"
                    fillOpacity={0.76}
                    stroke="#38bdf8"
                    strokeWidth={0.8}
                  />
                  <rect
                    x={pxX(76)}
                    y={pxY(282)}
                    width={pxX(288) - pxX(76)}
                    height={pxY(380) - pxY(282)}
                    rx={4}
                    fill="#1672a8"
                    fillOpacity={0.76}
                    stroke="#38bdf8"
                    strokeWidth={0.8}
                  />
                  {/* Southern Railway Line */}
                  <line
                    x1={pxX(-350)}
                    y1={pxY(-210)}
                    x2={pxX(350)}
                    y2={pxY(-210)}
                    stroke="#d0d8e0"
                    strokeWidth={2}
                    strokeDasharray="6 5"
                    opacity={0.75}
                  />

                  {/* Connected Unified Road Grid */}
                  {UNIFIED_NS_ROADS.map((r) => (
                    <line
                      key={`ns_${r.pos}`}
                      x1={pxX(r.pos)}
                      y1={pxY(r.min)}
                      x2={pxX(r.pos)}
                      y2={pxY(r.max)}
                      stroke="#d9bd78"
                      strokeWidth={Math.abs(r.pos) === 0 ? 5.5 : 3.8}
                      strokeLinecap="round"
                      opacity={0.85}
                    />
                  ))}
                  {UNIFIED_EW_ROADS.map((r) => (
                    <line
                      key={`ew_${r.pos}`}
                      x1={pxX(r.min)}
                      y1={pxY(r.pos)}
                      x2={pxX(r.max)}
                      y2={pxY(r.pos)}
                      stroke="#d9bd78"
                      strokeWidth={Math.abs(r.pos) === 0 ? 5.2 : 3.8}
                      strokeLinecap="round"
                      opacity={0.85}
                    />
                  ))}

                  {/* Drivable Elevated Flyovers (Gandhipuram + Avinashi Expressway) */}
                  <rect x={pxX(-122)} y={pxY(-145)} width={pxX(122) - pxX(-122)} height={pxY(-135) - pxY(-145)} rx={1.5} fill="#cbd5e1" opacity={0.92} />
                  <rect x={pxX(156)} y={pxY(-5)} width={pxX(284) - pxX(156)} height={pxY(5) - pxY(-5)} rx={1.5} fill="#cbd5e1" opacity={0.92} />
                  {/* Expanded 15-Bay Gandhipuram Central Bus Stand */}
                  <rect x={pxX(-68)} y={pxY(-118)} width={pxX(-14) - pxX(-68)} height={pxY(-22) - pxY(-118)} rx={2} fill="#1d74c2" opacity={0.9} />

                  {/* Floating Bridge across Valankulam Lake */}
                  <line
                    x1={pxX(70)}
                    y1={pxY(270)}
                    x2={pxX(70)}
                    y2={pxY(390)}
                    stroke="#38bdf8"
                    strokeWidth={3.5}
                  />

                  {/* Clickable Landmark Pins */}
                  {places.map((p, idx) => {
                    if (p.x === undefined || p.z === undefined) return null;
                    const cx = pxX(p.x);
                    const cy = pxY(p.z);
                    const active = idx === selectedIdx;
                    const visited = visitedSet.has(p.id);
                    const dim = districtFilter !== 'all' && p.district !== districtFilter;
                    const distObj = COIMBATORE_DISTRICTS.find((d) => d.id === p.district);
                    return (
                      <g
                        key={p.id}
                        transform={`translate(${cx},${cy})`}
                        opacity={dim ? 0.25 : 1}
                        className="cursor-pointer"
                        onMouseEnter={() => setSelectedIdx(idx)}
                        onClick={() => launchPlace(p.id)}
                      >
                        {active && (
                          <circle r={12.5} fill="#f6c927" fillOpacity={0.32} stroke="#f6c927" strokeWidth={1.6} />
                        )}
                        <circle
                          r={active ? 7.2 : p.primary ? 5.6 : 4.2}
                          fill={active ? '#f6c927' : visited ? '#28d17c' : distObj?.color ?? '#f5f1e6'}
                          stroke="#111613"
                          strokeWidth={1.6}
                        />
                        {(active || p.primary) && (
                          <text
                            y={active ? -10 : 12}
                            textAnchor="middle"
                            fill={active ? '#ffe878' : '#f2ede0'}
                            fontSize={active ? 9.5 : 7.3}
                            fontWeight={active ? 800 : 600}
                            stroke="#0d1210"
                            strokeWidth={2.5}
                            paintOrder="stroke"
                            style={{ fontFamily: 'sans-serif', pointerEvents: 'none' }}
                          >
                            {p.name.length > 16 ? p.name.replace(' Clock Tower', '').replace(' Promenade', '').replace(' Pavilion', '') : p.name}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
                <div className="px-2.5 py-1 bg-[#141d1a]/95 border-t border-white/10 flex items-center justify-between gap-2 text-[10px] font-cond text-[#cfc4ae]">
                  <span className="flex items-center gap-1 text-[#ffe878]">
                    <Flame className="w-3 h-3 text-[#f6c927]" />
                    SURGE 1.75×: {surgeDistrict.name}
                  </span>
                  <span>Tap any pin to launch</span>
                </div>
              </div>

              {/* Scrollable Landmark Quick List */}
              <div className="flex flex-col gap-1 max-h-[38dvh] md:max-h-[46dvh] overflow-y-auto touch-scroll pr-1">
                {filteredPlaces.map((p) => {
                  const realIdx = places.findIndex((x) => x.id === p.id);
                  const active = realIdx === selectedIdx;
                  const visited = visitedSet.has(p.id);
                  const distObj = COIMBATORE_DISTRICTS.find((d) => d.id === p.district);
                  return (
                    <button
                      key={p.id}
                      onMouseEnter={() => setSelectedIdx(realIdx)}
                      onClick={() => launchPlace(p.id)}
                      className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-[#f6c927] text-[#17120c] border-[#fff0b0]'
                          : 'bg-[#221b13] text-[#f8f3e6] border-white/12 hover:border-[#f6c927]/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: active ? '#17120c' : distObj?.color ?? '#f6c927' }}
                          />
                          <span className="font-cond text-xs sm:text-sm font-bold leading-tight truncate">
                            {p.name}
                          </span>
                          {visited && (
                            <Check className={`w-3 h-3 shrink-0 ${active ? 'text-[#126b49]' : 'text-[#28d17c]'}`} />
                          )}
                        </div>
                        <div className={`text-[10px] truncate ${active ? 'text-[#332613]' : 'text-[#bcae98]'}`}>
                          {p.tamil} · {p.desc}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          active ? 'bg-[#17120c] text-[#f6c927]' : 'bg-white/10 text-[#f6c927]'
                        }`}
                      >
                        {p.keyNum}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-0.5 flex items-center gap-2">
              <button
                onClick={() => launchPlace(activePlace.id)}
                className="flex-1 py-2 rounded-xl bg-[#126b49] hover:bg-[#17835a] text-white font-cond text-sm sm:text-base font-bold tracking-wider flex items-center justify-center gap-1.5"
              >
                <MapPin className="w-4 h-4" /> START AT {activePlace.name.toUpperCase()}
              </button>
              <button
                onClick={() => {
                  const rnd = places[Math.floor(Math.random() * places.length)];
                  launchPlace(rnd.id);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#2a2117] hover:bg-[#3a2e20] border border-[#f6c927]/55 font-cond text-xs sm:text-sm font-bold tracking-wider text-[#f6c927] flex items-center gap-1.5"
              >
                <Shuffle className="w-4 h-4" /> Surprise me
              </button>
            </div>
          </div>
        )}

        {/* Step 2b: START RIDE ROUTE SELECTOR (Linear Mode unchanged!) */}
        {step === 'places' && isStartRide && (
          <div className="p-3 sm:p-4 space-y-2.5 flex-1 min-h-0 overflow-y-auto touch-scroll">
            <p className="text-xs text-[#cfc4ae]">
              Enter takes the yellow one. Press a key (1–{places.length}), arrow keys, or click any Coimbatore map.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[54dvh] overflow-y-auto touch-scroll pr-1">
              {places.map((p, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={p.id}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => launchPlace(p.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-[#f6c927] text-[#17120c] border-[#fff0b0] shadow-lg'
                        : 'bg-[#251d15] text-[#f8f3e6] border-white/14 hover:border-[#f6c927]/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="font-cond text-sm font-bold leading-tight">{p.name}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          active ? 'bg-[#17120c] text-[#f6c927]' : 'bg-white/10 text-[#f6c927]'
                        }`}
                      >
                        {p.keyNum}
                      </span>
                    </div>
                    <div className={`font-tamil text-[11px] mt-0.5 truncate ${active ? 'text-[#3c2d17]' : 'text-[#e8c166]'}`}>
                      {p.tamil}
                    </div>
                    <div className={`text-[10px] mt-1 leading-snug ${active ? 'text-[#2c2112]' : 'text-[#bcae98]'}`}>
                      {p.desc}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="pt-1 flex items-center gap-2">
              <button
                onClick={() => launchPlace(activePlace.id)}
                className="flex-1 py-2.5 rounded-xl bg-[#126b49] hover:bg-[#17835a] text-white font-cond text-base font-bold tracking-wider"
              >
                START {activePlace.name.toUpperCase()}
              </button>
              <button
                onClick={() => {
                  const rnd = places[Math.floor(Math.random() * places.length)];
                  launchPlace(rnd.id);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#2a2117] hover:bg-[#3a2e20] border border-[#f6c927]/55 font-cond text-sm font-bold tracking-wider text-[#f6c927] flex items-center gap-1.5"
              >
                <Shuffle className="w-4 h-4" /> Surprise me
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
