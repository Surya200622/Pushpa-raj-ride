import * as THREE from 'three';
import {
  PartBatch,
  buildBike,
  buildPedestrian,
  buildVehicle,
  canvasTexture,
  signTexture,
} from './models';
import {
  buildBougainvilleaBush,
  buildMunicipalTree,
  buildParkedScooterGroup,
  getGandhipuramAssets,
  makeBusCornerSign,
  makeClothesStall,
  makeCornShop,
  makeDetailedCornerShopBlock,
  makeFastFoodStall,
  makeFestoonLights,
  makeGatedApartmentBuilding,
  makeHorizontalCurbTex,
  makePaniPuriStall,
  makeVegSpiceStall,
  spawnSidewalkStroller,
  updateSmartPedestrians,
  type SmartPedActor,
} from './gandhipuram';
import {
  COIMBATORE_DISTRICTS,
  FLYOVER_DEFS,
  UNIFIED_EW_ROADS,
  UNIFIED_LANDMARKS,
  UNIFIED_NS_ROADS,
  UNIFIED_PIT_STOPS,
  buildCoimbatoreDistrictLandmarks,
  evalFloatingBridgeHeight,
  evalFlyoverDeck,
  getDistrictAt,
  type DistrictAnimHandle,
  type DistrictId,
  type UnifiedPitStopDef,
  type UnifiedRoadAxis,
} from './coimbatoreDistricts';
import {
  GANDHIPURAM_LEVEL_CROSSINGS,
  GANDHIPURAM_RAILWAY_Z,
  createGandhipuramTrainSystem,
  type GandhipuramTrainSystem,
} from './gandhipuramTrain';
import { VEHICLE_DIM } from './sim';
import {
  applyCityRoadShader,
  createContactShadowTex,
  createGlowSpriteTex,
  createSkyEnvMap,
  drawRealisticSkyDome,
  type CityRoadUniforms,
} from './realism';
import { soundEngine } from './sound';
import { getTexturePack } from './textures';
import type { BikeCC, GameOptions, InputKeys, QualityMode } from './types';
import type { ShiftModeKind, ShiftWeather } from '../components/ShiftModeModal';

export { COIMBATORE_DISTRICTS, getDistrictAt, type DistrictId };

const PI = Math.PI;

export type CityRoadAxis = UnifiedRoadAxis;
export type CityPitStopDef = UnifiedPitStopDef;

export const CITY_NS_ROADS = UNIFIED_NS_ROADS;
export const CITY_EW_ROADS = UNIFIED_EW_ROADS;
export const CITY_LANDMARKS = UNIFIED_LANDMARKS;
export const CITY_PIT_STOPS = UNIFIED_PIT_STOPS;

export type RidePhase = 'pickup' | 'boarding' | 'dropoff' | 'alighting' | 'paying';

export type CityPitMenuKind = 'none' | 'petrol' | 'coffee';

interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CityPayoutInfo {
  fare: number;
  tip: number;
  destName: string;
  isVip: boolean;
  streak: number;
  happy: boolean;
}

export interface ShiftContractStatus {
  id: 'rides' | 'vip' | 'districts';
  label: string;
  progress: number;
  goal: number;
  reward: number;
  done: boolean;
}

export interface GandhipuramCitySnapshot {
  speedKmh: number;
  gear: number;
  streetName: string;
  streetTamil: string;
  districtId: DistrictId;
  districtName: string;
  districtTamil: string;
  districtColor: string;
  surgeDistrictId: DistrictId;
  surgeDistrictName: string;
  surgeBonusActive: boolean;
  visitedCount: number;
  totalLandmarks: number;
  contracts: ShiftContractStatus[];
  landmarkToast: { name: string; tamil: string; bonus: number } | null;
  x: number;
  z: number;
  yaw: number;
  weather: ShiftWeather;
  shiftMode: ShiftModeKind;
  shiftTimeLeft: number | null;
  shiftEnded: boolean;
  shiftCash: number;
  ridesDone: number;
  vipDrops: number;
  pitStopsUsed: number;
  streak: number;
  bestStreak: number;
  bestSingleFare: number;
  isVip: boolean;
  patience: number; // 0..100
  fuel: number; // 0..100
  damage: number; // 0..100
  pitMenu: CityPitMenuKind;
  nearestPitName: string;
  nearestPitKind: 'petrol' | 'coffee';
  nearestPitDist: number;
  paxBanner: string;
  paxBannerTamil: string;
  ridePhase: RidePhase;
  targetName: string;
  targetTamil: string;
  targetX: number;
  targetZ: number;
  targetDist: number;
  gpsPath: Array<{ x: number; z: number }>;
  fareMeter: number;
  lastPayout: CityPayoutInfo | null;
  trainActive: boolean;
  trainFrontX: number;
  trainTailX: number;
  nearestGateClosed: boolean;
  nearestGateName: string;
  nearestGateDist: number;
  turnHint: string;
  trafficDots: Array<{ x: number; z: number }>;
  hornReady: boolean;
}

interface TrafficAgent {
  mesh: THREE.Group;
  type: number;
  axis: 'NS' | 'EW';
  roadIdx: number;
  dir: 1 | -1; // +1 = +X or +Z; -1 = -X or -Z
  x: number;
  z: number;
  yaw: number;
  speed: number;
  maxSpeed: number;
  lastTurnKey: string;
}

