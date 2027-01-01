import React from 'react';
import { Coffee, Fuel, Wrench, X } from 'lucide-react';
import {
  BIKE_TANK_LITRES,
  COFFEE_MENU,
  formatVehicleCc,
  PETROL_PRESETS,
  PETROL_RATE_PER_LITRE,
  type BikeCC,
  type CoffeeDrinkDef,
} from '../game/types';

interface CoffeeMenuProps {
  cash: number;
  stress: number;
  free: boolean;
  onOrder: (drink: CoffeeDrinkDef) => void;
  onClose: () => void;
}

export function CoffeeMenu({ cash, stress, free, onOrder, onClose }: CoffeeMenuProps) {
  const walletText = cash < 0 ? `₹-${Math.abs(cash)}` : `₹${cash}`;

  return (
    <div
      role="dialog"
      aria-label="Coffee Shop Menu"
      className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 w-[min(360px,calc(100%-24px))] max-h-[86dvh] overflow-y-auto touch-scroll rounded-xl bg-[#101714]/96 border border-white/14 shadow-2xl p-3 sm:p-4 text-[#f5f1e6] pointer-events-auto"
    >
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/10">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-cond text-lg sm:text-xl font-bold tracking-wide text-[#f5f1e6] leading-tight">
            <Coffee className="w-4 h-4 text-[#d9a843] shrink-0" />
            <span>Kovai Coffee Stall</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] sm:text-xs text-[#b9c2ba] mt-0.5 tabular-nums">
            <span className="font-tamil text-[#e8c166]">காபி கடை</span>
            <span aria-hidden="true">·</span>
            <span>Stress {stress}%</span>
            <span aria-hidden="true">·</span>
            <span className={cash < 0 ? 'text-[#f07177]' : 'text-[#5cd09d]'}>
              Wallet {walletText}
            </span>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close coffee menu"
          className="w-7 h-7 rounded-lg bg-[#19241f] hover:bg-[#24332c] border border-white/10 flex items-center justify-center shrink-0 transition-colors"
        >
          <X className="w-4 h-4 text-[#f5f1e6]" />
        </button>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:gap-2">
        {COFFEE_MENU.map((drink) => {
          const canAfford = !free || drink.price === 0 || cash >= drink.price;
          const swatch = `#${drink.color.toString(16).padStart(6, '0')}`;
          return (
            <button
              key={drink.id}
              disabled={!canAfford}
              onClick={() => onOrder(drink)}
              className={`text-left rounded-lg p-2 sm:p-2.5 border transition-colors ${
                canAfford
                  ? 'bg-[#16201b] hover:bg-[#1f2e27] border-white/10 hover:border-[#d9a843]/60'
                  : 'bg-[#0b110e]/70 border-white/5 opacity-45 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                    style={{ backgroundColor: swatch }}
                  />
                  <span className="font-cond text-sm sm:text-base font-bold text-[#f5f1e6] truncate leading-tight">
                    {drink.name}
                  </span>
                </span>
                <span className="font-cond text-xs sm:text-sm font-bold text-[#e8c166] tabular-nums shrink-0">
                  {free ? (drink.price === 0 ? 'FREE' : `₹${drink.price}`) : 'FREE'}
                </span>
              </div>
              <div className="font-tamil text-[10px] text-[#8a968e] truncate mt-0.5">
                {drink.tamil}
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#5cd09d] font-medium mt-1 leading-snug tabular-nums">
                −{drink.relief}% stress{drink.tuneUp ? ' · Tune-up' : ''}
              </div>
            </button>
          );
        })}
      </div>

      <button
        onClick={onClose}
        className="mt-2.5 w-full py-2 rounded-lg bg-[#19241f] hover:bg-[#24332c] border border-white/10 font-cond text-sm font-semibold tracking-wider text-[#f5f1e6] transition-colors"
      >
        Get back on bike
      </button>
    </div>
  );
}

interface PetrolMenuProps {
  cash: number;
  fuelPct: number;
  cc: BikeCC;
  damage: number;
  free: boolean;
  onBuyFuel: (costRupees: number, targetPct: number) => void;
  onRepair: (costRupees: number) => void;
  onClose: () => void;
}

export function PetrolMenu({
  cash,
  fuelPct,
  cc,
  damage,
  free,
  onBuyFuel,
  onRepair,
  onClose,
}: PetrolMenuProps) {
  const tankLitres = BIKE_TANK_LITRES[cc];
  const clampedFuel = Math.max(0, Math.min(100, fuelPct));
  const litresNow = (clampedFuel / 100) * tankLitres;
  const litresNeeded = Math.max(0, tankLitres - litresNow);
  const fullCost = Math.ceil(litresNeeded * PETROL_RATE_PER_LITRE);
  const walletText = cash < 0 ? `₹-${Math.abs(cash)}` : `₹${cash}`;
  const repairCost = Math.max(40, Math.round(damage * 1.2));
  const repairUnlocked = damage >= 50;

  const presetOptions = PETROL_PRESETS.map((rs) => {
    const actualRs = Math.min(rs, fullCost);
    const addL = actualRs / PETROL_RATE_PER_LITRE;
    const addPct = (addL / tankLitres) * 100;
    const targetPct = Math.min(100, clampedFuel + addPct);
    const affordable = !free || cash >= actualRs;
    return {
      key: rs,
      label: `₹${rs}`,
      charge: free ? actualRs : 0,
      addL,
      addPct,
      targetPct,
      disabled: fullCost <= 0 || !affordable || (actualRs < rs && rs > fullCost + 5),
      useful: actualRs > 0,
    };
  }).filter((p) => p.useful && !(p.key > fullCost && fullCost < 50));

  const canFull = fullCost > 0 && (!free || cash >= fullCost);
  const showEmergencyReserve = free && clampedFuel < 25 && cash < 50 && cash < fullCost;

  return (
    <div
      role="dialog"
      aria-label="Petrol Bunk Menu"
      className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 w-[min(360px,calc(100%-24px))] max-h-[86dvh] overflow-y-auto touch-scroll rounded-xl bg-[#101714]/96 border border-white/14 shadow-2xl p-3 sm:p-4 text-[#f5f1e6] pointer-events-auto"
    >
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/10">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-cond text-lg sm:text-xl font-bold tracking-wide text-[#f5f1e6] leading-tight">
            <Fuel className="w-4 h-4 text-[#d9a843] shrink-0" />
            <span>Petrol Bunk</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] sm:text-xs text-[#b9c2ba] mt-0.5 tabular-nums">
            <span>₹{PETROL_RATE_PER_LITRE}/L</span>
            <span aria-hidden="true">·</span>
            <span>{formatVehicleCc(cc)} tank ({tankLitres} L)</span>
            <span aria-hidden="true">·</span>
            <span className={cash < 0 ? 'text-[#f07177]' : 'text-[#5cd09d]'}>
              {walletText}
            </span>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close petrol menu"
          className="w-7 h-7 rounded-lg bg-[#19241f] hover:bg-[#24332c] border border-white/10 flex items-center justify-center shrink-0 transition-colors"
        >
          <X className="w-4 h-4 text-[#f5f1e6]" />
        </button>
      </div>

      {/* Live Tank Level & Exact Full-Tank Price */}
      <div className="mt-2.5 rounded-lg bg-[#16201b] border border-white/10 p-2.5 tabular-nums">
        <div className="flex items-center justify-between text-xs sm:text-sm font-cond">
          <span className="text-[#b9c2ba] tracking-wide">
            Tank: <strong className="text-[#f5f1e6]">{Math.round(clampedFuel)}%</strong> ({litresNow.toFixed(1)} / {tankLitres} L)
          </span>
          <span className="text-[#e8c166] font-bold">
            {fullCost > 0
              ? free
                ? `To fill: ₹${fullCost}`
                : `${litresNeeded.toFixed(1)} L empty`
              : 'Tank Full'}
          </span>
        </div>
        <div className="mt-1.5 h-2 w-full bg-white/10 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-150 ${
              clampedFuel <= 20 ? 'bg-[#d42f36]' : 'bg-[#17835a]'
            }`}
            style={{ width: `${clampedFuel}%` }}
          />
        </div>
      </div>

      {/* All Amount Options */}
      {fullCost > 0 && (
        <>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:gap-2 tabular-nums">
            {presetOptions.map((opt) => (
              <button
                key={opt.key}
                disabled={!(!free || cash >= opt.charge)}
                onClick={() => onBuyFuel(opt.charge, opt.targetPct)}
                className={`rounded-lg py-2 px-2.5 border text-left transition-colors ${
                  !free || cash >= opt.charge
                    ? 'bg-[#16201b] hover:bg-[#1f2e27] border-white/10 hover:border-[#d9a843]/60'
                    : 'bg-[#0b110e]/70 border-white/5 opacity-45 cursor-not-allowed'
                }`}
              >
                <div className="font-cond text-base sm:text-lg font-bold text-[#e8c166] leading-none">
                  {free ? `₹${opt.charge}` : opt.label}
                </div>
                <div className="text-[10px] sm:text-[11px] text-[#b9c2ba] mt-1">
                  +{opt.addL.toFixed(2)} L · +{Math.round(opt.addPct)}%
                </div>
              </button>
            ))}
          </div>

          <button
            disabled={!canFull}
            onClick={() => onBuyFuel(free ? fullCost : 0, 100)}
            className={`mt-2 w-full py-2.5 px-3 rounded-lg font-cond text-sm sm:text-base font-bold tracking-wider flex items-center justify-between transition-colors tabular-nums ${
              canFull
                ? 'bg-[#be242c] hover:bg-[#d42f36] text-[#f5f1e6]'
                : 'bg-[#16201b] text-[#8a968e] border border-white/8 cursor-not-allowed'
            }`}
          >
            <span>Fill Full Tank (100%)</span>
            <span>{free ? `₹${fullCost} · +${litresNeeded.toFixed(1)} L` : 'FREE'}</span>
          </button>

          {showEmergencyReserve && (
            <button
              onClick={() => onBuyFuel(0, Math.min(100, clampedFuel + 15))}
              className="mt-1.5 w-full py-2 px-3 rounded-lg bg-[#126b49] hover:bg-[#17835a] text-[#f5f1e6] font-cond text-sm font-bold tracking-wider transition-colors"
            >
              Emergency Reserve (+15%) · Free
            </button>
          )}
        </>
      )}

      {damage > 0 && (
        <div className="mt-2 rounded-lg bg-[#16201b] border border-white/10 p-2.5 tabular-nums">
          <div className="flex items-center justify-between text-xs sm:text-sm font-cond">
            <span className="text-[#b9c2ba] flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-[#d9a843]" />
              Bike Damage:{' '}
              <strong
                className={
                  damage >= 80
                    ? 'text-[#f07177]'
                    : damage >= 50
                    ? 'text-[#e8c166]'
                    : 'text-[#f5f1e6]'
                }
              >
                {damage}%
              </strong>
            </span>
            <span className="text-[11px] text-[#8a968e]">
              {repairUnlocked ? 'Repair ready' : 'Unlocks at 50%'}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-150 ${
                damage >= 80 ? 'bg-[#d42f36]' : damage >= 50 ? 'bg-[#d9a843]' : 'bg-[#17835a]'
              }`}
              style={{ width: `${Math.min(100, damage)}%` }}
            />
          </div>
          {repairUnlocked ? (
            <button
              disabled={free && cash < repairCost}
              onClick={() => onRepair(free ? repairCost : 0)}
              className={`mt-2 w-full py-2 px-3 rounded-lg border font-cond text-sm font-bold tracking-wider flex items-center justify-between transition-colors tabular-nums ${
                !free || cash >= repairCost
                  ? 'bg-[#be242c] hover:bg-[#d42f36] border-white/15 text-[#f5f1e6]'
                  : 'bg-[#0b110e]/70 border-white/5 text-[#8a968e] cursor-not-allowed'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5" />
                Repair Bike ({damage}% damage)
              </span>
              <span>{free ? `₹${repairCost}` : 'FREE'}</span>
            </button>
          ) : (
            <div className="mt-1.5 text-[11px] text-[#8a968e]">
              Bike OK · Repairs unlock at 50% damage (totalled at 100%)
            </div>
          )}
        </div>
      )}

      <button
        onClick={onClose}
        className="mt-2.5 w-full py-2 rounded-lg bg-[#19241f] hover:bg-[#24332c] border border-white/10 font-cond text-sm font-semibold tracking-wider text-[#f5f1e6] transition-colors"
      >
        Skip &amp; Ride
      </button>
    </div>
  );
}
