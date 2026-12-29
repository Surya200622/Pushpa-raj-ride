import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CloudRain,
  Compass,
  Download,
  Lock,
  MapPin,
  RefreshCw,
  Share2,
  Shield,
  Shuffle,
  Sparkles,
  Trophy,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { ROAD_SEGMENTS, WORLD_BOUNDS } from '../game/openWorldData';
import {
  BUMPER_MOTTOS,
  GARLANDS,
  HOOD_COLORS,
  NOTEBOOK_CARDS,
  SHIFT_MODES,
  SKY_WEATHER_META,
  SPAWN_LOCATIONS,
  TIME_OF_DAY_META,
  WORKS_UPGRADES,
  exportAutoSaveText,
  generateRandomDriverName,
  getRankStamp,
  getSeededLeaderboard,
  getStreetsPct,
  importAutoSaveText,
  type CardCategory,
  type PushpaAutoSave,
  type ShiftModeId,
  type SkyWeatherId,
  type SpawnLocationDef,
  type SteeringFeel,
  type TimeOfDayId,
  type PictureQuality,
} from '../game/pushpaAutoSystems';
import type { BikeCC } from '../game/types';

export type AutoModalType =
  | null
  | 'where'
  | 'shifts'
  | 'notebook'
  | 'autoGarage'
  | 'scoreboard'
  | 'autoSettings'
  | 'earnings';

export interface EarningsSummaryData {
  mode: ShiftModeId;
  rides: number;
  tips: number;
  grossEarnings: number;
  rent: number;
  fuel: number;
  fines: number;
  net: number;
  savedTotal: number;
  km: number;
  stars: number;
  snapshotDataUrl: string | null;
  timeLabel: string;
}

interface PushpaAutoModalsProps {
  active: AutoModalType;
  save: PushpaAutoSave;
  cash: number;
  bike: BikeCC;
  volume: number;
  earnings?: EarningsSummaryData | null;
  onClose: () => void;
  onUpdateSave: (patch: Partial<PushpaAutoSave>) => void;
  onSpendCash: (amount: number) => boolean;
  onSwitchBike: (cc: BikeCC) => void;
  onSetVolume: (vol: number) => void;
  onSelectShift: (mode: ShiftModeId, tod?: TimeOfDayId, sky?: SkyWeatherId) => void;
  onStartAtLocation: (loc: SpawnLocationDef) => void;
  onOpenModal: (m: AutoModalType) => void;
}

