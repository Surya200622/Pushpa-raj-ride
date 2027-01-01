export type WeatherMode = 'morning' | 'golden' | 'rain' | 'night';
export type QualityMode = 'auto' | 'low' | 'high';
export type CameraView = 'chase' | 'helmet';
export type BikeCC = 100 | 125 | 250 | 350 | 500 | 'auto' | 'pajero';
export type OutfitId = 'emerald' | 'crimson' | 'cerulean' | 'leopard';

export function formatVehicleCc(cc: BikeCC): string {
  if (cc === 'auto') return 'Auto';
  if (cc === 'pajero') return 'Pajero';
  return `${cc} cc`;
}

export interface HeroOutfitDef {
  id: OutfitId;
  name: string;
  subtitle: string;
  portraitUrl: string;
  accent: string;
  collarHex: number;
  trousersHex: number;
  loaferHex: number;
  swatches: [string, string, string];
  desc: string;
}

export const HERO_OUTFITS: ReadonlyArray<HeroOutfitDef> = [
  {
    id: 'emerald',
    name: 'Emerald Baroque',
    subtitle: 'Signature RX100 Look',
    portraitUrl: '/assets/aistudio/Coimbatore_Streets__Ride_of_the_RX100_8c159405.png',
    accent: '#17835a',
    collarHex: 0x13834c,
    trousersHex: 0x412d22,
    loaferHex: 0x3b2418,
    swatches: ['#0f7442', '#dfb03b', '#c81d1d'],
    desc: 'Dark green baroque gold shirt, crimson handprint back, espresso trousers & brown horsebit loafers.',
  },
  {
    id: 'crimson',
    name: 'Crimson Chain',
    subtitle: 'Red Sandalwood Swagger',
    portraitUrl: '/assets/aistudio/Golden_Swagger_in_the_Dust_27fe5a98.png',
    accent: '#be242c',
    collarHex: 0x861529,
    trousersHex: 0x3a261c,
    loaferHex: 0x3b2418,
    swatches: ['#841428', '#f9a2b2', '#dfa83c'],
    desc: 'Deep burgundy gold-chain shirt, pink upper back with crimson handprint & maroon baroque scroll lower back.',
  },
  {
    id: 'cerulean',
    name: 'Sky Blue Halo',
    subtitle: 'Mountain Valley Sunset',
    portraitUrl: '/assets/aistudio/Cinematic_Mountain_Valley_Sunset_Retreat_32f73f11.png',
    accent: '#1493c9',
    collarHex: 0x1290c7,
    trousersHex: 0x3d2a20,
    loaferHex: 0x3b2418,
    swatches: ['#1493c9', '#d9532f', '#d96ba8'],
    desc: 'Vibrant sky blue chain-link shirt, orange halo ring handprint back & multicolor paisley sleeve cuffs.',
  },
  {
    id: 'leopard',
    name: 'Golden Leopard',
    subtitle: 'Logging Forest Boss',
    portraitUrl: '/assets/aistudio/Golden_Walk_Through_the_Logging_Forest_7aa61216.png',
    accent: '#d9a843',
    collarHex: 0x141416,
    trousersHex: 0x141416,
    loaferHex: 0x111114,
    swatches: ['#f4f4f2', '#141416', '#d98a2c'],
    desc: 'White & black-gold baroque shirt with leopard placket, golden leopard back, jet-black trousers & loafers.',
  },
];

export interface CoffeeDrinkDef {
  id: string;
  name: string;
  tamil: string;
  price: number;
  relief: number;
  tuneUp?: number;
  note: string;
  color: number;
  froth: number;
}

