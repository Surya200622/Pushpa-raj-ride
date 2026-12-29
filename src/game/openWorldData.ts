import {
  MARUDHAMALAI_GHAT,
  OOTY_GHAT,
  clampToGhatRoad,
  getGhatMinimapPoints,
  queryGhatRoadAt,
  sampleHillTerrainHeight,
} from './openWorldTerrain';

export type ZoneId = 'coimbatore' | 'bridge' | 'chennai';

export type RoadKind = 'highway' | 'avenue' | 'street' | 'flyover';

export interface RoadSegmentDef {
  id: string;
  name: string;
  kind: RoadKind;
  axis: 'x' | 'z';
  /** Fixed coordinate along perpendicular axis */
  coord: number;
  /** Start along primary axis */
  from: number;
  /** End along primary axis */
  to: number;
  width: number;
  /** Optional elevated flyover deck profile along [from, to] */
  elevation?: {
    peakY: number;
    rampLen: number;
    /** Optional sub-range where elevation applies; defaults to [from, to] */
    elevFrom?: number;
    elevTo?: number;
  };
  /** Visual cable-stayed pylons for the Grand Endless Bridge */
  cableStayed?: boolean;
  pylonsAt?: number[];
  /** Divided median barrier */
  divided?: boolean;
  zone: ZoneId;
}

export interface LandmarkDef {
  id: string;
  name: string;
  shortName: string;
  tamil?: string;
  zone: ZoneId;
  x: number;
  z: number;
  category: 'hub' | 'temple' | 'beach' | 'mall' | 'station' | 'airport' | 'lake' | 'flyover' | 'crossing';
  desc: string;
}

export interface LevelCrossingDef {
  id: string;
  name: string;
  x: number;
  z: number;
  roadWidth: number;
  zone: ZoneId;
}

export interface RideJobDef {
  id: string;
  passengerName: string;
  rating: number;
  pickup: LandmarkDef;
  dropoff: LandmarkDef;
  distanceMeters: number;
  distanceKm: number;
  baseFare: number;
  vehicleLabel: string;
  phase: 'offered' | 'toPickup' | 'toDropoff' | 'completed';
  startedAt: number;
  tipBonus: number;
  tag: 'LONG DISTANCE' | 'EXPRESS' | 'INTER-CITY' | 'CITY HOP';
}

export interface ShopItemDef {
  id: string;
  name: string;
  tamil?: string;
  price: number;
  energyGain: number;
  moodGain: number;
  note: string;
  emoji: string;
}

export type ShopKind = 'tea' | 'bhelpuri' | 'bakery' | 'general' | 'petrol' | 'beach' | 'mechanic';

export interface OpenWorldShopDef {
  id: string;
  kind: ShopKind;
  name: string;
  tamil: string;
  zone: ZoneId;
  x: number;
  z: number;
  rotY: number;
  awningColor: number;
  signBg: string;
  items: ReadonlyArray<ShopItemDef>;
}

const TEA_ITEMS: ReadonlyArray<ShopItemDef> = [
  { id: 'filter_kaapi', name: 'Filter Coffee', tamil: 'பில்டர் காபி', price: 20, energyGain: 30, moodGain: 25, note: 'Hot brass davara · +30 Energy', emoji: '☕' },
  { id: 'masala_chai', name: 'Masala Chai', tamil: 'மசாலா டீ', price: 15, energyGain: 22, moodGain: 20, note: 'Ginger & cardamom · +22 Energy', emoji: '🍵' },
  { id: 'ginger_tea', name: 'Sulaimani Tea', tamil: 'சுலைமானி டீ', price: 15, energyGain: 20, moodGain: 22, note: 'Spiced black tea · +20 Energy', emoji: '🫖' },
  { id: 'bun_butter', name: 'Bun Butter Jam', tamil: 'பன் பட்டர் ஜாம்', price: 30, energyGain: 35, moodGain: 24, note: 'Toasted bakery bun · +35 Energy', emoji: '🍞' },
  { id: 'samosa', name: 'Hot Samosa & Vadai', tamil: 'சமோசா வடை', price: 25, energyGain: 28, moodGain: 18, note: 'Crispy evening snack · +28 Energy', emoji: '🥟' },
  { id: 'water_free', name: 'Drinking Water', tamil: 'குடிநீர்', price: 0, energyGain: 12, moodGain: 10, note: 'Complimentary cool tumbler', emoji: '💧' },
];

const BHELPURI_ITEMS: ReadonlyArray<ShopItemDef> = [
  { id: 'bhelpuri', name: 'Spicy Bhelpuri', tamil: 'பேல்பூரி', price: 40, energyGain: 32, moodGain: 30, note: 'Crunchy puffed rice & chutney', emoji: '🥗' },
  { id: 'pani_puri', name: 'Pani Puri (6 pcs)', tamil: 'பானி பூரி', price: 35, energyGain: 25, moodGain: 34, note: 'Tangy mint & tamarind water', emoji: '🫧' },
  { id: 'masala_puri', name: 'Kovai Masala Puri', tamil: 'மசாலா பூரி', price: 45, energyGain: 40, moodGain: 32, note: 'Hot peas gravy & sev', emoji: '🍲' },
  { id: 'dahi_puri', name: 'Dahi Puri', tamil: 'தஹி பூரி', price: 50, energyGain: 35, moodGain: 36, note: 'Sweet chilled curd chaat', emoji: '🥣' },
  { id: 'badam_milk', name: 'Badam Milk', tamil: 'பாதாம் பால்', price: 40, energyGain: 38, moodGain: 28, note: 'Saffron almond cool drink', emoji: '🥛' },
];

