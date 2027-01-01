import { levels } from './missions';
import { PAINT_OPTIONS, type BikeCC, type CheckpointData, type GameOptions, type LifetimeStats, type OutfitId, type ShiftStats, type SimState } from './types';

const ALL_PAINT_HEXES = PAINT_OPTIONS.map((p) => p.hex);
const VALID_OUTFITS: ReadonlyArray<OutfitId> = ['emerald', 'crimson', 'cerulean', 'leopard'];

const STORAGE_KEY = 'kovaiRushSettingsV1';

const isFiniteIn = (x: unknown, lo: number, hi: number): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;

export function makeDefaultOptions(): GameOptions {
  const isTouch =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);
  return {
    bike: 100,
    paint: 0,
    owned: [...ALL_PAINT_HEXES],
    cash: 0,
    totalMeters: 0,
    best: {},
    checkpoints: {},
    lastLevel: 0,
    route: 0,
    free: true,
    weather: 'golden',
    quality: 'auto',
    view: 'chase',
    fx: 72,
    vol: 55,
    muted: false,
    instruments: true,
    touchOn: isTouch,
    touchSize: 1,
    tiltSteer: false,
    tiltGain: 70,
    dynamicWeather: true,
    callouts: true,
    outfit: 'emerald',
    stats: {
      nearMisses: 0,
      coffeeBreaks: 0,
      refuels: 0,
      nightMeters: 0,
      rainMeters: 0,
      kaniyurFinished: false,
      totalCashEarned: 0,
    },
    shiftStats: {
      bestShiftCash: 0,
      bestStreak: 0,
      bestFare: 0,
      bestShiftRides: 0,
      totalShiftRides: 0,
      totalShiftCash: 0,
      vipDrops: 0,
      pitStops: 0,
      visitedLandmarks: [],
      contractsCompleted: 0,
    },
    achievements: [],
    cleanBestMs: 0,
    rushBestMeters: 0,
    dailyDoneDate: '',
    dailyStreak: 0,
    upgrades: { brakes: 0, tyres: 0, engine: 0 },
  };
}

export function extractCheckpoint(s: SimState): CheckpointData {
  return {
    s: s.s,
    x: s.x,
    delivered: s.delivered,
    time: s.time,
    stress: s.stress,
    peak: s.peak,
    contacts: s.contacts,
    reds: s.reds,
  };
}