export const COFFEE_MENU: ReadonlyArray<CoffeeDrinkDef> = [
  {
    id: 'filter_coffee',
    name: 'Filter Coffee',
    tamil: 'பில்டர் காபி',
    price: 20,
    relief: 30,
    tuneUp: 40,
    note: 'Brass davara · −30% stress & light check',
    color: 0x6f3e1b,
    froth: 0xf4e4c4,
  },
  {
    id: 'masala_chai',
    name: 'Masala Chai',
    tamil: 'மசாலா டீ',
    price: 15,
    relief: 22,
    note: 'Ginger cardamom · −22% stress',
    color: 0xb06e35,
    froth: 0xf0d7b5,
  },
  {
    id: 'nannari',
    name: 'Nannari Sarbath',
    tamil: 'நன்னாரி சர்பத்',
    price: 25,
    relief: 28,
    note: 'Chilled herbal lime · −28% stress',
    color: 0xc97b2c,
    froth: 0xffe49c,
  },
  {
    id: 'rose_milk',
    name: 'Rose Milk',
    tamil: 'ரோஸ் மில்க்',
    price: 30,
    relief: 36,
    note: 'Kovai classic · −36% stress',
    color: 0xe86c9a,
    froth: 0xffd1e2,
  },
  {
    id: 'badam_milk',
    name: 'Badam Milk',
    tamil: 'பாதாம் பால்',
    price: 40,
    relief: 45,
    tuneUp: 25,
    note: 'Saffron almond · −45% stress',
    color: 0xe8bc48,
    froth: 0xfff0b8,
  },
  {
    id: 'water',
    name: 'Drinking Water',
    tamil: 'குடிநீர்',
    price: 0,
    relief: 12,
    note: 'Complimentary tumbler · −12% stress',
    color: 0xaad8f5,
    froth: 0xe4f5ff,
  },
];

export const PETROL_RATE_PER_LITRE = 102;
export const PETROL_PRESETS: ReadonlyArray<number> = [50, 100, 200, 500];

export const BIKE_TANK_LITRES: Record<BikeCC, number> = {
  100: 10.5,
  125: 5.5,
  250: 13.5,
  350: 15.0,
  500: 18.0,
  auto: 8.0,
  pajero: 28.0,
};

export interface LifetimeStats {
  nearMisses: number;
  coffeeBreaks: number;
  refuels: number;
  nightMeters: number;
  rainMeters: number;
  kaniyurFinished: boolean;
  totalCashEarned: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
}

export const ACHIEVEMENTS: ReadonlyArray<AchievementDef> = [
  { id: 'first_coffee', title: 'Filter Kaapi Club', desc: 'Take your first roadside filter coffee break' },
  { id: 'near_miss_ace', title: 'Cross Cut Weave', desc: 'Score a 5× near-miss combo in a single ride' },
  { id: 'night_owl', title: 'Night Owl', desc: 'Ride 2 km across Coimbatore at night' },
  { id: 'monsoon_pro', title: 'Monsoon Survivor', desc: 'Ride 2 km through Coimbatore monsoon rain' },
  { id: 'full_tank', title: 'Fuel Stop Pro', desc: 'Refuel at a roadside petrol bunk' },
  { id: 'kaniyur', title: 'Toll Express', desc: 'Reach Kaniyur Toll Plaza on Avinashi Hwy' },
  { id: 'rush_2k', title: 'Rush Runner', desc: 'Reach 2,000 m in Endless Rush' },
  { id: 'five_wins', title: 'Kovai Veteran', desc: 'Win 5 different career missions' },
  { id: 'legend_10k', title: 'Road Legend', desc: 'Ride 10 km lifetime total distance' },
];

export interface RouteDef {
  from: string;
  to: string;
  km: number;
  time: number;
  label: string;
  info: string;
  displayKm?: string;
  difficulty?: 1 | 2 | 3;
  tag?: string;
  accent?: 'gold' | 'teal';
  checkpoints?: string[];
}

export interface MissionDef {
  route: number;
  name: string;
  place: string;
  length: number;
  limit: number;
  stops: number[];
  radius: number;
  hold: number;
  clean?: boolean;
  signals?: boolean;
  weather?: WeatherMode;
  maxHits?: number;
  desc: string;
}

export interface CheckpointData {
  s: number;
  x: number;
  delivered: number;
  time: number;
  stress: number;
  peak: number;
  contacts: number;
  reds: number;
}