const BAKERY_ITEMS: ReadonlyArray<ShopItemDef> = [
  { id: 'egg_puff', name: 'Hot Egg Puff', tamil: 'முட்டை பப்ஸ்', price: 25, energyGain: 28, moodGain: 20, note: 'Flaky golden bakery puff', emoji: '🥐' },
  { id: 'veg_puff', name: 'Veg Curry Puff', tamil: 'வெஜ் பப்ஸ்', price: 20, energyGain: 24, moodGain: 18, note: 'Spiced potato & onion', emoji: '🥟' },
  { id: 'honey_cake', name: 'Honey Cake', tamil: 'தேன் கேக்', price: 35, energyGain: 30, moodGain: 32, note: 'Classic TN bakery slice', emoji: '🍰' },
  { id: 'rose_milk', name: 'Chilled Rose Milk', tamil: 'ரோஸ் மில்க்', price: 30, energyGain: 26, moodGain: 34, note: 'Ice-cold Kovai favorite', emoji: '🥤' },
  { id: 'mysore_pak', name: 'Mysore Pak Box', tamil: 'மைசூர் பாக்', price: 120, energyGain: 55, moodGain: 50, note: 'Pure ghee sweet box', emoji: '🟨' },
];

const GENERAL_ITEMS: ReadonlyArray<ShopItemDef> = [
  { id: 'water_bottle', name: 'Mineral Water', tamil: 'தண்ணீர் பாட்டில்', price: 20, energyGain: 20, moodGain: 12, note: '1L chilled bottle', emoji: '🧴' },
  { id: 'energy_drink', name: 'Turbo Energy', tamil: 'எனர்ஜி டிரிங்க்', price: 45, energyGain: 60, moodGain: 25, note: 'Instant sprint stamina boost!', emoji: '⚡' },
  { id: 'poncho', name: 'Monsoon Poncho', tamil: 'மழைக்கோட்டு', price: 80, energyGain: 10, moodGain: 35, note: 'Stay dry in Chennai rain', emoji: '🧥' },
  { id: 'first_aid', name: 'First Aid Kit', tamil: 'முதலுதவி', price: 100, energyGain: 50, moodGain: 30, note: 'Quick roadside refresh', emoji: '🩹' },
];

const PETROL_ITEMS: ReadonlyArray<ShopItemDef> = [
  { id: 'air_free', name: 'Tyre Air Check', tamil: 'காற்று நிரப்ப', price: 0, energyGain: 10, moodGain: 12, note: 'Complimentary front & rear check', emoji: '💨' },
  { id: 'fuel_200', name: 'Petrol ₹200', tamil: 'பெட்ரோல்', price: 200, energyGain: 25, moodGain: 20, note: '~2 L top-up for long rides', emoji: '⛽' },
  { id: 'fuel_500', name: 'Full Tank ₹500', tamil: 'முழு டேங்க்', price: 500, energyGain: 40, moodGain: 35, note: 'Coimbatore–Chennai highway ready', emoji: '🛢️' },
  { id: 'wash', name: 'Foam Wash & Shine', tamil: 'வாகன வாஷ்', price: 120, energyGain: 15, moodGain: 40, note: 'Sparkling chrome & paint!', emoji: '✨' },
];

const BEACH_ITEMS: ReadonlyArray<ShopItemDef> = [
  { id: 'coconut', name: 'Tender Coconut', tamil: 'இளநீர்', price: 40, energyGain: 40, moodGain: 38, note: 'Fresh Marina breeze refreshment', emoji: '🥥' },
  { id: 'kulfi', name: 'Mango Kulfi', tamil: 'மாங்காய் குல்பி', price: 30, energyGain: 22, moodGain: 35, note: 'Frozen creamy stick', emoji: '🍦' },
  { id: 'nannari', name: 'Nannari Sarbath', tamil: 'நன்னாரி சர்பத்', price: 25, energyGain: 28, moodGain: 30, note: 'Herbal lime cooler', emoji: '🍋' },
  { id: 'corn', name: 'Roasted Masala Corn', tamil: 'சோளம்', price: 35, energyGain: 30, moodGain: 26, note: 'Lime & chilli rubbed hot corn', emoji: '🌽' },
];

const MECHANIC_ITEMS: ReadonlyArray<ShopItemDef> = [
  { id: 'tuneup', name: 'Quick Tune-Up', tamil: 'டியூன் அப்', price: 100, energyGain: 20, moodGain: 28, note: 'Chain lube & brake check', emoji: '🔧' },
  { id: 'oil', name: 'Engine Oil Service', tamil: 'ஆயில் சர்வீஸ்', price: 250, energyGain: 30, moodGain: 42, note: 'Smooth high-speed cruising', emoji: '🛠️' },
  { id: 'polish', name: 'Pushpa Gloss Polish', tamil: 'பாலிஷ்', price: 150, energyGain: 15, moodGain: 45, note: 'Showroom shine finish', emoji: '💎' },
];