export function loadProgress(): GameOptions {
  const opts = makeDefaultOptions();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return opts;
    const data = JSON.parse(raw) as Partial<GameOptions>;
    if (!data || typeof data !== 'object') return opts;

    if (typeof data.cash === 'number' && Number.isSafeInteger(data.cash)) opts.cash = data.cash;
    if (isFiniteIn(data.totalMeters, 0, 1e12)) opts.totalMeters = data.totalMeters;
    opts.owned = [...ALL_PAINT_HEXES];
    if (typeof data.paint === 'number' && opts.owned.includes(data.paint)) opts.paint = data.paint;
    if (
      data.bike === 100 ||
      data.bike === 125 ||
      data.bike === 250 ||
      data.bike === 350 ||
      data.bike === 500 ||
      data.bike === 'auto' ||
      data.bike === 'pajero'
    ) {
      opts.bike = data.bike as BikeCC;
    } else if ((data.bike as unknown) === 200) {
      opts.bike = 100;
    }
    if (data.weather === 'morning' || data.weather === 'golden' || data.weather === 'rain' || data.weather === 'night') opts.weather = data.weather;
    if (data.quality === 'auto' || data.quality === 'low' || data.quality === 'high') opts.quality = data.quality;
    if (data.view === 'chase' || data.view === 'helmet') opts.view = data.view;
    if (typeof data.route === 'number' && data.route >= 0 && data.route <= 6) opts.route = data.route;
    if (typeof data.free === 'boolean') opts.free = data.free;
    if (isFiniteIn(data.fx, 0, 100)) opts.fx = data.fx;
    if (isFiniteIn(data.vol, 0, 100)) opts.vol = data.vol;
    if (typeof data.muted === 'boolean') opts.muted = data.muted;
    if (typeof data.instruments === 'boolean') opts.instruments = data.instruments;
    if (typeof data.touchOn === 'boolean') opts.touchOn = data.touchOn;
    if (isFiniteIn(data.touchSize, 0.8, 1.45)) opts.touchSize = data.touchSize;
    if (typeof data.tiltSteer === 'boolean') opts.tiltSteer = data.tiltSteer;
    if (isFiniteIn(data.tiltGain, 20, 150)) opts.tiltGain = data.tiltGain;
    if (typeof data.dynamicWeather === 'boolean') opts.dynamicWeather = data.dynamicWeather;
    if (typeof data.callouts === 'boolean') opts.callouts = data.callouts;
    if (data.outfit && VALID_OUTFITS.includes(data.outfit as OutfitId)) {
      opts.outfit = data.outfit as OutfitId;
    }
    if (data.stats && typeof data.stats === 'object') {
      const st = data.stats as Partial<LifetimeStats>;
      if (isFiniteIn(st.nearMisses, 0, 1e8)) opts.stats.nearMisses = Math.round(st.nearMisses);
      if (isFiniteIn(st.coffeeBreaks, 0, 1e8)) opts.stats.coffeeBreaks = Math.round(st.coffeeBreaks);
      if (isFiniteIn(st.refuels, 0, 1e8)) opts.stats.refuels = Math.round(st.refuels);
      if (isFiniteIn(st.nightMeters, 0, 1e12)) opts.stats.nightMeters = st.nightMeters;
      if (isFiniteIn(st.rainMeters, 0, 1e12)) opts.stats.rainMeters = st.rainMeters;
      if (typeof st.kaniyurFinished === 'boolean') opts.stats.kaniyurFinished = st.kaniyurFinished;
      if (isFiniteIn(st.totalCashEarned, 0, 1e12)) opts.stats.totalCashEarned = Math.round(st.totalCashEarned);
    }
    if (data.shiftStats && typeof data.shiftStats === 'object') {
      const ss = data.shiftStats as Partial<ShiftStats>;
      if (isFiniteIn(ss.bestShiftCash, 0, 1e9)) opts.shiftStats.bestShiftCash = Math.round(ss.bestShiftCash);
      if (isFiniteIn(ss.bestStreak, 0, 9999)) opts.shiftStats.bestStreak = Math.round(ss.bestStreak);
      if (isFiniteIn(ss.bestFare, 0, 1e7)) opts.shiftStats.bestFare = Math.round(ss.bestFare);
      if (isFiniteIn(ss.bestShiftRides, 0, 9999)) opts.shiftStats.bestShiftRides = Math.round(ss.bestShiftRides);
      if (isFiniteIn(ss.totalShiftRides, 0, 1e8)) opts.shiftStats.totalShiftRides = Math.round(ss.totalShiftRides);
      if (isFiniteIn(ss.totalShiftCash, 0, 1e12)) opts.shiftStats.totalShiftCash = Math.round(ss.totalShiftCash);
      if (isFiniteIn(ss.vipDrops, 0, 1e8)) opts.shiftStats.vipDrops = Math.round(ss.vipDrops);
      if (isFiniteIn(ss.pitStops, 0, 1e8)) opts.shiftStats.pitStops = Math.round(ss.pitStops);
      if (Array.isArray(ss.visitedLandmarks)) {
        opts.shiftStats.visitedLandmarks = Array.from(
          new Set(ss.visitedLandmarks.filter((x): x is string => typeof x === 'string' && x.length < 40)),
        );
      }
      if (isFiniteIn(ss.contractsCompleted, 0, 1e7)) {
        opts.shiftStats.contractsCompleted = Math.round(ss.contractsCompleted);
      }
    }
    if (Array.isArray(data.achievements)) {
      opts.achievements = Array.from(
        new Set(data.achievements.filter((x): x is string => typeof x === 'string' && x.length < 40)),
      );
    }
    if (isFiniteIn(data.cleanBestMs, 0, 600000)) opts.cleanBestMs = Math.round(data.cleanBestMs);
    if (isFiniteIn(data.rushBestMeters, 0, 1e8)) opts.rushBestMeters = Math.round(data.rushBestMeters);
    if (typeof data.dailyDoneDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.dailyDoneDate)) {
      opts.dailyDoneDate = data.dailyDoneDate;
    }
    if (typeof data.dailyStreak === 'number' && Number.isInteger(data.dailyStreak) && isFiniteIn(data.dailyStreak, 0, 9999)) {
      opts.dailyStreak = data.dailyStreak;
    }
    if (data.upgrades && typeof data.upgrades === 'object') {
      if (Number.isInteger(data.upgrades.brakes) && isFiniteIn(data.upgrades.brakes, 0, 3)) {
        opts.upgrades.brakes = data.upgrades.brakes;
      }
      if (Number.isInteger(data.upgrades.tyres) && isFiniteIn(data.upgrades.tyres, 0, 3)) {
        opts.upgrades.tyres = data.upgrades.tyres;
      }
      if (Number.isInteger(data.upgrades.engine) && isFiniteIn(data.upgrades.engine, 0, 3)) {
        opts.upgrades.engine = data.upgrades.engine;
      }
    }
    if (typeof data.lastLevel === 'number' && Number.isInteger(data.lastLevel) && levels[data.lastLevel]) {
      opts.lastLevel = data.lastLevel;
    }

    opts.best = {};
    opts.checkpoints = {};
    levels.forEach((m, i) => {
      const time = data.best?.[i];
      if (isFiniteIn(time, 0.001, m.limit)) opts.best[i] = time;
      const c = data.checkpoints?.[i];
      if (
        !c ||
        !Number.isInteger(c.delivered) ||
        !isFiniteIn(c.delivered, 1, m.stops.length)
      ) {
        return;
      }
      const at = m.stops[c.delivered - 1];
      if (
        !isFiniteIn(c.s, at - m.radius, at + m.radius) ||
        !isFiniteIn(c.x, -5, 5) ||
        !isFiniteIn(c.time, 0, m.limit) ||
        !isFiniteIn(c.stress, 0, 99.9999999) ||
        !isFiniteIn(c.peak, c.stress, 100) ||
        ![c.contacts, c.reds].every((n) => Number.isSafeInteger(n) && n >= 0)
      ) {
        return;
      }
      opts.checkpoints[i] = { ...c };
    });
  } catch {
    // ignore corrupt storage
  }
  return opts;
}