export class GandhipuramCityEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private cam: THREE.PerspectiveCamera;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private sky: THREE.Mesh;
  private opts: GameOptions;
  private keys: InputKeys;
  private onSnapshot: (snap: GandhipuramCitySnapshot) => void;

  private player: THREE.Group;
  private playerX = -5.5;
  private playerY = 0;
  private playerZ = 42;
  private playerYaw = 0; // 0 = facing -Z (North)
  private playerPitch = 0;
  private onFlyoverId: 'gandhipuram' | 'avinashi' | null = null;
  private playerSpeed = 0; // + forward, - reverse
  private steerAngle = 0;
  private leanAngle = 0;
  private helmetCam = false;
  private hornCooldown = 0;
  private weather: ShiftWeather;
  private shiftMode: ShiftModeKind;
  private shiftTimeLeft: number | null;
  private onEarnCash?: (amount: number) => void;
  private skyTextures: Record<ShiftWeather, THREE.CanvasTexture>;

  // Real-world continuous passenger ride state & 3D animation objects
  private ridePhase: RidePhase = 'pickup';
  private rideTimer = 0;
  private shiftCash = 0;
  private ridesDone = 0;
  private vipDrops = 0;
  private pitStopsUsed = 0;
  private streak = 0;
  private bestStreak = 0;
  private bestSingleFare = 0;
  private shiftEnded = false;
  private shiftEndFired = false;
  private isVip = false;
  private patience = 100;
  private patienceDrainRate = 1.6;
  private fuel = 100;
  private damage = 0;
  private lowFuelWarned = false;
  private impactCooldown = 0;
  private pitMenu: CityPitMenuKind = 'none';
  private pitMenuCooldown = 0;
  private pitRings: THREE.Mesh[] = [];
  private paxBanner = '';
  private paxBannerTamil = '';
  private paxBannerTimer = 0;
  private fareMeter = 0;
  private rideDistance = 0;
  private lastPayout: CityPayoutInfo | null = null;
  private pickupLmIdx = 0;
  private dropoffLmIdx = 1;
  private startLmIdx = 0;
  private onShiftEnd?: (summary: {
    shiftCash: number;
    ridesDone: number;
    bestStreak: number;
    bestSingleFare: number;
    vipDrops: number;
    pitStopsUsed: number;
  }) => void;
  private onPitStopUsed?: () => void;
  private onVisitLandmark?: (id: string) => void;
  private onContractComplete?: () => void;
  private districtAnim: DistrictAnimHandle | null = null;
  private visitedLandmarks: Set<string>;
  private districtsVisitedThisShift = new Set<DistrictId>();
  private surgeIdx = 0;
  private surgeTimer = 180;
  private landmarkToast: { name: string; tamil: string; bonus: number } | null = null;
  private landmarkToastTimer = 0;
  private contracts: ShiftContractStatus[] = [
    { id: 'rides', label: 'Complete 3 rides', progress: 0, goal: 3, reward: 150, done: false },
    { id: 'vip', label: 'Finish 1 VIP rush', progress: 0, goal: 1, reward: 175, done: false },
    { id: 'districts', label: 'Explore 3 districts', progress: 0, goal: 3, reward: 120, done: false },
  ];
  private paxGroup: THREE.Group;
  private paxSeatedGroup!: THREE.Group;
  private paxStartPos = new THREE.Vector3();
  private beaconRing: THREE.Mesh;
  private beaconPillar: THREE.Mesh;
  private moneyFxGroup: THREE.Group;
  private moneyNoteMesh: THREE.Mesh;
  private gpsArrowPool: THREE.Mesh[] = [];
  private gpsArrowPickupMat: THREE.MeshBasicMaterial;
  private gpsArrowDropMat: THREE.MeshBasicMaterial;
  private gpsPathCache: Array<{ x: number; z: number }> = [];
  private paxCurbTarget = new THREE.Vector3();

  private train: GandhipuramTrainSystem;
  private signals: Array<{
    x: number;
    z: number;
    halfW: number;
    halfD: number;
    offset: number;
    ns: { red: THREE.Mesh; amber: THREE.Mesh; green: THREE.Mesh; backR: THREE.Mesh; backA: THREE.Mesh; backG: THREE.Mesh };
    ew: { red: THREE.Mesh; amber: THREE.Mesh; green: THREE.Mesh; backR: THREE.Mesh; backA: THREE.Mesh; backG: THREE.Mesh };
  }> = [];
  private sigOffRed = new THREE.MeshBasicMaterial({ color: 0x331212 });
  private sigOffAmber = new THREE.MeshBasicMaterial({ color: 0x33260e });
  private sigOffGreen = new THREE.MeshBasicMaterial({ color: 0x0e2d1a });
  private sigOnRed = new THREE.MeshBasicMaterial({ color: 0xff2b22 });
  private sigOnAmber = new THREE.MeshBasicMaterial({ color: 0xffbe18 });
  private sigOnGreen = new THREE.MeshBasicMaterial({ color: 0x1cf276 });
  private colliders: BoxCollider[] = [];
  private smartPeds: SmartPedActor[] = [];
  private smoke: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  private traffic: TrafficAgent[] = [];
  private rainPoints: THREE.Points;

  private rafId = 0;
  private lastTs = 0;
  private worldTime = 0;
  private lastSnapTs = 0;
  private lastMapTs = 0;
  private forceSnap = true;
  private pedFrame = 0;
  private disposed = false;
  private paused = false;

  // Performance & quality scaling state
  private isSoftwareGl = false;
  private isMobile = false;
  private lightQuality = false;
  private dynScale = 1.0;
  private emaFrameMs = 16.7;
  private lastScaleAdjustTs = 0;
  private lastRatio = 0;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapCtx: CanvasRenderingContext2D | null = null;
  private lastTrainInfo = {
    trainActive: false,
    trainFrontX: -220,
    trainTailX: -775,
    nearestGateClosed: false,
    nearestGateName: '',
    nearestGateDist: 999,
  };

  // Shared & cached materials/textures (prevents cloning textures & compiling extra shaders!)
  private grassMat: THREE.MeshStandardMaterial;
  private asphaltMat: THREE.MeshStandardMaterial;
  private sidewalkMat: THREE.MeshStandardMaterial;
  private curbBaseTex: THREE.CanvasTexture;
  private curbMat: THREE.MeshStandardMaterial;
  private curbTopMat: THREE.MeshStandardMaterial;
  private capTopMat: THREE.MeshStandardMaterial;
  private lampMat: THREE.MeshBasicMaterial;
  private poleMat: THREE.MeshStandardMaterial;
  private curbMatCache = new Map<number, THREE.MeshStandardMaterial>();
  private roadMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private turfMatCache = new Map<number, THREE.MeshStandardMaterial>();
  private slabMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private zebraMat: THREE.MeshBasicMaterial;
  private dashWhiteMat: THREE.MeshBasicMaterial;
  private yellowArrowMat: THREE.MeshBasicMaterial;
  private lampTransforms: Array<{ x: number; z: number }> = [];
  private headSpot: THREE.SpotLight;
  private headTarget = new THREE.Object3D();

  // Realism assets owned by this engine instance (disposed cleanly on unmount)
  private envMaps!: Record<ShiftWeather, THREE.Texture>;
  private roadUniforms: CityRoadUniforms = {
    uWet: { value: 0 },
    uNight: { value: 0 },
    uHead: { value: new THREE.Vector3() },
    uForward: { value: new THREE.Vector2(0, -1) },
    uSkyReflect: { value: new THREE.Color(0x6d7f92) },
  };
  private groundTex!: THREE.CanvasTexture;
  private groundMat!: THREE.MeshStandardMaterial;
  private contactShadowGeo = new THREE.PlaneGeometry(1, 1);
  private contactShadowTex!: THREE.CanvasTexture;
  private contactShadowMat!: THREE.MeshBasicMaterial;
  private glowTex!: THREE.CanvasTexture;
  private glowWarmMat!: THREE.SpriteMaterial;
  private glowHeadMat!: THREE.SpriteMaterial;
  private glowRedMat!: THREE.SpriteMaterial;
  private glowSprites: THREE.Sprite[] = [];
  private sharedAsphaltNormal!: THREE.CanvasTexture;
  private sharedAsphaltRoughness!: THREE.CanvasTexture;
  private sharedSidewalkNormal!: THREE.CanvasTexture;

  // Cached object refs & zero-GC scratch temps
  private _eyeTmp = new THREE.Vector3();
  private _lookTmp = new THREE.Vector3();
  private _camDesiredTmp = new THREE.Vector3();
  private _gatesClosedBuf: boolean[] = [];
  private _trafficDotsBuf: Array<{ x: number; z: number }> = [];
  private _sigLastState: Array<{ ns: string; ew: string }> = [];
  private _sigFrameState: Array<{ ns: 'red' | 'amber' | 'green'; ew: 'red' | 'amber' | 'green' }> = [];
  private _riderHead: THREE.Object3D | null = null;
  private _riderTorso: THREE.Object3D | null = null;
  private _paxBones: {
    torso: THREE.Object3D | null;
    head: THREE.Object3D | null;
    shL: THREE.Object3D | null;
    shR: THREE.Object3D | null;
    elR: THREE.Object3D | null;
    hipL: THREE.Object3D | null;
    hipR: THREE.Object3D | null;
    kneeL: THREE.Object3D | null;
    kneeR: THREE.Object3D | null;
  } = { torso: null, head: null, shL: null, shR: null, elR: null, hipL: null, hipR: null, kneeL: null, kneeR: null };
  private gpsLastX = Infinity;
  private gpsLastZ = Infinity;
  private gpsLastPhase = '';
  private gpsLastTargetIdx = -1;
  private streetCacheName = 'Gandhipuram Main Blvd';
  private streetCacheTamil = 'காந்திபுரம் முதன்மை சாலை';
  private streetCacheTurn = '';

  constructor(
    container: HTMLElement,
    opts: GameOptions,
    keys: InputKeys,
    landmarkStart: string | undefined,
    shiftMode: ShiftModeKind,
    initialWeather: ShiftWeather,
    onSnapshot: (snap: GandhipuramCitySnapshot) => void,
    onEarnCash?: (amount: number) => void,
    onShiftEnd?: (summary: {
      shiftCash: number;
      ridesDone: number;
      bestStreak: number;
      bestSingleFare: number;
      vipDrops: number;
      pitStopsUsed: number;
    }) => void,
    onPitStopUsed?: () => void,
    onVisitLandmark?: (id: string) => void,
    onContractComplete?: () => void,
  ) {
    this.container = container;
    this.opts = opts;
    this.keys = keys;
    this.onSnapshot = onSnapshot;
    this.onEarnCash = onEarnCash;
    this.onShiftEnd = onShiftEnd;
    this.onPitStopUsed = onPitStopUsed;
    this.onVisitLandmark = onVisitLandmark;
    this.onContractComplete = onContractComplete;
    this.visitedLandmarks = new Set(opts.shiftStats.visitedLandmarks || []);
    this.shiftMode = shiftMode;
    this.shiftTimeLeft = shiftMode === 'free' ? null : 600;
    this.weather = initialWeather;
    this.surgeIdx = Math.floor(Date.now() / 180000) % COIMBATORE_DISTRICTS.length;
    // Default to first-person cockpit view for Auto-Rickshaw
    this.helmetCam = opts.bike === 'auto' ? true : opts.view === 'helmet';

    this.isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      window.matchMedia('(pointer: coarse)').matches ||
      Math.min(window.innerWidth, window.innerHeight) < 620;

    const resolvedStart = landmarkStart === 'busstand' ? 'gandhipuram' : landmarkStart;
    const startLmIdx = Math.max(0, CITY_LANDMARKS.findIndex((l) => l.id === resolvedStart));
    this.startLmIdx = startLmIdx;
    const startLm = CITY_LANDMARKS[startLmIdx] ?? CITY_LANDMARKS[0];
    this.playerX = startLm.x;
    this.playerZ = startLm.z;
    this.playerYaw = startLm.yaw;
    this.districtsVisitedThisShift.add(startLm.district);
    this.visitedLandmarks.add(startLm.id);
    this.pickupLmIdx = (startLmIdx + 1) % CITY_LANDMARKS.length;
    this.dropoffLmIdx = (startLmIdx + 2) % CITY_LANDMARKS.length;

    const initLow = opts.quality === 'low';
    this.renderer = new THREE.WebGLRenderer({
      antialias: !initLow && !this.isMobile,
      powerPreference: 'high-performance',
      stencil: false,
    });
    const gl = this.renderer.getContext();
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    this.isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa OffScreen/i.test(rendererStr);
    this.lightQuality = this.isSoftwareGl || initLow || (opts.quality === 'auto' && this.isMobile);

    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9b797a);
    this.scene.fog = new THREE.FogExp2(0xa88278, 0.0048);

    this.cam = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      360,
    );

    this.hemi = new THREE.HemisphereLight(0xffdfd0, 0x5c5048, 1.32);
    this.sun = new THREE.DirectionalLight(0xffc996, 1.58);
    this.sun.position.set(110, 140, 80);
    const shadowSize = opts.quality === 'high' && !this.isMobile ? 1024 : 512;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    this.sun.shadow.camera.near = 25;
    this.sun.shadow.camera.far = 260;
    const d = 56;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.applyQualitySettings();

    // Sky-matched PMREM environment maps so chrome, paint, glass & wet asphalt reflect real sky light!
    this.envMaps = {
      morning: createSkyEnvMap(this.renderer, 'morning'),
      evening: createSkyEnvMap(this.renderer, 'evening'),
      monsoon: createSkyEnvMap(this.renderer, 'monsoon'),
      night: createSkyEnvMap(this.renderer, 'night'),
    };
    this.scene.environment = this.envMaps[this.weather];

    this.skyTextures = {
      morning: this.makeSkyDomeTex('morning'),
      evening: this.makeSkyDomeTex('evening'),
      night: this.makeSkyDomeTex('night'),
      monsoon: this.makeSkyDomeTex('monsoon'),
    };
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(330, 24, 16),
      new THREE.MeshBasicMaterial({ map: this.skyTextures[this.weather], side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.scene.add(this.sky);

    // Grounded soft contact shadows & pooled additive lamp/headlight glow sprites
    this.contactShadowTex = createContactShadowTex();
    this.contactShadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.glowTex = createGlowSpriteTex();
    this.glowWarmMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffc86b,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.85,
    });
    this.glowHeadMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffeec0,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.85,
    });
    this.glowRedMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xff3b20,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.8,
    });
    const maxGlows = this.isMobile || this.isSoftwareGl ? 18 : 26;
    for (let i = 0; i < maxGlows; i++) {
      const sp = new THREE.Sprite(this.glowWarmMat);
      sp.visible = false;
      this.scene.add(sp);
      this.glowSprites.push(sp);
    }

    // Shared materials — weathered PBR asphalt with normal/roughness maps + analytic monsoon puddle sheen!
    const pack = getTexturePack();
    const gAssets = getGandhipuramAssets();
    this.sharedAsphaltNormal = pack.asphaltNormal;
    this.sharedAsphaltRoughness = pack.asphaltRoughness;
    this.sharedSidewalkNormal = pack.sidewalkNormal;

    const grassTex = this.makeMedianGrassTex();
    this.grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96 });
    const cityAsphaltTex = this.makeCleanAsphaltTex();
    this.asphaltMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cityAsphaltTex,
      normalMap: this.sharedAsphaltNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: this.sharedAsphaltRoughness,
      roughness: 0.86,
      metalness: 0.06,
      envMapIntensity: 0.9,
    });
    applyCityRoadShader(this.asphaltMat, this.roadUniforms);

    const swTex = pack.routeSidewalks[0].clone();
    swTex.wrapS = swTex.wrapT = THREE.RepeatWrapping;
    swTex.needsUpdate = true;
    this.sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xe6dfd2,
      map: swTex,
      normalMap: this.sharedSidewalkNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.88,
    });
    this.curbBaseTex = makeHorizontalCurbTex();
    this.curbMat = new THREE.MeshStandardMaterial({ map: this.curbBaseTex, roughness: 0.78 });
    this.curbTopMat = new THREE.MeshStandardMaterial({ color: 0xc2b9a8, roughness: 0.88 });
    this.capTopMat = new THREE.MeshStandardMaterial({ color: 0xc8c0b2, roughness: 0.88 });
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });
    this.poleMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.38, metalness: 0.72, envMapIntensity: 1.2 });
    this.zebraMat = gAssets.zebraMat;
    this.dashWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf4f0e6, transparent: true, opacity: 0.88 });
    this.yellowArrowMat = new THREE.MeshBasicMaterial({ color: 0xf6c927, transparent: true, opacity: 0.92 });

    // Textured weathered Kongu earth ground plane (replaces flat brown plastic void)
    this.groundTex = pack.konguSoil.clone();
    this.groundTex.wrapS = this.groundTex.wrapT = THREE.RepeatWrapping;
    this.groundTex.repeat.set(90, 90);
    this.groundTex.needsUpdate = true;
    this.groundMat = new THREE.MeshStandardMaterial({
      map: this.groundTex,
      color: 0x8e7c6a,
      roughness: 0.98,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 1600),
      this.groundMat,
    );
    ground.rotation.x = -PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Build wide divided 360° roads, symmetric grass medians, U-turn breaks, corner curbs & zebra crossings!
    this.buildRoadNetwork();
    // Build city blocks: big trees, gated apartment walls, corner shops, street food stalls & landmarks!
    this.buildAllCityBlocks();
    // Build all 7 realistic PBR Greater Coimbatore districts & 14 primary landmarks (batched into instanced lamps!)
    this.districtAnim = buildCoimbatoreDistrictLandmarks(this.scene, this.colliders, this.smartPeds, this.lampTransforms);
    // Batch all collected block + district streetlamp poles & bulbs into 2 single InstancedMeshes!
    this.flushInstancedStreetlamps();
    // BIG Iconic Gandhipuram Central Bus Stand terminus plaza with 6 bays & parked TNSTC buses!
    this.buildGandhipuramCentralBusStand();
    // In-city Petrol Bunks & Kovai Filter Coffee Stalls across ALL districts!
    this.buildCityPitStops();
    // Ported REAL 25-coach Southern Railway Express running cleanly OUTSIDE every building!
    this.train = createGandhipuramTrainSystem(this.scene);
    // Live AI traffic cruising on left side of EVERY boulevard & turning cleanly at intersections!
    this.spawnTraffic();
    this._trafficDotsBuf = this.traffic.map((t) => ({ x: t.x, z: t.z }));
    // Rain particles
    this.rainPoints = this.buildRainSystem();
    this.scene.add(this.rainPoints);

    // Real-world ride pickup/drop-off passenger + pulsing ring beacon + floating ₹ payment animation!
    this.paxGroup = buildPedestrian(701);
    this._paxBones = {
      torso: this.paxGroup.getObjectByName('torso') || null,
      head: this.paxGroup.getObjectByName('head') || null,
      shL: this.paxGroup.getObjectByName('shL') || null,
      shR: this.paxGroup.getObjectByName('shR') || null,
      elR: this.paxGroup.getObjectByName('elR') || null,
      hipL: this.paxGroup.getObjectByName('hipL') || null,
      hipR: this.paxGroup.getObjectByName('hipR') || null,
      kneeL: this.paxGroup.getObjectByName('kneeL') || null,
      kneeR: this.paxGroup.getObjectByName('kneeR') || null,
    };
    this.scene.add(this.paxGroup);
    // Full-scale seated passenger riding inside open auto cabin or pillion on motorcycles!
    this.paxSeatedGroup = buildPedestrian(701);
    this.paxSeatedGroup.visible = false;
    this.paxSeatedGroup.scale.setScalar(1.0);
    const sHipL = this.paxSeatedGroup.getObjectByName('hipL');
    const sHipR = this.paxSeatedGroup.getObjectByName('hipR');
    const sKneeL = this.paxSeatedGroup.getObjectByName('kneeL');
    const sKneeR = this.paxSeatedGroup.getObjectByName('kneeR');
    const sShL = this.paxSeatedGroup.getObjectByName('shL');
    const sShR = this.paxSeatedGroup.getObjectByName('shR');
    if (sHipL) sHipL.rotation.x = -1.42;
    if (sHipR) sHipR.rotation.x = -1.42;
    if (sKneeL) sKneeL.rotation.x = 1.38;
    if (sKneeR) sKneeR.rotation.x = 1.38;
    if (sShL) sShL.rotation.x = this.opts.bike === 'auto' ? -0.45 : -0.95;
    if (sShR) sShR.rotation.x = this.opts.bike === 'auto' ? -0.45 : -0.95;
    if (this.opts.bike === 'auto') {
      this.paxSeatedGroup.position.set(0.0, -0.18, 0.42);
      this.paxSeatedGroup.rotation.y = PI;
    } else if (this.opts.bike !== 'pajero') {
      this.paxSeatedGroup.position.set(0.0, 0.08, 0.56);
      this.paxSeatedGroup.rotation.y = PI;
    }
    this.beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.55, 28),
      new THREE.MeshBasicMaterial({ color: 0xf6c927, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    this.beaconRing.rotation.x = -PI / 2;
    this.beaconRing.position.y = 0.08;
    this.beaconPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 1.4, 9.5, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xf6c927, side: THREE.DoubleSide, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    this.beaconPillar.position.y = 4.75;
    this.scene.add(this.beaconRing, this.beaconPillar);

    this.moneyFxGroup = new THREE.Group();
    this.moneyNoteMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.04, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x45d172 }),
    );
    const coinGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 12);
    const coinMat = new THREE.MeshBasicMaterial({ color: 0xffd633 });
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(coinGeo, coinMat);
      c.position.set((i - 1.5) * 0.24, 0.18 + (i % 2) * 0.16, 0);
      c.rotation.x = PI / 2;
      this.moneyFxGroup.add(c);
    }
    this.moneyFxGroup.add(this.moneyNoteMesh);
    this.moneyFxGroup.visible = false;
    this.scene.add(this.moneyFxGroup);

    // 3D Road-bottom scrolling yellow GPS chevron arrow line (Mumbai Auto–style!)
    const makeChevronTex = (color: string) =>
      canvasTexture(128, 128, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        // Dark crisp shadow outline
        g.strokeStyle = 'rgba(18,16,12,0.72)';
        g.lineWidth = 22;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(22, 86);
        g.lineTo(w / 2, 30);
        g.lineTo(w - 22, 86);
        g.stroke();
        // Bright glowing arrow stroke
        g.strokeStyle = color;
        g.lineWidth = 14;
        g.beginPath();
        g.moveTo(22, 86);
        g.lineTo(w / 2, 30);
        g.lineTo(w - 22, 86);
        g.stroke();
      });
    this.gpsArrowPickupMat = new THREE.MeshBasicMaterial({
      map: makeChevronTex('#ffd426'),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.gpsArrowDropMat = new THREE.MeshBasicMaterial({
      map: makeChevronTex('#2ef08a'),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const arrowGeo = new THREE.PlaneGeometry(2.8, 2.4);
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(arrowGeo, this.gpsArrowPickupMat);
      m.rotation.order = 'YXZ';
      m.rotation.x = -PI / 2;
      m.position.y = 0.095;
      m.visible = false;
      this.scene.add(m);
      this.gpsArrowPool.push(m);
    }

    this.buildTrafficSignals();
    this.setupPickup(this.pickupLmIdx);

    // Player vehicle with soft grounded contact shadow (works even when real shadow maps are off)
    this.player = this.buildPlayerVehicle(opts.bike);
    if (!this.player.userData.contactShadow) {
      const pBlob = new THREE.Mesh(this.contactShadowGeo, this.contactShadowMat);
      const isPajero = opts.bike === 'pajero';
      const isAuto = opts.bike === 'auto';
      pBlob.rotation.x = -PI / 2;
      pBlob.position.y = 0.025;
      pBlob.scale.set(isPajero ? 2.8 : isAuto ? 2.1 : 1.45, isPajero ? 5.6 : isAuto ? 3.5 : 2.9, 1);
      this.player.add(pBlob);
      this.player.userData.contactShadow = pBlob;
    }
    this.player.position.set(this.playerX, 0, this.playerZ);
    this.player.rotation.y = this.playerYaw;
    this._riderHead = this.player.getObjectByName('riderHead') || null;
    this._riderTorso = this.player.getObjectByName('riderTorsoVisual') || null;
    this.player.add(this.paxSeatedGroup);
    this.scene.add(this.player);

    // Headlight spotlight for dusk/night/monsoon
    this.headSpot = new THREE.SpotLight(0xffe6b0, 0, 42, 0.56, 0.55, 1.3);
    this.scene.add(this.headSpot, this.headTarget);
    this.headSpot.target = this.headTarget;

    this.applyWeather(this.weather);

    // Pre-compile WebGL shaders upfront on real GPUs to prevent first-turn stutter!
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cam);
    }

    window.addEventListener('resize', this.handleResize);
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private applyQualitySettings(): void {
    const q = this.opts.quality;
    this.lightQuality = this.isSoftwareGl || q === 'low' || (q === 'auto' && (this.isMobile || this.dynScale < 0.88));
    const shadowsEnabled = !this.isSoftwareGl && !this.lightQuality && q !== 'low';
    this.renderer.shadowMap.enabled = shadowsEnabled;
    this.sun.castShadow = shadowsEnabled;

    const baseRatio = Math.min(window.devicePixelRatio || 1, 2);
    const maxDpr = this.isSoftwareGl ? 1 : this.isMobile ? (q === 'high' ? 1.25 : 1) : q === 'high' ? 1.5 : 1.35;
    const rawRatio = q === 'low' ? Math.min(baseRatio, 1) * 0.82 : q === 'high' ? baseRatio : baseRatio * this.dynScale;
    const ratio = Math.max(0.65, Math.min(maxDpr, rawRatio));
    if (Math.abs(ratio - this.lastRatio) > 0.04) {
      this.lastRatio = ratio;
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(
        this.container.clientWidth || window.innerWidth,
        Math.max(1, this.container.clientHeight || window.innerHeight),
      );
    }
    if (this.cam) {
      const targetFar = q === 'low' ? 300 : q === 'high' ? 380 : 350;
      if (this.cam.far !== targetFar) {
        this.cam.far = targetFar;
        this.cam.updateProjectionMatrix();
      }
    }
  }

  public setQuality(q: QualityMode): void {
    this.opts = { ...this.opts, quality: q };
    this.dynScale = q === 'high' ? 1.0 : q === 'low' ? 0.82 : 0.96;
    this.lastRatio = 0;
    this.applyQualitySettings();
    this.forceSnap = true;
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    this.minimapCtx = canvas ? canvas.getContext('2d') : null;
  }

  private makeMedianGrassTex(): THREE.CanvasTexture {
    const tex = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#3f6e2d';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        const px = Math.random() * w;
        const py = Math.random() * h;
        const soil = Math.random() < 0.24;
        g.fillStyle = soil ? 'rgba(118,88,60,0.45)' : 'rgba(84,132,54,0.42)';
        g.beginPath();
        g.arc(px, py, 3 + Math.random() * 14, 0, PI * 2);
        g.fill();
      }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 5);
    return tex;
  }

  private makeSkyDomeTex(mode: ShiftWeather): THREE.CanvasTexture {
    return canvasTexture(1024, 512, (g, w, h) => {
      drawRealisticSkyDome(g, w, h, mode, {
        sunX: mode === 'morning' ? 0.62 : mode === 'night' ? 0.68 : 0.5,
        sunY: mode === 'morning' ? 0.52 : mode === 'night' ? 0.23 : 0.66,
        ridges: true,
      });
    });
  }

  private buildRainSystem(): THREE.Points {
    const count = this.lightQuality ? 420 : 780;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = Math.random() * 28;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xcce0f2, size: 0.22, transparent: true, opacity: 0.55 });
    const pts = new THREE.Points(geo, mat);
    pts.visible = false;
    pts.frustumCulled = false;
    return pts;
  }

  private buildPlayerVehicle(cc: BikeCC): THREE.Group {
    return buildBike(cc, true);
  }

  private makeBlockCurbMat(lengthMeters: number): THREE.MeshStandardMaterial {
    const rep = Math.max(1, Math.round(lengthMeters / 2.8));
    const hit = this.curbMatCache.get(rep);
    if (hit) return hit;
    const tex = this.curbBaseTex.clone();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rep, 1);
    tex.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.76 });
    this.curbMatCache.set(rep, mat);
    return mat;
  }

  private getTurfMat(straight: number): THREE.MeshStandardMaterial {
    const rep = Math.max(1, Math.round(straight / 12));
    const hit = this.turfMatCache.get(rep);
    if (hit) return hit;
    const tex = this.grassMat.map!.clone();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, rep);
    tex.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96 });
    this.turfMatCache.set(rep, mat);
    return mat;
  }

  private getSlabMat(w: number, d: number): THREE.MeshStandardMaterial {
    const rx = Math.max(2, Math.round(w / 5));
    const ry = Math.max(2, Math.round(d / 5));
    const key = `${rx}x${ry}`;
    const hit = this.slabMatCache.get(key);
    if (hit) return hit;
    const tex = this.sidewalkMat.map!.clone();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xe8e0d2,
      map: tex,
      normalMap: this.sharedSidewalkNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.88,
    });
    this.slabMatCache.set(key, mat);
    return mat;
  }

  private makeCleanAsphaltTex(): THREE.CanvasTexture {
    const tex = canvasTexture(256, 256, (g, w, h) => {
      // Pure seamless weathered Indian road asphalt — NO baked-in painted stripes!
      g.fillStyle = '#4e5056';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 3600; i++) {
        const px = (i * 73 + (i % 19) * 11) % w;
        const py = (i * 137 + (i % 13) * 17) % h;
        const v = 62 + (i % 42);
        g.fillStyle = `rgba(${v},${v},${v + 3},0.32)`;
        g.fillRect(px, py, 2, 2);
      }
      // Subtle organic aggregate patches & tar wear
      for (let p = 0; p < 28; p++) {
        const x = (p * 97) % w;
        const y = (p * 53) % h;
        const r = 12 + (p % 22);
        g.fillStyle = p % 2 === 0 ? 'rgba(56,58,64,0.22)' : 'rgba(92,94,100,0.16)';
        g.beginPath();
        g.arc(x, y, r, 0, PI * 2);
        g.fill();
      }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private makeTiledRoadMat(w: number, d: number): THREE.MeshStandardMaterial {
    const rx = Math.max(1, Math.round(w / 9));
    const ry = Math.max(1, Math.round(d / 9));
    const key = `${rx}x${ry}`;
    const hit = this.roadMatCache.get(key);
    if (hit) return hit;
    const tex = this.asphaltMat.map!.clone();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      normalMap: this.sharedAsphaltNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: this.sharedAsphaltRoughness,
      roughness: 0.86,
      metalness: 0.06,
      envMapIntensity: 0.9,
    });
    applyCityRoadShader(mat, this.roadUniforms);
    this.roadMatCache.set(key, mat);
    return mat;
  }

  private addMedianSegment(x: number, z: number, len: number, mw: number, dir: 'NS' | 'EW'): void {
    if (len < 6) return;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    if (dir === 'EW') g.rotation.y = PI / 2;

    const r = mw * 0.5;
    const straight = Math.max(1, len - mw);
    const medCurbSide = this.makeBlockCurbMat(straight);
    // Yellow-and-black striped concrete median rim with proper repeating blocks along length!
    const rim = new THREE.Mesh(new THREE.BoxGeometry(mw, 0.24, straight), [
      medCurbSide,
      medCurbSide,
      this.curbMat,
      this.curbMat,
      this.curbMat,
      this.curbMat,
    ]);
    rim.position.y = 0.12;
    rim.receiveShadow = true;
    g.add(rim);

    // Lush green grass strip centered right inside the yellow-black rim! (cached material!)
    const turf = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.4, mw - 0.5), 0.27, Math.max(0.4, straight - 0.18)),
      this.getTurfMat(straight),
    );
    turf.position.y = 0.14;
    turf.receiveShadow = true;
    g.add(turf);

    // Semicircular rounded yellow-black end-caps facing U-turn breaks & intersections (shared capTopMat!)
    const capSideMat = this.makeBlockCurbMat(Math.PI * r * 2);
    for (const end of [-1, 1]) {
      const capRim = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.24, 10),
        [capSideMat, this.capTopMat, this.capTopMat],
      );
      capRim.position.set(0, 0.12, end * straight * 0.5);
      g.add(capRim);
      const capTurf = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(0.2, r - 0.25), Math.max(0.2, r - 0.25), 0.27, 10), this.grassMat);
      capTurf.position.set(0, 0.14, end * straight * 0.5);
      g.add(capTurf);
    }

    this.scene.add(g);

    // Add gentle median collider so player rides cleanly on left/right lanes and uses U-turn breaks!
    const pad = 0.15;
    if (dir === 'NS') {
      this.colliders.push({ minX: x - r - pad, maxX: x + r + pad, minZ: z - len * 0.5, maxZ: z + len * 0.5 });
    } else {
      this.colliders.push({ minX: x - len * 0.5, maxX: x + len * 0.5, minZ: z - r - pad, maxZ: z + r + pad });
    }
  }

  private buildRoadNetwork(): void {
    const dashMats: THREE.Matrix4[] = [];
    const uTurnMats: THREE.Matrix4[] = [];
    const zebraMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    // 1. Lay wide flat asphalt for ALL N–S and E–W roads (elevated cleanly above ground)
    for (const r of CITY_NS_ROADS) {
      const len = r.max - r.min;
      const midZ = (r.min + r.max) * 0.5;
      const road = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.08, len), this.makeTiledRoadMat(r.width, len));
      road.position.set(r.pos, 0.0, midZ);
      road.receiveShadow = true;
      this.scene.add(road);

      // Dashed white lane dividers on BOTH carriageways (collected for 1 InstancedMesh!)
      const half = r.width * 0.5;
      const laneOff = (half + r.medianW * 0.5) * 0.5;
      for (let z = r.min + 8; z < r.max - 8; z += 12) {
        if (CITY_EW_ROADS.some((e) => Math.abs(e.pos - z) < e.width * 0.7)) continue;
        if (Math.abs(z - GANDHIPURAM_RAILWAY_Z) < 16) continue;
        if (r.pos === 300 && Math.abs(z + 72) < 12) continue; // Keep Kaniyur Toll Plaza lanes clean
        for (const side of [-1, 1]) {
          dummy.position.set(r.pos + side * laneOff, 0.048, z);
          dummy.rotation.set(-PI / 2, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          dashMats.push(dummy.matrix.clone());
        }
      }

      // Intersection-aware grass-topped yellow-and-black median segments (skip crossings, railway, toll & U-turns!)
      if (r.medianW > 0) {
        const gaps: Array<[number, number]> = [];
        for (const ew of CITY_EW_ROADS) {
          if (r.pos >= ew.min - 4 && r.pos <= ew.max + 4) {
            gaps.push([ew.pos - ew.width * 0.5 - 6, ew.pos + ew.width * 0.5 + 6]);
          }
        }
        if (Math.abs(r.pos) <= 155) gaps.push([-234, -186]); // Central Southern Railway corridor
        if (r.pos === 300) gaps.push([-84, -60]); // Kaniyur Toll Plaza open FASTag lanes
        gaps.push([-77, -63], [63, 77], [198, 212]); // Clean U-turn breaks
        gaps.sort((a, b) => a[0] - b[0]);
        let cursor = r.min + 12;
        const limit = r.max - 12;
        for (const [g0, g1] of gaps) {
          if (g0 > cursor + 12) {
            this.addMedianSegment(r.pos, (cursor + Math.min(limit, g0)) * 0.5, Math.min(limit, g0) - cursor, r.medianW, 'NS');
          }
          cursor = Math.max(cursor, g1);
          if (cursor >= limit) break;
        }
        if (limit > cursor + 12) {
          this.addMedianSegment(r.pos, (cursor + limit) * 0.5, limit - cursor, r.medianW, 'NS');
        }
      }
      // Subtle yellow U-turn painted arrows on the asphalt gaps (instanced!)
      for (const uz of [-70, 70, 205]) {
        if (uz <= r.min + 18 || uz >= r.max - 18) continue;
        dummy.position.set(r.pos, 0.049, uz);
        dummy.rotation.set(-PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        uTurnMats.push(dummy.matrix.clone());
      }
    }

    for (const r of CITY_EW_ROADS) {
      const len = r.max - r.min;
      const midX = (r.min + r.max) * 0.5;
      const road = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, r.width), this.makeTiledRoadMat(len, r.width));
      road.position.set(midX, 0.005, r.pos);
      road.receiveShadow = true;
      this.scene.add(road);

      const half = r.width * 0.5;
      const laneOff = r.medianW > 0 ? (half + r.medianW * 0.5) * 0.5 : half * 0.5;
      for (let x = r.min + 8; x < r.max - 8; x += 12) {
        if (CITY_NS_ROADS.some((n) => Math.abs(n.pos - x) < n.width * 0.7)) continue;
        if (r.pos === -140 && (Math.abs(x - 34) < 6 || Math.abs(x - 66) < 6 || Math.abs(x - 98) < 6)) continue;
        for (const side of [-1, 1]) {
          dummy.position.set(x, 0.052, r.pos + side * laneOff);
          dummy.rotation.set(-PI / 2, 0, PI / 2);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          dashMats.push(dummy.matrix.clone());
        }
      }

      // Intersection-aware EW median segments (Valankulam Lake Promenade has medianW=0 for wide scenic curves!)
      if (r.medianW > 0) {
        const gaps: Array<[number, number]> = [];
        for (const ns of CITY_NS_ROADS) {
          if (r.pos >= ns.min - 4 && r.pos <= ns.max + 4) {
            gaps.push([ns.pos - ns.width * 0.5 - 6, ns.pos + ns.width * 0.5 + 6]);
          }
        }
        if (r.pos === -140) gaps.push([-128, 128]); // Keep Gandhipuram Flyover ramp entries & underpass wide open!
        if (r.pos === 0) gaps.push([150, 290]); // Keep Avinashi Elevated Expressway ramps & underpass clear!
        gaps.push([-77, -63], [63, 77], [-227, -213], [213, 227]);
        gaps.sort((a, b) => a[0] - b[0]);
        let cursor = r.min + 12;
        const limit = r.max - 12;
        for (const [g0, g1] of gaps) {
          if (g0 > cursor + 12) {
            this.addMedianSegment((cursor + Math.min(limit, g0)) * 0.5, r.pos, Math.min(limit, g0) - cursor, r.medianW, 'EW');
          }
          cursor = Math.max(cursor, g1);
          if (cursor >= limit) break;
        }
        if (limit > cursor + 12) {
          this.addMedianSegment((cursor + limit) * 0.5, r.pos, limit - cursor, r.medianW, 'EW');
        }
      }
      for (const ux of [-70, 70]) {
        if (r.medianW <= 0 || ux <= r.min + 18 || ux >= r.max - 18) continue;
        dummy.position.set(ux, 0.052, r.pos);
        dummy.rotation.set(-PI / 2, 0, PI / 2);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        uTurnMats.push(dummy.matrix.clone());
      }
    }

    // 2. White zebra crossings framing every real 4-way/T-intersection (instanced!)
    for (const ns of CITY_NS_ROADS) {
      for (const ew of CITY_EW_ROADS) {
        if (ew.pos < ns.min - 4 || ew.pos > ns.max + 4) continue;
        if (ns.pos < ew.min - 4 || ns.pos > ew.max + 4) continue;
        const hw = ns.width * 0.5;
        const hh = ew.width * 0.5;
        for (const side of [-1, 1]) {
          if (ew.pos + side * (hh + 2.2) < ns.min || ew.pos + side * (hh + 2.2) > ns.max) continue;
          dummy.position.set(ns.pos, 0.056, ew.pos + side * (hh + 2.2));
          dummy.rotation.set(-PI / 2, 0, 0);
          dummy.scale.set(ns.width - 1.2, 2.8, 1);
          dummy.updateMatrix();
          zebraMats.push(dummy.matrix.clone());
        }
        for (const side of [-1, 1]) {
          if (ns.pos + side * (hw + 2.2) < ew.min || ns.pos + side * (hw + 2.2) > ew.max) continue;
          dummy.position.set(ns.pos + side * (hw + 2.2), 0.056, ew.pos);
          dummy.rotation.set(-PI / 2, 0, PI / 2);
          dummy.scale.set(ew.width - 1.2, 2.8, 1);
          dummy.updateMatrix();
          zebraMats.push(dummy.matrix.clone());
        }
      }
    }

    // Commit batched InstancedMeshes (cuts ~250 draw calls down to 3!)
    if (dashMats.length > 0) {
      const dashGeo = new THREE.PlaneGeometry(0.18, 4.6);
      const dashInst = new THREE.InstancedMesh(dashGeo, this.dashWhiteMat, dashMats.length);
      for (let i = 0; i < dashMats.length; i++) dashInst.setMatrixAt(i, dashMats[i]);
      dashInst.instanceMatrix.needsUpdate = true;
      dashInst.computeBoundingSphere();
      this.scene.add(dashInst);
    }
    if (uTurnMats.length > 0) {
      const uGeo = new THREE.PlaneGeometry(1.4, 3.2);
      const uInst = new THREE.InstancedMesh(uGeo, this.yellowArrowMat, uTurnMats.length);
      for (let i = 0; i < uTurnMats.length; i++) uInst.setMatrixAt(i, uTurnMats[i]);
      uInst.instanceMatrix.needsUpdate = true;
      uInst.computeBoundingSphere();
      this.scene.add(uInst);
    }
    if (zebraMats.length > 0) {
      const zGeo = new THREE.PlaneGeometry(1, 1);
      const zInst = new THREE.InstancedMesh(zGeo, this.zebraMat, zebraMats.length);
      for (let i = 0; i < zebraMats.length; i++) zInst.setMatrixAt(i, zebraMats[i]);
      zInst.instanceMatrix.needsUpdate = true;
      zInst.computeBoundingSphere();
      this.scene.add(zInst);
    }

    // 3. Outer red-white railway corridor portals placed cleanly outside the central hub
    const portalMat = new THREE.MeshStandardMaterial({ color: 0xc92a22, roughness: 0.65 });
    for (const px of [-328, 328]) {
      for (const pz of [-232, -188]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.8, 1.4), portalMat);
        post.position.set(px, 2.4, pz);
        this.scene.add(post);
      }
    }
  }

  private buildSidewalkBlock(minX: number, maxX: number, minZ: number, maxZ: number, blockSeed: number): void {
    const w = maxX - minX;
    const d = maxZ - minZ;
    if (w < 14 || d < 14) return;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    // Raised interlocking paver sidewalk slab (cached material!)
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.16, d),
      this.getSlabMat(w, d),
    );
    slab.position.set(cx, 0.08, cz);
    slab.receiveShadow = true;
    this.scene.add(slab);

    // Bold alternating yellow-and-black block curb trimmed flush into rounded corner bevels!
    const curbH = 0.26;
    const curbT = 0.34;
    const cr = 1.0;
    const curbMatNS = this.makeBlockCurbMat(w - cr * 2);
    const curbMatEW = this.makeBlockCurbMat(d - cr * 2);
    const makeCurbBox = (bw: number, bh: number, bd: number, sideMat: THREE.Material) =>
      new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        [sideMat, sideMat, this.curbTopMat, this.curbTopMat, sideMat, sideMat],
      );
    const north = makeCurbBox(w - cr * 2, curbH, curbT, curbMatNS);
    north.position.set(cx, curbH * 0.5, minZ + curbT * 0.5);
    const south = makeCurbBox(w - cr * 2, curbH, curbT, curbMatNS);
    south.position.set(cx, curbH * 0.5, maxZ - curbT * 0.5);
    const west = makeCurbBox(curbT, curbH, d - cr * 2, curbMatEW);
    west.position.set(minX + curbT * 0.5, curbH * 0.5, cz);
    const east = makeCurbBox(curbT, curbH, d - cr * 2, curbMatEW);
    east.position.set(maxX - curbT * 0.5, curbH * 0.5, cz);
    this.scene.add(north, south, west, east);

    // Flush rounded corner curbs (clean paver top + striped vertical side — ZERO protruding pancake!)
    const cornerSideMat = this.makeBlockCurbMat(Math.PI * cr * 2);
    for (const [rx, rz] of [
      [minX + cr, minZ + cr],
      [maxX - cr, minZ + cr],
      [minX + cr, maxZ - cr],
      [maxX - cr, maxZ - cr],
    ]) {
      const corner = new THREE.Mesh(
        new THREE.CylinderGeometry(cr, cr, curbH, 10),
        [cornerSideMat, this.curbTopMat, this.curbTopMat],
      );
      corner.position.set(rx, curbH * 0.5, rz);
      this.scene.add(corner);
    }

    // Split NW block collider cleanly around the BIG 54m x 96m Gandhipuram Central Bus Stand concourse!
    if (blockSeed === 1) {
      this.colliders.push({ minX: minX + 0.15, maxX: -69.2, minZ: minZ + 0.15, maxZ: maxZ - 0.15 });
      this.colliders.push({ minX: -69.2, maxX: maxX - 0.15, minZ: minZ + 0.15, maxZ: -119.0 });
      this.colliders.push({ minX: -69.2, maxX: maxX - 0.15, minZ: -21.0, maxZ: maxZ - 0.15 });
    } else {
      // Soft collision box inset inside sidewalk edge so player can drive cleanly along curbs without catching
      this.colliders.push({
        minX: minX + 0.15,
        maxX: maxX - 0.15,
        minZ: minZ + 0.15,
        maxZ: maxZ - 0.15,
      });
    }

    const gAssets = getGandhipuramAssets();
    const blockGroup = new THREE.Group();
    const batch = new PartBatch();
    const smokeLocal: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];

    // Helper: BIG realistic painted municipal avenue tree (castShadow off in Shift Mode for smooth 60 FPS!)
    const addBigTree = (tx: number, tz: number, seed: number) => {
      const t = buildMunicipalTree(tx, tz, seed, 0.16, false);
      t.scale.setScalar(1.42);
      blockGroup.add(t);
    };

    // Place BIG municipal trees on all 4 corners + spaced edges of every block!
    addBigTree(minX + 3.8, minZ + 3.8, blockSeed * 11 + 1);
    addBigTree(maxX - 3.8, minZ + 3.8, blockSeed * 11 + 2);
    addBigTree(minX + 3.8, maxZ - 3.8, blockSeed * 11 + 3);
    addBigTree(maxX - 3.8, maxZ - 3.8, blockSeed * 11 + 4);
    if (d > 70) {
      // Keep NE/SE pit stop bays (z = -68, +68) and NW bus stand (z = -64) clear of trees!
      if (blockSeed !== 2 && blockSeed !== 4) {
        addBigTree(minX + 3.8, cz, blockSeed * 11 + 5);
      }
      if (blockSeed !== 1) {
        addBigTree(maxX - 3.8, cz, blockSeed * 11 + 6);
      }
    }
    if (w > 70) {
      addBigTree(cx, minZ + 3.8, blockSeed * 11 + 7);
      addBigTree(cx, maxZ - 3.8, blockSeed * 11 + 8);
    }

    // Populate ALL 4 SIDES of every block (West, East, North, AND South!) — ZERO empty brown slabs!
    const buildSideFacade = (px: number, pz: number, sideSign: number, rotY: number, idx: number) => {
      const lg = new THREE.Group();
      lg.position.set(px, 0.16, pz);
      lg.rotation.y = rotY;
      const lb = new PartBatch();
      if (idx % 2 === 0) {
        makeGatedApartmentBuilding(lg, lb, this.smartPeds, 0, sideSign, blockSeed + idx, pz);
      } else {
        const facMat = idx % 3 === 0 ? gAssets.aptMatA : idx % 3 === 1 ? gAssets.aptMatB : gAssets.aptMatC;
        makeDetailedCornerShopBlock(lg, lb, 0, sideSign, blockSeed + idx, facMat);
      }
      lg.add(lb.bake(false, true));
      this.scene.add(lg);
    };

    if (d >= 75) {
      // West & East edges (4 packed buildings each!)
      for (let i = 0; i < 4; i++) {
        const zc = minZ + 17 + i * 26;
        if (zc > maxZ - 14) break;
        // Leave clean pull-in bays on NE (ps_bus_tea at z=-68) and SE (ps_crosscut at z=+68) blocks!
        const skipWestForPit = (blockSeed === 2 && Math.abs(zc + 68) < 16) || (blockSeed === 4 && Math.abs(zc - 68) < 16);
        if (!skipWestForPit) {
          buildSideFacade(minX + 4.8, zc, 1, 0, i + 1);
        }
        // Leave clear frontage on NW block East side for BIG 15-bus Gandhipuram Central Bus Stand!
        if (!(blockSeed === 1 && zc > -122 && zc < -18)) {
          buildSideFacade(maxX - 4.8, zc, -1, 0, i + 5);
        }
      }
      // North & South edges (skip NW east half occupied by bus stand concourse!)
      for (let i = 0; i < 4; i++) {
        const xc = minX + 18 + i * 26;
        if (xc > maxX - 16) break;
        if (!(blockSeed === 1 && xc > -72)) {
          buildSideFacade(xc, minZ + 4.8, -1, PI * 0.5, i + 9);
          buildSideFacade(xc, maxZ - 4.8, 1, PI * 0.5, i + 13);
        }
      }
      // Dense textured inner-block apartment towers filling the courtyard completely (skip NW east half for Bus Stand!)
      for (const ox of [-20, 20]) {
        if (blockSeed === 1 && ox > -10) continue;
        for (const oz of [-20, 20]) {
          const mat = (blockSeed + Math.abs(ox + oz)) % 3 === 0 ? gAssets.aptMatA : (blockSeed + Math.abs(ox)) % 2 === 0 ? gAssets.aptMatB : gAssets.aptMatC;
          const h = 16 + ((blockSeed * 7 + Math.abs(ox * 3 + oz)) % 4) * 4.5;
          const core = new THREE.Mesh(new THREE.BoxGeometry(28, h, 26), mat);
          core.position.set(cx + ox, h * 0.5 + 0.16, cz + oz);
          core.receiveShadow = true;
          this.scene.add(core);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(29, 0.9, 27), gAssets.wallCreamMat);
          cap.position.set(cx + ox, h + 0.55, cz + oz);
          this.scene.add(cap);
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.8, 10), gAssets.ironMat);
          tank.position.set(cx + ox + 6, h + 1.8, cz + oz + 5);
          this.scene.add(tank);
        }
      }
    } else {
      buildSideFacade(minX + 4.8, cz, 1, 0, 1);
      buildSideFacade(maxX - 4.8, cz, -1, 0, 2);
    }

    // Street food & market stalls right along the sidewalks (Pani Puri, Corn, Fast Food, Veg, Clothes!)
    const placeStall = (stallIdx: number, x: number, z: number, side: number) => {
      const t = stallIdx % 5;
      if (t === 0) makePaniPuriStall(blockGroup, batch, this.smartPeds, smokeLocal, x, z, side, blockSeed * 7 + stallIdx, z);
      else if (t === 1) makeCornShop(blockGroup, this.smartPeds, smokeLocal, x, z, side, blockSeed * 7 + stallIdx, z);
      else if (t === 2) makeFastFoodStall(blockGroup, batch, this.smartPeds, smokeLocal, x, z, side, blockSeed * 7 + stallIdx, z);
      else if (t === 3) makeVegSpiceStall(blockGroup, batch, this.smartPeds, x, z, side, blockSeed * 7 + stallIdx, z);
      else makeClothesStall(blockGroup, this.smartPeds, x, z, side, blockSeed * 7 + stallIdx, z);
    };

    // Street food & market stalls along ALL 4 sidewalks (West, East, North, AND South!)
    if (d > 60) {
      // West & East sidewalks (leave pit-stop bays clear on NE/SE West edges!)
      placeStall(blockSeed + 0, minX + 2.2, minZ + 22, 1);
      if (blockSeed !== 2 && blockSeed !== 4) {
        placeStall(blockSeed + 1, minX + 2.2, cz - 8, 1);
      }
      placeStall(blockSeed + 2, minX + 2.2, maxZ - 24, 1);
      if (blockSeed !== 1) {
        placeStall(blockSeed + 3, maxX - 2.2, minZ + 24, -1);
        placeStall(blockSeed + 4, maxX - 2.2, cz + 10, -1);
        placeStall(blockSeed + 5, maxX - 2.2, maxZ - 22, -1);
      }

      // North & South sidewalks rotated 90° facing Cross Cut / 100 Feet / Town Hall Roads!
      const nsStalls = new THREE.Group();
      const nsBatch = new PartBatch();
      for (let si = 0; si < 3; si++) {
        const sx = minX + 24 + si * 32;
        if (sx > maxX - 20) break;
        const nWrap = new THREE.Group();
        nWrap.position.set(sx, 0, minZ + 2.2);
        nWrap.rotation.y = PI * 0.5;
        makePaniPuriStall(nWrap, nsBatch, this.smartPeds, smokeLocal, 0, 0, -1, blockSeed * 9 + si, minZ + 2.2);
        nsStalls.add(nWrap);

        const sWrap = new THREE.Group();
        sWrap.position.set(sx, 0, maxZ - 2.2);
        sWrap.rotation.y = -PI * 0.5;
        if (si % 2 === 0) {
          makeFastFoodStall(sWrap, nsBatch, this.smartPeds, smokeLocal, 0, 0, -1, blockSeed * 11 + si, maxZ - 2.2);
        } else {
          makeClothesStall(sWrap, this.smartPeds, 0, 0, -1, blockSeed * 11 + si, maxZ - 2.2);
        }
        nsStalls.add(sWrap);
      }
      nsStalls.add(nsBatch.bake(false, true));
      blockGroup.add(nsStalls);

      // Parked scooters & bougainvillea shrubs along sidewalks
      if (blockSeed !== 2 && blockSeed !== 4) {
        blockGroup.add(buildParkedScooterGroup(minX + 1.15, 0.16, cz + 12, 0.05, 0xf2f0eb));
      }
      if (blockSeed !== 1) {
        blockGroup.add(buildParkedScooterGroup(maxX - 1.15, 0.16, cz - 14, PI - 0.08, 0x2c6eb5));
      }
      blockGroup.add(buildBougainvilleaBush(minX + 4.3, minZ + 12, blockSeed + 3, 0.16));
      blockGroup.add(buildBougainvilleaBush(maxX - 4.3, maxZ - 12, blockSeed + 7, 0.16));

      // Corner bus-stop sign + waiting commuters cluster!
      const busLg = new THREE.Group();
      busLg.position.set(minX, 0.16, minZ + 10);
      makeBusCornerSign(busLg, this.smartPeds, 0.9, 1, blockSeed * 13 + 5, minZ + 10);
      this.scene.add(busLg);

      // HUGE busy Gandhipuram sidewalk crowd: strollers & shoppers along clear block edges!
      for (let pi = 0; pi < 4; pi++) {
        const zOff = minZ + 22 + pi * 24;
        const xOff = minX + 22 + pi * 24;
        if (!((blockSeed === 2 && Math.abs(zOff + 68) < 12) || (blockSeed === 4 && Math.abs(zOff - 68) < 12))) {
          spawnSidewalkStroller(blockGroup, this.smartPeds, blockSeed * 17 + pi * 4 + 1, minX + 1.3 + (pi % 2) * 0.4, 0.16, zOff, 0, zOff, pi % 2 === 0 ? 'stroller' : 'shopper');
        }
        if (!(blockSeed === 1 && zOff + 4 > -96 && zOff + 4 < -32)) {
          spawnSidewalkStroller(blockGroup, this.smartPeds, blockSeed * 17 + pi * 4 + 2, maxX - 1.3 - (pi % 2) * 0.4, 0.16, zOff + 4, PI, zOff + 4, pi % 2 === 0 ? 'shopper' : 'stroller');
        }
        spawnSidewalkStroller(blockGroup, this.smartPeds, blockSeed * 17 + pi * 4 + 3, xOff, 0.16, minZ + 1.35 + (pi % 2) * 0.35, PI * 0.5, minZ + 1.35, pi % 2 === 0 ? 'stroller' : 'shopper');
        spawnSidewalkStroller(blockGroup, this.smartPeds, blockSeed * 17 + pi * 4 + 4, xOff - 3, 0.16, maxZ - 1.35 - (pi % 2) * 0.35, -PI * 0.5, maxZ - 1.35, pi % 2 === 0 ? 'shopper' : 'stroller');
      }
    }

    // Add lush inner block canopy so city looks green from EVERY angle
    const innerTree = buildMunicipalTree(cx, cz, blockSeed * 23, 0.16, false);
    innerTree.scale.setScalar(1.65);
    blockGroup.add(innerTree);

    // Overhead glowing festoon fairy lights spanning central Cross Cut Market block edges!
    if (Math.abs(minZ) < 25 || Math.abs(maxZ) < 25) {
      const fLg = new THREE.Group();
      fLg.position.set(0, 0, cz);
      makeFestoonLights(fLg, 12, 12, blockSeed);
      this.scene.add(fLg);
    }

    // Collect warm street lamps for single InstancedMesh batching!
    for (const [lx, lz] of [
      [minX + 0.85, minZ + 18],
      [minX + 0.85, maxZ - 18],
      [maxX - 0.85, minZ + 18],
      [maxX - 0.85, maxZ - 18],
    ]) {
      this.lampTransforms.push({ x: lx, z: lz });
    }

    blockGroup.add(batch.bake(false, true));
    this.scene.add(blockGroup);
    for (const sm of smokeLocal) this.smoke.push(sm);
  }

  private flushInstancedStreetlamps(): void {
    const n = this.lampTransforms.length;
    if (n === 0) return;
    const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 6), this.poleMat, n);
    const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.14, 0.25), this.lampMat, n);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const { x, z } = this.lampTransforms[i];
      dummy.position.set(x, 3.1, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 6.15, z);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);
    }
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    this.scene.add(poleInst, bulbInst);
  }

  private buildAllCityBlocks(): void {
    // 4 main grand city blocks around the wide divided boulevards (ALL 4 SIDES DRIVABLE!)
    // NW block: x in [-131, -12], z in [-130, -11] (apron carved around Gandhipuram Central Bus Stand!)
    this.buildSidewalkBlock(-131, -12, -130, -11, 1);
    // NE block: x in [14.5, 131], z in [-130, -11] (2.5m roadside layby recess for Filter Kaapi stall)
    this.buildSidewalkBlock(14.5, 131, -130, -11, 2);
    // SW block: x in [-131, -12], z in [11, 130]
    this.buildSidewalkBlock(-131, -12, 11, 130, 3);
    // SE block: x in [14.5, 131], z in [11, 130] (2.5m roadside layby recess for IndianOil Petrol Bunk)
    this.buildSidewalkBlock(14.5, 131, 11, 130, 4);

    // Fill the North verge strip (100 Feet Rd to railway fence) with raised paver sidewalk, yellow-black curb, lush trees & walkers!
    for (const [bx0, bx1] of [[-129, -14], [14, 129]]) {
      const bw = bx1 - bx0;
      const bcx = (bx0 + bx1) * 0.5;
      const nv = new THREE.Mesh(
        new THREE.BoxGeometry(bw, 0.14, 24),
        new THREE.MeshStandardMaterial({ color: 0x3b6830, map: this.grassMat.map, roughness: 0.96 }),
      );
      nv.position.set(bcx, 0.07, -166);
      this.scene.add(nv);
      const curbN = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.22, 0.34), this.makeBlockCurbMat(bw));
      curbN.position.set(bcx, 0.11, -153.5);
      this.scene.add(curbN);
      for (let px = bx0 + 18; px < bx1 - 12; px += 28) {
        spawnSidewalkStroller(this.scene as unknown as THREE.Group, this.smartPeds, 800 + Math.abs(Math.round(px)), px, 0.14, -156, PI * 0.5, -156, 'stroller');
      }
    }

    // Outer perimeter ring trees (keeping RAILWAY CORRIDOR z ∈ [-232, -188] 100% CLEAR!)
    const ringTrees: Array<[number, number]> = [
      [-120, -168], [-80, -168], [-40, -168], [40, -168], [80, -168], [120, -168],
      [-120, -246], [-60, -246], [60, -246], [120, -246],
    ];
    ringTrees.forEach(([tx, tz], i) => {
      const t = buildMunicipalTree(tx, tz, 900 + i, 0, false);
      t.scale.setScalar(1.38);
      this.scene.add(t);
    });

    // Iconic Town Hall Clock Tower landmark nestled cleanly inside the SE South Plaza (never blocks Main Blvd!)
    const tower = new THREE.Group();
    tower.position.set(36, 0.16, 178);
    const brick = new THREE.MeshStandardMaterial({ color: 0x9e3b2e, roughness: 0.86 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xefe6d4, roughness: 0.8 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(10, 22, 10), brick);
    base.position.y = 11;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(7.2, 6, 4), trim);
    cap.position.y = 25;
    cap.rotation.y = PI / 4;
    const clock = new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff3c8 }),
    );
    clock.position.set(0, 18.5, -5.1);
    clock.rotation.y = PI;
    const clockW = clock.clone();
    clockW.position.set(-5.1, 18.5, 0);
    clockW.rotation.y = -PI * 0.5;
    tower.add(base, cap, clock, clockW);
    this.scene.add(tower);

    // Lightweight South Expansion Districts (VOC Park & Zoo Gate + Town Hall / Ukkadam Plaza)
    this.buildSouthExpansionBlocks();

    // REAL TEXTURED OUTER PERIMETER CITY BUILDINGS replacing all flat dark grey monolith boxes!
    const gAssets = getGandhipuramAssets();
    const awningMats = [0x1c7ed6, 0x2f9e44, 0xf08c00, 0xc92a2a].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 }),
    );
    const buildOuterBuilding = (px: number, pz: number, rotY: number, w: number, h: number, d: number, idx: number) => {
      const mat = idx % 3 === 0 ? gAssets.aptMatA : idx % 3 === 1 ? gAssets.aptMatB : gAssets.aptMatC;
      const bg = new THREE.Group();
      bg.position.set(px, 0, pz);
      bg.rotation.y = rotY;
      // Ground-floor shopfront band + colorful awning
      const shopFace = new THREE.Mesh(new THREE.BoxGeometry(w, 4.2, d), gAssets.wallCreamMat);
      shopFace.position.y = 2.1;
      const towerBody = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      towerBody.position.y = 4.2 + h * 0.5;
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.85, d + 0.8), gAssets.wallCreamMat);
      parapet.position.y = 4.2 + h + 0.4;
      const stair = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.2, 5.2), gAssets.wallTerraMat);
      stair.position.set(w * 0.2, 4.2 + h + 1.8, 0);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.14, 1.8), awningMats[idx % 4]);
      awning.position.set(0, 3.8, -d * 0.5 - 0.8);
      awning.rotation.x = 0.22;
      bg.add(shopFace, towerBody, parapet, stair, awning);
      this.scene.add(bg);
    };

    // Far-horizon outer skyline strictly beyond the 7 Greater Coimbatore districts (never blocks roads or landmarks!)
    for (let i = -3; i <= 3; i++) {
      const h = 16 + Math.abs(i * 7) % 18;
      // North-far behind Ooty slopes edge is open tea hills; add subtle skyline only on East/West corners
      buildOuterBuilding(-368, 160 + i * 38, -PI * 0.5, 24, h, 22, i + 20);
      buildOuterBuilding(408, -220 + i * 42, PI * 0.5, 24, h, 22, i + 30);
    }
  }

  private buildSouthExpansionBlocks(): void {
    const gAssets = getGandhipuramAssets();
    const curbTopMat = new THREE.MeshStandardMaterial({ color: 0xc2b9a8, roughness: 0.88 });
    const makeBlockBase = (minX: number, maxX: number, minZ: number, maxZ: number, color: number, isGrass = false) => {
      const w = maxX - minX;
      const d = maxZ - minZ;
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.16, d),
        isGrass
          ? new THREE.MeshStandardMaterial({ map: this.grassMat.map, color, roughness: 0.96 })
          : new THREE.MeshStandardMaterial({ color, map: this.sidewalkMat.map, roughness: 0.9 }),
      );
      slab.position.set(cx, 0.08, cz);
      slab.receiveShadow = true;
      this.scene.add(slab);
      // Striped curbs around edge
      const nsCurb = this.makeBlockCurbMat(w);
      const ewCurb = this.makeBlockCurbMat(d);
      const cN = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, 0.36), [nsCurb, nsCurb, curbTopMat, curbTopMat, nsCurb, nsCurb]);
      cN.position.set(cx, 0.12, minZ + 0.18);
      const cS = cN.clone();
      cS.position.z = maxZ - 0.18;
      const cW = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, d), [ewCurb, ewCurb, curbTopMat, curbTopMat, ewCurb, ewCurb]);
      cW.position.set(minX + 0.18, 0.12, cz);
      const cE = cW.clone();
      cE.position.x = maxX - 0.18;
      this.scene.add(cN, cS, cW, cE);
      this.colliders.push({ minX: minX + 0.15, maxX: maxX - 0.15, minZ: minZ + 0.15, maxZ: maxZ - 0.15 });
    };

    // SW South block: VOC Park & Zoo (lush green lawns, entrance arch facing Ukkadam Bypass!)
    makeBlockBase(-130, -13, 152, 258, 0x99cc8a, true);
    const archGroup = new THREE.Group();
    archGroup.position.set(-62, 0.16, 255.5);
    const archMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.6 });
    const pL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.2, 1.8), archMat);
    pL.position.set(-6.5, 3.1, 0);
    const pR = pL.clone();
    pR.position.x = 6.5;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.6, 1.9), archMat);
    beam.position.set(0, 6.2, 0);
    const vocSign = new THREE.Mesh(
      new THREE.PlaneGeometry(13.8, 1.3),
      new THREE.MeshBasicMaterial({ map: signTexture('வ.உ.சி பூங்கா · VOC PARK & ZOO', '#0f4c2a', '#ffe878') }),
    );
    vocSign.position.set(0, 6.2, 1.0);
    const vocSignBack = vocSign.clone();
    vocSignBack.position.z = -1.0;
    vocSignBack.rotation.y = PI;
    archGroup.add(pL, pR, beam, vocSign, vocSignBack);
    this.scene.add(archGroup);
    // Crisp walking path + central fountain + lush trees inside VOC Park
    const pathMesh = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.19, 98),
      new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.92 }),
    );
    pathMesh.position.set(-62, 0.095, 205);
    this.scene.add(pathMesh);
    const pond = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 11.4, 0.45, 20),
      new THREE.MeshStandardMaterial({ color: 0x2c88b8, roughness: 0.25, metalness: 0.2 }),
    );
    pond.position.set(-96, 0.26, 205);
    this.scene.add(pond);
    for (let i = 0; i < 12; i++) {
      const tx = -120 + (i % 4) * 32 + (i % 2) * 4;
      const tz = 166 + Math.floor(i / 4) * 36;
      if (Math.abs(tx + 62) < 9) continue;
      const tr = buildMunicipalTree(tx, tz, 1100 + i, 0.16, false);
      tr.scale.setScalar(1.48);
      this.scene.add(tr);
    }

    // SE South block: Town Hall Heritage Plaza & Ukkadam Commercial Hub
    makeBlockBase(13, 130, 152, 258, 0xe8dfd0, false);
    const plazaBlocks: Array<[number, number, number, number, number, THREE.Material]> = [
      [84, 184, 34, 16, 28, gAssets.aptMatB],
      [84, 228, 34, 20, 28, gAssets.aptMatA],
      [42, 232, 28, 14, 24, gAssets.aptMatC],
      [112, 206, 22, 18, 42, gAssets.aptMatB],
    ];
    for (const [bx, bz, bw, bh, bd, mat] of plazaBlocks) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      b.position.set(bx, 0.16 + bh * 0.5, bz);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.8, 0.8, bd + 0.8), gAssets.wallCreamMat);
      cap.position.set(bx, 0.16 + bh + 0.4, bz);
      this.scene.add(b, cap);
    }
    const ukkSign = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 2.1),
      new THREE.MeshBasicMaterial({ map: signTexture('உக்கடம் சந்திப்பு · UKKADAM JUNCTION', '#7f1d1d', '#ffe878') }),
    );
    ukkSign.position.set(42, 5.2, 255.8);
    this.scene.add(ukkSign);
    for (let i = 0; i < 6; i++) {
      const tr = buildMunicipalTree(24 + (i % 3) * 44, 164 + Math.floor(i / 3) * 84, 1200 + i, 0.16, false);
      tr.scale.setScalar(1.38);
      this.scene.add(tr);
    }
  }

  private buildTrafficMesh(type: number, seed: number): THREE.Group {
    // Use the exact realistic Highway Ride fleet including sculpted bikes (RX100, Scooter, Street 250, Cruiser 350, Bullet 500) & Pajero SUV!
    if (type === 4) {
      const bikeChoices: BikeCC[] = [100, 125, 250, 350, 500];
      return buildBike(bikeChoices[seed % bikeChoices.length], true, seed + 1);
    }
    if (type === 13) {
      return buildBike('pajero', false);
    }
    return buildVehicle(type);
  }

  private spawnTraffic(): void {
    // FULL realistic Highway Ride + Greater Coimbatore fleet across ALL 5 NS + 7 EW roads!
    const types = [0, 0, 0, 4, 4, 4, 4, 2, 3, 5, 6, 7, 8, 9, 13, 1, 11, 10];
    let idx = 0;
    for (let ri = 0; ri < CITY_NS_ROADS.length; ri++) {
      const r = CITY_NS_ROADS[ri];
      const isCentral = Math.abs(r.pos) <= 155;
      const count = isCentral ? 5 : 4;
      const span = r.max - r.min - 48;
      for (const dir of [-1, 1] as const) {
        const innerLane = r.medianW * 0.5 + 2.3;
        const outerLane = r.width * 0.5 - 2.3;
        for (let k = 0; k < count; k++) {
          const type = types[idx++ % types.length];
          const mesh = this.buildTrafficMesh(type, idx);
          const dims = VEHICLE_DIM[type] || [1.7, 3.6];
          const blob = new THREE.Mesh(this.contactShadowGeo, this.contactShadowMat);
          blob.rotation.x = -PI / 2;
          blob.position.y = 0.03;
          blob.scale.set(dims[0] * 1.48, dims[1] * 1.32, 1);
          mesh.add(blob);
          const laneOff = k % 2 === 0 ? innerLane : outerLane;
          const x = r.pos + (dir === -1 ? -laneOff : laneOff);
          const z = r.min + 24 + (span * k) / Math.max(1, count - 1) + (dir === 1 ? 10 : -10);
          if (isCentral && Math.abs(z - GANDHIPURAM_RAILWAY_Z) < 20) continue;
          if (Math.hypot(x - this.playerX, z - this.playerZ) < 22) continue;
          const yaw = dir === -1 ? 0 : PI;
          mesh.position.set(x, 0, z);
          mesh.rotation.y = yaw;
          this.scene.add(mesh);
          this.traffic.push({
            mesh,
            type,
            axis: 'NS',
            roadIdx: ri,
            dir,
            x,
            z,
            yaw,
            speed: 6.2 + (idx % 4) * 1.4,
            maxSpeed: type === 4 ? 9.6 + (idx % 4) * 1.4 : type >= 10 && type <= 12 ? 6.2 + (idx % 3) : 7.6 + (idx % 4) * 1.3,
            lastTurnKey: '',
          });
        }
      }
    }
    for (let ri = 0; ri < CITY_EW_ROADS.length; ri++) {
      const r = CITY_EW_ROADS[ri];
      const count = r.max - r.min > 400 ? 5 : 3;
      const span = r.max - r.min - 48;
      for (const dir of [-1, 1] as const) {
        const innerLane = r.medianW > 0 ? r.medianW * 0.5 + 2.2 : 2.6;
        const outerLane = r.width * 0.5 - 2.2;
        for (let k = 0; k < count; k++) {
          const type = types[idx++ % types.length];
          const mesh = this.buildTrafficMesh(type, idx);
          const dims = VEHICLE_DIM[type] || [1.7, 3.6];
          const blob = new THREE.Mesh(this.contactShadowGeo, this.contactShadowMat);
          blob.rotation.x = -PI / 2;
          blob.position.y = 0.03;
          blob.scale.set(dims[0] * 1.48, dims[1] * 1.32, 1);
          mesh.add(blob);
          const laneOff = k % 2 === 0 ? innerLane : outerLane;
          const z = r.pos + (dir === 1 ? -laneOff : laneOff);
          const x = r.min + 24 + (span * k) / Math.max(1, count - 1) + (dir === 1 ? 8 : -8);
          if (Math.hypot(x - this.playerX, z - this.playerZ) < 22) continue;
          const yaw = dir === 1 ? -PI / 2 : PI / 2;
          mesh.position.set(x, 0, z);
          mesh.rotation.y = yaw;
          this.scene.add(mesh);
          this.traffic.push({
            mesh,
            type,
            axis: 'EW',
            roadIdx: ri,
            dir,
            x,
            z,
            yaw,
            speed: 5.8 + (idx % 4) * 1.3,
            maxSpeed: type === 4 ? 9.2 + (idx % 4) * 1.3 : type >= 10 && type <= 12 ? 5.8 + (idx % 3) : 7.2 + (idx % 4) * 1.2,
            lastTurnKey: '',
          });
        }
      }
    }
  }

  /** GRAND Iconic Gandhipuram Central Bus Stand (54m x 96m!) with full interiors, exteriors & 15 TNSTC/SETC buses! */
  private buildGandhipuramCentralBusStand(): void {
    const bs = new THREE.Group();
    bs.position.set(-41, 0.16, -70); // Occupies x:[-68, -14], z:[-118, -22] right onto Main Blvd!
    const steel = new THREE.MeshStandardMaterial({ color: 0x364352, roughness: 0.42, metalness: 0.65 });
    const blueRoof = new THREE.MeshStandardMaterial({ color: 0x104b86, roughness: 0.46, metalness: 0.35 });
    const cream = new THREE.MeshStandardMaterial({ color: 0xf1e9d8, roughness: 0.84 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x62676d, roughness: 0.82 });
    const platformMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.86 });
    const tactileMat = new THREE.MeshStandardMaterial({ color: 0xf6c927, roughness: 0.62 });
    const lightBar = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x244662, roughness: 0.18, metalness: 0.65, clearcoat: 0.8 });

    // Wide drive-through bus concourse tarmac apron + 3 interior concrete passenger island platforms
    const apron = new THREE.Mesh(new THREE.BoxGeometry(54, 0.2, 96), floorMat);
    apron.position.set(0, 0.05, 0);
    apron.receiveShadow = true;
    bs.add(apron);

    for (const px of [-21, -2, 16]) {
      const plat = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 84), platformMat);
      plat.position.set(px, 0.22, 0);
      const tacL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 84), tactileMat);
      tacL.position.set(px - 3.35, 0.23, 0);
      const tacR = tacL.clone();
      tacR.position.x = px + 3.35;
      bs.add(plat, tacL, tacR);
    }

    // Twin monumental arched terminus steel canopies + columns framing open drivable lanes!
    const roofGeo = new THREE.BoxGeometry(24, 0.82, 92);
    const roofTrimGeo = new THREE.BoxGeometry(24.8, 0.42, 93);
    for (const rx of [-12, 13]) {
      const roof = new THREE.Mesh(roofGeo, blueRoof);
      roof.position.set(rx, 8.2, 0);
      const trim = new THREE.Mesh(roofTrimGeo, tactileMat);
      trim.position.set(rx, 8.65, 0);
      bs.add(roof, trim);
      for (let pz = -42; pz <= 42; pz += 14) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 8.0, 8), steel);
        col.position.set(rx - 8.5, 4.0, pz);
        const colR = col.clone();
        colR.position.x = rx + 3.5;
        bs.add(col, colR);
      }
      // Interior warm ceiling tube lights
      for (let lz = -36; lz <= 36; lz += 12) {
        const tube = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 7.6), lightBar);
        tube.position.set(rx, 7.72, lz);
        bs.add(tube);
      }
    }

    // Prominent exterior illuminated Tamil + English entrance fascias on East, South & North sides!
    const mainBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(66, 2.8),
      new THREE.MeshBasicMaterial({
        map: signTexture('காந்திபுரம் மத்திய பேருந்து நிலையம் · GANDHIPURAM CENTRAL BUS STAND (15 BAYS)', '#0e4c8a', '#ffe878'),
      }),
    );
    mainBoard.rotation.y = PI / 2;
    mainBoard.position.set(25.6, 7.35, 0);
    bs.add(mainBoard);
    const sideBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 2.4),
      new THREE.MeshBasicMaterial({
        map: signTexture('GANDHIPURAM BUS STAND · ENTRY / EXIT', '#0f5132', '#ffe878'),
      }),
    );
    sideBoard.position.set(0, 7.35, 46.8);
    const sideBoardN = sideBoard.clone();
    sideBoardN.position.z = -46.8;
    sideBoardN.rotation.y = PI;
    bs.add(sideBoard, sideBoardN);

    // Interior ticket & enquiry office + Aavin milk/tea kiosk + LED Departure board + waiting benches!
    const office = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.2, 16), cream);
    office.position.set(-21, 2.4, -22);
    const officeWin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.8, 12), glassMat);
    officeWin.position.set(-18.15, 2.5, -22);
    const officeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 1.1),
      new THREE.MeshBasicMaterial({ map: signTexture('TICKET COUNTER · விசாரணை மையம்', '#0e4c8a', '#ffffff') }),
    );
    officeSign.rotation.y = PI / 2;
    officeSign.position.set(-18.1, 3.9, -22);
    bs.add(office, officeWin, officeSign);

    const aavin = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.2, 10), new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.55 }));
    aavin.position.set(-2, 1.9, 26);
    const aavinSign = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 1.0),
      new THREE.MeshBasicMaterial({ map: signTexture('ஆவின் பால் · AAVIN KAAPI & SNACKS', '#0e4c8a', '#ffe878') }),
    );
    aavinSign.rotation.y = PI / 2;
    aavinSign.position.set(0.5, 3.0, 26);
    bs.add(aavin, aavinSign);

    const ledBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 2.2),
      new THREE.MeshBasicMaterial({ map: signTexture('DEP: OOTY 5m | ERODE 10m | POLLACHI 12m | SALEM 15m', '#0a141c', '#4ade80') }),
    );
    ledBoard.rotation.y = PI / 2;
    ledBoard.position.set(1.7, 5.2, -16);
    bs.add(ledBoard);

    for (const bx of [-2, 16]) {
      for (let bz = -34; bz <= 34; bz += 13.6) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 4.4), steel);
        bench.position.set(bx, 0.65, bz);
        bs.add(bench);
      }
    }

    // 12 Illuminated Overhead Platform Bay Signs (Ooty, Mettupalayam, Avinashi, Tiruppur, Pollachi, Marudhamalai, etc.)
    const bays = [
      'BAY 1 · OOTY', 'BAY 2 · METTUPALAYAM', 'BAY 3 · AVINASHI', 'BAY 4 · TIRUPPUR',
      'BAY 5 · ERODE / SALEM', 'BAY 6 · POLLACHI', 'BAY 7 · PALAKKAD', 'BAY 8 · UKKADAM',
      'BAY 9 · TOWN HALL', 'BAY 10 · MARUDHAMALAI', 'BAY 11 · SATHY', 'BAY 12 · AIRPORT CJB',
    ];
    bays.forEach((lbl, idx) => {
      const side = idx < 6 ? -1 : 1;
      const bSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.78, 5.2),
        new THREE.MeshBasicMaterial({ map: signTexture(lbl, side < 0 ? '#146b47' : '#9c2222', '#fff29c') }),
      );
      bSign.position.set(side < 0 ? -17.2 : 19.6, 5.6, -35 + (idx % 6) * 14);
      bs.add(bSign);
    });

    // 15 REAL TNSTC / SETC / TOWN BUSES parked cleanly across 3 rows of 5 bays!
    // Leaves WIDE clear drivable concourse lane at local x = -11..-6 and +6..+11!
    const busZSlots = [-34, -17, 0, 17, 34];
    let busCount = 0;
    for (const bx of [-14.2, 4.8, 22.8]) {
      for (let bi = 0; bi < busZSlots.length; bi++) {
        const bz = busZSlots[bi];
        const bus = buildVehicle(busCount % 5 === 0 ? 11 : 1); // Mix of SETC / TNSTC / green-white coaches!
        bus.position.set(bx, 0.14, bz);
        bus.rotation.y = bx === 22.8 ? -PI * 0.08 : bx === 4.8 ? 0 : PI * 0.06;
        bs.add(bus);
        busCount++;
      }
    }

    // Lively crowd of 24 animated waiting bus-stand commuters spread across all 3 platforms!
    const platXs = [-19.4, -0.4, 15.6];
    for (let ci = 0; ci < 24; ci++) {
      const comm = buildPedestrian(950 + ci * 13);
      const cz = -38 + (ci % 8) * 10.6;
      const cx = platXs[ci % 3] + (ci % 2 === 0 ? -1.1 : 1.1);
      comm.position.set(cx, 0.43, cz);
      comm.rotation.y = PI * 0.45 + ((ci % 3) - 1) * 0.3;
      bs.add(comm);
      this.smartPeds.push({
        group: comm,
        torso: comm.getObjectByName('torso') || null,
        head: comm.getObjectByName('head') || null,
        shL: comm.getObjectByName('shL') || null,
        shR: comm.getObjectByName('shR') || null,
        hipL: comm.getObjectByName('hipL') || null,
        hipR: comm.getObjectByName('hipR') || null,
        role: 'commuter',
        phase: ci * 0.72,
        anchorZ: cz,
        minZ: cz - 1.2,
        maxZ: cz + 1.2,
        dir: ci % 2 === 0 ? 1 : -1,
        speed: 0.45 + (ci % 3) * 0.15,
        walkPos: 0,
        pauseLeft: 0,
        baseRotY: comm.rotation.y,
        roadS: -70 + cz,
      });
    }

    this.scene.add(bs);
  }

  /** Builds 4 roadside Shift pit-stop stations (2 Petrol Bunks + 2 Kovai Filter Coffee Stalls) */
  private buildCityPitStops(): void {
    const steel = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.45, metalness: 0.55 });
    for (const ps of CITY_PIT_STOPS) {
      const g = new THREE.Group();
      g.position.set(ps.x, 0, ps.z);
      g.rotation.y = ps.rotY;

      const isPetrol = ps.kind === 'petrol';
      const roofCol = isPetrol ? 0xd96b16 : 0x0f6b47;
      const ringCol = isPetrol ? 0xff8c2b : 0x36d9b8;
      const accentCol = isPetrol ? 0xffd166 : 0xf6c927;

      // Glowing canopy + 2 slim steel pillars positioned safely on sidewalk edge
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.4, 8), steel);
      pL.position.set(-3.4, 2.2, -3.2);
      const pR = pL.clone();
      pR.position.x = 3.4;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(8.8, 0.48, 5.2),
        new THREE.MeshStandardMaterial({ color: roofCol, roughness: 0.42 }),
      );
      canopy.position.set(0, 4.4, -1.6);
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(9.0, 0.16, 5.4),
        new THREE.MeshBasicMaterial({ color: accentCol }),
      );
      trim.position.set(0, 4.65, -1.6);

      // Tamil + English lit signboard
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(8.2, 1.15),
        new THREE.MeshBasicMaterial({
          map: signTexture(
            isPetrol ? `⛽ ${ps.tamil} · FUEL & REPAIR` : `☕ ${ps.tamil} · KAAPI & TEA`,
            isPetrol ? '#9c3e08' : '#0b4a31',
            '#fff0a8',
          ),
        }),
      );
      sign.position.set(0, 4.1, 1.05);

      // Pump or coffee counter kiosk
      const kiosk = new THREE.Mesh(
        new THREE.BoxGeometry(isPetrol ? 1.4 : 4.2, isPetrol ? 1.9 : 1.25, 1.1),
        new THREE.MeshStandardMaterial({ color: isPetrol ? 0xf5f1e6 : 0x8a4b26, roughness: 0.65 }),
      );
      kiosk.position.set(0, isPetrol ? 1.05 : 0.72, -3.0);

      // Bright drive-in stop ring painted directly on the road lane beside the station
      const padRing = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 3.25, 24),
        new THREE.MeshBasicMaterial({ color: ringCol, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
      );
      padRing.rotation.x = -PI / 2;
      padRing.position.set(0, 0.085, 4.8);
      this.pitRings.push(padRing);

      g.add(pL, pR, canopy, trim, sign, kiosk, padRing);
      this.scene.add(g);
    }
  }

  private setPaxCue(en: string, ta: string, duration = 3.4): void {
    this.paxBanner = en;
    this.paxBannerTamil = ta;
    this.paxBannerTimer = duration;
  }

  private setupPickup(lmIdx: number): void {
    this.pickupLmIdx = lmIdx;
    this.dropoffLmIdx = (lmIdx + 1 + Math.floor(Math.random() * (CITY_LANDMARKS.length - 1))) % CITY_LANDMARKS.length;
    this.isVip = this.ridesDone >= 1 && (this.ridesDone % 3 === 2 || Math.random() < 0.25);
    this.patience = 100;
    const lm = CITY_LANDMARKS[lmIdx];
    this.ridePhase = 'pickup';
    this.rideTimer = 0;
    this.fareMeter = 0;
    this.rideDistance = 0;
    this.paxGroup.visible = true;
    this.paxGroup.scale.setScalar(1);
    this.paxGroup.position.set(lm.pickupX, 0.16, lm.pickupZ);
    this.paxGroup.rotation.y = Math.atan2(lm.x - lm.pickupX, lm.z - lm.pickupZ);
    this.beaconRing.position.set(lm.x, 0.08, lm.z);
    this.beaconPillar.position.set(lm.x, 4.75, lm.z);
    const beaconHex = this.isVip ? 0xff4f2e : 0xf6c927;
    (this.beaconRing.material as THREE.MeshBasicMaterial).color.set(beaconHex);
    (this.beaconPillar.material as THREE.MeshBasicMaterial).color.set(beaconHex);
    this.beaconRing.visible = true;
    this.beaconPillar.visible = true;
    this.moneyFxGroup.visible = false;
    if (this.isVip) {
      this.setPaxCue(`VIP RUSH at ${lm.name}! 1.75× fare`, 'அவசர சவாரி! கூடுதல் கட்டணம்!', 4.0);
    }
  }

  /** Computes an orthogonal road-grid GPS path following actual wide streets (never cuts through buildings!) */
  private computeGpsPath(tx: number, tz: number): Array<{ x: number; z: number }> {
    const nearestNS = (x: number) =>
      CITY_NS_ROADS.reduce((best, r) => (Math.abs(r.pos - x) < Math.abs(best.pos - x) ? r : best), CITY_NS_ROADS[0]);
    const nearestEW = (z: number) =>
      CITY_EW_ROADS.reduce((best, r) => (Math.abs(r.pos - z) < Math.abs(best.pos - z) ? r : best), CITY_EW_ROADS[0]);

    const pNS = nearestNS(this.playerX);
    const pEW = nearestEW(this.playerZ);
    const tNS = nearestNS(tx);
    const tEW = nearestEW(tz);

    const onPlayerNS = Math.abs(this.playerX - pNS.pos) <= Math.abs(this.playerZ - pEW.pos);
    const pts: Array<{ x: number; z: number }> = [{ x: this.playerX, z: this.playerZ }];

    if (onPlayerNS) {
      if (Math.abs(pNS.pos - tx) < 15) {
        // Same North-South boulevard — straight run!
        pts.push({ x: pNS.pos, z: tz });
      } else {
        // Turn onto target's EW road (or nearest EW junction)
        const midZ = Math.abs(tEW.pos - tz) < 20 ? tEW.pos : pEW.pos;
        pts.push({ x: pNS.pos, z: midZ });
        if (Math.abs(midZ - tz) >= 18) {
          pts.push({ x: tNS.pos, z: midZ });
          pts.push({ x: tNS.pos, z: tz });
        }
      }
    } else {
      if (Math.abs(pEW.pos - tz) < 15) {
        // Same East-West avenue — straight run!
        pts.push({ x: tx, z: pEW.pos });
      } else {
        const midX = Math.abs(tNS.pos - tx) < 20 ? tNS.pos : pNS.pos;
        pts.push({ x: midX, z: pEW.pos });
        if (Math.abs(midX - tx) >= 18) {
          pts.push({ x: midX, z: tEW.pos });
          pts.push({ x: tx, z: tEW.pos });
        }
      }
    }
    pts.push({ x: tx, z: tz });

    // Clean out duplicate consecutive points
    const out: Array<{ x: number; z: number }> = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const prev = out[out.length - 1];
      if (Math.hypot(pts[i].x - prev.x, pts[i].z - prev.z) > 2.5) {
        out.push(pts[i]);
      }
    }
    return out;
  }

  /** Renders scrolling yellow/emerald chevron arrows flat along the road surface following the GPS route */
  private updateRoadGpsArrows(): void {
    const show = this.ridePhase === 'pickup' || this.ridePhase === 'dropoff';
    if (!show) {
      if (this.gpsPathCache.length > 0) {
        for (let i = 0; i < this.gpsArrowPool.length; i++) this.gpsArrowPool[i].visible = false;
        this.gpsPathCache = [];
      }
      return;
    }
    const targetIdx = this.ridePhase === 'pickup' ? this.pickupLmIdx : this.dropoffLmIdx;
    const movedSq =
      (this.playerX - this.gpsLastX) * (this.playerX - this.gpsLastX) +
      (this.playerZ - this.gpsLastZ) * (this.playerZ - this.gpsLastZ);
    if (
      this.gpsPathCache.length < 2 ||
      this.ridePhase !== this.gpsLastPhase ||
      targetIdx !== this.gpsLastTargetIdx ||
      movedSq > 12.25
    ) {
      const lm = CITY_LANDMARKS[targetIdx];
      this.gpsPathCache = this.computeGpsPath(lm.x, lm.z);
      this.gpsLastX = this.playerX;
      this.gpsLastZ = this.playerZ;
      this.gpsLastPhase = this.ridePhase;
      this.gpsLastTargetIdx = targetIdx;
    }
    const path = this.gpsPathCache;
    const mat = this.ridePhase === 'pickup' ? this.gpsArrowPickupMat : this.gpsArrowDropMat;

    const spacing = 6.2;
    const scroll = (this.worldTime * 8.5) % spacing;
    let poolIdx = 0;
    let accDist = 3.2 - scroll;
    if (accDist < 1.8) accDist += spacing;

    for (let i = 0; i < path.length - 1 && poolIdx < this.gpsArrowPool.length; i++) {
      const a = path[i];
      const b = path[i + 1];
      const segDx = b.x - a.x;
      const segDz = b.z - a.z;
      const segLen = Math.hypot(segDx, segDz);
      if (segLen < 0.5) continue;
      const ux = segDx / segLen;
      const uz = segDz / segLen;
      // PlaneGeometry rotated -PI/2 around X points its texture UP along -Z when rotation.y = 0
      const yaw = Math.atan2(-ux, -uz);
      let d = accDist;
      while (d < segLen - 2.0 && poolIdx < this.gpsArrowPool.length) {
        const m = this.gpsArrowPool[poolIdx++];
        m.material = mat;
        m.visible = true;
        m.position.set(a.x + ux * d, 0.095, a.z + uz * d);
        m.rotation.set(-PI / 2, yaw, 0);
        d += spacing;
      }
      accDist = d - segLen;
    }
    for (let i = poolIdx; i < this.gpsArrowPool.length; i++) {
      this.gpsArrowPool[i].visible = false;
    }
  }

  private getLeftDoorPos(): { x: number; z: number } {
    // Authentic Indian left-side passenger entry beside rear seat
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    const lx = -Math.cos(this.playerYaw);
    const lz = Math.sin(this.playerYaw);
    const doorDist = this.opts.bike === 'pajero' ? 1.25 : this.opts.bike === 'auto' ? 1.05 : 0.85;
    const rearBack = this.opts.bike === 'auto' ? 0.28 : 0.36;
    return {
      x: this.playerX + lx * doorDist - fx * rearBack,
      z: this.playerZ + lz * doorDist - fz * rearBack,
    };
  }

  private updateRideLoop(dt: number): void {
    if (this.paxBannerTimer > 0) {
      this.paxBannerTimer = Math.max(0, this.paxBannerTimer - dt);
      if (this.paxBannerTimer === 0) {
        this.paxBanner = '';
        this.paxBannerTamil = '';
      }
    }

    if (this.shiftTimeLeft !== null && !this.shiftEnded) {
      this.shiftTimeLeft = Math.max(0, this.shiftTimeLeft - dt);
      if (this.shiftTimeLeft === 0 && !this.shiftEndFired) {
        this.shiftEnded = true;
        this.shiftEndFired = true;
        this.paused = true;
        soundEngine.refuelChime();
        this.onShiftEnd?.({
          shiftCash: this.shiftCash,
          ridesDone: this.ridesDone,
          bestStreak: this.bestStreak,
          bestSingleFare: this.bestSingleFare,
          vipDrops: this.vipDrops,
          pitStopsUsed: this.pitStopsUsed,
        });
        return;
      }
    }

    const pulse = 0.88 + Math.sin(this.worldTime * 5.2) * 0.12;
    this.beaconRing.scale.setScalar(pulse);
    for (let i = 0; i < this.pitRings.length; i++) {
      this.pitRings[i].scale.setScalar(0.92 + Math.sin(this.worldTime * 4 + i) * 0.08);
    }

    const { torso, head, shL, shR, elR, hipL, hipR, kneeL, kneeR } = this._paxBones;
    const speedKmh = Math.abs(this.playerSpeed) * 3.6;

    const resetPose = () => {
      if (torso) torso.rotation.set(0, 0, 0);
      if (head) head.rotation.set(0, 0, 0);
      if (shL) shL.rotation.set(0, 0, 0);
      if (shR) shR.rotation.set(0, 0, 0);
      if (elR) elR.rotation.set(0, 0, 0);
      if (hipL) hipL.rotation.set(0, 0, 0);
      if (hipR) hipR.rotation.set(0, 0, 0);
      if (kneeL) kneeL.rotation.set(0, 0, 0);
      if (kneeR) kneeR.rotation.set(0, 0, 0);
    };

    const applyWalkCycle = (t: number, amp = 0.52) => {
      const s = Math.sin(t);
      if (hipL) hipL.rotation.x = s * amp;
      if (hipR) hipR.rotation.x = -s * amp;
      if (kneeL) kneeL.rotation.x = Math.max(0, -s) * 0.55;
      if (kneeR) kneeR.rotation.x = Math.max(0, s) * 0.55;
      if (shL) shL.rotation.x = -s * amp * 0.72;
      if (shR) shR.rotation.x = s * amp * 0.72;
      if (torso) torso.rotation.x = 0.06;
    };

    if (this.ridePhase === 'pickup') {
      const lm = CITY_LANDMARKS[this.pickupLmIdx];
      resetPose();
      if (shR) shR.rotation.set(-2.35 + Math.sin(this.worldTime * 8.5) * 0.36, 0, 0.25);
      if (elR) elR.rotation.set(-0.35 + Math.sin(this.worldTime * 8.5) * 0.25, 0, 0);
      if (head) head.rotation.y = Math.sin(this.worldTime * 2.2) * 0.14;
      this.paxGroup.rotation.y = Math.atan2(this.playerX - this.paxGroup.position.x, this.playerZ - this.paxGroup.position.z);
      const dist = Math.hypot(this.playerX - lm.x, this.playerZ - lm.z);
      if (dist < 11.5 && speedKmh < 12) {
        this.ridePhase = 'boarding';
        this.rideTimer = 0;
        this.paxStartPos.copy(this.paxGroup.position);
        this.beaconRing.visible = false;
        this.beaconPillar.visible = false;
        const dst = CITY_LANDMARKS[this.dropoffLmIdx];
        this.setPaxCue(
          this.isVip ? `VIP: Hurry to ${dst.name}!` : `To ${dst.name}, anna!`,
          `${dst.tamil} போகணுங்கண்ணா!`,
          3.5,
        );
        soundEngine.horn();
        if (this.opts.callouts) soundEngine.speakEvent('clearSky');
      }
    } else if (this.ridePhase === 'boarding') {
      this.rideTimer += dt;
      const u = Math.min(1, this.rideTimer / 1.85);
      const door = this.getLeftDoorPos();
      this.playerSpeed *= 0.85;
      // ALWAYS keep passenger at FULL real human scale (1.0) — NEVER shrink tiny!
      this.paxGroup.scale.setScalar(1.0);
      if (u < 0.64) {
        const w = u / 0.64;
        const ew = w * w * (3 - 2 * w);
        this.paxGroup.position.set(
          this.paxStartPos.x + (door.x - this.paxStartPos.x) * ew,
          this.playerY + 0.16 * (1 - ew) + 0.04 * ew,
          this.paxStartPos.z + (door.z - this.paxStartPos.z) * ew,
        );
        this.paxGroup.rotation.y = Math.atan2(door.x - this.paxStartPos.x, door.z - this.paxStartPos.z);
        applyWalkCycle(this.rideTimer * 10.5, 0.54);
      } else {
        const c = (u - 0.64) / 0.36;
        const ec = c * c * (3 - 2 * c);
        // Step up smoothly onto vehicle footboard, duck head & bend knees into seat!
        this.paxGroup.position.set(
          door.x + (this.playerX - door.x) * ec * 0.72,
          this.playerY + 0.04 + Math.sin(ec * PI * 0.5) * 0.24,
          door.z + (this.playerZ - door.z) * ec * 0.72,
        );
        this.paxGroup.rotation.y = Math.atan2(this.playerX - door.x, this.playerZ - door.z);
        resetPose();
        if (torso) torso.rotation.x = 0.52 * Math.sin(ec * PI * 0.75);
        if (head) head.rotation.x = 0.24 * ec;
        if (hipL) hipL.rotation.x = -1.28 * ec;
        if (hipR) hipR.rotation.x = -1.18 * ec;
        if (kneeL) kneeL.rotation.x = 1.25 * ec;
        if (kneeR) kneeR.rotation.x = 1.15 * ec;
        if (shL) shL.rotation.x = -0.55 * ec;
        if (shR) shR.rotation.x = -0.55 * ec;
      }
      if (u >= 1) {
        this.paxGroup.visible = false;
        this.paxGroup.scale.setScalar(1.0);
        // Show full-scale seated passenger inside open auto or pillion on bike/scooter!
        this.paxSeatedGroup.visible = this.opts.bike !== 'pajero';
        this.ridePhase = 'dropoff';
        this.rideTimer = 0;
        this.fareMeter = this.isVip ? 48 : 27;
        this.rideDistance = 0;
        const dst = CITY_LANDMARKS[this.dropoffLmIdx];
        const crowDist = Math.hypot(dst.x - this.playerX, dst.z - this.playerZ);
        const estSec = Math.max(40, Math.min(82, (this.isVip ? 34 : 50) + crowDist * 0.08));
        this.patience = 100;
        this.patienceDrainRate = 100 / estSec;
        this.beaconRing.position.set(dst.x, 0.08, dst.z);
        this.beaconPillar.position.set(dst.x, 4.75, dst.z);
        const dropHex = this.isVip ? 0xff4f2e : 0x28d17c;
        (this.beaconRing.material as THREE.MeshBasicMaterial).color.set(dropHex);
        (this.beaconPillar.material as THREE.MeshBasicMaterial).color.set(dropHex);
        this.beaconRing.visible = true;
        this.beaconPillar.visible = true;
      }
    } else if (this.ridePhase === 'dropoff') {
      this.rideDistance += Math.abs(this.playerSpeed) * dt;
      const km = this.rideDistance / 1000;
      const weatherMult = this.weather === 'night' ? 1.25 : this.weather === 'monsoon' ? 1.15 : 1.0;
      const vipMult = this.isVip ? 1.75 : 1.0;
      const surgeId = COIMBATORE_DISTRICTS[this.surgeIdx]?.id;
      const surgeHit = CITY_LANDMARKS[this.pickupLmIdx]?.district === surgeId || CITY_LANDMARKS[this.dropoffLmIdx]?.district === surgeId;
      const surgeMult = surgeHit ? 1.75 : 1.0;
      this.fareMeter = Math.round((27 + Math.max(0, km - 0.1) * 95) * weatherMult * vipMult * surgeMult);

      // Drain passenger patience gently (faster if vehicle is badly damaged!)
      const dmgPenalty = this.damage >= 70 ? 1.35 : 1.0;
      this.patience = Math.max(0, this.patience - this.patienceDrainRate * dmgPenalty * dt);

      const dst = CITY_LANDMARKS[this.dropoffLmIdx];
      const dist = Math.hypot(this.playerX - dst.x, this.playerZ - dst.z);
      if (dist < 12.0 && speedKmh < 12) {
        this.ridePhase = 'alighting';
        this.rideTimer = 0;
        this.beaconRing.visible = false;
        this.beaconPillar.visible = false;
        const door = this.getLeftDoorPos();
        const lx = -Math.cos(this.playerYaw);
        const lz = Math.sin(this.playerYaw);
        this.paxSeatedGroup.visible = false;
        this.paxStartPos.set(door.x, this.playerY + 0.06, door.z);
        this.paxCurbTarget.set(door.x + lx * 2.1, this.playerY + 0.14, door.z + lz * 2.1);
        this.paxGroup.visible = true;
        this.paxGroup.scale.setScalar(1.0);
        this.paxGroup.position.set(door.x + (this.playerX - door.x) * 0.4, this.playerY + 0.24, door.z + (this.playerZ - door.z) * 0.4);
      }
    } else if (this.ridePhase === 'alighting') {
      this.rideTimer += dt;
      const u = Math.min(1, this.rideTimer / 1.65);
      this.playerSpeed *= 0.85;
      const door = this.getLeftDoorPos();
      // ALWAYS full real human scale (1.0) — realistic crouch-and-step-down exit!
      this.paxGroup.scale.setScalar(1.0);
      if (u < 0.36) {
        const c = u / 0.36;
        const ec = c * c * (3 - 2 * c);
        this.paxGroup.position.set(
          this.playerX + (door.x - this.playerX) * (0.4 + ec * 0.6),
          this.playerY + 0.24 - ec * 0.18,
          this.playerZ + (door.z - this.playerZ) * (0.4 + ec * 0.6),
        );
        this.paxGroup.rotation.y = Math.atan2(door.x - this.playerX, door.z - this.playerZ);
        resetPose();
        if (torso) torso.rotation.x = 0.44 * (1 - ec);
        if (hipL) hipL.rotation.x = -1.15 * (1 - ec);
        if (hipR) hipR.rotation.x = -1.1 * (1 - ec);
        if (kneeL) kneeL.rotation.x = 1.1 * (1 - ec);
        if (kneeR) kneeR.rotation.x = 1.05 * (1 - ec);
      } else {
        const w = (u - 0.36) / 0.64;
        const ew = w * w * (3 - 2 * w);
        this.paxGroup.position.set(
          door.x + (this.paxCurbTarget.x - door.x) * ew,
          this.playerY + 0.06 + ew * 0.08,
          door.z + (this.paxCurbTarget.z - door.z) * ew,
        );
        this.paxGroup.rotation.y = Math.atan2(this.paxCurbTarget.x - door.x, this.paxCurbTarget.z - door.z);
        applyWalkCycle(this.rideTimer * 10, 0.5);
      }
      if (u >= 1) {
        this.ridePhase = 'paying';
        this.rideTimer = 0;
        const happy = this.patience > 8;
        if (happy) {
          this.streak = Math.min(10, this.streak + 1);
          if (this.streak > this.bestStreak) this.bestStreak = this.streak;
        } else {
          this.streak = 0;
        }
        const streakBonus = Math.min(0.75, Math.max(0, this.streak - 1) * 0.15);
        const speedTip = this.patience >= 55 ? 18 : this.patience >= 25 ? 10 : 0;
        const weatherTip = this.weather === 'monsoon' ? 22 : this.weather === 'night' ? 14 : 8;
        const baseTip = happy ? Math.round((speedTip + weatherTip) * (this.isVip ? 1.85 : 1) * (1 + streakBonus)) : 0;
        const total = this.fareMeter + baseTip;
        if (total > this.bestSingleFare) this.bestSingleFare = total;
        this.shiftCash += total;
        this.ridesDone += 1;
        if (this.isVip && happy) this.vipDrops += 1;
        this.updateContracts();

        this.lastPayout = {
          fare: this.fareMeter,
          tip: baseTip,
          destName: CITY_LANDMARKS[this.dropoffLmIdx].name,
          isVip: this.isVip,
          streak: this.streak,
          happy,
        };
        this.onEarnCash?.(total);
        this.moneyFxGroup.visible = true;
        if (happy) {
          this.setPaxCue(
            this.isVip ? `Semma fast! +₹${baseTip} VIP tip!` : this.streak >= 2 ? `${this.streak}× Streak! Thanks anna!` : 'Thanks anna! Safe drive!',
            'ரொம்ப நன்றிண்ணா! பார்த்துப் போங்க!',
            3.0,
          );
          if (this.opts.callouts) soundEngine.speakEvent(this.isVip || this.streak >= 2 ? 'nearMiss' : 'patrolClear');
          soundEngine.refuelChime();
        } else {
          this.setPaxCue('Too slow, anna! No tip this time.', 'ரொம்ப லேட் ஆயிருச்சுண்ணா!', 3.0);
          if (this.opts.callouts) soundEngine.speakEvent('rushWave');
        }
      }
    } else if (this.ridePhase === 'paying') {
      this.rideTimer += dt;
      this.playerSpeed *= 0.85;
      this.paxGroup.rotation.y = Math.atan2(this.playerX - this.paxGroup.position.x, this.playerZ - this.paxGroup.position.z);
      resetPose();
      const handWave = Math.min(1, this.rideTimer / 0.35);
      if (shR) shR.rotation.x = -1.45 * handWave + Math.sin(this.rideTimer * 5) * 0.1;
      if (elR) elR.rotation.x = -0.25;
      if (head && this.rideTimer > 1.35) head.rotation.x = Math.sin((this.rideTimer - 1.35) * 4.5) * 0.22;

      const arc = Math.min(1, Math.max(0, (this.rideTimer - 0.3) / 1.15));
      const ea = arc * arc * (3 - 2 * arc);
      const handX = this.paxGroup.position.x + Math.sin(this.paxGroup.rotation.y) * 0.48;
      const handZ = this.paxGroup.position.z + Math.cos(this.paxGroup.rotation.y) * 0.48;
      this.moneyFxGroup.position.set(
        handX + (this.playerX - handX) * ea,
        1.18 + Math.sin(ea * PI) * 0.72,
        handZ + (this.playerZ - handZ) * ea,
      );
      this.moneyFxGroup.rotation.y = this.worldTime * 4.2;
      if (this.rideTimer >= 2.2) {
        this.moneyFxGroup.visible = false;
        this.lastPayout = null;
        this.setupPickup((this.dropoffLmIdx + 1) % CITY_LANDMARKS.length);
      }
    }

    // Check proximity to City Petrol Bunks & Filter Coffee Stalls
    if (this.pitMenuCooldown > 0) this.pitMenuCooldown = Math.max(0, this.pitMenuCooldown - dt);
    if (this.pitMenu === 'none' && this.pitMenuCooldown <= 0 && speedKmh < 10 && this.ridePhase !== 'boarding' && this.ridePhase !== 'alighting' && this.ridePhase !== 'paying') {
      for (const ps of CITY_PIT_STOPS) {
        const stopPadX = ps.x + Math.sin(ps.rotY) * 4.8;
        const stopPadZ = ps.z + Math.cos(ps.rotY) * 4.8;
        if (Math.hypot(this.playerX - stopPadX, this.playerZ - stopPadZ) < 6.8) {
          this.pitMenu = ps.kind;
          this.paused = true;
          this.playerSpeed = 0;
          break;
        }
      }
    }

    this.updateRoadGpsArrows();
  }

  public setWeather(w: ShiftWeather): void {
    this.weather = w;
    this.applyWeather(w);
    this.forceSnap = true;
    this.drawMinimap();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    this.forceSnap = true;
  }

  public toggleCamera(): void {
    this.helmetCam = !this.helmetCam;
  }

  public dispatchTrain(): void {
    this.train.dispatchNow(this.playerX);
    soundEngine.horn();
  }

  public closePitMenu(): void {
    this.pitMenu = 'none';
    this.pitMenuCooldown = 4.0;
    this.paused = false;
    this.forceSnap = true;
  }

  public buyFuel(costRupees: number, targetPct: number): void {
    if (costRupees > 0) this.onEarnCash?.(-costRupees);
    this.fuel = Math.min(100, Math.max(this.fuel, targetPct));
    this.lowFuelWarned = false;
    this.pitStopsUsed += 1;
    this.onPitStopUsed?.();
    soundEngine.refuelChime();
    if (this.opts.callouts) soundEngine.speakEvent('refuel');
    this.setPaxCue(`Refueled to ${Math.round(this.fuel)}%!`, 'டேங்க் ஃபுல் ஆச்சுண்ணா!', 2.8);
    this.closePitMenu();
  }

  public repairBike(costRupees: number): void {
    if (costRupees > 0) this.onEarnCash?.(-costRupees);
    this.damage = 0;
    this.pitStopsUsed += 1;
    this.onPitStopUsed?.();
    soundEngine.refuelChime();
    if (this.opts.callouts) soundEngine.speakEvent('repair');
    this.setPaxCue('Vehicle repaired 100%!', 'வண்டி ரெடிண்ணா!', 2.8);
    this.closePitMenu();
  }

  public orderCoffee(costRupees: number, relief: number): void {
    if (costRupees > 0) this.onEarnCash?.(-costRupees);
    this.patience = Math.min(100, this.patience + Math.round(relief * 0.6));
    this.damage = Math.max(0, this.damage - (relief >= 40 ? 15 : 0));
    this.pitStopsUsed += 1;
    this.onPitStopUsed?.();
    soundEngine.refuelChime();
    if (this.opts.callouts) soundEngine.speakEvent('coffee');
    this.setPaxCue('Fresh Kovai Filter Kaapi! Energy up!', 'சூடான பில்டர் காபி! செம!', 2.8);
    this.closePitMenu();
  }

  private updateContracts(): void {
    for (const c of this.contracts) {
      if (c.done) continue;
      if (c.id === 'rides') c.progress = Math.min(c.goal, this.ridesDone);
      else if (c.id === 'vip') c.progress = Math.min(c.goal, this.vipDrops);
      else if (c.id === 'districts') c.progress = Math.min(c.goal, this.districtsVisitedThisShift.size);
      if (c.progress >= c.goal) {
        c.done = true;
        this.shiftCash += c.reward;
        this.onEarnCash?.(c.reward);
        this.onContractComplete?.();
        soundEngine.refuelChime();
        this.landmarkToast = { name: `CONTRACT: ${c.label}`, tamil: 'இலக்கு முடிந்தது!', bonus: c.reward };
        this.landmarkToastTimer = 3.8;
      }
    }
  }

  private checkLandmarkDiscovery(): void {
    const curDist = getDistrictAt(this.playerX, this.playerZ);
    if (!this.districtsVisitedThisShift.has(curDist.id)) {
      this.districtsVisitedThisShift.add(curDist.id);
      this.updateContracts();
    }
    for (let i = 0; i < CITY_LANDMARKS.length; i++) {
      const lm = CITY_LANDMARKS[i];
      if (this.visitedLandmarks.has(lm.id)) continue;
      if (Math.hypot(this.playerX - lm.x, this.playerZ - lm.z) < 32) {
        this.visitedLandmarks.add(lm.id);
        this.shiftCash += 100;
        this.onEarnCash?.(100);
        this.onVisitLandmark?.(lm.id);
        soundEngine.refuelChime();
        this.landmarkToast = { name: lm.name, tamil: lm.tamil, bonus: 100 };
        this.landmarkToastTimer = 3.8;
        this.forceSnap = true;
        break;
      }
    }
  }

  public jumpToLandmark(landmarkId: string): void {
    const idx = CITY_LANDMARKS.findIndex((l) => l.id === landmarkId);
    if (idx < 0) return;
    const lm = CITY_LANDMARKS[idx];
    this.startLmIdx = idx;
    this.playerX = lm.x;
    this.playerY = 0;
    this.playerZ = lm.z;
    this.playerYaw = lm.yaw;
    this.playerPitch = 0;
    this.onFlyoverId = null;
    this.playerSpeed = 0;
    this.steerAngle = 0;
    this.leanAngle = 0;
    this.gpsLastPhase = '';
    this.paused = false;
    this.forceSnap = true;
    this.checkLandmarkDiscovery();
    this.drawMinimap();
  }

  public restartShift(): void {
    const startLm = CITY_LANDMARKS[this.startLmIdx] ?? CITY_LANDMARKS[0];
    this.playerX = startLm.x;
    this.playerY = 0;
    this.playerZ = startLm.z;
    this.playerYaw = startLm.yaw;
    this.playerPitch = 0;
    this.onFlyoverId = null;
    this.paxSeatedGroup.visible = false;
    this.playerSpeed = 0;
    this.steerAngle = 0;
    this.leanAngle = 0;
    this.shiftTimeLeft = this.shiftMode === 'free' ? null : 600;
    this.shiftEnded = false;
    this.shiftEndFired = false;
    this.shiftCash = 0;
    this.ridesDone = 0;
    this.vipDrops = 0;
    this.pitStopsUsed = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.bestSingleFare = 0;
    this.fuel = 100;
    this.damage = 0;
    this.lowFuelWarned = false;
    this.pitMenu = 'none';
    this.pitMenuCooldown = 0;
    this.lastPayout = null;
    this.districtsVisitedThisShift.clear();
    this.districtsVisitedThisShift.add(startLm.district);
    this.contracts = [
      { id: 'rides', label: 'Complete 3 rides', progress: 0, goal: 3, reward: 150, done: false },
      { id: 'vip', label: 'Finish 1 VIP rush', progress: 0, goal: 1, reward: 175, done: false },
      { id: 'districts', label: 'Explore 3 districts', progress: 0, goal: 3, reward: 120, done: false },
    ];
    this.paused = false;
    this.gpsLastPhase = '';
    this.forceSnap = true;
    this.setupPickup((this.startLmIdx + 1) % CITY_LANDMARKS.length);
  }

  public honk(): void {
    if (this.hornCooldown > 0) return;
    this.hornCooldown = 1.1;
    soundEngine.horn();
    for (const t of this.traffic) {
      if (Math.hypot(t.x - this.playerX, t.z - this.playerZ) < 20) {
        t.speed = Math.max(0, t.speed - 2.5);
      }
    }
  }

  private applyWeather(w: ShiftWeather): void {
    (this.sky.material as THREE.MeshBasicMaterial).map = this.skyTextures[w];
    (this.sky.material as THREE.MeshBasicMaterial).needsUpdate = true;
    this.sky.visible = true;
    this.scene.environment = this.envMaps[w];

    const wetVal = w === 'monsoon' ? 1 : 0;
    const nightVal = w === 'night' ? 1 : 0;
    this.roadUniforms.uWet.value = wetVal;
    this.roadUniforms.uNight.value = nightVal;
    const roadRough = w === 'monsoon' ? 0.24 : w === 'night' ? 0.56 : w === 'evening' ? 0.8 : 0.86;
    const roadEnvInt = w === 'monsoon' ? 1.55 : w === 'night' ? 1.05 : 0.9;
    this.asphaltMat.roughness = roadRough;
    this.asphaltMat.envMapIntensity = roadEnvInt;
    for (const m of this.roadMatCache.values()) {
      m.roughness = roadRough;
      m.envMapIntensity = roadEnvInt;
    }
    this.contactShadowMat.opacity = w === 'monsoon' ? 0.42 : w === 'night' ? 0.55 : 0.72;

    if (w === 'morning') {
      this.sun.intensity = 1.92;
      this.sun.color.set(0xfff1cf);
      this.sun.position.set(140, 120, 60);
      this.hemi.intensity = 1.38;
      this.hemi.color.set(0xc8e8ff);
      this.hemi.groundColor.set(0x6e6858);
      this.scene.environmentIntensity = 0.95;
      this.scene.background = new THREE.Color(0x88bfe6);
      (this.scene.fog as THREE.FogExp2).color.set(0xcbe2f0);
      (this.scene.fog as THREE.FogExp2).density = 0.0028;
      this.roadUniforms.uSkyReflect.value.set(0x8dbce0);
      this.renderer.toneMappingExposure = 1.08;
      this.rainPoints.visible = false;
      this.headSpot.intensity = 0;
    } else if (w === 'evening') {
      this.sun.intensity = 1.72;
      this.sun.color.set(0xffc38c);
      this.sun.position.set(110, 74, 95);
      this.hemi.intensity = 1.24;
      this.hemi.color.set(0xffd8c2);
      this.hemi.groundColor.set(0x5c4a3e);
      this.scene.environmentIntensity = 0.98;
      this.scene.background = new THREE.Color(0xa67e78);
      (this.scene.fog as THREE.FogExp2).color.set(0xbc8c7c);
      (this.scene.fog as THREE.FogExp2).density = 0.0038;
      this.roadUniforms.uSkyReflect.value.set(0xc89a82);
      this.renderer.toneMappingExposure = 1.06;
      this.rainPoints.visible = false;
      this.headSpot.intensity = 1.1;
    } else if (w === 'monsoon') {
      this.sun.intensity = 0.78;
      this.sun.color.set(0xbcd0e4);
      this.sun.position.set(80, 130, 80);
      this.hemi.intensity = 1.02;
      this.hemi.color.set(0x98aec2);
      this.hemi.groundColor.set(0x363d46);
      this.scene.environmentIntensity = 1.08;
      this.scene.background = new THREE.Color(0x4f5e6c);
      (this.scene.fog as THREE.FogExp2).color.set(0x5b6a78);
      (this.scene.fog as THREE.FogExp2).density = 0.0064;
      this.roadUniforms.uSkyReflect.value.set(0x4a5d6e);
      this.renderer.toneMappingExposure = 1.02;
      this.rainPoints.visible = true;
      this.headSpot.intensity = 2.4;
    } else {
      // Night
      this.sun.intensity = 0.44;
      this.sun.color.set(0x88a8f0);
      this.sun.position.set(-90, 120, -60);
      this.hemi.intensity = 0.62;
      this.hemi.color.set(0x58769e);
      this.hemi.groundColor.set(0x1f2532);
      this.scene.environmentIntensity = 0.82;
      this.scene.background = new THREE.Color(0x0b1224);
      (this.scene.fog as THREE.FogExp2).color.set(0x101c32);
      (this.scene.fog as THREE.FogExp2).density = 0.0052;
      this.roadUniforms.uSkyReflect.value.set(0x1d2c46);
      this.renderer.toneMappingExposure = 1.08;
      this.rainPoints.visible = false;
      this.headSpot.intensity = 4.6;
    }
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private registerImpact(severity: number, targetType?: number): void {
    if (this.impactCooldown > 0 || severity < 0.28) return;
    this.impactCooldown = 1.1;
    this.damage = Math.min(100, this.damage + Math.round(severity * 11));
    if (this.ridePhase === 'dropoff') {
      this.patience = Math.max(0, this.patience - Math.round(severity * 14));
      this.setPaxCue('Easy anna! Watch the traffic!', 'ஏனுங்கண்ணா! பாத்து ஓட்டுங்க!', 2.6);
    }
    if (this.opts.callouts) {
      soundEngine.contact(false, 0, targetType);
    }
  }

  private resolveCollisions(nx: number, nz: number, radius = 0.85): [number, number] {
    let x = Math.max(-316, Math.min(316, nx));
    let z = Math.max(-406, Math.min(406, nz));
    const impactSpd = Math.abs(this.playerSpeed);
    for (const c of this.colliders) {
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        const dl = Math.abs(x + radius - c.minX);
        const dr = Math.abs(c.maxX - (x - radius));
        const dt = Math.abs(z + radius - c.minZ);
        const db = Math.abs(c.maxZ - (z - radius));
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) x = c.minX - radius;
        else if (m === dr) x = c.maxX + radius;
        else if (m === dt) z = c.minZ - radius;
        else z = c.maxZ + radius;
        if (impactSpd > 7.5) this.registerImpact(Math.min(1, (impactSpd - 6) / 14));
        this.playerSpeed *= 0.82;
      }
    }
    return [x, z];
  }

  private resolveVehicleCollisions(nx: number, nz: number, pRadius: number): [number, number] {
    // Tight physical rectangular (OBB) collision matching real vehicle dimensions — smooth overtaking with zero invisible wall!
    let x = nx;
    let z = nz;
    const impactSpd = Math.abs(this.playerSpeed);
    const pHalfW = Math.min(0.95, pRadius * 0.72);
    const pHalfL = this.opts.bike === 'pajero' ? 1.85 : this.opts.bike === 'auto' ? 1.12 : 0.92;
    for (const t of this.traffic) {
      const dims = VEHICLE_DIM[t.type] || [1.7, 3.6];
      const hw = dims[0] * 0.5 + pHalfW;
      const hl = dims[1] * 0.5 + pHalfL;
      const dx = x - t.x;
      const dz = z - t.z;
      const halfX = t.axis === 'NS' ? hw : hl;
      const halfZ = t.axis === 'NS' ? hl : hw;
      const ox = halfX - Math.abs(dx);
      const oz = halfZ - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        const isLateral = (t.axis === 'NS' && ox < oz) || (t.axis === 'EW' && oz < ox);
        if (ox < oz) {
          x += (dx >= 0 ? ox : -ox) + (dx >= 0 ? 0.02 : -0.02);
        } else {
          z += (dz >= 0 ? oz : -oz) + (dz >= 0 ? 0.02 : -0.02);
        }
        if (isLateral) {
          this.playerSpeed *= 0.94;
          if (impactSpd > 10) this.registerImpact(0.32, t.type);
        } else {
          if (impactSpd > 5.5) this.registerImpact(Math.min(1, impactSpd / 16), t.type);
          this.playerSpeed *= 0.55;
          t.speed = Math.max(0, t.speed * 0.45);
        }
      }
    }
    return [x, z];
  }

  /** Builds working 3-aspect overhead Indian traffic signals (RED / AMBER / GREEN) at all major intersections */
  private buildTrafficSignals(): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.55, metalness: 0.6 });
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.7 });
    const intersections: Array<[number, number, number, number, number]> = [
      [0, 0, 12, 11, 0],
      [0, -140, 12, 10, 6],
      [0, 140, 12, 10, 12],
      [0, 270, 12, 10, 4],
      [-140, 0, 9, 11, 9],
      [140, 0, 9, 11, 15],
      [-140, -140, 9, 10, 3],
      [-300, 0, 9, 11, 5],
      [300, 0, 10, 11, 11],
      [140, 140, 9, 10, 14],
      [0, 390, 12, 9, 8],
    ];

    const makeHead = (parent: THREE.Group, x: number, y: number, z: number, rotY: number) => {
      const head = new THREE.Group();
      head.position.set(x, y, z);
      head.rotation.y = rotY;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.85, 0.42), boxMat);
      head.add(body);
      const lensGeo = new THREE.CircleGeometry(0.2, 14);
      const red = new THREE.Mesh(lensGeo, this.sigOffRed);
      red.position.set(0, 0.56, 0.22);
      const amber = new THREE.Mesh(lensGeo, this.sigOffAmber);
      amber.position.set(0, 0, 0.22);
      const green = new THREE.Mesh(lensGeo, this.sigOffGreen);
      green.position.set(0, -0.56, 0.22);
      head.add(red, amber, green);
      // Mirror on back side so opposing drivers see the signal clearly too
      const backR = new THREE.Mesh(lensGeo, this.sigOffRed);
      backR.position.set(0, 0.56, -0.22);
      backR.rotation.y = PI;
      const backA = new THREE.Mesh(lensGeo, this.sigOffAmber);
      backA.position.set(0, 0, -0.22);
      backA.rotation.y = PI;
      const backG = new THREE.Mesh(lensGeo, this.sigOffGreen);
      backG.position.set(0, -0.56, -0.22);
      backG.rotation.y = PI;
      head.add(backR, backA, backG);
      parent.add(head);
      return { red, amber, green, backR, backA, backG };
    };

    for (const [ix, iz, halfW, halfD, offset] of intersections) {
      const g = new THREE.Group();
      g.position.set(ix, 0, iz);

      // Tall overhead gantry pole (SW corner facing NS traffic, NE corner facing EW traffic)
      const poleNS = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.8, 8), poleMat);
      poleNS.position.set(-halfW - 1.2, 3.4, halfD + 1.2);
      const armNS = new THREE.Mesh(new THREE.BoxGeometry(halfW * 0.9, 0.22, 0.22), poleMat);
      armNS.position.set(-halfW * 0.55, 6.45, halfD + 1.2);
      g.add(poleNS, armNS);
      const nsHead = makeHead(g, -halfW * 0.35, 6.1, halfD + 1.2, 0);

      const poleEW = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.8, 8), poleMat);
      poleEW.position.set(halfW + 1.2, 3.4, -halfD - 1.2);
      const armEW = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, halfD * 0.9), poleMat);
      armEW.position.set(halfW + 1.2, 6.45, -halfD * 0.55);
      g.add(poleEW, armEW);
      const ewHead = makeHead(g, halfW + 1.2, 6.1, -halfD * 0.35, PI / 2);

      // Also add bright low corner posts on opposite corners for clear cockpit visibility
      const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.2, 8), poleMat);
      post2.position.set(halfW + 1.2, 2.1, halfD + 1.2);
      const post3 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.2, 8), poleMat);
      post3.position.set(-halfW - 1.2, 2.1, -halfD - 1.2);
      g.add(post2, post3);

      this.scene.add(g);
      this.signals.push({ x: ix, z: iz, halfW, halfD, offset, ns: nsHead, ew: ewHead });
    }
  }

  private getSignalState(offset: number): { ns: 'red' | 'amber' | 'green'; ew: 'red' | 'amber' | 'green' } {
    const phase = (this.worldTime + offset) % 24;
    if (phase < 9) return { ns: 'green', ew: 'red' };
    if (phase < 12) return { ns: 'amber', ew: 'red' };
    if (phase < 21) return { ns: 'red', ew: 'green' };
    return { ns: 'red', ew: 'amber' };
  }

  private updateTrafficSignals(): void {
    for (let i = 0; i < this.signals.length; i++) {
      const s = this.signals[i];
      const st = this.getSignalState(s.offset);
      let frameSt = this._sigFrameState[i];
      if (!frameSt) {
        frameSt = { ns: st.ns, ew: st.ew };
        this._sigFrameState[i] = frameSt;
      } else {
        frameSt.ns = st.ns;
        frameSt.ew = st.ew;
      }
      let last = this._sigLastState[i];
      if (!last) {
        last = { ns: '', ew: '' };
        this._sigLastState[i] = last;
      }
      if (last.ns !== st.ns) {
        last.ns = st.ns;
        const rMat = st.ns === 'red' ? this.sigOnRed : this.sigOffRed;
        const aMat = st.ns === 'amber' ? this.sigOnAmber : this.sigOffAmber;
        const gMat = st.ns === 'green' ? this.sigOnGreen : this.sigOffGreen;
        s.ns.red.material = rMat;
        s.ns.backR.material = rMat;
        s.ns.amber.material = aMat;
        s.ns.backA.material = aMat;
        s.ns.green.material = gMat;
        s.ns.backG.material = gMat;
      }
      if (last.ew !== st.ew) {
        last.ew = st.ew;
        const rMat = st.ew === 'red' ? this.sigOnRed : this.sigOffRed;
        const aMat = st.ew === 'amber' ? this.sigOnAmber : this.sigOffAmber;
        const gMat = st.ew === 'green' ? this.sigOnGreen : this.sigOffGreen;
        s.ew.red.material = rMat;
        s.ew.backR.material = rMat;
        s.ew.amber.material = aMat;
        s.ew.backA.material = aMat;
        s.ew.green.material = gMat;
        s.ew.backG.material = gMat;
      }
    }
  }

  private updateTraffic(dt: number, gatesClosed: ReadonlyArray<boolean>): void {
    const sigCount = this.signals.length;
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      let stop = false;

      // Stop smoothly before closed railway LC gate matched by road X coordinate (outer roads have no gate!)
      if (t.axis === 'NS') {
        const road = CITY_NS_ROADS[t.roadIdx];
        for (let gi = 0; gi < GANDHIPURAM_LEVEL_CROSSINGS.length; gi++) {
          const lc = GANDHIPURAM_LEVEL_CROSSINGS[gi];
          if (gatesClosed[gi] && Math.abs(lc.x - road.pos) < 8) {
            const dGate = lc.z - t.z;
            if ((t.dir === -1 && dGate < -9 && dGate > -28) || (t.dir === 1 && dGate > 9 && dGate < 28)) {
              stop = true;
            }
            break;
          }
        }
      }

      // Stop smoothly behind white zebra crossing on RED / AMBER intersection signals (cached phase!)
      if (!stop) {
        for (let si = 0; si < sigCount; si++) {
          const sig = this.signals[si];
          const st = this._sigFrameState[si];
          if (!st) continue;
          if (t.axis === 'NS' && Math.abs(t.x - sig.x) < sig.halfW + 1 && st.ns !== 'green') {
            const distStop = (sig.z - t.z) * t.dir;
            if (distStop > sig.halfD + 2.5 && distStop < sig.halfD + 12.5) {
              stop = true;
              break;
            }
          } else if (t.axis === 'EW' && Math.abs(t.z - sig.z) < sig.halfD + 1 && st.ew !== 'green') {
            const distStop = (sig.x - t.x) * t.dir;
            if (distStop > sig.halfW + 2.5 && distStop < sig.halfW + 12.5) {
              stop = true;
              break;
            }
          }
        }
      }

      // Tight same-lane corridor check for player (prevents cross-traffic deadlocking intersections!)
      if (t.axis === 'NS') {
        const ahead = (this.playerZ - t.z) * t.dir;
        if (Math.abs(this.playerX - t.x) < 2.2 && ahead > 0 && ahead < (t.type === 1 || t.type >= 10 ? 10.5 : 7.0)) {
          stop = true;
        }
      } else {
        const ahead = (this.playerX - t.x) * t.dir;
        if (Math.abs(this.playerZ - t.z) < 2.2 && ahead > 0 && ahead < (t.type === 1 || t.type >= 10 ? 10.5 : 7.0)) {
          stop = true;
        }
      }
      // Same-lane following check against other AI vehicles heading the SAME direction (no intersection deadlock!)
      for (let j = 0; j < this.traffic.length; j++) {
        if (i === j) continue;
        const o = this.traffic[j];
        if (o.axis !== t.axis || o.dir !== t.dir) continue;
        if (t.axis === 'NS' && Math.abs(o.x - t.x) < 2.1) {
          const ahead = (o.z - t.z) * t.dir;
          const minGap = t.type === 1 || o.type === 1 || t.type >= 10 || o.type >= 10 ? 11.5 : 6.6;
          if (ahead > 0 && ahead < minGap) { stop = true; break; }
        } else if (t.axis === 'EW' && Math.abs(o.z - t.z) < 2.1) {
          const ahead = (o.x - t.x) * t.dir;
          const minGap = t.type === 1 || o.type === 1 || t.type >= 10 || o.type >= 10 ? 11.5 : 6.6;
          if (ahead > 0 && ahead < minGap) { stop = true; break; }
        }
      }

      t.speed += ((stop ? 0 : t.maxSpeed) - t.speed) * Math.min(1, dt * 3.8);
      if (t.axis === 'NS') {
        t.z += t.dir * t.speed * dt;
        const r = CITY_NS_ROADS[t.roadIdx];
        // Strict turn-around INSIDE road bounds so NO bus/auto/car EVER enters a building or sidewalk!
        if (t.z < r.min + 14 || t.z > r.max - 14) {
          t.dir = t.z < r.min + 14 ? 1 : -1;
          t.z = Math.max(r.min + 14, Math.min(r.max - 14, t.z));
          const laneOff = (r.width * 0.5 + r.medianW * 0.5) * 0.5;
          t.x = r.pos + (t.dir === -1 ? -laneOff : laneOff);
          t.yaw = t.dir === -1 ? 0 : PI;
        }
      } else {
        t.x += t.dir * t.speed * dt;
        const r = CITY_EW_ROADS[t.roadIdx];
        // Strict turn-around INSIDE road bounds so NO bus/auto/car EVER enters a building or sidewalk!
        if (t.x < r.min + 16 || t.x > r.max - 16) {
          t.dir = t.x < r.min + 16 ? 1 : -1;
          t.x = Math.max(r.min + 16, Math.min(r.max - 16, t.x));
          const laneOff = (r.width * 0.5 + r.medianW * 0.5) * 0.5;
          t.z = r.pos + (t.dir === 1 ? -laneOff : laneOff);
          t.yaw = t.dir === 1 ? -PI / 2 : PI / 2;
        }
      }
      t.mesh.position.set(t.x, 0, t.z);
      t.mesh.rotation.y = t.yaw;
    }
  }

  private getCurrentStreet(): { name: string; tamil: string; turnHint: string } {
    if (this.onFlyoverId) {
      const f = FLYOVER_DEFS.find((d) => d.id === this.onFlyoverId);
      if (f) {
        return {
          name: `${f.name} (Elevated)`,
          tamil: f.tamil,
          turnHint: `ELEVATED ${Math.round(this.playerY)}m · CRUISE OVER JUNCTIONS`,
        };
      }
    }
    if (Math.abs(this.playerX - 70) < 12 && this.playerZ > 276 && this.playerZ < 384) {
      return {
        name: 'Floating Bridge · Valankulam',
        tamil: 'மிதக்கும் பாலம் · வாலாங்குளம்',
        turnHint: 'STRAIGHT TO MARINE DRIVE / UKKADAM BYPASS',
      };
    }
    let bestName = 'Gandhipuram Main Blvd';
    let bestTamil = 'காந்திபுரம் முதன்மை சாலை';
    let bestDist = Infinity;
    for (const r of CITY_NS_ROADS) {
      const d = Math.abs(this.playerX - r.pos);
      if (d < bestDist) {
        bestDist = d;
        bestName = r.name;
        bestTamil = r.tamil;
      }
    }
    for (const r of CITY_EW_ROADS) {
      const d = Math.abs(this.playerZ - r.pos);
      if (d < bestDist) {
        bestDist = d;
        bestName = r.name;
        bestTamil = r.tamil;
      }
    }
    // Helpful turn cue near intersections, toll plaza, flyover or U-turn breaks
    let turnHint = '';
    for (const ns of CITY_NS_ROADS) {
      for (const ew of CITY_EW_ROADS) {
        if (Math.hypot(this.playerX - ns.pos, this.playerZ - ew.pos) < 32) {
          turnHint = 'TURN LEFT · STRAIGHT · TURN RIGHT';
          break;
        }
      }
    }
    if (!turnHint && Math.abs(this.playerX - 300) < 16 && Math.abs(this.playerZ + 72) < 32) {
      turnHint = 'KANIYUR TOLL · USE OPEN FASTAG LANES';
    }
    if (!turnHint && Math.abs(this.playerZ + 140) < 16 && this.playerX > 12 && this.playerX < 120) {
      turnHint = 'GANDHIPURAM FLYOVER OVERHEAD';
    }
    if (!turnHint && Math.abs(Math.abs(this.playerZ) - 70) < 12) turnHint = 'U-TURN OPENING AHEAD';
    if (!turnHint && Math.abs(this.playerZ - GANDHIPURAM_RAILWAY_Z) < 42) turnHint = 'RAILWAY LEVEL CROSSING (25 COACHES)';
    return { name: bestName, tamil: bestTamil, turnHint };
  }

  private drawMinimap(): void {
    const cv = this.minimapCanvas;
    const ctx = this.minimapCtx;
    if (!cv || !ctx) return;
    const size = cv.width;
    const r = size * 0.5;
    const scale = 0.28;
    const px = this.playerX;
    const pz = this.playerZ;
    const trainInfo = this.lastTrainInfo;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 3, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = this.weather === 'night' ? '#171d26' : this.weather === 'morning' ? '#627c90' : '#2d2a25';
    ctx.fillRect(0, 0, size, size);

    ctx.translate(r, r);
    ctx.rotate(this.playerYaw);

    // Highlight current Surge 1.75× district cleanly on radar
    const surgeD = COIMBATORE_DISTRICTS[this.surgeIdx];
    if (surgeD) {
      ctx.fillStyle = 'rgba(246, 201, 39, 0.16)';
      ctx.fillRect(
        (surgeD.minX - px) * scale,
        (surgeD.minZ - pz) * scale,
        (surgeD.maxX - surgeD.minX) * scale,
        (surgeD.maxZ - surgeD.minZ) * scale,
      );
    }

    // Valankulam Lake blue water body (split cleanly around the drivable Floating Bridge!)
    ctx.fillStyle = '#1e76a8';
    ctx.fillRect((-130 - px) * scale, (282 - pz) * scale, 194 * scale, 98 * scale);
    ctx.fillRect((76 - px) * scale, (282 - pz) * scale, 212 * scale, 98 * scale);

    // Outer structured Coimbatore districts (Vadavalli, BrookeFields, R.S. Puram, Ukkadam Market, Peelamedu, Race Course, Lakshmi Mills, Thudiyalur, Tea Factory)
    ctx.fillStyle = this.weather === 'night' ? '#242b36' : '#4a4236';
    ctx.fillRect((-288 - px) * scale, (-128 - pz) * scale, 136 * scale, 115 * scale); // Vadavalli / TNAU
    ctx.fillRect((-288 - px) * scale, (13 - pz) * scale, 136 * scale, 115 * scale); // BrookeFields Mall
    ctx.fillRect((-288 - px) * scale, (152 - pz) * scale, 136 * scale, 106 * scale); // R.S. Puram DB Rd
    ctx.fillRect((-288 - px) * scale, (282 - pz) * scale, 136 * scale, 92 * scale); // Ukkadam Bus Stand & Periyar Market
    ctx.fillRect((-129 - px) * scale, (-379 - pz) * scale, 115 * scale, 93 * scale); // Thudiyalur / GN Mills
    ctx.fillRect((14 - px) * scale, (-379 - pz) * scale, 115 * scale, 93 * scale); // Nilgiri Tea Factory
    ctx.fillRect((152 - px) * scale, (-128 - pz) * scale, 135 * scale, 115 * scale); // Peelamedu / Fun Republic / KMCH
    ctx.fillRect((152 - px) * scale, (152 - pz) * scale, 135 * scale, 106 * scale); // Lakshmi Mills / LuLu / IT Towers

    // Lush green Race Course oval park + VOC Park + Ooty foothills green tint
    ctx.fillStyle = '#2e7d45';
    ctx.fillRect((-130 - px) * scale, (152 - pz) * scale, 117 * scale, 106 * scale);
    ctx.fillRect((152 - px) * scale, (13 - pz) * scale, 135 * scale, 115 * scale);
    ctx.fillStyle = '#1f5e3e';
    ctx.fillRect((-180 - px) * scale, (-440 - pz) * scale, 360 * scale, 50 * scale);

    // Race Course terracotta jogging loop outline
    ctx.strokeStyle = '#d48252';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse((219 - px) * scale, (70 - pz) * scale, 48 * scale, 36 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner city blocks (aligned with NE/SE pit stop recesses!)
    ctx.fillStyle = this.weather === 'night' ? '#272f3a' : '#534a3d';
    ctx.fillRect((-131 - px) * scale, (-130 - pz) * scale, 119 * scale, 119 * scale);
    ctx.fillRect((14.5 - px) * scale, (-130 - pz) * scale, 116.5 * scale, 119 * scale);
    ctx.fillRect((-131 - px) * scale, (11 - pz) * scale, 119 * scale, 119 * scale);
    ctx.fillRect((14.5 - px) * scale, (11 - pz) * scale, 116.5 * scale, 119 * scale);
    ctx.fillRect((13 - px) * scale, (152 - pz) * scale, 117 * scale, 106 * scale);

    // BIG 54m x 96m Gandhipuram Central Bus Stand pad (15 bays!)
    ctx.fillStyle = '#1b6aa8';
    ctx.fillRect((-68 - px) * scale, (-118 - pz) * scale, 54 * scale, 96 * scale);

    // Wide divided road grid + green medians
    for (let i = 0; i < CITY_NS_ROADS.length; i++) {
      const road = CITY_NS_ROADS[i];
      ctx.fillStyle = '#d4b46c';
      ctx.fillRect((road.pos - road.width * 0.5 - px) * scale, (road.min - pz) * scale, road.width * scale, (road.max - road.min) * scale);
      ctx.fillStyle = '#3b6d2c';
      ctx.fillRect((road.pos - road.medianW * 0.5 - px) * scale, (road.min + 14 - pz) * scale, road.medianW * scale, (road.max - road.min - 28) * scale);
    }
    for (let i = 0; i < CITY_EW_ROADS.length; i++) {
      const road = CITY_EW_ROADS[i];
      ctx.fillStyle = '#d4b46c';
      ctx.fillRect((road.min - px) * scale, (road.pos - road.width * 0.5 - pz) * scale, (road.max - road.min) * scale, road.width * scale);
      if (road.medianW > 0) {
        ctx.fillStyle = '#3b6d2c';
        ctx.fillRect((road.min + 14 - px) * scale, (road.pos - road.medianW * 0.5 - pz) * scale, (road.max - road.min - 28) * scale, road.medianW * scale);
      }
    }

    // Highlight BOTH drivable elevated flyovers on radar!
    ctx.fillStyle = '#9aa6b4';
    for (const f of FLYOVER_DEFS) {
      ctx.fillRect((f.xStart - px) * scale, (f.z - f.halfW - pz) * scale, (f.xEnd - f.xStart) * scale, f.halfW * 2 * scale);
    }

    // Drivable Valankulam Floating Bridge spanning cleanly across the lake!
    ctx.fillStyle = '#c88d4b';
    ctx.fillRect((64.3 - px) * scale, (270 - pz) * scale, 11.4 * scale, 120 * scale);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect((64.3 - px) * scale, (270 - pz) * scale, 11.4 * scale, 120 * scale);

    // Railway tracks + live 25-coach Express train
    ctx.strokeStyle = '#9aa6b4';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo((-320 - px) * scale, (GANDHIPURAM_RAILWAY_Z - pz) * scale);
    ctx.lineTo((320 - px) * scale, (GANDHIPURAM_RAILWAY_Z - pz) * scale);
    ctx.stroke();

    if (trainInfo.trainActive) {
      ctx.strokeStyle = '#ff4d2e';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo((trainInfo.trainTailX - px) * scale, (GANDHIPURAM_RAILWAY_Z - pz) * scale);
      ctx.lineTo((trainInfo.trainFrontX - px) * scale, (GANDHIPURAM_RAILWAY_Z - pz) * scale);
      ctx.stroke();
    }

    // Traffic dots (zero allocation!)
    ctx.fillStyle = '#ffe27a';
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      const dx = (t.x - px) * scale;
      const dz = (t.z - pz) * scale;
      if (dx * dx + dz * dz > r * r * 1.1) continue;
      ctx.beginPath();
      ctx.arc(dx, dz, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pit stops (orange = Petrol Bunk, cyan = Filter Kaapi Stall)
    for (let i = 0; i < CITY_PIT_STOPS.length; i++) {
      const ps = CITY_PIT_STOPS[i];
      ctx.fillStyle = ps.kind === 'petrol' ? '#ff8c2b' : '#36d9b8';
      ctx.beginPath();
      ctx.arc((ps.x - px) * scale, (ps.z - pz) * scale, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f1412';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Crisp GPS route line
    const targetCol = this.isVip
      ? '#ff5630'
      : this.ridePhase === 'pickup' || this.ridePhase === 'boarding'
      ? '#f6c927'
      : '#28d17c';
    const path = this.gpsPathCache;
    if (path.length >= 2) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < path.length; i++) {
        const mx = (path[i].x - px) * scale;
        const my = (path[i].z - pz) * scale;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.strokeStyle = 'rgba(12,14,16,0.88)';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = targetCol;
      ctx.lineWidth = 3.8;
      ctx.stroke();
    }

    // Active pickup / drop-off beacon pin
    const activeLm = CITY_LANDMARKS[this.ridePhase === 'pickup' || this.ridePhase === 'boarding' ? this.pickupLmIdx : this.dropoffLmIdx];
    ctx.fillStyle = targetCol;
    ctx.beginPath();
    ctx.arc((activeLm.x - px) * scale, (activeLm.z - pz) * scale, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f1412';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Landmark pins
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < CITY_LANDMARKS.length; i++) {
      const lm = CITY_LANDMARKS[i];
      ctx.beginPath();
      ctx.arc((lm.x - px) * scale, (lm.z - pz) * scale, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = this.isVip ? '#ff5630' : '#f6c927';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(r, r, r - 2.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#d82828';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r, r - 8);
    ctx.lineTo(r + 5.5, r + 6.5);
    ctx.lineTo(r, r + 2.8);
    ctx.lineTo(r - 5.5, r + 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private loop = (ts: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    const frameMs = ts - this.lastTs;
    const dt = Math.min(0.05, Math.max(0.001, frameMs / 1000));
    this.lastTs = ts;

    if (this.paused) {
      if (this.forceSnap) {
        this.forceSnap = false;
        this.emitSnapshot();
      }
      this.renderer.render(this.scene, this.cam);
      return;
    }

    // Automatic dynamic resolution scaler when quality === 'auto' (smooth 60 FPS on mobile & older GPUs!)
    if (!this.isSoftwareGl && this.opts.quality === 'auto' && frameMs > 4 && frameMs < 200) {
      this.emaFrameMs = this.emaFrameMs * 0.92 + frameMs * 0.08;
      if (ts - this.lastScaleAdjustTs > 1500) {
        this.lastScaleAdjustTs = ts;
        if (this.emaFrameMs > 23 && this.dynScale > 0.68) {
          this.dynScale = Math.max(0.68, this.dynScale - 0.08);
          this.applyQualitySettings();
        } else if (this.emaFrameMs < 17.5 && this.dynScale < 1.0) {
          this.dynScale = Math.min(1.0, this.dynScale + 0.06);
          this.applyQualitySettings();
        }
      }
    }

    this.worldTime += dt;
    if (this.hornCooldown > 0) this.hornCooldown = Math.max(0, this.hornCooldown - dt);
    if (this.impactCooldown > 0) this.impactCooldown = Math.max(0, this.impactCooldown - dt);

    // 360° Vehicle Controls + Fuel & Damage physics (limp speed when empty so player can reach a bunk!)
    const baseMaxFwd = this.opts.bike === 'pajero' ? 25 : this.opts.bike === 'auto' ? 19 : 23;
    const dmgScale = this.damage >= 70 ? 0.78 : 1.0;
    const maxFwd = this.fuel <= 0 ? 4.4 : baseMaxFwd * dmgScale;
    const throttle = this.keys.Up ? 1 : 0;
    const brake = this.keys.Down ? 1 : 0;
    const steerIn = (this.keys.Left ? 1 : 0) - (this.keys.Right ? 1 : 0) - (this.keys.wheel || 0);

    // Gentle fuel consumption while driving (slightly higher for SUV)
    if (Math.abs(this.playerSpeed) > 0.5) {
      const burn = this.opts.bike === 'pajero' ? 0.24 : this.opts.bike === 'auto' ? 0.16 : 0.13;
      this.fuel = Math.max(0, this.fuel - burn * (throttle ? 1.25 : 0.45) * dt);
      if (this.fuel <= 18 && !this.lowFuelWarned) {
        this.lowFuelWarned = true;
        this.setPaxCue('Low fuel! Stop at a Petrol Bunk', 'பெட்ரோல் கம்மியா இருக்குண்ணா!', 3.6);
        if (this.opts.callouts) soundEngine.speakEvent('lowFuel');
      }
    }

    if (throttle) {
      this.playerSpeed = Math.min(maxFwd, this.playerSpeed + 12.5 * dt);
    } else if (brake) {
      if (this.playerSpeed > 0.6) {
        this.playerSpeed = Math.max(0, this.playerSpeed - 18.5 * dt);
      } else {
        this.playerSpeed = Math.max(-7.5, this.playerSpeed - 8.5 * dt);
      }
    } else {
      this.playerSpeed *= Math.pow(0.28, dt);
      if (Math.abs(this.playerSpeed) < 0.08) this.playerSpeed = 0;
    }

    this.steerAngle += (steerIn - this.steerAngle) * Math.min(1, dt * 8.5);
    const turnRate = (this.playerSpeed >= 0 ? 1 : -1) * Math.min(1, Math.abs(this.playerSpeed) / 3.5) * 1.95;
    this.playerYaw += this.steerAngle * turnRate * dt;

    const prevZ = this.playerZ;
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    let nx = this.playerX + fx * this.playerSpeed * dt;
    let nz = this.playerZ + fz * this.playerSpeed * dt;

    // Closed railway LC gate blocks crossing cleanly!
    const gateCheck = this.train.isBlockedByGate(nx, nz, prevZ);
    if (gateCheck.blocked) {
      nz = gateCheck.clampZ;
      this.playerSpeed *= 0.25;
    }

    const pRad = this.opts.bike === 'pajero' ? 1.15 : this.opts.bike === 'auto' ? 0.92 : 0.78;
    // Skip ground vehicle & pier collisions while elevated smoothly above ground traffic on a flyover!
    if (this.onFlyoverId) {
      const f = FLYOVER_DEFS.find((d) => d.id === this.onFlyoverId)!;
      this.playerX = nx;
      this.playerZ = Math.max(f.z - f.halfW + 0.95, Math.min(f.z + f.halfW - 0.95, nz));
      if (this.playerX < f.xStart - 0.6 || this.playerX > f.xEnd + 0.6) {
        this.onFlyoverId = null;
        this.playerY = 0;
        this.playerPitch = 0;
      } else {
        const info = evalFlyoverDeck(f, this.playerX);
        this.playerY = info.y + 0.04;
        const slopeFwd = info.slopeX * fx;
        this.playerPitch += (Math.atan(slopeFwd) - this.playerPitch) * Math.min(1, dt * 10);
      }
    } else {
      [nx, nz] = this.resolveVehicleCollisions(nx, nz, pRad);
      [this.playerX, this.playerZ] = this.resolveCollisions(nx, nz, pRad);
      // Latch cleanly onto either drivable elevated flyover when entering its sloped ramp!
      for (const f of FLYOVER_DEFS) {
        if (Math.abs(this.playerZ - f.z) < f.halfW - 0.6) {
          const nearWest = this.playerX >= f.xStart && this.playerX <= f.xStart + 9.0;
          const nearEast = this.playerX <= f.xEnd && this.playerX >= f.xEnd - 9.0;
          if (nearWest || nearEast) {
            this.onFlyoverId = f.id;
            break;
          }
        }
      }
      const br = evalFloatingBridgeHeight(this.playerX, this.playerZ);
      this.playerY = br.y > 0 ? br.y + 0.04 : 0.04;
      const brPitch = br.y > 0 ? Math.atan(br.slopeZ * fz) : 0;
      this.playerPitch += (brPitch - this.playerPitch) * Math.min(1, dt * 10);
    }

    this.leanAngle += (-this.steerAngle * Math.min(1, Math.abs(this.playerSpeed) / 14) * (this.opts.bike === 'auto' ? 0.12 : 0.28) - this.leanAngle) * Math.min(1, dt * 7);

    this.player.position.set(this.playerX, this.playerY, this.playerZ);
    this.player.rotation.order = 'YXZ';
    this.player.rotation.set(this.playerPitch, this.playerYaw, this.leanAngle);

    // Move tight texel-snapped sun shadow frustum with player when shadows are active!
    if (this.sun.castShadow) {
      const snap = 2.0;
      const sx = Math.round(this.playerX / snap) * snap;
      const sz = Math.round(this.playerZ / snap) * snap;
      this.sun.target.position.set(sx, 0, sz);
      this.sun.position.set(sx + 55, 88, sz + 42);
    }

    // Headlight spotlight & analytic asphalt headlight beam uniform track vehicle forward
    this.roadUniforms.uHead.value.set(this.playerX, 0.9, this.playerZ);
    this.roadUniforms.uForward.value.set(fx, fz);
    if (this.headSpot.intensity > 0) {
      this.headSpot.position.set(this.playerX, 1.35, this.playerZ);
      this.headTarget.position.set(this.playerX + fx * 22, 0.3, this.playerZ + fz * 22);
    }

    // Pooled additive glow sprites around nearest streetlamps & player headlight/taillights at dusk/monsoon/night
    let gIdx = 0;
    const showHalos = this.weather !== 'morning';
    if (showHalos && this.glowSprites.length > 0) {
      const isNight = this.weather === 'night';
      const lampSize = isNight ? 4.4 : this.weather === 'monsoon' ? 2.8 : 2.1;
      const headSp = this.glowSprites[gIdx++];
      headSp.visible = true;
      headSp.material = this.glowHeadMat;
      headSp.position.set(this.playerX + fx * 1.6, 0.85, this.playerZ + fz * 1.6);
      headSp.scale.setScalar(isNight ? 2.6 : 1.5);
      if (gIdx < this.glowSprites.length && (isNight || brake)) {
        const tailSp = this.glowSprites[gIdx++];
        tailSp.visible = true;
        tailSp.material = this.glowRedMat;
        tailSp.position.set(this.playerX - fx * 1.4, 0.78, this.playerZ - fz * 1.4);
        tailSp.scale.setScalar(brake ? 1.85 : 1.15);
      }
      const maxLampDistSq = isNight ? 6400 : 3800;
      for (let i = 0; i < this.lampTransforms.length && gIdx < this.glowSprites.length; i++) {
        const lt = this.lampTransforms[i];
        const dx = lt.x - this.playerX;
        const dz = lt.z - this.playerZ;
        if (dx * dx + dz * dz > maxLampDistSq) continue;
        const sp = this.glowSprites[gIdx++];
        sp.visible = true;
        sp.material = this.glowWarmMat;
        sp.position.set(lt.x, 5.45, lt.z);
        sp.scale.setScalar(lampSize);
      }
    }
    for (; gIdx < this.glowSprites.length; gIdx++) {
      this.glowSprites[gIdx].visible = false;
    }

    // Update 25-coach train, LC gates, 3-aspect traffic signals, AI traffic, smart pedestrians, smoke & REAL-WORLD RIDE LOOP!
    const trainInfo = this.train.update(dt, this.worldTime, this.weather === 'night', this.playerX, this.playerZ);
    this.lastTrainInfo.trainActive = trainInfo.trainActive;
    this.lastTrainInfo.trainFrontX = trainInfo.trainFrontX;
    this.lastTrainInfo.trainTailX = trainInfo.trainTailX;
    this.lastTrainInfo.nearestGateClosed = trainInfo.nearestGateClosed;
    this.lastTrainInfo.nearestGateName = trainInfo.nearestGateName;
    this.lastTrainInfo.nearestGateDist = trainInfo.nearestGateDist;
    if (trainInfo.hornTrigger) soundEngine.horn();

    this.updateTrafficSignals();
    for (let i = 0; i < trainInfo.gates.length; i++) this._gatesClosedBuf[i] = trainInfo.gates[i].closed;
    this.updateTraffic(dt, this._gatesClosedBuf);
    this.updateRideLoop(dt);
    this.districtAnim?.update(this.worldTime, dt, this.weather);
    this.surgeTimer -= dt;
    if (this.surgeTimer <= 0) {
      this.surgeTimer = 180;
      this.surgeIdx = (this.surgeIdx + 1) % COIMBATORE_DISTRICTS.length;
      const sd = COIMBATORE_DISTRICTS[this.surgeIdx];
      this.landmarkToast = { name: `SURGE 1.75× · ${sd.name}`, tamil: sd.tamil, bonus: 0 };
      this.landmarkToastTimer = 3.6;
    }
    if (this.landmarkToastTimer > 0) {
      this.landmarkToastTimer = Math.max(0, this.landmarkToastTimer - dt);
      if (this.landmarkToastTimer === 0) this.landmarkToast = null;
    }
    if ((this.pedFrame & 7) === 0) this.checkLandmarkDiscovery();

    // 2D distance-culled pedestrian animation (throttled to every other frame on light quality!)
    this.pedFrame++;
    if (!this.lightQuality || (this.pedFrame & 1) === 0) {
      updateSmartPedestrians(
        this.smartPeds,
        this.lightQuality ? dt * 2 : dt,
        this.worldTime,
        this.playerZ,
        this.lightQuality,
        this.playerX,
      );
    }

    // Distance-culled smoke puffs (< 85m)
    for (let i = 0; i < this.smoke.length; i++) {
      const sm = this.smoke[i];
      const dx = sm.mesh.position.x - this.playerX;
      const dz = sm.mesh.position.z - this.playerZ;
      if (dx * dx + dz * dz > 7225) continue;
      const cyc = (this.worldTime * 0.65 + sm.phase) % 1;
      sm.mesh.position.y = sm.baseY + cyc * 1.9;
      sm.mesh.scale.setScalar(0.18 + cyc * 0.45);
    }

    // Rain follows player
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(this.playerX, 0, this.playerZ);
      const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] -= 26 * dt;
        if (arr[i] < 0) arr[i] = 28;
      }
      posAttr.needsUpdate = true;
    }

    // Cached rider head/torso visibility toggle for cockpit view
    if (this._riderHead) this._riderHead.visible = !this.helmetCam;
    if (this._riderTorso) this._riderTorso.visible = !this.helmetCam;

    // Smooth Chase or True First-Person Cockpit Camera
    if (this.helmetCam) {
      let eyeX = 0;
      let eyeY = 1.32;
      let eyeZ = 0.14;
      let lookY = 0.66;
      let targetFov = 74;
      if (this.opts.bike === 'auto') {
        eyeX = 0;
        eyeY = 1.18;
        eyeZ = -0.14;
        lookY = 1.0;
        targetFov = 74;
      } else if (this.opts.bike === 'pajero') {
        eyeX = 0.39;
        eyeY = 1.41;
        eyeZ = -0.05;
        lookY = 0.94;
        targetFov = 70;
      }
      if (Math.abs(this.cam.fov - targetFov) > 0.2) {
        this.cam.fov = targetFov;
        this.cam.updateProjectionMatrix();
      }
      this.player.updateMatrixWorld(true);
      const eyeWorld = this.player.localToWorld(this._eyeTmp.set(eyeX, eyeY, eyeZ));
      const lookWorld = this.player.localToWorld(this._lookTmp.set(eyeX - this.steerAngle * 0.85, lookY, -12));
      this.cam.position.copy(eyeWorld);
      this.cam.lookAt(lookWorld);
    } else {
      const targetFov = this.opts.bike === 'pajero' ? 58 : 60;
      if (Math.abs(this.cam.fov - targetFov) > 0.2) {
        this.cam.fov = targetFov;
        this.cam.updateProjectionMatrix();
      }
      const back = this.opts.bike === 'pajero' ? 5.6 : this.opts.bike === 'auto' ? 4.4 : 3.9;
      const baseCamY = this.opts.bike === 'pajero' ? 2.55 : this.opts.bike === 'auto' ? 2.18 : 1.98;
      this._camDesiredTmp.set(
        this.playerX - fx * back,
        this.playerY + baseCamY,
        this.playerZ - fz * back,
      );
      this.cam.position.lerp(this._camDesiredTmp, Math.min(1, dt * 8.5));
      this.cam.lookAt(
        this.playerX + fx * 6.5,
        this.playerY + (this.opts.bike === 'pajero' ? 1.25 : 1.1),
        this.playerZ + fz * 6.5,
      );
    }

    this.sky.position.set(this.playerX, 0, this.playerZ);
    this.renderer.render(this.scene, this.cam);

    // Draw rotating minimap directly onto canvas at ~12 Hz (ZERO React re-render cost!)
    if (ts - this.lastMapTs > 80) {
      this.lastMapTs = ts;
      this.drawMinimap();
    }

    // Throttle React HUD snapshot updates (~7 Hz) for buttery 60 FPS driving!
    if (this.forceSnap || ts - this.lastSnapTs > 140) {
      this.forceSnap = false;
      this.lastSnapTs = ts;
      this.emitSnapshot();
    }
  };

  private emitSnapshot(): void {
    const st = this.getCurrentStreet();
    this.streetCacheName = st.name;
    this.streetCacheTamil = st.tamil;
    this.streetCacheTurn = st.turnHint;
    const speedKmh = Math.round(Math.abs(this.playerSpeed) * 3.6);
    const gear = this.playerSpeed < -0.3 ? -1 : speedKmh < 1 ? 0 : Math.min(5, Math.floor(speedKmh / 15) + 1);
    const activeLm = CITY_LANDMARKS[this.ridePhase === 'pickup' || this.ridePhase === 'boarding' ? this.pickupLmIdx : this.dropoffLmIdx];
    let nearestPit = CITY_PIT_STOPS[0];
    let nearestPitDist = Infinity;
    for (let i = 0; i < CITY_PIT_STOPS.length; i++) {
      const ps = CITY_PIT_STOPS[i];
      const d = Math.hypot(this.playerX - ps.x, this.playerZ - ps.z);
      if (d < nearestPitDist) {
        nearestPitDist = d;
        nearestPit = ps;
      }
    }
    const curDist = getDistrictAt(this.playerX, this.playerZ);
    const surgeD = COIMBATORE_DISTRICTS[this.surgeIdx] ?? COIMBATORE_DISTRICTS[0];
    const surgeBonusActive =
      CITY_LANDMARKS[this.pickupLmIdx]?.district === surgeD.id ||
      CITY_LANDMARKS[this.dropoffLmIdx]?.district === surgeD.id;
    this.onSnapshot({
      speedKmh,
      gear,
      streetName: this.streetCacheName,
      streetTamil: this.streetCacheTamil,
      districtId: curDist.id,
      districtName: curDist.name,
      districtTamil: curDist.tamil,
      districtColor: curDist.color,
      surgeDistrictId: surgeD.id,
      surgeDistrictName: surgeD.name,
      surgeBonusActive,
      visitedCount: this.visitedLandmarks.size,
      totalLandmarks: CITY_LANDMARKS.length,
      contracts: this.contracts.map((c) => ({ ...c })),
      landmarkToast: this.landmarkToast,
      x: this.playerX,
      z: this.playerZ,
      yaw: this.playerYaw,
      weather: this.weather,
      shiftMode: this.shiftMode,
      shiftTimeLeft: this.shiftTimeLeft,
      shiftEnded: this.shiftEnded,
      shiftCash: this.shiftCash,
      ridesDone: this.ridesDone,
      vipDrops: this.vipDrops,
      pitStopsUsed: this.pitStopsUsed,
      streak: this.streak,
      bestStreak: this.bestStreak,
      bestSingleFare: this.bestSingleFare,
      isVip: this.isVip,
      patience: Math.round(this.patience),
      fuel: Math.round(this.fuel),
      damage: Math.round(this.damage),
      pitMenu: this.pitMenu,
      nearestPitName: nearestPit.name,
      nearestPitKind: nearestPit.kind,
      nearestPitDist: Math.round(nearestPitDist),
      paxBanner: this.paxBanner,
      paxBannerTamil: this.paxBannerTamil,
      ridePhase: this.ridePhase,
      targetName: activeLm.name,
      targetTamil: activeLm.tamil,
      targetX: activeLm.x,
      targetZ: activeLm.z,
      targetDist: Math.round(Math.hypot(this.playerX - activeLm.x, this.playerZ - activeLm.z)),
      gpsPath: this.gpsPathCache,
      fareMeter: this.fareMeter,
      lastPayout: this.lastPayout,
      trainActive: this.lastTrainInfo.trainActive,
      trainFrontX: this.lastTrainInfo.trainFrontX,
      trainTailX: this.lastTrainInfo.trainTailX,
      nearestGateClosed: this.lastTrainInfo.nearestGateClosed,
      nearestGateName: this.lastTrainInfo.nearestGateName,
      nearestGateDist: Math.round(this.lastTrainInfo.nearestGateDist),
      turnHint: this.streetCacheTurn,
      trafficDots: this._trafficDotsBuf,
      hornReady: this.hornCooldown <= 0,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.minimapCanvas = null;
    this.minimapCtx = null;

    // Safely dispose ONLY engine-owned resources (never shared gAssets/models singletons!)
    const disposeCachedMap = (cache: Map<number | string, THREE.MeshStandardMaterial>) => {
      for (const m of cache.values()) {
        m.map?.dispose();
        m.dispose();
      }
      cache.clear();
    };
    disposeCachedMap(this.curbMatCache);
    disposeCachedMap(this.roadMatCache);
    disposeCachedMap(this.turfMatCache);
    disposeCachedMap(this.slabMatCache);
    for (const tex of Object.values(this.skyTextures)) tex.dispose();
    this.curbBaseTex.dispose();
    this.grassMat.map?.dispose();
    this.grassMat.dispose();
    this.asphaltMat.map?.dispose();
    this.asphaltMat.dispose();
    this.sidewalkMat.map?.dispose();
    this.sidewalkMat.dispose();
    this.curbMat.dispose();
    this.curbTopMat.dispose();
    this.capTopMat.dispose();
    this.lampMat.dispose();
    this.poleMat.dispose();
    this.dashWhiteMat.dispose();
    this.yellowArrowMat.dispose();
    this.gpsArrowPickupMat.map?.dispose();
    this.gpsArrowPickupMat.dispose();
    this.gpsArrowDropMat.map?.dispose();
    this.gpsArrowDropMat.dispose();
    this.sigOffRed.dispose();
    this.sigOffAmber.dispose();
    this.sigOffGreen.dispose();
    this.sigOnRed.dispose();
    this.sigOnAmber.dispose();
    this.sigOnGreen.dispose();
    this.sky.geometry.dispose();
    (this.sky.material as THREE.Material).dispose();
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
    this.beaconRing.geometry.dispose();
    (this.beaconRing.material as THREE.Material).dispose();
    this.beaconPillar.geometry.dispose();
    (this.beaconPillar.material as THREE.Material).dispose();
    for (const tex of Object.values(this.envMaps)) tex.dispose();
    this.groundTex.dispose();
    this.groundMat.dispose();
    this.contactShadowGeo.dispose();
    this.contactShadowTex.dispose();
    this.contactShadowMat.dispose();
    this.glowTex.dispose();
    this.glowWarmMat.dispose();
    this.glowHeadMat.dispose();
    this.glowRedMat.dispose();

    this.districtAnim?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