/** Interactive roadside Tea Shops, Bhelpuri Stalls, Bakeries, General Stores, Petrol Bunks & Mechanics! */
export const OPEN_WORLD_SHOPS: ReadonlyArray<OpenWorldShopDef> = [
  // Right near Gandhipuram spawn so the player can step out and interact immediately!
  {
    id: 'shop_gandhi_tea',
    kind: 'tea',
    name: 'Kovai Filter Tea Shop',
    tamil: 'கோவை டீ கடை',
    zone: 'coimbatore',
    x: -692,
    z: 38,
    rotY: Math.PI / 2,
    awningColor: 0x0f7a4f,
    signBg: '#0b5c3b',
    items: TEA_ITEMS,
  },
  {
    id: 'shop_gandhi_bhel',
    kind: 'bhelpuri',
    name: 'Ajay Bhelpuri & Chaat',
    tamil: 'பேல்பூரி கடை',
    zone: 'coimbatore',
    x: -666,
    z: 16,
    rotY: -Math.PI / 2,
    awningColor: 0xd94828,
    signBg: '#8f2512',
    items: BHELPURI_ITEMS,
  },
  {
    id: 'shop_gandhi_bakery',
    kind: 'bakery',
    name: 'Sri Krishna Bakery',
    tamil: 'ஸ்ரீ கிருஷ்ணா பேக்கரி',
    zone: 'coimbatore',
    x: -667,
    z: 68,
    rotY: -Math.PI / 2,
    awningColor: 0xd98a1c,
    signBg: '#8a4c0b',
    items: BAKERY_ITEMS,
  },
  {
    id: 'shop_gandhi_petrol',
    kind: 'petrol',
    name: 'IndianOil Petrol Bunk',
    tamil: 'பெட்ரோல் பங்க்',
    zone: 'coimbatore',
    x: -695,
    z: -32,
    rotY: Math.PI / 2,
    awningColor: 0x1e5ca8,
    signBg: '#123e78',
    items: PETROL_ITEMS,
  },
  {
    id: 'shop_gandhi_mech',
    kind: 'mechanic',
    name: 'Pushpa Raj Motors',
    tamil: 'புஷ்பா மோட்டார்ஸ்',
    zone: 'coimbatore',
    x: -694,
    z: 96,
    rotY: Math.PI / 2,
    awningColor: 0xbe242c,
    signBg: '#78141a',
    items: MECHANIC_ITEMS,
  },
  {
    id: 'shop_rs_tea',
    kind: 'tea',
    name: 'RS Puram Annapoorna Tea',
    tamil: 'அன்னபூர்ணா காபி',
    zone: 'coimbatore',
    x: -838,
    z: -195,
    rotY: -Math.PI / 2,
    awningColor: 0x0f7a4f,
    signBg: '#0b5c3b',
    items: TEA_ITEMS,
  },
  {
    id: 'shop_town_store',
    kind: 'general',
    name: 'Town Hall Super Store',
    tamil: 'டவுன் ஹால் ஸ்டோர்',
    zone: 'coimbatore',
    x: -666,
    z: 344,
    rotY: -Math.PI / 2,
    awningColor: 0x2a6696,
    signBg: '#14446b',
    items: GENERAL_ITEMS,
  },
  {
    id: 'shop_koyambedu_tea',
    kind: 'tea',
    name: 'Koyambedu Highway Tea',
    tamil: 'கோயம்பேடு டீ கடை',
    zone: 'chennai',
    x: 367,
    z: 18,
    rotY: Math.PI / 2,
    awningColor: 0x0f7a4f,
    signBg: '#0b5c3b',
    items: TEA_ITEMS,
  },
  {
    id: 'shop_koyambedu_petrol',
    kind: 'petrol',
    name: 'Chennai Express Fuel',
    tamil: 'பெட்ரோல் பங்க்',
    zone: 'chennai',
    x: 396,
    z: -28,
    rotY: -Math.PI / 2,
    awningColor: 0x1e5ca8,
    signBg: '#123e78',
    items: PETROL_ITEMS,
  },
  {
    id: 'shop_tnagar_bhel',
    kind: 'bhelpuri',
    name: 'T. Nagar Chaat Corner',
    tamil: 'தி.நகர் சாட்',
    zone: 'chennai',
    x: 694,
    z: -172,
    rotY: -Math.PI / 2,
    awningColor: 0xd94828,
    signBg: '#8f2512',
    items: BHELPURI_ITEMS,
  },
  {
    id: 'shop_central_bakery',
    kind: 'bakery',
    name: 'Central Hot Bakery',
    tamil: 'சென்ட்ரல் பேக்கரி',
    zone: 'chennai',
    x: 966,
    z: 22,
    rotY: Math.PI / 2,
    awningColor: 0xd98a1c,
    signBg: '#8a4c0b',
    items: BAKERY_ITEMS,
  },
  {
    id: 'shop_guindy_mech',
    kind: 'mechanic',
    name: 'Guindy Auto Works',
    tamil: 'கிண்டி மெக்கானிக்',
    zone: 'chennai',
    x: 694,
    z: 342,
    rotY: -Math.PI / 2,
    awningColor: 0xbe242c,
    signBg: '#78141a',
    items: MECHANIC_ITEMS,
  },
  {
    id: 'shop_marina_cool',
    kind: 'beach',
    name: 'Marina Cool Bar & Corn',
    tamil: 'மெரினா கூல் பார்',
    zone: 'chennai',
    x: 1196,
    z: 196,
    rotY: -Math.PI / 2,
    awningColor: 0x1493c9,
    signBg: '#0b5c80',
    items: BEACH_ITEMS,
  },
];

export const WORLD_BOUNDS = {
  minX: -1580,
  maxX: 1280,
  minZ: -1440,
  maxZ: 740,
};

/** East–West Indian Railways broad-gauge double-line track Z position */
export const RAILWAY_Z = 160;
export const RAILWAY_SECOND_TRACK_OFFSET = -5.6;

