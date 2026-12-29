import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildBike, buildVehicle, canvasTexture, setMaxAnisotropy, signTexture } from './models';
import { animateHumanPedestrian, buildHumanPedestrian, type PedJoints } from './openWorldPedestrians';
import { applyOutfitToObject, buildHeroStanding } from './hero';
import { buildRealisticTree } from './street';
import {
  LANDMARKS,
  LEVEL_CROSSINGS,
  OPEN_WORLD_SHOPS,
  RAILWAY_Z,
  ROAD_SEGMENTS,
  WORLD_BOUNDS,
  clampToFlyoverDeck,
  computeRoadWaypoints,
  generateRideJob,
  getNearestDistrict,
  getRoadElevationAt,
  isOnAnyRoad,
  type LandmarkDef,
  type OpenWorldShopDef,
  type RideJobDef,
  type RoadSegmentDef,
  type ShopItemDef,
  type WaypointPt,
} from './openWorldData';
import { createOpenWorldTrainSystem, TOTAL_TRAIN_LENGTH, type GateStatus, type TrainSystem } from './openWorldTrain';
import { buildHillsAndGhatSystems, type AnimatedHillSystem } from './openWorldHills';
import { buildDetailedCityLandmarks } from './openWorldLandmarks';
import { buildPushpaRajHouseAndGarage, PUSHPA_HOUSE_POS, type PushpaHouseHandles } from './openWorldHouse';
import { FINALE_CUTSCENE_SHOTS, PUSHPA_STORY_CHAPTERS, type CutsceneShot } from './pushpaStory';
import {
  buildAtmosphereFX,
  getAtmospherePalette,
  hourToTimeOfDay,
  type AtmosphereFXHandles,
} from './openWorldAtmosphere';
import {
  KATTA_LOCATION,
  POLICE_CHECKPOINTS,
  QUIET_ZONES,
  applyAutoCosmeticsToMesh,
  buildKattaAndStreetLife,
  type KattaAndLifeHandles,
} from './openWorldKattaAndLife';
import {
  FUEL_COST_PER_KM,
  RIDER_ARGUMENTS,
  SHIFT_GOALS,
  SHIFT_MODES,
  SHIFT_RENT_INR,
  calculateMeterFare,
  generateShareRun,
  type RiderArgumentDef,
  type ShareRunState,
  type ShiftGoalDef,
  type ShiftModeId,
  type SkyWeatherId,
  type SteeringFeel,
  type TimeOfDayId,
} from './pushpaAutoSystems';
import { queryGhatRoadAt, resolveHillSolidCollision } from './openWorldTerrain';
import { VehiclePhysicsRig } from './physics/VehiclePhysicsRig';
import { WorldColliderGrid } from './core/WorldColliderGrid';
import { VEHICLE_DIM } from './sim';
import type { SurfaceType } from './physics/TireModel';
import { getTexturePack } from './textures';
import { soundEngine } from './sound';
import type { BikeCC, GameOptions, InputKeys, OutfitId, WeatherMode } from './types';

export type OpenWorldCamMode = 'chase' | 'close' | 'helmet' | 'top';

export interface CompletedRideRecord {
  id: string;
  passengerName: string;
  from: string;
  to: string;
  distanceKm: number;
  fare: number;
  tip: number;
  vehicleLabel: string;
  rating: number;
}

export interface OpenWorldSnapshot {
  speedKmh: number;
  gear: number;
  steerAngle: number;
  x: number;
  z: number;
  y: number;
  heading: number; // radians, 0 = facing -Z (north)
  district: string;
  districtTamil: string;
  zone: 'coimbatore' | 'bridge' | 'chennai';
  bike: BikeCC;
  paint: number;
  outfit: OutfitId;
  weather: WeatherMode;
  camMode: OpenWorldCamMode;
  headlights: boolean;
  appOnline: boolean;
  activeJob: RideJobDef | null;
  offeredJob: RideJobDef | null;
  jobDistMeters: number;
  jobBearingRel: number; // radians relative to player forward (-PI..PI)
  waypoints: WaypointPt[];
  mouseLookUsed: boolean;
  trainDispatched: boolean;
  shopOpened: boolean;
  ridesCompleted: number;
  sessionEarnings: number;
  totalCash: number;
  totalKm: number;
  driverRating: number;
  rideHistory: CompletedRideRecord[];
  trainFrontX: number;
  trainTailX: number;
  trainActive: boolean;
  nearestGateClosed: boolean;
  nearestGateDist: number;
  nearestGateName: string;
  gates: GateStatus[];
  notice: string;
  passengerOnboard: boolean;
  blockedWarning: string;
  isOnFlyover: boolean;
  onFoot: boolean;
  isRunning: boolean;
  stamina: number;
  mood: number;
  canEnterVehicle: boolean;
  distToVehicle: number;
  nearbyShop: OpenWorldShopDef | null;
  activeShop: OpenWorldShopDef | null;
  nearGarage: boolean;
  garageOpen: boolean;
  nearHomeDoor: boolean;
  storyActive: boolean;
  storyCompleted: boolean;
  storyChapterNum: number;
  storyTotalChapters: number;
  storyTitle: string;
  storyTamilTitle: string;
  storyObjective: string;
  storyReward: number;
  storyDistMeters: number;
  storyTargetX: number;
  storyTargetZ: number;
  cutsceneActive: boolean;
  cutsceneSpeaker: string;
  cutsceneTamil: string;
  cutsceneSubtitle: string;
  cutsceneProgress: number; // 0..1 across current cutscene
  cutsceneIsFinale: boolean;
  // === Mumbai Auto–style Shift, Meter, Atmosphere, Katta, Police & Cosmetics ===
  shiftMode: ShiftModeId;
  inGameHour: number;
  timeOfDay: TimeOfDayId;
  skyWeather: SkyWeatherId;
  shiftTimeLeftSec: number;
  shiftDurationSec: number;
  shiftGoalLabel: string;
  shiftGoalProgress: number;
  shiftGoalTarget: number;
  shiftGoalDone: boolean;
  shiftEnded: boolean;
  shiftRides: number;
  shiftTips: number;
  shiftRent: number;
  shiftFuel: number;
  shiftHornCount: number;
  goodwill: number;
  quietZoneName: string;
  policeWarning: string;
  policeFines: number;
  nearKatta: boolean;
  shareRun: ShareRunState | null;
  activeArgument: RiderArgumentDef | null;
  newlyUnlockedCard: string;
  visitedCell: string;
  hoodColorId: string;
  garlandId: string;
  mottoId: string;
  calmCamera: boolean;
}

export interface OpenWorldCallbacks {
  onSnapshot: (snap: OpenWorldSnapshot) => void;
  onCashDelta: (delta: number, rides: number, distMeters: number) => void;
  onContextLost: (lost: boolean) => void;
  onLoadProgress?: (pct: number, label: string) => void;
}

interface AiCar {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  coord: number;
  pos: number;
  dir: 1 | -1;
  speed: number;
  laneOffset: number;
  baseSpeed: number;
  length: number;
  halfW: number;
  type: number;
  lastTurnPos: number;
}

interface AiPedestrian {
  root: THREE.Group;
  joints: PedJoints | null;
  mixer: THREE.AnimationMixer | null;
  axis: 'x' | 'z';
  coord: number;
  sideOffset: number;
  pos: number;
  minPos: number;
  maxPos: number;
  dir: 1 | -1;
  speed: number;
  bobPhase: number;
  gender: 'male' | 'female';
  role: 'walk' | 'talk' | 'cross';
  angerTimer: number;
  speechSprite: THREE.Sprite | null;
  baseX: number;
  baseZ: number;
  talkFacing: number;
  laneJitter: number;
  waitAtCurb: boolean;
}

interface TrafficSignalNode {
  x: number;
  z: number;
  nsRed: THREE.MeshBasicMaterial;
  nsAmber: THREE.MeshBasicMaterial;
  nsGreen: THREE.MeshBasicMaterial;
  ewRed: THREE.MeshBasicMaterial;
  ewAmber: THREE.MeshBasicMaterial;
  ewGreen: THREE.MeshBasicMaterial;
  phaseOffset: number;
}

const TAMIL_ANGER_MALE = [
  'டேய்! பார்த்து ஓட்டுப்பா!',
  'ஏய்! கண்ணு தெரியலையா?',
  'கொஞ்சம் பொறுமையா ஓட்டுடா!',
  'நடு ரோட்டுல இப்படி ஓட்டுவியா?',
];

const TAMIL_ANGER_FEMALE = [
  'ஏய்! பார்த்து போங்கப்பா!',
  'என்னங்க இப்படி ஓட்டுறீங்க?',
  'அறிவில்லையா? கிட்ட வந்துட்டீங்க!',
  'கொஞ்சம் மெதுவா போங்கண்ணா!',
];

const INDIAN_CHAR_MODELS: ReadonlyArray<{ id: string; url: string; texPath: string; gender: 'male' | 'female' }> = [
  { id: 'kurta', url: '/assets/characters/indian-man-in-kurta/source/indian man in kurta (1).fbx', texPath: '/assets/characters/indian-man-in-kurta/textures/', gender: 'male' },
  { id: 'saree', url: '/assets/characters/indian-woman-in-saree/source/Catwalk Idle.fbx', texPath: '/assets/characters/indian-woman-in-saree/textures/', gender: 'female' },
  { id: 'office_woman', url: '/assets/characters/indian-office-woman/source/indian office woman.fbx', texPath: '/assets/characters/indian-office-woman/textures/', gender: 'female' },
  { id: 'man', url: '/assets/characters/indian-man/source/model.fbx', texPath: '/assets/characters/indian-man/textures/', gender: 'male' },
  { id: 'teen', url: '/assets/characters/indian-teenager/source/indian teenager.fbx', texPath: '/assets/characters/indian-teenager/textures/', gender: 'male' },
  { id: 'sunglasses', url: '/assets/characters/indian-man-sunglasses/source/indian man , sunglasses.fbx', texPath: '/assets/characters/indian-man-sunglasses/textures/', gender: 'male' },
  { id: 'gangster', url: '/assets/characters/indian-gangster/source/indian man shaven head.fbx', texPath: '/assets/characters/indian-gangster/textures/', gender: 'male' },
  { id: 'hoodie_woman', url: '/assets/characters/indian-teenager-woman-in-hoodie/source/indian woman , hoodie.fbx', texPath: '/assets/characters/indian-teenager-woman-in-hoodie/textures/', gender: 'female' },
];

function makeDuskSkyPanorama(): THREE.CanvasTexture {
  return canvasTexture(2048, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#2c3d4e');
    grad.addColorStop(0.45, '#526170');
    grad.addColorStop(0.76, '#8f6c56');
    grad.addColorStop(1, '#c98856');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Warm dusky amber sun glow matching Start Ride mode!
    const sun = g.createRadialGradient(w * 0.5, h * 0.68, 12, w * 0.5, h * 0.68, 280);
    sun.addColorStop(0, 'rgba(255,198,128,0.86)');
    sun.addColorStop(0.32, 'rgba(218,126,72,0.44)');
    sun.addColorStop(1, 'rgba(218,126,72,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, w, h);

    const drawRidge = (color: string, baseY: number, amp: number, freq: number, shift: number) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 12) {
        const u = x / w;
        const y =
          baseY -
          Math.abs(Math.sin(u * Math.PI * freq + shift)) * amp -
          Math.sin(u * Math.PI * freq * 2.3 + shift * 1.4) * amp * 0.25;
        g.lineTo(x, y);
      }
      g.lineTo(w, h);
      g.closePath();
      g.fill();
    };
    drawRidge('rgba(84,112,126,0.42)', h * 0.72, 64, 4.0, 0.4);
    drawRidge('rgba(58,92,98,0.62)', h * 0.79, 50, 5.2, 1.3);
    drawRidge('rgba(38,68,66,0.84)', h * 0.88, 32, 6.0, 2.1);

    // Iconic Marudhamalai hill temple silhouette on the western horizon!
    const tx = w * 0.22;
    const ty = h * 0.69;
    const halo = g.createRadialGradient(tx, ty - 28, 6, tx, ty - 28, 78);
    halo.addColorStop(0, 'rgba(255,232,168,0.48)');
    halo.addColorStop(1, 'rgba(255,232,168,0)');
    g.fillStyle = halo;
    g.fillRect(tx - 80, ty - 108, 160, 120);
    g.fillStyle = 'rgba(232,216,184,0.88)';
    for (let tier = 0; tier < 5; tier++) {
      const tw = 34 - tier * 5.2;
      g.fillRect(tx - tw / 2, ty - 19 - tier * 8.5, tw, 9);
    }

    // Soft evening clouds
    g.fillStyle = 'rgba(255,244,224,0.20)';
    for (const [cx, cy, rw, rh] of [
      [w * 0.14, h * 0.24, 110, 18],
      [w * 0.42, h * 0.18, 150, 22],
      [w * 0.68, h * 0.28, 120, 16],
      [w * 0.88, h * 0.22, 100, 18],
    ]) {
      g.beginPath();
      g.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function makeAsphaltRoadTexture(divided: boolean, isStreet: boolean): THREE.CanvasTexture {
  // Clean, sunlit/dusk-readable Coimbatore charcoal-grey PBR asphalt with crisp yellow & white stripes!
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = isStreet ? '#525860' : '#454a52';
    g.fillRect(0, 0, w, h);

    // Subtle tire-wear tracks (realistic surface imperfection, not blotchy squares!)
    g.fillStyle = 'rgba(0,0,0,0.08)';
    g.fillRect(w * 0.16, 0, w * 0.16, h);
    g.fillRect(w * 0.68, 0, w * 0.16, h);

    // Fine mineral aggregate micro-grain
    for (let i = 0; i < 4200; i++) {
      const rx = (i * 173 + 19) % w;
      const ry = (i * 317 + 41) % h;
      g.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
      g.fillRect(rx, ry, 2, 2);
    }

    // Crisp outer solid white shoulder lines
    g.fillStyle = isStreet ? 'rgba(248,245,235,0.8)' : '#f8f6ee';
    g.fillRect(10, 0, 8, h);
    g.fillRect(w - 18, 0, 8, h);

    if (divided) {
      // Crisp double yellow center divider
      g.fillStyle = '#f6c72a';
      g.fillRect(w / 2 - 11, 0, 7, h);
      g.fillRect(w / 2 + 4, 0, 7, h);
      // Crisp dashed white lane lines
      g.fillStyle = '#f8f6ee';
      for (let y = 18; y < h; y += 128) {
        g.fillRect(w * 0.25 - 4, y, 8, 72);
        g.fillRect(w * 0.75 - 4, y, 8, 72);
      }
    } else if (!isStreet) {
      // Crisp double yellow center line + white lane dashes + parking shoulder markings
      g.fillStyle = '#f6c72a';
      g.fillRect(w / 2 - 7, 0, 5, h);
      g.fillRect(w / 2 + 2, 0, 5, h);
      g.fillStyle = 'rgba(248,246,238,0.85)';
      for (let y = 20; y < h; y += 128) {
        g.fillRect(w * 0.26 - 3, y, 6, 56);
        g.fillRect(w * 0.74 - 3, y, 6, 56);
      }
      // White parking bay edge markings along outer left shoulder
      g.fillStyle = 'rgba(248,246,238,0.88)';
      g.fillRect(62, 0, 4, h);
      for (let y = 0; y < h; y += 128) {
        g.fillRect(18, y, 46, 5);
      }
    } else {
      // Crisp yellow/white dashed center stripes on ALL smaller center & side streets!
      g.fillStyle = '#f5c733';
      for (let y = 16; y < h; y += 128) {
        g.fillRect(w / 2 - 3, y, 6, 60);
      }
      g.fillStyle = 'rgba(248,246,238,0.72)';
      for (let y = 86; y < h; y += 128) {
        g.fillRect(w / 2 - 2, y, 4, 24);
      }
    }
  });
}

function buildElevatedRoadMesh(seg: RoadSegmentDef, mat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const len = seg.to - seg.from;
  const hw = seg.width * 0.5;
  const segLen = 10;
  const steps = Math.ceil(len / segLen);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const sidePos: number[] = [];
  const sideIdx: number[] = [];
  let vIdx = 0;
  let svIdx = 0;

  const evalElev = (along: number) => {
    if (!seg.elevation) return 0.04;
    const e0 = seg.elevation.elevFrom ?? seg.from;
    const e1 = seg.elevation.elevTo ?? seg.to;
    if (along <= e0 || along >= e1) return 0.04;
    const t = Math.max(0, Math.min(1, Math.min((along - e0) / seg.elevation.rampLen, (e1 - along) / seg.elevation.rampLen)));
    return 0.04 + seg.elevation.peakY * (t * t * (3 - 2 * t));
  };

  for (let i = 0; i < steps; i++) {
    const a0 = seg.from + (i / steps) * len;
    const a1 = seg.from + ((i + 1) / steps) * len;
    const y0 = evalElev(a0);
    const y1 = evalElev(a1);
    const v0 = (a0 - seg.from) / 14;
    const v1 = (a1 - seg.from) / 14;

    if (seg.axis === 'x') {
      positions.push(a0, y0, seg.coord - hw, a0, y0, seg.coord + hw, a1, y1, seg.coord + hw, a1, y1, seg.coord - hw);
      // Side concrete fascia & parapet for elevated spans
      if (y0 > 0.2 || y1 > 0.2) {
        sidePos.push(a0, y0 - 1.15, seg.coord - hw - 0.35, a0, y0 + 0.85, seg.coord - hw - 0.35, a1, y1 + 0.85, seg.coord - hw - 0.35, a1, y1 - 1.15, seg.coord - hw - 0.35);
        sideIdx.push(svIdx, svIdx + 1, svIdx + 2, svIdx, svIdx + 2, svIdx + 3);
        svIdx += 4;
        sidePos.push(a0, y0 + 0.85, seg.coord + hw + 0.35, a0, y0 - 1.15, seg.coord + hw + 0.35, a1, y1 - 1.15, seg.coord + hw + 0.35, a1, y1 + 0.85, seg.coord + hw + 0.35);
        sideIdx.push(svIdx, svIdx + 1, svIdx + 2, svIdx, svIdx + 2, svIdx + 3);
        svIdx += 4;
      }
    } else {
      positions.push(seg.coord - hw, y0, a0, seg.coord + hw, y0, a0, seg.coord + hw, y1, a1, seg.coord - hw, y1, a1);
    }
    uvs.push(0, v0, 1, v0, 1, v1, 0, v1);
    indices.push(vIdx, vIdx + 1, vIdx + 2, vIdx, vIdx + 2, vIdx + 3);
    vIdx += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const roadMesh = new THREE.Mesh(geo, mat);
  roadMesh.receiveShadow = true;
  grp.add(roadMesh);

  // Add concrete side girders + piers + cable-stayed pylons for flyovers & Grand Endless Bridge!
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xbcb7ad, roughness: 0.88 });
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0xebe8e0, roughness: 0.55, metalness: 0.1 });
  const cableMat = new THREE.MeshBasicMaterial({ color: 0xdce4ee });
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.5, metalness: 0.6 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });

  if (sidePos.length > 0) {
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
    sGeo.setIndex(sideIdx);
    sGeo.computeVertexNormals();
    const sMat = concreteMat.clone();
    sMat.side = THREE.DoubleSide;
    grp.add(new THREE.Mesh(sGeo, sMat));
  }

  if (seg.elevation) {
    const e0 = seg.elevation.elevFrom ?? seg.from;
    const e1 = seg.elevation.elevTo ?? seg.to;
    const crossList = seg.axis === 'x' ? [-1020, -680, -340, 20, 380, 680, 980, 1180] : [-680, -360, 0, 360, 680];
    for (let a = e0 + 36; a < e1 - 24; a += 44) {
      const y = evalElev(a);
      if (y < 1.6) continue;
      // NEVER drop a concrete pier inside a perpendicular ground road!
      if (!crossList.some((c) => Math.abs(a - c) < 16)) {
        const pier = new THREE.Mesh(new RoundedBoxGeometry(2.8, y, 4.6, 2, 0.28), concreteMat);
        if (seg.axis === 'x') pier.position.set(a, y * 0.5 - 0.5, seg.coord);
        else pier.position.set(seg.coord, y * 0.5 - 0.5, a);
        grp.add(pier);
      }

      // Highway deck street lights on both sides of elevated flyover
      for (const side of [-1, 1]) {
        const lx = seg.axis === 'x' ? a : seg.coord + side * (hw + 0.25);
        const lz = seg.axis === 'x' ? seg.coord + side * (hw + 0.25) : a;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.2, 6), lampPostMat);
        post.position.set(lx, y + 3.1, lz);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.24), lampGlowMat);
        bulb.position.set(lx, y + 6.1, lz - side * 0.35);
        grp.add(post, bulb);
      }
    }
  }

  // Towering cable-stayed pylons on the Grand Endless Coimbatore–Chennai Skyway Bridge!
  if (seg.cableStayed && seg.pylonsAt) {
    for (const px of seg.pylonsAt) {
      const baseY = evalElev(px);
      for (const pz of [-hw - 0.9, hw + 0.9]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(2.8, 48, 2.2), pylonMat);
        tower.position.set(px, baseY + 18, seg.coord + pz);
        grp.add(tower);

        // Diagonal fan of gleaming steel stay cables!
        for (let k = 1; k <= 5; k++) {
          const span = k * 24;
          const topY = baseY + 38 - k * 2.4;
          for (const dir of [-1, 1]) {
            const pA = new THREE.Vector3(px, topY, seg.coord + pz);
            const anchorX = px + dir * span;
            const pB = new THREE.Vector3(anchorX, evalElev(anchorX) + 0.7, seg.coord + pz * 0.92);
            const diff = new THREE.Vector3().subVectors(pB, pA);
            const dist = diff.length();
            const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, dist, 5), cableMat);
            cable.position.copy(pA).addScaledVector(diff, 0.5);
            cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
            grp.add(cable);
          }
        }
      }
      // Upper concrete cross-beam connecting twin pylons
      const cross = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, seg.width + 3.2), pylonMat);
      cross.position.set(px, baseY + 35, seg.coord);
      grp.add(cross);
      // Red aviation beacon lights atop pylons
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xff2e2e }),
      );
      beacon.position.set(px, baseY + 42.6, seg.coord - hw - 0.9);
      const beacon2 = beacon.clone();
      beacon2.position.z = seg.coord + hw + 0.9;
      grp.add(beacon, beacon2);
    }

    // Highway overhead blue gantry signs announcing Coimbatore ↔ Chennai!
    const g1 = signTexture('← COIMBATORE · GANDHIPURAM  |  CHENNAI · MARINA →', '#114d86', '#fff7e0');
    const g2 = signTexture('GRAND ENDLESS SKYWAY BRIDGE · NH-48', '#0d5e42', '#ffd86b');
    for (const gx of [-150, 170]) {
      const gy = evalElev(gx);
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.2, 0.45), lampPostMat);
      postL.position.set(gx, gy + 4.1, seg.coord - hw - 0.4);
      const postR = postL.clone();
      postR.position.z = seg.coord + hw + 0.4;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, seg.width + 1.4), lampPostMat);
      beam.position.set(gx, gy + 8.0, seg.coord);
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(14.6, 2.3),
        new THREE.MeshBasicMaterial({ map: gx < 0 ? g1 : g2, side: THREE.DoubleSide }),
      );
      board.position.set(gx, gy + 8.0, seg.coord);
      board.rotation.y = Math.PI / 2;
      grp.add(postL, postR, beam, board);
    }
  }

  return grp;
}

export class OpenWorldEngine {
  private host: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bokehPass: BokehPass | null = null;
  private volumetricShafts: THREE.Mesh[] = [];
  private scene: THREE.Scene;
  private cam: THREE.PerspectiveCamera;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private bikeLight: THREE.PointLight;
  private headlightSpot: THREE.SpotLight;
  private headlightTarget = new THREE.Object3D();
  private headlightRoadPool: THREE.Mesh;
  private opts: GameOptions;
  private keys: InputKeys;
  private callbacks: OpenWorldCallbacks;

  private playerPivot = new THREE.Group();
  private playerModel: THREE.Group;
  private playerHeadlight: THREE.Mesh;
  private passengerVisual: THREE.Group;
  private footHero: THREE.Group;
  private footHeroJoints: {
    hipL: THREE.Object3D | null;
    hipR: THREE.Object3D | null;
    kneeL: THREE.Object3D | null;
    kneeR: THREE.Object3D | null;
    armL: THREE.Object3D | null;
    armR: THREE.Object3D | null;
    torso: THREE.Object3D | null;
    head: THREE.Object3D | null;
  };
  private shopRings = new Map<string, THREE.Mesh>();
  private trainSystem: TrainSystem;
  private hillSystem: AnimatedHillSystem;
  private pickupBeacon: THREE.Group;
  private dropBeacon: THREE.Group;
  private routeGuideArrow: THREE.Mesh;
  private gpsLine: THREE.Line;
  private gpsNodeGroup: THREE.Group;
  private gpsNodeGeo: THREE.CylinderGeometry;
  private gpsNodeMat: THREE.MeshBasicMaterial;
  private oceanMesh: THREE.Mesh | null = null;
  private skyDome: THREE.Mesh | null = null;
  private aiCars: AiCar[] = [];
  private aiPeds: AiPedestrian[] = [];
  private trafficSignals: TrafficSignalNode[] = [];
  private cullableTrees: THREE.Group[] = [];
  private cullableBlocks: THREE.Mesh[] = [];
  private colliders = new WorldColliderGrid(32);
  private pushpaHouse: PushpaHouseHandles | null = null;
  private nearGarage = false;
  private garageOpen = false;
  private nearHomeDoor = false;
  private storyActive = false;
  private storyCompleted = false;
  private storyChapterIdx = 0;
  private storyBeacon: THREE.Group;
  private cutsceneActive = false;
  private cutsceneShots: ReadonlyArray<CutsceneShot> = [];
  private cutsceneShotIdx = 0;
  private cutsceneShotT = 0;
  private cutsceneIsFinale = false;
  private lastCullTime = 0;
  private isMobileDevice = false;
  private avgFrameMs = 16.6;
  private currentPixelRatio = 1.0;
  private lastDprAdjustTime = 0;
  private lastMouseMoveTime = 0;
  private shopKeeperSlots: Array<{ parent: THREE.Group; pos: THREE.Vector3; rotY: number }> = [];
  private shopKeeperJoints: Array<{ joints: PedJoints; phase: number }> = [];
  private glbAssetSlots: Array<{ pos: THREE.Vector3; rotY: number; scale: number; kind: string }> = [];
  private loadedAssetTemplates = new Map<string, THREE.Group>();

  // Player kinematic state — Starts right at Pushpa Raj's Villa & Garage Driveway!
  private px = PUSHPA_HOUSE_POS.spawnX;
  private pz = PUSHPA_HOUSE_POS.spawnZ;
  private py = 0;
  private heading = PUSHPA_HOUSE_POS.spawnHeading; // Facing West out onto Gandhipuram Rd!
  private speed = 0; // m/s (signed: negative = reverse)
  private steerAngle = 0;
  private leanAngle = 0;
  private pitchAngle = 0;
  private rollAngle = 0;
  private slopePitch = 0;
  private slopeRoll = 0;
  private vehicleRig: VehiclePhysicsRig;
  private fixedPhysAcc = 0;
  private onFoot = false;
  private heroFaceYaw = PUSHPA_HOUSE_POS.spawnHeading;
  private vx = PUSHPA_HOUSE_POS.spawnX; // parked vehicle position
  private vz = PUSHPA_HOUSE_POS.spawnZ;
  private vy = 0;
  private vHeading = PUSHPA_HOUSE_POS.spawnHeading;
  private walkPhase = 0;
  private runHeld = false;
  private jumpOffsetY = 0;
  private jumpVelY = 0;
  private stamina = 100;
  private mood = 85;
  private nearbyShop: OpenWorldShopDef | null = null;
  private activeShop: OpenWorldShopDef | null = null;
  private worldTime = 0;
  private totalMeters = 0;
  private headlightsOn = true;
  private camMode: OpenWorldCamMode = 'chase';
  private camYawTarget = 0;
  private camYaw = 0;
  private camPitchTarget = 0;
  private camPitch = 0;
  private mouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private cleanupMouseListeners: (() => void) | null = null;
  private paused = false;
  private disposed = false;
  private frameId = 0;
  private prevTime = 0;
  private lastHudEmit = 0;
  private lastBellTime = 0;

  // Endless Pushpa Raj Ride App (Rapido-style) state
  private appOnline = true;
  private jobSerial = 1;
  private offeredJob: RideJobDef | null = null;
  private activeJob: RideJobDef | null = null;
  private activeWaypoints: WaypointPt[] = [];
  private lastPickupId = '';
  private lastDropoffId = '';
  private usedPairs = new Set<string>();
  private lastGpsRebuildX = 0;
  private lastGpsRebuildZ = 0;
  private mouseLookUsed = false;
  private trainDispatched = false;
  private shopOpened = false;
  private ridesCompleted = 0;
  private sessionEarnings = 0;
  private driverRating = 4.9;
  private rideHistory: CompletedRideRecord[] = [];
  private notice = '';
  private noticeUntil = 0;
  private blockedWarning = '';