export interface BikeUpgrades {
  brakes: number;
  tyres: number;
  engine: number;
}

export type UpgradeKey = keyof BikeUpgrades;

export const UPGRADE_COSTS: ReadonlyArray<number> = [0, 180, 380, 680];

export const UPGRADE_SPECS: ReadonlyArray<{
  key: UpgradeKey;
  name: string;
  info: string;
}> = [
  { key: 'brakes', name: 'Disc Brakes', info: 'Shorter stopping distance' },
  { key: 'tyres', name: 'Radial Tyres', info: 'Sharper weave & monsoon grip' },
  { key: 'engine', name: 'Engine Tune', info: 'Stronger pickup & top speed' },
];

export interface ShiftStats {
  bestShiftCash: number;
  bestStreak: number;
  bestFare: number;
  bestShiftRides: number;
  totalShiftRides: number;
  totalShiftCash: number;
  vipDrops: number;
  pitStops: number;
  visitedLandmarks: string[];
  contractsCompleted: number;
}

export interface GameOptions {
  bike: BikeCC;
  paint: number;
  owned: number[];
  cash: number;
  totalMeters: number;
  best: Record<number, number>;
  checkpoints: Record<number, CheckpointData>;
  lastLevel: number;
  route: number;
  free: boolean;
  weather: WeatherMode;
  quality: QualityMode;
  view: CameraView;
  fx: number;
  vol: number;
  muted: boolean;
  instruments: boolean;
  touchOn: boolean;
  touchSize: number;
  tiltSteer: boolean;
  tiltGain: number;
  dynamicWeather: boolean;
  callouts: boolean;
  outfit: OutfitId;
  stats: LifetimeStats;
  shiftStats: ShiftStats;
  achievements: string[];
  cleanBestMs: number;
  rushBestMeters: number;
  dailyDoneDate: string;
  dailyStreak: number;
  upgrades: BikeUpgrades;
  savedAt?: number;
}

export interface RadarBlip {
  dx: number; // normalized lateral offset (-1 left shoulder .. +1 right shoulder)
  dz: number; // meters ahead (+ahead, -behind)
  kind: 'car' | 'oncoming' | 'cow' | 'signalRed' | 'signalGreen' | 'event' | 'police' | 'breaker';
}

export interface DailyChallengeDef {
  dateKey: string;
  title: string;
  route: number;
  weather: WeatherMode;
  targetMeters: number;
  maxContacts: number;
  minNearMisses: number;
  reward: number;
  desc: string;
}

export interface InputKeys {
  Up: boolean;
  Down: boolean;
  Left: boolean;
  Right: boolean;
  rear: boolean;
  tilt: number;
  wheel?: number;
  wheelie?: boolean;
}

export interface ExitDef {
  at: number;
  name: string;
  route: number;
}

export interface TrafficCar {
  id: number;
  lane: number;
  s: number;
  type: number;
  w: number;
  l: number;
  x: number;
  v: number;
  goal: number;
  t: number;
  brake: boolean;
  touch: boolean;
  nearMissed?: boolean;
  service?: number;
  to?: number | null;
  shift?: number;
  from?: number;
  turn?: number;
  cool?: number;
  dwell?: number;
  served?: number;
  hornYield?: number;
  hornTargetX?: number;
  wrongWay?: boolean;
  suddenMerge?: boolean;
}

export type PedestrianRole = 'crosser' | 'shopper' | 'commuter' | 'vendor' | 'hurrier';

export interface Pedestrian {
  id: number;
  s: number;
  n: number | null;
  d: number;
  x: number;
  wait: boolean;
  startDistance: number;
  speed: number;
  fall: number;
  steps: number;
  touch?: boolean;
  recovered?: boolean;
  role?: PedestrianRole;
  alerted?: boolean;
  lookPhase?: number;
  hesitate?: number;
}