/** Ground-level and elevated flyover/bridge road definitions */
export const ROAD_SEGMENTS: ReadonlyArray<RoadSegmentDef> = [
  // === EAST–WEST MAIN ARTERIALS ===
  {
    id: 'nh48_main',
    name: 'NH-48 Coimbatore–Chennai Skyway',
    kind: 'highway',
    axis: 'x',
    coord: 0,
    from: -1220,
    to: 1220,
    width: 16,
    divided: true,
    zone: 'bridge',
    elevation: {
      peakY: 12.2,
      rampLen: 120,
      elevFrom: -280,
      elevTo: 300,
    },
    cableStayed: true,
    pylonsAt: [-70, 90],
  },
  {
    id: 'north_ave',
    name: 'Cross Cut – Avinashi – Anna Nagar Ave',
    kind: 'avenue',
    axis: 'x',
    coord: -360,
    // Trim cleanly at x = -1020 so city road NEVER cuts straight inside Marudhamalai Hill!
    from: -1020,
    to: 1180,
    width: 13.5,
    divided: false,
    zone: 'coimbatore',
    elevation: {
      peakY: 8.6,
      rampLen: 95,
      elevFrom: -580,
      elevTo: -100,
    },
  },
  {
    id: 'south_ave',
    name: 'Town Hall – Valankulam – Guindy – TIDEL Ave',
    kind: 'avenue',
    axis: 'x',
    coord: 360,
    from: -1140,
    to: 1180,
    width: 13.5,
    divided: false,
    zone: 'chennai',
    elevation: {
      peakY: 9.0,
      rampLen: 95,
      elevFrom: 460,
      elevTo: 880,
    },
  },
  {
    id: 'north_ring',
    name: 'Ooty Foothills – North Ring Road',
    kind: 'avenue',
    axis: 'x',
    coord: -680,
    from: -1060,
    to: 1120,
    width: 11,
    zone: 'coimbatore',
  },
  {
    id: 'south_ring',
    name: 'Singanallur – Tambaram – ECR Coastal Ring',
    kind: 'avenue',
    axis: 'x',
    coord: 680,
    from: -1060,
    to: 1180,
    width: 11.5,
    zone: 'chennai',
  },

  // === NORTH–SOUTH CROSS ROADS (LEFT / RIGHT TURNS EVERYWHERE!) ===
  {
    id: 'ns_marudhamalai',
    name: 'Marudhamalai Ghat Road',
    kind: 'avenue',
    axis: 'z',
    coord: -1020,
    from: -680,
    to: 680,
    width: 11.5,
    zone: 'coimbatore',
  },
  {
    id: 'ns_gandhipuram',
    name: 'Gandhipuram – Town Hall Road',
    kind: 'highway',
    axis: 'z',
    coord: -680,
    from: -680,
    to: 680,
    width: 14,
    zone: 'coimbatore',
  },
  {
    id: 'ns_peelamedu',
    name: 'Peelamedu – Valankulam Lake Road',
    kind: 'avenue',
    axis: 'z',
    coord: -340,
    from: -680,
    to: 680,
    width: 12.5,
    zone: 'coimbatore',
  },
  {
    id: 'ns_koyambedu',
    name: 'Koyambedu – Kathipara Arterial',
    kind: 'highway',
    axis: 'z',
    coord: 380,
    from: -680,
    to: 680,
    width: 14,
    zone: 'chennai',
  },
  {
    id: 'ns_tnagar',
    name: 'Anna Nagar – T. Nagar – Tambaram Road',
    kind: 'highway',
    axis: 'z',
    coord: 680,
    from: -680,
    to: 680,
    width: 14,
    zone: 'chennai',
  },
  {
    id: 'ns_central',
    name: 'Chennai Central – Adyar – TIDEL Road',
    kind: 'avenue',
    axis: 'z',
    coord: 980,
    from: -680,
    to: 680,
    width: 12.5,
    zone: 'chennai',
  },
  {
    id: 'ns_marina',
    name: 'Marina Beach Coastal Promenade',
    kind: 'avenue',
    axis: 'z',
    coord: 1180,
    from: -360,
    to: 680,
    width: 13,
    zone: 'chennai',
  },

  // === SMALL ROAD ROUTES / SIDE STREETS / GULLIES ===
  {
    id: 'st_flower_market',
    name: 'Flower Market Gully',
    kind: 'street',
    axis: 'z',
    coord: -850,
    from: -360,
    to: 360,
    width: 8.2,
    zone: 'coimbatore',
  },
  {
    id: 'st_rs_puram',
    name: 'RS Puram Cross Street',
    kind: 'street',
    axis: 'x',
    coord: -185,
    from: -1020,
    to: -340,
    width: 8.0,
    zone: 'coimbatore',
  },
  {
    id: 'st_lakshmi_gully',
    name: 'Lakshmi Mills Bakery Lane',
    kind: 'street',
    axis: 'z',
    coord: -510,
    from: -360,
    to: 0,
    width: 7.8,
    zone: 'coimbatore',
  },
  {
    id: 'st_singanallur_lane',
    name: 'Singanallur Backstreet',
    kind: 'street',
    axis: 'z',
    coord: -510,
    from: 360,
    to: 680,
    width: 7.8,
    zone: 'coimbatore',
  },
  {
    id: 'st_tea_estate',
    name: 'Tea Estate Shortcut Lane',
    kind: 'street',
    axis: 'x',
    coord: -520,
    from: -1020,
    to: -680,
    width: 7.6,
    zone: 'coimbatore',
  },
  {
    id: 'st_tnagar_bazaar',
    name: 'T. Nagar Silk Bazaar Lane',
    kind: 'street',
    axis: 'x',
    coord: -185,
    from: 380,
    to: 980,
    width: 8.2,
    zone: 'chennai',
  },
  {
    id: 'st_mylapore',
    name: 'Mylapore Temple Street',
    kind: 'street',
    axis: 'z',
    coord: 830,
    from: -360,
    to: 0,
    width: 8.0,
    zone: 'chennai',
  },
  {
    id: 'st_adyar_canal',
    name: 'Adyar Canal Lane',
    kind: 'street',
    axis: 'z',
    coord: 830,
    from: 360,
    to: 680,
    width: 7.8,
    zone: 'chennai',
  },
  {
    id: 'st_marina_loop',
    name: 'Lighthouse Beach Lane',
    kind: 'street',
    axis: 'x',
    coord: 520,
    from: 980,
    to: 1180,
    width: 8.0,
    zone: 'chennai',
  },
  {
    id: 'st_anna_park',
    name: 'Anna Nagar Tower Lane',
    kind: 'street',
    axis: 'x',
    coord: -520,
    from: 380,
    to: 680,
    width: 7.8,
    zone: 'chennai',
  },
  {
    id: 'st_ukkadam_bypass',
    name: 'Ukkadam Market Shortcut',
    kind: 'street',
    axis: 'x',
    coord: 520,
    from: -1020,
    to: -680,
    width: 8.0,
    zone: 'coimbatore',
  },
  {
    id: 'st_valley_service',
    name: 'Cauvery Valley Service Rd',
    kind: 'street',
    axis: 'z',
    coord: 20,
    from: -360,
    to: 360,
    width: 9.0,
    zone: 'bridge',
  },
];

