import * as THREE from 'three';
import { buildMunicipalTree, type SmartPedActor } from './gandhipuram';
import { signTexture } from './models';
import { getTexturePack } from './textures';

const PI = Math.PI;

export type DistrictId =
  | 'crosscut'
  | 'valankulam'
  | 'textile'
  | 'avinashi'
  | 'marudhamalai'
  | 'racecourse'
  | 'ooty';

export interface DistrictDef {
  id: DistrictId;
  name: string;
  tamil: string;
  color: string;
  badgeBg: string;
  vibe: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Real-world Greater Coimbatore directional layout (North=Mettupalayam/Ooty, West=Marudhamalai/R.S. Puram,
 *  Center=Gandhipuram/Cross Cut/100 Ft, East=Avinashi Rd/Lakshmi Mills/Peelamedu/Airport CJB,
 *  SE=Race Course, South=Town Hall/Ukkadam/Valankulam Lake). */
export const COIMBATORE_DISTRICTS: ReadonlyArray<DistrictDef> = [
  {
    id: 'crosscut',
    name: 'Cross Cut & Hub',
    tamil: 'காந்திபுரம் & கிராஸ் கட்',
    color: '#f6c927',
    badgeBg: '#3a2d08',
    vibe: 'Bus stand, Pothys, BrookeFields & Clock Tower',
    minX: -155,
    maxX: 132,
    minZ: -255,
    maxZ: 262,
  },
  {
    id: 'valankulam',
    name: 'Valankulam Lake',
    tamil: 'வாலாங்குளம் ஏரி',
    color: '#38bdf8',
    badgeBg: '#0b2d44',
    vibe: 'Marine Drive promenade, Floating Bridge & Ukkadam Market',
    minX: -315,
    maxX: 315,
    minZ: 262,
    maxZ: 425,
  },
  {
    id: 'textile',
    name: 'Textile & IT Corridor',
    tamil: 'லக்ஷ்மி மில்ஸ் & பீளமேடு',
    color: '#f97316',
    badgeBg: '#3f1e08',
    vibe: 'Lakshmi Mills, Fun Republic, PSG & Flyover',
    minX: 132,
    maxX: 290,
    minZ: -160,
    maxZ: 262,
  },
  {
    id: 'avinashi',
    name: 'Avinashi Hwy · CJB',
    tamil: 'அவிநாசி நெடுஞ்சாலை',
    color: '#4ade80',
    badgeBg: '#0d361d',
    vibe: 'NH-544 expressway, Airport T1 jets & Kaniyur Toll',
    minX: 290,
    maxX: 410,
    minZ: -160,
    maxZ: 262,
  },
  {
    id: 'marudhamalai',
    name: 'Marudhamalai & R.S. Puram',
    tamil: 'மருதமலை & ஆர்.எஸ்.புரம்',
    color: '#fbbf24',
    badgeBg: '#3b2407',
    vibe: 'BrookeFields, DB Road, Vadavalli & Hill Temple',
    minX: -385,
    maxX: -155,
    minZ: -160,
    maxZ: 262,
  },
  {
    id: 'racecourse',
    name: 'Race Course Loop',
    tamil: 'ரேஸ் கோர்ஸ்',
    color: '#f472b6',
    badgeBg: '#3c132a',
    vibe: 'Thomas Park, fairy-lit rain trees & heritage pavilion',
    minX: 148,
    maxX: 290,
    minZ: 12,
    maxZ: 130,
  },
  {
    id: 'ooty',
    name: 'Ooty Foothills · NH-181',
    tamil: 'நீலகிரி அடிவாரம்',
    color: '#2dd4bf',
    badgeBg: '#0b3532',
    vibe: 'Mettupalayam Rd, tea factory & eucalyptus slopes',
    minX: -165,
    maxX: 165,
    minZ: -440,
    maxZ: -255,
  },
];

export interface UnifiedLandmarkDef {
  id: string;
  district: DistrictId;
  name: string;
  tamil: string;
  desc: string;
  keyNum: string;
  primary: boolean;
  x: number;
  z: number;
  yaw: number;
  pickupX: number;
  pickupZ: number;
}

export const UNIFIED_LANDMARKS: ReadonlyArray<UnifiedLandmarkDef> = [
  // Exact 14 primary Coimbatore checkpoints
  { id: 'gandhipuram', district: 'crosscut', name: 'Gandhipuram', tamil: 'காந்திபுரம்', desc: 'Central TNSTC bus terminus & shops', keyNum: '1', primary: true, x: -6.2, z: -64, yaw: 0, pickupX: -12.8, pickupZ: -64 },
  { id: 'brookefields', district: 'marudhamalai', name: 'BrookeFields Mall', tamil: 'ப்ரூக்ஃபீல்ட்ஸ் மால்', desc: 'SPAR, PVR & Pantaloons mall plaza', keyNum: '2', primary: true, x: -145, z: 68, yaw: 0, pickupX: -149.5, pickupZ: 68 },
  { id: 'townhall', district: 'crosscut', name: 'Town Hall Clock Tower', tamil: 'டவுன் ஹால்', desc: 'Victoria Town Hall & gold bazaar', keyNum: '3', primary: true, x: 6.2, z: 176, yaw: PI, pickupX: 12.8, pickupZ: 176 },
  { id: 'valankulam', district: 'valankulam', name: 'Valankulam Promenade', tamil: 'வாலாங்குளம் ஏரி', desc: 'Palm-lined Marine Drive lakefront', keyNum: '4', primary: true, x: -68, z: 386, yaw: -PI * 0.5, pickupX: -68, pickupZ: 381.2 },
  { id: 'floatingbridge', district: 'valankulam', name: 'Floating Bridge', tamil: 'மிதக்கும் பாலம்', desc: 'Drivable timber bridge across lake', keyNum: '5', primary: true, x: 70, z: 386, yaw: 0, pickupX: 62, pickupZ: 386 },
  { id: 'lakshmimills', district: 'textile', name: 'Lakshmi Mills', tamil: 'லக்ஷ்மி மில்ஸ்', desc: 'Westside, Croma & brick mill plaza', keyNum: '6', primary: true, x: 145, z: 184, yaw: 0, pickupX: 149.5, pickupZ: 184 },
  { id: 'gandhipuramflyover', district: 'crosscut', name: 'Gandhipuram Flyover', tamil: 'காந்திபுரம் மேம்பாலம்', desc: 'Elevated flyover over 100 Feet Rd', keyNum: '7', primary: true, x: 56, z: -145, yaw: -PI * 0.5, pickupX: 56, pickupZ: -130.5 },
  { id: 'avinashihwy', district: 'textile', name: 'Avinashi Hwy Start', tamil: 'அவிநாசி சாலை', desc: 'Peelamedu, Fun Republic & KMCH', keyNum: '8', primary: true, x: 218, z: -5.5, yaw: -PI * 0.5, pickupX: 218, pickupZ: -12 },
  { id: 'airport', district: 'avinashi', name: 'Airport T1 · CJB', tamil: 'கோவை விமான நிலையம்', desc: 'Glass terminal, runway & live jets', keyNum: '9', primary: true, x: 295, z: 42, yaw: 0, pickupX: 289.5, pickupZ: 42 },
  { id: 'kaniyur', district: 'avinashi', name: 'Kaniyur Toll Plaza', tamil: 'கணியூர் சுங்கச்சாவடி', desc: 'Open FASTag NH-544 toll lanes', keyNum: '0', primary: true, x: 295, z: -72, yaw: 0, pickupX: 289.5, pickupZ: -72 },
  { id: 'ghatfoothills', district: 'marudhamalai', name: 'Ghat Foothills', tamil: 'மலை அடிவாரம்', desc: 'Vadavalli checkpost & flower stalls', keyNum: 'G', primary: true, x: -295, z: 72, yaw: 0, pickupX: -289.5, pickupZ: 72 },
  { id: 'marudhamalai', district: 'marudhamalai', name: 'Marudhamalai Temple', tamil: 'மருதமலை கோவில்', desc: 'Golden-cream Murugan hill gopuram', keyNum: 'M', primary: true, x: -295, z: -82, yaw: 0, pickupX: -289.5, pickupZ: -82 },
  { id: 'racecourse', district: 'racecourse', name: 'Race Course Pavilion', tamil: 'ரேஸ் கோர்ஸ்', desc: 'Thomas Park, oval track & rain trees', keyNum: 'R', primary: true, x: 145, z: 74, yaw: 0, pickupX: 149.5, pickupZ: 74 },
  { id: 'nilgiritea', district: 'ooty', name: 'Nilgiri Tea Bend', tamil: 'நீலகிரி தேயிலை மலை', desc: 'Tea factory, chocolates & mist slopes', keyNum: 'N', primary: true, x: -68, z: -385, yaw: -PI * 0.5, pickupX: -68, pickupZ: -380 },

  // Hub stops across Cross Cut, Railway LC Gate, VOC Park & Ukkadam
  { id: 'crosscut', district: 'crosscut', name: 'Cross Cut Market', tamil: 'கிராஸ் கட் சந்தை', desc: 'Pothys, Sri Devi & street food', keyNum: 'C', primary: false, x: -5.5, z: 42, yaw: 0, pickupX: -12.6, pickupZ: 42 },
  { id: 'lcgate', district: 'crosscut', name: 'Gandhipuram LC Gate', tamil: 'ரயில்வே கேட்', desc: '25-coach Southern Railway crossing', keyNum: 'L', primary: false, x: -5.5, z: -178, yaw: 0, pickupX: -12.6, pickupZ: -176 },
  { id: 'vocpark', district: 'crosscut', name: 'VOC Park & Zoo', tamil: 'வ.உ.சி பூங்கா', desc: 'Green central park & entrance arch', keyNum: 'V', primary: false, x: -62, z: 264, yaw: -PI * 0.5, pickupX: -62, pickupZ: 258.5 },
  { id: 'ukkadam', district: 'valankulam', name: 'Ukkadam Junction', tamil: 'உக்கடம் சந்திப்பு', desc: 'Ukkadam Bus Stand & Periyar Market', keyNum: 'U', primary: false, x: -190, z: 264, yaw: -PI * 0.5, pickupX: -190, pickupZ: 258.5 },
];

export interface UnifiedRoadAxis {
  name: string;
  tamil: string;
  pos: number;
  width: number;
  medianW: number;
  dir: 'NS' | 'EW';
  min: number;
  max: number;
}

/** 5 continuous North-South spines — every road connects cleanly into EW avenues with zero stubs! */
export const UNIFIED_NS_ROADS: ReadonlyArray<UnifiedRoadAxis> = [
  { name: 'Marudhamalai · Vadavalli Rd', tamil: 'மருதமலை மலைப்பாதை', pos: -300, width: 18, medianW: 2.0, dir: 'NS', min: -150, max: 280 },
  { name: 'Brookebond · Mettupalayam Rd', tamil: 'ப்ரூக்பாண்ட் · மேட்டுப்பாளையம்', pos: -140, width: 18, medianW: 2.0, dir: 'NS', min: -399, max: 399 },
  { name: 'Dr. Nanjappa · Main Blvd', tamil: 'டாக்டர் நஞ்சப்பா சாலை', pos: 0, width: 24, medianW: 2.6, dir: 'NS', min: -399, max: 399 },
  { name: 'Sathy · Race Course Rd', tamil: 'சத்தி · ரேஸ் கோர்ஸ் சாலை', pos: 140, width: 18, medianW: 2.0, dir: 'NS', min: -399, max: 399 },
  { name: 'Avinashi Hwy · Airport CJB', tamil: 'அவிநாசி நெடுஞ்சாலை', pos: 300, width: 20, medianW: 2.2, dir: 'NS', min: -150, max: 399 },
];

/** 7 continuous East-West avenues — full grid connections for smooth left/right/U-turns! */
export const UNIFIED_EW_ROADS: ReadonlyArray<UnifiedRoadAxis> = [
  { name: 'Ooty Foothills · NH-181', tamil: 'ஊட்டி அடிவாரம் சாலை', pos: -390, width: 18, medianW: 2.0, dir: 'EW', min: -149, max: 149 },
  { name: 'North Station · Thudiyalur Loop', tamil: 'வடக்கு ரயில்வே சாலை', pos: -275, width: 18, medianW: 2.0, dir: 'EW', min: -149, max: 149 },
  { name: '100 Feet · Flyover Corridor', tamil: '100 அடி சாலை · மேம்பாலம்', pos: -140, width: 20, medianW: 2.2, dir: 'EW', min: -309, max: 310 },
  { name: 'Cross Cut · Avinashi Rd', tamil: 'கிராஸ் கட் · அவிநாசி', pos: 0, width: 22, medianW: 2.4, dir: 'EW', min: -309, max: 310 },
  { name: 'Town Hall · Race Course Rd', tamil: 'டவுன் ஹால் · ரேஸ் கோர்ஸ்', pos: 140, width: 20, medianW: 2.2, dir: 'EW', min: -309, max: 310 },
  { name: 'Ukkadam Bypass · Trichy Rd', tamil: 'உக்கடம் · திருச்சி சாலை', pos: 270, width: 20, medianW: 2.2, dir: 'EW', min: -309, max: 310 },
  { name: 'Valankulam Marine Drive', tamil: 'வாலாங்குளம் ஏரி சாலை', pos: 390, width: 18, medianW: 0.0, dir: 'EW', min: -149, max: 310 },
];

export interface UnifiedPitStopDef {
  id: string;
  kind: 'petrol' | 'coffee';
  name: string;
  tamil: string;
  x: number;
  z: number;
  rotY: number;
}

/** Positioned cleanly along dedicated roadside layby setbacks — zero overlap with block slabs or stalls! */
export const UNIFIED_PIT_STOPS: ReadonlyArray<UnifiedPitStopDef> = [
  { id: 'ps_crosscut', kind: 'petrol', name: 'IndianOil Cross Cut', tamil: 'பெட்ரோல் பங்க்', x: 16.2, z: 68, rotY: -PI * 0.5 },
  { id: 'ps_100ft', kind: 'petrol', name: 'BPCL 100 Feet Bunk', tamil: 'பெட்ரோல் பங்க்', x: -72, z: -154.5, rotY: 0 },
  { id: 'ps_avinashi', kind: 'petrol', name: 'Shell Avinashi Hwy', tamil: 'ஷெல் பெட்ரோல்', x: 224, z: -15.5, rotY: 0 },
  { id: 'ps_ghat', kind: 'petrol', name: 'HP Marudhamalai Bunk', tamil: 'மலைப் பாதை பெட்ரோல்', x: -286, z: 24, rotY: -PI * 0.5 },
  { id: 'ps_bus_tea', kind: 'coffee', name: 'Kovai Filter Kaapi', tamil: 'பில்டர் காபி கடை', x: 16.2, z: -68, rotY: -PI * 0.5 },
  { id: 'ps_rs_tea', kind: 'coffee', name: 'Annapoorna DB Road', tamil: 'அன்னபூர்ணா காபி', x: -224, z: 155.5, rotY: PI },
  { id: 'ps_nilgiri_tea', kind: 'coffee', name: 'Nilgiri Estate Chai', tamil: 'நீலகிரி டீ கடை', x: 64, z: -376, rotY: PI },
  { id: 'ps_lake_tea', kind: 'coffee', name: 'Valankulam Lake Kaapi', tamil: 'ஏரிக்கரை காபி', x: -84, z: 376, rotY: 0 },
];

export function getDistrictAt(x: number, z: number): DistrictDef {
  if (x >= 148 && x <= 290 && z >= 12 && z <= 130) {
    return COIMBATORE_DISTRICTS.find((d) => d.id === 'racecourse')!;
  }
  for (const d of COIMBATORE_DISTRICTS) {
    if (d.id === 'racecourse' || d.id === 'crosscut') continue;
    if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) return d;
  }
  return COIMBATORE_DISTRICTS[0];
}