export interface CowEntity {
  id: number;
  s: number;
  x: number;
  d: number;
  speed: number;
  steps: number;
  wait: boolean;
  belled?: boolean;
  touch?: boolean;
  kind?: 'cow' | 'dog' | 'cart';
  hornTargetX?: number;
}

export interface PuddleEntity {
  id: number;
  s: number;
  x: number;
  w: number;
  l: number;
  splashed?: boolean;
  flooded?: boolean;
}

export interface RoadEvent {
  id: number;
  s: number;
  x: number;
  w: number;
  l: number;
  kind: 'procession' | 'barricade' | 'roadwork';
  touch?: boolean;
}

export interface SpeedBreaker {
  id: number;
  s: number;
  hit?: boolean;
}

export interface SpeedTrap {
  s: number;
  limitKmh: number;
  triggered: boolean;
}

export interface SimState {
  s: number;
  x: number;
  v: number;
  steer: number;
  lean: number;
  pitch: number;
  bounce: number;
  time: number;
  worldTime: number;
  stress: number;
  peak: number;
  contacts: number;
  people: number;
  reds: number;
  hit: number;
  brake: boolean;
  throttle: boolean;
  gear: number;
  rpm: number;
  cruise: boolean;
  cars: TrafficCar[];
  peds: Pedestrian[];
  cows: CowEntity[];
  puddles: PuddleEntity[];
  events: RoadEvent[];
  traps: SpeedTrap[];
  breakers: SpeedBreaker[];
  started: boolean;
  cc: BikeCC;
  upgrades: BikeUpgrades;
  free: boolean;
  mission?: MissionDef;
  level: number;
  delivered: number;
  dwell: number;
  stop?: number;
  targetX?: number;
  inLane?: boolean;
  receipt?: number;
  failure?: string;
  route: number;
  trip: RouteDef;
  weather: WeatherMode;
  highway: boolean;
  tripDistance: number;
  earnings: number;
  nearMissBonus: number;
  nearMissCombo: number;
  nearMissTimer: number;
  nearMissBest: number;
  nearMissCount: number;
  comboFlash: number;
  repairs: number;
  fines: number;
  policeChase: number;
  policeWarn: string;
  policeS: number;
  policeX: number;
  policeStops: number;
  policeAlert: boolean;
  splashPulse: number;
  cowBell: boolean;
  feet: [number, number];
  coffee: number;
  coffeeMenuOpen: boolean;
  coffeeDrink: CoffeeDrinkDef | null;
  coffeeCost: number;
  coffeeTime: number;
  coffeeCue: string;
  sip: boolean;
  breaks: number;
  fuel: number;
  fuelCost: number;
  refuelMenuOpen: boolean;
  refuelHold: number;
  refuelTime: number;
  refuelStart: number;
  refuelTarget: number;
  refuelCue: string;
  refuels: number;
  lowFuelWarned: boolean;
  bumps: number;
  bumpSound: number;
  rainAmount: number;
  music: boolean;
  clock: string;
  signal: number;
  finish: number;
  paint: number;
  exit?: ExitDef;
  exitEnd?: number;
  returnAt?: number;
  resume?: number;
  cleanRun?: boolean;
  endless?: boolean;
  daily?: DailyChallengeDef;
  rushTier?: number;
  weatherPhase?: number;
  damage: number;
  slowMo: number;
  wheelie: number; // 0..1 active visual wheelie tilt
  wheelieEnergy: number; // 0..100 boost stamina
  wheelieActive: boolean;
  airY: number; // vertical jump height above road from speed breakers
  airVel: number;
  hornPulse: number; // 0..1 expanding horn shockwave timer
  hornCooldown: number;
  hornCleared: number;
}