/** Guarded Indian Railways Level Crossings where yellow-black boom gates close for the 25-coach train */
export const LEVEL_CROSSINGS: ReadonlyArray<LevelCrossingDef> = [
  { id: 'lc_gandhipuram', name: 'Gandhipuram LC Gate', x: -680, z: RAILWAY_Z, roadWidth: 14, zone: 'coimbatore' },
  { id: 'lc_flower', name: 'Flower Market LC Gate', x: -850, z: RAILWAY_Z, roadWidth: 8.2, zone: 'coimbatore' },
  { id: 'lc_peelamedu', name: 'Peelamedu LC Gate', x: -340, z: RAILWAY_Z, roadWidth: 12.5, zone: 'coimbatore' },
  { id: 'lc_valley', name: 'Valley Underpass LC', x: 20, z: RAILWAY_Z, roadWidth: 9.0, zone: 'bridge' },
  { id: 'lc_koyambedu', name: 'Koyambedu LC Gate', x: 380, z: RAILWAY_Z, roadWidth: 14, zone: 'chennai' },
  { id: 'lc_tambaram', name: 'T. Nagar · Tambaram LC', x: 680, z: RAILWAY_Z, roadWidth: 14, zone: 'chennai' },
  { id: 'lc_central', name: 'Chennai Central LC', x: 980, z: RAILWAY_Z, roadWidth: 12.5, zone: 'chennai' },
];

export const LANDMARKS: ReadonlyArray<LandmarkDef> = [
  // === COIMBATORE ===
  {
    id: 'pushpa_house',
    name: 'Pushpa Raj Villa & Garage',
    shortName: 'Pushpa House',
    tamil: 'புஷ்பா ராஜ் இல்லம்',
    zone: 'coimbatore',
    x: -666.5,
    z: 111,
    category: 'hub',
    desc: 'Start here! Your luxury villa & double-bay vehicle garage · Press [G] to switch rides',
  },
  {
    id: 'gandhipuram',
    name: 'Gandhipuram Bus Stand',
    shortName: 'Gandhipuram',
    tamil: 'காந்திபுரம்',
    zone: 'coimbatore',
    x: -680,
    z: 0,
    category: 'hub',
    desc: 'Heart of Coimbatore · Gateway to Cross Cut Rd & LC Gate',
  },
  {
    id: 'lc_gate_cbe',
    name: 'Gandhipuram Railway Gate',
    shortName: 'Kovai LC Gate',
    tamil: 'ரயில்வே கேட்',
    zone: 'coimbatore',
    x: -680,
    z: 132,
    category: 'crossing',
    desc: '25-coach Indian Railways Express level crossing',
  },
  {
    id: 'town_hall',
    name: 'Town Hall Clock Tower',
    shortName: 'Town Hall',
    tamil: 'டவுன் ஹால்',
    zone: 'coimbatore',
    x: -680,
    z: 360,
    category: 'hub',
    desc: 'Historic clock tower & Ukkadam market junction',
  },
  {
    id: 'rs_puram',
    name: 'RS Puram & DB Road',
    shortName: 'RS Puram',
    tamil: 'ஆர்.எஸ்.புரம்',
    zone: 'coimbatore',
    x: -850,
    z: -185,
    category: 'mall',
    desc: 'Cafe gullies, boutiques & bhelpuri corners',
  },
  {
    id: 'marudhamalai',
    name: 'Marudhamalai Foothills Bus Stand',
    shortName: 'Marudhamalai Base',
    tamil: 'மருதமலை அடிவாரம்',
    zone: 'coimbatore',
    x: -1056,
    z: -360,
    category: 'temple',
    desc: 'Bottom bus stand & gateway arch to climb the malai bends',
  },
  {
    id: 'marudhamalai_top',
    name: 'Murugan Temple Hilltop',
    shortName: 'Murugan Temple Top',
    tamil: 'மருதமலை கோவில் உச்சி',
    zone: 'coimbatore',
    x: -1458,
    z: -336,
    category: 'temple',
    desc: 'Drop devotees at the hilltop Murugan gopuram & return down the malai road!',
  },
  {
    id: 'ooty_base',
    name: 'Ooty Ghat Foothills (Mettupalayam)',
    shortName: 'Ooty Foothills',
    tamil: 'மேட்டுப்பாளையம் அடிவாரம்',
    zone: 'coimbatore',
    x: -680,
    z: -720,
    category: 'hub',
    desc: 'Bottom bus stand by the river · Gateway to the long 7-hairpin malai climb',
  },
  {
    id: 'ooty_top',
    name: 'Ooty Hilltop Bus Stand',
    shortName: 'Ooty Hilltop',
    tamil: 'உதகமண்டலம்',
    zone: 'coimbatore',
    x: -678,
    z: -1304,
    category: 'hub',
    desc: 'Blue-roofed Nilgiri summit bus stand · Drop-off above terraced tea estates!',
  },
  {
    id: 'ooty_lake',
    name: 'Ooty Lake Viewpoint',
    shortName: 'Ooty Lake',
    tamil: 'ஊட்டி ஏரி',
    zone: 'coimbatore',
    x: -545,
    z: -1298,
    category: 'lake',
    desc: 'Misty pine-lined Nilgiri mountain lake loop & return road',
  },
  {
    id: 'valankulam',
    name: 'Valankulam Lake Promenade',
    shortName: 'Valankulam Lake',
    tamil: 'வாலாங்குளம்',
    zone: 'coimbatore',
    x: -340,
    z: 360,
    category: 'lake',
    desc: 'Scenic lakefront promenade & floating bridge',
  },
  {
    id: 'airport_cjb',
    name: 'Coimbatore Airport (CJB)',
    shortName: 'Airport CJB',
    tamil: 'விமான நிலையம்',
    zone: 'coimbatore',
    x: -340,
    z: -360,
    category: 'airport',
    desc: 'Avinashi elevated flyover & ATC control tower',
  },
  {
    id: 'singanallur',
    name: 'Singanallur Junction',
    shortName: 'Singanallur',
    tamil: 'சிங்காநல்லூர்',
    zone: 'coimbatore',
    x: -510,
    z: 680,
    category: 'hub',
    desc: 'Southern Coimbatore bus terminus & tea stalls',
  },
  {
    id: 'endless_bridge',
    name: 'Grand Endless Skyway Bridge',
    shortName: 'Skyway Bridge',
    tamil: 'நீண்ட மேம்பாலம்',
    zone: 'bridge',
    x: 10,
    z: 0,
    category: 'flyover',
    desc: 'Massive cable-stayed Coimbatore–Chennai endless bridge',
  },

  // === CHENNAI ===
  {
    id: 'koyambedu',
    name: 'Koyambedu CMBT Hub',
    shortName: 'Koyambedu',
    tamil: 'கோயம்பேடு',
    zone: 'chennai',
    x: 380,
    z: 0,
    category: 'hub',
    desc: 'Asia-scale bus terminus & West Chennai gateway',
  },
  {
    id: 'anna_nagar',
    name: 'Anna Nagar Tower Park',
    shortName: 'Anna Nagar',
    tamil: 'அண்ணா நகர்',
    zone: 'chennai',
    x: 680,
    z: -360,
    category: 'hub',
    desc: 'Planned grid avenues & glowing tower park',
  },
  {
    id: 't_nagar',
    name: 'T. Nagar Pondy Bazaar',
    shortName: 'T. Nagar',
    tamil: 'தி.நகர்',
    zone: 'chennai',
    x: 680,
    z: -185,
    category: 'mall',
    desc: 'Silk sarees, jewelry lights & bustling gullies',
  },
  {
    id: 'guindy',
    name: 'Guindy Kathipara Flyover',
    shortName: 'Guindy Flyover',
    tamil: 'கிண்டி மேம்பாலம்',
    zone: 'chennai',
    x: 680,
    z: 360,
    category: 'flyover',
    desc: 'Elevated cloverleaf flyover gateway to South Chennai',
  },
  {
    id: 'chennai_central',
    name: 'Chennai Central Station',
    shortName: 'Chennai Central',
    tamil: 'சென்னை சென்ட்ரல்',
    zone: 'chennai',
    x: 980,
    z: 0,
    category: 'station',
    desc: 'Iconic red-brick Indo-Saracenic railway terminus',
  },
  {
    id: 'tidel_park',
    name: 'TIDEL Park · Adyar OMR',
    shortName: 'TIDEL Park',
    tamil: 'டைடல் பார்க்',
    zone: 'chennai',
    x: 980,
    z: 360,
    category: 'hub',
    desc: 'Glass IT corridor along South Chennai OMR',
  },
  {
    id: 'tambaram',
    name: 'Tambaram Railway Junction',
    shortName: 'Tambaram',
    tamil: 'தாம்பரம்',
    zone: 'chennai',
    x: 680,
    z: 680,
    category: 'station',
    desc: 'Southern railway gateway & bustling bazaar',
  },
  {
    id: 'marina_beach',
    name: 'Marina Beach Lighthouse',
    shortName: 'Marina Beach',
    tamil: 'மெரினா கடற்கரை',
    zone: 'chennai',
    x: 1180,
    z: 200,
    category: 'beach',
    desc: 'Golden Bay of Bengal shore, lighthouse & ocean waves',
  },
  {
    id: 'lc_gate_chn',
    name: 'Tambaram–T.Nagar LC Gate',
    shortName: 'Chennai LC Gate',
    tamil: 'ரயில்வே கேட்',
    zone: 'chennai',
    x: 680,
    z: 132,
    category: 'crossing',
    desc: 'Guarded Chennai level crossing for the 25-coach express',
  },
];