  // === Mumbai Auto–style Atmosphere, Katta, Shift, Meter, Police & Cosmetics ===
  private atmosphereFX: AtmosphereFXHandles | null = null;
  private kattaLife: KattaAndLifeHandles | null = null;
  private pedUmbrellas: THREE.Object3D[] = [];
  private shiftMode: ShiftModeId = 'free';
  private inGameHour = 17.0;
  private timeOfDay: TimeOfDayId = 'golden';
  private skyWeather: SkyWeatherId = 'dry';
  private shiftDurationSec = 0;
  private shiftTimeLeftSec = 0;
  private shiftGoal: ShiftGoalDef | null = null;
  private shiftGoalProgress = 0;
  private shiftGoalDone = false;
  private shiftEnded = false;
  private shiftRides = 0;
  private shiftTips = 0;
  private shiftKmStart = 0;
  private shiftHornCount = 0;
  private rideHornUsed = false;
  private rideCrashed = false;
  private ownAuto = false;
  private hasPompomHorn = false;
  private hasSofaSeat = false;
  private hasShocks = false;
  private hasEngineTune = false;
  private goodwill = 92;
  private quietZoneName = '';
  private policeWarned = false;
  private policeFines = 0;
  private policeWarning = '';
  private policeWarningUntil = 0;
  private nearKatta = false;
  private kattaVisitedThisShift = false;
  private shareRun: ShareRunState | null = null;
  private activeArgument: RiderArgumentDef | null = null;
  private nextArgAtMeters = 240;
  private lastCellKey = '';
  private newlyUnlockedCard = '';
  private cardClearTime = 0;
  private hoodColorId = 'black';
  private garlandId = 'marigold';
  private mottoId = 'jhukega';
  private calmCamera = false;
  private steeringFeel: SteeringFeel = 'normal';
  private autoThrottle = false;

  // Audio context for train horn & LC bell
  private audioCtx: AudioContext | null = null;
  private _camTarget = new THREE.Vector3();
  private _lookTarget = new THREE.Vector3();

