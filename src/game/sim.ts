import { height, highwayLength, local, ramp, serviceLength, upcomingExit } from './highway';
import { evaluateObjective, levels, routes } from './missions';
import type { CoffeeDrinkDef, DailyChallengeDef, GameOptions, InputKeys, Pedestrian, SimState, TrafficCar, WeatherMode } from './types';

export const clamp = (x: number, a: number, b: number): number =>
  Math.max(a, Math.min(b, x));

export const SIGNAL_SPACING = 192;
export const SIGNAL_FIRST = 84;
export const signalAt = (n: number): number => n * SIGNAL_SPACING + SIGNAL_FIRST;
export const upcomingSignal = (s: number): number => Math.ceil((s - SIGNAL_FIRST) / SIGNAL_SPACING);
export const signalPhase = (n: number, t: number): number => (t + ((n * 11 + 4) % 27 + 27) % 27) % 27;
export const isSignalRed = (n: number, t: number): boolean => signalPhase(n, t) < 10;

export const railAt = (s: number): boolean => {
  const k = ((s + 480) % 600 + 600) % 600;
  return k >= 0 && k < 240;
};

export const roadWidth = (s: number): number =>
  6.60 + 0.34 * Math.sin(s * 0.031) + 0.20 * Math.sin(s * 0.064);

let activeRoadRoute = 0;
export function setActiveRoadRoute(route: number): void {
  activeRoadRoute = route;
}
export function getActiveRoadRoute(): number {
  return activeRoadRoute;
}

const smooth01 = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Rebuilt Route 0 (Gandhipuram — Cross Cut Market): real sweeping urban turns, S-curves & straight market runs
export const gandhipuramRoadCenter = (s: number): number => {
  const rampIn = smooth01(0, 34, s);
  const endCalm = 1 - 0.65 * smooth01(1735, 1800, s);
  const curve =
    18.5 * Math.sin(s / 58) +
    8.5 * Math.sin(s / 31 + 0.7) +
    10.5 * Math.sin(s / 115 - 0.4);
  return curve * rampIn * endCalm;
};

export const roadCenter = (s: number): number => {
  if (activeRoadRoute === 0) return gandhipuramRoadCenter(s);
  return 7 * Math.sin(s / 56) + 3.6 * Math.sin(s / 25) + 2 * Math.sin(s / 95);
};

export const roadYaw = (s: number): number =>
  -Math.atan((roadCenter(s + 1) - roadCenter(s - 1)) * 0.5);

export const roadElevation = (s: number, route: number, onExit = false): number => {
  if (onExit) return 0;
  if (route === 3) return height(s);
  if (route === 4) {
    // Marudhamalai Ghat: dramatic continuous hill climb & switchback crests
    return (0.5 + 0.5 * Math.sin(s / 92 - Math.PI / 2)) * 6.8 + Math.sin(s / 34) * 1.15;
  }
  if (route === 6) {
    // Ooty Mettupalayam foothills: gentle misty rolling highway undulations
    return (0.5 + 0.5 * Math.sin(s / 110 - Math.PI / 2)) * 4.2 + Math.sin(s / 44) * 0.72;
  }
  return 0;
};

// 0: Pushpa 2 auto, 1-12: legacy dims, 13: Pushpa 2 Pajero SUV
export const VEHICLE_DIM: ReadonlyArray<readonly [number, number]> = [
  [1.39, 2.55],
  [2.28, 8.4],
  [1.76, 3.8],
  [1.66, 3.62],
  [0.72, 2.06],
  [1.84, 4.42],
  [1.79, 4.32],
  [1.72, 3.64],
  [1.9, 4.62],
  [1.8, 4.13],
  [2.42, 8.1],
  [2.36, 9.2],
  [2.44, 9.45],
  [1.9, 4.44],
];

export const formatClock = (t: number): string =>
  `${String(Math.floor(Math.max(0, t) / 60)).padStart(2, '0')}:${String(
    Math.floor(Math.max(0, t) % 60),
  ).padStart(2, '0')}`;

export const coffeeAt = (s: number): number => 56 + 240 * Math.round((s - 56) / 240);
export const coffeeBayFactor = (s: number): number => clamp((16 - Math.abs(s - coffeeAt(s))) / 9, 0, 1);
export const petrolAt = (s: number): number => 392 + 528 * Math.round((s - 392) / 528);
export const petrolBayFactor = (s: number): number => clamp((18 - Math.abs(s - petrolAt(s))) / 9, 0, 1);
export const leftEdgeAt = (s: number): number =>
  roadWidth(s) + (8.10 - roadWidth(s)) * Math.max(coffeeBayFactor(s), petrolBayFactor(s));

export const potholeAt = (chunkId: number): number | null =>
  chunkId % 4 === 1 ? [-3.6, -1.5, 0.4, 3.8][Math.floor(chunkId / 4) % 4] : null;

export function rideEnded(s: SimState): boolean {
  const arrived = !s.endless && (!s.free || s.highway || Boolean(s.daily)) && s.s >= s.finish;
  return (Boolean(s.failure) || arrived) && !s.peds.some((p) => p.fall >= 0);
}

export interface SimulationHandle {
  state: SimState;
  update: (dt: number, music?: boolean) => void;
  honk: () => boolean;
  orderCoffee: (drink: CoffeeDrinkDef) => void;
  closeCoffeeMenu: () => void;
  buyFuel: (costRupees: number, targetPct: number) => void;
  repairBike: (costRupees: number) => void;
  closeRefuelMenu: () => void;
}