const PASSENGER_NAMES = [
  'Karthik',
  'Divya',
  'Murugan',
  'Priya',
  'Vignesh',
  'Lakshmi',
  'Rajesh',
  'Anitha',
  'Senthil',
  'Kavya',
  'Aravind',
  'Meera',
  'Dinesh',
  'Shruti',
  'Bala',
  'Nandhini',
  'Prakash',
  'Deepika',
  'Surya',
  'Keerthi',
];

function smoothStep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Computes exact drivable elevation Y at (x, z). Seamlessly handles elevated flyovers AND Marudhamalai/Ooty ghat roads! */
export function getRoadElevationAt(x: number, z: number, currentY?: number): number {
  let bestH = 0;
  let bestDiff = currentY !== undefined ? Math.abs(0 - currentY) : Infinity;

  // Check Marudhamalai & Ooty curved hairpin ghat roads first!
  const ghat = queryGhatRoadAt(x, z, currentY);
  if (ghat.onGhat) {
    if (currentY === undefined) {
      bestH = Math.max(bestH, ghat.y);
    } else {
      const diff = Math.abs(ghat.y - currentY);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestH = ghat.y;
      }
    }
  } else {
    // Solid carved mountain terrain height fallback so vehicles NEVER pass through hillsides like ghosts!
    const hill = sampleHillTerrainHeight(x, z);
    if (hill.inHill) {
      if (currentY === undefined) bestH = Math.max(bestH, hill.y);
      else if (Math.abs(hill.y - currentY) < 18) bestH = hill.y;
    }
  }

  for (const seg of ROAD_SEGMENTS) {
    if (!seg.elevation) continue;
    const hw = seg.width * 0.5 + 0.5;
    const perp = seg.axis === 'x' ? Math.abs(z - seg.coord) : Math.abs(x - seg.coord);
    if (perp > hw) continue;
    const along = seg.axis === 'x' ? x : z;
    const e0 = seg.elevation.elevFrom ?? seg.from;
    const e1 = seg.elevation.elevTo ?? seg.to;
    if (along <= e0 || along >= e1) continue;
    const ramp = seg.elevation.rampLen;
    const t = Math.min((along - e0) / ramp, (e1 - along) / ramp, 1);
    const h = seg.elevation.peakY * smoothStep(t);
    if (currentY === undefined) {
      if (h > bestH) bestH = h;
    } else {
      const diff = Math.abs(h - currentY);
      if (diff < 2.6 && diff < bestDiff) {
        bestDiff = diff;
        bestH = h;
      }
    }
  }
  return bestH;
}