  constructor(
    host: HTMLElement,
    opts: GameOptions,
    keys: InputKeys,
    callbacks: OpenWorldCallbacks,
    initialHillMap?: 'marudhamalai' | 'ooty',
  ) {
    this.host = host;
    this.opts = { ...opts };
    this.keys = keys;
    this.callbacks = callbacks;

    // Smart mobile-aware WebGL setup: crisp ACES visuals at silky-smooth 60 FPS on ALL devices!
    this.isMobileDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 4) <= 4);
    const maxDpr = this.isMobileDevice ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.25);
    this.currentPixelRatio = maxDpr;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobileDevice,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.renderer.shadowMap.enabled = false;
    setMaxAnisotropy(Math.min(this.isMobileDevice ? 2 : 4, this.renderer.capabilities.getMaxAnisotropy()));

    this.renderer.domElement.className = 'w-full h-full block';
    host.innerHTML = '';
    host.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      callbacks.onContextLost(true);
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      callbacks.onContextLost(false);
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x5c6670);
    this.scene.fog = new THREE.FogExp2(0x7c868e, this.isMobileDevice ? 0.0025 : 0.0021);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Balanced far plane: crisp Marudhamalai/Ooty hills on desktop, fast fog-blended far plane on mobile!
    this.cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.2, this.isMobileDevice ? 480 : 620);

    // === GTA VICE CITY STYLE MOUSE LOOK (Pointer Lock on click + infinite 360° movementX/Y + auto-center while driving!) ===
    const canvas = this.renderer.domElement;
    const onMouseDown = (e: MouseEvent) => {
      if (this.activeShop || this.garageOpen) return;
      const isFirstPersonVehicle = this.camMode === 'helmet' && !this.onFoot;
      // Never lock the cursor into FPS walking-character look while seated in first-person vehicle cockpit!
      if (!isFirstPersonVehicle && e.button === 0 && document.pointerLockElement !== canvas) {
        canvas.requestPointerLock?.();
      }
      if (e.button === 0 || e.button === 2) {
        this.mouseDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    };
    const onMouseUp = () => {
      this.mouseDragging = false;
      // In first-person Auto/vehicle view, releasing mouse drag smoothly recenters straight ahead!
      if (this.camMode === 'helmet' && !this.onFoot) {
        this.camYawTarget = 0;
        this.camPitchTarget = 0;
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      if (this.activeShop || this.garageOpen) return;
      const isFirstPersonVehicle = this.camMode === 'helmet' && !this.onFoot;
      if (isFirstPersonVehicle) {
        // First-person vehicle cockpit: ignore free cursor/pointer-lock movement completely!
        // Only allow gentle clamped driver head-peek (±24°) while actively dragging mouse button.
        if (document.pointerLockElement === canvas) {
          document.exitPointerLock?.();
        }
        if (this.mouseDragging) {
          const dx = e.clientX - this.lastMouseX;
          const dy = e.clientY - this.lastMouseY;
          this.lastMouseX = e.clientX;
          this.lastMouseY = e.clientY;
          this.camYawTarget = Math.max(-0.42, Math.min(0.42, this.camYawTarget - dx * 0.004));
          this.camPitchTarget = Math.max(-0.08, Math.min(0.16, this.camPitchTarget + dy * 0.0025));
          this.lastMouseMoveTime = this.worldTime;
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) this.mouseLookUsed = true;
        }
        return;
      }
      if (document.pointerLockElement === canvas) {
        // Infinite smooth 360° GTA Vice City mouse orbit when walking on foot or in chase cam!
        this.camYawTarget -= e.movementX * 0.0042;
        this.camPitchTarget = Math.max(-0.22, Math.min(0.68, this.camPitchTarget + e.movementY * 0.0032));
        this.lastMouseMoveTime = this.worldTime;
        if (Math.abs(e.movementX) > 1 || Math.abs(e.movementY) > 1) this.mouseLookUsed = true;
      } else if (this.mouseDragging) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.camYawTarget -= dx * 0.007;
        this.camPitchTarget = Math.max(-0.22, Math.min(0.68, this.camPitchTarget + dy * 0.004));
        this.lastMouseMoveTime = this.worldTime;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) this.mouseLookUsed = true;
      }
    };
    const onDblClick = () => this.resetCameraLook();
    const onCtxMenu = (e: MouseEvent) => e.preventDefault();
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('dblclick', onDblClick);
    canvas.addEventListener('contextmenu', onCtxMenu);
    this.cleanupMouseListeners = () => {
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('dblclick', onDblClick);
      canvas.removeEventListener('contextmenu', onCtxMenu);
    };

    // 360° Western Ghats Dusk Sky Cylinder (expanded to frame Ooty & Marudhamalai mountain vistas!)
    const skyTex = makeDuskSkyPanorama();
    this.skyDome = new THREE.Mesh(
      new THREE.CylinderGeometry(1080, 1080, 620, 48, 1, true),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.skyDome.position.y = 140;
    this.scene.add(this.skyDome);

    this.hemi = new THREE.HemisphereLight(0x98b5cc, 0x453b31, 1.06);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffb870, 1.48);
    this.sun.position.set(-140, 180, 95);
    this.sun.castShadow = false;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // Subtle warm terracotta ground-bounce Global Illumination fill light!
    const bounceLight = new THREE.DirectionalLight(0xd99b6a, 0.42);
    bounceLight.position.set(80, -40, -100);
    this.scene.add(bounceLight);

    // Subtle volumetric golden-hour sun shafts along main avenues
    const shaftGeo = new THREE.ConeGeometry(16, 120, 12, 1, true);
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xffd28c,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (const [sx, sz] of [
      [-680, 50],
      [-340, -280],
      [10, 0],
      [680, 40],
      [980, 0],
    ]) {
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(sx, 48, sz);
      shaft.rotation.z = 0.28;
      shaft.rotation.x = -0.14;
      this.volumetricShafts.push(shaft);
      this.scene.add(shaft);
    }

    // Direct crisp rendering (BokehPass double-rendered the entire scene & blurred distant city, causing heavy lag!)
    this.composer = null;
    this.bokehPass = null;

    this.bikeLight = new THREE.PointLight(0xffdfa6, 0, 26, 1.45);
    this.scene.add(this.bikeLight);

    // Real forward-aiming warm halogen SpotLight (illuminates asphalt, curbs, walls & pedestrians in 3D!)
    this.headlightSpot = new THREE.SpotLight(0xffe9bf, 0, 78, Math.PI / 4.2, 0.78, 1.22);
    this.headlightSpot.castShadow = false;
    this.scene.add(this.headlightSpot);
    this.scene.add(this.headlightTarget);
    this.headlightSpot.target = this.headlightTarget;

    // Realistic soft-feathered warm ivory→amber ground headlight fan right on the road ahead!
    const beamTex = canvasTexture(512, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      // Use heavy canvas blur so the edges melt naturally into dark asphalt (ZERO sharp triangle edge!)
      g.save();
      g.filter = 'blur(34px)';
      const vGrad = g.createLinearGradient(0, h, 0, h * 0.08);
      vGrad.addColorStop(0.0, 'rgba(255, 240, 200, 0.92)');
      vGrad.addColorStop(0.24, 'rgba(255, 224, 168, 0.72)');
      vGrad.addColorStop(0.58, 'rgba(255, 204, 132, 0.34)');
      vGrad.addColorStop(1.0, 'rgba(255, 185, 108, 0.0)');
      g.fillStyle = vGrad;
      g.beginPath();
      g.moveTo(w * 0.38, h + 18);
      g.lineTo(w * 0.62, h + 18);
      g.lineTo(w * 0.88, h * 0.14);
      g.lineTo(w * 0.12, h * 0.14);
      g.closePath();
      g.fill();
      // Tighter inner hot-spot core matching twin/single auto halogen reflector
      const coreGrad = g.createRadialGradient(w * 0.5, h * 0.86, 12, w * 0.5, h * 0.72, w * 0.34);
      coreGrad.addColorStop(0.0, 'rgba(255, 250, 232, 0.95)');
      coreGrad.addColorStop(0.45, 'rgba(255, 232, 180, 0.45)');
      coreGrad.addColorStop(1.0, 'rgba(255, 210, 140, 0.0)');
      g.fillStyle = coreGrad;
      g.fillRect(0, 0, w, h);
      g.restore();
    });
    const poolGeo = new THREE.PlaneGeometry(16.5, 44);
    poolGeo.rotateX(-Math.PI / 2);
    poolGeo.translate(0, 0.08, -22);
    this.headlightRoadPool = new THREE.Mesh(
      poolGeo,
      new THREE.MeshBasicMaterial({
        map: beamTex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
    );
    this.headlightRoadPool.visible = false;
    this.headlightRoadPool.frustumCulled = false;
    this.playerPivot.add(this.headlightRoadPool);

    // Build entire merged Coimbatore–Chennai Open World with live loading progress!
    const report = (pct: number, label: string) => callbacks.onLoadProgress?.(pct, label);
    report(12, 'Building terrain, Valankulam Lake & Marina Beach…');
    this.buildWorldTerrainAndWater();
    report(26, 'Laying clean PBR roads, parking bays & intersections…');
    this.buildAllRoads();
    report(40, 'Constructing Coimbatore & Chennai skyline (1.5" gap)…');
    this.buildDistrictLandmarksAndCity();
    report(46, 'Sculpting Marudhamalai Temple bends & Ooty 7-hairpin ghat road…');
    this.hillSystem = buildHillsAndGhatSystems(this.scene);
    buildDetailedCityLandmarks(this.scene, this.colliders);
    this.pushpaHouse = buildPushpaRajHouseAndGarage(this.scene, this.colliders);
    this.atmosphereFX = buildAtmosphereFX(this.scene, this.isMobileDevice);
    this.kattaLife = buildKattaAndStreetLife(this.scene, this.atmosphereFX.lampGlowMeshes, this.colliders);
    report(52, 'Opening Tea Shops, Bhelpuri Stalls & IndianOil Petrol Bunks…');
    this.buildInteractiveShops();
    this.buildInstancedTrees();
    report(60, 'Launching 110+ smart AI vehicles across left-hand lanes…');
    this.buildAiTraffic();

    // 25-Coach Indian Railways Express + Twin KJM Locomotives + 7 Guarded LC Gates!
    report(68, 'Assembling 25-coach Indian Railways Express & LC gates…');
    this.trainSystem = createOpenWorldTrainSystem(this.scene);

    // Pickup (emerald), Dropoff (gold), and Story Campaign (crimson-gold) glowing beacons
    this.pickupBeacon = this.buildBeacon(0x1ee07c, 'PICKUP');
    this.dropBeacon = this.buildBeacon(0xf5b92a, 'DROP');
    this.storyBeacon = this.buildBeacon(0xe02828, 'STORY');
    this.scene.add(this.pickupBeacon, this.dropBeacon, this.storyBeacon);

    // Floating directional GPS arrow above player vehicle pointing toward active target!
    const arrowGeo = new THREE.ConeGeometry(0.42, 1.25, 4);
    arrowGeo.rotateX(-Math.PI / 2);
    this.routeGuideArrow = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({ color: 0x1ee07c }),
    );
    this.routeGuideArrow.visible = false;
    this.scene.add(this.routeGuideArrow);

    // Road-following 3D GPS route line + corner waypoint markers
    this.gpsLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x1ee07c, transparent: true, opacity: 0.95 }),
    );
    this.gpsLine.visible = false;
    this.gpsLine.frustumCulled = false;
    this.scene.add(this.gpsLine);
    this.gpsNodeGeo = new THREE.CylinderGeometry(0.55, 0.55, 2.2, 8);
    this.gpsNodeMat = new THREE.MeshBasicMaterial({ color: 0x1ee07c, transparent: true, opacity: 0.65 });
    this.gpsNodeGroup = new THREE.Group();
    this.gpsNodeGroup.visible = false;
    this.scene.add(this.gpsNodeGroup);

    // Player Vehicle Rig (supports ALL vehicles: RX100, Scooter, 250, 350, 500, Pushpa 2 Auto, Pushpa 2 Pajero!)
    this.vehicleRig = new VehiclePhysicsRig(opts.bike);
    this.vehicleRig.heading = this.heading;
    this.playerModel = this.createPlayerVehicleMesh(opts.bike, opts.paint, opts.outfit);
    applyAutoCosmeticsToMesh(this.playerModel, this.getVehicleClass(), this.hoodColorId, this.garlandId, this.mottoId);
    this.vehicleRig.bindVisualModel(this.playerModel);
    this.playerPivot.add(this.playerModel);

    // Headlight beam cone
    const hGeo = new THREE.ConeGeometry(2.2, 18, 12, 1, true);
    hGeo.rotateX(Math.PI / 2);
    hGeo.translate(0, 0, -9);
    this.playerHeadlight = new THREE.Mesh(
      hGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffe8a8,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.playerHeadlight.position.set(0, 0.85, -1.0);
    this.playerPivot.add(this.playerHeadlight);

    // Simple seated pillion passenger shown when riding a bike/scooter during active dropoff
    this.passengerVisual = this.buildPillionPassenger();
    this.passengerVisual.visible = false;
    this.playerPivot.add(this.passengerVisual);

    this.scene.add(this.playerPivot);

    // Standing articulated Pushpa Raj character for getting out, walking, running & visiting shops!
    const pack = getTexturePack();
    this.footHero = buildHeroStanding(opts.outfit || 'emerald', pack.fabricNormal);
    this.footHero.visible = false;
    this.footHeroJoints = {
      hipL: this.footHero.getObjectByName('UpperLeg_L') || null,
      hipR: this.footHero.getObjectByName('UpperLeg_R') || null,
      kneeL: this.footHero.getObjectByName('LowerLeg_L') || null,
      kneeR: this.footHero.getObjectByName('LowerLeg_R') || null,
      armL: this.footHero.getObjectByName('riderArmL') || null,
      armR: this.footHero.getObjectByName('riderArmR') || null,
      torso: this.footHero.getObjectByName('riderTorso') || null,
      head: this.footHero.getObjectByName('riderHead') || null,
    };
    this.scene.add(this.footHero);

    this.applyWeather(opts.weather);
    this.resize();
    this.paused = true; // Pause physics until loading screen reaches 100%!
    this.startLoop();

    // Generate initial ride offer — OR auto-launch straight into Marudhamalai / Ooty 3D hill climb!
    if (initialHillMap === 'marudhamalai') {
      const base = LANDMARKS.find((l) => l.id === 'marudhamalai');
      const top = LANDMARKS.find((l) => l.id === 'marudhamalai_top');
      if (base && top) {
        this.fastTravelTo(base);
        this.activeJob = {
          id: 'HILL-MARU',
          passengerName: 'Murugan Devotee',
          rating: 5.0,
          pickup: base,
          dropoff: top,
          distanceMeters: 1200,
          distanceKm: 1.2,
          baseFare: 450,
          vehicleLabel: this.opts.bike === 'pajero' ? 'Pushpa Prime SUV' : this.opts.bike === 'auto' ? 'Pushpa 2 Auto' : 'Rapido Bike',
          phase: 'toDropoff',
          startedAt: 0,
          tipBonus: 0,
          tag: 'EXPRESS',
        };
        this.rebuildGpsRoute();
        this.showNotice('Marudhamalai Temple Climb! Follow gold GPS up the bends & return downhill!', 5.2);
      }
    } else if (initialHillMap === 'ooty') {
      const base = LANDMARKS.find((l) => l.id === 'ooty_base');
      const top = LANDMARKS.find((l) => l.id === 'ooty_top');
      if (base && top) {
        this.fastTravelTo(base);
        this.activeJob = {
          id: 'HILL-OOTY',
          passengerName: 'Nilgiris Tourist',
          rating: 5.0,
          pickup: base,
          dropoff: top,
          distanceMeters: 2800,
          distanceKm: 2.8,
          baseFare: 850,
          vehicleLabel: this.opts.bike === 'pajero' ? 'Pushpa Prime SUV' : this.opts.bike === 'auto' ? 'Pushpa 2 Auto' : 'Rapido Bike',
          phase: 'toDropoff',
          startedAt: 0,
          tipBonus: 0,
          tag: 'LONG DISTANCE',
        };
        this.rebuildGpsRoute();
        this.showNotice('Ooty 7-Hairpin Ghat Climb! Drive up to Ooty Hilltop Bus Stand & return down!', 5.2);
      }
    } else {
      this.offeredJob = this.createNextRideJob();
      this.showNotice('Welcome to Pushpa Raj Villa & Garage! Press [G] to switch rides!', 4.8);
    }

    // Preload 300 pedestrians immediately + GLB assets & pre-compile shaders during the loading screen!
    report(74, 'Spawning 300 smart AI pedestrians & sidewalk groups…');
    this.loadIndianPedestrianModels();
    this.emitHud();
    void this.preloadOpenWorldAssets(report);
  }

  private async preloadOpenWorldAssets(report: (pct: number, label: string) => void): Promise<void> {
    const loader = new GLTFLoader();
    const fastEntries: Array<[string, string, string]> = [
      ['indian_shop', '/assets/models/indian_shop.glb', 'Indian local shops'],
      ['bhelpuri', '/assets/models/bhelpuri_shop_by_ajay_indian_local_shop.glb', 'Bhelpuri stall'],
      ['ambassador', '/assets/models/hindustan_ambassador.glb', 'Hindustan Ambassador'],
      ['scooter', '/assets/models/archive_sm_vintage_scooter_01_a.glb', 'Vintage scooters'],
      ['motorcycle', '/assets/models/classic_motorcycle.glb', 'Classic motorcycles'],
      ['cow', '/assets/models/cow.glb', 'Street cows'],
    ];

    const loadOneWithTimeout = (url: string, timeoutMs = 4500): Promise<THREE.Group | null> =>
      new Promise((resolve) => {
        let done = false;
        const timer = window.setTimeout(() => {
          if (!done) {
            done = true;
            resolve(null);
          }
        }, timeoutMs);
        loader.load(
          url,
          (gltf) => {
            if (done) return;
            done = true;
            window.clearTimeout(timer);
            resolve(gltf.scene);
          },
          undefined,
          () => {
            if (done) return;
            done = true;
            window.clearTimeout(timer);
            resolve(null);
          },
        );
      });

    for (let i = 0; i < fastEntries.length; i++) {
      if (this.disposed) return;
      const [kind, url, label] = fastEntries[i];
      const pct = 76 + Math.round((i / fastEntries.length) * 18);
      report(pct, `Loading ${label}…`);
      const root = await loadOneWithTimeout(url, 4200);
      if (this.disposed) return;
      if (root) {
        this.placeLoadedGlbTemplate(kind, root);
      }
      // Yield 1 tick so progress bar animates smoothly with zero UI freeze!
      await new Promise((r) => window.setTimeout(r, 16));
    }

    if (this.disposed) return;
    report(95, 'Compiling PBR shaders across 360° camera views…');
    await new Promise((r) => window.setTimeout(r, 20));
    try {
      // Pre-warm GPU shaders across all 4 cardinal directions so first mouse pan has ZERO lag spike!
      const savedPos = this.cam.position.clone();
      const savedQuat = this.cam.quaternion.clone();
      for (let a = 0; a < 4; a++) {
        const yaw = a * (Math.PI * 0.5);
        this.cam.position.set(this.px - Math.sin(yaw) * 4.5, this.py + 2.4, this.pz - Math.cos(yaw) * 4.5);
        this.cam.lookAt(this.px + Math.sin(yaw) * 18, this.py + 1.2, this.pz + Math.cos(yaw) * 18);
        this.cam.updateMatrixWorld();
        this.renderer.compile(this.scene, this.cam);
        this.render();
      }
      this.cam.position.copy(savedPos);
      this.cam.quaternion.copy(savedQuat);
    } catch {
      // Safe fallback
    }

    if (this.disposed) return;
    this.paused = false;
    report(100, 'Welcome to Coimbatore–Chennai Open World!');

    // Quietly stream huge optional panipuri_cart (59 MB) after player is already playing!
    window.setTimeout(() => {
      if (this.disposed) return;
      void loadOneWithTimeout('/assets/models/panipuri_cart_indian_appetizers.glb', 15000).then((root) => {
        if (!this.disposed && root) this.placeLoadedGlbTemplate('panipuri', root);
      });
    }, 3500);
  }

  private placeLoadedGlbTemplate(kind: string, root: THREE.Group): void {
    const box = new THREE.Box3().setFromObject(root);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
    const norm = new THREE.Group();
    root.scale.setScalar(1 / maxDim);
    root.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(root);
    const c2 = new THREE.Vector3();
    b2.getCenter(c2);
    root.position.set(-c2.x, -b2.min.y, -c2.z);
    norm.add(root);
    this.loadedAssetTemplates.set(kind, norm);

    for (const slot of this.glbAssetSlots) {
      if (slot.kind !== kind) continue;
      const inst = norm.clone(true);
      inst.position.copy(slot.pos);
      inst.rotation.y = slot.rotY;
      inst.scale.setScalar(slot.scale);
      this.scene.add(inst);
    }
  }

  private getVehicleClass(): 'bike' | 'auto' | 'pajero' {
    if (this.opts.bike === 'pajero') return 'pajero';
    if (this.opts.bike === 'auto') return 'auto';
    return 'bike';
  }

  private createPlayerVehicleMesh(bike: BikeCC, paint: number, outfit: OutfitId): THREE.Group {
    const model = buildBike(bike, true);
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mat = o.material;
      if (mat instanceof THREE.MeshPhysicalMaterial && mat.name === 'enamel') {
        mat.color.setHex(paint || mat.userData.factory);
      }
      o.castShadow = true;
    });
    applyOutfitToObject(model, outfit || 'emerald');
    return model;
  }

  private buildPillionPassenger(): THREE.Group {
    const g = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({ color: 0xe64a35, roughness: 0.75 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.8 });
    const skin = new THREE.MeshStandardMaterial({ color: 0x9b6442, roughness: 0.68 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.8 });

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.34), pants);
    legs.position.set(0, 0.82, 0.38);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.25), shirt);
    torso.position.set(0, 1.24, 0.44);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), skin);
    head.position.set(0, 1.66, 0.44);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.152, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
    cap.position.set(0, 1.7, 0.43);
    g.add(legs, torso, head, cap);
    return g;
  }

  private buildBeacon(colorHex: number, label: string): THREE.Group {
    const g = new THREE.Group();
    g.visible = false;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 52, 16, 1, true), mat);
    pillar.position.y = 26;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.4, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;

    const tex = signTexture(label, colorHex === 0x1ee07c ? '#0e5e3f' : '#8a5808', '#ffffff');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 2.2),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
    );
    sign.position.y = 8.5;

    g.add(pillar, ring, sign);
    return g;
  }

  private buildWorldTerrainAndWater(): void {
    const pack = getTexturePack();
    // Massive continuous green-and-earth Kongu + Chennai ground plane
    const groundMat = new THREE.MeshStandardMaterial({
      map: pack.konguSoil,
      color: 0x9aa679,
      roughness: 0.96,
    });
    pack.konguSoil.wrapS = THREE.RepeatWrapping;
    pack.konguSoil.wrapT = THREE.RepeatWrapping;
    pack.konguSoil.repeat.set(90, 60);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(5400, 4200), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(-200, -0.18, -320);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // === VALANKULAM LAKE (Coimbatore South-East) ===
    const lakeMat = new THREE.MeshStandardMaterial({
      color: 0x267aa8,
      roughness: 0.18,
      metalness: 0.35,
    });
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(310, 220), lakeMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(-180, -0.04, 495);
    this.scene.add(lake);

    // === CENTRAL RIVER VALLEY UNDERNEATH THE GRAND ENDLESS SKYWAY BRIDGE ===
    const river = new THREE.Mesh(new THREE.PlaneGeometry(220, 1900), lakeMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(15, -0.06, 0);
    this.scene.add(river);

    // === MARINA BEACH GOLDEN SAND + ANIMATED BAY OF BENGAL OCEAN ===
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 1900),
      new THREE.MeshStandardMaterial({ color: 0xe3ca94, roughness: 0.95 }),
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(1265, -0.05, 0);
    this.scene.add(sand);

    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 2400),
      new THREE.MeshStandardMaterial({
        color: 0x1278a8,
        roughness: 0.14,
        metalness: 0.4,
      }),
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(1790, -0.02, 0);
    this.oceanMesh = ocean;
    this.scene.add(ocean);

    // Distant Western Ghats ridges are rendered cleanly by the 360° dusk sky dome panorama
    // (removing oversized flat-shaded green cones that clipped onto RS Puram / Marudhamalai roads!)
  }

  private buildAllRoads(): void {
    const pack = getTexturePack();
    const texHighway = makeAsphaltRoadTexture(true, false);
    const texAvenue = makeAsphaltRoadTexture(false, false);
    const texStreet = makeAsphaltRoadTexture(false, true);
    for (const t of [texHighway, texAvenue, texStreet]) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
    }

    // Clean uniform PBR asphalt material (NO patchy normal blocks!) with subtle micro-roughness!
    const matHighway = new THREE.MeshStandardMaterial({
      map: texHighway,
      roughness: 0.84,
      metalness: 0.08,
    });
    const matAvenue = new THREE.MeshStandardMaterial({
      map: texAvenue,
      roughness: 0.86,
      metalness: 0.06,
    });
    const matStreet = new THREE.MeshStandardMaterial({
      map: texStreet,
      roughness: 0.9,
      metalness: 0.04,
    });

    // Seamless uniform asphalt junction pad matching lighter Coimbatore grey road color!
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x454a52,
      roughness: 0.86,
      metalness: 0.06,
    });
    const whiteStripeMat = new THREE.MeshBasicMaterial({ color: 0xf8f6ee });
    const yellowStripeMat = new THREE.MeshBasicMaterial({ color: 0xf6c72a });
    const sigPoleMat = new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.5, metalness: 0.65 });
    const sigHousingMat = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.6 });
    const sigPoleGeo = new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8);
    const sigArmGeo = new THREE.BoxGeometry(0.14, 0.14, 2.2);
    const sigBoxGeo = new THREE.BoxGeometry(0.55, 1.45, 0.42);
    const sigLensGeo = new THREE.CircleGeometry(0.16, 10);
    const zebraGeo = new THREE.PlaneGeometry(0.7, 3.0);
    const stopBarGeo = new THREE.PlaneGeometry(0.55, 7.6);
    const dashCenterGeo = new THREE.PlaneGeometry(0.28, 3.4);

    // Authentic Start Ride black-and-yellow striped curb + tiled paved sidewalk!
    pack.curbPaint.wrapS = THREE.RepeatWrapping;
    pack.curbPaint.wrapT = THREE.RepeatWrapping;
    pack.sidewalkTile.wrapS = THREE.RepeatWrapping;
    pack.sidewalkTile.wrapT = THREE.RepeatWrapping;
    const curbMat = new THREE.MeshStandardMaterial({
      map: pack.curbPaint,
      roughness: 0.8,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: pack.sidewalkTile,
      normalMap: pack.sidewalkNormal,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.9,
    });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.55, metalness: 0.55 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe4a0 });

    // Helper: split a road interval into clean curb/sidewalk spans skipping perpendicular intersections & railway!
    const getCleanSpans = (seg: RoadSegmentDef): Array<[number, number]> => {
      const cuts: Array<[number, number]> = [];
      for (const other of ROAD_SEGMENTS) {
        if (other.axis === seg.axis) continue;
        // Skip only if perpendicular road crosses this segment
        if (other.coord >= seg.from - 2 && other.coord <= seg.to + 2 && seg.coord >= other.from - 6 && seg.coord <= other.to + 6) {
          const halfGap = other.width * 0.5 + 2.4;
          cuts.push([other.coord - halfGap, other.coord + halfGap]);
        }
      }
      if (seg.axis === 'z') {
        cuts.push([RAILWAY_Z - 12, RAILWAY_Z + 10]);
      }
      cuts.sort((a, b) => a[0] - b[0]);
      const spans: Array<[number, number]> = [];
      let cursor = seg.from;
      for (const [c0, c1] of cuts) {
        if (c0 > cursor + 4) spans.push([cursor, Math.min(c0, seg.to)]);
        cursor = Math.max(cursor, c1);
      }
      if (cursor < seg.to - 4) spans.push([cursor, seg.to]);
      return spans;
    };

    for (const seg of ROAD_SEGMENTS) {
      const mat = seg.divided ? matHighway : seg.kind === 'street' ? matStreet : matAvenue;
      if (seg.elevation) {
        this.scene.add(buildElevatedRoadMesh(seg, mat));
      } else {
        const len = seg.to - seg.from;
        const geo = new THREE.PlaneGeometry(seg.width, len);
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) {
          uv.setY(i, uv.getY(i) * (len / 14));
        }
        const m = new THREE.Mesh(geo, mat);
        m.rotation.x = -Math.PI / 2;
        if (seg.axis === 'x') {
          m.rotation.z = -Math.PI / 2;
          m.position.set((seg.from + seg.to) * 0.5, seg.kind === 'street' ? 0.025 : 0.035, seg.coord);
        } else {
          m.position.set(seg.coord, seg.kind === 'street' ? 0.028 : 0.038, (seg.from + seg.to) * 0.5);
        }
        m.receiveShadow = true;
        this.scene.add(m);

        // Clean block-by-block curbs & tiled sidewalks (zero yellow bars blocking intersections!)
        const swWidth = seg.kind === 'street' ? 2.4 : 3.6;
        const hw = seg.width * 0.5;
        const spans = getCleanSpans(seg);
        for (const [s0, s1] of spans) {
          const slen = s1 - s0;
          if (slen < 6) continue;
          const mid = (s0 + s1) * 0.5;
          const cGeo = new THREE.BoxGeometry(0.42, 0.22, slen);
          const cuv = cGeo.attributes.uv as THREE.BufferAttribute;
          for (let i = 0; i < cuv.count; i++) cuv.setX(i, cuv.getX(i) * (slen / 2.2));
          const sGeo = new THREE.BoxGeometry(swWidth, 0.16, slen);
          const suv = sGeo.attributes.uv as THREE.BufferAttribute;
          for (let i = 0; i < suv.count; i++) suv.setY(i, suv.getY(i) * (slen / 3.4));
          for (const side of [-1, 1]) {
            const curb = new THREE.Mesh(cGeo, curbMat);
            const walk = new THREE.Mesh(sGeo, sidewalkMat);
            walk.receiveShadow = true;
            if (seg.axis === 'x') {
              curb.rotation.y = Math.PI / 2;
              walk.rotation.y = Math.PI / 2;
              curb.position.set(mid, 0.1, seg.coord + side * (hw + 0.2));
              walk.position.set(mid, 0.08, seg.coord + side * (hw + 0.4 + swWidth * 0.5));
            } else {
              curb.position.set(seg.coord + side * (hw + 0.2), 0.1, mid);
              walk.position.set(seg.coord + side * (hw + 0.4 + swWidth * 0.5), 0.08, mid);
            }
            this.scene.add(curb, walk);
          }

          // Street light poles strictly on OUTER sidewalk edge within clean non-intersection spans!
          if (seg.kind !== 'street' && slen >= 26) {
            for (let a = s0 + 16; a <= s1 - 16; a += 52) {
              const side = Math.round(a / 52) % 2 === 0 ? -1 : 1;
              const lx = seg.axis === 'x' ? a : seg.coord + side * (hw + 2.4);
              const lz = seg.axis === 'x' ? seg.coord + side * (hw + 2.4) : a;
              if (isOnAnyRoad(lx, lz, 1.8)) continue;
              if (OPEN_WORLD_SHOPS.some((sh) => Math.hypot(sh.x - lx, sh.z - lz) < 10)) continue;
              const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 6), poleMat);
              pole.position.set(lx, 3.1, lz);
              const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.15), poleMat);
              arm.position.set(lx, 6.05, lz - (seg.axis === 'x' ? side * 0.45 : 0));
              if (seg.axis === 'z') {
                arm.position.set(lx - side * 0.45, 6.05, lz);
                arm.rotation.y = Math.PI / 2;
              }
              const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.52), lampMat);
              head.position.set(
                seg.axis === 'z' ? lx - side * 0.95 : lx,
                5.95,
                seg.axis === 'x' ? lz - side * 0.95 : lz,
              );
              this.scene.add(pole, arm, head);
              this.colliders.addBox(lx, lz, 0.25, 0.25, 0, 6.2, 'prop');
            }
          }
        }
      }
    }

    // Seamless PBR asphalt intersection pads + crisp zebra crossings, stop bars & ALIGNED traffic signals!
    const xs = [-1020, -680, -340, 380, 680, 980, 1180];
    const zs = [-680, -360, 0, 360, 680];
    let sigIdx = 0;
    for (const ix of xs) {
      for (const iz of zs) {
        if (ix === 1180 && (iz < -360 || iz > 680)) continue;
        const pad = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), apronMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(ix, 0.044, iz);
        pad.receiveShadow = true;
        this.scene.add(pad);

        // Crisp yellow center junction box border lines so intersections never look bare!
        for (const off of [-8.8, 8.8]) {
          const jx = new THREE.Mesh(new THREE.PlaneGeometry(17.6, 0.28), yellowStripeMat);
          jx.rotation.x = -Math.PI / 2;
          jx.position.set(ix, 0.048, iz + off);
          const jz = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 17.6), yellowStripeMat);
          jz.rotation.x = -Math.PI / 2;
          jz.position.set(ix + off, 0.048, iz);
          this.scene.add(jx, jz);
        }
        // Subtle dashed white/yellow lane guide ticks inside center intersection
        for (const d of [-4.5, 4.5]) {
          const tx = new THREE.Mesh(dashCenterGeo, whiteStripeMat);
          tx.rotation.x = -Math.PI / 2;
          tx.rotation.z = Math.PI / 2;
          tx.position.set(ix + d, 0.049, iz);
          const tz = new THREE.Mesh(dashCenterGeo, yellowStripeMat);
          tz.rotation.x = -Math.PI / 2;
          tz.position.set(ix, 0.049, iz + d);
          this.scene.add(tx, tz);
        }

        // Crisp zebra crossings & white stop bars on all 4 arms of every major ground intersection!
        for (const sgn of [-1, 1]) {
          // Stop bars on left-hand incoming lanes
          const sbNS = new THREE.Mesh(stopBarGeo, whiteStripeMat);
          sbNS.rotation.x = -Math.PI / 2;
          sbNS.rotation.z = Math.PI / 2;
          sbNS.position.set(ix + sgn * 4.2, 0.05, iz + sgn * 12.2);
          const sbEW = new THREE.Mesh(stopBarGeo, whiteStripeMat);
          sbEW.rotation.x = -Math.PI / 2;
          sbEW.position.set(ix + sgn * 12.2, 0.05, iz - sgn * 4.2);
          this.scene.add(sbNS, sbEW);

          // Zebra crossing stripes across all 4 arms
          for (let k = -6.8; k <= 6.8; k += 1.7) {
            const zNS = new THREE.Mesh(zebraGeo, whiteStripeMat);
            zNS.rotation.x = -Math.PI / 2;
            zNS.position.set(ix + k, 0.05, iz + sgn * 10.3);
            const zEW = new THREE.Mesh(zebraGeo, whiteStripeMat);
            zEW.rotation.x = -Math.PI / 2;
            zEW.rotation.z = Math.PI / 2;
            zEW.position.set(ix + sgn * 10.3, 0.05, iz + k);
            this.scene.add(zNS, zEW);
          }
        }

        // Place properly aligned 4-corner traffic signals strictly on outer sidewalk corners (NOT in road!)
        const isBridgeOrEdge = ix === 1180 || iz === -680 || iz === 680 || (iz === 0 && Math.abs(ix) < 350);
        if (!isBridgeOrEdge && Math.abs(iz - RAILWAY_Z) > 30) {
          const nsRed = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
          const nsAmber = new THREE.MeshBasicMaterial({ color: 0x3a2c0c });
          const nsGreen = new THREE.MeshBasicMaterial({ color: 0x0c361d });
          const ewRed = new THREE.MeshBasicMaterial({ color: 0x381010 });
          const ewAmber = new THREE.MeshBasicMaterial({ color: 0x3a2c0c });
          const ewGreen = new THREE.MeshBasicMaterial({ color: 0x1ee07c });

          const corners: Array<{ cx: number; cz: number; rotY: number; isNS: boolean }> = [
            // Strictly outside asphalt & curb (corner at ±10.6m from center!)
            { cx: ix + 10.6, cz: iz + 10.6, rotY: 0, isNS: true },        // faces +Z (Southbound NS traffic)
            { cx: ix - 10.6, cz: iz - 10.6, rotY: Math.PI, isNS: true },  // faces -Z (Northbound NS traffic)
            { cx: ix + 10.6, cz: iz - 10.6, rotY: Math.PI / 2, isNS: false }, // faces +X (Eastbound EW traffic)
            { cx: ix - 10.6, cz: iz + 10.6, rotY: -Math.PI / 2, isNS: false }, // faces -X (Westbound EW traffic)
          ];

          for (const c of corners) {
            const grp = new THREE.Group();
            grp.position.set(c.cx, 0.16, c.cz);
            grp.rotation.y = c.rotY;
            const pole = new THREE.Mesh(sigPoleGeo, sigPoleMat);
            pole.position.y = 2.7;
            const arm = new THREE.Mesh(sigArmGeo, sigPoleMat);
            arm.position.set(-1.05, 5.2, 0);
            arm.rotation.y = Math.PI / 2;
            const box = new THREE.Mesh(sigBoxGeo, sigHousingMat);
            box.position.set(-1.85, 5.05, 0);
            const rLens = new THREE.Mesh(sigLensGeo, c.isNS ? nsRed : ewRed);
            rLens.position.set(-1.85, 5.45, 0.22);
            const aLens = new THREE.Mesh(sigLensGeo, c.isNS ? nsAmber : ewAmber);
            aLens.position.set(-1.85, 5.05, 0.22);
            const gLens = new THREE.Mesh(sigLensGeo, c.isNS ? nsGreen : ewGreen);
            gLens.position.set(-1.85, 4.65, 0.22);
            grp.add(pole, arm, box, rLens, aLens, gLens);
            this.scene.add(grp);
            this.colliders.addBox(c.cx, c.cz, 0.28, 0.28, 0, 5.5, 'prop');
          }

          this.trafficSignals.push({
            x: ix,
            z: iz,
            nsRed,
            nsAmber,
            nsGreen,
            ewRed,
            ewAmber,
            ewGreen,
            phaseOffset: (sigIdx++ * 4.5) % 24,
          });
        }
      }
    }
  }

  private buildDistrictLandmarksAndCity(): void {
    const pack = getTexturePack();
    const facadeMats = [
      ...pack.facadeStyles.map(
        (tex) =>
          new THREE.MeshStandardMaterial({
            map: tex,
            normalMap: pack.facadeNormal,
            normalScale: new THREE.Vector2(0.3, 0.3),
            roughness: 0.82,
          }),
      ),
      new THREE.MeshStandardMaterial({ map: pack.millBrick, normalMap: pack.brickNormal, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ map: pack.glassTower, roughness: 0.25, metalness: 0.45 }),
    ];
    const shopAtlasMats = pack.shopAtlases.map(
      (tex) => new THREE.MeshBasicMaterial({ map: tex }),
    );
    const neonShopMat = new THREE.MeshBasicMaterial({ map: pack.neonShopAtlas });
    const awningMats = [
      new THREE.MeshStandardMaterial({ map: pack.awningStripe('#b91c1c', '#f5f0e4'), roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ map: pack.awningStripe('#0e5c42', '#f5f0e4'), roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ map: pack.awningStripe('#1d4e89', '#f5f0e4'), roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ map: pack.awningStripe('#d98a1c', '#fff4d4'), roughness: 0.78 }),
    ];
    const corniceMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.9 });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x1c2024, roughness: 0.55 });
    const neonPinkMat = new THREE.MeshBasicMaterial({ color: 0xff5eb3 });
    const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x4ef2ff });

    // Dense Start-Ride-style South Indian Shopfronts lining major streets right behind sidewalks!
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const streetRows: Array<{ axis: 'x' | 'z'; coord: number; from: number; to: number; roadW: number; zone: number }> = [
      { axis: 'z', coord: -680, from: -640, to: 640, roadW: 14, zone: 0 },
      { axis: 'z', coord: -340, from: -640, to: 640, roadW: 12.5, zone: 1 },
      { axis: 'z', coord: 380, from: -640, to: 640, roadW: 14, zone: 2 },
      { axis: 'z', coord: 680, from: -640, to: 640, roadW: 14, zone: 0 },
      { axis: 'z', coord: 980, from: -640, to: 640, roadW: 12.5, zone: 2 },
      { axis: 'x', coord: -360, from: -1100, to: 1120, roadW: 13.5, zone: 0 },
      { axis: 'x', coord: 360, from: -1080, to: 1120, roadW: 13.5, zone: 1 },
      { axis: 'x', coord: 0, from: -1160, to: -310, roadW: 16, zone: 0 },
      { axis: 'x', coord: 0, from: 320, to: 1120, roadW: 16, zone: 2 },
    ];

    let shopIdxCounter = 0;
    for (const row of streetRows) {
      // Pack buildings & malls tightly edge-to-edge with ~0.04 m (~1.5 inch) expansion-joint gap!
      for (let along = row.from + 12; along < row.to - 12; along += 24.0) {
        for (const side of [-1, 1]) {
          const offset = row.roadW * 0.5 + 7.4;
          const bx = row.axis === 'x' ? along : row.coord + side * offset;
          const bz = row.axis === 'x' ? row.coord + side * offset : along;
          if (Math.abs(bz - RAILWAY_Z) < 22) continue; // keep railway corridor clear!
          if (bx > -290 && bx < 250 && Math.abs(bz) < 70) continue; // keep skyway bridge open!
          if (bx > -320 && bx < -30 && bz > 380 && bz < 600) continue; // Valankulam Lake!
          if (bx < -1005 && bz > -465 && bz < -255) continue; // keep Marudhamalai Bottom Bus Stand & Hill Temple clear!
          if (bz < -690 && bx > -920 && bx < -380) continue; // keep Ooty ghat road foothills clear!
          if (bx > -795 && bx < -565 && bz > -52 && bz < -12) continue; // keep Gandhipuram Mint-Green Flyover clear!
          if (bx > -672 && bx < -618 && bz > 84 && bz < 134) continue; // keep Pushpa Raj Villa & Garage clear!
          if (
            OPEN_WORLD_SHOPS.some((s) => {
              const pad = s.kind === 'petrol' || s.kind === 'mechanic' ? 24.0 : 19.5;
              return Math.hypot(s.x - bx, s.z - bz) < pad;
            })
          ) continue; // keep interactive shops & petrol bunks 100% clear (zero overlap!)
          if (LANDMARKS.some((l) => l.category === 'station' && Math.hypot(l.x - bx, l.z - bz) < 42)) continue;
          // Skip exact crossroad intersections so turns are wide & unobstructed!
          const crossCheck = row.axis === 'z' ? [-680, -360, 0, 360, 680] : [-1020, -680, -340, 380, 680, 980, 1180];
          if (crossCheck.some((c) => Math.abs(along - c) < 18)) continue;

          const h = 7.2 + (shopIdxCounter % 4) * 2.5;
          const bLen = 23.96; // 24.0 - 23.96 = 0.04 m (~1.5 inch gap between adjacent buildings!)
          const bDep = 6.2;
          const bldg = new THREE.Mesh(
            new THREE.BoxGeometry(bDep, h, bLen),
            facadeMats[shopIdxCounter % facadeMats.length],
          );
          bldg.position.set(bx, h * 0.5, bz);
          if (row.axis === 'x') bldg.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
          bldg.receiveShadow = true;
          this.scene.add(bldg);
          // Register SOLID building AABB collider so vehicles & hero NEVER ghost through walls!
          if (row.axis === 'x') {
            this.colliders.addBox(bx, bz, bLen * 0.5, bDep * 0.5, 0, h + 1, 'building');
          } else {
            this.colliders.addBox(bx, bz, bDep * 0.5, bLen * 0.5, 0, h + 1, 'building');
          }
          this.cullableBlocks.push(bldg);

          // Bevelled rooftop cornice + black water tank
          const corn = new THREE.Mesh(new RoundedBoxGeometry(bDep + 0.32, 0.52, bLen + 0.02, 2, 0.08), corniceMat);
          corn.position.set(bx, h + 0.25, bz);
          if (row.axis === 'x') corn.rotation.y = Math.PI / 2;
          this.scene.add(corn);
          if (shopIdxCounter % 2 === 0) {
            const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.35, 8), tankMat);
            tank.position.set(bx, h + 1.15, bz);
            this.scene.add(tank);
          }

          // Striped awning + Bilingual Tamil/English signboard facing the road!
          const useNeon = shopIdxCounter % 3 === 0;
          const atlasMat = useNeon ? neonShopMat : shopAtlasMats[row.zone % shopAtlasMats.length];
          const slots = useNeon ? 8 : 12;
          const slotIdx = shopIdxCounter % slots;
          const boardGeo = new THREE.PlaneGeometry(10.5, 1.85);
          const uv = boardGeo.attributes.uv as THREE.BufferAttribute;
          const v0 = slotIdx / slots;
          const v1 = (slotIdx + 1) / slots;
          for (let i = 0; i < uv.count; i++) {
            uv.setY(i, uv.getY(i) > 0.5 ? v1 : v0);
          }
          const board = new THREE.Mesh(boardGeo, atlasMat);
          const awn = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, bLen - 1.5), awningMats[shopIdxCounter % awningMats.length]);
          if (row.axis === 'z') {
            board.position.set(bx - side * (bDep * 0.5 + 0.14), 4.05, bz);
            board.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
            awn.position.set(bx - side * (bDep * 0.5 + 0.65), 3.15, bz);
            awn.rotation.z = side * 0.34;
          } else {
            board.position.set(bx, 4.05, bz - side * (bDep * 0.5 + 0.14));
            board.rotation.y = side > 0 ? Math.PI : 0;
            awn.position.set(bx, 3.15, bz - side * (bDep * 0.5 + 0.65));
            awn.rotation.y = Math.PI / 2;
            awn.rotation.z = side * 0.34;
          }
          this.scene.add(board, awn);

          if (useNeon) {
            const strip = new THREE.Mesh(
              new THREE.BoxGeometry(0.18, 0.22, bLen - 0.6),
              shopIdxCounter % 2 === 0 ? neonPinkMat : neonCyanMat,
            );
            if (row.axis === 'z') strip.position.set(bx - side * (bDep * 0.5 + 0.08), h + 0.05, bz);
            else {
              strip.rotation.y = Math.PI / 2;
              strip.position.set(bx, h + 0.05, bz - side * (bDep * 0.5 + 0.08));
            }
            this.scene.add(strip);
          }

          shopIdxCounter++;
        }
      }
    }

    const placeBlock = (x: number, z: number, w: number, d: number, h: number, matIdx: number) => {
      if (Math.abs(z - RAILWAY_Z) < 28) return; // keep clear of railway!
      if (isOnAnyRoad(x, z, Math.max(w, d) * 0.55 + 6)) return;
      if (x > -280 && x < 240 && Math.abs(z) < 90) return; // keep valley open around Skyway Bridge
      if (x > -795 && x < -565 && z > -56 && z < -8) return; // keep Gandhipuram Mint-Green Flyover 100% clear!
      if (x > -674 && x < -616 && z > 82 && z < 136) return; // keep Pushpa Raj Villa & Garage 100% clear!
      if (x > 1190) return; // keep Marina Beach open
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMats[matIdx % facadeMats.length]);
      mesh.position.set(x, h * 0.5 - 0.1, z);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.colliders.addBox(x, z, w * 0.5, d * 0.5, 0, h + 1, 'building');
      this.cullableBlocks.push(mesh);
    };

    // Populate dense Coimbatore blocks
    for (let x = -1140; x <= -290; x += 62) {
      for (let z = -640; z <= 640; z += 62) {
        if (x > -320 && z > 380) continue; // Valankulam Lake
        if (rand() < 0.38) continue;
        const w = 18 + rand() * 24;
        const d = 18 + rand() * 24;
        const h = x > -460 && z < 0 ? 18 + rand() * 34 : 9 + rand() * 19;
        placeBlock(x + (rand() - 0.5) * 16, z + (rand() - 0.5) * 16, w, d, h, Math.floor(rand() * facadeMats.length));
      }
    }

    // Populate dense Chennai blocks (taller IT & skyline towers!)
    for (let x = 310; x <= 1150; x += 58) {
      for (let z = -640; z <= 640; z += 58) {
        if (rand() < 0.34) continue;
        const w = 18 + rand() * 24;
        const d = 18 + rand() * 24;
        const isIt = x >= 880 && z >= 220;
        const h = isIt ? 28 + rand() * 44 : 11 + rand() * 26;
        const matIdx = isIt ? 0 : Math.floor(rand() * facadeMats.length);
        placeBlock(x + (rand() - 0.5) * 14, z + (rand() - 0.5) * 14, w, d, h, matIdx);
      }
    }

    // === ICONIC SIGNATURE LANDMARKS ===
    // (Marudhamalai Hill Temple, Town Hall Clock Tower, Airport CJB, Chennai Central,
    //  Marina Lighthouse, Gandhipuram Mint-Green Flyover, Valankulam "I ♥ KOVAI",
    //  Tambaram FOB & Heritage Clock Plaza are now built at full PBR fidelity by
    //  openWorldHills.ts & openWorldLandmarks.ts!)

    // 6. Gandhipuram Welcome Arch — pillars strictly OUTSIDE road & sidewalk (±12.6m), TWO-SIDED sign!
    const archMat = new THREE.MeshStandardMaterial({ color: 0x8e3a2d, roughness: 0.72 });
    const arch = new THREE.Group();
    arch.position.set(-680, 0, 24);
    for (const ax of [-12.6, 12.6]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.3, 9.8, 1.3), archMat);
      p.position.set(ax, 4.9, 0);
      arch.add(p);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(26.8, 1.85, 1.5), archMat);
    topBar.position.set(0, 9.6, 0);
    const archSignTex = signTexture('COIMBATORE · GANDHIPURAM', '#0e5c42', '#ffd86b');
    const archSignF = new THREE.Mesh(
      new THREE.PlaneGeometry(15.2, 2.1),
      new THREE.MeshBasicMaterial({ map: archSignTex, side: THREE.FrontSide }),
    );
    archSignF.position.set(0, 9.6, 0.8);
    const archSignB = new THREE.Mesh(
      new THREE.PlaneGeometry(15.2, 2.1),
      new THREE.MeshBasicMaterial({ map: archSignTex, side: THREE.FrontSide }),
    );
    archSignB.position.set(0, 9.6, -0.8);
    archSignB.rotation.y = Math.PI;
    arch.add(topBar, archSignF, archSignB);
    this.scene.add(arch);

    // 7. Landmark signboard markers across the world — SOLID TWO-SIDED boards (NO mirrored text!)
    const signBackMat = new THREE.MeshStandardMaterial({ color: 0x1e2522, roughness: 0.7 });
    const signPostMat = new THREE.MeshStandardMaterial({ color: 0x2c3230, roughness: 0.6 });
    for (const lm of LANDMARKS) {
      if (lm.category === 'crossing') continue;
      const sg = new THREE.Group();
      sg.position.set(lm.x, 7.6, lm.z + 11.2);
      const tex = signTexture(lm.shortName.toUpperCase(), lm.zone === 'chennai' ? '#124a84' : '#0f5c43', '#fff4cc');
      const board = new THREE.Mesh(new THREE.BoxGeometry(9.8, 2.3, 0.28), signBackMat);
      const faceF = new THREE.Mesh(
        new THREE.PlaneGeometry(9.5, 2.1),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide }),
      );
      faceF.position.z = 0.16;
      const faceB = new THREE.Mesh(
        new THREE.PlaneGeometry(9.5, 2.1),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide }),
      );
      faceB.position.z = -0.16;
      faceB.rotation.y = Math.PI;
      sg.add(board, faceF, faceB);
      // Support pole placed outside road edge when near a landmark
      if (Math.abs(lm.x) > 100) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 7.6, 6), signPostMat);
        sp.position.set(4.7, -3.8, 0);
        sg.add(sp);
      }
      this.scene.add(sg);
    }

    // Aligned placement slots flush on tiled sidewalks (y = 0.16) facing the road!
    // (Removed white-backed indian_shop.glb & overlapping bhelpuri corner slots that
    //  protruded in front of streetrow Tamil/English signboards like MALABAR STYLE!)
    this.glbAssetSlots = [
      // Bhelpuri stalls placed only on clear corners away from streetrow signboards
      { pos: new THREE.Vector3(-838.5, 0.16, -172), rotY: Math.PI / 2, scale: 4.4, kind: 'bhelpuri' },
      { pos: new THREE.Vector3(1193.0, 0.16, 185), rotY: -Math.PI / 2, scale: 4.4, kind: 'bhelpuri' },
      // Panipuri appetizer carts aligned flush along busy sidewalks!
      { pos: new THREE.Vector3(-670.2, 0.16, 58), rotY: -Math.PI / 2, scale: 2.35, kind: 'panipuri' },
      { pos: new THREE.Vector3(-689.8, 0.16, 76), rotY: Math.PI / 2, scale: 2.35, kind: 'panipuri' },
      { pos: new THREE.Vector3(689.8, 0.16, 26), rotY: -Math.PI / 2, scale: 2.35, kind: 'panipuri' },
      { pos: new THREE.Vector3(1189.0, 0.16, 206), rotY: -Math.PI / 2, scale: 2.35, kind: 'panipuri' },
      // Classic Hindustan Ambassadors parked cleanly in roadside parking bays!
      { pos: new THREE.Vector3(-685.6, 0.04, 62), rotY: Math.PI, scale: 4.2, kind: 'ambassador' },
      { pos: new THREE.Vector3(-674.4, 0.04, 342), rotY: 0, scale: 4.2, kind: 'ambassador' },
      { pos: new THREE.Vector3(974.4, 0.04, -18), rotY: 0, scale: 4.2, kind: 'ambassador' },
      { pos: new THREE.Vector3(685.6, 0.04, 130), rotY: Math.PI, scale: 4.2, kind: 'ambassador' },
      // Vintage scooters parked cleanly inside parking line (clear of Pushpa Raj Villa driveway!)
      { pos: new THREE.Vector3(-674.8, 0.04, 125), rotY: Math.PI * 0.9, scale: 1.9, kind: 'scooter' },
      { pos: new THREE.Vector3(-685.2, 0.04, 126), rotY: Math.PI * 1.1, scale: 1.9, kind: 'scooter' },
      { pos: new THREE.Vector3(685.2, 0.04, 118), rotY: Math.PI, scale: 1.9, kind: 'scooter' },
      // Classic motorcycles parked neatly (clear of Pushpa Raj Villa driveway!)
      { pos: new THREE.Vector3(-674.8, 0.04, 130), rotY: Math.PI * 1.05, scale: 2.1, kind: 'motorcycle' },
      { pos: new THREE.Vector3(385.2, 0.04, -26), rotY: 0.2, scale: 2.1, kind: 'motorcycle' },
      // Iconic Kovai street cows resting near edges of side streets
      { pos: new THREE.Vector3(-691.5, 0.16, 26), rotY: 0.6, scale: 2.3, kind: 'cow' },
      { pos: new THREE.Vector3(-840.5, 0.16, 82), rotY: -0.9, scale: 2.3, kind: 'cow' },
      { pos: new THREE.Vector3(-668.5, 0.16, 310), rotY: 2.2, scale: 2.3, kind: 'cow' },
      { pos: new THREE.Vector3(691.5, 0.16, 315), rotY: -1.4, scale: 2.3, kind: 'cow' },
    ];

    // Register solid colliders for ALL GLB roadside shops, stalls, Ambassadors, scooters, bikes & cows!
    for (const sl of this.glbAssetSlots) {
      if (sl.kind === 'ambassador') this.colliders.addBox(sl.pos.x, sl.pos.z, 1.05, 2.2, 0, 2.2, 'vehicle');
      else if (sl.kind === 'scooter' || sl.kind === 'motorcycle') this.colliders.addBox(sl.pos.x, sl.pos.z, 0.55, 1.05, 0, 1.5, 'vehicle');
      else if (sl.kind === 'cow') this.colliders.addBox(sl.pos.x, sl.pos.z, 0.6, 1.05, 0, 1.6, 'prop');
      else if (sl.kind === 'panipuri') this.colliders.addBox(sl.pos.x, sl.pos.z, 0.85, 1.25, 0, 2.2, 'prop');
      else this.colliders.addBox(sl.pos.x, sl.pos.z, 2.3, 2.3, 0, 4.5, 'building');
    }

    // Register solid colliders for major city landmarks (stations, towers, lighthouse, airport)!
    this.colliders.addBox(1038, -45, 14.5, 32.5, 0, 62, 'landmark'); // Chennai Central
    this.colliders.addBox(-710, 390, 4.6, 4.6, 0, 32, 'landmark'); // Town Hall Clock Tower
    this.colliders.addBox(-305, -408, 37.5, 12.5, 0, 26, 'landmark'); // Airport CJB terminal
    this.colliders.addBox(1222, 215, 11.8, 11.8, 0, 56, 'landmark'); // Marina Lighthouse
    this.colliders.addBox(-680 - 12.6, 24, 0.9, 0.9, 0, 11, 'landmark'); // Gandhipuram Arch L
    this.colliders.addBox(-680 + 12.6, 24, 0.9, 0.9, 0, 11, 'landmark'); // Gandhipuram Arch R
    // Moved railway station platforms (offset +48m along +X)
    for (const stX of [-680, 680, 980]) {
      this.colliders.addBox(stX + 48, RAILWAY_Z - 13.5, 31.2, 3.6, 0, 6, 'landmark');
      this.colliders.addBox(stX + 48, RAILWAY_Z + 6.5, 31.2, 3.6, 0, 6, 'landmark');
    }
    // Interactive shop back/side walls & petrol bunk booths (keeping front entry open for walking!)
    for (const sh of OPEN_WORLD_SHOPS) {
      if (sh.kind === 'petrol') {
        this.colliders.addBox(sh.x, sh.z - 2.4, 2.2, 0.85, 0, 2.2, 'prop');
        this.colliders.addBox(sh.x, sh.z + 2.4, 2.2, 0.85, 0, 2.2, 'prop');
      } else {
        const bx = sh.x - Math.sin(sh.rotY) * 2.4;
        const bz = sh.z - Math.cos(sh.rotY) * 2.4;
        this.colliders.addBox(bx, bz, 2.2, 2.2, 0, 4.2, 'building');
      }
    }

    // Instant parked vehicles inside roadside parking space bays across main avenues!
    const parkSpots: Array<[number, number, number, number]> = [
      [-685.6, 48, Math.PI, 3],
      [-685.6, 88, Math.PI, 0],
      [-674.4, 30, 0, 5],
      [-674.4, 72, 0, 6],
      [-685.6, -42, Math.PI, 7],
      [-685.6, -86, Math.PI, 4],
      [-674.4, -64, 0, 0],
      [-345.0, 62, Math.PI, 5],
      [374.4, 48, Math.PI, 0],
      [385.6, 82, 0, 3],
      [674.4, -44, Math.PI, 6],
      [685.6, -82, 0, 7],
      [974.4, 62, Math.PI, 5],
    ];
    for (const [px, pz, rot, vType] of parkSpots) {
      const pv = buildVehicle(vType);
      pv.position.set(px, 0.04, pz);
      pv.rotation.y = rot;
      this.scene.add(pv);
      // Register SOLID collider for every parked car/auto/scooter so player NEVER drives inside them!
      const isSmall = vType === 4;
      const isAutoP = vType === 0;
      this.colliders.addBox(
        px,
        pz,
        isSmall ? 0.55 : isAutoP ? 0.8 : 1.05,
        isSmall ? 1.15 : isAutoP ? 1.4 : 2.3,
        0,
        2.3,
        'vehicle',
      );
    }
  }

  private buildInteractiveShops(): void {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1eadb, roughness: 0.85 });
    const innerWallMat = new THREE.MeshStandardMaterial({ color: 0xffecc9, roughness: 0.9 });
    const counterMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.75 });
    const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0x1e6347, roughness: 0.62 });
    const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.72 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.6, metalness: 0.35 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a843, roughness: 0.25, metalness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe0, roughness: 0.22, metalness: 0.88 });
    const warmLightMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });

    // Checkered South-Indian tea shop floor tile texture
    const tileTex = canvasTexture(128, 128, (g, w, h) => {
      const s = w / 4;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          g.fillStyle = (x + y) % 2 === 0 ? '#e8d8bd' : '#a85d3d';
          g.fillRect(x * s, y * s, s, s);
        }
      }
    });
    tileTex.wrapS = THREE.RepeatWrapping;
    tileTex.wrapT = THREE.RepeatWrapping;
    tileTex.repeat.set(3, 2);
    const tileFloorMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.72 });

    // Framed tea shop menu poster texture for interior back wall
    const menuPosterTex = canvasTexture(256, 160, (g, w, h) => {
      g.fillStyle = '#0e4f36';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#f6c927';
      g.lineWidth = 6;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#ffe89c';
      g.font = 'bold 24px "Barlow Condensed", sans-serif';
      g.textAlign = 'center';
      g.fillText('FRESH FILTER KAAPI', w / 2, 42);
      g.fillStyle = '#ffffff';
      g.font = 'bold 17px "Barlow Condensed", sans-serif';
      g.fillText('Tea ₹15 · Coffee ₹20 · Bun ₹30', w / 2, 82);
      g.fillText('Samosa ₹25 · Water FREE', w / 2, 114);
    });

    for (const shop of OPEN_WORLD_SHOPS) {
      const sg = new THREE.Group();
      sg.position.set(shop.x, 0, shop.z);
      sg.rotation.y = shop.rotY;

      const awningMat = new THREE.MeshStandardMaterial({ color: shop.awningColor, roughness: 0.62 });

      if (shop.kind === 'petrol') {
        // === REAL FULL INDIANOIL PETROL BUNK BACKGROUND STRUCTURE ===
        const concreteMat = new THREE.MeshStandardMaterial({ color: 0xbcbab4, roughness: 0.9 });
        const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf26f21, roughness: 0.45 });
        const blueMat = new THREE.MeshStandardMaterial({ color: 0x0e4d92, roughness: 0.42 });
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x264860, roughness: 0.16, metalness: 0.55 });
        const hoseMat = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.85 });

        // Wide paved concrete drive-in forecourt pad
        const forecourt = new THREE.Mesh(new THREE.BoxGeometry(19, 0.14, 15), concreteMat);
        forecourt.position.set(0, 0.05, -0.5);
        sg.add(forecourt);

        // Full cream & IndianOil-banded station office building behind the pumps!
        const office = new THREE.Mesh(new THREE.BoxGeometry(15.2, 4.1, 5.2), wallMat);
        office.position.set(0, 2.05, -5.6);
        sg.add(office);
        const officeBandO = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.55, 5.35), orangeMat);
        officeBandO.position.set(0, 3.65, -5.6);
        const officeBandB = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.45, 5.35), blueMat);
        officeBandB.position.set(0, 3.18, -5.6);
        sg.add(officeBandO, officeBandB);
        // Office glass storefront window & CASH / UPI signage
        const officeGlass = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.1, 0.15), glassMat);
        officeGlass.position.set(-2.6, 1.55, -2.98);
        const officeDoor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 0.16), blueMat);
        officeDoor.position.set(1.2, 1.2, -2.98);
        const serviceBoard = new THREE.Mesh(
          new THREE.PlaneGeometry(4.8, 1.1),
          new THREE.MeshBasicMaterial({ map: signTexture('CASH · UPI · AIR · RESTROOM', '#0e4d92', '#ffe89c') }),
        );
        serviceBoard.position.set(4.5, 2.35, -2.92);
        sg.add(officeGlass, officeDoor, serviceBoard);

        // Enclosing boundary compound walls on left & right (no empty grass horizon!)
        const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 11), wallMat);
        sideWallL.position.set(-9.2, 1.1, -2.4);
        const sideWallR = sideWallL.clone();
        sideWallR.position.x = 9.2;
        sg.add(sideWallL, sideWallR);

        // Banded IndianOil canopy (blue + orange + crisp white soffit lights!)
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.72, 7.6), blueMat);
        canopy.position.set(0, 4.95, 0.6);
        const fasciaO = new THREE.Mesh(new THREE.BoxGeometry(14.66, 0.32, 7.76), orangeMat);
        fasciaO.position.set(0, 5.22, 0.6);
        sg.add(canopy, fasciaO);
        for (const lx of [-4.2, 0, 4.2]) {
          const ledPanel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.7), warmLightMat);
          ledPanel.position.set(lx, 4.56, 0.6);
          sg.add(ledPanel);
        }

        // 4 sturdy white canopy columns
        for (const px of [-5.2, 5.2]) {
          for (const pz of [-1.4, 2.6]) {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 4.9, 0.48), wallMat);
            pillar.position.set(px, 2.45, pz);
            sg.add(pillar);
          }
        }

        // Detailed fuel dispenser islands with yellow curbs, LED price display & black hoses!
        const ledTex = canvasTexture(128, 96, (g, w, h) => {
          g.fillStyle = '#0d1820';
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#38ef7d';
          g.font = 'bold 26px monospace';
          g.textAlign = 'center';
          g.fillText('₹102.63', w / 2, 38);
          g.fillStyle = '#f6c927';
          g.font = 'bold 16px sans-serif';
          g.fillText('PETROL · XP95', w / 2, 72);
        });
        const ledMat = new THREE.MeshBasicMaterial({ map: ledTex });

        for (const ix of [-2.8, 2.8]) {
          const island = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 4.8), new THREE.MeshStandardMaterial({ color: 0xf2c92a, roughness: 0.75 }));
          island.position.set(ix, 0.14, 0.6);
          sg.add(island);

          const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.15, 0.72), wallMat);
          kiosk.position.set(ix, 1.32, 0.6);
          const kTop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.45, 0.78), ix < 0 ? orangeMat : blueMat);
          kTop.position.set(ix, 2.28, 0.6);
          const screenF = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.56), ledMat);
          screenF.position.set(ix, 1.68, 0.98);
          const screenB = screenF.clone();
          screenB.position.z = 0.22;
          screenB.rotation.y = Math.PI;
          const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.35, 6), hoseMat);
          hose.position.set(ix + 0.66, 1.15, 0.6);
          sg.add(kiosk, kTop, screenF, screenB, hose);
        }

        // Tall roadside IndianOil price totem pole!
        const totem = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.2, 0.48), blueMat);
        totem.position.set(-7.8, 3.1, 4.8);
        const totemSign = new THREE.Mesh(
          new THREE.PlaneGeometry(1.65, 3.8),
          new THREE.MeshBasicMaterial({
            map: canvasTexture(128, 256, (g, w, h) => {
              g.fillStyle = '#0e4d92';
              g.fillRect(0, 0, w, h);
              g.fillStyle = '#f26f21';
              g.fillRect(0, 0, w, 58);
              g.fillStyle = '#ffffff';
              g.font = 'bold 20px sans-serif';
              g.textAlign = 'center';
              g.fillText('IndianOil', w / 2, 36);
              g.fillStyle = '#ffe89c';
              g.font = 'bold 18px sans-serif';
              g.fillText('PETROL', w / 2, 102);
              g.fillStyle = '#38ef7d';
              g.font = 'bold 24px monospace';
              g.fillText('102.63', w / 2, 134);
              g.fillStyle = '#ffe89c';
              g.font = 'bold 18px sans-serif';
              g.fillText('DIESEL', w / 2, 186);
              g.fillStyle = '#38ef7d';
              g.font = 'bold 24px monospace';
              g.fillText('94.24', w / 2, 218);
            }),
            side: THREE.DoubleSide,
          }),
        );
        totemSign.position.set(-7.8, 3.4, 5.06);
        sg.add(totem, totemSign);
      } else {
        // === HOLLOW WALK-IN INTERIOR WITH WIDE OPEN DOORWAY & SWUNG-OPEN DOORS! ===
        const roomW = 7.4;
        const roomH = 3.7;
        const roomD = 5.0;
        const zBack = -3.4;
        const zFront = zBack + roomD; // +1.6
        const wallT = 0.24;

        // Interior tiled floor slab (slightly raised to avoid z-fighting with ground)
        const floor = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.12, roomD + 0.5), tileFloorMat);
        floor.position.set(0, 0.04, zBack + roomD * 0.5 + 0.25);
        floor.receiveShadow = true;
        sg.add(floor);

        // Back wall
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH, wallT), innerWallMat);
        backWall.position.set(0, roomH * 0.5, zBack);
        sg.add(backWall);

        // Left & Right side walls
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(wallT, roomH, roomD), wallMat);
        sideL.position.set(-roomW * 0.5 + wallT * 0.5, roomH * 0.5, zBack + roomD * 0.5);
        const sideR = sideL.clone();
        sideR.position.x = roomW * 0.5 - wallT * 0.5;
        sg.add(sideL, sideR);

        // Roof / Ceiling slab
        const roof = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.3, 0.28, roomD + 0.3), wallMat);
        roof.position.set(0, roomH + 0.1, zBack + roomD * 0.5);
        sg.add(roof);

        // Front wall split with a wide 3.2 m × 2.75 m OPEN DOORWAY so interior is clearly visible & enterable!
        const doorW = 3.2;
        const doorH = 2.75;
        const sideFrontW = (roomW - doorW) * 0.5; // 2.1 m each side

        const frontL = new THREE.Mesh(new THREE.BoxGeometry(sideFrontW, roomH, wallT), wallMat);
        frontL.position.set(-doorW * 0.5 - sideFrontW * 0.5, roomH * 0.5, zFront);
        const frontR = frontL.clone();
        frontR.position.x = doorW * 0.5 + sideFrontW * 0.5;
        const transom = new THREE.Mesh(new THREE.BoxGeometry(doorW, roomH - doorH, wallT), wallMat);
        transom.position.set(0, doorH + (roomH - doorH) * 0.5, zFront);
        sg.add(frontL, frontR, transom);

        // Doorway wooden frame trim (left jamb, right jamb, top lintel)
        const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.16, doorH, 0.34), doorFrameMat);
        jambL.position.set(-doorW * 0.5 + 0.06, doorH * 0.5, zFront);
        const jambR = jambL.clone();
        jambR.position.x = doorW * 0.5 - 0.06;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.18, 0.18, 0.34), doorFrameMat);
        lintel.position.set(0, doorH, zFront);
        sg.add(jambL, jambR, lintel);

        // TWO SWUNG-OPEN WOODEN SHUTTER DOORS (hinged at jambs, swung outward ~112° so doorway is WIDE OPEN!)
        const leafW = doorW * 0.48;
        const leafH = doorH - 0.08;
        const makeOpenLeaf = (side: -1 | 1) => {
          const hinge = new THREE.Group();
          hinge.position.set(side * (doorW * 0.5 - 0.06), 0.06, zFront + 0.14);
          hinge.rotation.y = side * -1.95; // swung wide open outward!
          const panel = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.08), shop.kind === 'tea' ? doorWoodMat : doorFrameMat);
          panel.position.set(-side * (leafW * 0.5), leafH * 0.5, 0);
          // Inset glass/grille look + brass handle
          const inset = new THREE.Mesh(
            new THREE.BoxGeometry(leafW * 0.65, leafH * 0.38, 0.1),
            new THREE.MeshStandardMaterial({ color: 0xffe49c, roughness: 0.25, metalness: 0.15 }),
          );
          inset.position.set(-side * (leafW * 0.5), leafH * 0.66, 0);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.16), brassMat);
          handle.position.set(-side * (leafW * 0.86), leafH * 0.44, 0.04);
          hinge.add(panel, inset, handle);
          return hinge;
        };
        sg.add(makeOpenLeaf(-1), makeOpenLeaf(1));

        // Awning overhang above the open doorway
        const awning = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.24, 2.7), awningMat);
        awning.position.set(0, 3.25, zFront + 1.2);
        awning.rotation.x = 0.22;
        sg.add(awning);

        // Warm interior hanging filament lamp + real local warm interior light glow!
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6), darkMat);
        cord.position.set(0, roomH - 0.35, zBack + 2.4);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), warmLightMat);
        bulb.position.set(0, roomH - 0.72, zBack + 2.4);
        const stripLight = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.1, 0.2), warmLightMat);
        stripLight.position.set(0, 2.95, zFront + 0.55);
        // Warm glowing bulb (zero PointLight shader overhead for silky 60 FPS!)
        sg.add(cord, bulb, stripLight);

        // Interior back-wall menu poster
        const poster = new THREE.Mesh(
          new THREE.PlaneGeometry(2.8, 1.65),
          new THREE.MeshBasicMaterial({ map: menuPosterTex }),
        );
        poster.position.set(0, 2.25, zBack + 0.15);
        sg.add(poster);

        // Interior back shelves stocked with colorful biscuit/tea/coffee jars!
        for (const sy of [1.05, 1.55]) {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.09, 0.48), counterMat);
          shelf.position.set(0, sy, zBack + 0.38);
          sg.add(shelf);
          const jarColors = [0xd94828, 0xf2c94c, 0x168557, 0xd4d9df, 0xe88b2c, 0x9b3e2d];
          for (let ji = 0; ji < 8; ji++) {
            const jar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.11, 0.11, 0.28 + (ji % 2) * 0.08, 8),
              new THREE.MeshStandardMaterial({ color: jarColors[ji % jarColors.length], roughness: 0.35 }),
            );
            jar.position.set(-2.2 + ji * 0.63, sy + 0.18, zBack + 0.4);
            sg.add(jar);
          }
        }

        // Interior service counter tucked along the RIGHT/BACK side so the center doorway stays clear to walk into!
        const counter = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.0, 0.9), counterMat);
        counter.position.set(1.85, 0.52, zBack + 1.5);
        sg.add(counter);

        // Reserve slot for a REAL Indian FBX shopkeeper inside behind the counter!
        const kwPos = new THREE.Vector3(1.85, 0.1, zBack + 0.9);
        this.shopKeeperSlots.push({ parent: sg, pos: kwPos, rotY: 0 });

        if (shop.kind === 'tea') {
          // Gleaming brass samovar boiler + stainless steel tumblers & davara saucers on inside counter!
          const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 0.8, 12), brassMat);
          boiler.position.set(1.2, 1.42, zBack + 1.5);
          const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 6), brassMat);
          spout.rotation.x = Math.PI / 2;
          spout.position.set(1.2, 1.22, zBack + 1.82);
          sg.add(boiler, spout);

          for (const tx of [2.1, 2.38, 2.66]) {
            const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.14, 8), steelMat);
            cup.position.set(tx, 1.09, zBack + 1.55);
            sg.add(cup);
          }

          // Cozy wooden indoor tea table + 2 stools on the LEFT side inside the open shop!
          const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 0.95), counterMat);
          tableTop.position.set(-2.1, 0.76, zBack + 2.0);
          const tableLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.74, 0.18), darkMat);
          tableLeg.position.set(-2.1, 0.38, zBack + 2.0);
          const stool1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.42), counterMat);
          stool1.position.set(-2.1, 0.22, zBack + 2.8);
          const stool2 = stool1.clone();
          stool2.position.set(-2.1, 0.22, zBack + 1.2);
          sg.add(tableTop, tableLeg, stool1, stool2);

          // Outdoor bench right beside the open door
          const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.44, 0.52), counterMat);
          bench.position.set(-2.5, 0.22, zFront + 1.15);
          sg.add(bench);
        } else if (shop.kind === 'bakery') {
          const caseBox = new THREE.Mesh(
            new THREE.BoxGeometry(2.2, 0.78, 0.78),
            new THREE.MeshStandardMaterial({ color: 0xcbeeff, transparent: true, opacity: 0.55, roughness: 0.1 }),
          );
          caseBox.position.set(1.85, 1.42, zBack + 1.5);
          sg.add(caseBox);
        } else {
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.65), darkMat);
          box.position.set(1.85, 1.34, zBack + 1.5);
          sg.add(box);
        }
      }

      // Bright bilingual overhead signboard
      const signTex = signTexture(`${shop.name.toUpperCase()}`, shop.signBg, '#ffe89c');
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 1.55),
        new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }),
      );
      board.position.set(0, shop.kind === 'petrol' ? 5.65 : 4.35, shop.kind === 'petrol' ? 3.35 : 1.75);
      sg.add(board);

      // Glowing interactive floor marker ring in front of the shop!
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.1, 2.75, 24),
        new THREE.MeshBasicMaterial({
          color: 0xf6c927,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.08, 4.4);
      sg.add(ring);
      this.shopRings.set(shop.id, ring);

      this.scene.add(sg);
    }
  }

  private loadExtraGlbAssets(): void {
    // Load sequentially (fastest smallest GLBs FIRST, huge 59 MB panipuri_cart LAST so startup stays snappy!)
    const loader = new GLTFLoader();
    const entries: Array<[string, string]> = [
      ['indian_shop', '/assets/models/indian_shop.glb'],
      ['bhelpuri', '/assets/models/bhelpuri_shop_by_ajay_indian_local_shop.glb'],
      ['ambassador', '/assets/models/hindustan_ambassador.glb'],
      ['scooter', '/assets/models/archive_sm_vintage_scooter_01_a.glb'],
      ['motorcycle', '/assets/models/classic_motorcycle.glb'],
      ['cow', '/assets/models/cow.glb'],
      ['panipuri', '/assets/models/panipuri_cart_indian_appetizers.glb'],
    ];

    const loadNext = (idx: number) => {
      if (this.disposed || idx >= entries.length) return;
      const [kind, url] = entries[idx];
      loader.load(
        url,
        (gltf) => {
          if (this.disposed) return;
          const root = gltf.scene;
          const box = new THREE.Box3().setFromObject(root);
          const sz = new THREE.Vector3();
          box.getSize(sz);
          const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
          const norm = new THREE.Group();
          root.scale.setScalar(1 / maxDim);
          root.updateMatrixWorld(true);
          const b2 = new THREE.Box3().setFromObject(root);
          const c2 = new THREE.Vector3();
          b2.getCenter(c2);
          root.position.set(-c2.x, -b2.min.y, -c2.z);
          norm.add(root);
          this.loadedAssetTemplates.set(kind, norm);

          for (const slot of this.glbAssetSlots) {
            if (slot.kind !== kind) continue;
            const inst = norm.clone(true);
            inst.position.copy(slot.pos);
            inst.rotation.y = slot.rotY;
            inst.scale.setScalar(slot.scale);
            this.scene.add(inst);
          }
          window.setTimeout(() => loadNext(idx + 1), 350);
        },
        undefined,
        () => {
          window.setTimeout(() => loadNext(idx + 1), 250);
        },
      );
    };
    window.setTimeout(() => loadNext(0), 600);
  }

  private loadIndianPedestrianModels(): void {
    // === 1. SPREAD 300 SEPARATED AI PEDESTRIANS EVENLY ACROSS THE ENTIRE COIMBATORE & CHENNAI MAP! ===
    // Strictly centered on tiled sidewalks (hw + 2.0m = ±11.0m on 18m roads, ±9.8m on 14m roads) — ZERO road clustering!
    const walkCorridors: Array<{ axis: 'x' | 'z'; coord: number; sideOffset: number; minPos: number; maxPos: number; role: 'walk' }> = [
      // Coimbatore: West / Marudhamalai / RS Puram (-1020)
      { axis: 'z', coord: -1020, sideOffset: -10.8, minPos: -640, maxPos: -380, role: 'walk' },
      { axis: 'z', coord: -1020, sideOffset: 10.8, minPos: -640, maxPos: -380, role: 'walk' },
      { axis: 'z', coord: -1020, sideOffset: -10.8, minPos: -340, maxPos: -20, role: 'walk' },
      { axis: 'z', coord: -1020, sideOffset: 10.8, minPos: -340, maxPos: -20, role: 'walk' },
      { axis: 'z', coord: -1020, sideOffset: -10.8, minPos: 20, maxPos: 138, role: 'walk' },
      { axis: 'z', coord: -1020, sideOffset: 10.8, minPos: 190, maxPos: 640, role: 'walk' },
      // Coimbatore: Gandhipuram / Town Hall / Cross Cut (-680)
      { axis: 'z', coord: -680, sideOffset: -11.0, minPos: -650, maxPos: -380, role: 'walk' },
      { axis: 'z', coord: -680, sideOffset: 11.0, minPos: -650, maxPos: -380, role: 'walk' },
      { axis: 'z', coord: -680, sideOffset: -11.0, minPos: -335, maxPos: -24, role: 'walk' },
      { axis: 'z', coord: -680, sideOffset: 11.0, minPos: -335, maxPos: -24, role: 'walk' },
      { axis: 'z', coord: -680, sideOffset: -11.0, minPos: 24, maxPos: 140, role: 'walk' },
      { axis: 'z', coord: -680, sideOffset: 11.0, minPos: 24, maxPos: 140, role: 'walk' },
      { axis: 'z', coord: -680, sideOffset: -11.0, minPos: 185, maxPos: 340, role: 'walk' },
      { axis: 'z', coord: -680, sideOffset: 11.0, minPos: 185, maxPos: 340, role: 'walk' },
      { axis: 'z', coord: -680, sideOffset: -11.0, minPos: 385, maxPos: 650, role: 'walk' },
      { axis: 'z', coord: -680, sideOffset: 11.0, minPos: 385, maxPos: 650, role: 'walk' },
      // Coimbatore: Peelamedu / Airport / Valankulam (-340)
      { axis: 'z', coord: -340, sideOffset: -10.8, minPos: -650, maxPos: -380, role: 'walk' },
      { axis: 'z', coord: -340, sideOffset: 10.8, minPos: -650, maxPos: -380, role: 'walk' },
      { axis: 'z', coord: -340, sideOffset: -10.8, minPos: -335, maxPos: -24, role: 'walk' },
      { axis: 'z', coord: -340, sideOffset: 10.8, minPos: -335, maxPos: -24, role: 'walk' },
      { axis: 'z', coord: -340, sideOffset: -10.8, minPos: 24, maxPos: 140, role: 'walk' },
      { axis: 'z', coord: -340, sideOffset: 10.8, minPos: 190, maxPos: 340, role: 'walk' },
      { axis: 'z', coord: -340, sideOffset: -10.8, minPos: 385, maxPos: 640, role: 'walk' },
      { axis: 'z', coord: -340, sideOffset: 10.8, minPos: 385, maxPos: 640, role: 'walk' },
      // Coimbatore East–West Avenues (-360, 0, +360)
      { axis: 'x', coord: -360, sideOffset: -10.6, minPos: -990, maxPos: -705, role: 'walk' },
      { axis: 'x', coord: -360, sideOffset: 10.6, minPos: -990, maxPos: -705, role: 'walk' },
      { axis: 'x', coord: -360, sideOffset: -10.6, minPos: -655, maxPos: -365, role: 'walk' },
      { axis: 'x', coord: -360, sideOffset: 10.6, minPos: -655, maxPos: -365, role: 'walk' },
      { axis: 'x', coord: 0, sideOffset: -11.4, minPos: -990, maxPos: -705, role: 'walk' },
      { axis: 'x', coord: 0, sideOffset: 11.4, minPos: -990, maxPos: -705, role: 'walk' },
      { axis: 'x', coord: 0, sideOffset: -11.4, minPos: -655, maxPos: -365, role: 'walk' },
      { axis: 'x', coord: 0, sideOffset: 11.4, minPos: -655, maxPos: -365, role: 'walk' },
      { axis: 'x', coord: 360, sideOffset: -10.6, minPos: -990, maxPos: -705, role: 'walk' },
      { axis: 'x', coord: 360, sideOffset: 10.6, minPos: -655, maxPos: -365, role: 'walk' },
      // Chennai Corridors: Koyambedu (380), T. Nagar / Anna Salai (680), Central (980), Marina Beach (1180)
      { axis: 'z', coord: 380, sideOffset: -10.8, minPos: -640, maxPos: -380, role: 'walk' },
      { axis: 'z', coord: 380, sideOffset: 10.8, minPos: -335, maxPos: -24, role: 'walk' },
      { axis: 'z', coord: 380, sideOffset: -10.8, minPos: 24, maxPos: 140, role: 'walk' },
      { axis: 'z', coord: 380, sideOffset: 10.8, minPos: 190, maxPos: 640, role: 'walk' },
      { axis: 'z', coord: 680, sideOffset: -11.0, minPos: -640, maxPos: -380, role: 'walk' },
      { axis: 'z', coord: 680, sideOffset: 11.0, minPos: -335, maxPos: -24, role: 'walk' },
      { axis: 'z', coord: 680, sideOffset: -11.0, minPos: 24, maxPos: 140, role: 'walk' },
      { axis: 'z', coord: 680, sideOffset: 11.0, minPos: 190, maxPos: 640, role: 'walk' },
      { axis: 'z', coord: 980, sideOffset: -10.8, minPos: -335, maxPos: -24, role: 'walk' },
      { axis: 'z', coord: 980, sideOffset: 10.8, minPos: 24, maxPos: 140, role: 'walk' },
      { axis: 'z', coord: 980, sideOffset: -10.8, minPos: 190, maxPos: 640, role: 'walk' },
      { axis: 'z', coord: 1180, sideOffset: 10.8, minPos: -320, maxPos: 135, role: 'walk' },
      { axis: 'z', coord: 1180, sideOffset: 10.8, minPos: 190, maxPos: 620, role: 'walk' },
      // Chennai East–West Avenues
      { axis: 'x', coord: -360, sideOffset: -10.6, minPos: 405, maxPos: 655, role: 'walk' },
      { axis: 'x', coord: -360, sideOffset: 10.6, minPos: 705, maxPos: 955, role: 'walk' },
      { axis: 'x', coord: 0, sideOffset: -11.4, minPos: 405, maxPos: 655, role: 'walk' },
      { axis: 'x', coord: 0, sideOffset: 11.4, minPos: 705, maxPos: 955, role: 'walk' },
      { axis: 'x', coord: 360, sideOffset: -10.6, minPos: 405, maxPos: 655, role: 'walk' },
      { axis: 'x', coord: 360, sideOffset: 10.6, minPos: 705, maxPos: 955, role: 'walk' },
    ];

    // ONLY 1 pedestrian per painted intersection zebra crossing (never 12 clumped in the middle of one road!)
    const zebraCrossings: Array<{ axis: 'x' | 'z'; coord: number; minPos: number; maxPos: number }> = [
      { axis: 'x', coord: -10.3, minPos: -690.5, maxPos: -669.5 },
      { axis: 'x', coord: 10.3, minPos: -690.5, maxPos: -669.5 },
      { axis: 'x', coord: -349.7, minPos: -690.5, maxPos: -669.5 },
      { axis: 'x', coord: 349.7, minPos: -690.5, maxPos: -669.5 },
      { axis: 'x', coord: -10.3, minPos: -350.5, maxPos: -329.5 },
      { axis: 'x', coord: -10.3, minPos: 369.5, maxPos: 390.5 },
      { axis: 'x', coord: 10.3, minPos: 669.5, maxPos: 690.5 },
      { axis: 'x', coord: -349.7, minPos: 669.5, maxPos: 690.5 },
      { axis: 'x', coord: 10.3, minPos: 969.5, maxPos: 990.5 },
      { axis: 'z', coord: -690.3, minPos: -10.5, maxPos: 10.5 },
      { axis: 'z', coord: -669.7, minPos: -10.5, maxPos: 10.5 },
      { axis: 'z', coord: 669.7, minPos: -10.5, maxPos: 10.5 },
    ];

    // Pairs standing & talking strictly on the TILED SIDEWALK (±11.2m) outside shops!
    const talkingPairs: Array<{ x: number; z: number; rotY: number }> = [
      { x: -691.2, z: 42, rotY: 0.3 },
      { x: -691.2, z: 43.8, rotY: Math.PI + 0.3 },
      { x: -668.8, z: 22, rotY: -0.5 },
      { x: -668.8, z: 23.8, rotY: Math.PI - 0.5 },
      { x: -668.8, z: 72, rotY: 0.2 },
      { x: -668.8, z: 73.8, rotY: Math.PI + 0.2 },
      { x: -691.2, z: 98, rotY: 0.1 },
      { x: -691.2, z: 99.8, rotY: Math.PI + 0.1 },
      { x: -691.2, z: 62, rotY: 0.4 },
      { x: -691.2, z: 63.8, rotY: Math.PI + 0.4 },
      { x: -668.8, z: 124, rotY: -0.3 },
      { x: -668.8, z: 125.8, rotY: Math.PI - 0.3 },
      { x: 368.8, z: 20, rotY: 0.5 },
      { x: 368.8, z: 21.8, rotY: Math.PI + 0.5 },
      { x: 691.2, z: -172, rotY: -0.2 },
      { x: 691.2, z: -170.2, rotY: Math.PI - 0.2 },
    ];

    // Place articulated human shopkeepers inside every open shop!
    this.shopKeeperSlots.forEach((slot, i) => {
      const { root: k, joints } = buildHumanPedestrian(100 + i * 7, i % 3 === 0 ? 'female' : 'male');
      k.position.copy(slot.pos);
      k.rotation.y = slot.rotY;
      k.userData.isShopKeeper = true;
      slot.parent.add(k);
      this.shopKeeperJoints.push({ joints, phase: i * 1.1 });
    });

    // Distribute 288 articulated human sidewalk walkers EVENLY across all 53 corridors!
    const walkerCount = 300 - zebraCrossings.length;
    const perCorridor = new Map<number, number>();
    for (let i = 0; i < walkerCount; i++) {
      const cIdx = i % walkCorridors.length;
      const c = walkCorridors[cIdx];
      const slot = perCorridor.get(cIdx) ?? 0;
      perCorridor.set(cIdx, slot + 1);
      const totalInCorridor = Math.floor(walkerCount / walkCorridors.length) + (cIdx < walkerCount % walkCorridors.length ? 1 : 0);
      const gender: 'male' | 'female' = i % 2 === 0 ? 'male' : 'female';
      const { root: ped, joints } = buildHumanPedestrian(i * 17 + 3, gender);
      // Rain umbrella attached to ~65% of walking pedestrians (visible only when raining!)
      if (i % 3 !== 0) {
        const umbColors = [0x1d4ed8, 0xb91c1c, 0x0f766e, 0x18181b, 0x7e22ce, 0xd97706];
        const umb = new THREE.Group();
        const canopy = new THREE.Mesh(
          new THREE.ConeGeometry(0.62, 0.24, 8),
          new THREE.MeshStandardMaterial({ color: umbColors[i % umbColors.length], roughness: 0.65 }),
        );
        canopy.position.set(0, 2.02, 0.16);
        const stick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.015, 0.72, 5),
          new THREE.MeshStandardMaterial({ color: 0x222222 }),
        );
        stick.position.set(0, 1.66, 0.16);
        umb.add(canopy, stick);
        umb.visible = this.skyWeather === 'rain';
        ped.add(umb);
        this.pedUmbrellas.push(umb);
      }
      const dir: 1 | -1 = slot % 2 === 0 ? 1 : -1;
      const span = c.maxPos - c.minPos;
      // Evenly spaced along the corridor + subtle lateral jitter so nobody walks in a clump!
      const pos = c.minPos + ((slot + 0.5) / totalInCorridor) * span;
      const laneJitter = ((slot % 3) - 1) * 0.55;
      const sideOff = c.sideOffset + laneJitter;
      const wx = c.axis === 'x' ? pos : c.coord + sideOff;
      const wz = c.axis === 'x' ? c.coord + sideOff : pos;
      ped.position.set(wx, 0.16, wz);
      ped.visible = Math.hypot(wx - this.px, wz - this.pz) < 105;
      this.scene.add(ped);
      this.aiPeds.push({
        root: ped,
        joints,
        mixer: null,
        axis: c.axis,
        coord: c.coord,
        sideOffset: sideOff,
        pos,
        minPos: c.minPos,
        maxPos: c.maxPos,
        dir,
        speed: 1.05 + (i % 5) * 0.18,
        bobPhase: i * 0.7,
        gender,
        role: 'walk',
        angerTimer: 0,
        speechSprite: null,
        baseX: wx,
        baseZ: wz,
        talkFacing: 0,
        laneJitter,
        waitAtCurb: false,
      });
    }

    // Place EXACTLY 1 smart crossing articulated human at each painted zebra crossing (starting safely at the curb!)
    zebraCrossings.forEach((zc, i) => {
      const gender: 'male' | 'female' = i % 2 === 0 ? 'female' : 'male';
      const { root: ped, joints } = buildHumanPedestrian(900 + i * 23, gender);
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const startPos = dir === 1 ? zc.minPos : zc.maxPos;
      const wx = zc.axis === 'x' ? startPos : zc.coord;
      const wz = zc.axis === 'x' ? zc.coord : startPos;
      ped.position.set(wx, 0.08, wz);
      ped.visible = Math.hypot(wx - this.px, wz - this.pz) < 105;
      this.scene.add(ped);
      this.aiPeds.push({
        root: ped,
        joints,
        mixer: null,
        axis: zc.axis,
        coord: zc.coord,
        sideOffset: 0,
        pos: startPos,
        minPos: zc.minPos,
        maxPos: zc.maxPos,
        dir,
        speed: 1.45,
        bobPhase: i * 1.1,
        gender,
        role: 'cross',
        angerTimer: 0,
        speechSprite: null,
        baseX: wx,
        baseZ: wz,
        talkFacing: 0,
        laneJitter: 0,
        waitAtCurb: true,
      });
    });

    // Spawn all 16 standing & talking articulated human companions outside shops!
    talkingPairs.forEach((tp, idx) => {
      const gender: 'male' | 'female' = idx % 2 === 0 ? 'male' : 'female';
      const { root: ped, joints } = buildHumanPedestrian(200 + idx * 11, gender);
      ped.position.set(tp.x, 0.16, tp.z);
      ped.rotation.y = tp.rotY;
      this.scene.add(ped);
      this.aiPeds.push({
        root: ped,
        joints,
        mixer: null,
        axis: 'z',
        coord: tp.x,
        sideOffset: 0,
        pos: tp.z,
        minPos: tp.z,
        maxPos: tp.z,
        dir: 1,
        speed: 0,
        bobPhase: idx * 0.8,
        gender: idx % 2 === 0 ? 'male' : 'female',
        role: 'talk',
        angerTimer: 0,
        speechSprite: null,
        baseX: tp.x,
        baseZ: tp.z,
        talkFacing: tp.rotY,
        laneJitter: 0,
        waitAtCurb: false,
      });
    });

    // === 2. Keep crisp articulated procedural pedestrians 100% visible (avoid cloning SkinnedMesh
    // which broke bone bindings and made pedestrians vanish quickly!) + disable frustumCulling ===
    for (const p of this.aiPeds) {
      p.root.frustumCulled = false;
      p.root.traverse((o) => {
        o.frustumCulled = false;
      });
    }

    const fbxLoader = new FBXLoader();
    const def = INDIAN_CHAR_MODELS[0];
    fbxLoader.setResourcePath(def.texPath);
    window.setTimeout(() => {
      if (this.disposed) return;
      fbxLoader.load(
        def.url,
        (fbx) => {
          if (this.disposed) return;
          const box = new THREE.Box3().setFromObject(fbx);
          const sz = new THREE.Vector3();
          box.getSize(sz);
          const sc = sz.y > 0.01 ? 1.74 / sz.y : 0.01;
          fbx.scale.setScalar(sc);
          fbx.updateMatrixWorld(true);
          const b2 = new THREE.Box3().setFromObject(fbx);
          fbx.position.y -= b2.min.y;
          const norm = new THREE.Group();
          norm.add(fbx);
          const teaSlot = this.shopKeeperSlots[0];
          if (teaSlot) {
            const kClone = norm.clone(true);
            kClone.position.copy(teaSlot.pos);
            kClone.rotation.y = teaSlot.rotY;
            teaSlot.parent.add(kClone);
          }
        },
        undefined,
        () => {},
      );
    }, 2400);
  }

  private speakTamilAnger(gender: 'male' | 'female'): string {
    const lines = gender === 'female' ? TAMIL_ANGER_FEMALE : TAMIL_ANGER_MALE;
    const line = lines[Math.floor(Math.random() * lines.length)];
    if (!this.opts.muted) {
      if (gender === 'male') {
        soundEngine.contact(false, Math.random() < 0.5 ? -1 : 1, 0);
      }
      try {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(line);
          utter.lang = 'ta-IN';
          utter.rate = 1.08;
          utter.pitch = gender === 'female' ? 1.38 : 0.88;
          utter.volume = Math.max(0.25, Math.min(1, this.opts.vol / 100));
          const voices = window.speechSynthesis.getVoices();
          const taVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ta'));
          if (taVoice) utter.voice = taVoice;
          window.speechSynthesis.speak(utter);
        }
      } catch {
        // Ignore if speech synthesis unavailable
      }
    }
    return line;
  }

  private makeSpeechSprite(text: string): THREE.Sprite {
    const tex = canvasTexture(512, 110, (g, w, h) => {
      g.fillStyle = '#fff9e6';
      g.strokeStyle = '#be242c';
      g.lineWidth = 8;
      g.beginPath();
      g.roundRect(10, 10, w - 20, h - 20, 22);
      g.fill();
      g.stroke();
      g.fillStyle = '#7a1419';
      g.font = 'bold 30px "Noto Sans Tamil", "Barlow Condensed", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2);
    });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sp.scale.set(3.4, 0.72, 1);
    sp.position.set(0, 2.25, 0);
    return sp;
  }

  private buildInstancedTrees(): void {
    // Use the EXACT gorgeous palm, rain & gulmohar trees from Start Ride mode!
    const roadTrees: Array<{ x: number; z: number; sp: 'palm' | 'rain' | 'gulmohar'; seed: number }> = [];
    let s = 1337;
    const rnd = () => {
      s = (s * 48271) % 2147483647;
      return s / 2147483647;
    };

    const treeRows: Array<{ axis: 'x' | 'z'; coord: number; from: number; to: number; off: number }> = [
      { axis: 'z', coord: -680, from: -580, to: 580, off: 8.8 },
      { axis: 'z', coord: -340, from: -580, to: 580, off: 8.2 },
      { axis: 'z', coord: 380, from: -580, to: 580, off: 8.8 },
      { axis: 'z', coord: 680, from: -580, to: 580, off: 8.8 },
      { axis: 'x', coord: 0, from: -1080, to: -320, off: 9.8 },
      { axis: 'x', coord: 0, from: 320, to: 1100, off: 9.8 },
      { axis: 'x', coord: -360, from: -980, to: 980, off: 8.6 },
      { axis: 'x', coord: 360, from: -980, to: 980, off: 8.6 },
    ];
    let idx = 0;
    for (const r of treeRows) {
      for (let a = r.from; a <= r.to; a += 46) {
        if (r.axis === 'z' && Math.abs(a - RAILWAY_Z) < 22) continue;
        const side = idx % 2 === 0 ? -1 : 1;
        const tx = r.axis === 'x' ? a : r.coord + side * r.off;
        const tz = r.axis === 'x' ? r.coord + side * r.off : a;
        if (OPEN_WORLD_SHOPS.some((sh) => Math.hypot(sh.x - tx, sh.z - tz) < 10)) continue;
        const sp: 'palm' | 'rain' | 'gulmohar' = idx % 3 === 0 ? 'palm' : idx % 5 === 0 ? 'gulmohar' : 'rain';
        roadTrees.push({ x: tx, z: tz, sp, seed: idx + 1 });
        idx++;
      }
    }
    // Add extra scenic lakefront & beach palms
    for (let i = 0; i < 40; i++) {
      const sp: 'palm' | 'rain' = i % 2 === 0 ? 'palm' : 'rain';
      const tx = i < 20 ? -310 + rnd() * 240 : 1200 + rnd() * 45;
      const tz = i < 20 ? 375 + rnd() * 25 : -300 + rnd() * 880;
      roadTrees.push({ x: tx, z: tz, sp, seed: 500 + i });
    }

    for (const t of roadTrees) {
      const tree = buildRealisticTree(t.x, t.z, t.sp, t.seed, 0.16);
      this.cullableTrees.push(tree);
      this.scene.add(tree);
    }
  }

  private buildAiTraffic(): void {
    // Rich bustling Indian AI traffic (~224 vehicles including ALL HUGE Start Ride buses,
    // SETC AC coaches, Ashok Leyland lorries & container trucks!) across ALL 12 major roads!
    const configs: Array<{ axis: 'x' | 'z'; coord: number; count: number; speed: number }> = [
      { axis: 'x', coord: 0, count: 34, speed: 14 },      // NH-48 Skyway Bridge (heavy coaches & lorries!)
      { axis: 'x', coord: -360, count: 22, speed: 12 },   // Cross Cut – Avinashi – Anna Nagar
      { axis: 'x', coord: 360, count: 22, speed: 12 },    // Town Hall – Valankulam – Guindy – TIDEL
      { axis: 'x', coord: -680, count: 16, speed: 11 },   // North Ring Road
      { axis: 'x', coord: 680, count: 18, speed: 12 },    // South Ring Road
      { axis: 'z', coord: -1020, count: 14, speed: 10 },  // Marudhamalai Foothills Rd
      { axis: 'z', coord: -680, count: 22, speed: 11 },   // Gandhipuram – Town Hall Rd
      { axis: 'z', coord: -340, count: 16, speed: 11 },   // Peelamedu – Valankulam Rd
      { axis: 'z', coord: 380, count: 18, speed: 12 },    // Koyambedu – Kathipara Arterial
      { axis: 'z', coord: 680, count: 18, speed: 11 },    // Anna Nagar – T. Nagar – Tambaram Rd
      { axis: 'z', coord: 980, count: 14, speed: 11 },    // Chennai Central – Adyar Rd
      { axis: 'z', coord: 1180, count: 10, speed: 10 },   // Marina Beach Promenade
    ];
    // Full Start Ride roster: heavy TNSTC buses (1), SETC AC coaches (11), Ashok Leyland lorries (10),
    // container/timber trucks (12), vans (2), autos (0), bikes (4) & cars/SUVs (3,5,6,7,8,9)!
    const types = [1, 10, 0, 5, 11, 4, 12, 6, 3, 1, 2, 8, 10, 0, 7, 11, 9, 4, 12];
    let idx = 0;
    for (const cfg of configs) {
      for (let i = 0; i < cfg.count; i++) {
        const type = types[idx++ % types.length];
        const dim = VEHICLE_DIM[type] ?? [1.8, 4.4];
        const isHeavy = type === 1 || type === 10 || type === 11 || type === 12;
        const mesh = buildVehicle(type);
        const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
        const minSpan = cfg.axis === 'x' ? -980 : -640;
        const maxSpan = cfg.axis === 'x' ? 1140 : 640;
        let pos = minSpan + ((i + 0.5) / cfg.count) * (maxSpan - minSpan);
        // Keep Pushpa Raj Villa driveway & Gandhipuram start clear of spawning heavy vehicles!
        const wx = cfg.axis === 'x' ? pos : cfg.coord;
        const wz = cfg.axis === 'x' ? cfg.coord : pos;
        if (Math.hypot(wx - PUSHPA_HOUSE_POS.spawnX, wz - PUSHPA_HOUSE_POS.spawnZ) < 42) {
          pos += dir * 56;
        }
        // TRUE Indian LEFT-HAND driving rule!
        // +Z (South) -> left is +X | -Z (North) -> left is -X
        // +X (East)  -> left is -Z | -X (West)  -> left is +Z
        const mag = cfg.axis === 'x' && cfg.coord === 0 ? 4.4 : 3.8;
        const laneOffset = cfg.axis === 'x' ? -dir * mag : dir * mag;
        const baseSpd = isHeavy ? Math.max(8.5, cfg.speed - 2.5) + (i % 2) * 1.2 : cfg.speed + (i % 3) * 1.4;
        this.scene.add(mesh);
        this.aiCars.push({
          mesh,
          axis: cfg.axis,
          coord: cfg.coord,
          pos,
          dir,
          speed: baseSpd,
          baseSpeed: baseSpd,
          laneOffset,
          length: dim[1],
          halfW: dim[0] * 0.5,
          type,
          lastTurnPos: -9999,
        });
      }
    }
  }

  private playRailHorn(): void {
    if (this.opts.muted || this.opts.vol <= 0) return;
    try {
      const ctx = (this.audioCtx ??= new AudioContext());
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.16 * (this.opts.vol / 100), now + 0.14);
      gain.gain.setValueAtTime(0.16 * (this.opts.vol / 100), now + 1.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
      gain.connect(ctx.destination);

      // Authentic dual-chime Indian Railways WDG/WAP horn chord (approx. C4 + E4/F4 brass!)
      for (const freq of [262, 330, 392]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        const filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 1100;
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(filt);
        filt.connect(gain);
        osc.start(now);
        osc.stop(now + 1.75);
      }
    } catch {
      // ignore blocked audio
    }
  }

  private playCrossingBell(): void {
    if (this.opts.muted || this.opts.vol <= 0) return;
    try {
      const ctx = (this.audioCtx ??= new AudioContext());
      if (ctx.state === 'suspended') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.055 * (this.opts.vol / 100), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } catch {
      // ignore
    }
  }

  private showNotice(text: string, sec = 2.8): void {
    this.notice = text;
    this.noticeUntil = this.worldTime + sec;
  }

  // === PUBLIC API FOR REACT & IPHONE PUSHPA RAJ RIDE APP ===
  resize(): void {
    const w = Math.max(1, this.host.clientWidth || window.innerWidth);
    const h = Math.max(1, this.host.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  setWeather(w: WeatherMode): void {
    this.opts.weather = w;
    this.applyWeather(w);
  }

  private applyWeather(w: WeatherMode): void {
    if (w === 'night') {
      this.timeOfDay = 'night';
      this.skyWeather = 'dry';
      this.inGameHour = 22.5;
      this.headlightsOn = true;
    } else if (w === 'rain') {
      this.skyWeather = 'rain';
      if (this.timeOfDay === 'morning' || this.timeOfDay === 'noon') this.timeOfDay = 'golden';
    } else {
      this.skyWeather = 'dry';
      if (this.timeOfDay === 'night') this.timeOfDay = 'golden';
      if (this.inGameHour >= 21 || this.inGameHour < 6) this.inGameHour = 17.0;
    }
    this.syncAtmospherePalette();
  }

  private syncAtmospherePalette(): void {
    const pal = getAtmospherePalette(this.timeOfDay, this.skyWeather, this.isMobileDevice);
    this.scene.background = new THREE.Color(pal.bg);
    this.scene.fog = new THREE.FogExp2(pal.fogColor, pal.fogDensity);
    this.hemi.color.setHex(pal.hemiSky);
    this.hemi.groundColor.setHex(pal.hemiGround);
    this.hemi.intensity = pal.hemiInt;
    this.sun.color.setHex(pal.sunColor);
    this.sun.intensity = pal.sunInt;
    // CRITICAL: Scale RoomEnvironment IBL intensity & exposure so Night is REALLY dark & moody (not studio-lit white!)
    const envByTod: Record<TimeOfDayId, [number, number]> = {
      morning: [0.88, 1.08],
      noon: [0.95, 1.1],
      golden: [0.68, 1.04],
      sunset: [0.42, 0.98],
      dusk: [0.18, 0.9],
      night: [0.06, 0.82],
    };
    const [envInt, exp] = envByTod[this.timeOfDay];
    this.scene.environmentIntensity = this.skyWeather === 'rain' ? envInt * 0.65 : envInt;
    this.renderer.toneMappingExposure = this.skyWeather === 'rain' ? exp * 0.9 : exp;
    const dist = 210;
    this.sun.position.set(
      Math.cos(pal.sunAzim) * Math.cos(pal.sunElev) * dist,
      Math.sin(pal.sunElev) * dist,
      Math.sin(pal.sunAzim) * Math.cos(pal.sunElev) * dist,
    );
    if (this.skyDome) {
      (this.skyDome.material as THREE.MeshBasicMaterial).color.setHex(pal.skyTint);
    }
    const raining = this.skyWeather === 'rain';
    for (let i = 0; i < this.pedUmbrellas.length; i++) {
      this.pedUmbrellas[i].visible = raining;
    }
    this.headlightsOn = pal.lampGlow || this.timeOfDay === 'night' || raining;
  }

  setTimeAndSky(tod: TimeOfDayId, sky: SkyWeatherId): void {
    this.timeOfDay = tod;
    this.skyWeather = sky;
    if (tod === 'morning') this.inGameHour = 8;
    else if (tod === 'noon') this.inGameHour = 12.5;
    else if (tod === 'golden') this.inGameHour = 17;
    else if (tod === 'sunset') this.inGameHour = 18.2;
    else if (tod === 'dusk') this.inGameHour = 19.2;
    else this.inGameHour = 22.5;
    this.opts.weather = sky === 'rain' ? 'rain' : tod === 'night' ? 'night' : 'golden';
    this.syncAtmospherePalette();
    this.emitHud();
  }

  configureShift(
    mode: ShiftModeId,
    spawnX: number,
    spawnZ: number,
    spawnHeading: number,
    ownedUpgrades: string[],
    shiftsCompleted: number,
    customTod?: TimeOfDayId,
    customSky?: SkyWeatherId,
  ): void {
    const def = SHIFT_MODES.find((m) => m.id === mode) ?? SHIFT_MODES[5];
    this.shiftMode = mode;
    this.shiftDurationSec = def.durationSec;
    this.shiftTimeLeftSec = def.durationSec;
    this.shiftEnded = false;
    this.shiftRides = 0;
    this.shiftTips = 0;
    this.shiftKmStart = this.totalMeters / 1000;
    this.shiftHornCount = 0;
    this.rideHornUsed = false;
    this.rideCrashed = false;
    this.goodwill = 94;
    this.policeWarned = false;
    this.policeFines = 0;
    this.policeWarning = '';
    this.kattaVisitedThisShift = false;
    this.shareRun = null;
    this.activeArgument = null;
    this.nextArgAtMeters = this.totalMeters + 190;
    this.timeOfDay = customTod ?? def.defaultTime;
    this.skyWeather = customSky ?? def.defaultSky;
    if (customTod === 'morning') this.inGameHour = 8;
    else if (customTod === 'noon') this.inGameHour = 12.5;
    else if (customTod === 'golden') this.inGameHour = 17;
    else if (customTod === 'sunset') this.inGameHour = 18.2;
    else if (customTod === 'dusk') this.inGameHour = 19.2;
    else if (customTod === 'night') this.inGameHour = 22.5;
    else this.inGameHour = def.startHour;
    this.opts.weather = this.skyWeather === 'rain' ? 'rain' : this.timeOfDay === 'night' ? 'night' : 'golden';
    this.ownAuto = ownedUpgrades.includes('own_auto');
    this.hasPompomHorn = ownedUpgrades.includes('pompom_horn');
    this.hasSofaSeat = ownedUpgrades.includes('sofa_seat');
    this.hasShocks = ownedUpgrades.includes('shocks');
    this.hasEngineTune = ownedUpgrades.includes('engine_tune');
    this.shiftGoal =
      mode === 'free' || shiftsCompleted < 1
        ? null
        : SHIFT_GOALS[(shiftsCompleted + mode.length) % SHIFT_GOALS.length];
    this.shiftGoalProgress = 0;
    this.shiftGoalDone = false;
    this.teleportToCoords(spawnX, spawnZ, spawnHeading);
    this.syncAtmospherePalette();
    this.showNotice(
      mode === 'free'
        ? `Free Ride · ${this.timeOfDay.toUpperCase()} (${this.skyWeather.replace('_', ' ')})`
        : `${def.name} shift started! ${this.shiftGoal ? `Goal: ${this.shiftGoal.label}` : 'Enjoy the ride!'}`,
      4.0,
    );
    this.emitHud();
  }

  teleportToCoords(x: number, z: number, heading = Math.PI): void {
    this.onFoot = false;
    this.footHero.visible = false;
    this.playerPivot.visible = true;
    this.px = x;
    this.pz = z;
    this.py = getRoadElevationAt(x, z);
    this.heading = heading;
    this.vx = x;
    this.vz = z;
    this.vy = this.py;
    this.vHeading = heading;
    this.speed = 0;
    this.vehicleRig.speed = 0;
    this.vehicleRig.heading = heading;
    this.activeShop = null;
    this.garageOpen = false;
    this.rebuildGpsRoute();
    this.emitHud();
  }

  endShiftNow(): void {
    this.shiftEnded = true;
    this.paused = true;
    this.emitHud();
  }

  applyAutoCosmetics(hoodColorId: string, garlandId: string, mottoId: string, ownedUpgrades?: string[]): void {
    this.hoodColorId = hoodColorId;
    this.garlandId = garlandId;
    this.mottoId = mottoId;
    if (ownedUpgrades) {
      this.ownAuto = ownedUpgrades.includes('own_auto');
      this.hasPompomHorn = ownedUpgrades.includes('pompom_horn');
      this.hasSofaSeat = ownedUpgrades.includes('sofa_seat');
      this.hasShocks = ownedUpgrades.includes('shocks');
      this.hasEngineTune = ownedUpgrades.includes('engine_tune');
    }
    applyAutoCosmeticsToMesh(this.playerModel, this.getVehicleClass(), hoodColorId, garlandId, mottoId);
    this.emitHud();
  }

  setCalmCamera(v: boolean): void {
    this.calmCamera = v;
    this.emitHud();
  }

  setSteeringFeel(v: SteeringFeel): void {
    this.steeringFeel = v;
  }

  setAutoThrottle(v: boolean): void {
    this.autoThrottle = v;
  }

  triggerShareRun(): void {
    const run = generateShareRun(this.px, this.pz, this.inGameHour);
    this.shareRun = run;
    this.shareRun.pickedUp = true; // board right away so player gets instant Share Run action!
    this.showNotice(
      `${this.getVehicleClass() === 'auto' ? 'ஷேர் ஆட்டோ' : 'ஷேர் கார்'}: 3 riders boarded! "${run.banter}"`,
      4.8,
    );
    this.unlockCard('r_count');
    this.emitHud();
  }

  chooseShareStop(idx: number): void {
    if (!this.shareRun || !this.shareRun.active) return;
    const stop = this.shareRun.stops[idx];
    if (!stop || stop.dropped) return;
    this.showNotice(`GPS locked on ${stop.passenger} → ${stop.destName} (₹${stop.fare})`, 2.6);
    this.emitHud();
  }

  answerArgument(choice: 1 | 2): void {
    if (!this.activeArgument) return;
    const res = choice === 1 ? this.activeArgument.opt1 : this.activeArgument.opt2;
    this.goodwill = Math.max(20, Math.min(100, this.goodwill + res.goodwillDelta));
    this.shiftTips += Math.max(0, res.tipDelta);
    this.showNotice(`${this.activeArgument.speaker}: "${res.reply}"`, 3.6);
    this.activeArgument = null;
    this.emitHud();
  }

  visitKatta(): void {
    this.kattaVisitedThisShift = true;
    this.mood = 100;
    this.stamina = 100;
    this.unlockCard('k_sit');
    if (this.skyWeather === 'rain') this.unlockCard('k_rain');
    if (this.inGameHour >= 21 || this.inGameHour < 5) this.unlockCard('k_night');
    if (this.timeOfDay === 'sunset' || this.timeOfDay === 'golden') this.unlockCard('k_sunset');
    if (this.shiftGoal?.id === 'visit_katta' && !this.shiftGoalDone) {
      this.shiftGoalProgress = 1;
      this.shiftGoalDone = true;
      this.callbacks.onCashDelta(this.shiftGoal.bonus, 0, 0);
      this.sessionEarnings += this.shiftGoal.bonus;
    }
    this.showNotice('Sat down at Valankulam Katta! Vasant plays Kovai FM on his radio.', 4.0);
    this.emitHud();
  }

  payKattaRound(): void {
    if (this.opts.cash < 30) {
      this.showNotice('Need ₹30 to buy filter kaapi for the Katta drivers!', 2.6);
      return;
    }
    this.callbacks.onCashDelta(-30, 0, 0);
    this.mood = 100;
    this.goodwill = 100;
    this.unlockCard('k_treat');
    this.unlockCard('k_all6');
    this.showNotice('You bought filter kaapi for all 6 drivers! Everyone cheers!', 4.0);
    this.emitHud();
  }

  private unlockCard(cardId: string): void {
    this.newlyUnlockedCard = cardId;
    this.cardClearTime = this.worldTime + 4.5;
  }

  captureBeautyShot(): string | null {
    try {
      this.render();
      return this.renderer.domElement.toDataURL('image/jpeg', 0.86);
    } catch {
      return null;
    }
  }

  switchVehicle(bike: BikeCC, paint?: number, outfit?: OutfitId): void {
    this.opts.bike = bike;
    if (paint !== undefined) this.opts.paint = paint;
    if (outfit !== undefined) {
      this.opts.outfit = outfit;
      applyOutfitToObject(this.footHero, outfit);
    }
    this.playerPivot.remove(this.playerModel);
    this.playerModel = this.createPlayerVehicleMesh(this.opts.bike, this.opts.paint, this.opts.outfit);
    applyAutoCosmeticsToMesh(this.playerModel, this.getVehicleClass(), this.hoodColorId, this.garlandId, this.mottoId);
    this.playerPivot.add(this.playerModel);
    this.vehicleRig.resetForVehicle(this.opts.bike);
    this.vehicleRig.heading = this.heading;
    this.vehicleRig.speed = this.speed;
    this.vehicleRig.bindVisualModel(this.playerModel);
    if (this.offeredJob && this.offeredJob.phase === 'offered') {
      this.offeredJob = this.createNextRideJob();
    }
    this.showNotice(`Switched to ${bike === 'pajero' ? 'Pushpa 2 Pajero SUV' : bike === 'auto' ? 'Pushpa 2 Auto-Rickshaw' : `${bike} cc Bike`}`, 2.4);
    this.emitHud();
  }

  toggleHeadlights(): void {
    this.headlightsOn = !this.headlightsOn;
    this.emitHud();
  }

  cycleCamera(): void {
    const order: OpenWorldCamMode[] = ['chase', 'close', 'helmet', 'top'];
    this.camMode = order[(order.indexOf(this.camMode) + 1) % order.length];
    if (this.camMode === 'helmet' && !this.onFoot && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.resetCameraLook();
    this.camYaw = 0;
    this.camPitch = 0;
    this.showNotice(`Camera: ${this.camMode.toUpperCase()}`, 1.4);
    this.emitHud();
  }

  resetCameraLook(): void {
    this.camYawTarget = 0;
    this.camPitchTarget = 0;
  }

  honk(): void {
    soundEngine.horn(true);
    this.shiftHornCount += 1;
    this.rideHornUsed = true;
    if (this.quietZoneName && !this.hasPompomHorn) {
      this.goodwill = Math.max(20, this.goodwill - 8);
      this.showNotice(`Quiet zone (${this.quietZoneName})! Ease off the horn.`, 2.4);
    } else if (!this.hasPompomHorn && this.shiftHornCount % 5 === 0) {
      this.goodwill = Math.max(20, this.goodwill - 4);
      this.showNotice('HONK! (Horn is used like salt!)', 1.4);
    } else {
      this.showNotice('HONK!', 0.9);
    }
  }

  private createNextRideJob(): RideJobDef {
    if (this.usedPairs.size > 40) this.usedPairs.clear();
    return generateRideJob(
      this.px,
      this.pz,
      this.getVehicleClass(),
      this.jobSerial++,
      true,
      {
        lastPickupId: this.lastPickupId,
        lastDropoffId: this.lastDropoffId,
        usedPairs: this.usedPairs,
      },
    );
  }

  private clearGpsRoute(): void {
    this.activeWaypoints = [];
    this.gpsLine.visible = false;
    this.gpsNodeGroup.visible = false;
    while (this.gpsNodeGroup.children.length > 0) {
      this.gpsNodeGroup.remove(this.gpsNodeGroup.children[0]);
    }
  }

  private rebuildGpsRoute(): void {
    if (!this.activeJob) {
      this.clearGpsRoute();
      return;
    }
    const target = this.activeJob.phase === 'toPickup' ? this.activeJob.pickup : this.activeJob.dropoff;
    const isPickup = this.activeJob.phase === 'toPickup';
    const colorHex = isPickup ? 0x1ee07c : 0xf6c927;
    const pts = computeRoadWaypoints(this.px, this.pz, target.x, target.z);
    this.activeWaypoints = pts;
    this.lastGpsRebuildX = this.px;
    this.lastGpsRebuildZ = this.pz;

    // Sample points along each straight segment (~25m spacing) so the 3D line hugs flyover ramps!
    const sampled: THREE.Vector3[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      if (i === 0) {
        sampled.push(new THREE.Vector3(a.x, getRoadElevationAt(a.x, a.z) + 0.45, a.z));
      } else {
        const prev = pts[i - 1];
        const segLen = Math.hypot(a.x - prev.x, a.z - prev.z);
        const steps = Math.max(1, Math.min(48, Math.ceil(segLen / 25)));
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const sx = prev.x + (a.x - prev.x) * t;
          const sz = prev.z + (a.z - prev.z) * t;
          const sy = getRoadElevationAt(sx, sz) + 0.45;
          sampled.push(new THREE.Vector3(sx, sy, sz));
        }
      }
    }

    this.gpsLine.geometry.dispose();
    this.gpsLine.geometry = new THREE.BufferGeometry().setFromPoints(sampled);
    (this.gpsLine.material as THREE.LineBasicMaterial).color.setHex(colorHex);
    this.gpsLine.visible = sampled.length >= 2;

    // Rebuild glowing turn waypoint posts along intermediate corners
    while (this.gpsNodeGroup.children.length > 0) {
      this.gpsNodeGroup.remove(this.gpsNodeGroup.children[0]);
    }
    this.gpsNodeMat.color.setHex(colorHex);
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      const post = new THREE.Mesh(this.gpsNodeGeo, this.gpsNodeMat);
      post.position.set(p.x, getRoadElevationAt(p.x, p.z) + 1.15, p.z);
      this.gpsNodeGroup.add(post);
    }
    this.gpsNodeGroup.visible = this.gpsNodeGroup.children.length > 0;
  }

  private getNextWaypointTarget(): WaypointPt | null {
    if (!this.activeJob) return null;
    const fallback = this.activeJob.phase === 'toPickup' ? this.activeJob.pickup : this.activeJob.dropoff;
    for (let i = 1; i < this.activeWaypoints.length; i++) {
      const wp = this.activeWaypoints[i];
      if (Math.hypot(wp.x - this.px, wp.z - this.pz) > 24) {
        return wp;
      }
    }
    return { x: fallback.x, z: fallback.z };
  }

  toggleAppOnline(): void {
    this.appOnline = !this.appOnline;
    if (this.appOnline && !this.activeJob && !this.offeredJob) {
      this.offeredJob = this.createNextRideJob();
    }
    this.emitHud();
  }

  acceptJob(): void {
    if (!this.offeredJob) return;
    this.activeJob = {
      ...this.offeredJob,
      phase: 'toPickup',
      startedAt: this.worldTime,
    };
    this.lastPickupId = this.activeJob.pickup.id;
    this.lastDropoffId = this.activeJob.dropoff.id;
    this.usedPairs.add(`${this.activeJob.pickup.id}->${this.activeJob.dropoff.id}`);
    this.offeredJob = null;
    this.rebuildGpsRoute();
    this.showNotice(
      `GPS set! Follow green route to pick up ${this.activeJob.passengerName} at ${this.activeJob.pickup.shortName}`,
      4.0,
    );
    this.emitHud();
  }

  skipJob(): void {
    this.offeredJob = this.createNextRideJob();
    this.emitHud();
  }

  cancelJob(): void {
    this.activeJob = null;
    this.clearGpsRoute();
    this.offeredJob = this.createNextRideJob();
    this.showNotice('Ride cancelled · New unique long-distance request ready', 2.4);
    this.emitHud();
  }

  fastTravelTo(lm: LandmarkDef): void {
    this.activeShop = null;
    this.px = lm.x;
    this.pz = lm.z;
    this.py = getRoadElevationAt(this.px, this.pz);
    this.vx = this.px;
    this.vz = this.pz;
    this.vy = this.py;
    this.speed = 0;
    this.vehicleRig.speed = 0;
    this.vehicleRig.lateralVel = 0;
    this.vehicleRig.leanAngle = 0;
    this.vehicleRig.rollAngle = 0;
    this.vehicleRig.pitchAngle = 0;
    this.slopePitch = 0;
    this.slopeRoll = 0;
    if (lm.category === 'crossing') {
      this.heading = Math.PI; // face directly toward the crossing gate & train!
      this.vHeading = this.heading;
    } else if (lm.id === 'marudhamalai') {
      this.heading = -Math.PI / 2; // face West straight into Marudhamalai entrance arch & malai bends!
      this.vHeading = this.heading;
    } else if (lm.id === 'ooty_base') {
      this.heading = Math.PI; // face North straight across the stone river bridge onto Ooty ghat road!
      this.vHeading = this.heading;
    }
    this.vehicleRig.heading = this.heading;
    this.showNotice(`Teleported to ${lm.name}`, 2.4);
    if (this.activeJob) this.rebuildGpsRoute();
    this.emitHud();
  }

  fastTravelToShop(shop: OpenWorldShopDef): void {
    this.activeShop = null;
    const fx = shop.x + Math.sin(shop.rotY) * 6.5;
    const fz = shop.z + Math.cos(shop.rotY) * 6.5;
    this.px = fx;
    this.pz = fz;
    this.py = getRoadElevationAt(fx, fz);
    this.vx = fx;
    this.vz = fz;
    this.vy = this.py;
    this.heading = shop.rotY + Math.PI; // face right at the shop!
    this.vHeading = this.heading;
    this.speed = 0;
    this.vehicleRig.speed = 0;
    this.vehicleRig.lateralVel = 0;
    this.vehicleRig.heading = this.heading;
    this.showNotice(`Arrived at ${shop.name}! Press E to step out & F to shop`, 3.5);
    if (this.activeJob) this.rebuildGpsRoute();
    this.emitHud();
  }

  toggleOnFoot(): void {
    if (!this.onFoot) {
      // Park the vehicle right here & step Pushpa Raj out on the left side!
      this.onFoot = true;
      this.activeShop = null;
      this.vx = this.px;
      this.vz = this.pz;
      this.vy = this.py;
      this.vHeading = this.heading;
      this.heroFaceYaw = this.heading;
      this.speed = 0;
      const sideX = Math.cos(this.heading) * 2.1;
      const sideZ = -Math.sin(this.heading) * 2.1;
      this.px = this.vx + sideX;
      this.pz = this.vz + sideZ;
      this.py = getRoadElevationAt(this.px, this.pz);
      this.footHero.visible = true;
      this.passengerVisual.visible = false;
      // FIX duplicate rider bug: hide seated rider inside parked bike/auto/scooter while on foot!
      const seatedRider = this.playerModel.getObjectByName('rider');
      if (seatedRider) seatedRider.visible = false;
      this.showNotice('On Foot! WASD Walk · Shift Run · F Interact with Shops · E Enter Vehicle', 3.4);
    } else {
      const dist = Math.hypot(this.px - this.vx, this.pz - this.vz);
      if (dist > 7.5) {
        this.showNotice(`Vehicle is ${Math.round(dist)}m away — walk closer to enter!`, 2.2);
        return;
      }
      this.onFoot = false;
      this.activeShop = null;
      this.jumpOffsetY = 0;
      if (this.camMode === 'helmet') {
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.camYawTarget = 0;
        this.camPitchTarget = 0;
        this.camYaw = 0;
        this.camPitch = 0;
      }
      this.jumpVelY = 0;
      this.px = this.vx;
      this.pz = this.vz;
      this.py = this.vy;
      this.heading = this.vHeading;
      this.footHero.visible = false;
      // Restore seated rider when hopping back into vehicle!
      const seatedRider = this.playerModel.getObjectByName('rider');
      if (seatedRider) seatedRider.visible = true;
      this.showNotice('Back in the driver seat! Let’s ride!', 1.8);
    }
    this.emitHud();
  }

  setRunning(active: boolean): void {
    this.runHeld = active;
  }

  jump(): void {
    if (!this.onFoot || this.activeShop || this.garageOpen) return;
    if (this.jumpOffsetY <= 0.04 && this.jumpVelY <= 0.1) {
      this.jumpVelY = 6.4; // crisp ~1.15m athletic jump!
    }
  }

  interactShop(): void {
    if (this.activeShop) {
      this.activeShop = null;
      this.emitHud();
      return;
    }
    if (this.nearHomeDoor) {
      this.restAtHome();
      return;
    }
    if (!this.nearbyShop) {
      this.showNotice('Walk or park beside a Tea Shop, Bhelpuri Stall, Bakery, Fuel Bunk or your Villa Door!', 2.5);
      return;
    }
    this.activeShop = this.nearbyShop;
    this.shopOpened = true;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.speed = 0;
    this.emitHud();
  }

  closeShop(): void {
    this.activeShop = null;
    this.emitHud();
  }

  toggleGarage(): void {
    if (this.garageOpen) {
      this.garageOpen = false;
      this.emitHud();
      return;
    }
    if (!this.nearGarage) {
      this.showNotice('Drive or walk into Pushpa Raj Garage ([G]) to switch vehicles!', 2.6);
      return;
    }
    this.garageOpen = true;
    this.activeShop = null;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.vehicleRig.speed = 0;
    this.speed = 0;
    this.emitHud();
  }

  closeGarage(): void {
    this.garageOpen = false;
    this.emitHud();
  }

  restAtHome(): void {
    if (!this.nearHomeDoor) return;
    this.stamina = 100;
    this.mood = 100;
    this.showNotice('Rested at Pushpa Raj Villa! Energy & Mood 100%!', 3.2);
    this.emitHud();
  }

  // === PUSHPA 2: THE RULE — CONTINUOUS 8-CHAPTER STORY & MULTI-SHOT CUTSCENES ===
  startStoryMode(fromChapterIdx = 0): void {
    this.activeShop = null;
    this.garageOpen = false;
    this.activeJob = null;
    this.clearGpsRoute();
    this.storyActive = true;
    this.storyCompleted = false;
    this.storyChapterIdx = Math.max(0, Math.min(PUSHPA_STORY_CHAPTERS.length - 1, fromChapterIdx));
    const ch = PUSHPA_STORY_CHAPTERS[this.storyChapterIdx];
    if (ch.startAtVilla) {
      this.onFoot = false;
      this.footHero.visible = false;
      this.px = PUSHPA_HOUSE_POS.spawnX;
      this.pz = PUSHPA_HOUSE_POS.spawnZ;
      this.py = 0;
      this.vx = this.px;
      this.vz = this.pz;
      this.vy = 0;
      this.heading = PUSHPA_HOUSE_POS.spawnHeading;
      this.vHeading = this.heading;
      this.vehicleRig.speed = 0;
      this.vehicleRig.heading = this.heading;
    }
    this.triggerChapterCutscene(ch.shots, false);
    if (ch.dispatchTrainOnStart) {
      this.trainDispatched = true;
      this.trainSystem.dispatchNow(-680);
    }
    this.emitHud();
  }

  private triggerChapterCutscene(shots: ReadonlyArray<CutsceneShot>, isFinale: boolean): void {
    this.cutsceneActive = true;
    this.cutsceneShots = shots;
    this.cutsceneShotIdx = 0;
    this.cutsceneShotT = 0;
    this.cutsceneIsFinale = isFinale;
    this.vehicleRig.speed = 0;
    this.speed = 0;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    // Temporarily widen far plane so sweeping mountain/city cutscene vistas render completely!
    this.cam.far = 1400;
    this.cam.updateProjectionMatrix();
  }

  skipCutscene(): void {
    if (!this.cutsceneActive) return;
    this.cutsceneActive = false;
    this.cam.far = this.isMobileDevice ? 480 : 620;
    this.cam.updateProjectionMatrix();
    if (this.cutsceneIsFinale) {
      this.cutsceneIsFinale = false;
      this.storyActive = false;
      this.showNotice('Pushpa 2 Story Complete! Free roam Coimbatore, Hills & Chennai!', 4.5);
    } else {
      const ch = PUSHPA_STORY_CHAPTERS[this.storyChapterIdx];
      if (ch) this.showNotice(`Chapter ${ch.num}: ${ch.objective}`, 4.2);
    }
    this.emitHud();
  }

  exitStoryMode(): void {
    this.storyActive = false;
    this.cutsceneActive = false;
    this.cutsceneIsFinale = false;
    this.storyBeacon.visible = false;
    this.cam.far = this.isMobileDevice ? 480 : 620;
    this.cam.updateProjectionMatrix();
    this.emitHud();
  }

  buyShopItem(item: ShopItemDef): void {
    if (!this.activeShop) return;
    if (item.price > 0 && this.opts.cash < item.price) {
      this.showNotice(`Need ₹${item.price} — complete a Pushpa Raj Ride to earn cash!`, 2.6);
      this.emitHud();
      return;
    }
    if (item.price > 0) {
      this.opts.cash -= item.price;
      this.callbacks.onCashDelta(-item.price, this.ridesCompleted, 0);
    }
    if (item.id === 'filter_kaapi') this.unlockCard('f_kaapi');
    else if (item.id === 'masala_chai' || item.id === 'ginger_tea') this.unlockCard('f_chai');
    else if (item.id === 'bun_butter') this.unlockCard('f_bun');
    else if (item.id === 'egg_puff' || item.id === 'veg_puff') this.unlockCard('f_puff');
    else if (item.id === 'bhelpuri' || item.id === 'pani_puri') this.unlockCard('f_bhel');
    else if (item.id === 'rose_milk') this.unlockCard('f_rose');
    else if (item.id === 'coconut') this.unlockCard('f_coconut');
    else if (item.id === 'samosa') this.unlockCard('f_samosa');
    this.stamina = Math.min(100, this.stamina + item.energyGain);
    this.mood = Math.min(100, this.mood + item.moodGain);
    // Friendly cash/sip confirmation chime
    if (!this.opts.muted && this.opts.vol > 0) {
      try {
        const ctx = (this.audioCtx ??= new AudioContext());
        if (ctx.state === 'suspended') void ctx.resume();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(990, now + 0.14);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.08 * (this.opts.vol / 100), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      } catch {
        // ignore audio errors
      }
    }
    this.showNotice(`${item.emoji} Enjoyed ${item.name}! +${item.energyGain} Energy${item.price > 0 ? ` · −₹${item.price}` : ' · Free!'}`, 3.2);
    this.emitHud();
  }

  dispatchTrainNearPlayer(): void {
    this.trainDispatched = true;
    this.trainSystem.dispatchNow(this.px);
    this.playRailHorn();
    this.showNotice('25-Coach Indian Railways Express dispatched! Gates closing!', 4.0);
    this.emitHud();
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.cleanupMouseListeners?.();
    this.renderer.dispose();
  }

  private startLoop(): void {
    this.prevTime = performance.now();
    const tick = (now: number) => {
      if (this.disposed) return;
      this.frameId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.prevTime) / 1000));
      this.prevTime = now;
      if (!this.paused) this.update(dt);
      this.render();
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.worldTime += dt;

    // Gentle auto-FPS resolution governor for smooth mobile play without sacrificing visual quality!
    this.avgFrameMs += (dt * 1000 - this.avgFrameMs) * 0.06;
    if (this.worldTime - this.lastDprAdjustTime > 2.5) {
      this.lastDprAdjustTime = this.worldTime;
      const targetMax = this.isMobileDevice ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.25);
      if (this.avgFrameMs > 30 && this.currentPixelRatio > 0.72) {
        this.currentPixelRatio = Math.max(0.7, this.currentPixelRatio - 0.12);
        this.renderer.setPixelRatio(this.currentPixelRatio);
      } else if (this.avgFrameMs < 18 && this.currentPixelRatio < targetMax) {
        this.currentPixelRatio = Math.min(targetMax, this.currentPixelRatio + 0.08);
        this.renderer.setPixelRatio(this.currentPixelRatio);
      }
    }

    const cc = this.opts.bike;
    const isPajero = cc === 'pajero';
    const isAuto = cc === 'auto';
    const maxSpeed = (isPajero ? 31 : isAuto ? 21 : cc === 500 ? 29 : cc === 350 ? 26 : cc === 250 ? 27 : cc === 125 ? 20 : 25) * (this.hasEngineTune ? 1.125 : 1.0);
    const accelRate = (isPajero ? 12 : isAuto ? 8.5 : 13.5) * (this.hasEngineTune ? 1.125 : 1.0);

    const brake = this.keys.Down ? 1 : 0;
    const throttle = this.keys.Up ? 1 : this.autoThrottle && !this.onFoot && !brake && !this.activeShop && !this.garageOpen ? 0.85 : 0;
    let steerInput = 0;
    if (this.keys.Left) steerInput += 1;
    if (this.keys.Right) steerInput -= 1;
    if (this.keys.wheel && Math.abs(this.keys.wheel) > 0.04) steerInput = -this.keys.wheel;
    if (this.keys.tilt && Math.abs(this.keys.tilt) > 0.04) steerInput = -this.keys.tilt;
    const steerScale = this.steeringFeel === 'gentle' ? 0.72 : this.steeringFeel === 'quick' ? 1.28 : 1.0;
    steerInput = Math.max(-1, Math.min(1, steerInput * steerScale));

    let fwdX = Math.sin(this.heading);
    let fwdZ = Math.cos(this.heading);
    this.blockedWarning = '';

    if (this.onFoot) {
      // === GTA VICE CITY CAMERA-RELATIVE ON-FOOT WALK / RUN! ===
      const camYaw = this.heading + this.camYaw;
      const forwardInput = throttle - brake;
      const strafeInput = steerInput; // +1 left, -1 right
      const hasInput = !this.activeShop && (forwardInput !== 0 || strafeInput !== 0);
      const wantRun = Boolean((this.runHeld || this.keys.wheelie) && this.stamina > 3 && hasInput && !this.activeShop);

      let moveX = 0;
      let moveZ = 0;
      let walkSpd = 0;
      if (hasInput) {
        const camFwdX = Math.sin(camYaw);
        const camFwdZ = Math.cos(camYaw);
        const camLeftX = Math.cos(camYaw);
        const camLeftZ = -Math.sin(camYaw);
        moveX = camFwdX * forwardInput + camLeftX * strafeInput;
        moveZ = camFwdZ * forwardInput + camLeftZ * strafeInput;
        const len = Math.hypot(moveX, moveZ) || 1;
        moveX /= len;
        moveZ /= len;
        walkSpd = wantRun ? 8.4 : 4.2;

        // Smoothly turn Pushpa Raj's body to face his exact camera-relative movement direction!
        const targetYaw = Math.atan2(moveX, moveZ);
        let diff = targetYaw - this.heroFaceYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.heroFaceYaw += diff * Math.min(1, dt * 12);
      }
      fwdX = Math.sin(camYaw);
      fwdZ = Math.cos(camYaw);
      this.speed = walkSpd;

      if (wantRun) this.stamina = Math.max(0, this.stamina - dt * 11.5);
      else this.stamina = Math.min(100, this.stamina + dt * (walkSpd < 0.1 ? 14 : 6.5));

      const prevZ = this.pz;
      let nextX = this.px + moveX * walkSpd * dt;
      let nextZ = this.pz + moveZ * walkSpd * dt;
      const curElev = getRoadElevationAt(this.px, this.pz);
      if (curElev < 3.0) {
        const gateHit = this.trainSystem.isBlockedByGate(nextX, nextZ, prevZ);
        if (gateHit.blocked) {
          nextZ = gateHit.clampZ;
          this.blockedWarning = `${gateHit.gateName} CLOSED · 25-Coach Express Passing!`;
        }
      }
      nextX = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, nextX));
      nextZ = Math.max(WORLD_BOUNDS.minZ, Math.min(WORLD_BOUNDS.maxZ, nextZ));
      const heroCol = resolveHillSolidCollision(nextX, nextZ, this.py, 0.55);
      nextX = heroCol.x;
      nextZ = heroCol.z;
      const worldHeroCol = this.colliders.resolve(nextX, nextZ, this.py, 0.45, true);
      nextX = worldHeroCol.x;
      nextZ = worldHeroCol.z;
      this.totalMeters += Math.hypot(nextX - this.px, nextZ - this.pz);
      this.px = nextX;
      this.pz = nextZ;
      this.py += (getRoadElevationAt(this.px, this.pz, this.py) - this.py) * Math.min(1, dt * 14);

      // Smooth parabolic jump gravity physics when on foot!
      if (this.jumpOffsetY > 0 || this.jumpVelY > 0) {
        this.jumpOffsetY += this.jumpVelY * dt;
        this.jumpVelY -= 17.8 * dt;
        if (this.jumpOffsetY <= 0) {
          this.jumpOffsetY = 0;
          this.jumpVelY = 0;
        }
      }

      // Keep parked vehicle right where we left it (with roadLift so tires kiss asphalt!)
      const parkedLift = this.opts.bike === 'auto' ? 0.11 : this.opts.bike === 'pajero' ? 0.06 : 0.045;
      this.playerPivot.position.set(this.vx, this.vy + parkedLift, this.vz);
      this.playerPivot.rotation.set(0, this.vHeading + Math.PI, 0);
      this.playerModel.rotation.set(0, 0, 0);

      // Animate Pushpa Raj jumping, walking / running, or idling!
      this.footHero.position.set(this.px, this.py + this.jumpOffsetY, this.pz);
      this.footHero.rotation.set(0, this.heroFaceYaw, 0);
      const strideRate = wantRun ? 13.5 : 8.2;
      if (this.jumpOffsetY > 0.08) {
        // Athletic mid-air jump tuck pose!
        if (this.footHeroJoints.hipL) this.footHeroJoints.hipL.rotation.x = 0.58;
        if (this.footHeroJoints.hipR) this.footHeroJoints.hipR.rotation.x = -0.22;
        if (this.footHeroJoints.kneeL) this.footHeroJoints.kneeL.rotation.x = -0.78;
        if (this.footHeroJoints.kneeR) this.footHeroJoints.kneeR.rotation.x = -0.46;
        if (this.footHeroJoints.armL) this.footHeroJoints.armL.rotation.x = -0.72;
        if (this.footHeroJoints.armR) this.footHeroJoints.armR.rotation.x = -0.72;
        if (this.footHeroJoints.torso) {
          this.footHeroJoints.torso.rotation.x = -0.14;
          this.footHeroJoints.torso.position.y = 0.855;
        }
      } else if (walkSpd > 0.2) {
        this.walkPhase += dt * strideRate;
        const amp = wantRun ? 0.68 : 0.42;
        const kneeAmp = wantRun ? 0.85 : 0.48;
        const s = Math.sin(this.walkPhase);
        const c = Math.cos(this.walkPhase);
        if (this.footHeroJoints.hipL) this.footHeroJoints.hipL.rotation.x = s * amp;
        if (this.footHeroJoints.hipR) this.footHeroJoints.hipR.rotation.x = -s * amp;
        // Negative local X rotation bends lower leg BACKWARD relative to face (-Z inside hero!)
        if (this.footHeroJoints.kneeL) this.footHeroJoints.kneeL.rotation.x = -Math.max(0, -c) * kneeAmp;
        if (this.footHeroJoints.kneeR) this.footHeroJoints.kneeR.rotation.x = -Math.max(0, c) * kneeAmp;
        if (this.footHeroJoints.armL) this.footHeroJoints.armL.rotation.x = -s * (wantRun ? 0.78 : 0.44);
        if (this.footHeroJoints.armR) this.footHeroJoints.armR.rotation.x = s * (wantRun ? 0.78 : 0.44);
        if (this.footHeroJoints.torso) {
          // Negative local X rotation leans upper torso FORWARD toward face (-Z inside hero!)
          this.footHeroJoints.torso.rotation.x = wantRun ? -0.18 : -0.05;
          this.footHeroJoints.torso.position.y = 0.855 + Math.abs(Math.sin(this.walkPhase)) * (wantRun ? 0.065 : 0.025);
        }
      } else {
        // Relaxed standing idle pose
        if (this.footHeroJoints.hipL) this.footHeroJoints.hipL.rotation.x *= 0.82;
        if (this.footHeroJoints.hipR) this.footHeroJoints.hipR.rotation.x *= 0.82;
        if (this.footHeroJoints.kneeL) this.footHeroJoints.kneeL.rotation.x *= 0.82;
        if (this.footHeroJoints.kneeR) this.footHeroJoints.kneeR.rotation.x *= 0.82;
        if (this.footHeroJoints.armL) this.footHeroJoints.armL.rotation.x *= 0.82;
        if (this.footHeroJoints.armR) this.footHeroJoints.armR.rotation.x *= 0.82;
        if (this.footHeroJoints.torso) {
          this.footHeroJoints.torso.rotation.x = Math.sin(this.worldTime * 2) * 0.02;
          this.footHeroJoints.torso.position.y = 0.855;
        }
      }
      this.playerHeadlight.visible = false;
      this.bikeLight.intensity = this.opts.weather === 'night' ? 1.8 : 0;
      this.bikeLight.position.set(this.px, this.py + 2.2, this.pz);
    } else {
      // === REAL FIXED-TIMESTEP VEHICLE PHYSICS (MULTI-RAY SUSPENSION, TIRE GRIP, LEAN/ROLL, WHEEL SPIN!) ===
      this.stamina = Math.min(100, this.stamina + dt * 10);
      this.vehicleRig.heading = this.heading;
      const sampleSurface = (sx: number, sz: number, curY: number): { y: number; nx: number; ny: number; nz: number; surface: SurfaceType } => {
        const y = getRoadElevationAt(sx, sz, curY);
        const gh = queryGhatRoadAt(sx, sz, curY);
        let surface: SurfaceType = 'asphalt';
        if (gh.onGhat) surface = 'ghatAsphalt';
        else if (sx > 1190) surface = 'sand';
        else if (!isOnAnyRoad(sx, sz, 2.2)) surface = 'grass';
        return { y, nx: 0, ny: 1, nz: 0, surface };
      };

      const fixedStep = 1 / 60;
      this.fixedPhysAcc = Math.min(this.fixedPhysAcc + dt, 0.08);
      let nextX = this.px;
      let nextZ = this.pz;
      const prevZ = this.pz;
      let targetY = this.py;

      const tIn = this.activeShop || this.cutsceneActive ? 0 : throttle;
      const bIn = this.activeShop || this.cutsceneActive ? 1 : brake;
      const sIn = this.activeShop || this.cutsceneActive ? 0 : steerInput;

      let steps = 0;
      while (this.fixedPhysAcc >= fixedStep && steps < 4) {
        const res = this.vehicleRig.step(
          fixedStep,
          tIn,
          bIn,
          sIn,
          nextX,
          this.py,
          nextZ,
          this.opts.weather === 'rain',
          sampleSurface,
        );
        nextX += res.dx;
        nextZ += res.dz;
        targetY = res.targetY;
        this.slopePitch += (res.slopePitch - this.slopePitch) * Math.min(1, fixedStep * 10);
        this.slopeRoll += (res.slopeRoll - this.slopeRoll) * Math.min(1, fixedStep * 10);
        this.fixedPhysAcc -= fixedStep;
        steps++;
      }

      this.speed = this.vehicleRig.speed;
      this.heading = this.vehicleRig.heading;
      this.steerAngle = this.vehicleRig.steerAngle;
      this.leanAngle = this.vehicleRig.leanAngle;
      this.rollAngle = this.vehicleRig.rollAngle;
      this.pitchAngle = this.vehicleRig.pitchAngle;
      fwdX = Math.sin(this.heading);
      fwdZ = Math.cos(this.heading);

      // Physical level-crossing barrier check! Stop cleanly at closed yellow/black boom gates!
      const curElev = getRoadElevationAt(this.px, this.pz);
      if (curElev < 3.0) {
        const gateHit = this.trainSystem.isBlockedByGate(nextX, nextZ, prevZ);
        if (gateHit.blocked) {
          nextZ = gateHit.clampZ;
          this.vehicleRig.speed = Math.abs(this.vehicleRig.speed) > 0.8 ? this.vehicleRig.speed * 0.2 : 0;
          this.speed = this.vehicleRig.speed;
          this.blockedWarning = `${gateHit.gateName} CLOSED · 25-Coach Express Passing!`;
        }
      }

      // Solid obstacle collision against temple prakaram walls, arches & Ooty station building!
      const vehRad = isPajero ? 1.65 : isAuto ? 1.15 : 0.72;
      const hillCol = resolveHillSolidCollision(nextX, nextZ, this.py, vehRad);
      if (hillCol.hit) {
        nextX = hillCol.x;
        nextZ = hillCol.z;
        this.vehicleRig.speed *= -0.15;
        this.speed = this.vehicleRig.speed;
        this.showNotice('Solid Wall! Follow the ghat road path.', 1.4);
      }

      // Solid city-wide AABB collision against ALL buildings, shops, petrol bunks, parked cars & landmarks!
      const cityCol = this.colliders.resolve(nextX, nextZ, this.py, vehRad, false);
      if (cityCol.hit) {
        nextX = cityCol.x;
        nextZ = cityCol.z;
        if (Math.abs(this.vehicleRig.speed) > 1.8) {
          soundEngine.contact(false, Math.random() < 0.5 ? -1 : 1, cityCol.kind === 'vehicle' ? 3 : 1);
          this.showNotice(
            cityCol.kind === 'vehicle' ? 'Parked Vehicle! Watch out!' : 'Solid Building Wall!',
            1.1,
          );
        }
        this.vehicleRig.speed *= -0.18;
        this.speed = this.vehicleRig.speed;
      }

      // Clamp soft outer world bounds + stay inside flyover & ghat parapet guardrails!
      nextX = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, nextX));
      nextZ = Math.max(WORLD_BOUNDS.minZ, Math.min(WORLD_BOUNDS.maxZ, nextZ));
      const clampedDeck = clampToFlyoverDeck(nextX, nextZ, this.py, isPajero ? 1.55 : isAuto ? 1.25 : 1.0);
      nextX = clampedDeck.x;
      nextZ = clampedDeck.z;

      const moved = Math.hypot(nextX - this.px, nextZ - this.pz);
      this.totalMeters += moved;
      this.px = nextX;
      this.pz = nextZ;
      // Snap instantaneously upward onto uphill ramps/bridges/ghat roads so tires NEVER sink into road!
      if (targetY >= this.py) this.py = targetY;
      else this.py += (targetY - this.py) * Math.min(1, dt * 24);
      // Level pitch/roll cleanly on flat city asphalt so Auto/Bikes sit squarely on their tires!
      const flatRoad = targetY < 0.15 && Math.abs(this.slopePitch) < 0.03;
      const roadLift = isAuto ? 0.11 : isPajero ? 0.06 : 0.045;
      this.vx = this.px;
      this.vz = this.pz;
      this.vy = this.py;
      this.vHeading = this.heading;

      // Apply real slope pitch/roll + chassis suspension bounce + bike lean / auto body roll!
      const rollFactor = this.calmCamera ? 0.15 : 1.0;
      this.playerPivot.position.set(this.px, this.py + roadLift + this.vehicleRig.bodyBounceY, this.pz);
      this.playerPivot.rotation.set(
        flatRoad ? 0 : this.slopePitch,
        this.heading + Math.PI,
        flatRoad ? 0 : this.slopeRoll,
        'YXZ',
      );
      this.playerModel.rotation.set(this.pitchAngle * rollFactor, 0, (-this.leanAngle + this.rollAngle) * rollFactor);

      // Synchronize TRUE wheel spinning, front steering angle & vertical suspension travel!
      this.vehicleRig.syncVisualWheels(this.playerModel);

      // Real headlight activation at sunset, dusk, night, or rain!
      const beamActive =
        this.headlightsOn &&
        (this.timeOfDay === 'night' ||
          this.timeOfDay === 'dusk' ||
          this.timeOfDay === 'sunset' ||
          this.skyWeather === 'rain');
      const isDark = this.timeOfDay === 'night' || this.timeOfDay === 'dusk';
      this.playerHeadlight.visible = false; // replaced by real SpotLight + road headlight pool!
      this.headlightRoadPool.visible = beamActive;
      (this.headlightRoadPool.material as THREE.MeshBasicMaterial).opacity =
        this.timeOfDay === 'night' ? 0.92 : this.timeOfDay === 'dusk' ? 0.72 : 0.42;
      this.headlightSpot.intensity = beamActive ? (isDark ? 16.0 : 6.5) : 0;
      this.headlightSpot.position.set(this.px + fwdX * 1.4, this.py + 1.15, this.pz + fwdZ * 1.4);
      this.headlightTarget.position.set(this.px + fwdX * 22, this.py - 0.6, this.pz + fwdZ * 22);
      this.headlightTarget.updateMatrixWorld();
      this.bikeLight.intensity = beamActive ? (isDark ? 3.8 : 1.5) : 0;
      this.bikeLight.position.set(this.px + fwdX * 4.5, this.py + 1.6, this.pz + fwdZ * 4.5);
    }

    // Detect nearby interactive Tea Shop / Bhelpuri / Bakery / Fuel Bunk / Mechanic!
    let closestShop: OpenWorldShopDef | null = null;
    let closestShopDist = 11.5;
    for (const sh of OPEN_WORLD_SHOPS) {
      const fx = sh.x + Math.sin(sh.rotY) * 4.2;
      const fz = sh.z + Math.cos(sh.rotY) * 4.2;
      const d = Math.hypot(this.px - fx, this.pz - fz);
      const ring = this.shopRings.get(sh.id);
      if (ring) {
        const pulse = 1 + Math.sin(this.worldTime * 4) * 0.08;
        ring.scale.setScalar(d < 11.5 ? pulse * 1.18 : 1.0);
        (ring.material as THREE.MeshBasicMaterial).color.setHex(d < 11.5 ? 0x1ee07c : 0xf6c927);
      }
      if (d < closestShopDist) {
        closestShopDist = d;
        closestShop = sh;
      }
    }
    this.nearbyShop = closestShop;
    if (this.activeShop && !closestShop) {
      this.activeShop = null;
    }

    // Detect Pushpa Raj Garage bay & Villa doorstep proximity
    const dGarage = Math.hypot(this.px - PUSHPA_HOUSE_POS.garageTriggerX, this.pz - PUSHPA_HOUSE_POS.garageTriggerZ);
    const dDoor = Math.hypot(this.px - PUSHPA_HOUSE_POS.doorTriggerX, this.pz - PUSHPA_HOUSE_POS.doorTriggerZ);
    this.nearGarage = dGarage < 14.5;
    this.nearHomeDoor = dDoor < 8.5;
    if (this.garageOpen && !this.nearGarage) this.garageOpen = false;
    if (this.pushpaHouse) {
      const pulse = 1 + Math.sin(this.worldTime * 4) * 0.08;
      this.pushpaHouse.garageRing.scale.setScalar(this.nearGarage ? pulse * 1.15 : 1.0);
      this.pushpaHouse.doorRing.scale.setScalar(this.nearHomeDoor ? pulse * 1.18 : 1.0);
    }

    // Update ocean shimmer
    if (this.oceanMesh) {
      this.oceanMesh.position.y = -0.02 + Math.sin(this.worldTime * 1.4) * 0.12;
    }

    // Update 25-coach Indian Railways Express & all 7 LC gates!
    const trainState = this.trainSystem.update(dt, this.worldTime, this.opts.weather === 'night', this.px, this.pz);
    // Animate Ooty waterfalls, Nilgiri Mountain Railway steam train & drifting mountain mist!
    this.hillSystem.update(dt, this.worldTime);

    // === UPDATE ATMOSPHERE (Rain particles, puddles, stars, lamp glow) & KATTA / STREET LIFE ===
    if (this.shiftMode !== 'free' && !this.shiftEnded) {
      // Advance in-game clock (~18 in-game minutes per real minute = 0.3 hr/min = 0.005 hr/sec)
      this.inGameHour = (this.inGameHour + dt * 0.005) % 24;
      const newTod = hourToTimeOfDay(this.inGameHour);
      if (newTod !== this.timeOfDay) {
        this.timeOfDay = newTod;
        this.syncAtmospherePalette();
      }
      if (this.shiftDurationSec > 0) {
        this.shiftTimeLeftSec = Math.max(0, this.shiftTimeLeftSec - dt);
        if (this.shiftTimeLeftSec <= 0 && !this.activeJob && !this.shareRun) {
          this.shiftEnded = true;
          this.paused = true;
        }
      }
    }
    if (this.atmosphereFX) {
      this.atmosphereFX.update(dt, this.px, this.pz, this.py, this.skyWeather, this.timeOfDay);
    }
    if (this.kattaLife) {
      this.kattaLife.update(dt, this.worldTime, this.inGameHour, this.skyWeather === 'rain', this.px, this.pz);
    }

    // Track Quiet Zones (Hospital / Church) & Katta Hangout proximity
    let qzHit = '';
    for (const qz of QUIET_ZONES) {
      if (Math.hypot(this.px - qz.x, this.pz - qz.z) < qz.radius) {
        qzHit = qz.name;
        break;
      }
    }
    this.quietZoneName = qzHit;
    this.nearKatta = Math.hypot(this.px - KATTA_LOCATION.x, this.pz - KATTA_LOCATION.z) < KATTA_LOCATION.radius;

    // Tamil Nadu Police Checkpoint speed/red-light/wrong-way enforcement
    if (this.worldTime > this.policeWarningUntil) {
      this.policeWarning = '';
    }
    if (!this.onFoot && Math.abs(this.speed) * 3.6 > 56 && this.shiftMode !== 'free') {
      for (const cp of POLICE_CHECKPOINTS) {
        if (Math.hypot(this.px - cp.x, this.pz - cp.z) < 22) {
          if (!this.policeWarned) {
            this.policeWarned = true;
            this.policeWarning = 'WHISTLE! Slow down near Police Chowki!';
            this.policeWarningUntil = this.worldTime + 3.5;
            this.showNotice(`👮 ${this.policeWarning}`, 3.2);
          } else if (this.policeFines === 0 && this.worldTime > this.policeWarningUntil - 0.5) {
            this.policeFines = 50;
            this.policeWarning = 'TN Police Fine: ₹50 (Over-speeding)';
            this.policeWarningUntil = this.worldTime + 4.5;
            this.callbacks.onCashDelta(-50, 0, 0);
            this.showNotice('👮 TN Police ₹50 fine for speeding past chowki!', 4.0);
          }
        }
      }
    }

    // Visited street grid cell tracker (for Notebook Streets %)
    const cellKey = `${Math.floor(this.px / 85)},${Math.floor(this.pz / 85)}`;
    if (cellKey !== this.lastCellKey) {
      this.lastCellKey = cellKey;
      // Auto-unlock landmark Notebook cards on proximity
      if (Math.hypot(this.px + 680, this.pz - 24) < 35) this.unlockCard('p_gandhi');
      if (Math.hypot(this.px + 710, this.pz - 390) < 42) this.unlockCard('p_townhall');
      if (Math.hypot(this.px + 246, this.pz - 374) < 40) this.unlockCard('p_valan');
      if (Math.hypot(this.px + 1020, this.pz + 360) < 55) this.unlockCard('p_marudha');
      if (Math.hypot(this.px - 1038, this.pz + 45) < 60) this.unlockCard('p_central');
      if (Math.hypot(this.px - 1180, this.pz - 185) < 55) this.unlockCard('p_marina');
      if (Math.hypot(this.px - 1222, this.pz - 215) < 45) this.unlockCard('p_lighthouse');
      if (Math.hypot(this.px - 680, this.pz + 165) < 50) this.unlockCard('p_tnagar');
      if (Math.hypot(this.px - 380, this.pz - 22) < 50) this.unlockCard('p_koyam');
      if (Math.abs(this.px) < 120 && Math.abs(this.pz) < 32) this.unlockCard('p_skyway');
    }

    // Share Run drop-off detection (drive within 28m of any remaining passenger stop!)
    if (this.shareRun && this.shareRun.active) {
      let remaining = 0;
      for (const st of this.shareRun.stops) {
        if (st.dropped) continue;
        remaining++;
        if (Math.hypot(this.px - st.x, this.pz - st.z) < 34) {
          st.dropped = true;
          remaining--;
          this.shiftRides += 1;
          this.ridesCompleted += 1;
          this.sessionEarnings += st.fare;
          this.callbacks.onCashDelta(st.fare, 1, 0);
          this.showNotice(`Dropped ${st.passenger} at ${st.destName}! +₹${st.fare}`, 3.2);
        }
      }
      if (remaining === 0) {
        this.shareRun = null;
        if (this.shiftGoal?.id === 'share_run' && !this.shiftGoalDone) {
          this.shiftGoalProgress = 1;
          this.shiftGoalDone = true;
          this.callbacks.onCashDelta(this.shiftGoal.bonus, 0, 0);
          this.sessionEarnings += this.shiftGoal.bonus;
        }
        this.showNotice('All 3 Share passengers dropped! Great run!', 3.8);
      }
    }

    // Trigger occasional mid-ride passenger banter / argument
    if (this.activeJob && this.activeJob.phase === 'toDropoff' && !this.activeArgument && this.totalMeters > this.nextArgAtMeters) {
      this.nextArgAtMeters = this.totalMeters + 420;
      this.activeArgument = RIDER_ARGUMENTS[Math.floor(Math.random() * RIDER_ARGUMENTS.length)];
    }

    if (this.newlyUnlockedCard && this.worldTime > this.cardClearTime) {
      this.newlyUnlockedCard = '';
    }
    if (trainState.hornTrigger) {
      this.playRailHorn();
      this.showNotice('WOO-WOOO! 25-Coach Indian Railways Express approaching!', 3.2);
    }
    if (trainState.bellIntensity > 0.15 && this.worldTime - this.lastBellTime > 0.55) {
      this.lastBellTime = this.worldTime;
      this.playCrossingBell();
    }

    // === UPDATE LIVE TRAFFIC SIGNALS (24s cycle: 10s NS green, 2s amber, 10s EW green, 2s amber) ===
    const sigStateAt = (sig: TrafficSignalNode): 'ns' | 'ew' | 'amber' => {
      const cyc = (this.worldTime + sig.phaseOffset) % 24;
      if (cyc < 10) return 'ns';
      if (cyc < 12) return 'amber';
      if (cyc < 22) return 'ew';
      return 'amber';
    };
    for (const sig of this.trafficSignals) {
      const cyc = (this.worldTime + sig.phaseOffset) % 24;
      const nsG = cyc < 10;
      const nsA = cyc >= 10 && cyc < 12;
      const ewG = cyc >= 12 && cyc < 22;
      const ewA = cyc >= 22;
      sig.nsGreen.color.setHex(nsG ? 0x1ee07c : 0x0c361d);
      sig.nsAmber.color.setHex(nsA ? 0xffb824 : 0x3a2c0c);
      sig.nsRed.color.setHex(!nsG && !nsA ? 0xff2b2b : 0x381010);
      sig.ewGreen.color.setHex(ewG ? 0x1ee07c : 0x0c361d);
      sig.ewAmber.color.setHex(ewA ? 0xffb824 : 0x3a2c0c);
      sig.ewRed.color.setHex(!ewG && !ewA ? 0xff2b2b : 0x381010);
    }

    // === SMART AI TRAFFIC (OBEYS LC GATES, SIGNALS, PLAYER, OTHER VEHICLES & CROSSING PEDS — ZERO TELEPORT TURNS!) ===
    const playerElev = this.py;
    const carVisSq = (this.isMobileDevice ? 220 : 340) ** 2;
    const carLogicSq = (this.isMobileDevice ? 140 : 210) ** 2;
    for (let i = 0; i < this.aiCars.length; i++) {
      const car = this.aiCars[i];
      const cx = car.axis === 'x' ? car.pos : car.coord + car.laneOffset;
      const cz = car.axis === 'x' ? car.coord + car.laneOffset : car.pos;
      const distPlayerSq = (cx - this.px) ** 2 + (cz - this.pz) ** 2;
      car.mesh.visible = distPlayerSq < carVisSq;
      const nearPlayer = distPlayerSq < carLogicSq;
      const cy = nearPlayer ? getRoadElevationAt(cx, cz, car.mesh.position.y) : 0;

      let shouldStop = false;
      let targetSpeed = car.baseSpeed;

      // 1. STRICT railway level crossing gate blocking — NEVER stop or drive onto tracks when train approaches!
      let clearTracksFast = false;
      if (car.axis === 'z') {
        const gates = this.trainSystem.getState().gates;
        for (const g of gates) {
          if (!g.closed && g.armAngle > 1.15) continue;
          if (Math.abs(cx - g.def.x) > g.def.roadWidth * 0.5 + 1.6) continue;
          const northStop = g.def.z - 9.8 - car.length * 0.5 - 2.4;
          const southStop = g.def.z + 7.6 + car.length * 0.5 + 2.4;
          // If car is ALREADY caught inside the tracks when gate closes, speed up to clear immediately!
          if (car.pos > northStop + 1.0 && car.pos < southStop - 1.0) {
            clearTracksFast = true;
            targetSpeed = Math.max(targetSpeed, 18);
            shouldStop = false;
          } else if (car.dir > 0 && car.pos <= northStop + 1.0 && car.pos >= northStop - 22) {
            // Approaching Southbound -> brake & clamp strictly BEFORE North boom barrier!
            shouldStop = true;
            if (car.pos > northStop - 0.5) car.pos = northStop - 0.5;
          } else if (car.dir < 0 && car.pos >= southStop - 1.0 && car.pos <= southStop + 22) {
            // Approaching Northbound -> brake & clamp strictly BEFORE South boom barrier!
            shouldStop = true;
            if (car.pos < southStop + 0.5) car.pos = southStop + 0.5;
          }
          break;
        }
      }

      // 1b. Stop cleanly behind the white stop line when the aligned Traffic Signal is Red/Amber!
      if (nearPlayer && !clearTracksFast && !shouldStop && cy < 1.5) {
        for (const sig of this.trafficSignals) {
          const sameLine = car.axis === 'x' ? Math.abs(car.coord - sig.z) < 2 : Math.abs(car.coord - sig.x) < 2;
          if (!sameLine) continue;
          const sigPos = car.axis === 'x' ? sig.x : sig.z;
          const stopLineDist = (sigPos - car.pos) * car.dir;
          if (stopLineDist > 11.5 && stopLineDist < 22.0) {
            const st = sigStateAt(sig);
            const isGreen = car.axis === 'z' ? st === 'ns' : st === 'ew';
            if (!isGreen) {
              shouldStop = true;
              break;
            }
          }
        }
      }

      // 2. Yield generously to player vehicle/character in SAME elevation (NEVER hit a properly riding player!)
      if (!shouldStop && Math.abs(cy - playerElev) < 2.2) {
        const ahead = car.axis === 'x' ? (this.px - car.pos) * car.dir : (this.pz - car.pos) * car.dir;
        const lat = car.axis === 'x' ? Math.abs(this.pz - cz) : Math.abs(this.px - cx);
        const stopDist = car.length * 0.5 + 7.2;
        if (ahead > -1.0 && ahead < stopDist + 10 && lat < car.halfW + 1.85) {
          if (ahead < stopDist) shouldStop = true;
          else targetSpeed = Math.min(targetSpeed, 2.8);
        }
        // ALWAYS enforce solid collision against ALL moving & stopped AI vehicles (no ghost pass-through!)
        const carHx = car.axis === 'x' ? car.length * 0.5 : car.halfW;
        const carHz = car.axis === 'x' ? car.halfW : car.length * 0.5;
        const pRad = this.onFoot ? 0.45 : isPajero ? 1.25 : isAuto ? 0.92 : 0.62;
        const ox = carHx + pRad - Math.abs(this.px - cx);
        const oz = carHz + pRad - Math.abs(this.pz - cz);
        if (ox > 0 && oz > 0) {
          if (ox < oz) this.px += (this.px >= cx ? 1 : -1) * ox;
          else this.pz += (this.pz >= cz ? 1 : -1) * oz;
          if (!this.onFoot && Math.abs(this.vehicleRig.speed) > 1.8) {
            soundEngine.contact(false, this.px >= cx ? 1 : -1, car.type);
            this.showNotice('Traffic Bump! Watch the lane!', 1.4);
          }
          this.vehicleRig.speed *= 0.28;
          this.speed = this.vehicleRig.speed;
        }
      }

      // 3. Stop cleanly behind any other AI vehicle ahead in the same lane (skip far cars to cut O(N^2) CPU cost!)
      if (nearPlayer && !shouldStop) {
        for (let j = 0; j < this.aiCars.length; j++) {
          if (i === j) continue;
          const o = this.aiCars[j];
          if (o.axis !== car.axis || o.coord !== car.coord || o.dir !== car.dir) continue;
          const ahead = (o.pos - car.pos) * car.dir;
          const minGap = (car.length + o.length) * 0.5 + 5.2;
          if (ahead > 0 && ahead < minGap + 8) {
            if (ahead < minGap) shouldStop = true;
            else targetSpeed = Math.min(targetSpeed, Math.max(0, o.speed));
          }
        }
      }

      // 4. Yield cleanly to crossing pedestrians actively inside the road lane
      if (nearPlayer && !shouldStop && cy < 2.0) {
        for (const p of this.aiPeds) {
          if (p.role !== 'cross' || p.waitAtCurb) continue;
          const ahead = car.axis === 'x' ? (p.root.position.x - car.pos) * car.dir : (p.root.position.z - car.pos) * car.dir;
          const lat = car.axis === 'x' ? Math.abs(p.root.position.z - cz) : Math.abs(p.root.position.x - cx);
          if (ahead > 0 && ahead < car.length * 0.5 + 7.5 && lat < car.halfW + 1.4) {
            shouldStop = true;
            break;
          }
        }
      }

      if (shouldStop) {
        car.speed = Math.max(0, car.speed - 24 * dt);
      } else {
        car.speed += (targetSpeed - car.speed) * Math.min(1, dt * 3.0);
        car.pos += car.dir * car.speed * dt;
      }

      // Continuous real road loop! NEVER teleport vehicles across the map!
      // At the end of any corridor, smoothly turn onto the connecting cross-road (left-hand lane)!
      const validXs = [-1020, -680, -340, 380, 680, 980];
      const validZs = [-680, -360, 0, 360, 680];
      if (car.axis === 'x') {
        const minX = car.coord === -360 ? -1012 : -1012;
        const maxX = 1172;
        if (car.pos > maxX || car.pos < minX) {
          const edgeX = car.pos > maxX ? maxX : minX;
          const newDir: 1 | -1 = car.coord >= 360 ? -1 : car.coord <= -360 ? 1 : (Math.random() < 0.5 ? 1 : -1);
          car.axis = 'z';
          car.pos = car.coord;
          car.coord = edgeX === minX ? -1020 : 1180;
          car.dir = newDir;
          car.laneOffset = car.dir * 3.8;
          car.speed = Math.min(car.speed, 6.5);
        }
      } else {
        const minZ = -672;
        const maxZ = 672;
        if (car.pos > maxZ || car.pos < minZ) {
          const edgeZ = car.pos > maxZ ? 680 : -680;
          // At West edge (x <= -1020) turn East; at East edge (x >= 1180) turn West!
          const newDir: 1 | -1 = car.coord <= -980 ? 1 : car.coord >= 1120 ? -1 : (Math.random() < 0.5 ? 1 : -1);
          car.axis = 'x';
          car.pos = car.coord;
          car.coord = edgeZ;
          car.dir = newDir;
          car.laneOffset = -car.dir * 3.8;
          car.speed = Math.min(car.speed, 6.5);
        } else if (
          Math.abs(car.pos - car.lastTurnPos) > 160 &&
          validZs.some((vz) => Math.abs(car.pos - vz) < 1.8) &&
          validXs.includes(car.coord) &&
          Math.random() < 0.015
        ) {
          // Occasional smooth city intersection turn keeping traffic lively across EVERY street!
          const snapZ = validZs.find((vz) => Math.abs(car.pos - vz) < 1.8)!;
          if (snapZ !== 0 || (car.coord !== -340 && car.coord !== 380)) {
            const newDir: 1 | -1 = car.coord <= -1000 ? 1 : car.coord >= 1160 ? -1 : (Math.random() < 0.5 ? 1 : -1);
            car.lastTurnPos = snapZ;
            car.axis = 'x';
            car.pos = car.coord;
            car.coord = snapZ;
            car.dir = newDir;
            car.laneOffset = -car.dir * (snapZ === 0 ? 4.4 : 3.8);
            car.speed = Math.min(car.speed, 7.0);
          }
        }
      }

      const nx = car.axis === 'x' ? car.pos : car.coord + car.laneOffset;
      const nz = car.axis === 'x' ? car.coord + car.laneOffset : car.pos;
      const ny = getRoadElevationAt(nx, nz, car.mesh.position.y);
      car.mesh.position.set(nx, ny, nz);
      if (car.axis === 'x') car.mesh.rotation.y = car.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      else car.mesh.rotation.y = car.dir > 0 ? Math.PI : 0;
    }

    // === ENDLESS PUSHPA RAJ RIDE APP (RAPIDO) JOB LOOP ===
    if (this.appOnline && !this.activeJob && !this.offeredJob) {
      this.offeredJob = this.createNextRideJob();
    }

    this.pickupBeacon.visible = false;
    this.dropBeacon.visible = false;
    this.routeGuideArrow.visible = false;
    this.passengerVisual.visible = false;

    if (this.activeJob) {
      const target = this.activeJob.phase === 'toPickup' ? this.activeJob.pickup : this.activeJob.dropoff;
      const dist = Math.hypot(this.px - target.x, this.pz - target.z);

      // Keep road-following GPS line fresh when player deviates significantly from start
      if (
        this.activeWaypoints.length < 2 ||
        Math.hypot(this.px - this.lastGpsRebuildX, this.pz - this.lastGpsRebuildZ) > 90
      ) {
        this.rebuildGpsRoute();
      }

      if (this.activeJob.phase === 'toPickup') {
        this.pickupBeacon.visible = true;
        this.pickupBeacon.position.set(target.x, getRoadElevationAt(target.x, target.z), target.z);
        if (dist < 22) {
          this.activeJob = { ...this.activeJob, phase: 'toDropoff' };
          this.rebuildGpsRoute();
          this.showNotice(
            `Picked up ${this.activeJob.passengerName}! Gold GPS set to ${this.activeJob.dropoff.shortName}`,
            4.2,
          );
        }
      } else if (this.activeJob.phase === 'toDropoff') {
        this.dropBeacon.visible = true;
        this.dropBeacon.position.set(target.x, getRoadElevationAt(target.x, target.z), target.z);
        // Show pillion passenger on bikes/scooters!
        if (this.getVehicleClass() === 'bike') this.passengerVisual.visible = true;
        if (dist < 24) {
          const job = this.activeJob;
          const elapsedSec = Math.max(10, this.worldTime - job.startedAt);
          const meterFare = calculateMeterFare(job.distanceMeters, this.inGameHour);
          const fare = Math.max(job.baseFare, meterFare);
          const gwFactor = Math.max(0.2, this.goodwill / 100);
          const monsoonDouble = this.skyWeather === 'rain' ? 2 : 1;
          const tip = Math.round(((elapsedSec < job.distanceMeters / 10 ? fare * 0.25 : fare * 0.12) * gwFactor * monsoonDouble) / 5) * 5;
          const totalEarned = fare + tip;
          this.ridesCompleted++;
          this.shiftRides++;
          this.shiftTips += tip;
          this.sessionEarnings += totalEarned;
          this.opts.cash += totalEarned;
          this.lastPickupId = job.pickup.id;
          this.lastDropoffId = job.dropoff.id;
          this.usedPairs.add(`${job.pickup.id}->${job.dropoff.id}`);
          // Advance shift goal if active
          if (this.shiftGoal && !this.shiftGoalDone) {
            if (this.shiftGoal.id === 'complete_3') this.shiftGoalProgress++;
            else if (this.shiftGoal.id === 'no_horn_2' && !this.rideHornUsed) this.shiftGoalProgress++;
            else if (this.shiftGoal.id === 'clean_drive' && !this.rideCrashed) this.shiftGoalProgress++;
            if (this.shiftGoalProgress >= this.shiftGoal.target) {
              this.shiftGoalDone = true;
              this.opts.cash += this.shiftGoal.bonus;
              this.sessionEarnings += this.shiftGoal.bonus;
              this.callbacks.onCashDelta(this.shiftGoal.bonus, 0, 0);
              this.showNotice(`Shift Goal Complete! +₹${this.shiftGoal.bonus} bonus!`, 4.0);
            }
          }
          this.rideHornUsed = false;
          this.rideCrashed = false;
          this.activeArgument = null;
          this.unlockCard('r_hurry');
          this.rideHistory.unshift({
            id: job.id,
            passengerName: job.passengerName,
            from: job.pickup.shortName,
            to: job.dropoff.shortName,
            distanceKm: job.distanceKm,
            fare,
            tip,
            vehicleLabel: job.vehicleLabel,
            rating: Number(Math.max(3.5, Math.min(5.0, 3.8 + gwFactor * 1.2)).toFixed(1)),
          });
          if (this.rideHistory.length > 20) this.rideHistory.pop();
          this.callbacks.onCashDelta(totalEarned, this.ridesCompleted, job.distanceMeters);
          this.activeJob = null;
          this.clearGpsRoute();
          if (this.shiftMode !== 'free' && this.shiftDurationSec > 0 && this.shiftTimeLeftSec <= 0) {
            this.shiftEnded = true;
            this.paused = true;
            this.emitHud();
          } else {
            // Endless! Offer the next guaranteed-different long-distance Coimbatore ↔ Chennai ride!
            this.offeredJob = this.createNextRideJob();
            this.showNotice(
              `Drop Complete! +₹${totalEarned} (₹${fare} + ₹${tip} tip) · New route to ${this.offeredJob.dropoff.shortName}!`,
              4.8,
            );
          }
        }
      }

      // 3D floating GPS chevron above vehicle pointing along the NEXT road waypoint!
      if (this.activeJob) {
        const nextWp = this.getNextWaypointTarget() ?? target;
        const bear = Math.atan2(nextWp.x - this.px, nextWp.z - this.pz);
        this.routeGuideArrow.visible = true;
        (this.routeGuideArrow.material as THREE.MeshBasicMaterial).color.setHex(
          this.activeJob.phase === 'toPickup' ? 0x1ee07c : 0xf6c927,
        );
        this.routeGuideArrow.position.set(this.px, this.py + 4.1 + Math.sin(this.worldTime * 4) * 0.18, this.pz);
        this.routeGuideArrow.rotation.set(0, bear + Math.PI, 0);
      }
    } else if (this.gpsLine.visible) {
      this.clearGpsRoute();
    }

    // Update sun shadow camera to follow player smoothly
    this.sun.position.set(this.px - 90, this.py + 135, this.pz + 65);
    this.sun.target.position.set(this.px, this.py, this.pz);
    this.sun.target.updateMatrixWorld();

    // Distance-cull distant trees & building blocks every 0.35s for blazing smooth 60 FPS on PC & mobile!
    if (this.worldTime - this.lastCullTime > 0.35) {
      this.lastCullTime = this.worldTime;
      const treeR2 = (this.isMobileDevice ? 165 : 225) ** 2;
      const blkR2 = (this.isMobileDevice ? 380 : 540) ** 2;
      for (const tree of this.cullableTrees) {
        const dx = tree.position.x - this.px;
        const dz = tree.position.z - this.pz;
        tree.visible = dx * dx + dz * dz < treeR2;
      }
      for (const blk of this.cullableBlocks) {
        const dx = blk.position.x - this.px;
        const dz = blk.position.z - this.pz;
        blk.visible = dx * dx + dz * dz < blkR2;
      }
    }

    // Animate idle breathing & subtle gestures on shopkeepers inside every shop!
    for (const sk of this.shopKeeperJoints) {
      sk.phase += dt * 1.4;
      animateHumanPedestrian(sk.joints, sk.phase, 'idle');
    }

    // Update ALL 300 separated AI Pedestrians (spread across Coimbatore & Chennai, curb-waiting at zebra crossings!)
    const visiblePeds: AiPedestrian[] = [];
    for (const p of this.aiPeds) {
      const curX = p.root.position.x;
      const curZ = p.root.position.z;
      const distSq = (curX - this.px) ** 2 + (curZ - this.pz) ** 2;

      // Detect accident / close crash with crossing or walking pedestrians!
      if (!this.onFoot && this.py < 2.0 && p.angerTimer <= 0 && Math.abs(this.speed) > 2.4 && distSq < 2.4 * 2.4) {
        p.angerTimer = 4.2;
        const line = this.speakTamilAnger(p.gender);
        this.showNotice(`${p.gender === 'female' ? '👩' : '👨'} ${line}`, 3.5);
        if (p.speechSprite) p.root.remove(p.speechSprite);
        p.speechSprite = this.makeSpeechSprite(line);
        p.root.add(p.speechSprite);
      }

      if (p.angerTimer > 0) {
        p.angerTimer -= dt;
        const faceAng = Math.atan2(this.px - curX, this.pz - curZ);
        p.root.rotation.y = faceAng;
        p.root.rotation.z = 0;
        p.root.position.y = p.role === 'cross' ? 0.04 : 0.16;
        if (p.joints) animateHumanPedestrian(p.joints, this.worldTime * 4.5, 'angry');
        if (p.angerTimer <= 0) {
          p.root.rotation.z = 0;
          if (p.speechSprite) {
            p.root.remove(p.speechSprite);
            p.speechSprite = null;
          }
        }
        continue;
      }

      const pedVisSq = (this.isMobileDevice ? 74 : 112) ** 2;
      const near = distSq < pedVisSq;
      p.root.visible = near;
      if (!near) continue;
      visiblePeds.push(p);

      if (p.role === 'talk') {
        p.bobPhase += dt * 2.2;
        p.root.rotation.y = p.talkFacing;
        p.root.position.set(p.baseX, 0.16, p.baseZ);
        if (p.joints) animateHumanPedestrian(p.joints, p.bobPhase, 'talk');
        continue;
      }

      // Smart curb-waiting for zebra-crossing pedestrians (never step into oncoming cars or player!)
      if (p.role === 'cross') {
        const atCurb = p.pos <= p.minPos + 0.8 || p.pos >= p.maxPos - 0.8;
        if (atCurb) {
          let danger = false;
          if (this.py < 2.0 && distSq < 18 * 18 && Math.abs(this.speed) > 1.5) danger = true;
          if (!danger) {
            for (const c of this.aiCars) {
              const cdx = c.mesh.position.x - curX;
              const cdz = c.mesh.position.z - curZ;
              if (cdx * cdx + cdz * cdz < 20 * 20 && c.speed > 1.0) {
                danger = true;
                break;
              }
            }
          }
          p.waitAtCurb = danger;
          if (danger) {
            p.bobPhase += dt * 1.4;
            p.root.position.set(curX, 0.12, curZ);
            if (p.joints) animateHumanPedestrian(p.joints, p.bobPhase, 'idle');
            continue;
          }
        } else {
          p.waitAtCurb = false;
        }
      }

      p.pos += p.dir * p.speed * dt;
      if (p.pos > p.maxPos) p.dir = -1;
      if (p.pos < p.minPos) p.dir = 1;
      const px = p.axis === 'x' ? p.pos : p.coord + p.sideOffset;
      const pz = p.axis === 'x' ? p.coord + p.sideOffset : p.pos;
      p.bobPhase += dt * p.speed * 5.2;
      p.root.position.set(px, p.role === 'cross' ? 0.05 : 0.16, pz);
      if (p.joints) animateHumanPedestrian(p.joints, p.bobPhase, 'walk');
      if (p.axis === 'x') p.root.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      else p.root.rotation.y = p.dir > 0 ? 0 : Math.PI;
      if (p.mixer && distSq < 70 * 70) p.mixer.update(dt);
    }

    // Smooth lateral sidewalk lane passing so opposite-direction pedestrians NEVER freeze/deadlock face-to-face!
    for (let i = 0; i < visiblePeds.length; i++) {
      const a = visiblePeds[i];
      if (a.role !== 'walk') continue;
      for (let j = i + 1; j < visiblePeds.length; j++) {
        const b = visiblePeds[j];
        if (b.role !== 'walk' || a.axis !== b.axis || a.coord !== b.coord) continue;
        const d = a.pos - b.pos;
        if (Math.abs(d) < 2.0 && Math.abs(a.sideOffset - b.sideOffset) < 0.72) {
          // Sidestep smoothly around each other on opposite halves of the sidewalk instead of pushing backward!
          const sideSign = a.dir >= b.dir ? 1 : -1;
          const stepAmt = dt * 1.4;
          a.sideOffset += sideSign * stepAmt;
          b.sideOffset -= sideSign * stepAmt;
          // Keep comfortably on the sidewalk band (max ±0.9m drift from base laneJitter)
          const aBase = Math.sign(a.sideOffset || 1) * Math.max(9.6, Math.abs(a.sideOffset));
          const bBase = Math.sign(b.sideOffset || 1) * Math.max(9.6, Math.abs(b.sideOffset));
          a.sideOffset = THREE.MathUtils.clamp(aBase, -12.1, 12.1);
          b.sideOffset = THREE.MathUtils.clamp(bBase, -12.1, 12.1);
        }
      }
    }

    // Keep sky dome centered around player for seamless 360° horizon!
    if (this.skyDome) {
      this.skyDome.position.x = this.px;
      this.skyDome.position.z = this.pz;
    }

    // GTA Vice City style auto-recenter gently when driving forward after 2.2s idle mouse
    if (!this.onFoot && Math.abs(this.speed) > 3.5 && this.worldTime - this.lastMouseMoveTime > 2.2 && !this.mouseDragging) {
      this.camYawTarget *= Math.max(0, 1 - dt * 1.9);
      this.camPitchTarget *= Math.max(0, 1 - dt * 1.9);
    }

    // === CONTINUOUS PUSHPA 2 STORY PROGRESSION & BEACON ===
    this.storyBeacon.visible = false;
    if (this.storyActive && !this.storyCompleted) {
      const ch = PUSHPA_STORY_CHAPTERS[this.storyChapterIdx];
      if (ch) {
        this.storyBeacon.visible = true;
        this.storyBeacon.position.set(ch.targetX, getRoadElevationAt(ch.targetX, ch.targetZ), ch.targetZ);
        if (!this.cutsceneActive) {
          const distStory = Math.hypot(this.px - ch.targetX, this.pz - ch.targetZ);
          if (!this.activeJob) {
            const bear = Math.atan2(ch.targetX - this.px, ch.targetZ - this.pz);
            this.routeGuideArrow.visible = true;
            (this.routeGuideArrow.material as THREE.MeshBasicMaterial).color.setHex(0xe82a2a);
            this.routeGuideArrow.position.set(this.px, this.py + 4.1 + Math.sin(this.worldTime * 4) * 0.18, this.pz);
            this.routeGuideArrow.rotation.set(0, bear + Math.PI, 0);
          }
          if (distStory < ch.radius) {
            this.opts.cash += ch.reward;
            this.sessionEarnings += ch.reward;
            this.callbacks.onCashDelta(ch.reward, 0, 0);
            if (this.storyChapterIdx >= PUSHPA_STORY_CHAPTERS.length - 1) {
              this.storyCompleted = true;
              this.triggerChapterCutscene(FINALE_CUTSCENE_SHOTS, true);
              this.showNotice(`FINALE COMPLETE! +₹${ch.reward} Bonus!`, 5.0);
            } else {
              this.storyChapterIdx++;
              const nextCh = PUSHPA_STORY_CHAPTERS[this.storyChapterIdx];
              this.triggerChapterCutscene(nextCh.shots, false);
              if (nextCh.dispatchTrainOnStart) {
                this.trainDispatched = true;
                this.trainSystem.dispatchNow(-680);
              }
              this.showNotice(`Chapter ${ch.num} Complete (+₹${ch.reward})! → Chapter ${nextCh.num}: ${nextCh.title}`, 4.5);
            }
          }
        }
      }
    }

    // === MULTI-SHOT CINEMATIC CUTSCENE CAMERA OVERRIDE ===
    if (this.cutsceneActive && this.cutsceneShots.length > 0) {
      const shot = this.cutsceneShots[this.cutsceneShotIdx];
      if (shot) {
        this.cutsceneShotT += dt;
        const rawU = Math.max(0, Math.min(1, this.cutsceneShotT / Math.max(0.5, shot.duration)));
        const ease = rawU * rawU * (3 - 2 * rawU);
        this.cam.position.set(
          THREE.MathUtils.lerp(shot.fromPos[0], shot.toPos[0], ease),
          THREE.MathUtils.lerp(shot.fromPos[1], shot.toPos[1], ease),
          THREE.MathUtils.lerp(shot.fromPos[2], shot.toPos[2], ease),
        );
        this.cam.lookAt(
          THREE.MathUtils.lerp(shot.fromLook[0], shot.toLook[0], ease),
          THREE.MathUtils.lerp(shot.fromLook[1], shot.toLook[1], ease),
          THREE.MathUtils.lerp(shot.fromLook[2], shot.toLook[2], ease),
        );
        if (this.cutsceneShotT >= shot.duration) {
          this.cutsceneShotIdx++;
          this.cutsceneShotT = 0;
          if (this.cutsceneShotIdx >= this.cutsceneShots.length) {
            this.skipCutscene();
          }
        }
      }
    } else {
      // Smooth 360° mouse-look orbit angles around player/vehicle
      const orbitLerp = Math.min(1, dt * 10);
      this.camYaw += (this.camYawTarget - this.camYaw) * orbitLerp;
      this.camPitch += (this.camPitchTarget - this.camPitch) * orbitLerp;
      const lookYaw = this.heading + this.camYaw;
      const lookDirX = Math.sin(lookYaw);
      const lookDirZ = Math.cos(lookYaw);

      // Ensure FOV stays at exact Start Ride mode default (55)
      if (Math.abs(this.cam.fov - 55) > 0.05) {
        this.cam.fov = 55;
        this.cam.updateProjectionMatrix();
      }

      // Update camera smoothly — EXACT Start Ride mode chase camera angle & 360° mouse orbit!
      const isPaj = this.opts.bike === 'pajero';
      if (this.camMode === 'top') {
        this.playerModel.visible = true;
        this._camTarget.set(this.px, this.py + 72, this.pz + 28);
        this._lookTarget.set(this.px, this.py, this.pz);
      } else if (this.onFoot) {
        this.playerModel.visible = true;
        const dist = 4.6;
        const h = 2.15 + this.camPitch * 2.4;
        this._camTarget.set(this.px - lookDirX * dist, Math.max(this.py + 0.85, this.py + h), this.pz - lookDirZ * dist);
        this._lookTarget.set(this.px + lookDirX * 3.5, this.py + 1.25 - this.camPitch * 0.6, this.pz + lookDirZ * 3.5);
      } else if (this.camMode === 'helmet') {
        // Hide exterior shell in first-person so the crisp CockpitGlassOverlay is NEVER clipped by roof/hood meshes!
        // Keep view firmly locked forward down the windshield (only gentle drag-peek via clamped camYaw/camPitch).
        this.playerModel.visible = false;
        if (!this.mouseDragging) {
          this.camYawTarget *= Math.max(0, 1 - dt * 10);
          this.camPitchTarget *= Math.max(0, 1 - dt * 10);
        }
        const safeYaw = this.heading + Math.max(-0.42, Math.min(0.42, this.camYaw));
        const safePitch = Math.max(-0.08, Math.min(0.16, this.camPitch));
        const fpX = Math.sin(safeYaw);
        const fpZ = Math.cos(safeYaw);
        this._camTarget.set(this.px + fwdX * 0.65, this.py + (isPaj ? 1.62 : isAuto ? 1.54 : 1.58), this.pz + fwdZ * 0.65);
        this._lookTarget.set(this.px + fpX * 26, this.py + 1.38 - safePitch * 3.0, this.pz + fpZ * 26);
      } else if (this.camMode === 'close') {
        this.playerModel.visible = true;
        const dist = isPaj ? 5.2 : isAuto ? 4.2 : 3.45;
        const h = (isPaj ? 2.6 : isAuto ? 2.2 : 1.9) + this.camPitch * 2.6;
        this._camTarget.set(this.px - lookDirX * dist, Math.max(this.py + 0.8, this.py + h), this.pz - lookDirZ * dist);
        this._lookTarget.set(this.px + lookDirX * 7, this.py + 0.55 - this.camPitch * 0.8, this.pz + lookDirZ * 7);
      } else {
        this.playerModel.visible = true;
        // Exact Start Ride mode chase framing (FOV=55, back=4.01, h=2.23, lookAhead=7m!) + 360° mouse look!
        const dist = 4.01 + (isPaj ? 1.75 : isAuto ? 0.72 : 0);
        const h = 2.23 + (isPaj ? 0.72 : isAuto ? 0.38 : 0) + this.camPitch * 2.8;
        this._camTarget.set(this.px - lookDirX * dist, Math.max(this.py + 0.9, this.py + h), this.pz - lookDirZ * dist);
        this._lookTarget.set(
          this.px + lookDirX * 7,
          this.py + (isPaj ? 0.65 : isAuto ? 0.48 : 0.25) - this.camPitch * 0.7,
          this.pz + lookDirZ * 7,
        );
      }
      this.cam.position.lerp(this._camTarget, this.camMode === 'helmet' ? 0.65 : Math.min(1, dt * 10));
      this.cam.lookAt(this._lookTarget);
    }

    // Subtle live engine + train rumble sound sync
    if (!this.opts.muted) {
      const spdAbs = Math.abs(this.speed);
      const rpm = this.onFoot ? 1100 : this.vehicleRig.rpm;
      const nearTrain =
        trainState.trainActive && Math.abs(this.pz - RAILWAY_Z) < 120
          ? Math.max(0, 1 - Math.abs(this.pz - RAILWAY_Z) / 120) *
            (this.px >= trainState.trainTailX - 60 && this.px <= trainState.trainFrontX + 60 ? 1 : 0.25)
          : 0;
      soundEngine.update(
        dt,
        spdAbs,
        rpm,
        throttle > 0,
        nearTrain,
        this.opts.bike,
        0,
        this.opts.weather,
        0,
        this.opts.weather === 'rain' ? 1 : 0,
        false,
      );
    }

    if (this.worldTime - this.lastHudEmit > 0.1) {
      this.lastHudEmit = this.worldTime;
      this.emitHud(trainState);
    }
  }

  private emitHud(trainInput?: ReturnType<TrainSystem['update']>): void {
    const train = trainInput ?? {
      ...this.trainSystem.getState(),
      nearestGateClosed: false,
      nearestGateDist: 999,
      nearestGateName: '',
      trainFrontX: this.trainSystem.getState().frontX,
      trainTailX: this.trainSystem.getState().tailX,
      trainActive: this.trainSystem.getState().active,
    };

    const distObj = getNearestDistrict(this.px, this.pz);
    let jobDist = 0;
    let jobBearingRel = 0;
    if (this.activeJob) {
      const tg = this.activeJob.phase === 'toPickup' ? this.activeJob.pickup : this.activeJob.dropoff;
      jobDist = Math.round(Math.hypot(tg.x - this.px, tg.z - this.pz));
      const nextWp = this.getNextWaypointTarget() ?? tg;
      const worldBear = Math.atan2(nextWp.x - this.px, nextWp.z - this.pz);
      let rel = worldBear - this.heading;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      jobBearingRel = rel;
    }

    const gear = this.onFoot ? 0 : this.vehicleRig.gear;

    this.callbacks.onSnapshot({
      speedKmh: Math.round(Math.abs(this.speed) * 3.6),
      gear,
      steerAngle: this.steerAngle,
      x: Math.round(this.px),
      z: Math.round(this.pz),
      y: Math.round(this.py * 10) / 10,
      heading: this.heading,
      district: distObj.shortName.toUpperCase(),
      districtTamil: distObj.tamil ?? '',
      zone: this.px < -240 ? 'coimbatore' : this.px > 260 ? 'chennai' : 'bridge',
      bike: this.opts.bike,
      paint: this.opts.paint,
      outfit: this.opts.outfit,
      weather: this.opts.weather,
      camMode: this.camMode,
      headlights: this.headlightsOn,
      appOnline: this.appOnline,
      activeJob: this.activeJob,
      offeredJob: this.offeredJob,
      jobDistMeters: jobDist,
      jobBearingRel,
      waypoints: this.activeWaypoints,
      mouseLookUsed: this.mouseLookUsed,
      trainDispatched: this.trainDispatched,
      shopOpened: this.shopOpened,
      ridesCompleted: this.ridesCompleted,
      sessionEarnings: this.sessionEarnings,
      totalCash: this.opts.cash,
      totalKm: Math.round((this.totalMeters / 1000) * 100) / 100,
      driverRating: this.driverRating,
      rideHistory: this.rideHistory,
      trainFrontX: train.trainFrontX,
      trainTailX: train.trainTailX,
      trainActive: train.trainActive,
      nearestGateClosed: train.nearestGateClosed,
      nearestGateDist: Math.round(train.nearestGateDist),
      nearestGateName: train.nearestGateName,
      gates: train.gates,
      notice: this.worldTime < this.noticeUntil ? this.notice : '',
      passengerOnboard: Boolean(this.activeJob && this.activeJob.phase === 'toDropoff'),
      blockedWarning: this.blockedWarning,
      isOnFlyover: this.py > 1.8,
      onFoot: this.onFoot,
      isRunning: this.onFoot && (this.runHeld || this.keys.wheelie || false) && Math.abs(this.speed) > 5,
      stamina: Math.round(this.stamina),
      mood: Math.round(this.mood),
      canEnterVehicle: this.onFoot && Math.hypot(this.px - this.vx, this.pz - this.vz) <= 7.5,
      distToVehicle: Math.round(Math.hypot(this.px - this.vx, this.pz - this.vz)),
      nearbyShop: this.nearbyShop,
      activeShop: this.activeShop,
      nearGarage: this.nearGarage,
      garageOpen: this.garageOpen,
      nearHomeDoor: this.nearHomeDoor,
      storyActive: this.storyActive,
      storyCompleted: this.storyCompleted,
      storyChapterNum: this.storyActive ? (PUSHPA_STORY_CHAPTERS[this.storyChapterIdx]?.num ?? 1) : 0,
      storyTotalChapters: PUSHPA_STORY_CHAPTERS.length,
      storyTitle: this.storyActive ? (PUSHPA_STORY_CHAPTERS[this.storyChapterIdx]?.title ?? '') : '',
      storyTamilTitle: this.storyActive ? (PUSHPA_STORY_CHAPTERS[this.storyChapterIdx]?.tamilTitle ?? '') : '',
      storyObjective: this.storyActive ? (PUSHPA_STORY_CHAPTERS[this.storyChapterIdx]?.objective ?? '') : '',
      storyReward: this.storyActive ? (PUSHPA_STORY_CHAPTERS[this.storyChapterIdx]?.reward ?? 0) : 0,
      storyDistMeters:
        this.storyActive && PUSHPA_STORY_CHAPTERS[this.storyChapterIdx]
          ? Math.round(
              Math.hypot(
                this.px - PUSHPA_STORY_CHAPTERS[this.storyChapterIdx].targetX,
                this.pz - PUSHPA_STORY_CHAPTERS[this.storyChapterIdx].targetZ,
              ),
            )
          : 0,
      storyTargetX: this.storyActive ? (PUSHPA_STORY_CHAPTERS[this.storyChapterIdx]?.targetX ?? 0) : 0,
      storyTargetZ: this.storyActive ? (PUSHPA_STORY_CHAPTERS[this.storyChapterIdx]?.targetZ ?? 0) : 0,
      cutsceneActive: this.cutsceneActive,
      cutsceneSpeaker: this.cutsceneActive ? (this.cutsceneShots[this.cutsceneShotIdx]?.speaker ?? '') : '',
      cutsceneTamil: this.cutsceneActive ? (this.cutsceneShots[this.cutsceneShotIdx]?.tamil ?? '') : '',
      cutsceneSubtitle: this.cutsceneActive ? (this.cutsceneShots[this.cutsceneShotIdx]?.subtitle ?? '') : '',
      cutsceneProgress:
        this.cutsceneActive && this.cutsceneShots.length > 0
          ? Math.min(
              1,
              (this.cutsceneShotIdx +
                this.cutsceneShotT / Math.max(0.5, this.cutsceneShots[this.cutsceneShotIdx]?.duration ?? 1)) /
                this.cutsceneShots.length,
            )
          : 0,
      cutsceneIsFinale: this.cutsceneIsFinale,
      shiftMode: this.shiftMode,
      inGameHour: this.inGameHour,
      timeOfDay: this.timeOfDay,
      skyWeather: this.skyWeather,
      shiftTimeLeftSec: Math.round(this.shiftTimeLeftSec),
      shiftDurationSec: this.shiftDurationSec,
      shiftGoalLabel: this.shiftGoal?.label ?? '',
      shiftGoalProgress: this.shiftGoalProgress,
      shiftGoalTarget: this.shiftGoal?.target ?? 0,
      shiftGoalDone: this.shiftGoalDone,
      shiftEnded: this.shiftEnded,
      shiftRides: this.shiftRides,
      shiftTips: this.shiftTips,
      shiftRent: this.shiftMode === 'free' || this.ownAuto ? 0 : SHIFT_RENT_INR,
      shiftFuel: Math.round(Math.max(0, this.totalMeters / 1000 - this.shiftKmStart) * FUEL_COST_PER_KM),
      shiftHornCount: this.shiftHornCount,
      goodwill: Math.round(this.goodwill),
      quietZoneName: this.quietZoneName,
      policeWarning: this.policeWarning,
      policeFines: this.policeFines,
      nearKatta: this.nearKatta,
      shareRun: this.shareRun ? { ...this.shareRun, stops: this.shareRun.stops.map((s) => ({ ...s })) } : null,
      activeArgument: this.activeArgument,
      newlyUnlockedCard: this.newlyUnlockedCard,
      visitedCell: this.lastCellKey,
      hoodColorId: this.hoodColorId,
      garlandId: this.garlandId,
      mottoId: this.mottoId,
      calmCamera: this.calmCamera,
    });
  }

  private render(): void {
    if (this.composer && this.bokehPass) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cam);
    }
  }
}

export { TOTAL_TRAIN_LENGTH, LEVEL_CROSSINGS, LANDMARKS };