const mx = (wx: number) => ((wx - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * 100;
const mz = (wz: number) => ((wz - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ)) * 100;

export const PushpaAutoModals: React.FC<PushpaAutoModalsProps> = ({
  active,
  save,
  cash,
  bike,
  volume,
  earnings,
  onClose,
  onUpdateSave,
  onSpendCash,
  onSwitchBike,
  onSetVolume,
  onSelectShift,
  onStartAtLocation,
  onOpenModal,
}) => {
  const [mapView, setMapView] = useState(false);
  const [freeTod, setFreeTod] = useState<TimeOfDayId>('golden');
  const [freeSky, setFreeSky] = useState<SkyWeatherId>('dry');
  const [freeOpen, setFreeOpen] = useState(false);
  const [nbTab, setNbTab] = useState<'streets' | 'cards' | 'friends'>('streets');
  const [cardCat, setCardCat] = useState<CardCategory>('riders');
  const [garageTab, setGarageTab] = useState<'look' | 'works'>('look');
  const [boardTab, setBoardTab] = useState<'today' | 'week' | 'all'>('today');
  const [saveMsg, setSaveMsg] = useState('');
  const [importText, setImportText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!active) return null;

  const streetsPct = getStreetsPct(save.visitedCells);

  const buyOrEquipHood = (id: string, price: number) => {
    if (save.ownedHoods.includes(id)) {
      onUpdateSave({ hoodColorId: id });
      return;
    }
    if (!onSpendCash(price)) return;
    onUpdateSave({ ownedHoods: [...save.ownedHoods, id], hoodColorId: id });
  };

  const buyOrEquipGarland = (id: string, price: number) => {
    if (save.ownedGarlands.includes(id)) {
      onUpdateSave({ garlandId: id });
      return;
    }
    if (!onSpendCash(price)) return;
    onUpdateSave({ ownedGarlands: [...save.ownedGarlands, id], garlandId: id });
  };

  const buyOrEquipMotto = (id: string, price: number) => {
    if (save.ownedMottos.includes(id)) {
      onUpdateSave({ mottoId: id });
      return;
    }
    if (!onSpendCash(price)) return;
    onUpdateSave({ ownedMottos: [...save.ownedMottos, id], mottoId: id });
  };

  const buyUpgrade = (id: string, price: number) => {
    if (save.ownedUpgrades.includes(id)) return;
    if (!onSpendCash(price)) return;
    onUpdateSave({ ownedUpgrades: [...save.ownedUpgrades, id] });
  };

  const downloadEarningsCardPng = () => {
    if (!earnings) return;
    const c = document.createElement('canvas');
    c.width = 920;
    c.height = 540;
    const g = c.getContext('2d')!;
    // Classic black/saffron Mumbai-Auto rear-panel aesthetic!
    g.fillStyle = '#14161a';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#f6c927';
    g.fillRect(28, 28, c.width - 56, c.height - 56);
    g.fillStyle = '#14161a';
    g.fillRect(42, 42, c.width - 84, c.height - 84);
    // Top festive stripe
    for (let x = 42; x < c.width - 42; x += 28) {
      g.fillStyle = ((x / 28) | 0) % 2 === 0 ? '#d8361f' : '#1c8a55';
      g.fillRect(x, 42, 28, 14);
    }
    g.fillStyle = '#fff3d9';
    g.font = 'bold 34px "Anton", sans-serif';
    g.fillText('PUSHPA AUTO · TODAY’S EARNINGS', 74, 112);
    g.fillStyle = '#f6c927';
    g.font = 'bold 20px "Barlow Condensed", sans-serif';
    const motto = BUMPER_MOTTOS.find((m) => m.id === save.mottoId)?.text ?? 'Jhukega Nahi Sala';
    g.fillText(`${motto.toUpperCase()}  ·  ${earnings.timeLabel}`, 74, 144);

    // Big rupee figure + rank stamp
    g.fillStyle = '#1ee07c';
    g.font = 'bold 92px "Anton", sans-serif';
    g.fillText(`₹${earnings.net}`, 74, 260);
    g.fillStyle = '#d8361f';
    g.fillRect(74, 282, 210, 40);
    g.fillStyle = '#fff3d9';
    g.font = 'bold 22px "Barlow Condensed", sans-serif';
    g.fillText(getRankStamp(earnings.net, earnings.stars).toUpperCase(), 96, 309);

    g.fillStyle = '#e6dfd0';
    g.font = '22px "Barlow Condensed", sans-serif';
    g.fillText(`${earnings.rides} rides   ·   ${earnings.km.toFixed(1)} km   ·   ${earnings.stars.toFixed(1)} ★`, 74, 368);
    g.fillStyle = '#b4b8b5';
    g.font = '18px "Barlow", sans-serif';
    g.fillText(`Rides ₹${earnings.grossEarnings}  |  Tips ₹${earnings.tips}  |  Rent -₹${earnings.rent}  |  Fuel -₹${earnings.fuel}`, 74, 412);
    g.fillStyle = '#f6c927';
    g.font = 'bold 18px "Barlow Condensed", sans-serif';
    g.fillText('“Tomorrow the whole of Kovai will need a ride.” — Valankulam Chai Stall', 74, 458);

    const drawFinish = () => {
      const a = document.createElement('a');
      a.download = `pushpa-auto-earnings-${Date.now()}.png`;
      a.href = c.toDataURL('image/png');
      a.click();
    };
    if (earnings.snapshotDataUrl) {
      const img = new Image();
      img.onload = () => {
        g.save();
        g.strokeStyle = '#f6c927';
        g.lineWidth = 4;
        g.drawImage(img, 540, 120, 312, 224);
        g.strokeRect(540, 120, 312, 224);
        g.restore();
        drawFinish();
      };
      img.onerror = drawFinish;
      img.src = earnings.snapshotDataUrl;
    } else {
      drawFinish();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/72 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && active !== 'earnings') onClose();
      }}
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#14161a] border-2 border-[#f6c927]/75 text-[#fff3d9] shadow-[0_28px_80px_rgba(0,0,0,0.85)]">
        {/* Authentic Mumbai-Auto painted red/green triangle header strip */}
        <div
          className="h-2.5 w-full"
          style={{
            background:
              'repeating-linear-gradient(90deg, #d8361f 0px, #d8361f 18px, #1c8a55 18px, #1c8a55 36px, #f6c927 36px, #f6c927 42px)',
          }}
        />

        {/* Close Button */}
        {active !== 'earnings' && (
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute top-5 right-4 w-9 h-9 rounded-full bg-white/10 hover:bg-[#d8361f] flex items-center justify-center transition-colors z-10"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {/* === 1. WHERE DO YOU START? (10 presets + vintage SVG map chooser + Surprise me) === */}
        {active === 'where' && (
          <div className="p-5 sm:p-6">
            <div className="font-cond text-xs tracking-[0.2em] text-[#f6c927] uppercase">
              எங்கிருந்து தொடங்க? · COIMBATORE &amp; CHENNAI
            </div>
            <h2 className="font-display text-3xl text-[#fff3d9] mb-4">Where do you start?</h2>

            {!mapView ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
                  {SPAWN_LOCATIONS.map((loc) => (
                    <button
                      key={loc.id}
                      onClick={() => onStartAtLocation(loc)}
                      className="text-left px-3.5 py-2.5 rounded-xl bg-[#1c2026] hover:bg-[#243831] border border-white/12 hover:border-[#f6c927] transition-all flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-cond text-base font-bold text-white flex items-center gap-1.5">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#f6c927] text-black font-black">
                            {loc.hotkey}
                          </span>
                          <span className="truncate">{loc.name}</span>
                        </div>
                        <div className="text-[11px] text-[#e8c166] font-tamil">{loc.tamil}</div>
                        <div className="text-[11px] text-white/60 truncate">{loc.desc}</div>
                      </div>
                      <span className="text-[9px] font-cond uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/40 text-white/70 shrink-0">
                        {loc.zone}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setMapView(true)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#1c8a55] hover:bg-[#22a465] font-cond text-sm font-bold tracking-wider uppercase flex items-center justify-center gap-2"
                  >
                    <Compass className="w-4 h-4" /> Choose on the map (M)
                  </button>
                  <button
                    onClick={() => {
                      const pick = SPAWN_LOCATIONS[Math.floor(Math.random() * SPAWN_LOCATIONS.length)];
                      onStartAtLocation(pick);
                    }}
                    className="py-2.5 px-5 rounded-xl bg-[#f6c927] hover:bg-[#ffd84d] text-black font-cond text-sm font-bold tracking-wider uppercase flex items-center gap-2"
                  >
                    <Shuffle className="w-4 h-4" /> Surprise me
                  </button>
                </div>
              </>
            ) : (
              <div>
                <div className="relative rounded-xl overflow-hidden border-2 border-[#f6c927]/50 bg-[#9fc0bd] mb-4">
                  <svg viewBox="0 0 100 100" className="w-full h-[300px] sm:h-[340px]">
                    {/* Vintage parchment land zones */}
                    <rect x="0" y="0" width="90" height="100" fill="#efe6cf" />
                    <rect x="38" y="0" width="12" height="100" fill="#9fc0bd" opacity="0.65" />
                    <text x="8" y="10" fill="#1c5442" fontSize="3.4" fontWeight="bold">COIMBATORE · கோவை</text>
                    <text x="58" y="10" fill="#124a84" fontSize="3.4" fontWeight="bold">CHENNAI · சென்னை</text>
                    {ROAD_SEGMENTS.map((s) =>
                      s.axis === 'x' ? (
                        <line key={s.id} x1={mx(s.from)} y1={mz(s.coord)} x2={mx(s.to)} y2={mz(s.coord)} stroke="#94866b" strokeWidth={s.kind === 'highway' ? 1.8 : 1.0} />
                      ) : (
                        <line key={s.id} x1={mx(s.coord)} y1={mz(s.from)} x2={mx(s.coord)} y2={mz(s.to)} stroke="#94866b" strokeWidth={s.kind === 'highway' ? 1.8 : 1.0} />
                      ),
                    )}
                    {SPAWN_LOCATIONS.map((loc) => {
                      const lblOffset: Record<string, [number, number, 'start' | 'end']> = {
                        villa: [3.4, 3.0, 'start'],
                        gandhipuram: [-3.4, -2.0, 'end'],
                        townhall: [-3.4, 2.2, 'end'],
                        valankulam: [3.2, -1.6, 'start'],
                      };
                      const [ox, oy, anchor] = lblOffset[loc.id] ?? [3.2, 1.2, 'start'];
                      return (
                        <g
                          key={loc.id}
                          className="cursor-pointer"
                          onClick={() => onStartAtLocation(loc)}
                        >
                          <circle cx={mx(loc.x)} cy={mz(loc.z)} r="2.6" fill="#d8361f" stroke="#fff3d9" strokeWidth="0.9" />
                          <text x={mx(loc.x) + ox} y={mz(loc.z) + oy} textAnchor={anchor} fill="#1b1815" fontSize="2.55" fontWeight="bold">
                            {loc.name}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
                <button
                  onClick={() => setMapView(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-cond text-sm font-bold tracking-wider uppercase"
                >
                  Back to list
                </button>
              </div>
            )}
          </div>
        )}

        {/* === 2. SHIFTS / MODE SELECTOR === */}
        {active === 'shifts' && (
          <div className="p-5 sm:p-6">
            <div className="font-cond text-xs tracking-[0.2em] text-[#f6c927] uppercase">
              நாள் &amp; இரவு · SHIFTS &amp; SKY
            </div>
            <h2 className="font-display text-3xl mb-4">Choose your shift</h2>

            {!freeOpen ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SHIFT_MODES.map((m) => {
                  const locked = Boolean(m.lockedShiftsRequired && save.shiftsCompleted < m.lockedShiftsRequired);
                  return (
                    <button
                      key={m.id}
                      disabled={locked}
                      onClick={() => {
                        if (m.id === 'free') {
                          setFreeOpen(true);
                        } else {
                          onSelectShift(m.id);
                        }
                      }}
                      className={`text-left p-4 rounded-xl border transition-all ${
                        locked
                          ? 'bg-white/5 border-white/10 opacity-60 cursor-not-allowed'
                          : m.id === 'daily'
                          ? 'bg-gradient-to-br from-[#7a161b] to-[#2c1215] border-[#f6c927]/70 hover:brightness-110'
                          : 'bg-[#1c2026] border-white/12 hover:border-[#f6c927] hover:bg-[#22342c]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-cond text-xl font-bold text-white">{m.name}</span>
                        {locked ? (
                          <span className="flex items-center gap-1 text-[10px] font-cond text-[#f6c927]">
                            <Lock className="w-3.5 h-3.5" /> {save.shiftsCompleted}/{m.lockedShiftsRequired} shifts
                          </span>
                        ) : (
                          <span className="font-tamil text-xs text-[#f6c927]">{m.tamil}</span>
                        )}
                      </div>
                      <p className="text-xs text-white/70 mt-1">{m.desc}</p>
                      {m.id === 'daily' && (
                        <div className="mt-2 text-[11px] font-cond font-bold text-[#1ee07c]">
                          {save.dailyDrivesLeft} drives left today · Best ₹{save.dailyBestEarnings}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="font-cond text-xs font-bold tracking-widest text-[#f6c927] uppercase mb-2">Hour</div>
                  <div className="grid grid-cols-3 gap-2">
                    {TIME_OF_DAY_META.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setFreeTod(t.id)}
                        className={`py-2.5 rounded-xl font-cond text-sm font-bold border ${
                          freeTod === t.id ? 'bg-[#f6c927] text-black border-[#f6c927]' : 'bg-[#1c2026] text-white border-white/12'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="font-cond text-xs font-bold tracking-widest text-[#f6c927] uppercase mb-2">Sky</div>
                  <div className="grid grid-cols-3 gap-2">
                    {SKY_WEATHER_META.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setFreeSky(s.id)}
                        className={`py-2.5 rounded-xl font-cond text-sm font-bold border flex items-center justify-center gap-1.5 ${
                          freeSky === s.id ? 'bg-[#1c8a55] text-white border-[#5ce8a2]' : 'bg-[#1c2026] text-white border-white/12'
                        }`}
                      >
                        {s.id === 'rain' && <CloudRain className="w-4 h-4" />}
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => setFreeOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-white/10 font-cond text-sm font-bold uppercase"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => {
                      setFreeOpen(false);
                      onSelectShift('free', freeTod, freeSky);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#f6c927] hover:bg-[#ffd84d] text-black font-cond text-base font-black tracking-wider uppercase"
                  >
                    Start Free Ride
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* === 3. NOTEBOOK (Streets % + 48 Cards + Friends/Katta) === */}
        {active === 'notebook' && (
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-2 font-cond text-xs tracking-[0.2em] text-[#f6c927] uppercase">
              <BookOpen className="w-3.5 h-3.5" /> என் குறிப்பேடு · NOTEBOOK
            </div>
            <h2 className="font-display text-3xl mb-3">Your city log</h2>

            <div className="flex gap-2 mb-4 border-b border-white/10 pb-3">
              {([
                ['streets', `Streets (${streetsPct}%)`],
                ['cards', `Cards (${save.unlockedCards.length}/48)`],
                ['friends', 'Friends & Katta'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setNbTab(id)}
                  className={`px-3.5 py-1.5 rounded-lg font-cond text-sm font-bold uppercase tracking-wider ${
                    nbTab === id ? 'bg-[#f6c927] text-black' : 'bg-white/8 text-white/80 hover:bg-white/15'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {nbTab === 'streets' && (
              <div>
                <div className="flex items-center justify-between text-xs font-cond mb-2">
                  <span className="text-[#5ce8a2] font-bold">{streetsPct}% of streets explored</span>
                  <span className="text-white/60">At 5% the drivers buy you filter kaapi.</span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden mb-3">
                  <div className="h-full bg-[#1ee07c]" style={{ width: `${Math.max(2, streetsPct)}%` }} />
                </div>
                <div className="rounded-xl overflow-hidden border border-[#f6c927]/35 bg-[#efe6cf]">
                  <svg viewBox="0 0 100 100" className="w-full h-[240px]">
                    {ROAD_SEGMENTS.map((s) =>
                      s.axis === 'x' ? (
                        <line key={s.id} x1={mx(s.from)} y1={mz(s.coord)} x2={mx(s.to)} y2={mz(s.coord)} stroke="#b9b09a" strokeWidth={1.4} />
                      ) : (
                        <line key={s.id} x1={mx(s.coord)} y1={mz(s.from)} x2={mx(s.coord)} y2={mz(s.to)} stroke="#b9b09a" strokeWidth={1.4} />
                      ),
                    )}
                    {save.visitedCells.map((cell) => {
                      const [gx, gz] = cell.split(',').map(Number);
                      return (
                        <circle key={cell} cx={mx(gx * 85)} cy={mz(gz * 85)} r="1.8" fill="#d8361f" opacity="0.85" />
                      );
                    })}
                  </svg>
                </div>
              </div>
            )}

            {nbTab === 'cards' && (
              <div>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {(['riders', 'places', 'katta', 'food'] as CardCategory[]).map((cat) => {
                    const total = NOTEBOOK_CARDS.filter((c) => c.category === cat).length;
                    const got = NOTEBOOK_CARDS.filter((c) => c.category === cat && save.unlockedCards.includes(c.id)).length;
                    return (
                      <button
                        key={cat}
                        onClick={() => setCardCat(cat)}
                        className={`px-3 py-1 rounded-full text-xs font-cond font-bold uppercase ${
                          cardCat === cat ? 'bg-[#1c8a55] text-white' : 'bg-white/10 text-white/75'
                        }`}
                      >
                        {cat} ({got}/{total})
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {NOTEBOOK_CARDS.filter((c) => c.category === cardCat).map((card) => {
                    const unlocked = save.unlockedCards.includes(card.id);
                    return (
                      <div
                        key={card.id}
                        className={`p-3 rounded-xl border ${
                          unlocked
                            ? 'bg-[#1e352b] border-[#f6c927]/70'
                            : 'bg-[#1c1f24] border-white/10 opacity-65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-cond text-sm font-bold text-white">{card.title}</span>
                          {unlocked ? <Sparkles className="w-3.5 h-3.5 text-[#f6c927]" /> : <Lock className="w-3 h-3 text-white/40" />}
                        </div>
                        <div className="text-[11px] text-white/65 mt-0.5">{card.hint}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {nbTab === 'friends' && (
              <div className="p-4 rounded-xl bg-[#1c221f] border border-[#f6c927]/35 space-y-2.5 text-sm leading-relaxed">
                <div className="font-cond text-lg font-bold text-[#f6c927]">Valankulam Lake Katta · 6:00 PM</div>
                <p className="text-white/85">
                  From six in the evening the drivers sit on the stone wall beside Valankulam Lake. Look for the warm
                  string of fairy lights, stop beside the golden ring, and share a glass of Kovai filter kaapi.
                </p>
                <div className="text-xs text-[#5ce8a2] font-cond font-bold">
                  Drivers: Vasant · Irfan · Selvam · Murugan · Raju · Kumar
                </div>
              </div>
            )}
          </div>
        )}

        {/* === 4. GARAGE (Look Cosmetics + Works Upgrades + Live Rear-of-Auto Preview!) === */}
        {active === 'autoGarage' && (
          <div className="p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3 pr-12">
              <div>
                <div className="font-cond text-xs tracking-[0.2em] text-[#f6c927] uppercase flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" /> என் ஆட்டோ · AUTO GARAGE
                </div>
                <h2 className="font-display text-3xl">Customize &amp; upgrade</h2>
              </div>
              <div className="px-3 py-1 rounded-full bg-[#1c8a55] font-cond text-sm font-black text-white tabular-nums">
                ₹{cash}
              </div>
            </div>

            {/* Live painted rear-of-auto cosmetic preview strip */}
            <div className="mb-4 rounded-xl overflow-hidden border-2 border-[#f6c927]/60 bg-[#14161a] flex flex-col items-center">
              <div
                className="w-full h-10 flex items-center justify-center gap-1.5"
                style={{ backgroundColor: HOOD_COLORS.find((h) => h.id === save.hoodColorId)?.css ?? '#181a1e' }}
              >
                {save.garlandId !== 'none' &&
                  Array.from({ length: 9 }).map((_, i) => {
                    const g = GARLANDS.find((x) => x.id === save.garlandId)!;
                    return (
                      <span
                        key={i}
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: `#${(i % 2 === 0 ? g.colorHex : g.accentHex).toString(16).padStart(6, '0')}` }}
                      />
                    );
                  })}
              </div>
              <div className="w-full py-2.5 px-4 bg-[#f6c927] text-black flex items-center justify-between">
                <span className="font-cond text-xs font-black">TN 38</span>
                <span className="font-display text-lg tracking-wide">
                  {BUMPER_MOTTOS.find((m) => m.id === save.mottoId)?.text ?? 'Jhukega Nahi Sala'}
                </span>
                <span className="font-cond text-xs font-black">PR 0002</span>
              </div>
            </div>

            <div className="flex gap-2 mb-4">
              <button
                onClick={() => setGarageTab('look')}
                className={`px-4 py-1.5 rounded-lg font-cond text-sm font-bold uppercase ${garageTab === 'look' ? 'bg-[#f6c927] text-black' : 'bg-white/10 text-white'}`}
              >
                Look
              </button>
              <button
                onClick={() => setGarageTab('works')}
                className={`px-4 py-1.5 rounded-lg font-cond text-sm font-bold uppercase ${garageTab === 'works' ? 'bg-[#f6c927] text-black' : 'bg-white/10 text-white'}`}
              >
                Works
              </button>
            </div>

            {garageTab === 'look' ? (
              <div className="space-y-4">
                <div>
                  <div className="font-cond text-xs uppercase text-white/60 mb-1.5">Hood Colour</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {HOOD_COLORS.map((h) => {
                      const owned = save.ownedHoods.includes(h.id);
                      const eq = save.hoodColorId === h.id;
                      return (
                        <button
                          key={h.id}
                          onClick={() => buyOrEquipHood(h.id, h.price)}
                          className={`p-2 rounded-xl border text-center ${eq ? 'border-[#f6c927] bg-[#1e352b]' : 'border-white/12 bg-[#1c2026]'}`}
                        >
                          <div className="h-5 rounded mb-1 border border-white/20" style={{ backgroundColor: h.css }} />
                          <div className="font-cond text-xs font-bold">{h.name}</div>
                          <div className="text-[10px] text-[#f6c927]">{eq ? 'EQUIPPED' : owned ? 'USE' : `₹${h.price}`}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="font-cond text-xs uppercase text-white/60 mb-1.5">Garland</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {GARLANDS.map((g) => {
                      const owned = save.ownedGarlands.includes(g.id);
                      const eq = save.garlandId === g.id;
                      return (
                        <button
                          key={g.id}
                          onClick={() => buyOrEquipGarland(g.id, g.price)}
                          className={`p-2 rounded-xl border text-center ${eq ? 'border-[#f6c927] bg-[#1e352b]' : 'border-white/12 bg-[#1c2026]'}`}
                        >
                          <div className="font-cond text-xs font-bold">{g.name}</div>
                          <div className="text-[10px] text-[#e8c166] font-tamil">{g.tamil}</div>
                          <div className="text-[10px] text-[#f6c927]">{eq ? 'ON' : owned ? 'USE' : `₹${g.price}`}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="font-cond text-xs uppercase text-white/60 mb-1.5">Painted Rear Bumper Motto</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {BUMPER_MOTTOS.map((m) => {
                      const owned = save.ownedMottos.includes(m.id);
                      const eq = save.mottoId === m.id;
                      return (
                        <button
                          key={m.id}
                          onClick={() => buyOrEquipMotto(m.id, m.price)}
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between ${eq ? 'border-[#f6c927] bg-[#1e352b]' : 'border-white/12 bg-[#1c2026]'}`}
                        >
                          <div>
                            <div className="font-cond text-sm font-bold">{m.text}</div>
                            <div className="text-[10px] text-[#e8c166] font-tamil">{m.tamil}</div>
                          </div>
                          <span className="text-[10px] font-cond font-bold text-[#f6c927]">
                            {eq ? 'PAINTED' : owned ? 'USE' : `₹${m.price}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {WORKS_UPGRADES.map((u) => {
                  const owned = save.ownedUpgrades.includes(u.id);
                  const canAfford = cash >= u.price;
                  return (
                    <div
                      key={u.id}
                      className="p-3 rounded-xl bg-[#1c2026] border border-white/12 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-cond text-base font-bold text-white">
                          {u.name} <span className="text-xs font-tamil text-[#e8c166] ml-1">{u.tamil}</span>
                        </div>
                        <div className="text-xs text-white/65">{u.desc}</div>
                      </div>
                      <button
                        disabled={owned || !canAfford}
                        onClick={() => buyUpgrade(u.id, u.price)}
                        className={`px-3.5 py-1.5 rounded-lg font-cond text-xs font-black uppercase shrink-0 ${
                          owned
                            ? 'bg-[#1c8a55] text-white'
                            : canAfford
                            ? 'bg-[#f6c927] hover:bg-[#ffd84d] text-black'
                            : 'bg-white/10 text-white/35 cursor-not-allowed'
                        }`}
                      >
                        {owned ? 'FITTED' : `₹${u.price}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* === 5. SCOREBOARD === */}
        {active === 'scoreboard' && (
          <div className="p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3 pr-12">
              <div>
                <div className="font-cond text-xs tracking-[0.2em] text-[#f6c927] uppercase flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" /> புள்ளிப் பட்டியல் · SCOREBOARD
                </div>
                <h2 className="font-display text-3xl">Daily shift board</h2>
              </div>
              <button
                onClick={() => onUpdateSave({ driverName: generateRandomDriverName() })}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-cond font-bold"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Another name
              </button>
            </div>
            <div className="text-xs text-white/70 mb-3">
              Your driver name: <span className="font-bold text-[#f6c927]">{save.driverName}</span>
            </div>
            <div className="flex gap-2 mb-3">
              {(['today', 'week', 'all'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setBoardTab(t)}
                  className={`px-3.5 py-1 rounded-lg font-cond text-xs font-bold uppercase ${
                    boardTab === t ? 'bg-[#f6c927] text-black' : 'bg-white/10 text-white/80'
                  }`}
                >
                  {t === 'today' ? 'Today' : t === 'week' ? 'This week' : 'All time'}
                </button>
              ))}
            </div>
            <div className="divide-y divide-white/8 max-h-[300px] overflow-y-auto rounded-xl bg-[#1a1d23] border border-white/10">
              {getSeededLeaderboard(boardTab, save.driverName, save.bestEarnings, save.bestRides, save.bestKm).map((row, idx) => (
                <div
                  key={`${row.name}_${idx}`}
                  className={`px-3.5 py-2 flex items-center justify-between text-sm ${
                    row.isPlayer ? 'bg-[#1c8a55]/30 text-[#ffe89c] font-bold' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 font-cond text-[#f6c927] font-black">#{idx + 1}</span>
                    <span className="truncate">{row.name}</span>
                  </div>
                  <div className="flex items-center gap-4 font-cond tabular-nums shrink-0">
                    <span className="text-xs text-white/60">{row.rides} rides · {row.km} km</span>
                    <span className="text-base font-black text-[#1ee07c]">₹{row.earnings}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* === 6. SETTINGS & PORTABLE SAVE MANAGER === */}
        {active === 'autoSettings' && (
          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <div className="font-cond text-xs tracking-[0.2em] text-[#f6c927] uppercase">உங்கள் வசதி · SETTINGS</div>
              <h2 className="font-display text-3xl">Driving &amp; Save</h2>
            </div>

            <div className="space-y-3 text-sm">
              <label className="flex items-center justify-between">
                <span>Sound volume ({Math.round(volume)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => onSetVolume(Number(e.target.value))}
                  className="w-40 accent-[#f6c927]"
                />
              </label>

              <div className="flex items-center justify-between">
                <span>Vehicle</span>
                <div className="flex gap-1.5">
                  {([
                    ['auto', 'Auto'],
                    ['pajero', 'Pajero'],
                    [100, 'RX100'],
                    [125, 'Scooter'],
                  ] as Array<[BikeCC, string]>).map(([cc, lbl]) => (
                    <button
                      key={String(cc)}
                      onClick={() => onSwitchBike(cc)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-cond font-bold ${
                        bike === cc ? 'bg-[#f6c927] text-black' : 'bg-white/10 text-white'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span>Steering feel</span>
                <div className="flex gap-1.5">
                  {(['gentle', 'normal', 'quick'] as SteeringFeel[]).map((sf) => (
                    <button
                      key={sf}
                      onClick={() => onUpdateSave({ steeringFeel: sf })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-cond font-bold uppercase ${
                        save.steeringFeel === sf ? 'bg-[#f6c927] text-black' : 'bg-white/10 text-white'
                      }`}
                    >
                      {sf}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span>Picture quality</span>
                <div className="flex gap-1.5">
                  {(['auto', 'hd', 'balanced', 'light'] as PictureQuality[]).map((pq) => (
                    <button
                      key={pq}
                      onClick={() => onUpdateSave({ pictureQuality: pq })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-cond font-bold uppercase ${
                        save.pictureQuality === pq ? 'bg-[#f6c927] text-black' : 'bg-white/10 text-white'
                      }`}
                    >
                      {pq}
                    </button>
                  ))}
                </div>
              </div>

              {[
                ['Calm camera (no leaning)', 'calmCamera'] as const,
                ['Keep it smooth (auto LOD)', 'keepSmooth'] as const,
                ['Hold the throttle for me', 'autoThrottle'] as const,
                ['Pedals on the left (touch)', 'pedalsOnLeft'] as const,
              ].map(([label, key]) => (
                <label key={key} className="flex items-center justify-between cursor-pointer">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(save[key])}
                    onChange={(e) => onUpdateSave({ [key]: e.target.checked })}
                    className="w-5 h-5 accent-[#f6c927]"
                  />
                </label>
              ))}
            </div>

            <div className="border-t border-white/12 pt-4 space-y-2.5">
              <div className="font-cond text-xs uppercase tracking-widest text-[#f6c927] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> Your Save (Browser Only)
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = 'pushpa-auto-save.json';
                    a.click();
                    setSaveMsg('Saved JSON file to Downloads.');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#1c2026] hover:bg-white/15 border border-white/12 font-cond text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Save a file
                </button>
                <button
                  onClick={() => {
                    const txt = exportAutoSaveText(save);
                    void navigator.clipboard?.writeText(txt);
                    setSaveMsg('Copied save text to clipboard.');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#1c2026] hover:bg-white/15 border border-white/12 font-cond text-xs font-bold"
                >
                  Copy as text
                </button>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-[#1c2026] hover:bg-white/15 border border-white/12 font-cond text-xs font-bold flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" /> Open a file
                </button>
                <button
                  onClick={() => {
                    if (navigator.storage?.persist) {
                      void navigator.storage.persist().then((ok) => setSaveMsg(ok ? 'Browser agreed to keep your save!' : 'Browser declined persistent storage.'));
                    } else {
                      setSaveMsg('Persistent Storage API unavailable here.');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#1c8a55] hover:bg-[#21a365] font-cond text-xs font-bold"
                >
                  Ask browser to keep it
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.txt"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    void f.text().then((t) => {
                      const imp = importAutoSaveText(t);
                      if (imp) {
                        onUpdateSave(imp);
                        setSaveMsg('Save imported!');
                      } else {
                        setSaveMsg('Invalid save file.');
                      }
                    });
                  }}
                />
              </div>
              <div className="flex gap-2">
                <input
                  id="pushpa-save-restore-input"
                  name="pushpa-save-restore-input"
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Paste save text to restore..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-black/40 border border-white/12 text-xs text-white"
                />
                <button
                  onClick={() => {
                    const imp = importAutoSaveText(importText);
                    if (imp) {
                      onUpdateSave(imp);
                      setSaveMsg('Save restored!');
                      setImportText('');
                    } else {
                      setSaveMsg('Could not parse save text.');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#f6c927] text-black font-cond text-xs font-black uppercase"
                >
                  Restore
                </button>
              </div>
              {saveMsg && <div className="text-xs text-[#5ce8a2] font-cond">{saveMsg}</div>}
            </div>
          </div>
        )}

        {/* === 7. END OF SHIFT / SHAREABLE EARNINGS CARD === */}
        {active === 'earnings' && earnings && (
          <div className="p-5 sm:p-6">
            <div className="font-cond text-xs tracking-[0.2em] text-[#f6c927] uppercase">
              இன்றைய வருமானம் · {earnings.timeLabel}
            </div>
            <h2 className="font-display text-3xl mb-4">Today’s earnings</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              {/* Auto-back styled share card */}
              <div className="rounded-xl overflow-hidden border-2 border-[#f6c927] bg-[#1a1d23] flex flex-col">
                {earnings.snapshotDataUrl ? (
                  <img src={earnings.snapshotDataUrl} alt="End of shift shot" className="w-full h-36 object-cover" />
                ) : (
                  <div className="w-full h-24 bg-gradient-to-r from-[#7a1914] to-[#0f5c3e] flex items-center justify-center font-display text-2xl text-[#f6c927]">
                    PUSHPA AUTO
                  </div>
                )}
                <div className="p-3 bg-[#f6c927] text-black text-center">
                  <div className="font-cond text-[10px] font-black uppercase tracking-widest">
                    {BUMPER_MOTTOS.find((m) => m.id === save.mottoId)?.text}
                  </div>
                  <div className="font-display text-4xl leading-none my-1">₹{earnings.net}</div>
                  <div className="inline-block px-2.5 py-0.5 rounded bg-[#d8361f] text-white font-cond text-[11px] font-black uppercase">
                    {getRankStamp(earnings.net, earnings.stars)}
                  </div>
                </div>
                <div className="px-3 py-2 text-[11px] font-cond flex justify-between text-white/80">
                  <span>{earnings.rides} rides</span>
                  <span>{earnings.stars.toFixed(1)} ★</span>
                  <span>{earnings.km.toFixed(1)} km</span>
                </div>
              </div>

              {/* Ledger breakdown */}
              <div className="p-4 rounded-xl bg-[#1a1d23] border border-white/12 flex flex-col justify-between text-sm">
                <div className="space-y-1.5 font-cond tabular-nums">
                  <div className="flex justify-between"><span>Rides</span><span className="text-[#5ce8a2]">₹{earnings.grossEarnings}</span></div>
                  <div className="flex justify-between"><span>Tips &amp; kept change</span><span className="text-[#5ce8a2]">₹{earnings.tips}</span></div>
                  <div className="flex justify-between"><span>Rent for the ride</span><span className="text-[#f07177]">−₹{earnings.rent}</span></div>
                  <div className="flex justify-between"><span>Fuel</span><span className="text-[#f07177]">−₹{earnings.fuel}</span></div>
                  {earnings.fines > 0 && (
                    <div className="flex justify-between"><span>Police fine</span><span className="text-[#f07177]">−₹{earnings.fines}</span></div>
                  )}
                  <div className="border-t border-white/15 pt-2 flex justify-between text-base font-black text-[#f6c927]">
                    <span>Yours to keep</span><span>₹{earnings.net}</span>
                  </div>
                  <div className="flex justify-between text-xs text-white/60">
                    <span>Total saved</span><span>₹{earnings.savedTotal}</span>
                  </div>
                </div>
                <div className="text-[11px] italic text-white/65 mt-3">
                  “Tomorrow the whole of Kovai will need a ride.” — The chai stall, kindly
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={downloadEarningsCardPng}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1c8a55] hover:bg-[#22a666] font-cond text-sm font-bold uppercase tracking-wider"
              >
                <Share2 className="w-4 h-4" /> Share the card (PNG)
              </button>
              <button
                onClick={() => onOpenModal('autoGarage')}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 font-cond text-sm font-bold uppercase"
              >
                Garage
              </button>
              <button
                onClick={() => onOpenModal('shifts')}
                className="flex-1 py-2.5 rounded-xl bg-[#f6c927] hover:bg-[#ffd84d] text-black font-cond text-sm font-black uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                <MapPin className="w-4 h-4" /> Next shift
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