export interface FlyoverDef {
  id: 'gandhipuram' | 'avinashi';
  name: string;
  tamil: string;
  z: number;
  halfW: number;
  xStart: number;
  xDeckStart: number;
  xDeckEnd: number;
  xEnd: number;
  height: number;
}

/** Two real-world Coimbatore elevated flyovers that players can drive up, cruise over, AND pass underneath! */
export const FLYOVER_DEFS: ReadonlyArray<FlyoverDef> = [
  {
    id: 'gandhipuram',
    name: 'Gandhipuram Elevated Flyover',
    tamil: 'காந்திபுரம் மேம்பாலம்',
    z: -140,
    halfW: 4.5,
    xStart: -122,
    xDeckStart: -72,
    xDeckEnd: 72,
    xEnd: 122,
    height: 6.8,
  },
  {
    id: 'avinashi',
    name: 'Avinashi Rd Elevated Expressway',
    tamil: 'அவிநாசி மேம்பாலம்',
    z: 0,
    halfW: 4.5,
    xStart: 156,
    xDeckStart: 186,
    xDeckEnd: 254,
    xEnd: 284,
    height: 6.0,
  },
];

/** Exact smooth cosine ramp height & X-slope on a flyover deck. */
export function evalFlyoverDeck(f: FlyoverDef, x: number): { y: number; slopeX: number } {
  if (x <= f.xStart || x >= f.xEnd) return { y: 0, slopeX: 0 };
  if (x >= f.xDeckStart && x <= f.xDeckEnd) return { y: f.height, slopeX: 0 };
  if (x < f.xDeckStart) {
    const len = f.xDeckStart - f.xStart;
    const t = (x - f.xStart) / len;
    return {
      y: f.height * 0.5 * (1 - Math.cos(PI * t)),
      slopeX: (f.height * 0.5 * PI * Math.sin(PI * t)) / len,
    };
  }
  const len = f.xEnd - f.xDeckEnd;
  const t = (x - f.xDeckEnd) / len;
  return {
    y: f.height * 0.5 * (1 + Math.cos(PI * t)),
    slopeX: -(f.height * 0.5 * PI * Math.sin(PI * t)) / len,
  };
}

/** Gently arched timber deck height on Valankulam Floating Bridge. */
export function evalFloatingBridgeHeight(x: number, z: number): { y: number; slopeZ: number } {
  if (Math.abs(x - 70) > 6.2 || z < 272 || z > 388) return { y: 0, slopeZ: 0 };
  const len = 116;
  const t = (z - 272) / len;
  const amp = 0.68;
  return {
    y: 0.14 + amp * Math.sin(PI * t),
    slopeZ: (amp * PI * Math.cos(PI * t)) / len,
  };
}