/** Keeps vehicles riding on an elevated flyover/bridge OR high mountain ghat road safely inside parapet walls */
export function clampToFlyoverDeck(x: number, z: number, currentY: number, margin = 1.15): { x: number; z: number } {
  if (currentY < 0.45) return { x, z };
  // Check mountain ghat switchbacks first
  if (x < -1045 || z < -700) {
    return clampToGhatRoad(x, z, currentY, margin);
  }
  for (const seg of ROAD_SEGMENTS) {
    if (!seg.elevation) continue;
    const e0 = seg.elevation.elevFrom ?? seg.from;
    const e1 = seg.elevation.elevTo ?? seg.to;
    const along = seg.axis === 'x' ? x : z;
    if (along <= e0 + 4 || along >= e1 - 4) continue;
    const ramp = seg.elevation.rampLen;
    const t = Math.min((along - e0) / ramp, (e1 - along) / ramp, 1);
    const h = seg.elevation.peakY * smoothStep(t);
    if (Math.abs(h - currentY) > 2.6) continue;
    const hw = seg.width * 0.5 - margin;
    if (seg.axis === 'x' && Math.abs(z - seg.coord) < seg.width * 0.5 + 1.6) {
      return { x, z: Math.max(seg.coord - hw, Math.min(seg.coord + hw, z)) };
    }
    if (seg.axis === 'z' && Math.abs(x - seg.coord) < seg.width * 0.5 + 1.6) {
      return { x: Math.max(seg.coord - hw, Math.min(seg.coord + hw, x)), z };
    }
  }
  return { x, z };
}

/** Returns true if (x, z) is on a ground-level, elevated, or mountain ghat road corridor */
export function isOnAnyRoad(x: number, z: number, extraMargin = 1.5): boolean {
  if (x < -1045 && z > -500 && z < -250) return true; // Keep Marudhamalai hill massif clear of flat city boxes
  if (z < -690 && x > -950 && x < -380) return true; // Keep Ooty mountain ghat clear of flat city boxes
  if (queryGhatRoadAt(x, z).onGhat) return true;
  for (const seg of ROAD_SEGMENTS) {
    if (seg.axis === 'x') {
      if (x >= seg.from - extraMargin && x <= seg.to + extraMargin && Math.abs(z - seg.coord) <= seg.width * 0.5 + extraMargin) {
        return true;
      }
    } else {
      if (z >= seg.from - extraMargin && z <= seg.to + extraMargin && Math.abs(x - seg.coord) <= seg.width * 0.5 + extraMargin) {
        return true;
      }
    }
  }
  return false;
}

/** Finds nearest district/landmark name for HUD display */
export function getNearestDistrict(x: number, z: number): LandmarkDef {
  let best = LANDMARKS[0];
  let bestD = Infinity;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < bestD) {
      bestD = d;
      best = lm;
    }
  }
  return best;
}

export interface WaypointPt {
  x: number;
  z: number;
}

const MAJOR_XS = [-1020, -680, -340, 380, 680, 980, 1180];
const MAJOR_ZS = [-680, -360, 0, 360, 680];

function snapNearest(val: number, list: number[]): number {
  let best = list[0];
  let bestD = Infinity;
  for (const v of list) {
    const d = Math.abs(v - val);
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}

/** Computes clean road-following orthogonal GPS waypoints between two points in the Coimbatore–Chennai grid */
export function computeRoadWaypoints(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): WaypointPt[] {
  const pts: WaypointPt[] = [{ x: fromX, z: fromZ }];
  const startRoadX = snapNearest(fromX, MAJOR_XS);
  const endRoadX = snapNearest(toX, MAJOR_XS);
  const startRoadZ = snapNearest(fromZ, MAJOR_ZS);
  const endRoadZ = snapNearest(toZ, MAJOR_ZS);

  // If crossing between Coimbatore (x < -150) & Chennai (x > 200), route across the NH-48 Skyway Bridge (z = 0)!
  const crossesCities =
    (fromX < -150 && toX > 200) || (fromX > 200 && toX < -150);

  const pushUnique = (x: number, z: number) => {
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(prev.x - x, prev.z - z) > 6) {
      pts.push({ x, z });
    }
  };

  // Special smooth curved GPS routing UP / DOWN Marudhamalai & Ooty hairpin malai roads!
  const isMaruFrom = fromX < -1065;
  const isMaruTo = toX < -1065;
  const isOotyFrom = fromZ < -730;
  const isOotyTo = toZ < -730;

  if (isMaruTo && !isMaruFrom) {
    pushUnique(startRoadX, fromZ);
    pushUnique(-1020, -360);
    for (const mp of getGhatMinimapPoints(MARUDHAMALAI_GHAT, 10)) {
      if (mp.x <= -1056) pushUnique(mp.x, mp.z);
      if (Math.hypot(mp.x - toX, mp.z - toZ) < 26) break;
    }
    pushUnique(toX, toZ);
    return pts;
  }
  if (isMaruFrom && !isMaruTo) {
    // Follow the downhill RETURN road back around behind the temple to bottom!
    const allM = getGhatMinimapPoints(MARUDHAMALAI_GHAT, 10);
    let started = false;
    for (const mp of allM) {
      if (!started && mp.x < -1440 && mp.z < -330) started = true;
      if (started) pushUnique(mp.x, mp.z);
    }
    pushUnique(-1020, -360);
    pushUnique(endRoadX, -360);
    pushUnique(endRoadX, toZ);
    pushUnique(toX, toZ);
    return pts;
  }
  if (isOotyTo && !isOotyFrom) {
    pushUnique(startRoadX, fromZ);
    pushUnique(-680, -680);
    for (const op of getGhatMinimapPoints(OOTY_GHAT, 14)) {
      pushUnique(op.x, op.z);
      if (Math.hypot(op.x - toX, op.z - toZ) < 38) break;
    }
    pushUnique(toX, toZ);
    return pts;
  }
  if (isOotyFrom && !isOotyTo) {
    // Follow the Ooty scenic downhill RETURN road back to Mettupalayam!
    const allO = getGhatMinimapPoints(OOTY_GHAT, 14);
    let started = false;
    for (const op of allO) {
      if (!started && op.z < -1285 && op.x > -690) started = true;
      if (started) pushUnique(op.x, op.z);
    }
    pushUnique(-680, -680);
    pushUnique(endRoadX, -680);
    pushUnique(endRoadX, toZ);
    pushUnique(toX, toZ);
    return pts;
  }

  if (crossesCities) {
    pushUnique(startRoadX, fromZ);
    pushUnique(startRoadX, 0);
    pushUnique(endRoadX, 0);
    pushUnique(endRoadX, toZ);
  } else if (Math.abs(fromX - toX) < 16 || Math.abs(fromZ - toZ) < 16) {
    // Same straight corridor — direct!
    pushUnique(toX, toZ);
  } else {
    // Clean L / Z grid route along main avenues
    const dX = Math.abs(fromX - startRoadX);
    const dZ = Math.abs(fromZ - startRoadZ);
    if (dX <= dZ) {
      pushUnique(startRoadX, fromZ);
      pushUnique(startRoadX, endRoadZ);
      pushUnique(toX, endRoadZ);
    } else {
      pushUnique(fromX, startRoadZ);
      pushUnique(endRoadX, startRoadZ);
      pushUnique(endRoadX, toZ);
    }
  }
  pushUnique(toX, toZ);
  return pts;
}

