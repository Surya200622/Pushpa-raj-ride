import React, { useEffect, useState } from 'react';
import { CloudRain, Moon, Shuffle, Sun, Sunrise, Sunset, X } from 'lucide-react';
import { routes } from '../game/missions';

export type ShiftModeKind = 'morning' | 'evening' | 'night' | 'monsoon' | 'free';
export type ShiftWeather = 'morning' | 'evening' | 'night' | 'monsoon';

export interface ShiftPlaceDef {
  id: string;
  keyNum: string;
  name: string;
  tamil: string;
  desc: string;
}

export const SHIFT_PLACES: ReadonlyArray<ShiftPlaceDef> = [
  { id: 'busstand', keyNum: '1', name: 'Gandhipuram Bus Stand', tamil: 'மத்திய பேருந்து நிலையம்', desc: 'Big TNSTC hub, fast rides' },
  { id: 'gandhipuram', keyNum: '2', name: 'Cross Cut Market', tamil: 'கிராஸ் கட் சந்தை', desc: 'Street food & busy crowds' },
  { id: 'brookefields', keyNum: '3', name: 'BrookeFields Mall', tamil: 'ப்ரூக்ஃபீல்ட்ஸ் மால்', desc: 'Shopping plaza, wide lanes' },
  { id: 'townhall', keyNum: '4', name: 'Town Hall Clock Tower', tamil: 'டவுன் ஹால்', desc: 'Heritage tower & bazaar' },
  { id: 'hundredfeet', keyNum: '5', name: '100 Feet Road', tamil: '100 அடி சாலை', desc: 'Gated flats & big trees' },
  { id: 'lcgate', keyNum: '6', name: 'Gandhipuram LC Gate', tamil: 'ரயில்வே கேட்', desc: '25-coach Express crossing' },
  { id: 'brookebond', keyNum: '7', name: 'Brookebond Road', tamil: 'ப்ரூக்பாண்ட் சாலை', desc: 'Apartments & tea stalls' },
  { id: 'avinashi', keyNum: '8', name: 'Avinashi Feeder Rd', tamil: 'அவிநாசி இணைப்பு', desc: 'Wide east boulevard' },
];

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
  { id: 'free', title: 'Free Ride', desc: 'No clock and no rent. Choose your sky & ride anywhere.', action: 'Choose' },
];

interface ShiftModeModalProps {
  open: boolean;
  mode?: 'shift' | 'startRide';
  onClose: () => void;
  onLaunch: (shift: ShiftModeKind, weather: ShiftWeather, placeId: string) => void;
}

export const ShiftModeModal: React.FC<ShiftModeModalProps> = ({ open, mode = 'shift', onClose, onLaunch }) => {
  const isStartRide = mode === 'startRide';
  const places = isStartRide ? START_RIDE_PLACES : SHIFT_PLACES;
  const [step, setStep] = useState<'shifts' | 'places' | 'freeSky'>('shifts');
  const [chosenShift, setChosenShift] = useState<ShiftModeKind>('evening');
  const [freeWeather, setFreeWeather] = useState<ShiftWeather>('morning');
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (!open) {
      setStep('shifts');
      setSelectedIdx(0);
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
        else if (e.code === 'ArrowDown') setSelectedIdx((i) => (i + 4) % places.length);
        else if (e.code === 'ArrowUp') setSelectedIdx((i) => (i - 4 + places.length) % places.length);
        else if (e.code === 'Enter') {
          const w: ShiftWeather = chosenShift === 'free' ? freeWeather : chosenShift;
          onLaunch(chosenShift, w, places[selectedIdx].id);
        } else {
          const found = places.findIndex((p) => e.key === p.keyNum);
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl overflow-hidden border-2 border-[#f6c927] bg-[#1a1510] text-[#f8f3e6] shadow-2xl">
        {/* Saffron Mumbai-Auto–style Header */}
        <div className="bg-gradient-to-r from-[#f8cf3b] via-[#f2b31d] to-[#e89d14] text-[#17120c] px-5 py-3 flex items-center justify-between">
          <div>
            <div className="font-tamil text-sm sm:text-base font-bold leading-tight">
              {step === 'shifts'
                ? isStartRide
                  ? 'காலை-இரவு · Weather & Time'
                  : 'காலை-இரவு · Shifts'
                : step === 'freeSky'
                ? 'வானிலை தேர்வு · Free Ride Sky'
                : isStartRide
                ? 'எந்த சாலை? · Choose Your Map'
                : 'எங்கிருந்து ஆரம்பம்? · Where do you start?'}
            </div>
          </div>
          <button
            onClick={() => (step === 'shifts' ? onClose() : setStep('shifts'))}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#19140f] text-[#f8f3e6] font-cond text-xs font-bold tracking-wider hover:bg-[#2c2219]"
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

        {/* Classic red & green auto decorative trim */}
        <div
          className="h-2.5 w-full"
          style={{
            background:
              'repeating-linear-gradient(135deg, #c92a22 0px, #c92a22 8px, #126b49 8px, #126b49 16px)',
          }}
        />

        {/* Step 1: SHIFTS / WEATHER & TIME */}
        {step === 'shifts' && (
          <div className="p-4 sm:p-5 space-y-2">
            <p className="text-xs sm:text-sm text-[#cfc4ae] mb-3">
              {isStartRide
                ? 'Choose your time & weather, then pick any Coimbatore map to ride.'
                : 'Ten minutes each in the full 360° Gandhipuram map. Pick up & drop passengers continuously.'}
            </p>
            <div className="divide-y divide-white/10">
              {SHIFT_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => pickShift(item.id)}
                  className="w-full py-3 px-2 flex items-center justify-between gap-4 text-left hover:bg-white/5 rounded-lg transition-colors"
                >
                  <div>
                    <div className="font-cond text-lg font-bold tracking-wide text-[#f8f3e6]">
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
                : 'Choose any sky & weather for your unlimited Gandhipuram drive:'}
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
              <Sun className="w-4 h-4" /> {isStartRide ? 'NEXT · CHOOSE MAP' : 'NEXT · CHOOSE START PLACE'}
            </button>
          </div>
        )}

        {/* Step 2: WHERE DO YOU START? / CHOOSE MAP */}
        {step === 'places' && (
          <div className="p-4 sm:p-5 space-y-3">
            <p className="text-xs text-[#cfc4ae]">
              {isStartRide
                ? `Enter takes the yellow one. Press a number (1–${places.length}), arrow keys, or click any Coimbatore map.`
                : 'Enter takes the yellow one. Press a number (1–8), arrow keys, or click any Gandhipuram place.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                onClick={() => launchPlace(places[selectedIdx].id)}
                className="flex-1 py-2.5 rounded-xl bg-[#126b49] hover:bg-[#17835a] text-white font-cond text-base font-bold tracking-wider"
              >
                {isStartRide
                  ? `START ${places[selectedIdx].name.toUpperCase()}`
                  : `START AT ${places[selectedIdx].name.toUpperCase()}`}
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