export interface DistrictAnimHandle {
  update: (worldTime: number, dt: number, weather: 'morning' | 'evening' | 'monsoon' | 'night') => void;
  dispose: () => void;
}

interface BoxColliderLike {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Builds all 7 structured, non-overlapping Greater Coimbatore districts with real roadside shops,
 * Indian ad hoardings, flowering trees/vegetation, two DRIVABLE elevated flyovers, live Race Course
 * joggers, soaring lake birds, and the arched Floating Bridge!
 */
export function buildCoimbatoreDistrictLandmarks(
  scene: THREE.Scene,
  colliders: BoxColliderLike[],
  _smartPeds: SmartPedActor[],
  lampTransforms: Array<{ x: number; z: number }>,
): DistrictAnimHandle {
  const pack = getTexturePack();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { ownedGeos.push(g); return g; };
  const trackMat = <T extends THREE.Material>(m: T): T => { ownedMats.push(m); return m; };
  const trackTex = <T extends THREE.Texture>(t: T): T => { ownedTexs.push(t); return t; };

  const concreteMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xd0c9bc,
    normalMap: pack.sidewalkNormal,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughness: 0.86,
    metalness: 0.05,
  }));
  const darkConcreteMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x565b62,
    normalMap: pack.asphaltNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.84,
    metalness: 0.08,
  }));
  const paverMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xdfd5c4,
    map: pack.routeSidewalks[0],
    normalMap: pack.sidewalkNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.88,
  }));
  const millBrickMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x9b4030,
    normalMap: pack.brickNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.88,
    metalness: 0.02,
  }));
  const itGlassMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0x1d3f5e,
    roughness: 0.14,
    metalness: 0.78,
    reflectivity: 0.95,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.55,
  }));
  const airportSilverMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xdce3e9,
    roughness: 0.24,
    metalness: 0.76,
    envMapIntensity: 1.45,
  }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf4c44e,
    roughness: 0.28,
    metalness: 0.86,
    envMapIntensity: 1.35,
  }));
  const creamPlasterMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf1e7d2,
    normalMap: pack.facadeNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.82,
  }));
  const sandPlasterMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xe3cfad,
    normalMap: pack.facadeNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.86,
  }));
  const mintPlasterMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xcbe0d2,
    normalMap: pack.facadeNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.84,
  }));
  const terraPlasterMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xd99e7c,
    normalMap: pack.facadeNormal,
    normalScale: new THREE.Vector2(0.44, 0.44),
    roughness: 0.86,
  }));
  const woodDeckMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x8b5e3c,
    normalMap: pack.barkNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88,
  }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x3b4652,
    roughness: 0.34,
    metalness: 0.78,
    envMapIntensity: 1.3,
  }));
  const graniteMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x767470,
    normalMap: pack.sidewalkNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.92,
  }));
  const teaGreenMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x2e7d32,
    normalMap: pack.barkNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.88,
  }));
  const teaBrightMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x4ca64a,
    normalMap: pack.barkNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.85,
  }));
  const redEarthMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xae5c42,
    map: pack.konguSoil,
    roughness: 0.95,
  }));
  const hazardStripeMat = trackMat(new THREE.MeshStandardMaterial({
    map: trackTex(signTexture('////  ////  ////  ////', '#f6c927', '#1a1815')),
    roughness: 0.75,
  }));
  const fairyBulbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe49c }));
  const neonCyanMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x45e6ff }));
  const beaconRedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b24 }));
  const fastagGreenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const buoyOrangeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));

  const waterMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0x1e607d,
    roughness: 0.14,
    metalness: 0.68,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.65,
    normalMap: pack.asphaltNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
  }));

  const shopMats = [creamPlasterMat, sandPlasterMat, mintPlasterMat, terraPlasterMat];
  const awningMats = [0x1c7ed6, 0x146b47, 0xd9480f, 0x9c2222, 0x6b21a8].map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 })),
  );

  /** Places a clean raised sidewalk block slab (only collider inside, clear road margin outside!) */
  const addDistrictSlab = (minX: number, maxX: number, minZ: number, maxZ: number, isGrass = false) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const slab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 0.16, d)),
      isGrass ? teaGreenMat : paverMat,
    );
    slab.position.set(cx, 0.08, cz);
    slab.receiveShadow = true;
    scene.add(slab);
    colliders.push({ minX: minX + 0.4, maxX: maxX - 0.4, minZ: minZ + 0.4, maxZ: maxZ - 0.4 });
  };

  /** Builds a real named Coimbatore roadside shop / showroom building with awning, glowing sign, and upper floors! */
  const addNamedShop = (
    x: number,
    z: number,
    rotY: number,
    w: number,
    d: number,
    h: number,
    label: string,
    bg: string,
    fg: string,
    seed: number,
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0.16, z);
    g.rotation.y = rotY;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), shopMats[seed % shopMats.length]);
    body.position.y = h * 0.5;
    const groundGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w * 0.88, 3.1, 0.16)),
      itGlassMat,
    );
    groundGlass.position.set(0, 1.65, d * 0.5 + 0.05);
    const awning = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w * 0.94, 0.16, 1.9)),
      awningMats[seed % awningMats.length],
    );
    awning.position.set(0, 3.45, d * 0.5 + 0.85);
    awning.rotation.x = 0.2;
    const sTex = trackTex(signTexture(label, bg, fg));
    const signBoard = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(Math.min(w * 0.94, 15.5), 1.65)),
      trackMat(new THREE.MeshBasicMaterial({ map: sTex })),
    );
    signBoard.position.set(0, 4.45, d * 0.5 + 0.16);
    const parapet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.6, 0.75, d + 0.6)),
      concreteMat,
    );
    parapet.position.y = h + 0.36;
    // Upper floor window strip
    if (h >= 8) {
      const winBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w * 0.86, 1.6, 0.14)),
        itGlassMat,
      );
      winBand.position.set(0, 7.2, d * 0.5 + 0.05);
      g.add(winBand);
    }
    if (h >= 12) {
      const winBand2 = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w * 0.86, 1.6, 0.14)),
        itGlassMat,
      );
      winBand2.position.set(0, 10.6, d * 0.5 + 0.05);
      g.add(winBand2);
    }
    g.add(body, groundGlass, awning, signBoard, parapet);
    scene.add(g);
  };

  /** Overhead steel TN highway gantry placed ONLY with pillars safely outside asphalt road lanes! */
  const addGantrySign = (x: number, z: number, rotY: number, width: number, text: string, bg: string, fg: string) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const pGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.34, 7.4, 8));
    const pL = new THREE.Mesh(pGeo, steelMat);
    pL.position.set(-width * 0.5, 3.7, 0);
    const pR = new THREE.Mesh(pGeo, steelMat);
    pR.position.set(width * 0.5, 3.7, 0);
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.8, 0.42, 0.42)), steelMat);
    bar.position.set(0, 7.0, 0);
    const sTex = trackTex(signTexture(text, bg, fg));
    const sMat = trackMat(new THREE.MeshBasicMaterial({ map: sTex }));
    const boardF = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width * 0.88, 1.6)), sMat);
    boardF.position.set(0, 7.0, 0.26);
    const boardB = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width * 0.88, 1.6)), sMat);
    boardB.position.set(0, 7.0, -0.26);
    boardB.rotation.y = PI;
    g.add(pL, pR, bar, boardF, boardB);
    scene.add(g);
  };

  const palmTrunkMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x7b5c43,
    normalMap: pack.barkNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.94,
  }));
  const palmLeafMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x2e6f2d,
    roughness: 0.78,
    side: THREE.DoubleSide,
  }));
  const palmTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 8.6, 7));
  const palmFrondGeo = trackGeo(new THREE.ConeGeometry(0.75, 4.4, 4));
  const addPalm = (x: number, z: number, y = 0, leanSeed = 1) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.z = Math.sin(leanSeed * 3.1) * 0.14;
    const tr = new THREE.Mesh(palmTrunkGeo, palmTrunkMat);
    tr.position.y = 4.3;
    g.add(tr);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2 + leanSeed;
      const fr = new THREE.Mesh(palmFrondGeo, palmLeafMat);
      fr.position.set(Math.cos(a) * 1.4, 8.4, Math.sin(a) * 1.4);
      fr.rotation.set(PI * 0.44, -a + PI * 0.5, 0);
      fr.scale.set(0.8, 1.0, 0.18);
      g.add(fr);
    }
    scene.add(g);
  };

  // ==================================================================
  // 1. VALANKULAM LAKE, SPLIT BUNDS & DRIVABLE FLOATING BRIDGE
  //    (Open approach from Ukkadam Bypass z=270 straight to Marine Drive z=390!)
  // ==================================================================
  const lake = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(426, 98)), waterMat);
  lake.rotation.x = -PI / 2;
  lake.position.set(76, -0.02, 331);
  scene.add(lake);

  const lakeSouth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(520, 74)), waterMat);
  lakeSouth.rotation.x = -PI / 2;
  lakeSouth.position.set(76, -0.02, 437);
  scene.add(lakeSouth);

  // Split bund walls cleanly around the Floating Bridge (x = 70 ± 5.8) — ZERO wall blocking the bridge!
  const bundSpecs: Array<[number, number, number]> = [
    [-130, 64, 281.8],
    [76, 288, 281.8],
    [-130, 64, 380.2],
    [76, 288, 380.2],
  ];
  for (const [bx0, bx1, bz] of bundSpecs) {
    const bw = bx1 - bx0;
    const bund = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw, 0.85, 1.8)), concreteMat);
    bund.position.set((bx0 + bx1) * 0.5, 0.35, bz);
    scene.add(bund);
    colliders.push({ minX: bx0, maxX: bx1, minZ: bz - 0.9, maxZ: bz + 0.9 });
  }

  // Soft water colliders on West and East halves of Valankulam Lake (keeps Floating Bridge lane x:64.5..75.5 100% DRIVABLE!)
  colliders.push({ minX: -130, maxX: 64.2, minZ: 282, maxZ: 380 });
  colliders.push({ minX: 75.8, maxX: 288, minZ: 282, maxZ: 380 });

  // Palm-lined Marine Drive lamp posts along Valankulam Lake Promenade (skip Floating Bridge gap x=60..80!)
  for (let px = -120; px <= 280; px += 28) {
    if (Math.abs(px - 70) < 16) continue;
    addPalm(px, 377.5, 0.1, px * 0.13);
    lampTransforms.push({ x: px + 10, z: 380.5 });
    addPalm(px, 284.2, 0.1, px * 0.21);
  }

  // Continuous drivable arched Timber-Deck FLOATING BRIDGE (x=70, z=270..390) connecting Ukkadam Bypass to Marine Drive!
  const bridge = new THREE.Group();
  bridge.position.set(70, 0, 0);
  const segCount = 24;
  const bLen = 116;
  for (let i = 0; i < segCount; i++) {
    const z0 = 272 + (i / segCount) * bLen;
    const z1 = 272 + ((i + 1) / segCount) * bLen;
    const zm = (z0 + z1) * 0.5;
    const { y: ym, slopeZ } = evalFloatingBridgeHeight(70, zm);
    const segLen = (z1 - z0) + 0.12;
    const segMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.4, 0.24, segLen)), woodDeckMat);
    segMesh.position.set(0, ym - 0.1, zm);
    segMesh.rotation.x = -Math.atan(slopeZ);
    segMesh.receiveShadow = true;
    bridge.add(segMesh);
    const rSegL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.88, segLen)), goldMat);
    rSegL.position.set(-5.55, ym + 0.44, zm);
    rSegL.rotation.x = -Math.atan(slopeZ);
    const rSegR = rSegL.clone();
    rSegR.position.x = 5.55;
    bridge.add(rSegL, rSegR);
    if (i % 2 === 0) {
      const pont = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 12.6, 10)), buoyOrangeMat);
      pont.rotation.z = PI / 2;
      pont.position.set(0, Math.max(-0.08, ym - 0.42), zm);
      bridge.add(pont);
      const bulbL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 6, 6)), fairyBulbMat);
      bulbL.position.set(-5.55, ym + 1.05, zm);
      const bulbR = bulbL.clone();
      bulbR.position.x = 5.55;
      bridge.add(bulbL, bulbR);
    }
  }
  scene.add(bridge);
  // Wide bridge arches framing BOTH entrances cleanly OUTSIDE the 11.4m deck!
  addGantrySign(70, 380.2, 0, 14.5, 'மிதக்கும் பாலம் · FLOATING BRIDGE ↑', '#0b4a6e', '#ffe878');
  addGantrySign(70, 281.8, 0, 14.5, 'வாலாங்குளம் ஏரி · LAKE BRIDGE ↓', '#0b4a6e', '#ffe878');
  addGantrySign(-68, 390, PI * 0.5, 22, 'வாலாங்குளம் · VALANKULAM MARINE DRIVE', '#0e5a8a', '#ffe878');

  // ==================================================================
  // 2. SW-OUTER: UKKADAM BUS STAND & PERIYAR VEGETABLE/FISH MARKET
  //    (Cleanly inside x: -288..-152, z: 282..374, north face onto Ukkadam Bypass!)
  // ==================================================================
  addDistrictSlab(-288, -152, 282, 374, false);
  addNamedShop(-246, 304, PI, 48, 22, 9.5, 'உக்கடம் பேருந்து நிலையம் · UKKADAM BUS STAND', '#0e4c8a', '#ffe878', 0);
  addNamedShop(-188, 304, PI, 46, 20, 8.2, 'பெரியார் காய்கறி சந்தை · PERIYAR MARKET', '#14532d', '#ffe878', 1);
  addNamedShop(-220, 344, PI, 78, 24, 11.5, 'உக்கடம் மீன் சந்தை · AUTO SPARES HUB', '#7f1d1d', '#fff0a8', 3);
  for (let ux = -275; ux <= -165; ux += 32) {
    addPalm(ux, 366, 0.16, ux * 0.17);
  }

  // ==================================================================
  // 3. W-MID: BROOKEFIELDS MALL PLAZA (x: -288..-152, z: 13..128)
  // ==================================================================
  addDistrictSlab(-288, -152, 13, 128, false);
  const mall = new THREE.Group();
  mall.position.set(-206, 0.16, 70);
  const mallBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(56, 18.5, 76)), creamPlasterMat);
  mallBase.position.y = 9.25;
  const mallGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(20, 20, 17.5, 16, 1, false, 0, PI)), itGlassMat);
  mallGlass.position.set(22, 9.0, 0);
  mallGlass.rotation.y = PI * 0.5;
  const finGeo = trackGeo(new THREE.BoxGeometry(1.1, 18.5, 0.65));
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(finGeo, neonCyanMat);
    fin.position.set(28.5, 9.4, i * 9);
    mall.add(fin);
  }
  const mallSignTex = trackTex(signTexture('ப்ரூக்ஃபீல்ட்ஸ் · BROOKEFIELDS · PVR · SPAR', '#0e3c6b', '#45f0ff'));
  const mallSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(42, 3.2)),
    trackMat(new THREE.MeshBasicMaterial({ map: mallSignTex })),
  );
  mallSign.position.set(29.2, 14.8, 0);
  mallSign.rotation.y = PI * 0.5;
  mall.add(mallBase, mallGlass, mallSign);
  scene.add(mall);
  // Real anchor shops beside BrookeFields (Ram Nagar / Dr. Krishnasamy Rd)
  addNamedShop(-258, 36, 0, 32, 18, 10, 'PANTALOONS · MAX FASHION', '#1e3a5f', '#ffffff', 1);
  addNamedShop(-258, 98, PI, 32, 18, 10, 'FUN CITY · HAMLEYS PLAZA', '#6b21a8', '#ffe878', 2);
  addNamedShop(-204, 114, 0, 46, 14, 7.5, 'BROOKES CAFE · LIFESTYLE', '#0f5132', '#ffe878', 0);

  // ==================================================================
  // 4. NW-OUTER: VADAVALLI & TNAU BOTANICAL HUB (-288..-152, -128..-13)
  // ==================================================================
  addDistrictSlab(-288, -152, -128, -13, true);
  addNamedShop(-252, -32, 0, 36, 16, 8.5, 'கோவை பழமுதிர் நிலையம் · PAZHAMUDIR', '#14532d', '#ffe878', 2);
  addNamedShop(-196, -32, 0, 40, 16, 9.2, 'TNAU BOTANICAL GATE · வேளாண் பல்கலை', '#0f5132', '#ffe878', 0);
  addNamedShop(-252, -108, PI, 38, 16, 8.8, 'வடவள்ளி பேக்கரி · MURUGAN POO KADAI', '#9c2222', '#fff0a8', 3);
  addNamedShop(-196, -108, PI, 38, 16, 10.5, 'SREE ANNAPOORNA · VADAVALLI', '#7c2d12', '#ffe878', 1);
  for (let tx = -270; tx <= -170; tx += 32) {
    const tr = buildMunicipalTree(tx, -70, 2000 + Math.abs(tx), 0.16, false);
    tr.scale.setScalar(1.55);
    scene.add(tr);
  }

  // ==================================================================
  // 5. SW-OUTER: R.S. PURAM & DB ROAD (-288..-152, 152..258)
  // ==================================================================
  addDistrictSlab(-288, -152, 152, 258, false);
  addNamedShop(-252, 174, PI, 38, 18, 11.5, 'SREE ANNAPOORNA · GOWRISHANKAR', '#7c2d12', '#ffe878', 0);
  addNamedShop(-196, 174, PI, 40, 18, 10.5, 'NILGIRIS SUPERMARKET · DB ROAD', '#0e4c8a', '#ffffff', 2);
  addNamedShop(-252, 236, 0, 38, 18, 12, 'KALYAN JEWELLERS · R.S. PURAM', '#6b1a1a', '#ffd866', 1);
  addNamedShop(-196, 236, 0, 40, 18, 10, 'DB ROAD FLOWER MARKET · பூ சந்தை', '#14532d', '#ffe878', 3);
  for (let rx = -272; rx <= -172; rx += 32) {
    const tr = buildMunicipalTree(rx, 205, 2200 + Math.abs(rx), 0.16, false);
    tr.scale.setScalar(1.42);
    scene.add(tr);
  }

  // ==================================================================
  // 6. MARUDHAMALAI GHAT & MURUGAN HILL TEMPLE (Far West: x < -314)
  // ==================================================================
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1, 1));
  for (let i = 0; i < 16; i++) {
    const rx = -356 - (i % 4) * 24 + Math.sin(i * 1.9) * 8;
    const rz = -150 + i * 26;
    const ry = 10 + (i % 5) * 6;
    const rock = new THREE.Mesh(rockGeo, graniteMat);
    rock.position.set(rx, ry * 0.55, rz);
    rock.scale.set(16 + (i % 3) * 8, ry, 18 + (i % 4) * 6);
    rock.rotation.set(i * 0.3, i * 0.8, 0.2);
    scene.add(rock);
  }
  for (let gz = -135; gz <= 265; gz += 28) {
    if (Math.abs(gz + 82) < 18) continue;
    const t = buildMunicipalTree(-322 - (Math.abs(gz) % 10), gz, 2100 + Math.abs(gz), 0, false);
    t.scale.setScalar(1.68);
    scene.add(t);
    lampTransforms.push({ x: -311, z: gz });
  }
  // Roadside Ghat flower/prasadam/tea shops along west edge (safely clear of road!)
  addNamedShop(-322, 46, PI * 0.5, 24, 10, 6.2, 'மருதமலை பிரசாதம் · TEA & FLOWERS', '#7c2d12', '#ffe878', 0);
  addNamedShop(-322, 102, PI * 0.5, 24, 10, 6.2, 'FOREST CHECKPOST · GHAT ENTRY', '#14532d', '#ffe878', 2);
  addGantrySign(-300, 72, 0, 21.5, 'மருதமலை அடிவாரம் · GHAT FOOTHILLS', '#14532d', '#ffe878');

  // Majestic 5-Tier Cream & Gold Dravidian Marudhamalai Murugan Temple Rajagopuram!
  const temple = new THREE.Group();
  temple.position.set(-352, 8.5, -82);
  temple.rotation.y = PI * 0.5;
  const plinthHill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(46, 12, 34)), graniteMat);
  plinthHill.position.y = -4;
  temple.add(plinthHill);
  const mandapam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30, 8, 22)), creamPlasterMat);
  mandapam.position.y = 6;
  temple.add(mandapam);
  const doorway = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 5.2, 0.8)), fairyBulbMat);
  doorway.position.set(0, 4.6, 11.2);
  temple.add(doorway);
  for (let tier = 0; tier < 5; tier++) {
    const tw = 22 - tier * 3.1;
    const td = 13 - tier * 1.6;
    const seg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tw, 4.4, td)), tier % 2 === 0 ? creamPlasterMat : goldMat);
    seg.position.y = 12 + tier * 4.2;
    temple.add(seg);
  }
  const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 3.0, 9.5, 10)), goldMat);
  crown.rotation.z = PI / 2;
  crown.position.y = 33.2;
  temple.add(crown);
  for (const kx of [-3.4, -1.7, 0, 1.7, 3.4]) {
    const kal = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.45, 2.2, 8)), goldMat);
    kal.position.set(kx, 36.2, 0);
    temple.add(kal);
  }
  // Stone steps descend cleanly to road shoulder x = -314 (never onto asphalt!)
  for (let st = 0; st < 8; st++) {
    const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8, 1.1, 2.8)), graniteMat);
    step.position.set(0, 1.2 - st * 1.05, 13 + st * 2.8);
    temple.add(step);
  }
  scene.add(temple);
  addGantrySign(-300, -82, 0, 21.5, 'மருதமலை முருகன் கோவில் · MARUDHAMALAI', '#7c2d12', '#ffe07a');

  // ==================================================================
  // 7. NORTH: METTUPALAYAM RD, THUDIYALUR & OOTY TEA FACTORY BLOCKS
  // ==================================================================
  addDistrictSlab(-129, -14, -379, -286, false);
  addNamedShop(-92, -310, 0, 42, 18, 9.5, 'G.N. MILLS · THUDIYALUR MARKET', '#1e3a5f', '#ffe878', 0);
  addNamedShop(-40, -310, 0, 36, 18, 8.8, 'KOVAI TEA & SPICES · NH-181', '#14532d', '#ffe878', 2);
  addNamedShop(-72, -356, PI, 64, 20, 10.5, 'SREE ANNAPOORNA · METTUPALAYAM RD', '#7c2d12', '#ffe878', 1);

  addDistrictSlab(14, 129, -379, -286, true);
  addNamedShop(54, -354, PI, 48, 22, 11, 'நீலகிரி தேயிலை தொழிற்சாலை · TEA FACTORY', '#0f5132', '#ffe878', 2);
  addNamedShop(102, -316, 0, 34, 18, 8.2, 'OOTY CHOCOLATES & HONEY', '#6b21a8', '#fff0a8', 3);
  addNamedShop(46, -316, 0, 34, 18, 8.2, 'KOTAGIRI EUCALYPTUS STALL', '#0b4a6e', '#ffffff', 0);

  // Terraced emerald Nilgiri tea hills far north (z < -404)
  for (let tier = 0; tier < 3; tier++) {
    const terrace = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(360 - tier * 24, 5.5 + tier * 4.2, 22)),
      tier % 2 === 0 ? teaGreenMat : teaBrightMat,
    );
    terrace.position.set(0, 2.5 + tier * 4.2, -418 - tier * 20);
    scene.add(terrace);
  }
  const eucTrunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc2b9a8, normalMap: pack.barkNormal, roughness: 0.9 }));
  const eucLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f6e5c, roughness: 0.85 }));
  const eucTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 14, 6));
  const eucCrownGeo = trackGeo(new THREE.DodecahedronGeometry(2.8, 0));
  for (let ex = -140; ex <= 140; ex += 24) {
    const eg = new THREE.Group();
    eg.position.set(ex, 0.1, -404);
    const tr = new THREE.Mesh(eucTrunkGeo, eucTrunkMat);
    tr.position.y = 7;
    const cr = new THREE.Mesh(eucCrownGeo, eucLeafMat);
    cr.position.y = 14.5;
    cr.scale.set(1, 1.45, 1);
    eg.add(tr, cr);
    scene.add(eg);
    lampTransforms.push({ x: ex + 12, z: -400.5 });
  }
  addGantrySign(-68, -390, PI * 0.5, 21.5, 'நீலகிரி தேயிலை மலை · OOTY FOOTHILLS', '#0f5132', '#ffe878');

  // ==================================================================
  // 8. NE-OUTER: PEELAMEDU · FUN REPUBLIC, PSG TECH & KMCH HOSPITAL
  // ==================================================================
  addDistrictSlab(152, 287, -128, -13, false);
  addNamedShop(192, -32, 0, 52, 18, 14.5, 'FUN REPUBLIC MALL · PEELAMEDU', '#0e3c6b', '#45f0ff', 1);
  addNamedShop(252, -32, 0, 44, 18, 13.5, 'KMCH HOSPITAL · AVINASHI RD', '#9c2222', '#ffffff', 0);
  addNamedShop(192, -108, PI, 52, 18, 12.5, 'PSG COLLEGE OF TECH · பீளமேடு', '#1e3a5f', '#ffe878', 2);
  addNamedShop(252, -108, PI, 44, 18, 10.2, 'HYUNDAI · AUTO SHOWROOM', '#0b4a6e', '#ffffff', 3);

  // ==================================================================
  // 9. E-MID: RACE COURSE HERITAGE LOOP & THOMAS PARK (152..287, 13..128)
  // ==================================================================
  addDistrictSlab(152, 287, 13, 128, true);
  // Iconic terracotta red-earth jogging oval track
  const trackOuter = new THREE.Mesh(trackGeo(new THREE.RingGeometry(24, 31, 32)), redEarthMat);
  trackOuter.rotation.x = -PI / 2;
  trackOuter.position.set(228, 0.19, 70);
  scene.add(trackOuter);
  // Colonial white Heritage Pavilion + Thomas Park signage
  const pav = new THREE.Group();
  pav.position.set(174, 0.16, 70);
  const pFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.6, 22)), creamPlasterMat);
  pFloor.position.y = 0.3;
  const pBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13, 6.2, 18)), creamPlasterMat);
  pBody.position.y = 3.5;
  const pRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(12, 4.2, 4)), millBrickMat);
  pRoof.position.y = 8.4;
  pRoof.rotation.y = PI / 4;
  pav.add(pFloor, pBody, pRoof);
  for (const cz of [-7, -2.5, 2.5, 7]) {
    const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 6.2, 8)), creamPlasterMat);
    col.position.set(-7.2, 3.5, cz);
    pav.add(col);
  }
  scene.add(pav);
  addNamedShop(228, 26, 0, 44, 14, 7.2, 'THOMAS PARK · BOUTIQUE CAFES', '#581c87', '#ffe878', 0);
  for (let rz = 30; rz <= 116; rz += 20) {
    const rt = buildMunicipalTree(156, rz, 3300 + rz, 0.16, false);
    rt.scale.setScalar(1.52);
    scene.add(rt);
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 6, 6)), fairyBulbMat);
    bulb.position.set(154.5, 5.2, rz);
    scene.add(bulb);
    lampTransforms.push({ x: 151.2, z: rz });
  }
  addGantrySign(140, 74, 0, 21, 'ரேஸ் கோர்ஸ் · RACE COURSE LOOP', '#581c87', '#ffe878');

  // ==================================================================
  // 10. SE-OUTER: LAKSHMI MILLS, WESTSIDE/CROMA & IT TOWERS (152..287, 152..258)
  // ==================================================================
  addDistrictSlab(152, 287, 152, 258, false);
  const mill = new THREE.Group();
  mill.position.set(186, 0.16, 188);
  const millBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(46, 11.5, 52)), millBrickMat);
  millBody.position.y = 5.75;
  mill.add(millBody);
  const sawGeo = trackGeo(new THREE.CylinderGeometry(0.01, 6.2, 46, 3));
  for (let sz = -16; sz <= 16; sz += 16) {
    const roof = new THREE.Mesh(sawGeo, concreteMat);
    roof.rotation.z = PI * 0.5;
    roof.position.set(0, 14.2, sz);
    roof.scale.set(1, 1, 1.25);
    mill.add(roof);
  }
  const chimney = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.5, 2.9, 34, 10)), millBrickMat);
  chimney.position.set(16, 17, -14);
  const chimCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.9, 1.9, 1.4, 10)), creamPlasterMat);
  chimCap.position.set(16, 34.4, -14);
  mill.add(chimney, chimCap);
  const millSignTex = trackTex(signTexture('லக்ஷ்மி மில்ஸ் · WESTSIDE · CROMA', '#7f1d1d', '#ffe878'));
  const millSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(34, 3.0)),
    trackMat(new THREE.MeshBasicMaterial({ map: millSignTex })),
  );
  millSign.position.set(-23.2, 8.6, 0);
  millSign.rotation.y = -PI * 0.5;
  mill.add(millSign);
  scene.add(mill);
  addNamedShop(186, 236, 0, 44, 16, 9.2, 'LULU HYPERMARKET · ZUDIO · CROMA', '#0e4c8a', '#ffffff', 2);
  // Sleek Glass IT Park Towers beside Lakshmi Mills
  for (const [tx, tz, th] of [[246, 178, 38], [268, 212, 46], [242, 236, 28]]) {
    const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, th, 20)), itGlassMat);
    tower.position.set(tx, 0.16 + th * 0.5, tz);
    const crownBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.6, 1.2, 20.6)), airportSilverMat);
    crownBand.position.set(tx, 0.16 + th - 0.8, tz);
    scene.add(tower, crownBand);
  }

  // ==================================================================
  // 11. DRIVABLE ELEVATED FLYOVERS (Gandhipuram 100 Ft + Avinashi Hwy!)
  //     Smooth cosine ramps + road striping + glowing deck lamps + piers outside junctions!
  // ==================================================================
  const flyoverRoadMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x3b4046,
    normalMap: pack.asphaltNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.78,
    metalness: 0.08,
  }));
  const flyDashMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf6c927 }));
  const buildDrivableFlyover = (f: FlyoverDef, pierXs: number[]) => {
    const fg = new THREE.Group();
    const totalLen = f.xEnd - f.xStart;
    const segs = 36;
    const width = f.halfW * 2;
    for (let i = 0; i < segs; i++) {
      const x0 = f.xStart + (i / segs) * totalLen;
      const x1 = f.xStart + ((i + 1) / segs) * totalLen;
      const xm = (x0 + x1) * 0.5;
      const { y: ym, slopeX } = evalFlyoverDeck(f, xm);
      const tilt = Math.atan(slopeX);
      const segW = (x1 - x0) + 0.16;
      // Structural concrete slab under deck
      const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW, 0.85, width + 0.7)), concreteMat);
      slab.position.set(xm, ym - 0.42, f.z);
      slab.rotation.z = tilt;
      fg.add(slab);
      // Drivable weathered asphalt top surface
      const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW, 0.12, width - 0.4)), flyoverRoadMat);
      top.position.set(xm, ym + 0.02, f.z);
      top.rotation.z = tilt;
      top.receiveShadow = true;
      fg.add(top);
      // Raised Jersey concrete safety parapets on North & South deck edges
      const railN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW, 0.92, 0.42)), concreteMat);
      railN.position.set(xm, ym + 0.46, f.z - f.halfW - 0.12);
      railN.rotation.z = tilt;
      const railS = railN.clone();
      railS.position.z = f.z + f.halfW + 0.12;
      fg.add(railN, railS);
      // Crisp yellow dashed highway centerline
      if (i % 2 === 0) {
        const dash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW * 0.6, 0.06, 0.24)), flyDashMat);
        dash.position.set(xm, ym + 0.09, f.z);
        dash.rotation.z = tilt;
        fg.add(dash);
      }
      // Tall glowing highway light poles along outer parapet
      if (i % 4 === 2 && ym > 1.2) {
        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 6)), steelMat);
        pole.position.set(xm, ym + 2.75, f.z - f.halfW - 0.18);
        const bulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.16, 0.35)), fairyBulbMat);
        bulb.position.set(xm, ym + 5.05, f.z - f.halfW + 0.45);
        fg.add(pole, bulb);
      }
    }
    // Wide open entrance portals clearly marking the ramp entry from both ends!
    const rampText = f.id === 'gandhipuram'
      ? '↑ காந்திபுரம் மேம்பாலம் · DRIVE UP FLYOVER'
      : '↑ அவிநாசி மேம்பாலம் · EXPRESS FLYOVER';
    addGantrySign(f.xStart - 1.5, f.z, PI * 0.5, width + 3.2, rampText, '#0e4c8a', '#ffe878');
    addGantrySign(f.xEnd + 1.5, f.z, PI * 0.5, width + 3.2, rampText, '#0e4c8a', '#ffe878');

    // Cylindrical concrete piers placed STRICTLY outside central cross-streets (zero blocked intersections!)
    for (const px of pierXs) {
      const { y: deckY } = evalFlyoverDeck(f, px);
      if (deckY < 2.2) continue;
      const pH = deckY - 0.85;
      const pier = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.82, 0.96, pH, 10)), darkConcreteMat);
      pier.position.set(px, pH * 0.5, f.z);
      const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.06, 1.06, 1.5, 10)), hazardStripeMat);
      collar.position.set(px, 0.75, f.z);
      const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.85, width + 0.2)), concreteMat);
      cap.position.set(px, deckY - 0.85, f.z);
      fg.add(pier, collar, cap);
      // Tight ground collider only when NOT driving on deck (handled dynamically via collider check? piers sit strictly in center median!)
      colliders.push({ minX: px - 0.95, maxX: px + 0.95, minZ: f.z - 0.95, maxZ: f.z + 0.95 });
    }
    scene.add(fg);
  };
  buildDrivableFlyover(FLYOVER_DEFS[0], [-72, -32, 32, 72]);
  buildDrivableFlyover(FLYOVER_DEFS[1], [186, 220, 254]);

  // ==================================================================
  // 12. AVINASHI HWY, OPEN FASTAG KANIYUR TOLL & AIRPORT T1 · CJB
  // ==================================================================
  addGantrySign(218, 0, PI * 0.5, 24.5, '← RACE COURSE · AVINASHI HWY · AIRPORT CJB →', '#14532d', '#ffffff');

  // Kaniyur NH-544 Toll Plaza — booths ONLY on outer shoulders & center median so BOTH lanes stay wide open!
  const toll = new THREE.Group();
  toll.position.set(300, 0, -72);
  const tollRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(25.5, 1.5, 10.5)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0e4c8a, roughness: 0.4, metalness: 0.35 })),
  );
  tollRoof.position.y = 6.5;
  const tollTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26, 0.4, 11)), goldMat);
  tollTrim.position.y = 7.35;
  toll.add(tollRoof, tollTrim);
  for (const bx of [-10.4, 0, 10.4]) {
    const booth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 2.9, 3.8)), creamPlasterMat);
    booth.position.set(bx, 1.45, 0);
    const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 6.2, 8)), steelMat);
    col.position.set(bx, 3.1, 3.6);
    toll.add(booth, col);
    colliders.push({ minX: 300 + bx - 0.85, maxX: 300 + bx + 0.85, minZ: -74.0, maxZ: -70.0 });
  }
  // Glowing green FASTag lane indicators directly above both open driving lanes!
  for (const lx of [-5.2, 5.2]) {
    const fast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.5, 0.3)), fastagGreenMat);
    fast.position.set(lx, 5.2, 5.35);
    const fastB = fast.clone();
    fastB.position.z = -5.35;
    toll.add(fast, fastB);
  }
  const tollBoard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(22, 1.5)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(signTexture('கணியூர் சுங்கச்சாவடி · KANIYUR TOLL · FASTag', '#0e4c8a', '#ffe878')) })),
  );
  tollBoard.position.set(0, 6.5, 5.35);
  const tollBoardB = tollBoard.clone();
  tollBoardB.position.z = -5.35;
  tollBoardB.rotation.y = PI;
  toll.add(tollBoard, tollBoardB);
  scene.add(toll);

  // Airport T1 · CJB Terminal + ATC Tower + Runway + animated passenger jet
  const cjb = new THREE.Group();
  cjb.position.set(342, 0, 42);
  const termBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 12, 68)), airportSilverMat);
  termBase.position.y = 6;
  const termGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(29.2, 7.6, 56)), itGlassMat);
  termGlass.position.set(-0.8, 5.2, 0);
  const termRoof = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(18, 18, 72, 12, 1, false, -PI * 0.5, PI)), airportSilverMat);
  termRoof.rotation.x = PI * 0.5;
  termRoof.position.set(0, 12, 0);
  termRoof.scale.set(1.0, 1.0, 0.26);
  const cjbSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(38, 3.2)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(signTexture('கோவை விமான நிலையம் · AIRPORT T1 · CJB', '#0e3c6b', '#ffffff')) })),
  );
  cjbSign.position.set(-15.1, 10.6, 0);
  cjbSign.rotation.y = -PI * 0.5;
  cjb.add(termBase, termGlass, termRoof, cjbSign);
  const atcShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 4.2, 28, 10)), creamPlasterMat);
  atcShaft.position.set(12, 14, -46);
  const atcCab = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.2, 3.4, 5.2, 10)), itGlassMat);
  atcCab.position.set(12, 29.8, -46);
  const atcCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.8, 5.4, 1.2, 10)), airportSilverMat);
  atcCap.position.set(12, 33, -46);
  const atcBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.9, 8, 8)), beaconRedMat);
  atcBeacon.position.set(12, 34.4, -46);
  cjb.add(atcShaft, atcCab, atcCap, atcBeacon);
  const runway = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 220)), darkConcreteMat);
  runway.rotation.x = -PI / 2;
  runway.position.set(44, 0.04, 0);
  cjb.add(runway);
  scene.add(cjb);
  colliders.push({ minX: 326, maxX: 358, minZ: 8, maxZ: 76 });

  // Live animated white-and-blue CJB passenger jet gliding overhead!
  const jet = new THREE.Group();
  const fuselage = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.35, 18, 10)), airportSilverMat);
  fuselage.rotation.x = PI * 0.5;
  const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 0.3, 4.2)), airportSilverMat);
  wing.position.set(0, -0.3, -1);
  const tailFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 4.4, 3.6)), trackMat(new THREE.MeshStandardMaterial({ color: 0x0e4c8a, roughness: 0.4 })));
  tailFin.position.set(0, 2.1, 7.6);
  const navRed = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.45, 6, 6)), beaconRedMat);
  navRed.position.set(-9.8, -0.2, -1);
  const navGreen = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.45, 6, 6)), fastagGreenMat);
  navGreen.position.set(9.8, -0.2, -1);
  jet.add(fuselage, wing, tailFin, navRed, navGreen);
  scene.add(jet);

  // ==================================================================
  // 13. STRUCTURED TURN-DIRECTION GANTRIES AT MAJOR CENTRAL JUNCTIONS
  //     (Clear ← LEFT / ↑ STRAIGHT / RIGHT → navigation matching real Coimbatore!)
  // ==================================================================
  addGantrySign(0, 14, 0, 25.5, '← BROOKEFIELDS · ↑ BUS STAND · AVINASHI →', '#0f5132', '#ffffff');
  addGantrySign(0, 152, 0, 25.5, '← R.S. PURAM · ↑ CROSS CUT · RACE COURSE →', '#0f5132', '#ffffff');
  addGantrySign(0, 256, 0, 25.5, '← UKKADAM · ↻ U-TURN · FLOATING BRIDGE →', '#0b4a6e', '#ffe878');
  addGantrySign(-140, 14, 0, 19.5, '← MARUDHAMALAI · ↑ OOTY · CROSS CUT →', '#0f5132', '#ffffff');
  addGantrySign(140, 14, 0, 19.5, '← GANDHIPURAM · ↑ FLYOVER · AIRPORT CJB →', '#0f5132', '#ffffff');

  // ==================================================================
  // 14. AUTHENTIC INDIAN & TAMIL NADU AD BANNERS / BILLBOARDS
  //     (Placed cleanly on outer sidewalk setbacks — ZERO road obstruction!)
  // ==================================================================
  const addBillboard = (x: number, z: number, rotY: number, line: string, bg: string, fg: string, h = 11) => {
    const bgG = new THREE.Group();
    bgG.position.set(x, 0, z);
    bgG.rotation.y = rotY;
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.36, h, 8)), steelMat);
    pole.position.y = h * 0.5;
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.8, 4.6, 0.45)), steelMat);
    frame.position.y = h + 1.6;
    const tex = trackTex(signTexture(line, bg, fg));
    const mat = trackMat(new THREE.MeshBasicMaterial({ map: tex }));
    const fFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14.2, 4.1)), mat);
    fFace.position.set(0, h + 1.6, 0.25);
    const bFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14.2, 4.1)), mat);
    bFace.position.set(0, h + 1.6, -0.25);
    bFace.rotation.y = PI;
    // Top warm floodlight arms
    const lampBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 0.14, 0.2)), fairyBulbMat);
    lampBar.position.set(0, h + 4.05, 0.9);
    bgG.add(pole, frame, fFace, bFace, lampBar);
    scene.add(bgG);
  };
  addBillboard(-18, -16, PI * 0.25, 'பொத்தீஸ் சில்க்ஸ் · POTHYS GRAND FESTIVAL SALE', '#7f1d1d', '#ffe878', 11.5);
  addBillboard(20, 16, -PI * 0.25, 'SREE ANNAPOORNA · அன்னபூர்ணா GHEE ROAST', '#7c2d12', '#fff0a8', 10.5);
  addBillboard(156, -18, PI * 0.2, 'PUSHPA 2 · THE RULE · IN CINEMAS NOW', '#3b0764', '#facc15', 12.2);
  addBillboard(-156, 18, -PI * 0.2, 'ஆவின் பால் · AAVIN FRESH COIMBATORE DAIRY', '#0c4a6e', '#ffffff', 10.2);
  addBillboard(156, 148, -PI * 0.3, 'JOYALUKKAS · கோவை GOLD EXCHANGE OFFER', '#6b1a1a', '#ffd866', 11.2);
  addBillboard(-148, 152, PI * 0.25, 'SRI DEVI TEXTILES · 50% PONGAL SILKS', '#9a3412', '#ffe878', 11.0);
  addBillboard(282, 16, PI * 0.3, 'KPR MILL · COIMBATORE SMART CITY · CJB', '#14532d', '#ffffff', 11.5);
  addBillboard(-148, -152, PI * 0.3, 'KOVAI FILTER KAAPI · 100% DEGREE COFFEE', '#3f1e08', '#fde68a', 10.0);
  addBillboard(148, -280, PI * 0.1, 'OOTY EXPRESS · NILGIRI TEA ESTATE TOUR', '#0f5132', '#ffffff', 10.5);
  addBillboard(-122, 268, PI * 0.5, 'VALANKULAM BOATING · FAMILY PROMENADE', '#0b4a6e', '#ffe878', 9.6);

  // ==================================================================
  // 15. REALISTIC FLOWERING TREES, MARIGOLD BEDS & SHRUBBERY (InstancedMesh!)
  //     (Single batched draw calls with per-instance color tinting for silky 60 FPS!)
  // ==================================================================
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  const flowerSpots: Array<{ x: number; z: number; y: number; r: number; col: number }> = [];
  const shrubSpots: Array<{ x: number; z: number; y: number; s: number; col: number }> = [];
  const canopyBloomSpots: Array<{ x: number; z: number; y: number; s: number; col: number }> = [];
  const paletteFlowers = [0xff7a1a, 0xffd426, 0xe8386d, 0xf9a8d4, 0xc084fc];
  const paletteCanopy = [0xe6392e, 0xd946ef, 0xf59e0b, 0xec4899, 0xf97316];
  const paletteShrub = [0x2e6f2b, 0x3b8432, 0x245824, 0x458d38];

  // Flower beds lining central parks, Race Course oval, Vadavalli, Lakefront & Ooty foothills
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * PI * 2;
    flowerSpots.push({ x: 228 + Math.cos(ang) * 34.5, z: 70 + Math.sin(ang) * 34.5, y: 0.24, r: 0.42, col: paletteFlowers[i % paletteFlowers.length] });
    shrubSpots.push({ x: 228 + Math.cos(ang) * 21.5, z: 70 + Math.sin(ang) * 21.5, y: 0.35, s: 0.9 + (i % 3) * 0.25, col: paletteShrub[i % paletteShrub.length] });
  }
  for (let lx = -124; lx <= 278; lx += 14) {
    if (Math.abs(lx - 70) < 12) continue;
    flowerSpots.push({ x: lx, z: 379.0, y: 0.24, r: 0.38, col: paletteFlowers[(Math.abs(lx) + 2) % paletteFlowers.length] });
    shrubSpots.push({ x: lx + 6, z: 378.2, y: 0.38, s: 0.85, col: paletteShrub[Math.abs(lx) % paletteShrub.length] });
    flowerSpots.push({ x: lx, z: 283.2, y: 0.24, r: 0.36, col: paletteFlowers[Math.abs(lx) % paletteFlowers.length] });
  }
  for (let vz = -120; vz <= 250; vz += 18) {
    if (Math.abs(vz) < 16 || Math.abs(vz - 140) < 16 || Math.abs(vz + 140) < 16) continue;
    shrubSpots.push({ x: -154, z: vz, y: 0.4, s: 1.0, col: paletteShrub[Math.abs(vz) % paletteShrub.length] });
    flowerSpots.push({ x: -154, z: vz + 5, y: 0.28, r: 0.4, col: paletteFlowers[Math.abs(vz) % paletteFlowers.length] });
    shrubSpots.push({ x: 154, z: vz, y: 0.4, s: 1.0, col: paletteShrub[(Math.abs(vz) + 1) % paletteShrub.length] });
    flowerSpots.push({ x: 154, z: vz - 5, y: 0.28, r: 0.4, col: paletteFlowers[(Math.abs(vz) + 3) % paletteFlowers.length] });
  }
  // Flowering Gulmohar, Jacaranda & Laburnum tree crowns across Race Course, VOC Park & Vadavalli!
  const bloomTreeCoords: Array<[number, number, number]> = [
    [-116, 170, 0], [-108, 224, 1], [-28, 178, 2], [-34, 232, 3],
    [164, 34, 0], [164, 108, 1], [272, 42, 4], [272, 102, 2],
    [-272, -52, 0], [-224, -70, 1], [-174, -52, 2], [-272, -88, 3],
    [-110, -396, 4], [-34, -396, 2], [38, -396, 1], [112, -396, 0],
    [-320, -40, 0], [-320, 14, 1], [-320, 140, 4], [-320, 200, 2],
  ];
  for (const [bx, bz, cIdx] of bloomTreeCoords) {
    const tr = buildMunicipalTree(bx, bz, Math.abs(bx * 7 + bz), 0.16, false);
    tr.scale.setScalar(1.48);
    scene.add(tr);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2;
      canopyBloomSpots.push({
        x: bx + Math.cos(a) * 1.9,
        z: bz + Math.sin(a) * 1.9,
        y: 6.4 + (k % 2) * 0.6,
        s: 0.95 + (k % 2) * 0.3,
        col: paletteCanopy[(cIdx + k) % paletteCanopy.length],
      });
    }
  }

  if (flowerSpots.length > 0) {
    const fGeo = trackGeo(new THREE.DodecahedronGeometry(1, 0));
    const fMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 }));
    const fInst = new THREE.InstancedMesh(fGeo, fMat, flowerSpots.length);
    for (let i = 0; i < flowerSpots.length; i++) {
      const f = flowerSpots[i];
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(i * 0.4, i * 1.2, 0);
      dummy.scale.set(f.r * 1.6, f.r * 0.9, f.r * 1.6);
      dummy.updateMatrix();
      fInst.setMatrixAt(i, dummy.matrix);
      fInst.setColorAt(i, colorTmp.setHex(f.col));
    }
    fInst.instanceMatrix.needsUpdate = true;
    if (fInst.instanceColor) fInst.instanceColor.needsUpdate = true;
    fInst.computeBoundingSphere();
    scene.add(fInst);
  }
  if (shrubSpots.length > 0) {
    const sGeo = trackGeo(new THREE.DodecahedronGeometry(0.95, 0));
    const sMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }));
    const sInst = new THREE.InstancedMesh(sGeo, sMat, shrubSpots.length);
    for (let i = 0; i < shrubSpots.length; i++) {
      const s = shrubSpots[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, i * 1.7, 0);
      dummy.scale.set(s.s * 1.35, s.s * 0.75, s.s * 1.15);
      dummy.updateMatrix();
      sInst.setMatrixAt(i, dummy.matrix);
      sInst.setColorAt(i, colorTmp.setHex(s.col));
    }
    sInst.instanceMatrix.needsUpdate = true;
    if (sInst.instanceColor) sInst.instanceColor.needsUpdate = true;
    sInst.computeBoundingSphere();
    scene.add(sInst);
  }
  if (canopyBloomSpots.length > 0) {
    const cGeo = trackGeo(new THREE.DodecahedronGeometry(0.9, 0));
    const cMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.74 }));
    const cInst = new THREE.InstancedMesh(cGeo, cMat, canopyBloomSpots.length);
    for (let i = 0; i < canopyBloomSpots.length; i++) {
      const c = canopyBloomSpots[i];
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(i * 0.3, i * 0.9, 0);
      dummy.scale.set(c.s * 1.35, c.s * 0.75, c.s * 1.2);
      dummy.updateMatrix();
      cInst.setMatrixAt(i, dummy.matrix);
      cInst.setColorAt(i, colorTmp.setHex(c.col));
    }
    cInst.instanceMatrix.needsUpdate = true;
    if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    cInst.computeBoundingSphere();
    scene.add(cInst);
  }

  // ==================================================================
  // 16. CONTINUOUS CITY ACTIVITY: RACE COURSE JOGGERS, TEMPLE FLAG & LAKE BIRDS
  // ==================================================================
  const joggers: Array<{ g: THREE.Group; phase: number; speed: number; r: number }> = [];
  const jogCols = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0xec4899, 0xf97316];
  for (let i = 0; i < 6; i++) {
    const jg = new THREE.Group();
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.9, 6)), trackMat(new THREE.MeshStandardMaterial({ color: jogCols[i], roughness: 0.75 })));
    body.position.y = 0.85;
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 6, 6)), sandPlasterMat);
    head.position.y = 1.48;
    const legs = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.55, 6)), darkConcreteMat);
    legs.position.y = 0.3;
    jg.add(body, head, legs);
    scene.add(jg);
    joggers.push({ g: jg, phase: (i / 6) * PI * 2, speed: 0.16 + (i % 3) * 0.04, r: 26 + (i % 2) * 3.0 });
  }

  const birds: Array<{ g: THREE.Group; wL: THREE.Mesh; wR: THREE.Mesh; cx: number; cz: number; rad: number; alt: number; speed: number; phase: number }> = [];
  const birdMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf5f5f5, side: THREE.DoubleSide }));
  const wingGeo = trackGeo(new THREE.PlaneGeometry(1.1, 0.32));
  for (let i = 0; i < 8; i++) {
    const bg = new THREE.Group();
    const wL = new THREE.Mesh(wingGeo, birdMat);
    wL.position.x = -0.5;
    const wR = new THREE.Mesh(wingGeo, birdMat);
    wR.position.x = 0.5;
    bg.add(wL, wR);
    scene.add(bg);
    birds.push({
      g: bg,
      wL,
      wR,
      cx: i < 5 ? 60 + (i - 2) * 38 : -20,
      cz: i < 5 ? 330 : 20,
      rad: 26 + (i % 4) * 14,
      alt: 18 + (i % 3) * 7,
      speed: 0.28 + (i % 3) * 0.09,
      phase: i * 1.1,
    });
  }

  const templeFlag = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 1.9)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide })),
  );
  templeFlag.position.set(-344, 38.5, -82);
  scene.add(templeFlag);

  return {
    update: (worldTime: number, dt: number, weather: 'morning' | 'evening' | 'monsoon' | 'night') => {
      const isNight = weather === 'night';
      const isMonsoon = weather === 'monsoon';
      waterMat.roughness = (isMonsoon ? 0.08 : 0.14) + Math.sin(worldTime * (isMonsoon ? 3.2 : 1.4)) * 0.03;
      waterMat.color.setHex(isNight ? 0x0d2b3e : isMonsoon ? 0x244658 : weather === 'evening' ? 0x28566d : 0x1e607d);
      atcBeacon.scale.setScalar(Math.sin(worldTime * 5.2) > 0.25 ? 1.25 : 0.72);
      const cyc = (worldTime * 0.085) % 1;
      const zPos = 290 - cyc * 580;
      const alt = Math.max(8, Math.pow((cyc - 0.48) * 2.0, 2) * 58 + 10);
      const pitch = (cyc - 0.48) * -0.22;
      jet.position.set(386, alt, zPos);
      jet.rotation.set(pitch, 0, 0);
      fairyBulbMat.color.setHex(isNight ? 0xffe08a : isMonsoon ? 0xffd670 : 0xfff3cb);
      templeFlag.rotation.y = Math.sin(worldTime * 3.8) * 0.28 + PI * 0.5;
      // Race Course joggers continuously orbiting terracotta track!
      for (let i = 0; i < joggers.length; i++) {
        const jj = joggers[i];
        const a = jj.phase + worldTime * jj.speed;
        jj.g.position.set(228 + Math.cos(a) * jj.r, 0.2 + Math.abs(Math.sin(worldTime * 9 + i)) * 0.12, 70 + Math.sin(a) * jj.r);
        jj.g.rotation.y = -a;
      }
      // Soaring birds over Valankulam Lake & city skyline!
      for (let i = 0; i < birds.length; i++) {
        const bd = birds[i];
        const a = bd.phase + worldTime * bd.speed;
        bd.g.position.set(bd.cx + Math.cos(a) * bd.rad, bd.alt + Math.sin(worldTime * 1.3 + i) * 1.8, bd.cz + Math.sin(a) * bd.rad);
        bd.g.rotation.y = -a;
        const flap = Math.sin(worldTime * 6.5 + i * 1.7) * 0.52;
        bd.wL.rotation.z = flap;
        bd.wR.rotation.z = -flap;
      }
      void dt;
    },
    dispose: () => {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTexs) t.dispose();
    },
  };
}