/** Generates a realistic long-distance Coimbatore ↔ Chennai Rapido-style job with guaranteed fresh locations */
export function generateRideJob(
  playerX: number,
  playerZ: number,
  vehicleClass: 'bike' | 'auto' | 'pajero',
  serial: number,
  forceLongDistance = true,
  exclude?: { lastPickupId?: string; lastDropoffId?: string; usedPairs?: Set<string> },
): RideJobDef {
  const selectable = LANDMARKS.filter((l) => l.category !== 'crossing');
  // Exclude last pickup & dropoff so consecutive rides are ALWAYS fresh different locations!
  const freshPickups = selectable.filter(
    (l) => l.id !== exclude?.lastPickupId && l.id !== exclude?.lastDropoffId,
  );
  const pickupSource = freshPickups.length >= 2 ? freshPickups : selectable;
  const sortedByPlayer = [...pickupSource].sort(
    (a, b) => Math.hypot(a.x - playerX, a.z - playerZ) - Math.hypot(b.x - playerX, b.z - playerZ),
  );
  // Rotate through nearest 8 pickup spots so players visit different hubs around both cities
  const pickupPool = sortedByPlayer.slice(0, Math.min(8, sortedByPlayer.length));
  const pickup = pickupPool[(serial + Math.floor(Math.random() * pickupPool.length)) % pickupPool.length];

  // Strongly favor LONG-DISTANCE drops (especially Coimbatore ↔ Chennai inter-city!) & unseen pairs
  const candidates = selectable.filter((l) => {
    if (l.id === pickup.id) return false;
    if (l.id === exclude?.lastDropoffId && selectable.length > 2) return false;
    const d = Math.hypot(l.x - pickup.x, l.z - pickup.z);
    if (forceLongDistance) return d >= 650;
    return d >= 380;
  });
  const unseenCandidates = exclude?.usedPairs
    ? candidates.filter((l) => !exclude.usedPairs!.has(`${pickup.id}->${l.id}`))
    : candidates;
  const poolBase = unseenCandidates.length > 0 ? unseenCandidates : candidates;
  const crossCity = poolBase.filter((l) => l.zone !== pickup.zone && l.zone !== 'bridge');
  const pool =
    crossCity.length > 0 && Math.random() < 0.8
      ? crossCity
      : poolBase.length > 0
      ? poolBase
      : selectable.filter((l) => l.id !== pickup.id);
  const dropoff = pool[Math.floor(Math.random() * pool.length)];

  // Compute accurate road-grid route distance!
  const routePts = computeRoadWaypoints(pickup.x, pickup.z, dropoff.x, dropoff.z);
  let routeMeters = 0;
  for (let i = 1; i < routePts.length; i++) {
    routeMeters += Math.hypot(routePts[i].x - routePts[i - 1].x, routePts[i].z - routePts[i - 1].z);
  }
  const distMeters = Math.max(400, Math.round(routeMeters));
  const distKm = Math.round((distMeters / 1000) * 10) / 10;

  // Vehicle class multiplier (Rapido Bike / Pushpa Auto / Pushpa Prime Pajero)
  const mult = vehicleClass === 'pajero' ? 2.4 : vehicleClass === 'auto' ? 1.55 : 1.0;
  const perKm = vehicleClass === 'pajero' ? 240 : vehicleClass === 'auto' ? 155 : 105;
  const baseFare = Math.round((85 * mult + distKm * perKm) / 10) * 10;

  const isInterCity =
    (pickup.zone === 'coimbatore' && dropoff.zone === 'chennai') ||
    (pickup.zone === 'chennai' && dropoff.zone === 'coimbatore');

  const name = PASSENGER_NAMES[(serial * 7 + Math.floor(Math.random() * PASSENGER_NAMES.length)) % PASSENGER_NAMES.length];
  const rating = Math.round((4.5 + Math.random() * 0.5) * 10) / 10;
  const vehicleLabel =
    vehicleClass === 'pajero' ? 'Pushpa Prime SUV' : vehicleClass === 'auto' ? 'Pushpa 2 Auto' : 'Rapido Bike';

  return {
    id: `PRR-${1000 + serial}-${Math.floor(10 + Math.random() * 89)}`,
    passengerName: name,
    rating,
    pickup,
    dropoff,
    distanceMeters: distMeters,
    distanceKm: distKm,
    baseFare,
    vehicleLabel,
    phase: 'offered',
    startedAt: 0,
    tipBonus: 0,
    tag: isInterCity ? 'INTER-CITY' : distMeters >= 1100 ? 'LONG DISTANCE' : 'EXPRESS',
  };
}