export interface HudSnapshot {
  speedKmh: number;
  gear: number;
  rpm: number;
  stress: number;
  time: string;
  goal: string;
  district: string;
  destination: string;
  distanceLabel: string;
  progress: number;
  tripKm: string;
  help: string;
  say: string;
  objective: string;
  musicRelief: boolean;
  cruise: boolean;
  rear: boolean;
  free: boolean;
  cc: BikeCC;
  cash: number;
  netRide: number;
  deductions: string;
  cleanHud: string;
  cleanRun: boolean;
  coffeeHold: number;
  coffeeMenuOpen: boolean;
  coffeeTime: number;
  coffeeCue: string;
  fuel: number;
  nextBunkDist: number | null;
  refuelHold: number;
  refuelMenuOpen: boolean;
  refuelCue: string;
  refuelTime: number;
  signal: number;
  weather: WeatherMode;
  isMission: boolean;
  splitText: string;
  warning: boolean;
  nearMissCombo: number;
  nearMissTimer: number;
  nearMissBonus: number;
  comboFlash: number;
  policeChase: number;
  policeWarn: string;
  endless: boolean;
  rushBestMeters: number;
  dailyActive: boolean;
  dailyTarget: string;
  radar: RadarBlip[];
  radioStation: string;
  damage: number;
  wheelieActive: boolean;
  wheelieEnergy: number;
  hornReady: boolean;
}

export interface RideEndSummary {
  cleanRun: boolean;
  endless?: boolean;
  daily?: DailyChallengeDef;
  dailyCompleted?: boolean;
  failure?: string;
  distance: number;
  timeMs: number;
  bestMs: number;
  rushBestMeters?: number;
  isNewRecord: boolean;
  mission?: MissionDef;
  levelIndex: number;
  routeLabel: string;
  routeTo: string;
  stress: number;
  peak: number;
  contacts: number;
  people: number;
  reds: number;
  bumps: number;
  breaks: number;
  refuels: number;
  fuelCost: number;
  earnings: number;
  nearMissBonus: number;
  nearMissBest: number;
  nearMissCount: number;
  policeStops: number;
  repairs: number;
  fines: number;
  reward: number;
  totalMeters: number;
  cash: number;
  free: boolean;
  unlockedBike?: BikeCC;
  newBadges?: string[];
  nextLevelAvailable: boolean;
  timeStr: string;
  limitStr: string;
}

export const PAINT_OPTIONS: ReadonlyArray<{
  name: string;
  hex: number;
  cost: number;
  swatch: string;
}> = [
  { name: 'Factory', hex: 0, cost: 0, swatch: 'linear-gradient(45deg,#1d6ea3,#b53024)' },
  { name: 'Filter Bronze', hex: 0xd95a16, cost: 0, swatch: '#d95a16' },
  { name: 'Kongu Pearl', hex: 0xede9de, cost: 0, swatch: '#ede9de' },
  { name: 'Nilgiri Night', hex: 0x1f2b4d, cost: 0, swatch: '#1f2b4d' },
  { name: 'Marigold Gold', hex: 0xd89c28, cost: 0, swatch: '#d89c28' },
];

export const BIKE_SPECS: ReadonlyArray<{
  name: string;
  info: string;
  cc: BikeCC;
  reqWins: number;
}> = [
  { name: 'Yamaha RX 100', info: '76 km/h · Iconic 2-stroke pickup & chrome peashooter', cc: 100, reqWins: 0 },
  { name: 'Auto-Rickshaw', info: '66 km/h · Classic yellow-green auto with real 3D cockpit', cc: 'auto', reqWins: 0 },
  { name: 'Pushpa 2 Pajero SUV', info: '90 km/h · Pushpa 2 brand Mitsubishi Pajero V46', cc: 'pajero', reqWins: 0 },
  { name: 'Kovai Scooter 125', info: '64 km/h · Ultra-nimble CVT & low fuel burn', cc: 125, reqWins: 0 },
  { name: 'Nilgiri Street 250', info: '83 km/h · Balanced highway & city grip', cc: 250, reqWins: 1 },
  { name: 'Kongu Cruiser 350', info: '78 km/h · Strong torque & plush suspension', cc: 350, reqWins: 3 },
  { name: 'Heritage Bullet 500', info: '85 km/h · Iconic thump & big-tank touring', cc: 500, reqWins: 5 },
];