export function createSimulation(
  opts: GameOptions & { level: number; endless?: boolean; daily?: DailyChallengeDef; startS?: number },
  keys: InputKeys,
  onTouch: (ped: boolean, side: number, targetType?: number) => void,
  onMessage: (text: string, duration?: number) => void,
  onRearHorn: (side: number) => void,
): SimulationHandle {
  const mission = opts.daily || opts.endless ? undefined : levels[opts.level];
  const routeIdx = opts.daily ? opts.daily.route : (mission?.route ?? opts.route ?? 0);
  setActiveRoadRoute(routeIdx);
  const highway = routeIdx === 3;
  const noSignals = highway || routeIdx >= 4; // street.ts only draws signal gantries on routes 0–3
  const baseTrip = routes[routeIdx];
  const trip = highway && opts.free ? { ...baseTrip, km: highwayLength, to: 'Kaniyur Toll' } : baseTrip;
  const weather = opts.daily ? opts.daily.weather : (mission?.weather ?? (mission ? 'golden' : opts.weather ?? 'golden'));

  const state: SimState = {
    s: 0,
    x: -3.95,
    v: 0,
    steer: 0,
    lean: 0,
    pitch: 0,
    bounce: 0,
    time: 0,
    worldTime: 0,
    stress: 0,
    peak: 0,
    contacts: 0,
    people: 0,
    reds: 0,
    hit: 0,
    brake: false,
    throttle: false,
    gear: 0,
    rpm: 1400,
    cruise: false,
    cars: [],
    peds: [],
    cows: [],
    puddles: [],
    events: [],
    traps: [],
    breakers: [],
    started: false,
    cc: opts.bike,
    upgrades: opts.upgrades ? { ...opts.upgrades } : { brakes: 0, tyres: 0, engine: 0 },
    free: opts.free,
    mission,
    level: opts.level,
    delivered: 0,
    dwell: 0,
    route: routeIdx,
    trip,
    weather,
    highway,
    tripDistance: 0,
    earnings: 0,
    nearMissBonus: 0,
    nearMissCombo: 0,
    nearMissTimer: 0,
    nearMissBest: 0,
    nearMissCount: 0,
    comboFlash: 0,
    repairs: 0,
    fines: 0,
    policeChase: 0,
    policeWarn: '',
    policeS: -40,
    policeX: -3.0,
    policeStops: 0,
    policeAlert: false,
    splashPulse: 0,
    cowBell: false,
    feet: [1, 1],
    coffee: 0,
    coffeeMenuOpen: false,
    coffeeDrink: null,
    coffeeCost: 0,
    coffeeTime: 0,
    coffeeCue: '',
    sip: false,
    breaks: 0,
    fuel: 100,
    fuelCost: 0,
    refuelMenuOpen: false,
    refuelHold: 0,
    refuelTime: 0,
    refuelStart: 100,
    refuelTarget: 100,
    refuelCue: '',
    refuels: 0,
    lowFuelWarned: false,
    bumps: 0,
    bumpSound: 0,
    rainAmount: weather === 'rain' ? 1 : 0,
    music: false,
    clock: '00:00',
    signal: 0,
    finish: opts.daily ? opts.daily.targetMeters : (mission?.length ?? trip.km),
    paint: opts.paint,
    endless: Boolean(opts.endless),
    daily: opts.daily,
    rushTier: 0,
    weatherPhase: weather === 'morning' ? 0 : weather === 'golden' ? 1 : weather === 'rain' ? 2 : 3,
    damage: 0,
    slowMo: 0,
    wheelie: 0,
    wheelieEnergy: 100,
    wheelieActive: false,
    airY: 0,
    airVel: 0,
    hornPulse: 0,
    hornCooldown: 0,
    hornCleared: 0,
  };

  let wet = state.weather === 'rain';
  let spring = 0;
  let lastHole = -1;
  let lastCoffee = -1;
  let lastPetrol = -1;
  let weatherNextAt = 950;
  let hornDelay = 0;
  let lock = 0;
  let reverseHold = 0;
  let trafficTime = 0;
  let lastWalk = -2;
  let lastHit = -9;
  let uid = 0;
  let popTime = 0;
  let busIndex = 0;
  let spacing = wet && !state.mission ? 1 / 0.9 : 1;
  let rainStart = 0;
  let lastCowS = 140;
  let lastEventS = 260;
  let lastTrapS = highway ? 680 : 340;
  let lastPuddleS = 60;
  let lastBreakerS = 115;
  let lastWrongWayS = 220;
  let safeHold = 0;
  let warnedDamage50 = false;
  let warnedDamage80 = false;

  const cars = state.cars;
  const peds = state.peds;
  const cows = state.cows;
  const puddles = state.puddles;
  const events = state.events;
  const traps = state.traps;
  const breakers = state.breakers;
  const r = Math.random;

  const laneX = (lane: number): number =>
    (highway ? [-4.45, 0, 10.35, 4.45] : [-3.95, 0.08, 4.18])[lane];
  const lanes = highway ? [0, 1, 2, 3] : [0, 1, 2];

  function spawnCar(lane: number, s: number, forcedType?: number): TrafficCar {
    const k = r();
    let type = forcedType;
    if (highway && type === undefined) {
      type = k < 0.15 ? 10 : k < 0.25 ? 11 : k < 0.33 ? 12 : k < 0.42 ? 1 : k < 0.54 ? 4 : 5 + Math.floor(r() * 5);
    }
    if (type === undefined) {
      type = k < 0.28 ? 0 : k < 0.37 ? 1 : k < 0.46 ? 2 : k < 0.62 ? 3 : k < 0.76 ? 4 : 5 + Math.floor(r() * 5);
    }
    const [w, l] = VEHICLE_DIM[type];
    let v = lane === 2 ? -7 - r() * 3 : 2 + r() * 2.2;
    const c: TrafficCar = {
      id: ++uid,
      lane,
      s,
      type,
      w,
      l,
      x: laneX(lane),
      v,
      goal: type === 1 ? 5 + r() * 1.5 : 5.3 + r() * 3.6,
      t: r() * 50,
      brake: false,
      touch: false,
    };
    const rushBoost = state.endless ? (state.rushTier || 0) * 0.42 : 0;
    if (highway) {
      if (type === 1 || type === 11) c.service = type === 11 ? 3 : 4 + (busIndex++ % 2);
      c.goal = (type === 1 || type >= 10 ? 10 : 13) + r() * 3.8 + (lane === 3 ? 1.9 : 0) + rushBoost;
      c.v = lane === 2 ? -14 - rushBoost * 0.6 : 8 + r() * 3 + rushBoost * 0.5;
      if (lane === 2) {
        const baseX = laneX(2);
        const candidates = [0, 1, 2].map((i) => baseX + i * 4.45);
        const clearX = candidates.find(
          (tx) => !cars.some((o) => Math.abs(o.s - s) < (o.l + l) * 0.5 + 10 && Math.abs(o.x - tx) < (o.w + w) * 0.5 + 0.6),
        );
        c.x = clearX ?? candidates[Math.floor(r() * 3)];
      }
    } else if (rushBoost > 0) {
      c.goal += rushBoost;
    }
    if (type === 4) c.goal += 1.1;
    if (wet) c.goal *= 0.93;
    cars.push(c);
    return c;
  }

  function spawnPed(s: number, n: number | null = null): Pedestrian {
    const d = n === null ? (r() < 0.5 ? 1 : -1) : n % 2 === 0 ? 1 : -1;
    const roleRoll = r();
    const role: Pedestrian['role'] =
      n !== null
        ? roleRoll < 0.5 ? 'commuter' : 'crosser'
        : roleRoll < 0.25 ? 'hurrier' : roleRoll < 0.62 ? 'shopper' : 'crosser';
    const baseSpeed =
      role === 'hurrier' ? 1.85 + r() * 0.6 : role === 'shopper' ? 0.98 + r() * 0.45 : 1.18 + r() * 0.65;
    const p: Pedestrian = {
      id: ++uid,
      s,
      n,
      d,
      x: -(roadWidth(s) + 0.45) * d,
      wait: true,
      startDistance: role === 'hurrier' ? 18 + r() * 14 : 13 + r() * 12,
      speed: baseSpeed,
      fall: -1,
      steps: 0,
      role,
      alerted: false,
      lookPhase: r() * Math.PI * 2,
      hesitate: 0,
    };
    peds.push(p);
    return p;
  }

  const hwySeeds = [
    [10, 6, 11],
    [1, 5, 12, 1],
    [11, 10, 1],
    [7, 4, 6],
  ];
  const citySeeds = [
    // 0: Cross Cut Market
    [
      [0, 5, 4, 0, 1],
      [3, 1, 0, 7],
      [6, 0, 8, 4],
    ],
    // 1: Valankulam Lake
    [
      [7, 0, 8, 4],
      [0, 6, 1],
      [3, 9, 4],
    ],
    // 2: Textile Corridor
    [
      [4, 1, 0, 7],
      [5, 0, 3],
      [0, 6, 8],
    ],
    // 3: Avinashi Road Hwy (uses hwySeeds)
    [
      [6, 4, 7],
      [1, 5, 8],
      [7, 6, 4],
    ],
    // 4: Marudhamalai Ghat
    [
      [0, 4, 0, 1],
      [7, 0, 5],
      [1, 8, 4],
    ],
    // 5: Race Course Loop
    [
      [4, 5, 7, 4],
      [6, 0, 8],
      [5, 9, 4],
    ],
    // 6: Ooty Foothills
    [
      [1, 6, 4, 0],
      [7, 1, 5],
      [8, 6, 4],
    ],
  ];

  for (const lane of lanes) {
    let s = highway ? [18, 28, 20, 14][lane] : lane === 0 ? 12 : lane === 1 ? 8 : 18;
    const laneSeeds = (highway ? hwySeeds : (citySeeds[state.route] ?? citySeeds[state.route % citySeeds.length]))[lane];
    for (let j = 0; s < 144; j++) {
      const seedType = laneSeeds?.[j];
      const c = spawnCar(lane, s, seedType);
      s += (c.l * 0.5 + (highway ? 22 + r() * 18 : 11 + r() * (lane === 2 ? 16 : 9))) * spacing;
    }
  }

  const gapBetween = (a: TrafficCar, b: TrafficCar): number => b.s - a.s - (a.l + b.l) * 0.5;
  const overlapsLaterally = (x1: number, w1: number, x2: number, w2: number, margin = 0.42): boolean =>
    Math.abs(x1 - x2) < (w1 + w2) * 0.5 + margin;
  const spawnClear = (lane: number, s: number, minGap = 10): boolean => {
    if (Math.abs(s - state.s) < 24) return false;
    const tx = laneX(lane);
    // Include generous half-length margin for the incoming vehicle so buses/lorries never spawn overlapping
    const newHalfLen = highway ? 4.8 : 4.2;
    if (
      cars.some((c) => {
        if (Math.abs(c.s - s) >= c.l * 0.5 + newHalfLen + minGap) return false;
        if (highway && lane === 2 && c.lane === 2) return Math.abs(c.s - s) < (c.l + 9.6) * 0.5 + minGap;
        return Math.abs(c.x - tx) < c.w * 0.5 + 1.25;
      })
    ) {
      return false;
    }
    if (cows.some((cow) => Math.abs(cow.s - s) < minGap + 3 && Math.abs(cow.x - tx) < 2.2)) return false;
    if (events.some((ev) => Math.abs(ev.s - s) < ev.l * 0.5 + newHalfLen + minGap && Math.abs(ev.x - tx) < ev.w * 0.5 + 1.5)) {
      return false;
    }
    return true;
  };

  function replenish(): void {
    for (let i = cars.length - 1; i >= 0; i--) {
      if (cars[i].s < state.s - 74 || cars[i].s > state.s + 172) cars.splice(i, 1);
    }
    for (const lane of lanes) {
      let end = -40;
      let back = 200;
      for (const c of cars) {
        if (c.lane === lane) {
          end = Math.max(end, c.s + c.l / 2 - state.s);
          back = Math.min(back, c.s - c.l / 2 - state.s);
        }
      }
      if (lane === 2 && end < 126) {
        const ns = state.s + Math.max(96, end + (18 + r() * 18) * spacing);
        if (spawnClear(lane, ns, highway ? 16 : 12)) spawnCar(lane, ns);
      }
      if (lane !== 2) {
        if (end < 118) {
          const ns = state.s + Math.max(108, end + ((highway ? 26 : 14) + r() * 11) * spacing);
          if (spawnClear(lane, ns, highway ? 18 : 12)) spawnCar(lane, ns);
        }
        if (back > -67 + 18 * spacing) {
          const bs = state.s - 67;
          if (spawnClear(lane, bs, highway ? 18 : 12)) spawnCar(lane, bs);
        }
      }
    }
    for (let i = peds.length - 1; i >= 0; i--) {
      const p = peds[i];
      if (p.s < state.s - 18 || p.x * p.d > roadWidth(p.s) + 1.45) peds.splice(i, 1);
    }
    for (let i = cows.length - 1; i >= 0; i--) {
      const cow = cows[i];
      if (cow.s < state.s - 22 || (cow.kind !== 'cart' && Math.abs(cow.x) > roadWidth(cow.s) + 2.2)) {
        cows.splice(i, 1);
      }
    }
    for (let i = puddles.length - 1; i >= 0; i--) {
      if (puddles[i].s < state.s - 26) puddles.splice(i, 1);
    }
    for (let i = events.length - 1; i >= 0; i--) {
      if (events[i].s < state.s - 34) events.splice(i, 1);
    }
    for (let i = traps.length - 1; i >= 0; i--) {
      if (traps[i].s < state.s - 28) traps.splice(i, 1);
    }
    for (let i = breakers.length - 1; i >= 0; i--) {
      if (breakers[i].s < state.s - 22) breakers.splice(i, 1);
    }

    // Monsoon / lakeside water puddles (some deep flooded potholes in rain!)
    if (wet || state.route === 1) {
      while (lastPuddleS < state.s + 130) {
        lastPuddleS += wet ? 36 + r() * 40 : 76 + r() * 68;
        if (lastPuddleS < state.s + 12) continue;
        puddles.push({
          id: ++uid,
          s: lastPuddleS,
          x: highway ? (r() - 0.5) * 9.5 : -4.4 + r() * 5.8,
          w: 1.9 + r() * 1.3,
          l: 3.6 + r() * 2.4,
          flooded: wet && r() < 0.48,
        });
      }
    }

    // Police speed traps
    if (!state.cleanRun) {
      while (lastTrapS < state.s + 150) {
        traps.push({
          s: lastTrapS,
          limitKmh: highway ? 76 : 52,
          triggered: false,
        });
        lastTrapS += highway ? 880 + r() * 240 : 480 + r() * 160;
      }
    }

    if (highway) return;

    // Speed breakers across city, lakefront, ghat, race course & foothills roads
    while (lastBreakerS < state.s + 140) {
      const bs = lastBreakerS;
      lastBreakerS += state.route === 5 ? 165 + r() * 75 : 210 + r() * 95;
      if (bs < state.s + 18) continue;
      const nearSig = Math.abs(signalAt(upcomingSignal(bs)) - bs) < 26;
      const nearBay = Math.abs(coffeeAt(bs) - bs) < 24 || Math.abs(petrolAt(bs) - bs) < 26;
      if (nearSig || nearBay) continue;
      breakers.push({ id: ++uid, s: bs });
    }

    // Kovai street cows, darting stray dogs & slow wooden fruit/flower pushcarts
    while (lastCowS < state.s + 120) {
      const s = lastCowS;
      const rushFactor = state.endless ? Math.max(0.62, 1 - (state.rushTier || 0) * 0.065) : 1;
      lastCowS += (165 + r() * 95) * rushFactor;
      if (s < state.s + 14) continue;
      // Avoid petrol/coffee bays, visible signals, parked events, breakers, and crowded ped crossings
      const nearSig = !noSignals && Math.abs(signalAt(upcomingSignal(s)) - s) < 24;
      const nearBay = Math.abs(coffeeAt(s) - s) < 26 || Math.abs(petrolAt(s) - s) < 28;
      const nearEvent = events.some((ev) => Math.abs(ev.s - s) < ev.l * 0.5 + 10);
      const nearBreaker = breakers.some((br) => Math.abs(br.s - s) < 8);
      const nearPed = peds.some((p) => Math.abs(p.s - s) < 8);
      if (nearSig || nearBay || nearEvent || nearBreaker || nearPed) continue;
      const roll = r();
      const kind: 'cow' | 'dog' | 'cart' = roll < 0.42 ? 'cow' : roll < 0.74 ? 'dog' : 'cart';
      const d = kind === 'cart' ? 1 : r() < 0.65 ? 1 : -1;
      const spawnX = kind === 'cart' ? -roadWidth(s) + 1.05 : -(roadWidth(s) + 0.18) * d;
      if (kind === 'cart' && cars.some((c) => Math.abs(c.s - s) < c.l * 0.5 + 8 && Math.abs(c.x - spawnX) < c.w * 0.5 + 1.4)) {
        continue;
      }
      cows.push({
        id: ++uid,
        s,
        x: spawnX,
        d,
        speed: kind === 'dog' ? 1.85 + r() * 0.65 : kind === 'cart' ? 0.55 + r() * 0.25 : 0.48 + r() * 0.25,
        steps: r() * 10,
        wait: kind !== 'cart',
        kind,
      });
    }

    // Occasional wrong-way Coimbatore auto sneaking oncoming inside lane 0/1
    if (!state.cleanRun && lastWrongWayS < state.s + 130) {
      const ws = state.s + 98 + r() * 34;
      const wLane = r() < 0.65 ? 0 : 1;
      if (spawnClear(wLane, ws, 16)) {
        const auto = spawnCar(wLane, ws, 0);
        auto.wrongWay = true;
        auto.v = -5.2 - r() * 2.1;
        auto.goal = 6.4;
      }
      lastWrongWayS = state.s + 360 + r() * 220;
    }

    // Dynamic road events: festival processions, police barricades & monsoon roadwork barriers
    while (lastEventS < state.s + 135) {
      const s = lastEventS;
      const rushFactor = state.endless ? Math.max(0.58, 1 - (state.rushTier || 0) * 0.07) : 1;
      lastEventS += (320 + r() * 150) * rushFactor;
      if (s < state.s + 22) continue;
      const nearSig = !noSignals && Math.abs(signalAt(upcomingSignal(s)) - s) < 28;
      const nearBay = Math.abs(coffeeAt(s) - s) < 28 || Math.abs(petrolAt(s) - s) < 30;
      const nearCow = cows.some((cow) => Math.abs(cow.s - s) < 12);
      if (nearSig || nearBay || nearCow) continue;
      const roll = r();
      const kind: 'procession' | 'barricade' | 'roadwork' =
        wet && roll < 0.56 ? 'roadwork' : roll < 0.36 ? 'procession' : roll < 0.68 ? 'barricade' : 'roadwork';
      // Keep moving temple processions in forward left lane so they NEVER drive head-on into oncoming SUVs!
      const evX = kind === 'procession' ? -3.95 : kind === 'roadwork' ? (r() < 0.5 ? -3.6 : 0.1) : -3.6;
      const evW = kind === 'procession' ? 2.0 : kind === 'roadwork' ? 2.3 : 1.7;
      const evL = kind === 'procession' ? 6.4 : kind === 'roadwork' ? 3.0 : 2.1;
      // Never spawn an event on top of an existing vehicle
      if (
        cars.some(
          (c) =>
            Math.abs(c.s - s) < (evL + c.l) * 0.5 + 11 &&
            Math.abs(c.x - evX) < (evW + c.w) * 0.5 + 1.0,
        )
      ) {
        continue;
      }
      events.push({
        id: ++uid,
        s,
        x: evX,
        w: evW,
        l: evL,
        kind,
      });
    }

    while ((lastWalk + 1) * 96 + SIGNAL_FIRST + 3 < state.s + 108) {
      lastWalk++;
      const s = lastWalk * 96 + SIGNAL_FIRST + 3;
      if (s < state.s + 2) continue;
      const nearBay = Math.abs(coffeeAt(s) - s) < 18 || Math.abs(petrolAt(s) - s) < 22;
      const nearEvent = events.some((ev) => Math.abs(ev.s - s) < ev.l * 0.5 + 4);
      if (nearBay || nearEvent) continue;
      const leader = spawnPed(s, noSignals || lastWalk % 2 ? null : lastWalk / 2);
      if (lastWalk % 2 && r() < 0.4) {
        const follower = spawnPed(s + 1.85);
        follower.d = leader.d;
        follower.x = leader.x - leader.d * 0.36;
        follower.startDistance = Math.max(8, leader.startDistance - 1.8);
        follower.speed = leader.speed * 0.92;
      }
    }
  }

  function updatePeds(dt: number): void {
    for (const p of peds) {
      p.lookPhase = (p.lookPhase ?? 0) + dt * (p.alerted ? 5.2 : 1.9);
      if (p.fall >= 0) {
        p.fall += dt;
        if (p.fall > 3.2) {
          p.fall = -1;
          p.touch = false;
          p.recovered = true;
          p.alerted = false;
          p.d = p.x < 0 ? -1 : 1;
          p.speed = 2.25;
        }
        continue;
      }
      if (p.wait) {
        // Pedestrians wait behind the yellow-black curb, scanning left/right for gaps & signals
        if (p.n !== null ? signalPhase(p.n, trafficTime) > 3 : p.s - state.s > p.startDistance) continue;
        // Caution brain: wait if player is speeding directly toward this crosswalk
        const playerApproach = p.s - state.s;
        if (playerApproach > -1.5 && playerApproach < (state.v * 1.4 + 6.5) && Math.abs(state.x - p.x) < 4.4 && p.role !== 'hurrier') {
          continue;
        }
        if (Math.abs(state.s - p.s) < 3.5 && Math.abs(state.x - p.x) < 3) continue;
        if (cars.some((c) => Math.abs(c.s - p.s) < c.l / 2 + 1.1 && Math.abs(c.x - p.x) < 4.2)) continue;
        if (cows.some((cow) => Math.abs(cow.s - p.s) < (cow.kind === 'cart' ? 2.1 : 1.4) && Math.abs(cow.x - p.x) < 2.2)) continue;
        p.wait = false;
        p.alerted = false;
      }
      // Smart dodge brain: if player is bearing down fast and close, hesitate or briskly retreat/cross to nearest curb
      const distAhead = p.s - state.s;
      if (distAhead > 0.6 && distAhead < 14 && state.v > 6.5 && Math.abs(state.x - p.x) < 2.2 && !p.alerted) {
        p.alerted = true;
        // Choose direction that clears the player's lane fastest
        const retreatDir = Math.abs(p.x) > roadWidth(p.s) * 0.55 ? (p.x >= 0 ? 1 : -1) : p.x >= state.x ? 1 : -1;
        p.d = retreatDir;
        p.speed = Math.max(p.speed, 2.75);
      }
      // Pause for MOVING vehicles actually sweeping across path (prevents deadlock with stopped cars)
      if (
        cars.some(
          (c) =>
            Math.abs(c.v) > 1.2 &&
            Math.abs(c.s - p.s) < c.l / 2 + 0.35 &&
            Math.abs(c.x - p.x) < c.w / 2 + 0.65 &&
            (c.x - p.x) * p.d > 0,
        )
      ) {
        p.hesitate = (p.hesitate ?? 0) + dt;
        // Smart pedestrian steps back slightly after waiting too long in traffic
        if (p.hesitate > 1.4 && Math.abs(p.x) < roadWidth(p.s) - 0.5) {
          p.hesitate = 0;
        }
        continue;
      }
      p.hesitate = 0;
      if (
        cows.some(
          (cow) =>
            Math.abs(cow.s - p.s) < (cow.kind === 'cart' ? 1.55 : cow.kind === 'dog' ? 0.72 : 1.15) &&
            Math.abs(cow.x - p.x) < (cow.kind === 'cart' ? 1.05 : cow.kind === 'dog' ? 0.62 : 0.95) &&
            (cow.x - p.x) * p.d > 0,
        )
      ) {
        continue;
      }
      if (
        Math.abs(state.s - p.s) < 1.46 &&
        (state.x - p.x) * p.d > 0 &&
        Math.abs(state.x - p.x) < 1 &&
        state.v < 1.2
      ) {
        continue;
      }
      if (
        events.some(
          (ev) =>
            Math.abs(ev.s - p.s) < ev.l * 0.5 + 0.6 &&
            Math.abs(ev.x - p.x) < ev.w * 0.5 + 0.5 &&
            (ev.x - p.x) * p.d > 0,
        )
      ) {
        continue;
      }
      p.x += p.d * p.speed * dt;
      p.steps += dt * p.speed;
    }
  }

  function laneIsSafe(
    self: TrafficCar,
    dst: number,
    fwdBuffer: number,
    rearBuffer: number,
  ): boolean {
    const tx = laneX(dst);
    // Avoid overlapping cars in target lane (accounting for closing speed)
    const carBlocked = cars.some((a) => {
      if (a === self) return false;
      if (a.lane === 2 && !a.wrongWay) return false;
      const inTarget = a.lane === dst || a.to === dst || Math.abs(a.x - tx) < a.w * 0.5 + self.w * 0.5 + 0.45;
      if (!inTarget) return false;
      const dz = Math.abs(a.s - self.s) - (self.l + a.l) * 0.5;
      const rel = a.s > self.s ? Math.max(0, self.v - Math.max(0, a.v)) : Math.max(0, Math.max(0, a.v) - self.v);
      return dz < (a.s > self.s ? fwdBuffer : rearBuffer) + rel * 1.45;
    });
    if (carBlocked) return false;

    // Avoid cutting off the player bike
    const playerGap = Math.abs(state.s - self.s) - self.l * 0.5 - 1.1;
    const playerClose =
      state.s < self.s
        ? Math.max(0, state.v - self.v) * 1.8
        : Math.max(0, self.v - state.v) * 1.2;
    if (Math.abs(state.x - tx) < self.w * 0.5 + 1.05 && playerGap < 4.5 + playerClose) {
      return false;
    }

    // Avoid shifting straight into crossing pedestrians, cows, or road events
    if (peds.some((p) => !p.wait && Math.abs(p.s - self.s) < 6.5 && Math.abs(p.x - tx) < self.w * 0.5 + 1.0)) {
      return false;
    }
    if (
      cows.some((cow) => {
        if (cow.wait && Math.abs(cow.x) > roadWidth(cow.s) - 0.25) return false;
        const cw = cow.kind === 'dog' ? 0.55 : cow.kind === 'cart' ? 1.35 : 1.15;
        return Math.abs(cow.s - self.s) < 9 && Math.abs(cow.x - tx) < self.w * 0.5 + cw * 0.5 + 0.6;
      })
    ) {
      return false;
    }
    if (
      events.some(
        (ev) =>
          Math.abs(ev.s - self.s) < ev.l * 0.5 + self.l * 0.5 + 5.5 &&
          Math.abs(ev.x - tx) < (ev.w + self.w) * 0.5 + 0.65,
      )
    ) {
      return false;
    }
    return true;
  }

  function updateTraffic(dt: number): void {
    hornDelay -= dt;

    // Pass 1: Oncoming lane & wrong-way autos (moves toward decreasing s)
    const oncoming = cars.filter((c) => c.lane === 2 || c.wrongWay).sort((a, b) => a.s - b.s);
    for (const c of oncoming) {
      let cruiseV = highway ? 14.5 : c.wrongWay ? 5.8 : 8.2;
      let dist = 200;
      let leadPace = 0;

      const considerOncoming = (g: number, p = 0) => {
        if (g < dist) {
          dist = g;
          leadPace = p;
        }
      };

      // Player oncoming in our sub-lane
      if (state.s < c.s && overlapsLaterally(c.x, c.w, state.x, 0.82, 0.48)) {
        considerOncoming(c.s - state.s - c.l * 0.5 - 1.65, -state.v);
      }
      // Track oncoming cars that share our sub-lane
      for (const a of oncoming) {
        if (a !== c && c.s > a.s && overlapsLaterally(a.x, a.w, c.x, c.w, 0.48)) {
          considerOncoming(gapBetween(a, c), Math.abs(a.v));
        }
      }
      // Wrong-way autos MUST respect same-direction cars in lane 0/1 (no ghosting or head-on deadlock!)
      if (c.wrongWay) {
        for (const a of cars) {
          if (a === c || a.lane === 2 || a.wrongWay) continue;
          if (c.s > a.s && overlapsLaterally(a.x, a.w, c.x, c.w, 0.36)) {
            const g = Math.max(0, gapBetween(a, c));
            considerOncoming(g, 0);
            if (g < 14 && (!c.hornYield || c.hornYield <= 0)) {
              // Tuck smoothly toward left shoulder edge so oncoming & forward lanes untangle naturally
              c.hornTargetX = clamp(-roadWidth(c.s) + c.w * 0.5 + 0.32, -6.2, -3.95);
            }
          }
        }
      }
      // Pedestrians crossing oncoming side
      for (const p of peds) {
        if (c.s - c.l * 0.5 > p.s && !p.wait && overlapsLaterally(p.x, 0.6, c.x, c.w, 0.6)) {
          considerOncoming(c.s - p.s - c.l * 0.5 - 0.8, 0);
        }
      }
      // Kovai street cows, dogs & carts in oncoming path (ignore sidewalk-waiting animals)
      for (const cow of cows) {
        if (cow.wait && Math.abs(cow.x) > roadWidth(cow.s) - 0.25) continue;
        const cw = cow.kind === 'dog' ? 0.55 : cow.kind === 'cart' ? 1.35 : 1.15;
        if (c.s - c.l * 0.5 > cow.s && overlapsLaterally(cow.x, cw, c.x, c.w, 0.55)) {
          considerOncoming(c.s - cow.s - c.l * 0.5 - 1.0, 0);
        }
      }
      // Temple processions, roadwork & police barricades in oncoming lane (strict anti-clip)
      for (const ev of events) {
        const evFront = ev.s + ev.l * 0.5;
        const evBack = ev.s - ev.l * 0.5;
        if (overlapsLaterally(ev.x, ev.w, c.x, c.w, 0.42)) {
          if (c.s - c.l * 0.5 > evBack) {
            considerOncoming(Math.max(0, c.s - c.l * 0.5 - evFront - 1.25), 0);
          }
          // Safety nudge if an event somehow overlaps an oncoming vehicle
          if (c.s - c.l * 0.5 < evFront + 0.6 && c.s + c.l * 0.5 > evBack - 0.6) {
            c.s = evFront + c.l * 0.5 + 1.0;
            c.v = 0;
            c.brake = true;
          }
        }
      }

      const speedGoal = dist <= 1.9 ? 0 : clamp((dist - 1.9) * 1.1 + leadPace * 0.28, 0, cruiseV);
      const curSpeed = Math.max(0, -c.v);
      c.brake = speedGoal < curSpeed - 0.3 || curSpeed < 0.6;
      const accel = clamp((speedGoal - curSpeed) * 2.4, -10.5, 3.2);
      const nextSpeed = clamp(curSpeed + accel * dt, 0, cruiseV);
      const step = Math.min(nextSpeed * dt, Math.max(0, dist - 1.8));
      c.v = nextSpeed < 0.08 && dist < 2.2 ? 0 : -nextSpeed;
      c.s -= step;
      if (c.wrongWay) {
        if (c.hornYield && c.hornYield > 0) c.hornYield -= dt;
        if (c.hornTargetX !== undefined) {
          const safeLeft = clamp(c.hornTargetX, -roadWidth(c.s) + c.w * 0.5 + 0.28, 0.8);
          c.x += clamp(safeLeft - c.x, -dt * 2.1, dt * 2.1);
        }
      }
      c.turn = 0;
    }

    // Hard anti-pileup pass for oncoming lane (prevents stacked oncoming cars after braking for cows/peds)
    for (let i = 1; i < oncoming.length; i++) {
      const trail = oncoming[i];
      for (let j = i - 1; j >= 0; j--) {
        const lead = oncoming[j];
        if (!overlapsLaterally(trail.x, trail.w, lead.x, lead.w, 0.28)) continue;
        const minTrailBack = lead.s + lead.l * 0.5 + 1.5;
        const trailBack = trail.s - trail.l * 0.5;
        if (trailBack < minTrailBack) {
          trail.s = minTrailBack + trail.l * 0.5;
          trail.v = Math.max(trail.v, lead.v);
          trail.brake = true;
        }
      }
    }

    // Pass 2: Same-direction lanes (moves toward increasing s) — sort descending so leaders move first!
    const forward = cars.filter((c) => c.lane !== 2 && !c.wrongWay).sort((a, b) => b.s - a.s);
    for (const c of forward) {
      if (c.hornYield && c.hornYield > 0) c.hornYield = Math.max(0, c.hornYield - dt);

      // Rear-horn courtesy cue if player is stopped right ahead of a faster vehicle
      if (
        c.s < state.s &&
        state.s - c.s - c.l * 0.5 < 5.6 &&
        overlapsLaterally(c.x, c.w, state.x, 0.78, 0.35) &&
        state.started &&
        state.v < 3.25 &&
        hornDelay <= 0 &&
        c.goal > state.v + 1
      ) {
        onRearHorn(c.x - state.x);
        hornDelay = 3 + r() * 3;
      }

      // Accurate lateral-overlap scan for the closest forward vehicle ahead (never misses lane-changers!)
      const front = c.s + c.l * 0.5;
      let space = 200;
      let pace = 0;
      let blockedByObstacle = false;
      const avoid = (g: number, v = 0, isObstacle = false) => {
        if (g < space) {
          space = g;
          pace = v;
          blockedByObstacle = isObstacle;
        }
      };

      for (const a of cars) {
        if (a === c || a.lane === 2 || a.s <= c.s) continue;
        if (overlapsLaterally(a.x, a.w, c.x, c.w, 0.36)) {
          avoid(gapBetween(c, a), a.v, false);
        }
      }

      // Bus stops (TNSTC town buses & select taxis pull gently at stops on left lane)
      const n = upcomingSignal(front - 0.01);
      if (!highway && c.lane === 0 && (c.type === 1 || (c.type === 3 && c.id % 3 === 0))) {
        const stop = 118 + 192 * Math.ceil((front - 118) / 192);
        if (stop - front < 26 && c.served !== stop) {
          avoid(stop - front, 0, false);
          if (stop - front < 1.85 && c.v < 0.55) {
            c.dwell = (c.dwell || 0) + dt;
            if (c.dwell > (c.type === 1 ? 4.2 : 2.2)) {
              c.served = stop;
              c.dwell = 0;
            }
          }
        }
      }

      // Red traffic signals (only on routes with visible signal gantries)
      if (!noSignals && isSignalRed(n, trafficTime)) {
        avoid(signalAt(n) - front, 0, false);
      }

      // Crossing pedestrians
      for (const p of peds) {
        if (p.s > front - 0.2 && !p.wait && overlapsLaterally(p.x, 0.65, c.x, c.w, 0.72)) {
          avoid(p.s - front - 0.65, 0, true);
        }
      }

      // Kovai street cows, dogs & slow pushcarts (ignore animals still waiting on the sidewalk)
      for (const cow of cows) {
        if (cow.wait && Math.abs(cow.x) > roadWidth(cow.s) - 0.25) continue;
        const cw = cow.kind === 'dog' ? 0.55 : cow.kind === 'cart' ? 1.35 : 1.15;
        if (cow.s > front - 0.3 && overlapsLaterally(cow.x, cw, c.x, c.w, 0.5)) {
          avoid(cow.s - front - (cow.kind === 'cart' ? 1.35 : 0.95), cow.kind === 'cart' ? cow.speed : 0, true);
        }
      }

      // Temple festival processions & police barricades
      for (const ev of events) {
        const evBack = ev.s - ev.l * 0.5;
        if (ev.s + ev.l * 0.5 > front && overlapsLaterally(ev.x, ev.w, c.x, c.w, 0.42)) {
          avoid(evBack - front - 0.9, ev.kind === 'procession' ? 1.05 : 0, true);
        }
      }

      // Player motorcycle ahead — generous safe stopping cushion behind the bike!
      if (c.s + c.l * 0.5 < state.s + 0.5 && overlapsLaterally(c.x, c.w, state.x, 0.84, 0.58)) {
        avoid(state.s - front - 2.25, state.v, false);
      }

      // Smart lane-change decision (impatient autos/bikes weave, buses occasionally make sudden merges, all bypass obstacles!)
      const impatient = !highway && (c.type === 0 || c.type === 4) && c.id % 3 !== 0;
      const busMerge = !highway && c.type === 1 && space < 14 && pace < c.goal - 0.4 && c.id % 2 === 0;
      const wantsWeave = (c.type === 0 || c.type === 4) && space < (impatient ? 9.5 : 7.2) && pace < c.goal - 0.65;
      const wantsBypass = blockedByObstacle && space < 16 && c.type < 10;
      if (c.to == null && (wantsWeave || wantsBypass || busMerge) && trafficTime > (c.cool || 0)) {
        const dst = c.lane === 3 ? 1 : highway && c.lane === 1 && c.id % 2 ? 3 : 1 - c.lane;
        // On city roads never merge into oncoming lane 2!
        if (dst !== 2 && laneIsSafe(c, dst, busMerge ? 5.8 : 4.8, busMerge ? 4.2 : 3.4)) {
          c.to = dst;
          c.shift = 0;
          c.from = c.x;
          c.suddenMerge = busMerge;
        }
      }

      // Smooth acceleration / braking curve with clamped lead pace so wrong-way autos never cause jittery panic stops
      const wanderGoal = c.goal * (0.9 + 0.1 * Math.sin(trafficTime * 0.59 + c.t));
      const safePace = Math.max(0, pace);
      const safeGapSpeed = space <= 1.8 ? 0 : Math.max(0, (space - 1.8) * 1.05 + 0.42 * safePace);
      const target = Math.min(wanderGoal, safeGapSpeed);
      c.brake = target < c.v - 0.25 || c.v < 0.65;
      const dv = clamp((target - c.v) * 2.2, -11.5, 2.6) * dt;
      const nextV = clamp(c.v + dv, 0, c.goal * 1.08);
      c.v = nextV < 0.06 && target === 0 ? 0 : nextV;
      const move = Math.min(c.v * dt, Math.max(0, space - 1.65));
      c.s += move;

      // Active lane change with safety abort/hold if destination lane OR player bike suddenly occupies space
      if (c.to != null && c.from !== undefined) {
        const speedTurnScale = clamp(c.v / 3.2, 0, 1);
        const targetX = laneX(c.to);
        const carInWay = cars.some(
          (a) =>
            a !== c &&
            a.lane !== 2 &&
            Math.abs(a.x - targetX) < (a.w + c.w) * 0.5 + 0.35 &&
            Math.abs(a.s - c.s) < (a.l + c.l) * 0.5 + 2.4,
        );
        const playerInWay =
          Math.abs(state.x - targetX) < c.w * 0.5 + 1.05 &&
          Math.abs(state.s - c.s) < c.l * 0.5 + 3.2;
        const stillClear = (c.shift || 0) > 0.72 || (!carInWay && !playerInWay);
        if (stillClear) {
          c.shift = Math.min(1, (c.shift || 0) + dt / (impatient ? 1.32 : c.type === 4 ? 1.48 : 1.9));
          const t = clamp((c.shift - 0.14) / 0.86, 0, 1);
          const smoothT = t * t * (3 - 2 * t);
          c.x = c.from + (targetX - c.from) * smoothT;
          c.turn = (targetX > c.from ? -1 : 1) * Math.sin(t * Math.PI) * 0.24 * speedTurnScale;
          if (c.shift >= 1) {
            c.lane = c.to;
            c.to = null;
            c.turn = 0;
            c.cool = trafficTime + (impatient ? 3.0 : 5.2);
          }
        } else {
          // If blocked early in a merge, ease cleanly back into original lane instead of stalling half-merged!
          if ((c.shift || 0) < 0.35) {
            c.x += clamp(c.from - c.x, -dt * 1.8, dt * 1.8);
            if (Math.abs(c.x - c.from) < 0.08) {
              c.to = null;
              c.shift = 0;
              c.cool = trafficTime + 2.5;
            }
          }
          c.turn = (c.turn || 0) * Math.exp(-dt * 8);
        }
        continue;
      }

      // Smoothly yield toward hornTargetX while hornYield is active
      if (c.hornYield && c.hornYield > 0 && c.hornTargetX !== undefined) {
        c.x += clamp(c.hornTargetX - c.x, -dt * 2.1, dt * 2.1);
        c.turn = clamp((c.x - c.hornTargetX) * 0.18, -0.18, 0.18);
        continue;
      } else if (c.hornTargetX !== undefined) {
        c.hornTargetX = undefined;
      }
      // Gentle lane-center drift scaled by speed (stopped vehicles stay neatly straight)
      const moveFactor = clamp(c.v / 2.2, 0, 1);
      const offset =
        (0.14 * Math.sin(c.s * 0.12 + c.t) + 0.12 * Math.sin(trafficTime * 0.72 + c.t)) *
        (c.type === 4 ? 1.9 : c.type === 1 ? 0.32 : 0.85) *
        moveFactor;
      const next = laneX(c.lane) + offset;
      if (Math.abs(c.s - state.s) > c.l * 0.5 + 1.4 || Math.abs(next - state.x) > c.w * 0.5 + 0.65) {
        c.x += clamp(next - c.x, -dt * 0.42 * moveFactor, dt * 0.42 * moveFactor);
      }
      c.turn = (c.turn || 0) * Math.exp(-dt * 10);
    }

    // Hard anti-pileup separation pass: check ALL overlapping leaders ahead (never break early on straddling cars!)
    for (let i = 1; i < forward.length; i++) {
      const trail = forward[i];
      for (let j = i - 1; j >= 0; j--) {
        const lead = forward[j];
        if (!overlapsLaterally(trail.x, trail.w, lead.x, lead.w, 0.28)) continue;
        const minFront = lead.s - lead.l * 0.5 - 1.45;
        const trailFront = trail.s + trail.l * 0.5;
        if (trailFront > minFront) {
          trail.s = minFront - trail.l * 0.5;
          trail.v = Math.min(trail.v, lead.v);
          trail.brake = true;
        }
      }
    }
  }

  function applyDamage(amount: number): void {
    if (amount <= 0 || state.failure) return;
    state.damage = clamp(state.damage + amount, 0, 100);
    if (state.damage >= 100) {
      state.damage = 100;
      state.v = 0;
      state.cruise = false;
      state.slowMo = 0.5;
      state.failure = 'Bike totalled! (100% damage)';
      onMessage('Bike totalled! 100% damage — Game Over', 2.8);
      return;
    }
    if (!warnedDamage80 && state.damage >= 80) {
      warnedDamage80 = true;
      onMessage('Critical damage! Reach petrol bunk now', 2.4);
    } else if (!warnedDamage50 && state.damage >= 50) {
      warnedDamage50 = true;
      onMessage('Bike damage 50%! Repair at petrol bunk', 2.4);
    }
  }

  function registerCrash(obj: { touch?: boolean; x: number }, isPed: boolean, targetType?: number): void {
    if (!obj.touch && trafficTime - lastHit > 0.85) {
      lastHit = trafficTime;
      state.hit = 1;
      const impactSpeed = state.v;
      state.stress = clamp(state.stress + (isPed ? 14 : 6 + Math.min(4, impactSpeed * 0.4)), 0, 100);
      if (!isPed) {
        applyDamage(6 + Math.round(Math.min(10, impactSpeed * 0.75)));
        if (!state.failure && impactSpeed > 6.5) state.slowMo = 0.65;
      } else {
        state.slowMo = 0.85;
      }
      if (isPed) state.people++;
      else state.contacts++;
      onTouch(isPed, obj.x - state.x, targetType);
      lock = isPed ? 2.7 : 0.52;
    }
    obj.touch = true;
    state.v = 0;
  }

  function update(dt: number, music = false): void {
    if (!state.mission && wet !== (state.weather === 'rain')) {
      wet = state.weather === 'rain';
      rainStart = state.time;
      spacing = wet ? 1 / 0.9 : 1;
    }

    const b = state;
    const cc = b.cc;
    if (b.failure) {
      updatePeds(dt);
      return;
    }
    if (b.damage >= 100) {
      b.damage = 100;
      b.v = 0;
      b.cruise = false;
      b.failure = 'Bike totalled! (100% damage)';
      return;
    }
    if (b.endless) {
      const tier = Math.min(6, Math.floor(b.s / 500));
      if (tier !== (b.rushTier || 0)) {
        b.rushTier = tier;
        spacing = (wet ? 1 / 0.9 : 1) * Math.max(0.68, 1 - tier * 0.055);
        onMessage(`Rush wave ${tier + 1} · Traffic building!`, 1.8);
      }
      if (b.people) {
        b.failure = 'Pedestrian collision';
        return;
      }
    }
    if (b.daily && b.contacts > b.daily.maxContacts) {
      b.failure = 'Too many bumps for Daily Challenge';
      return;
    }

    b.music = music;
    trafficTime += dt;
    if ((popTime -= dt) <= 0) {
      popTime = 0.32;
      replenish();
    }
    updatePeds(dt);
    updateTraffic(dt);

    if (keys.Up || b.cruise) b.started = true;
    if (b.started && !b.coffeeTime && !b.coffeeMenuOpen && !b.refuelMenuOpen && !b.refuelTime) b.time += dt;
    b.rainAmount = wet ? clamp((85 + rainStart - b.time) / 15, 0, 1) : 0;

    if (b.refuelMenuOpen || b.coffeeMenuOpen) {
      b.worldTime = trafficTime;
      b.v = 0;
      b.gear = 0;
      b.rpm = 1350;
      b.airY = 0;
      b.airVel = 0;
      b.wheelie = 0;
      b.wheelieActive = false;
      b.brake = true;
      b.throttle = false;
      b.cruise = false;
      b.hit = 0;
      b.steer = 0;
      b.lean = 0;
      b.feet = [1, 1];
      b.pitch = 0;
      b.bounce = 0;
      b.coffeeCue = '';
      b.refuelCue = '';
      return;
    }

    if (b.refuelTime) {
      b.refuelTime += dt;
      b.worldTime = trafficTime;
      b.v = 0;
      b.gear = 0;
      b.rpm = 1350;
      b.airY = 0;
      b.airVel = 0;
      b.wheelie = 0;
      b.wheelieActive = false;
      b.brake = true;
      b.throttle = false;
      b.hit = 0;
      b.steer = 0;
      b.lean = 0;
      b.feet = [1, 1];
      b.pitch = 0;
      b.bounce = 0;
      const u = clamp(b.refuelTime / 1.8, 0, 1);
      const ease = u * u * (3 - 2 * u);
      b.fuel = b.refuelStart + (b.refuelTarget - b.refuelStart) * ease;
      b.refuelCue = `Filling petrol · ${Math.round(b.fuel)}%`;
      if (b.refuelTime >= 1.8) {
        b.fuel = clamp(b.refuelTarget, 0, 100);
        b.refuelTime = 0;
        b.refuelCue = '';
        if (b.fuel > 25) b.lowFuelWarned = false;
        onMessage(b.fuel >= 99.5 ? 'Tank full · Safe ride!' : `Refuelled to ${Math.round(b.fuel)}% · Ride on!`, 1.9);
      }
      return;
    }

    if (b.coffeeTime) {
      const t = b.coffeeTime;
      b.coffeeTime += dt;
      b.worldTime = trafficTime;
      b.v = 0;
      b.gear = 0;
      b.rpm = 1350;
      b.airY = 0;
      b.airVel = 0;
      b.wheelie = 0;
      b.wheelieActive = false;
      b.brake = true;
      b.throttle = false;
      b.hit = 0;
      b.steer = 0;
      b.lean = 0;
      b.feet = [1, 1];
      b.pitch = 0;
      b.bounce = 0;
      const dName = b.coffeeDrink?.name ?? 'Filter Coffee';
      b.coffeeCue =
        b.coffeeTime < 1.15
          ? `Serving ${dName}`
          : b.coffeeTime < 3.45
          ? `Drinking ${dName} · −${b.coffeeDrink?.relief ?? 25}% stress`
          : 'Back on the bike';
      if (t < 1.85 && b.coffeeTime >= 1.85) {
        b.sip = true;
        const relief = b.coffeeDrink?.relief ?? 25;
        b.stress = Math.max(0, b.stress - relief);
        if (b.coffeeDrink?.tuneUp) {
          b.damage = Math.max(0, b.damage - b.coffeeDrink.tuneUp);
          warnedDamage50 = b.damage >= 50;
          warnedDamage80 = b.damage >= 80;
        }
      }
      if (b.coffeeTime >= 4.6) {
        b.coffeeTime = 0;
        b.coffeeCue = '';
        const tune = Boolean(b.coffeeDrink?.tuneUp);
        b.coffeeDrink = null;
        onMessage(tune ? `${dName} done · Light tune-up complete` : `${dName} complete · Ride refreshed!`, 1.8);
      }
      return;
    }

    if (keys.Down || keys.Up) b.cruise = false;
    b.hit = Math.max(0, b.hit - dt * 2.1);
    lock = Math.max(0, lock - dt);

    const n = upcomingSignal(b.s);
    const dist = signalAt(n) - b.s;
    const redNow = !noSignals && isSignalRed(n, trafficTime);

    let space = redNow ? dist : 200;
    let lead = 0;
    let near = 0;
    for (const c of cars) {
      if (c.lane === 2) continue;
      const gap = c.s - b.s - c.l / 2 - 1;
      const dx = Math.abs(c.x - b.x) - c.w / 2;
      if (gap > -1 && gap < space && dx < 0.74) {
        space = gap;
        lead = c.v;
      }
      if (gap < 2 && gap > -c.l - 1.8 && dx < 0.98) near++;
    }
    for (const p of peds) {
      if (
        !p.wait &&
        p.s > b.s - 0.7 &&
        p.s - b.s - 1.5 < space &&
        Math.abs(p.x - b.x) < 2.5 &&
        (p.x - b.x) * p.d < 0.95
      ) {
        space = p.s - b.s - 1.5;
        lead = 0;
      }
    }
    if (b.stop != null && b.mission && b.stop >= b.s - b.mission.radius && space > b.stop - b.s) {
      space = b.stop - b.s;
      lead = 0;
    }
    if (!highway && b.x > 1.95) b.cruise = false;

    const cruiseTarget = clamp(0.65 * lead + (space - 1.15) * 0.85, 0, b.exit ? 10 : highway ? 16 : 7.4);
    const hasFuel = b.fuel > 0.05 || Boolean(b.cleanRun);
    const throttle = (b.cruise ? b.v < cruiseTarget - 0.1 : keys.Up) && hasFuel;
    b.brake = keys.Down || (b.cruise && b.v > cruiseTarget + 0.15) || lock > 0;

    // Fuel consumption scaled by CC, throttle & idling (balanced for long comfortable city rides)
    if (b.started && !b.cleanRun) {
      const burnRate =
        cc === 100
          ? 0.015
          : cc === 125
          ? 0.013
          : cc === 'auto'
          ? 0.018
          : cc === 'pajero'
          ? 0.022
          : cc === 250
          ? 0.017
          : cc === 350
          ? 0.019
          : 0.017;
      const distStep = Math.max(0, b.v * dt);
      const idleBurn = b.v <= 0.2 ? 0.02 * dt : 0;
      b.fuel = clamp(b.fuel - distStep * burnRate * (throttle ? 1.25 : 0.5) - idleBurn, 0, 100);
      if (b.fuel <= 18 && !b.lowFuelWarned) {
        b.lowFuelWarned = true;
        onMessage('Low fuel! Pull into next petrol bunk', 2.4);
      }
      if (b.fuel <= 0 && b.v < 0.15) {
        b.failure = 'Out of fuel!';
        return;
      }
    }

    const up = b.upgrades;
    const brakeBoost = 1 + up.brakes * 0.09;
    const tyreGrip = 1 + up.tyres * 0.08;
    const engineBoost = 1 + up.engine * 0.05;
    const vmaxBoost = 1 + up.engine * 0.025;

    // Horn pulse & cooldown timers
    b.hornPulse = Math.max(0, b.hornPulse - dt * 1.9);
    b.hornCooldown = Math.max(0, b.hornCooldown - dt);

    const isAuto = cc === 'auto';
    const isPajero = cc === 'pajero';
    const isFourWheeler = isAuto || isPajero;
    // Wheelie boost mechanic (hold E / Shift / WHEELIE button while moving forward; disabled on Auto/Pajero)
    const canWheelie = !isFourWheeler && Boolean(keys.wheelie) && hasFuel && !b.brake && b.v > 4.2 && b.airY <= 0.06 && b.wheelieEnergy > (b.wheelieActive ? 2 : 12);
    b.wheelieActive = canWheelie;
    const wheelieTarget = canWheelie ? 1 : 0;
    b.wheelie += (wheelieTarget - b.wheelie) * (1 - Math.exp(-dt * (canWheelie ? 7.5 : 9.5)));
    if (canWheelie) {
      b.wheelieEnergy = Math.max(0, b.wheelieEnergy - dt * 28);
      if (b.v > 12) b.stress = clamp(b.stress + dt * 2.2, 0, 100);
    } else {
      b.wheelieEnergy = Math.min(100, b.wheelieEnergy + dt * (b.v > 2 ? 15 : 8));
    }

    const canReverse =
      keys.Down && !keys.Up && !b.cruise && lock <= 0 && b.airY <= 0.06 && !b.refuelMenuOpen && !b.coffeeMenuOpen && !b.refuelTime && !b.coffeeTime;
    if (canReverse && b.v <= 0.15) {
      reverseHold = Math.min(1, reverseHold + dt);
    } else if (!keys.Down || keys.Up || b.v > 0.25 || lock > 0 || b.airY > 0.06) {
      reverseHold = 0;
    }
    const wantReverse = canReverse && reverseHold >= 0.14 && b.s > 0.05;
    const isReversing = b.v < -0.04 || wantReverse;

    const baseVmax =
      cc === 100
        ? 21.1
        : cc === 125
        ? 17.8
        : cc === 'auto'
        ? 18.4
        : cc === 'pajero'
        ? 25.0
        : cc === 250
        ? 23
        : cc === 350
        ? 21.6
        : 23.6;
    const baseAcc =
      cc === 100
        ? 5.45
        : cc === 125
        ? 4.35
        : cc === 'auto'
        ? 4.25
        : cc === 'pajero'
        ? 5.85
        : cc === 250
        ? 5.55
        : cc === 350
        ? 6.25
        : 6.0;
    const wheelieSpeedMul = 1 + b.wheelie * 0.18;
    const wheelieAccMul = 1 + b.wheelie * 0.36;
    const vmax = baseVmax * vmaxBoost * wheelieSpeedMul;
    const acc = baseAcc * engineBoost * wheelieAccMul;
    const maxRev = -3.6;
    const effectiveThrottle = throttle || canWheelie;
    const a = wantReverse
      ? -5.6
      : b.v < 0 && !effectiveThrottle
      ? 6.4 // smooth rolling stop when releasing S in reverse
      : b.v < 0 && effectiveThrottle
      ? acc * 1.15 // crisp forward pickup from reverse
      : b.brake
      ? -(wet ? 6.05 * Math.min(1.22, 1 + up.tyres * 0.06) : 8.7) * (cc === 350 || cc === 500 ? 0.94 : 1) * brakeBoost
      : effectiveThrottle
      ? acc * (wet ? 0.9 : 1) * (1 - (Math.max(0, b.v) / vmax) ** 1.45)
      : -0.86 - 0.087 * b.v;

    if (lock > 0) {
      b.v = 0;
    } else if (wantReverse) {
      b.v = clamp(b.v + dt * a, maxRev, vmax);
    } else if (b.v < 0) {
      const nextV = b.v + dt * a;
      b.v = effectiveThrottle ? clamp(nextV, maxRev, vmax) : Math.min(0, nextV);
    } else {
      b.v = clamp(b.v + dt * (b.cruise ? clamp(a, -6, 2.75) : a), 0, vmax);
    }
    if (b.cruise) b.v = Math.min(b.v, Math.max(0, (space - 0.9) / Math.max(dt, 0.001)));

    const dir = clamp((Number(keys.Right) - Number(keys.Left)) || keys.wheel || keys.tilt || 0, -1, 1);
    const steerRate =
      cc === 100
        ? 11.4
        : cc === 125
        ? 12.2
        : cc === 'auto'
        ? 8.2
        : cc === 'pajero'
        ? 7.4
        : cc === 250
        ? 9
        : cc === 350
        ? 7
        : 6.6;
    b.steer += (dir - b.steer) * (1 - Math.exp(-dt * steerRate * (0.94 + up.tyres * 0.05)));
    const old = b.s;
    const oldX = b.x;
    const agility =
      (cc === 100
        ? 1.12
        : cc === 125
        ? 1.16
        : cc === 'auto'
        ? 0.86
        : cc === 'pajero'
        ? 0.82
        : cc === 250
        ? 1
        : cc === 350
        ? 0.89
        : 0.85) * (b.wheelieActive ? 0.88 : 1);
    const speedMag = Math.abs(b.v);
    const vx =
      b.steer *
      (wet ? 0.89 * Math.min(1.12, 1 + up.tyres * 0.035) : 1) *
      Math.min(4.8 * (0.96 + up.tyres * 0.04), 0.58 + speedMag * 0.51) *
      agility *
      (0.96 + tyreGrip * 0.04) *
      (isReversing ? 0.65 : 1);

    const bend = ((roadYaw(b.s + 3) - roadYaw(b.s - 3)) * b.v * b.v) / 61;
    const leanTarget = isPajero
      ? clamp(-vx * 0.016 + (b.v >= 0 ? bend * 0.22 : 0), -0.09, 0.09)
      : isAuto
      ? clamp(-vx * 0.024 + (b.v >= 0 ? bend * 0.28 : 0), -0.14, 0.14)
      : clamp(-vx * 0.093 + (b.v >= 0 ? bend : 0), -0.54, 0.54);
    b.lean += (leanTarget - b.lean) * (1 - Math.exp(-dt * 6));
    b.pitch += ((b.v > 0.2 ? a * 0.006 : b.v < -0.1 ? 0.014 : 0) - b.pitch) * (1 - Math.exp(-dt * 10));
    b.s = Math.max(0, b.s + b.v * dt);
    if (b.s <= 0 && b.v < 0) b.v = 0;
    // Block backing up straight through vehicles, peds, animals, carts or road events (no unfair reverse damage)
    if (b.v < 0) {
      let minRevS = 0;
      for (const c of cars) {
        if (c.s < old && Math.abs(c.x - b.x) < c.w * 0.5 + 0.42) {
          minRevS = Math.max(minRevS, c.s + c.l * 0.5 + 1.02);
        }
      }
      for (const cow of cows) {
        const hitZ = cow.kind === 'dog' ? 0.96 : cow.kind === 'cart' ? 1.56 : 1.36;
        const hitX = cow.kind === 'dog' ? 0.62 : cow.kind === 'cart' ? 0.94 : 0.86;
        if (cow.s < old && Math.abs(cow.x - b.x) < hitX) {
          minRevS = Math.max(minRevS, cow.s + hitZ + 0.06);
        }
      }
      for (const ev of events) {
        if (ev.s < old && Math.abs(ev.x - b.x) < ev.w * 0.5 + 0.4) {
          minRevS = Math.max(minRevS, ev.s + ev.l * 0.5 + 0.96);
        }
      }
      for (const p of peds) {
        if (!p.wait && p.fall < 0 && !p.recovered && p.s < old && Math.abs(p.x - b.x) < 0.65) {
          minRevS = Math.max(minRevS, p.s + 1.16);
        }
      }
      if (b.s < minRevS) {
        b.s = minRevS;
        b.v = 0;
      }
    }
    const roadMargin = isPajero ? 0.94 : isAuto ? 0.68 : 0.48;
    b.x = b.exit
      ? clamp(b.x + vx * dt, -10.45, -7.95)
      : clamp(
          b.x + vx * dt,
          highway ? -6.48 + (isPajero ? 0.44 : 0) - (b.free ? 3.95 * ramp(old) : 0) : -leftEdgeAt(b.s) + roadMargin,
          highway ? 6.48 - (isPajero ? 0.44 : 0) : roadWidth(b.s) - roadMargin,
        );

    // Update combo decay timers
    b.comboFlash = Math.max(0, b.comboFlash - dt * 1.6);
    b.splashPulse = Math.max(0, b.splashPulse - dt * 2.5);
    if (b.nearMissTimer > 0) {
      b.nearMissTimer = Math.max(0, b.nearMissTimer - dt);
      if (b.nearMissTimer === 0) b.nearMissCombo = 0;
    }

    const halfW = isPajero ? 0.92 : isAuto ? 0.68 : 0.39;
    const halfL = isPajero ? 2.18 : isAuto ? 1.24 : 0.96;
    for (const c of cars) {
      const dx = Math.abs(c.x - b.x) - c.w / 2 - halfW;
      const dz = Math.abs(c.s - b.s) - c.l / 2 - halfL;
      if (dx > 0.12 || dz > 0.4) c.touch = false;

      // Near-miss overtake detection!
      if (
        !c.nearMissed &&
        !c.touch &&
        b.started &&
        b.v >= 5.2 &&
        Math.abs(b.v - c.v) >= 2.1 &&
        dx >= 0.01 &&
        dx < 0.72 &&
        Math.abs(c.s - b.s) < c.l * 0.5 + 0.75
      ) {
        c.nearMissed = true;
        b.nearMissCombo++;
        b.nearMissTimer = 3.8;
        b.nearMissCount++;
        b.nearMissBest = Math.max(b.nearMissBest, b.nearMissCombo);
        b.wheelieEnergy = Math.min(100, b.wheelieEnergy + 14);
        b.comboFlash = 1;
        const bonus = 40 + Math.min(6, b.nearMissCombo - 1) * 20;
        if (!b.cleanRun) b.nearMissBonus += bonus;
        b.stress = Math.max(0, b.stress - 3.2);
        onMessage(
          !b.cleanRun
            ? `Near miss ×${b.nearMissCombo} · +₹${bonus}`
            : `Clean weave ×${b.nearMissCombo}`,
          1.35,
        );
      }

      if (dx >= 0 || dz >= 0) continue;
      // Trailing same-direction vehicles must never rear-end/damage the player bike — separate cleanly behind!
      if (c.lane !== 2 && !c.wrongWay && c.s + c.l * 0.5 < b.s + 0.15) {
        c.s = Math.min(c.s, b.s - c.l * 0.5 - 1.35);
        c.v = Math.min(c.v, Math.max(0, b.v * 0.5));
        c.brake = true;
        continue;
      }
      if (old <= c.s - c.l * 0.5 - (halfL - 0.02)) {
        b.s = Math.min(b.s, c.s - c.l * 0.5 - halfL);
        registerCrash(c, false, c.type);
      } else if (Math.abs(oldX - c.x) >= c.w / 2 + (halfW - 0.01) || c.s >= b.s - 0.2) {
        b.x = c.x + Math.sign(oldX - c.x || 1) * (c.w * 0.5 + halfW + 0.008);
        if (!c.touch) registerCrash(c, false, c.type);
      }
    }

    for (const p of peds) {
      if (p.fall >= 0 || p.wait || p.recovered || b.v < 0.1) continue;
      if (Math.abs(p.s - b.s) < 1.14 && Math.abs(p.x - b.x) < 0.63) {
        registerCrash(p, true);
        p.fall = 0;
        b.s = Math.min(b.s, p.s - 1.22);
      }
    }

    // Update & collide with Kovai street cows, stray dogs & slow wooden pushcarts
    for (const cow of cows) {
      const distAhead = cow.s - b.s;
      const isDog = cow.kind === 'dog';
      const isCart = cow.kind === 'cart';
      if (isCart) {
        // Pushcart yields smoothly to red lights, vehicles, events & crossing pedestrians ahead
        const cartFront = cow.s + 0.98;
        const nextSig = upcomingSignal(cartFront - 0.01);
        const redAhead = !noSignals && isSignalRed(nextSig, trafficTime) && signalAt(nextSig) - cartFront > -0.5 && signalAt(nextSig) - cartFront < 2.2;
        const carAhead = cars.some(
          (c) => c.s - c.l * 0.5 > cartFront - 0.3 && c.s - c.l * 0.5 < cartFront + 2.4 && Math.abs(c.x - cow.x) < c.w * 0.5 + 0.85,
        );
        const evAhead = events.some(
          (ev) => ev.s - ev.l * 0.5 > cartFront - 0.3 && ev.s - ev.l * 0.5 < cartFront + 2.6 && Math.abs(ev.x - cow.x) < ev.w * 0.5 + 0.9,
        );
        const pedAhead = peds.some(
          (p) => !p.wait && !p.recovered && p.fall < 0 && p.s > cartFront - 0.2 && p.s < cartFront + 1.8 && Math.abs(p.x - cow.x) < 1.15,
        );
        const otherCowAhead = cows.some(
          (other) => other !== cow && other.s > cartFront - 0.3 && other.s < cartFront + 2.3 && Math.abs(other.x - cow.x) < 1.5,
        );
        const blocked = redAhead || carAhead || evAhead || pedAhead || otherCowAhead;
        if (!blocked) {
          cow.s += cow.speed * dt;
          cow.steps += dt * cow.speed * 1.4;
        }
        if (cow.hornTargetX !== undefined) {
          cow.x += clamp(cow.hornTargetX - cow.x, -dt * 1.4, dt * 1.4);
        }
      } else {
        const hitCarWait = (gapX: number) =>
          cars.some(
            (c) =>
              Math.abs(c.v) > 1.2 &&
              Math.abs(c.s - cow.s) < c.l * 0.5 + 0.55 &&
              Math.abs(c.x - cow.x) < c.w * 0.5 + gapX &&
              (c.x - cow.x) * cow.d > 0,
          );
        const evBlock = events.some(
          (ev) =>
            Math.abs(ev.s - cow.s) < ev.l * 0.5 + 0.7 &&
            Math.abs(ev.x - cow.x) < ev.w * 0.5 + 0.65 &&
            (ev.x - cow.x) * cow.d > 0,
        );
        if (cow.wait && distAhead < (isDog ? 42 : 34) && distAhead > -4) {
          // Only step off the curb when traffic isn't immediately sweeping past
          if (!hitCarWait(3.1) && !(Math.abs(distAhead) < 3.6 && Math.abs(b.x - cow.x) < 2.8)) {
            cow.wait = false;
          }
        }
        if (!cow.wait) {
          const animalBlocked = !cow.belled && (hitCarWait(isDog ? 0.65 : 0.95) || evBlock);
          if (!animalBlocked) {
            cow.x += cow.d * cow.speed * dt;
            cow.steps += dt * cow.speed * (isDog ? 3.8 : 2.2);
          }
        }
      }
      // Ring the brass cow bell only for actual cows (never stray dogs or pushcarts)
      if (!cow.belled && !isDog && !isCart && Math.abs(distAhead) < 11 && b.v > 2) {
        cow.belled = true;
        b.cowBell = true;
      }
      const hitZ = isDog ? 0.95 : isCart ? 1.52 : 1.32;
      const hitX = isDog ? 0.62 : isCart ? 0.92 : 0.85;
      if (!cow.touch && Math.abs(cow.s - b.s) < hitZ && Math.abs(cow.x - b.x) < hitX && b.airY < 0.72) {
        const brushingSide = Math.abs(oldX - cow.x) >= hitX - 0.16 && Math.abs(cow.s - b.s) < hitZ - 0.18;
        registerCrash(cow, false, -1);
        if (brushingSide) {
          b.x = cow.x + Math.sign(oldX - cow.x || 1) * (hitX + 0.08);
        } else {
          b.s = Math.min(b.s, cow.s - hitZ - 0.08);
        }
        onMessage(
          isDog
            ? 'Aiyo naai! Honk (H) to shoo dogs'
            : isCart
            ? 'Fruit cart! Keep clear or honk (H)'
            : 'Aiyo maadu! Honk (H) to clear cows',
          2.2,
        );
      }
    }

    // Dynamic road events (temple festival procession, police barricade & monsoon roadwork)
    for (const ev of events) {
      if (ev.kind === 'procession') {
        const procFront = ev.s + ev.l * 0.5;
        const nextSig = upcomingSignal(procFront - 0.01);
        const redAhead = !noSignals && isSignalRed(nextSig, trafficTime) && signalAt(nextSig) - procFront > -0.4 && signalAt(nextSig) - procFront < 2.8;
        const carAhead = cars.some(
          (c) => c.s - c.l * 0.5 > procFront - 0.6 && c.s - c.l * 0.5 < procFront + 3.0 && Math.abs(c.x - ev.x) < (c.w + ev.w) * 0.5 + 0.6,
        );
        const bikeAhead = b.s > procFront - 0.4 && b.s < procFront + 2.8 && Math.abs(b.x - ev.x) < ev.w * 0.5 + 0.9;
        const pedAhead = peds.some(
          (p) => !p.wait && p.fall < 0 && p.s > procFront - 0.3 && p.s < procFront + 2.2 && Math.abs(p.x - ev.x) < ev.w * 0.5 + 0.8,
        );
        const cowAhead = cows.some(
          (cow) => cow.s > procFront - 0.5 && cow.s < procFront + 2.8 && Math.abs(cow.x - ev.x) < ev.w * 0.5 + 1.0,
        );
        if (!redAhead && !carAhead && !bikeAhead && !pedAhead && !cowAhead) {
          ev.s += 1.05 * dt;
        }
      }
      const dx = Math.abs(ev.x - b.x) - ev.w * 0.5 - 0.36;
      const dz = Math.abs(ev.s - b.s) - ev.l * 0.5 - 0.88;
      if (dx < 0 && dz < 0 && !ev.touch && b.airY < 0.95) {
        registerCrash(ev, false, ev.kind === 'procession' ? -2 : -3);
        onMessage(
          ev.kind === 'procession'
            ? 'Temple procession · Ease past on right'
            : ev.kind === 'roadwork'
            ? 'Monsoon roadwork · Take outer lane!'
            : 'Police barricade · Keep clear lane',
          2.0,
        );
      }
    }

    // Speed breakers: smooth dip at low speed, exhilarating jump physics + landing dip at high speed!
    for (const br of breakers) {
      if (!br.hit && old <= br.s && b.s >= br.s) {
        br.hit = true;
        const kmhBr = b.v * 3.6;
        if (kmhBr > 27) {
          const boost = b.wheelieActive ? 1.38 : 1;
          b.airVel = Math.min(7.8, (2.4 + (kmhBr - 27) * 0.085) * boost);
          b.airY = Math.max(b.airY, 0.06);
          b.bumpSound = 0.8;
          b.wheelieEnergy = Math.min(100, b.wheelieEnergy + 18);
          if (!b.cleanRun) b.nearMissBonus += b.wheelieActive ? 100 : 40;
          onMessage(
            b.wheelieActive
              ? 'Mega wheelie jump! +₹100'
              : `Air time! +₹40`,
            1.4,
          );
        } else if (kmhBr > 8) {
          spring = Math.min(1.15, kmhBr * 0.036);
          b.bumpSound = spring * 0.7;
        }
      }
    }
    if (b.airY > 0 || b.airVel > 0) {
      b.airY += b.airVel * dt;
      b.airVel -= 19.5 * dt;
      if (b.airY <= 0) {
        const impact = Math.abs(b.airVel);
        b.airY = 0;
        b.airVel = 0;
        // Plush suspension dip on landing
        spring = -Math.min(2.2, impact * 0.34);
        b.bumpSound = Math.min(1.4, impact * 0.22);
      }
    }

    // Monsoon water puddles & flooded potholes (spray slowdown + gentle pull)
    for (const pd of puddles) {
      if (
        !pd.splashed &&
        Math.abs(pd.s - b.s) < pd.l * 0.45 &&
        Math.abs(pd.x - b.x) < pd.w * 0.48 &&
        b.v > 6.5 &&
        b.airY < 0.25
      ) {
        pd.splashed = true;
        b.splashPulse = 1;
        if (pd.flooded) {
          b.v *= 0.86 + up.tyres * 0.02;
          spring = Math.min(1.65, b.v * 0.14);
          b.bumpSound = spring * 0.85;
          b.steer = clamp(b.steer + (r() - 0.5) * 0.22, -1, 1);
          onMessage('Flooded pothole! Grip low', 1.4);
        } else {
          b.v *= 0.92 + up.tyres * 0.015;
          b.steer = clamp(b.steer + (r() - 0.5) * 0.14, -1, 1);
        }
      }
    }

    // Helper to trigger police chase
    const triggerPolice = (reason: string, fineAmt: number) => {
      if (b.cleanRun) return;
      b.policeChase = 9.5;
      b.policeWarn = reason;
      b.policeS = b.s - 19;
      b.policeX = clamp(b.x + 1.2, -4.8, 4.1);
      b.policeAlert = true;
      safeHold = 0;
      if (b.free && fineAmt > 0) b.fines += fineAmt;
    };

    // Speed trap cameras
    for (const tr of traps) {
      if (!tr.triggered && old <= tr.s && b.s > tr.s) {
        tr.triggered = true;
        const kmh = b.v * 3.6;
        if (kmh > tr.limitKmh) {
          b.stress = clamp(b.stress + 5, 0, 100);
          b.policeStops++;
          triggerPolice('SPEED TRAP', 120);
          onMessage(
            b.free
              ? `Speed trap ${Math.round(kmh)} km/h (limit ${tr.limitKmh}) · −₹120`
              : `Speed trap ${Math.round(kmh)} km/h`,
            2.4,
          );
        } else {
          onMessage(`Speed check clear · ${Math.round(kmh)} km/h`, 1.4);
        }
      }
    }

    if (old <= signalAt(n) && b.s > signalAt(n) && redNow) {
      b.stress = clamp(b.stress + 6, 0, 100);
      b.reds++;
      if (b.free) b.fines += 100;
      triggerPolice('RED LIGHT CHASE', 0);
      onMessage(b.free ? 'Red light · −₹100 · Police trailing!' : 'Red light crossed · Police trailing!', 2.2);
    }

    // Update active police patrol chase
    if (b.policeChase > 0) {
      b.policeChase = Math.max(0, b.policeChase - dt);
      const targetS = b.s - 11.5;
      b.policeS += clamp((targetS - b.policeS) * 1.4, -2, b.v * 1.05 + 3.2) * dt;
      b.policeX += (b.x - b.policeX) * (1 - Math.exp(-dt * 2.5));
      const safeLimit = highway ? 17.5 : 11.8;
      if (b.v <= safeLimit) {
        safeHold += dt;
        if (safeHold > 2.2) {
          b.policeChase = 0;
          b.policeWarn = '';
          onMessage('Warning issued · Keep it steady', 1.8);
        }
      } else {
        safeHold = Math.max(0, safeHold - dt * 0.6);
      }
      if (b.policeChase === 0 && b.policeWarn) {
        b.policeWarn = '';
        onMessage('Patrol cleared · Ride safe', 1.6);
      }
    }

    if (b.s > old) b.s = Math.max(old, b.s);
    b.tripDistance += Math.max(0, b.s - old);
    // Generous earnings on ALL rides (₹250 per km + near-miss, jump & horn bonuses!)
    if (!b.cleanRun) b.earnings = Math.floor(b.tripDistance / 4) + b.nearMissBonus;

    // Realistic foot-balance physics:
    // - Fast riding (> 14 km/h): both feet tucked up on pegs/floorboard
    // - Slowing down (rolling slow / braking down): ONE balancing foot drops down (matches turn side)
    // - Stopped at signal or braked near halt: BOTH feet planted firmly on the asphalt
    const kmh = Math.abs(b.v) * 3.6;
    const brakingSlow = b.brake && kmh < 16;
    const stopped = isReversing || kmh < 2.2 || (b.brake && kmh < 4.8);
    const balancing = !stopped && (kmh < 11.5 || brakingSlow);
    const leanRight = b.steer > 0.12 || b.lean < -0.025;
    const targetL = stopped ? 1 : balancing && !leanRight ? 0.96 : 0;
    const targetR = stopped ? 1 : balancing && leanRight ? 0.96 : 0;
    const rateL = targetL > b.feet[0] ? 10 : 7.5;
    const rateR = targetR > b.feet[1] ? 10 : 7.5;
    b.feet[0] += (targetL - b.feet[0]) * (1 - Math.exp(-dt * rateL));
    b.feet[1] += (targetR - b.feet[1]) * (1 - Math.exp(-dt * rateR));

    if (highway && b.free) {
      const exit = upcomingExit(old);
      if (exit && local(old) <= exit.at && local(old) + b.s - old >= exit.at && b.x < -6.92) {
        b.exit = exit;
        b.exitEnd = exit.at + serviceLength;
        b.x = clamp(b.x, -10.45, -7.95);
        onMessage(exit.name + ' · Service road', 1.6);
      }
    }

    const chunk = Math.floor(b.s / 24);
    const hole = highway ? null : potholeAt(chunk);
    if (
      hole != null &&
      lastHole !== chunk &&
      Math.abs(b.s - chunk * 24 - 12) < 0.52 &&
      Math.abs(b.x - hole) < 0.61 &&
      b.v > 1 &&
      b.airY < 0.22
    ) {
      lastHole = chunk;
      b.bumps++;
      spring = Math.min(1.94, b.v * 0.165) * (cc === 350 ? 0.8 : 1);
      const kmhHit = b.v * 3.6;
      const service = b.free && kmhHit > 35;
      if (service) {
        b.repairs += 40;
        onMessage('Pothole · Bike service −₹40', 2);
      }
      if (kmhHit > 30) {
        applyDamage(kmhHit > 45 ? 3 : 1);
      }
      b.bumpSound = spring;
      b.stress = clamp(b.stress + Math.min(2.2, Math.max(0, b.v - 5) * 0.3), 0, 100);
      b.v *= 0.93;
      if (!service && !b.failure && b.v > 7) onMessage('Pothole · ease off', 1.1);
    }

    spring += (-235 * b.bounce - 12 * spring) * dt;
    b.bounce += spring * dt;

    // Dynamic weather progression on long Free Ride / Endless Rush journeys
    if (opts.dynamicWeather && !b.mission && !b.daily && !b.cleanRun && b.tripDistance >= weatherNextAt) {
      weatherNextAt += 950;
      const cycle: WeatherMode[] = ['morning', 'golden', 'rain', 'night'];
      const nextWeather = cycle[(cycle.indexOf(b.weather) + 1) % cycle.length];
      b.weather = nextWeather;
      wet = nextWeather === 'rain';
      if (wet) rainStart = b.time;
      spacing = (wet ? 1 / 0.9 : 1) * (b.endless ? Math.max(0.68, 1 - (b.rushTier || 0) * 0.055) : 1);
      onMessage(
        nextWeather === 'rain'
          ? 'Monsoon clouds rolling in!'
          : nextWeather === 'night'
          ? 'Evening dusk · Headlight on'
          : nextWeather === 'morning'
          ? 'Crisp morning light ahead'
          : 'Golden hour skies ahead',
        2.3,
      );
    }

    // Petrol bunk pit stop on left shoulder (hold 2.0 s to open tank & 50%+ repair menu)
    const bunkS = petrolAt(b.s);
    const nearBunk = !highway && Math.abs(bunkS - b.s) < 5.0 && lastPetrol !== bunkS && (b.fuel < 99.5 || b.damage >= 50);
    b.refuelCue = '';
    if (nearBunk && b.x < -5.85 && b.v < 0.4) {
      b.refuelHold += dt;
      b.x += (-7.12 - b.x) * (1 - Math.exp(-dt * 3.4));
      b.refuelCue = 'Petrol bunk · Hold ' + Math.max(0, 2 - b.refuelHold).toFixed(1) + ' s';
      if (b.refuelHold >= 2) {
        lastPetrol = bunkS;
        b.refuelHold = 0;
        b.refuelMenuOpen = true;
        b.cruise = false;
        b.v = 0;
        b.refuelCue = '';
      }
    } else {
      b.refuelHold = 0;
      const cueRange = b.fuel < 25 || b.damage >= 50 ? 120 : 52;
      if (!highway && bunkS - b.s < cueRange && bunkS - b.s > -4.5 && lastPetrol !== bunkS && (b.fuel < 85 || b.damage >= 50)) {
        const cueLabel = b.damage >= 50 && b.fuel < 85 ? 'Fuel & Repair' : b.damage >= 50 ? 'Repair needed' : 'Petrol bunk';
        b.refuelCue =
          nearBunk && b.x < -5.85
            ? `${cueLabel} · Stop for 2 s`
            : `${cueLabel} · pull left / ${Math.max(0, Math.round(bunkS - b.s))} m`;
      }
    }

    // Coffee shop bay on left shoulder (hold 2.0 s to step off bike & open drinks menu)
    const bayS = coffeeAt(b.s);
    const nearBay = !highway && Math.abs(bayS - b.s) < 3.4 && lastCoffee !== bayS;
    b.coffeeCue = '';
    if (nearBay && b.x < -5.95 && b.v < 0.4 && b.stress < 100) {
      b.coffee += dt;
      b.x += (-7.06 - b.x) * (1 - Math.exp(-dt * 3.4));
      b.coffeeCue = 'Coffee shop · Hold ' + Math.max(0, 2 - b.coffee).toFixed(1) + ' s';
      if (b.coffee >= 2) {
        lastCoffee = bayS;
        b.coffee = 0;
        b.coffeeMenuOpen = true;
        b.cruise = false;
        b.v = 0;
        b.coffeeCue = '';
      }
    } else {
      b.coffee = 0;
      if (
        !highway &&
        bayS - b.s < 40 &&
        bayS - b.s > -3.0 &&
        lastCoffee !== bayS &&
        (!b.signal || nearBay)
      ) {
        b.coffeeCue =
          nearBay && b.x < -5.95
            ? 'Coffee shop · Stop for 2 s'
            : b.x < -5.95
            ? 'Roll to stall · ' + Math.ceil(Math.max(0, bayS - b.s)) + ' m'
            : 'Coffee shop · pull left / ' + Math.max(0, Math.round(bayS - b.s)) + ' m';
      }
    }

    if (b.started) {
      const waiting = b.signal > 0 || b.dwell > 0;
      const stressDelta =
        Math.min(0.6, near * 0.25) +
        (b.v < 1.4 ? (waiting ? 0.04 : 0.14) : -1.25) +
        (b.v > (highway ? 20 : 14) ? 0.35 : 0) +
        (!b.free && b.time > (b.mission?.limit ?? b.trip.time) - 25 ? 0.2 : 0);
      b.stress =
        b.stress >= 100
          ? 100
          : clamp(
              b.stress + (stressDelta + (!highway && b.x > 2.13 ? 0.75 : 0) - (music ? 1.4 : 0)) * dt,
              0,
              100,
            );
      b.peak = Math.max(b.peak, b.stress);
    }

    b.gear = b.v < -0.12 ? -1 : b.v < 0.18 ? 0 : Math.min(5, 1 + Math.floor(b.v / 4.6));
    b.rpm =
      1350 +
      Math.min(6500, (Math.abs(b.v) * 1080) / (1 + Math.max(0, b.gear - 1) * 0.56)) +
      (throttle || wantReverse ? 490 : 0);
    b.throttle = throttle;
    b.clock = formatClock(b.time);
    b.signal = redNow && dist < 33 ? Math.ceil(10 - signalPhase(n, trafficTime)) : 0;
    b.worldTime = trafficTime;
    evaluateObjective(b, dt);
  }

  const saved = state.mission ? opts.checkpoints?.[opts.level] : undefined;
  if (saved) {
    Object.assign(state, saved);
    state.tripDistance = state.s;
    for (const car of cars) car.s += state.s;
    trafficTime = state.time;
    lastWalk = Math.floor((state.s - SIGNAL_FIRST - 3) / 96);
    lastCowS = state.s + 140;
    lastEventS = state.s + 260;
    lastTrapS = state.s + (highway ? 680 : 340);
    lastPuddleS = state.s + 60;
    lastBreakerS = state.s + 115;
    lastWrongWayS = state.s + 220;
    lastHole = Math.floor(state.s / 24);
    lastCoffee = coffeeAt(state.s);
    lastPetrol = petrolAt(state.s);
    warnedDamage50 = state.damage >= 50;
    warnedDamage80 = state.damage >= 80;
    state.worldTime = trafficTime;
    state.clock = formatClock(state.time);
    evaluateObjective(state, 0);
  } else if (opts.startS && opts.startS > 0) {
    state.s = opts.startS;
    for (const car of cars) car.s += opts.startS;
    lastWalk = Math.floor((opts.startS - SIGNAL_FIRST - 3) / 96);
    lastCowS = opts.startS + 140;
    lastEventS = opts.startS + 260;
    lastTrapS = opts.startS + (highway ? 680 : 340);
    lastPuddleS = opts.startS + 60;
    lastBreakerS = opts.startS + 115;
    lastWrongWayS = opts.startS + 220;
    lastHole = Math.floor(opts.startS / 24);
    lastCoffee = coffeeAt(opts.startS);
    lastPetrol = petrolAt(opts.startS);
  }

  function honk(): boolean {
    if (state.hornCooldown > 0) return false;
    state.hornCooldown = 1.35;
    state.hornPulse = 1;
    let clearedCount = 0;
    let animalNudged = false;
    let wrongWayCleared = false;
    for (const cow of cows) {
      const ahead = cow.s - state.s;
      if (ahead > -2 && ahead < 46) {
        if (cow.kind === 'cart') {
          cow.hornTargetX = Math.max(-roadWidth(cow.s) + 0.68, cow.x - 0.68);
          clearedCount++;
        } else if (!(cow.wait && Math.abs(cow.x) >= roadWidth(cow.s) - 0.35)) {
          // Only shoo animals already entering/on the carriageway — don't pull sidewalk animals onto asphalt!
          cow.wait = false;
          cow.d = cow.x >= state.x ? 1 : -1;
          cow.speed = cow.kind === 'dog' ? 3.2 : 1.75;
          cow.belled = true;
          animalNudged = true;
          clearedCount++;
        }
      }
    }
    // Politely alert crossing pedestrians directly ahead so they step briskly out of the rider's lane
    for (const p of peds) {
      const ahead = p.s - state.s;
      if (!p.wait && p.fall < 0 && ahead > -1 && ahead < 36 && Math.abs(p.x - state.x) < 3.4) {
        p.d = p.x >= state.x ? 1 : -1;
        p.speed = Math.max(p.speed, 2.85);
        p.alerted = true;
        clearedCount++;
      }
    }
    // Enhanced horn-to-clear-traffic: safely yields lane (never pushes highway lane 3 into oncoming lane 2!)
    for (const c of cars) {
      if (c.lane === 2 && !c.wrongWay) continue;
      const ahead = c.s - state.s;
      if (ahead > 2 && ahead < 44 && Math.abs(c.x - state.x) < 2.65) {
        if (c.wrongWay) {
          c.hornYield = 3.2;
          c.hornTargetX = clamp(
            c.x + (state.x >= c.x ? -1.3 : 1.05),
            -roadWidth(c.s) + 0.9,
            0.8,
          );
          wrongWayCleared = true;
          clearedCount++;
          continue;
        }
        const leftLane = highway && c.lane === 3 ? 1 : c.lane - 1;
        if (leftLane >= 0 && leftLane !== 2 && c.to == null && laneIsSafe(c, leftLane, 3.2, 2.2)) {
          c.from = c.x;
          c.to = leftLane;
          c.shift = 0;
          c.hornYield = 2.8;
          c.hornTargetX = undefined;
          clearedCount++;
        } else {
          // Smooth lateral yield within lane bounds (no instant teleport!)
          const sideGoal = state.x >= c.x ? -0.62 : 0.62;
          c.hornTargetX = clamp(c.x + sideGoal, -roadWidth(c.s) + c.w * 0.5 + 0.25, highway ? 5.95 : 1.55);
          c.hornYield = 2.4;
          clearedCount++;
        }
      }
    }
    if (clearedCount > 0) {
      state.hornCleared += clearedCount;
      state.wheelieEnergy = Math.min(100, state.wheelieEnergy + 8);
      if (!state.cleanRun) state.nearMissBonus += 25;
    }
    if (wrongWayCleared) {
      onMessage('Wrong-way auto cleared! +₹25', 1.4);
    } else if (animalNudged) {
      state.cowBell = true;
      onMessage('Path cleared! +₹25', 1.3);
    } else if (clearedCount > 0) {
      onMessage(clearedCount > 1 ? `Traffic parting (${clearedCount})! +₹25` : 'Vehicle yielding lane! +₹25', 1.3);
    }
    return true;
  }

  function orderCoffee(drink: CoffeeDrinkDef): void {
    state.coffeeMenuOpen = false;
    state.coffeeDrink = drink;
    state.coffeeTime = 0.001;
    state.breaks++;
    if (state.free && !state.cleanRun && drink.price > 0) {
      state.coffeeCost += drink.price;
    }
    onMessage(`Enjoying ${drink.name}`, 1.4);
  }

  function closeCoffeeMenu(): void {
    state.coffeeMenuOpen = false;
    state.coffeeCue = '';
  }

  function buyFuel(costRupees: number, targetPct: number): void {
    state.refuelMenuOpen = false;
    state.refuelStart = state.fuel;
    state.refuelTarget = clamp(targetPct, state.fuel, 100);
    state.refuelTime = 0.001;
    state.refuels++;
    if (state.free && !state.cleanRun && costRupees > 0) {
      state.fuelCost += costRupees;
    }
    onMessage(costRupees > 0 ? `Petrol ordered · −₹${costRupees}` : 'Emergency reserve added', 1.6);
  }

  function repairBike(costRupees: number): void {
    if (state.damage < 50) return;
    state.damage = 0;
    warnedDamage50 = false;
    warnedDamage80 = false;
    if (state.free && !state.cleanRun && costRupees > 0) {
      state.repairs += costRupees;
    }
    onMessage(costRupees > 0 ? `Bike repaired! −₹${costRupees}` : 'Bike fully repaired!', 1.8);
  }

  function closeRefuelMenu(): void {
    state.refuelMenuOpen = false;
    state.refuelCue = '';
  }

  return {
    state,
    update,
    honk,
    orderCoffee,
    closeCoffeeMenu,
    buyFuel,
    repairBike,
    closeRefuelMenu,
  };
}