export function saveProgress(opts: GameOptions): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...opts, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export function countWins(opts: GameOptions): number {
  return Object.keys(opts.best).length;
}

export function requiredWinsForBike(cc: BikeCC): number {
  if (cc === 100 || cc === 125 || cc === 'auto' || cc === 'pajero') return 0;
  if (cc === 250) return 1;
  if (cc === 350) return 3;
  return 5;
}

export function evaluateAchievements(opts: GameOptions, nearMissBestRun = 0): string[] {
  const earned = new Set(opts.achievements);
  const newlyUnlocked: string[] = [];
  const check = (id: string, cond: boolean) => {
    if (cond && !earned.has(id)) {
      earned.add(id);
      newlyUnlocked.push(id);
    }
  };
  check('first_coffee', opts.stats.coffeeBreaks >= 1);
  check('near_miss_ace', nearMissBestRun >= 5);
  check('night_owl', opts.stats.nightMeters >= 2000);
  check('monsoon_pro', opts.stats.rainMeters >= 2000);
  check('full_tank', opts.stats.refuels >= 1);
  check('kaniyur', opts.stats.kaniyurFinished);
  check('rush_2k', opts.rushBestMeters >= 2000);
  check('five_wins', countWins(opts) >= 5);
  check('legend_10k', opts.totalMeters >= 10000);
  if (newlyUnlocked.length > 0) {
    opts.achievements = Array.from(earned);
  }
  return newlyUnlocked;
}
