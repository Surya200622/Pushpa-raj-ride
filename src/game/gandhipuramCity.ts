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
  GANDHIPURAM_LEVEL_CROSSINGS,
  GANDHIPURAM_RAILWAY_Z,
  createGandhipuramTrainSystem,
  type GandhipuramTrainSystem,
} from './gandhipuramTrain';
import { VEHICLE_DIM } from './sim';
import { soundEngine } from './sound';
import { getTexturePack } from './textures';
import type { BikeCC, GameOptions, InputKeys } from './types';
import type { ShiftModeKind, ShiftWeather } from '../components/ShiftModeModal';

const PI = Math.PI;

export interface CityRoadAxis {
  name: string;
  tamil: string;
  pos: number;
  width: number;
  medianW: number;
  dir: 'NS' | 'EW';
  min: number;
  max: number;
}

export const CITY_NS_ROADS: ReadonlyArray<CityRoadAxis> = [
  { name: 'Brookebond Road', tamil: 'ப்ரூக்பாண்ட் சாலை', pos: -140, width: 18, medianW: 2.0, dir: 'NS', min: -286, max: 154 },
  { name: 'Gandhipuram Main Blvd', tamil: 'காந்திபுரம் முதன்மை சாலை', pos: 0, width: 24, medianW: 2.6, dir: 'NS', min: -286, max: 154 },
  { name: 'Avinashi Feeder Road', tamil: 'அவிநாசி இணைப்பு சாலை', pos: 140, width: 18, medianW: 2.0, dir: 'NS', min: -286, max: 154 },
];

export const CITY_EW_ROADS: ReadonlyArray<CityRoadAxis> = [
  { name: 'North Station Loop', tamil: 'வடக்கு ரயில்வே சாலை', pos: -275, width: 18, medianW: 2.0, dir: 'EW', min: -152, max: 152 },
  { name: '100 Feet Road', tamil: '100 அடி சாலை', pos: -140, width: 20, medianW: 2.2, dir: 'EW', min: -152, max: 152 },
  { name: 'Cross Cut Market Rd', tamil: 'கிராஸ் கட் சாலை', pos: 0, width: 22, medianW: 2.4, dir: 'EW', min: -152, max: 152 },
  { name: 'Town Hall Road', tamil: 'டவுன் ஹால் சாலை', pos: 140, width: 20, medianW: 2.2, dir: 'EW', min: -152, max: 152 },
];

export const CITY_LANDMARKS: ReadonlyArray<{ id: string; name: string; tamil: string; x: number; z: number; yaw: number; pickupX: number; pickupZ: number }> = [
  { id: 'busstand', name: 'Gandhipuram Bus Stand', tamil: 'மத்திய பேருந்து நிலையம்', x: -6.2, z: -64, yaw: 0, pickupX: -12.6, pickupZ: -64 },
  { id: 'gandhipuram', name: 'Cross Cut Market', tamil: 'கிராஸ் கட் சந்தை', x: -5.5, z: 42, yaw: 0, pickupX: -12.6, pickupZ: 42 },
  { id: 'brookefields', name: 'BrookeFields Mall', tamil: 'ப்ரூக்ஃபீல்ட்ஸ் மால்', x: -135, z: 38, yaw: 0, pickupX: -131.5, pickupZ: 38 },
  { id: 'townhall', name: 'Town Hall Clock Tower', tamil: 'டவுன் ஹால்', x: -5.5, z: 136, yaw: PI * 0.5, pickupX: 12.6, pickupZ: 126 },
  { id: 'hundredfeet', name: '100 Feet Road', tamil: '100 அடி சாலை', x: 54, z: -145, yaw: -PI * 0.5, pickupX: 54, pickupZ: -130.5 },
  { id: 'lcgate', name: 'Gandhipuram LC Gate', tamil: 'ரயில்வே கேட்', x: -5.5, z: -178, yaw: 0, pickupX: -12.6, pickupZ: -176 },
  { id: 'brookebond', name: 'Brookebond Road', tamil: 'ப்ரூக்பாண்ட் சாலை', x: -135, z: -68, yaw: 0, pickupX: -131.5, pickupZ: -68 },
  { id: 'avinashi', name: 'Avinashi Feeder Rd', tamil: 'அவிநாசி இணைப்பு', x: 135, z: 46, yaw: 0, pickupX: 131.5, pickupZ: 46 },
];

export type RidePhase = 'pickup' | 'boarding' | 'dropoff' | 'alighting' | 'paying';

interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface GandhipuramCitySnapshot {
  speedKmh: number;
  gear: number;
  streetName: string;
  streetTamil: string;
  x: number;
  z: number;
  yaw: number;
  weather: ShiftWeather;
  shiftMode: ShiftModeKind;
  shiftTimeLeft: number | null;
  shiftCash: number;
  ridesDone: number;
  ridePhase: RidePhase;
  targetName: string;
  targetTamil: string;
  targetX: number;
  targetZ: number;
  targetDist: number;
  gpsPath: Array<{ x: number; z: number }>;
  fareMeter: number;
  lastPayout: { fare: number; tip: number; destName: string } | null;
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
  private playerZ = 42;
  private playerYaw = 0; // 0 = facing -Z (North)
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
  private fareMeter = 0;
  private rideDistance = 0;
  private lastPayout: { fare: number; tip: number; destName: string } | null = null;
  private pickupLmIdx = 0;
  private dropoffLmIdx = 1;
  private paxGroup: THREE.Group;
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
  private disposed = false;
  private paused = false;

  private grassMat: THREE.MeshStandardMaterial;
  private asphaltMat: THREE.MeshStandardMaterial;
  private sidewalkMat: THREE.MeshStandardMaterial;
  private curbBaseTex: THREE.CanvasTexture;
  private curbMat: THREE.MeshStandardMaterial;
  private zebraMat: THREE.MeshBasicMaterial;
  private dashWhiteMat: THREE.MeshBasicMaterial;
  private yellowArrowMat: THREE.MeshBasicMaterial;
  private headSpot: THREE.SpotLight;
  private headTarget = new THREE.Object3D();
  private _eyeTmp = new THREE.Vector3();
  private _lookTmp = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    opts: GameOptions,
    keys: InputKeys,
    landmarkStart: string | undefined,
    shiftMode: ShiftModeKind,
    initialWeather: ShiftWeather,
    onSnapshot: (snap: GandhipuramCitySnapshot) => void,
    onEarnCash?: (amount: number) => void,
  ) {
    this.container = container;
    this.opts = opts;
    this.keys = keys;
    this.onSnapshot = onSnapshot;
    this.onEarnCash = onEarnCash;
    this.shiftMode = shiftMode;
    this.shiftTimeLeft = shiftMode === 'free' ? null : 600;
    this.weather = initialWeather;
    // Default to first-person cockpit view for Auto-Rickshaw
    this.helmetCam = opts.bike === 'auto' ? true : opts.view === 'helmet';

    const startLmIdx = Math.max(0, CITY_LANDMARKS.findIndex((l) => l.id === landmarkStart));
    const startLm = CITY_LANDMARKS[startLmIdx] ?? CITY_LANDMARKS[0];
    this.playerX = startLm.x;
    this.playerZ = startLm.z;
    this.playerYaw = startLm.yaw;
    this.pickupLmIdx = (startLmIdx + 1) % CITY_LANDMARKS.length;
    this.dropoffLmIdx = (startLmIdx + 2) % CITY_LANDMARKS.length;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9b797a);
    this.scene.fog = new THREE.FogExp2(0xa88278, 0.0044);

    this.cam = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      460,
    );

    this.hemi = new THREE.HemisphereLight(0xffdfd0, 0x5c5048, 1.32);
    this.sun = new THREE.DirectionalLight(0xffc996, 1.58);
    this.sun.position.set(110, 140, 80);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 20;
    this.sun.shadow.camera.far = 380;
    const d = 140;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.scene.add(this.hemi, this.sun);

    this.skyTextures = {
      morning: this.makeSkyDomeTex('morning'),
      evening: this.makeSkyDomeTex('evening'),
      night: this.makeSkyDomeTex('night'),
      monsoon: this.makeSkyDomeTex('monsoon'),
    };
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(420, 28, 18),
      new THREE.MeshBasicMaterial({ map: this.skyTextures[this.weather], side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.scene.add(this.sky);

    // Shared materials — clean line-free weathered asphalt (ZERO baked-in criss-cross highway stripes!)
    const pack = getTexturePack();
    const gAssets = getGandhipuramAssets();
    const grassTex = this.makeMedianGrassTex();
    this.grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96 });
    const cityAsphaltTex = this.makeCleanAsphaltTex();
    this.asphaltMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cityAsphaltTex,
      roughness: 0.88,
      metalness: 0.04,
    });
    const swTex = pack.routeSidewalks[0].clone();
    swTex.wrapS = swTex.wrapT = THREE.RepeatWrapping;
    swTex.needsUpdate = true;
    this.sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xe6dfd2,
      map: swTex,
      roughness: 0.9,
    });
    this.curbBaseTex = makeHorizontalCurbTex();
    this.curbMat = new THREE.MeshStandardMaterial({ map: this.curbBaseTex, roughness: 0.78 });
    this.zebraMat = gAssets.zebraMat;
    this.dashWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf4f0e6, transparent: true, opacity: 0.88 });
    this.yellowArrowMat = new THREE.MeshBasicMaterial({ color: 0xf6c927, transparent: true, opacity: 0.92 });

    // Base city ground plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 1600),
      new THREE.MeshStandardMaterial({ color: 0x5c4f44, roughness: 0.98 }),
    );
    ground.rotation.x = -PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Build wide divided 360° roads, symmetric grass medians, U-turn breaks, corner curbs & zebra crossings!
    this.buildRoadNetwork();
    // Build city blocks: big trees, gated apartment walls, corner shops, street food stalls & landmarks!
    this.buildAllCityBlocks();
    // BIG Iconic Gandhipuram Central Bus Stand terminus plaza with 6 bays & parked TNSTC buses!
    this.buildGandhipuramCentralBusStand();
    // Ported REAL 25-coach Southern Railway Express running cleanly OUTSIDE every building!
    this.train = createGandhipuramTrainSystem(this.scene);
    // Live AI traffic cruising on left side of EVERY boulevard & turning cleanly at intersections!
    this.spawnTraffic();
    // Rain particles
    this.rainPoints = this.buildRainSystem();
    this.scene.add(this.rainPoints);

    // Real-world ride pickup/drop-off passenger + pulsing ring beacon + floating ₹ payment animation!
    this.paxGroup = buildPedestrian(701);
    this.scene.add(this.paxGroup);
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

    // Player vehicle
    this.player = this.buildPlayerVehicle(opts.bike);
    this.player.position.set(this.playerX, 0, this.playerZ);
    this.player.rotation.y = this.playerYaw;
    this.scene.add(this.player);

    // Headlight spotlight for dusk/night/monsoon
    this.headSpot = new THREE.SpotLight(0xffe6b0, 0, 42, 0.56, 0.55, 1.3);
    this.scene.add(this.headSpot, this.headTarget);
    this.headSpot.target = this.headTarget;

    this.applyWeather(this.weather);

    window.addEventListener('resize', this.handleResize);
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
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
      const grad = g.createLinearGradient(0, 0, 0, h);
      if (mode === 'morning') {
        grad.addColorStop(0, '#2e76c4');
        grad.addColorStop(0.38, '#6caee3');
        grad.addColorStop(0.68, '#b8ddf2');
        grad.addColorStop(0.86, '#eef3dc');
        grad.addColorStop(1, '#fff6d6');
      } else if (mode === 'evening') {
        grad.addColorStop(0, '#3a4668');
        grad.addColorStop(0.28, '#806274');
        grad.addColorStop(0.55, '#cb806c');
        grad.addColorStop(0.76, '#ee9f6a');
        grad.addColorStop(1, '#ffd092');
      } else if (mode === 'night') {
        grad.addColorStop(0, '#070b18');
        grad.addColorStop(0.42, '#0d1730');
        grad.addColorStop(0.78, '#172544');
        grad.addColorStop(1, '#223354');
      } else {
        // Monsoon dramatic overcast storm sky
        grad.addColorStop(0, '#2b3542');
        grad.addColorStop(0.45, '#465464');
        grad.addColorStop(0.78, '#647280');
        grad.addColorStop(1, '#84909a');
      }
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      if (mode === 'morning') {
        const sun = g.createRadialGradient(w * 0.62, h * 0.56, 10, w * 0.62, h * 0.56, 175);
        sun.addColorStop(0, 'rgba(255,252,226,0.96)');
        sun.addColorStop(0.28, 'rgba(255,244,198,0.48)');
        sun.addColorStop(1, 'rgba(255,244,198,0)');
        g.fillStyle = sun;
        g.fillRect(0, 0, w, h);
        // Fluffy crisp morning clouds
        g.fillStyle = 'rgba(255,255,255,0.52)';
        for (const [cx, cy, rw, rh] of [[0.2, 0.28, 95, 22], [0.46, 0.22, 115, 26], [0.78, 0.3, 88, 20]]) {
          g.beginPath();
          g.ellipse(w * cx, h * cy, rw, rh, 0, 0, PI * 2);
          g.fill();
        }
      } else if (mode === 'evening') {
        const sun = g.createRadialGradient(w * 0.5, h * 0.65, 10, w * 0.5, h * 0.65, 210);
        sun.addColorStop(0, 'rgba(255,228,162,0.92)');
        sun.addColorStop(0.36, 'rgba(244,152,98,0.45)');
        sun.addColorStop(1, 'rgba(244,152,98,0)');
        g.fillStyle = sun;
        g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,232,208,0.26)';
        g.beginPath();
        g.ellipse(w * 0.3, h * 0.28, 120, 22, 0, 0, PI * 2);
        g.ellipse(w * 0.72, h * 0.24, 140, 26, 0, 0, PI * 2);
        g.fill();
      } else if (mode === 'night') {
        // Crisp starry sky & glowing crescent moon
        g.fillStyle = 'rgba(255,255,245,0.85)';
        for (let i = 0; i < 160; i++) {
          const sx = (i * 193) % w;
          const sy = (i * 89) % Math.floor(h * 0.58);
          g.fillRect(sx, sy, i % 5 === 0 ? 2.5 : 1.5, i % 5 === 0 ? 2.5 : 1.5);
        }
        g.fillStyle = '#fff3c4';
        g.beginPath();
        g.arc(w * 0.68, h * 0.24, 24, 0, PI * 2);
        g.fill();
        g.fillStyle = '#0d1730';
        g.beginPath();
        g.arc(w * 0.692, h * 0.232, 20, 0, PI * 2);
        g.fill();
      } else {
        // Layered dark monsoon storm clouds
        g.fillStyle = 'rgba(34,42,54,0.48)';
        for (const [cx, cy, rw, rh] of [[0.18, 0.24, 150, 38], [0.5, 0.18, 190, 44], [0.82, 0.26, 160, 40]]) {
          g.beginPath();
          g.ellipse(w * cx, h * cy, rw, rh, 0, 0, PI * 2);
          g.fill();
        }
      }
    });
  }

  private buildRainSystem(): THREE.Points {
    const count = 900;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = Math.random() * 28;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xcce0f2, size: 0.2, transparent: true, opacity: 0.55 });
    const pts = new THREE.Points(geo, mat);
    pts.visible = false;
    return pts;
  }

  private buildPlayerVehicle(cc: BikeCC): THREE.Group {
    return buildBike(cc, true);
  }

  private makeBlockCurbMat(lengthMeters: number): THREE.MeshStandardMaterial {
    const tex = this.curbBaseTex.clone();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, Math.round(lengthMeters / 2.8)), 1);
    tex.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.76 });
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
    const tex = this.asphaltMat.map!.clone();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, w / 9), Math.max(1, d / 9));
    tex.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.88,
      metalness: 0.04,
    });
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

    // Lush green grass strip centered right inside the yellow-black rim!
    const turfTex = this.grassMat.map!.clone();
    turfTex.wrapS = turfTex.wrapT = THREE.RepeatWrapping;
    turfTex.repeat.set(1, Math.max(1, straight / 12));
    turfTex.needsUpdate = true;
    const turf = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.4, mw - 0.5), 0.27, Math.max(0.4, straight - 0.18)),
      new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.96 }),
    );
    turf.position.y = 0.14;
    turf.receiveShadow = true;
    g.add(turf);

    // Semicircular rounded yellow-black end-caps facing U-turn breaks & intersections (clean top face!)
    const capSideMat = this.makeBlockCurbMat(Math.PI * r * 2);
    const capTopMat = new THREE.MeshStandardMaterial({ color: 0xc8c0b2, roughness: 0.88 });
    for (const end of [-1, 1]) {
      const capRim = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.24, 14),
        [capSideMat, capTopMat, capTopMat],
      );
      capRim.position.set(0, 0.12, end * straight * 0.5);
      g.add(capRim);
      const capTurf = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(0.2, r - 0.25), Math.max(0.2, r - 0.25), 0.27, 14), this.grassMat);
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
    // 1. Lay wide flat asphalt for ALL N–S and E–W roads (elevated cleanly above ground)
    for (const r of CITY_NS_ROADS) {
      const len = r.max - r.min;
      const midZ = (r.min + r.max) * 0.5;
      const road = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.08, len), this.makeTiledRoadMat(r.width, len));
      road.position.set(r.pos, 0.0, midZ);
      road.receiveShadow = true;
      this.scene.add(road);

      // Dashed white lane dividers on BOTH carriageways
      const half = r.width * 0.5;
      const laneOff = (half + r.medianW * 0.5) * 0.5;
      for (let z = r.min + 8; z < r.max - 8; z += 12) {
        if (CITY_EW_ROADS.some((e) => Math.abs(e.pos - z) < e.width * 0.7)) continue;
        if (Math.abs(z - GANDHIPURAM_RAILWAY_Z) < 16) continue;
        for (const side of [-1, 1]) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 4.6), this.dashWhiteMat);
          dash.rotation.x = -PI / 2;
          dash.position.set(r.pos + side * laneOff, 0.048, z);
          this.scene.add(dash);
        }
      }

      // Symmetric centered grass-topped yellow-and-black median segments with U-turn breaks!
      const medSegs: Array<[number, number]> = [
        [-262, -234], // North of railway to North Loop
        [-186, -155], // South of railway to 100 Feet Rd
        [-125, -77],  // U-turn break at z = -70!
        [-63, -16],   // U-turn break to Cross Cut intersection
        [16, 63],     // Cross Cut intersection to U-turn break at z = +70!
        [77, 125],    // U-turn break to Town Hall intersection
      ];
      for (const [z0, z1] of medSegs) {
        this.addMedianSegment(r.pos, (z0 + z1) * 0.5, z1 - z0, r.medianW, 'NS');
      }
      // Subtle yellow U-turn painted arrows on the asphalt gaps
      for (const uz of [-70, 70]) {
        const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), this.yellowArrowMat);
        mark.rotation.x = -PI / 2;
        mark.position.set(r.pos, 0.049, uz);
        this.scene.add(mark);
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
      const laneOff = (half + r.medianW * 0.5) * 0.5;
      for (let x = r.min + 8; x < r.max - 8; x += 12) {
        if (CITY_NS_ROADS.some((n) => Math.abs(n.pos - x) < n.width * 0.7)) continue;
        for (const side of [-1, 1]) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.18), this.dashWhiteMat);
          dash.rotation.x = -PI / 2;
          dash.position.set(x, 0.052, r.pos + side * laneOff);
          this.scene.add(dash);
        }
      }

      // Centered grass-topped yellow-and-black median segments with U-turn breaks at x = ±70!
      const medSegs: Array<[number, number]> = [
        [-125, -77],
        [-63, -17],
        [17, 63],
        [77, 125],
      ];
      for (const [x0, x1] of medSegs) {
        this.addMedianSegment((x0 + x1) * 0.5, r.pos, x1 - x0, r.medianW, 'EW');
      }
      for (const ux of [-70, 70]) {
        const mark = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), this.yellowArrowMat);
        mark.rotation.x = -PI / 2;
        mark.position.set(ux, 0.052, r.pos);
        this.scene.add(mark);
      }
    }

    // 2. White zebra crossings framing every 4-way intersection!
    for (const ns of CITY_NS_ROADS) {
      for (const ew of CITY_EW_ROADS) {
        const hw = ns.width * 0.5;
        const hh = ew.width * 0.5;
        for (const side of [-1, 1]) {
          if (ew.pos + side * (hh + 2.2) < ew.min || ew.pos + side * (hh + 2.2) > ew.max) continue;
          const zN = new THREE.Mesh(new THREE.PlaneGeometry(ns.width - 1.2, 2.8), this.zebraMat);
          zN.rotation.x = -PI / 2;
          zN.position.set(ns.pos, 0.056, ew.pos + side * (hh + 2.2));
          this.scene.add(zN);
        }
        for (const side of [-1, 1]) {
          const zE = new THREE.Mesh(new THREE.PlaneGeometry(ew.width - 1.2, 2.8), this.zebraMat);
          zE.rotation.x = -PI / 2;
          zE.rotation.z = PI / 2;
          zE.position.set(ns.pos + side * (hw + 2.2), 0.056, ew.pos);
          this.scene.add(zE);
        }
      }
    }

    // 3. Outer city perimeter walls — SPLIT OPEN across railway corridor z ∈ [-232, -188] so the 25-coach train passes cleanly!
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xd0c6b2, roughness: 0.9 });
    const bounds = [
      { x: 0, z: 158, w: 320, d: 2 },
      { x: 0, z: -288, w: 320, d: 2 },
      // West wall split around railway tracks
      { x: -154, z: -15, w: 2, d: 346 },   // z: -188 .. +158
      { x: -154, z: -260, w: 2, d: 56 },   // z: -288 .. -232
      // East wall split around railway tracks
      { x: 154, z: -15, w: 2, d: 346 },    // z: -188 .. +158
      { x: 154, z: -260, w: 2, d: 56 },    // z: -288 .. -232
    ];
    for (const bd of bounds) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bd.w, 1.4, bd.d), wallMat);
      m.position.set(bd.x, 0.7, bd.z);
      this.scene.add(m);
    }
    // Red-white railway portal pillars framing the open East & West track exits!
    const portalMat = new THREE.MeshStandardMaterial({ color: 0xc92a22, roughness: 0.65 });
    for (const px of [-154, 154]) {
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

    // Raised interlocking paver sidewalk slab with sharp world-space stone tiling
    const slabTex = this.sidewalkMat.map!.clone();
    slabTex.wrapS = slabTex.wrapT = THREE.RepeatWrapping;
    slabTex.repeat.set(Math.max(2, Math.round(w / 5)), Math.max(2, Math.round(d / 5)));
    slabTex.needsUpdate = true;
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.16, d),
      new THREE.MeshStandardMaterial({ color: 0xe8e0d2, map: slabTex, roughness: 0.9 }),
    );
    slab.position.set(cx, 0.08, cz);
    slab.receiveShadow = true;
    this.scene.add(slab);

    // Bold alternating yellow-and-black block curb trimmed flush into rounded corner bevels!
    const curbH = 0.26;
    const curbT = 0.34;
    const cr = 1.0;
    const curbTopMat = new THREE.MeshStandardMaterial({ color: 0xc2b9a8, roughness: 0.88 });
    const curbMatNS = this.makeBlockCurbMat(w - cr * 2);
    const curbMatEW = this.makeBlockCurbMat(d - cr * 2);
    const makeCurbBox = (bw: number, bh: number, bd: number, sideMat: THREE.Material) =>
      new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        [sideMat, sideMat, curbTopMat, curbTopMat, sideMat, sideMat],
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
        new THREE.CylinderGeometry(cr, cr, curbH, 14),
        [cornerSideMat, curbTopMat, curbTopMat],
      );
      corner.position.set(rx, curbH * 0.5, rz);
      this.scene.add(corner);
    }

    // Soft collision box inset inside sidewalk edge so player can drive cleanly along curbs without catching
    this.colliders.push({
      minX: minX + 0.15,
      maxX: maxX - 0.15,
      minZ: minZ + 0.15,
      maxZ: maxZ - 0.15,
    });

    const gAssets = getGandhipuramAssets();
    const blockGroup = new THREE.Group();
    const batch = new PartBatch();
    const smokeLocal: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];

    // Helper: BIG realistic painted municipal avenue tree (1.45× larger canopy & trunk!)
    const addBigTree = (tx: number, tz: number, seed: number) => {
      const t = buildMunicipalTree(tx, tz, seed, 0.16);
      t.scale.setScalar(1.42);
      blockGroup.add(t);
    };

    // Place BIG municipal trees on all 4 corners + spaced edges of every block!
    addBigTree(minX + 3.8, minZ + 3.8, blockSeed * 11 + 1);
    addBigTree(maxX - 3.8, minZ + 3.8, blockSeed * 11 + 2);
    addBigTree(minX + 3.8, maxZ - 3.8, blockSeed * 11 + 3);
    addBigTree(maxX - 3.8, maxZ - 3.8, blockSeed * 11 + 4);
    if (d > 70) {
      addBigTree(minX + 3.8, cz, blockSeed * 11 + 5);
      addBigTree(maxX - 3.8, cz, blockSeed * 11 + 6);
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
        buildSideFacade(minX + 4.8, zc, 1, 0, i + 1);
        // Leave clear frontage on NW block East side for BIG Gandhipuram Central Bus Stand!
        if (!(blockSeed === 1 && zc > -98 && zc < -30)) {
          buildSideFacade(maxX - 4.8, zc, -1, 0, i + 5);
        }
      }
      // North & South edges (4 packed buildings each rotated ±90° so they face North & South boulevards!)
      for (let i = 0; i < 4; i++) {
        const xc = minX + 18 + i * 26;
        if (xc > maxX - 16) break;
        buildSideFacade(xc, minZ + 4.8, -1, PI * 0.5, i + 9);
        buildSideFacade(xc, maxZ - 4.8, 1, PI * 0.5, i + 13);
      }
      // Dense textured inner-block apartment towers filling the courtyard completely (no empty center!)
      for (const ox of [-20, 20]) {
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
      // West & East sidewalks
      placeStall(blockSeed + 0, minX + 2.2, minZ + 22, 1);
      placeStall(blockSeed + 1, minX + 2.2, cz - 8, 1);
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
      blockGroup.add(buildParkedScooterGroup(minX + 1.15, 0.16, cz + 12, 0.05, 0xf2f0eb));
      blockGroup.add(buildParkedScooterGroup(maxX - 1.15, 0.16, cz - 14, PI - 0.08, 0x2c6eb5));
      blockGroup.add(buildBougainvilleaBush(minX + 4.3, minZ + 12, blockSeed + 3, 0.16));
      blockGroup.add(buildBougainvilleaBush(maxX - 4.3, maxZ - 12, blockSeed + 7, 0.16));

      // Corner bus-stop sign + waiting commuters cluster!
      const busLg = new THREE.Group();
      busLg.position.set(minX, 0.16, minZ + 10);
      makeBusCornerSign(busLg, this.smartPeds, 0.9, 1, blockSeed * 13 + 5, minZ + 10);
      this.scene.add(busLg);

      // HUGE busy Gandhipuram sidewalk crowd: 16 strollers & shoppers per block along ALL 4 sides!
      for (let pi = 0; pi < 4; pi++) {
        const zOff = minZ + 22 + pi * 24;
        const xOff = minX + 22 + pi * 24;
        spawnSidewalkStroller(blockGroup, this.smartPeds, blockSeed * 17 + pi * 4 + 1, minX + 1.3 + (pi % 2) * 0.4, 0.16, zOff, 0, zOff, pi % 2 === 0 ? 'stroller' : 'shopper');
        spawnSidewalkStroller(blockGroup, this.smartPeds, blockSeed * 17 + pi * 4 + 2, maxX - 1.3 - (pi % 2) * 0.4, 0.16, zOff + 4, PI, zOff + 4, pi % 2 === 0 ? 'shopper' : 'stroller');
        spawnSidewalkStroller(blockGroup, this.smartPeds, blockSeed * 17 + pi * 4 + 3, xOff, 0.16, minZ + 1.35 + (pi % 2) * 0.35, PI * 0.5, minZ + 1.35, pi % 2 === 0 ? 'stroller' : 'shopper');
        spawnSidewalkStroller(blockGroup, this.smartPeds, blockSeed * 17 + pi * 4 + 4, xOff - 3, 0.16, maxZ - 1.35 - (pi % 2) * 0.35, -PI * 0.5, maxZ - 1.35, pi % 2 === 0 ? 'shopper' : 'stroller');
      }
    }

    // Add lush inner block canopy so city looks green from EVERY angle
    const innerTree = buildMunicipalTree(cx, cz, blockSeed * 23, 0.16);
    innerTree.scale.setScalar(1.65);
    blockGroup.add(innerTree);

    // Overhead glowing festoon fairy lights spanning central Cross Cut Market block edges!
    if (Math.abs(minZ) < 25 || Math.abs(maxZ) < 25) {
      const fLg = new THREE.Group();
      fLg.position.set(0, 0, cz);
      makeFestoonLights(fLg, 12, 12, blockSeed);
      this.scene.add(fLg);
    }

    // Warm street lamps around every block edge
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x41464d, roughness: 0.65 });
    for (const [lx, lz] of [
      [minX + 0.85, minZ + 18],
      [minX + 0.85, maxZ - 18],
      [maxX - 0.85, minZ + 18],
      [maxX - 0.85, maxZ - 18],
    ]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 6), poleMat);
      pole.position.set(lx, 3.1, lz);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.25), lampMat);
      bulb.position.set(lx, 6.15, lz);
      blockGroup.add(pole, bulb);
    }

    blockGroup.add(batch.bake(false, true));
    this.scene.add(blockGroup);
    for (const sm of smokeLocal) this.smoke.push(sm);
  }

  private buildAllCityBlocks(): void {
    // 4 main grand city blocks around the wide divided boulevards (ALL 4 SIDES DRIVABLE!)
    // NW block: x in [-131, -12], z in [-130, -11]
    this.buildSidewalkBlock(-131, -12, -130, -11, 1);
    // NE block: x in [12, 131], z in [-130, -11]
    this.buildSidewalkBlock(12, 131, -130, -11, 2);
    // SW block: x in [-131, -12], z in [11, 130]
    this.buildSidewalkBlock(-131, -12, 11, 130, 3);
    // SE block: x in [12, 131], z in [11, 130]
    this.buildSidewalkBlock(12, 131, 11, 130, 4);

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
      const t = buildMunicipalTree(tx, tz, 900 + i, 0);
      t.scale.setScalar(1.38);
      this.scene.add(t);
    });

    // Iconic Town Hall Clock Tower landmark just outside South intersection (z = 166)
    const tower = new THREE.Group();
    tower.position.set(22, 0, 168);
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
    tower.add(base, cap, clock);
    this.scene.add(tower);

    // REAL TEXTURED OUTER PERIMETER CITY BUILDINGS replacing all flat dark grey monolith boxes!
    const gAssets = getGandhipuramAssets();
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
      towerBody.receiveShadow = true;
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.85, d + 0.8), gAssets.wallCreamMat);
      parapet.position.y = 4.2 + h + 0.4;
      const stair = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.2, 5.2), gAssets.wallTerraMat);
      stair.position.set(w * 0.2, 4.2 + h + 1.8, 0);
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.9, 0.14, 1.8),
        new THREE.MeshStandardMaterial({ color: [0x1c7ed6, 0x2f9e44, 0xf08c00, 0xc92a2a][idx % 4], roughness: 0.78 }),
      );
      awning.position.set(0, 3.8, -d * 0.5 - 0.8);
      awning.rotation.x = 0.22;
      bg.add(shopFace, towerBody, parapet, stair, awning);
      this.scene.add(bg);
    };

    // South outer skyline (facing North onto Town Hall Rd)
    for (let i = -4; i <= 4; i++) {
      if (i === 0) continue; // Leave Town Hall Clock Tower sightline open!
      const h = 14 + Math.abs(i * 9) % 18;
      buildOuterBuilding(i * 34, 178, 0, 26, h, 20, i + 10);
    }
    // West & East outer skylines (keeping RAILWAY CORRIDOR z ∈ [-232, -188] 100% CLEAR!)
    for (let z = -270; z <= 150; z += 34) {
      if (z > -234 && z < -184) continue;
      const idx = Math.abs(Math.round(z / 17));
      const h = 12 + (idx * 7) % 18;
      buildOuterBuilding(-176, z, -PI * 0.5, 28, h, 22, idx + 20);
      buildOuterBuilding(176, z, PI * 0.5, 28, h, 22, idx + 30);
    }
    // North outer skyline (behind North Station Loop, well north of the 25-coach railway!)
    for (let i = -4; i <= 4; i++) {
      const h = 14 + Math.abs(i * 7) % 18;
      buildOuterBuilding(i * 34, -308, PI, 26, h, 20, i + 40);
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
    // FULL realistic Highway Ride + Gandhipuram fleet: autos, sculpted bikes, scooters, cars, SUVs, Pajero, TNSTC & Express buses, freight lorries!
    const types = [0, 0, 0, 4, 4, 4, 4, 2, 3, 5, 6, 7, 8, 9, 13, 1, 11, 10];
    let idx = 0;
    // Populate ALL NS boulevards with 5 staggered vehicles per direction across inner & outer left-hand lanes!
    for (let ri = 0; ri < CITY_NS_ROADS.length; ri++) {
      const r = CITY_NS_ROADS[ri];
      for (const dir of [-1, 1] as const) {
        const innerLane = r.medianW * 0.5 + 2.3;
        const outerLane = r.width * 0.5 - 2.3;
        for (let k = 0; k < 5; k++) {
          const type = types[idx++ % types.length];
          const mesh = this.buildTrafficMesh(type, idx);
          const laneOff = k % 2 === 0 ? innerLane : outerLane;
          // Left-hand Indian traffic: heading North (dir=-1) drives on West side (-laneOff)
          const x = r.pos + (dir === -1 ? -laneOff : laneOff);
          const z = -238 + k * 84 + (dir === 1 ? 18 : -16);
          if (Math.abs(z - GANDHIPURAM_RAILWAY_Z) < 18) continue;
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
    // Populate ALL EW avenues with 5 staggered vehicles per direction across inner & outer left-hand lanes!
    for (let ri = 0; ri < CITY_EW_ROADS.length; ri++) {
      const r = CITY_EW_ROADS[ri];
      const count = ri === 0 ? 2 : 5;
      for (const dir of [-1, 1] as const) {
        const innerLane = r.medianW * 0.5 + 2.2;
        const outerLane = r.width * 0.5 - 2.2;
        for (let k = 0; k < count; k++) {
          const type = types[idx++ % types.length];
          const mesh = this.buildTrafficMesh(type, idx);
          const laneOff = k % 2 === 0 ? innerLane : outerLane;
          // Left-hand Indian traffic: heading East (dir=+1) drives on North side (-laneOff)
          const z = r.pos + (dir === 1 ? -laneOff : laneOff);
          const x = -124 + k * (count === 2 ? 180 : 62) + (dir === 1 ? 8 : -8);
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

  /** BIG Iconic Gandhipuram Central Bus Stand terminus right on Gandhipuram Main Blvd! */
  private buildGandhipuramCentralBusStand(): void {
    const bs = new THREE.Group();
    bs.position.set(-28, 0.16, -64); // Faces East directly onto Gandhipuram Main Blvd!
    const steel = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.48, metalness: 0.58 });
    const blueRoof = new THREE.MeshStandardMaterial({ color: 0x16538e, roughness: 0.52, metalness: 0.25 });
    const cream = new THREE.MeshStandardMaterial({ color: 0xf2eadb, roughness: 0.8 });
    const lightBar = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });

    // Raised bus terminus platform deck (facing Main Blvd)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(28, 0.28, 56), cream);
    deck.position.set(0, 0.14, 0);
    bs.add(deck);

    // Tall grand steel pillars + curved cantilevered terminus canopy
    for (let pz = -24; pz <= 24; pz += 12) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 7.6, 8), steel);
      col.position.set(8.5, 3.8, pz);
      const colB = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 7.6, 8), steel);
      colB.position.set(-8.5, 3.8, pz);
      bs.add(col, colB);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(26, 0.72, 54), blueRoof);
    roof.position.set(0, 7.55, 0);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.36, 54.6), new THREE.MeshStandardMaterial({ color: 0xf6c927, roughness: 0.48 }));
    roofTrim.position.set(0, 7.95, 0);
    bs.add(roof, roofTrim);

    // Prominent illuminated Tamil + English Gandhipuram Central Bus Stand fascia sign!
    const mainBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(44, 2.3),
      new THREE.MeshBasicMaterial({
        map: signTexture('காந்திபுரம் மத்திய பேருந்து நிலையம் · GANDHIPURAM BUS STAND', '#0e4c8a', '#ffe878'),
      }),
    );
    mainBoard.rotation.y = PI / 2;
    mainBoard.position.set(13.38, 6.75, 0);
    bs.add(mainBoard);

    // Glowing ceiling tube light bars + ticket/enquiry booth + waiting benches
    for (let lz = -20; lz <= 20; lz += 10) {
      const tube = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 6.8), lightBar);
      tube.position.set(4.5, 7.1, lz);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 4.2), steel);
      bench.position.set(6.5, 0.52, lz);
      bs.add(tube, bench);
    }
    const booth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.4, 8.2), cream);
    booth.position.set(-5.8, 1.85, 0);
    const boothWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.4, 5.2), new THREE.MeshStandardMaterial({ color: 0x1e3346, roughness: 0.25 }));
    boothWin.position.set(-3.1, 2.1, 0);
    bs.add(booth, boothWin);

    // 6 Platform Bay Signs
    const bays = ['BAY 1 · OOTY', 'BAY 2 · MTP', 'BAY 3 · AVINASHI', 'BAY 4 · TOWN HALL', 'BAY 5 · UPPILIPALAYAM', 'BAY 6 · MARUDHAMALAI'];
    bays.forEach((lbl, idx) => {
      const bSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.72, 4.4),
        new THREE.MeshBasicMaterial({ map: signTexture(lbl, '#146b47', '#fff29c') }),
      );
      bSign.position.set(11.6, 4.9, -20 + idx * 8);
      bs.add(bSign);
    });

    // 2 Iconic parked green-white TNSTC buses neatly resting inside terminus bays!
    for (const bz of [-14, 14]) {
      const bus = buildVehicle(1);
      bus.position.set(10.5, 0.02, bz);
      bus.rotation.y = 0;
      bs.add(bus);
    }

    // Dense crowd of 12 waiting bus-stand commuters!
    for (let ci = 0; ci < 12; ci++) {
      const comm = buildPedestrian(950 + ci * 13);
      const cz = -22 + ci * 4.0;
      const cx = 6.8 + (ci % 2) * 1.4;
      comm.position.set(cx, 0.28, cz);
      comm.rotation.y = PI * 0.45 + (ci % 3 - 1) * 0.25;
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
        phase: ci * 0.9,
        anchorZ: cz,
        minZ: cz - 0.5,
        maxZ: cz + 0.5,
        dir: 1,
        speed: 0.4,
        walkPos: 0,
        pauseLeft: 0,
        baseRotY: comm.rotation.y,
        roadS: -64 + cz,
      });
    }

    this.scene.add(bs);
  }

  private setupPickup(lmIdx: number): void {
    this.pickupLmIdx = lmIdx;
    this.dropoffLmIdx = (lmIdx + 1 + Math.floor(Math.random() * (CITY_LANDMARKS.length - 1))) % CITY_LANDMARKS.length;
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
    (this.beaconRing.material as THREE.MeshBasicMaterial).color.set(0xf6c927);
    (this.beaconPillar.material as THREE.MeshBasicMaterial).color.set(0xf6c927);
    this.beaconRing.visible = true;
    this.beaconPillar.visible = true;
    this.moneyFxGroup.visible = false;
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
      for (const a of this.gpsArrowPool) a.visible = false;
      this.gpsPathCache = [];
      return;
    }
    const lm = CITY_LANDMARKS[this.ridePhase === 'pickup' ? this.pickupLmIdx : this.dropoffLmIdx];
    const path = this.computeGpsPath(lm.x, lm.z);
    this.gpsPathCache = path;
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
    if (this.shiftTimeLeft !== null) {
      this.shiftTimeLeft = Math.max(0, this.shiftTimeLeft - dt);
    }

    const pulse = 0.88 + Math.sin(this.worldTime * 5.2) * 0.12;
    this.beaconRing.scale.setScalar(pulse);
    const torso = this.paxGroup.getObjectByName('torso');
    const head = this.paxGroup.getObjectByName('head');
    const shL = this.paxGroup.getObjectByName('shL');
    const shR = this.paxGroup.getObjectByName('shR');
    const elR = this.paxGroup.getObjectByName('elR');
    const hipL = this.paxGroup.getObjectByName('hipL');
    const hipR = this.paxGroup.getObjectByName('hipR');
    const kneeL = this.paxGroup.getObjectByName('kneeL');
    const kneeR = this.paxGroup.getObjectByName('kneeR');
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
      // Friendly natural wave hailing your auto/bike/SUV!
      resetPose();
      if (shR) shR.rotation.set(-2.35 + Math.sin(this.worldTime * 8.5) * 0.36, 0, 0.25);
      if (elR) elR.rotation.set(-0.35 + Math.sin(this.worldTime * 8.5) * 0.25, 0, 0);
      if (head) head.rotation.y = Math.sin(this.worldTime * 2.2) * 0.14;
      this.paxGroup.rotation.y = Math.atan2(this.playerX - this.paxGroup.position.x, this.playerZ - this.paxGroup.position.z);
      const dist = Math.hypot(this.playerX - lm.x, this.playerZ - lm.z);
      if (dist < 11.5 && speedKmh < 10) {
        this.ridePhase = 'boarding';
        this.rideTimer = 0;
        this.paxStartPos.copy(this.paxGroup.position);
        this.beaconRing.visible = false;
        this.beaconPillar.visible = false;
        soundEngine.horn();
      }
    } else if (this.ridePhase === 'boarding') {
      this.rideTimer += dt;
      const u = Math.min(1, this.rideTimer / 1.95);
      const door = this.getLeftDoorPos();
      // Gently stop vehicle while passenger boards
      this.playerSpeed *= 0.85;
      if (u < 0.72) {
        // Phase 1: Walk cleanly along road to the left-side passenger door!
        const w = u / 0.72;
        const ew = w * w * (3 - 2 * w);
        this.paxGroup.position.set(
          this.paxStartPos.x + (door.x - this.paxStartPos.x) * ew,
          0.16 * (1 - ew) + 0.04 * ew,
          this.paxStartPos.z + (door.z - this.paxStartPos.z) * ew,
        );
        this.paxGroup.scale.setScalar(1);
        this.paxGroup.rotation.y = Math.atan2(door.x - this.paxStartPos.x, door.z - this.paxStartPos.z);
        applyWalkCycle(this.rideTimer * 10.5, 0.52);
      } else {
        // Phase 2: Duck & step smoothly into the passenger seat!
        const c = (u - 0.72) / 0.28;
        this.paxGroup.position.set(
          door.x + (this.playerX - door.x) * c,
          0.08 + c * 0.22,
          door.z + (this.playerZ - door.z) * c,
        );
        this.paxGroup.rotation.y = Math.atan2(this.playerX - door.x, this.playerZ - door.z);
        resetPose();
        if (torso) torso.rotation.x = 0.45 * Math.sin(c * PI * 0.5);
        if (hipL) hipL.rotation.x = -0.6 * c;
        if (hipR) hipR.rotation.x = -0.6 * c;
        this.paxGroup.scale.setScalar(Math.max(0.01, 1 - c * 0.92));
      }
      if (u >= 1) {
        this.paxGroup.visible = false;
        this.paxGroup.scale.setScalar(1);
        this.ridePhase = 'dropoff';
        this.rideTimer = 0;
        this.fareMeter = 27;
        this.rideDistance = 0;
        const dst = CITY_LANDMARKS[this.dropoffLmIdx];
        this.beaconRing.position.set(dst.x, 0.08, dst.z);
        this.beaconPillar.position.set(dst.x, 4.75, dst.z);
        (this.beaconRing.material as THREE.MeshBasicMaterial).color.set(0x28d17c);
        (this.beaconPillar.material as THREE.MeshBasicMaterial).color.set(0x28d17c);
        this.beaconRing.visible = true;
        this.beaconPillar.visible = true;
      }
    } else if (this.ridePhase === 'dropoff') {
      this.rideDistance += Math.abs(this.playerSpeed) * dt;
      const km = this.rideDistance / 1000;
      const mult = this.weather === 'night' ? 1.25 : 1.0;
      this.fareMeter = Math.round((27 + Math.max(0, km - 0.12) * 85) * mult);
      const dst = CITY_LANDMARKS[this.dropoffLmIdx];
      const dist = Math.hypot(this.playerX - dst.x, this.playerZ - dst.z);
      if (dist < 12.0 && speedKmh < 10) {
        this.ridePhase = 'alighting';
        this.rideTimer = 0;
        this.beaconRing.visible = false;
        this.beaconPillar.visible = false;
        const door = this.getLeftDoorPos();
        const lx = -Math.cos(this.playerYaw);
        const lz = Math.sin(this.playerYaw);
        this.paxStartPos.set(door.x, 0.08, door.z);
        this.paxCurbTarget.set(door.x + lx * 2.1, 0.14, door.z + lz * 2.1);
        this.paxGroup.visible = true;
        this.paxGroup.scale.setScalar(0.35);
        this.paxGroup.position.set(this.playerX, 0.25, this.playerZ);
      }
    } else if (this.ridePhase === 'alighting') {
      this.rideTimer += dt;
      const u = Math.min(1, this.rideTimer / 1.75);
      this.playerSpeed *= 0.85;
      const door = this.getLeftDoorPos();
      if (u < 0.34) {
        // Phase 1: Step smoothly straight out the left-side door onto road
        const c = u / 0.34;
        this.paxGroup.position.set(
          this.playerX + (door.x - this.playerX) * c,
          0.25 - c * 0.17,
          this.playerZ + (door.z - this.playerZ) * c,
        );
        this.paxGroup.rotation.y = Math.atan2(door.x - this.playerX, door.z - this.playerZ);
        this.paxGroup.scale.setScalar(0.35 + c * 0.65);
        resetPose();
        if (torso) torso.rotation.x = 0.25 * (1 - c);
      } else {
        // Phase 2: Walk cleanly 2.1 m outward toward curb!
        const w = (u - 0.34) / 0.66;
        const ew = w * w * (3 - 2 * w);
        this.paxGroup.position.set(
          door.x + (this.paxCurbTarget.x - door.x) * ew,
          0.08 + ew * 0.06,
          door.z + (this.paxCurbTarget.z - door.z) * ew,
        );
        this.paxGroup.rotation.y = Math.atan2(this.paxCurbTarget.x - door.x, this.paxCurbTarget.z - door.z);
        this.paxGroup.scale.setScalar(1);
        applyWalkCycle(this.rideTimer * 10, 0.48);
      }
      if (u >= 1) {
        this.ridePhase = 'paying';
        this.rideTimer = 0;
        const tip = this.weather === 'monsoon' ? 25 : Math.round(10 + Math.random() * 15);
        const total = this.fareMeter + tip;
        this.shiftCash += total;
        this.ridesDone += 1;
        this.lastPayout = { fare: this.fareMeter, tip, destName: CITY_LANDMARKS[this.dropoffLmIdx].name };
        this.onEarnCash?.(total);
        this.moneyFxGroup.visible = true;
      }
    } else if (this.ridePhase === 'paying') {
      this.rideTimer += dt;
      this.playerSpeed *= 0.85;
      // Passenger turns directly to driver window & extends right arm handing over cash!
      this.paxGroup.rotation.y = Math.atan2(this.playerX - this.paxGroup.position.x, this.playerZ - this.paxGroup.position.z);
      resetPose();
      const handWave = Math.min(1, this.rideTimer / 0.35);
      if (shR) shR.rotation.x = -1.45 * handWave + Math.sin(this.rideTimer * 5) * 0.1;
      if (elR) elR.rotation.x = -0.25;
      if (head && this.rideTimer > 1.35) head.rotation.x = Math.sin((this.rideTimer - 1.35) * 4.5) * 0.22;

      // Crisp green ₹ note + gold coins arc smoothly from passenger's outstretched hand into the driver seat!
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

    this.updateRoadGpsArrows();
  }

  public setWeather(w: ShiftWeather): void {
    this.weather = w;
    this.applyWeather(w);
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public toggleCamera(): void {
    this.helmetCam = !this.helmetCam;
  }

  public dispatchTrain(): void {
    this.train.dispatchNow(this.playerX);
    soundEngine.horn();
  }

  public honk(): void {
    if (this.hornCooldown > 0) return;
    this.hornCooldown = 1.1;
    soundEngine.horn();
    // Politely alert nearby traffic to yield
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

    if (w === 'morning') {
      this.sun.intensity = 1.85;
      this.sun.color.set(0xfff1cf);
      this.sun.position.set(140, 120, 60);
      this.hemi.intensity = 1.42;
      this.hemi.color.set(0xd2ecff);
      this.hemi.groundColor.set(0x6e6858);
      this.scene.background = new THREE.Color(0x88bfe6);
      (this.scene.fog as THREE.FogExp2).color.set(0xcbe2f0);
      (this.scene.fog as THREE.FogExp2).density = 0.0028;
      this.renderer.toneMappingExposure = 1.06;
      this.asphaltMat.roughness = 0.9;
      this.rainPoints.visible = false;
      this.headSpot.intensity = 0;
    } else if (w === 'evening') {
      this.sun.intensity = 1.62;
      this.sun.color.set(0xffcaa0);
      this.sun.position.set(110, 88, 95);
      this.hemi.intensity = 1.38;
      this.hemi.color.set(0xffe2d2);
      this.hemi.groundColor.set(0x62544a);
      this.scene.background = new THREE.Color(0xa6807c);
      (this.scene.fog as THREE.FogExp2).color.set(0xb2897d);
      (this.scene.fog as THREE.FogExp2).density = 0.0038;
      this.renderer.toneMappingExposure = 1.08;
      this.asphaltMat.roughness = 0.86;
      this.rainPoints.visible = false;
      this.headSpot.intensity = 0.9;
    } else if (w === 'monsoon') {
      this.sun.intensity = 0.72;
      this.sun.color.set(0xbcd0e4);
      this.sun.position.set(80, 130, 80);
      this.hemi.intensity = 1.02;
      this.hemi.color.set(0x98aec2);
      this.hemi.groundColor.set(0x363d46);
      this.scene.background = new THREE.Color(0x4f5e6c);
      (this.scene.fog as THREE.FogExp2).color.set(0x566573);
      (this.scene.fog as THREE.FogExp2).density = 0.0068;
      this.renderer.toneMappingExposure = 0.98;
      this.asphaltMat.roughness = 0.22;
      this.rainPoints.visible = true;
      this.headSpot.intensity = 2.0;
    } else {
      // Night
      this.sun.intensity = 0.42;
      this.sun.color.set(0x88a8f0);
      this.sun.position.set(-90, 120, -60);
      this.hemi.intensity = 0.65;
      this.hemi.color.set(0x58769e);
      this.hemi.groundColor.set(0x1f2532);
      this.scene.background = new THREE.Color(0x0b1224);
      (this.scene.fog as THREE.FogExp2).color.set(0x0e182c);
      (this.scene.fog as THREE.FogExp2).density = 0.0054;
      this.renderer.toneMappingExposure = 1.08;
      this.asphaltMat.roughness = 0.62;
      this.rainPoints.visible = false;
      this.headSpot.intensity = 4.2;
    }
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private resolveCollisions(nx: number, nz: number, radius = 0.85): [number, number] {
    let x = Math.max(-150, Math.min(150, nx));
    let z = Math.max(-284, Math.min(152, nz));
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
        this.playerSpeed *= 0.82;
      }
    }
    return [x, z];
  }

  private resolveVehicleCollisions(nx: number, nz: number, pRadius: number): [number, number] {
    // Tight physical rectangular (OBB) collision matching real vehicle dimensions — smooth overtaking with zero invisible wall!
    let x = nx;
    let z = nz;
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
          // Smooth side-by-side overtake rub — push out gently without wall-slamming!
          this.playerSpeed *= 0.94;
        } else {
          // Front/rear bump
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
      [-140, 0, 9, 11, 9],
      [140, 0, 9, 11, 15],
      [-140, -140, 9, 10, 3],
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
    for (const s of this.signals) {
      const st = this.getSignalState(s.offset);
      const setHead = (
        head: { red: THREE.Mesh; amber: THREE.Mesh; green: THREE.Mesh; backR: THREE.Mesh; backA: THREE.Mesh; backG: THREE.Mesh },
        val: 'red' | 'amber' | 'green',
      ) => {
        const rMat = val === 'red' ? this.sigOnRed : this.sigOffRed;
        const aMat = val === 'amber' ? this.sigOnAmber : this.sigOffAmber;
        const gMat = val === 'green' ? this.sigOnGreen : this.sigOffGreen;
        head.red.material = rMat;
        head.backR.material = rMat;
        head.amber.material = aMat;
        head.backA.material = aMat;
        head.green.material = gMat;
        head.backG.material = gMat;
      };
      setHead(s.ns, st.ns);
      setHead(s.ew, st.ew);
    }
  }

  private updateTraffic(dt: number, gatesClosed: ReadonlyArray<boolean>): void {
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      let stop = false;

      // Stop smoothly before closed railway LC gate on THIS specific road!
      if (t.axis === 'NS' && gatesClosed[t.roadIdx]) {
        const lc = GANDHIPURAM_LEVEL_CROSSINGS[t.roadIdx];
        if (lc) {
          const dGate = lc.z - t.z;
          if ((t.dir === -1 && dGate < -9 && dGate > -28) || (t.dir === 1 && dGate > 9 && dGate < 28)) {
            stop = true;
          }
        }
      }

      // Stop smoothly behind white zebra crossing on RED / AMBER intersection signals!
      for (const sig of this.signals) {
        const st = this.getSignalState(sig.offset);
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
    // Helpful turn cue near intersections or U-turn breaks
    let turnHint = '';
    for (const ns of CITY_NS_ROADS) {
      for (const ew of CITY_EW_ROADS) {
        if (Math.hypot(this.playerX - ns.pos, this.playerZ - ew.pos) < 32) {
          turnHint = 'TURN LEFT · STRAIGHT · TURN RIGHT';
          break;
        }
      }
    }
    if (!turnHint && Math.abs(Math.abs(this.playerZ) - 70) < 12) turnHint = 'U-TURN OPENING AHEAD';
    if (!turnHint && Math.abs(this.playerZ - GANDHIPURAM_RAILWAY_Z) < 42) turnHint = 'RAILWAY LEVEL CROSSING (25 COACHES)';
    return { name: bestName, tamil: bestTamil, turnHint };
  }

  private loop = (ts: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    if (this.paused) {
      this.renderer.render(this.scene, this.cam);
      return;
    }

    this.worldTime += dt;
    if (this.hornCooldown > 0) this.hornCooldown = Math.max(0, this.hornCooldown - dt);

    // 360° Vehicle Controls (Gas/Brake/Reverse + full Left/Right Ackermann steering!)
    const maxFwd = this.opts.bike === 'pajero' ? 25 : this.opts.bike === 'auto' ? 19 : 23;
    const throttle = this.keys.Up ? 1 : 0;
    const brake = this.keys.Down ? 1 : 0;
    const steerIn = (this.keys.Left ? 1 : 0) - (this.keys.Right ? 1 : 0) - (this.keys.wheel || 0);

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
    [nx, nz] = this.resolveVehicleCollisions(nx, nz, pRad);
    [this.playerX, this.playerZ] = this.resolveCollisions(nx, nz, pRad);
    this.leanAngle += (-this.steerAngle * Math.min(1, Math.abs(this.playerSpeed) / 14) * (this.opts.bike === 'auto' ? 0.12 : 0.28) - this.leanAngle) * Math.min(1, dt * 7);

    this.player.position.set(this.playerX, 0.04, this.playerZ);
    this.player.rotation.set(0, this.playerYaw, this.leanAngle);

    // Headlight spotlight tracks vehicle forward
    this.headSpot.position.set(this.playerX, 1.35, this.playerZ);
    this.headTarget.position.set(this.playerX + fx * 22, 0.3, this.playerZ + fz * 22);

    // Update 25-coach train, LC gates, 3-aspect traffic signals, AI traffic, smart pedestrians, smoke & REAL-WORLD RIDE LOOP!
    const trainInfo = this.train.update(dt, this.worldTime, this.weather === 'night', this.playerX, this.playerZ);
    if (trainInfo.hornTrigger) soundEngine.horn();
    this.updateTrafficSignals();
    this.updateTraffic(dt, trainInfo.gates.map((g) => g.closed));
    this.updateRideLoop(dt);
    updateSmartPedestrians(this.smartPeds, dt, this.worldTime, this.playerZ, false);
    for (const sm of this.smoke) {
      const cyc = (this.worldTime * 0.65 + sm.phase) % 1;
      sm.mesh.position.y = sm.baseY + cyc * 1.9;
      sm.mesh.scale.setScalar(0.18 + cyc * 0.45);
    }

    // Rain follows player
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(this.playerX, 0, this.playerZ);
      const arr = (this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] -= 26 * dt;
        if (arr[i] < 0) arr[i] = 28;
      }
      this.rainPoints.geometry.getAttribute('position').needsUpdate = true;
    }

    // Hide driver head/torso in first-person cockpit view so we never clip into Pushpa's head!
    const headObj = this.player.getObjectByName('riderHead');
    const torsoVis = this.player.getObjectByName('riderTorsoVisual');
    if (headObj) headObj.visible = !this.helmetCam;
    if (torsoVis) torsoVis.visible = !this.helmetCam;

    // Smooth Chase or True First-Person Cockpit Camera (matching engine.ts!)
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
      // Zoomed-in cinematic third-person chase camera angle (crisp Mumbai-Auto–style framing!)
      const targetFov = this.opts.bike === 'pajero' ? 58 : 60;
      if (Math.abs(this.cam.fov - targetFov) > 0.2) {
        this.cam.fov = targetFov;
        this.cam.updateProjectionMatrix();
      }
      const back = this.opts.bike === 'pajero' ? 5.6 : this.opts.bike === 'auto' ? 4.4 : 3.9;
      const desiredX = this.playerX - fx * back;
      const desiredZ = this.playerZ - fz * back;
      const desiredY = this.opts.bike === 'pajero' ? 2.55 : this.opts.bike === 'auto' ? 2.18 : 1.98;
      this.cam.position.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), Math.min(1, dt * 8.5));
      this.cam.lookAt(this.playerX + fx * 6.5, this.opts.bike === 'pajero' ? 1.25 : 1.1, this.playerZ + fz * 6.5);
    }

    this.sky.position.set(this.playerX, 0, this.playerZ);
    this.renderer.render(this.scene, this.cam);

    if (ts - this.lastSnapTs > 65) {
      this.lastSnapTs = ts;
      const st = this.getCurrentStreet();
      const speedKmh = Math.round(Math.abs(this.playerSpeed) * 3.6);
      const gear = this.playerSpeed < -0.3 ? -1 : speedKmh < 1 ? 0 : Math.min(5, Math.floor(speedKmh / 15) + 1);
      const activeLm = CITY_LANDMARKS[this.ridePhase === 'pickup' || this.ridePhase === 'boarding' ? this.pickupLmIdx : this.dropoffLmIdx];
      this.onSnapshot({
        speedKmh,
        gear,
        streetName: st.name,
        streetTamil: st.tamil,
        x: this.playerX,
        z: this.playerZ,
        yaw: this.playerYaw,
        weather: this.weather,
        shiftMode: this.shiftMode,
        shiftTimeLeft: this.shiftTimeLeft,
        shiftCash: this.shiftCash,
        ridesDone: this.ridesDone,
        ridePhase: this.ridePhase,
        targetName: activeLm.name,
        targetTamil: activeLm.tamil,
        targetX: activeLm.x,
        targetZ: activeLm.z,
        targetDist: Math.round(Math.hypot(this.playerX - activeLm.x, this.playerZ - activeLm.z)),
        gpsPath: this.gpsPathCache,
        fareMeter: this.fareMeter,
        lastPayout: this.lastPayout,
        trainActive: trainInfo.trainActive,
        trainFrontX: trainInfo.trainFrontX,
        trainTailX: trainInfo.trainTailX,
        nearestGateClosed: trainInfo.nearestGateClosed,
        nearestGateName: trainInfo.nearestGateName,
        nearestGateDist: Math.round(trainInfo.nearestGateDist),
        turnHint: st.turnHint,
        trafficDots: this.traffic.map((t) => ({ x: t.x, z: t.z })),
        hornReady: this.hornCooldown <= 0,
      });
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
