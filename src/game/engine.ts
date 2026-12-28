import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createAtmosphere } from './atmosphere';
import { COFFEE_BREAK_DURATION, createCoffeePose, easeQuintic, type CoffeePoseFn } from './coffee';
import { applyOutfitToObject } from './hero';
import { bridgeName, local, serviceLength, upcomingExit } from './highway';
import { levels } from './missions';
import {
  buildBarricadeGroup,
  buildBike,
  buildCow,
  buildDog,
  buildPedestrian,
  buildPoliceBike,
  buildProcessionGroup,
  buildPuddleMesh,
  buildRoadworkGroup,
  buildSpeedBreakerMesh,
  buildSpeedTrapGroup,
  buildStreetCart,
  buildVehicle,
  canvasTexture,
  setMaxAnisotropy,
} from './models';
import { countWins, evaluateAchievements, extractCheckpoint, saveProgress } from './progress';
import {
  createSimulation,
  formatClock,
  isSignalRed,
  rideEnded,
  roadCenter,
  roadElevation,
  roadWidth,
  roadYaw,
  signalAt,
  upcomingSignal,
  type SimulationHandle,
} from './sim';
import { soundEngine } from './sound';
import { createStreetManager } from './street';
import type { VoiceId } from './voiceLines';
import {
  formatVehicleCc,
  type BikeCC,
  type CoffeeDrinkDef,
  type DailyChallengeDef,
  type GameOptions,
  type HudSnapshot,
  type InputKeys,
  type RadarBlip,
  type RideEndSummary,
  type SimState,
  type WeatherMode,
} from './types';

const BIKE_ORDER: BikeCC[] = [100, 125, 250, 350, 500, 'auto', 'pajero'];

const FX_COUNT = 140;

// Speed-reactive radial motion blur + subtle edge AO vignette (keeps center horizon razor-sharp)
const MotionBlurVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBlur: { value: 0.0 },
    uVignette: { value: 0.22 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBlur;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec2 center = vec2(0.5, 0.56);
      vec2 dir = vUv - center;
      float dist = length(dir);
      vec4 col = texture2D(tDiffuse, vUv);
      if (uBlur > 0.0005 && dist > 0.08) {
        float strength = uBlur * smoothstep(0.08, 0.65, dist);
        vec2 stepVec = dir * strength;
        vec3 acc = col.rgb * 0.28;
        acc += texture2D(tDiffuse, clamp(vUv - stepVec * 0.25, 0.001, 0.999)).rgb * 0.22;
        acc += texture2D(tDiffuse, clamp(vUv - stepVec * 0.55, 0.001, 0.999)).rgb * 0.20;
        acc += texture2D(tDiffuse, clamp(vUv - stepVec * 0.85, 0.001, 0.999)).rgb * 0.16;
        acc += texture2D(tDiffuse, clamp(vUv - stepVec * 1.15, 0.001, 0.999)).rgb * 0.14;
        col.rgb = acc;
      }
      // Subtle grounded screen-space AO vignette framing the rider & street
      float vig = 1.0 - smoothstep(0.38, 0.92, dist) * uVignette;
      col.rgb *= vig;
      gl_FragColor = col;
    }
  `,
};

interface CarFxRefs {
  wheels: Array<{ obj: THREE.Object3D; radius: number }>;
  brake: THREE.Object3D | null;
  indL: THREE.Object3D | null;
  indR: THREE.Object3D | null;
  wiperL: THREE.Object3D | null;
  wiperR: THREE.Object3D | null;
  autoBeam: THREE.Object3D | null;
  busDoor: THREE.Object3D | null;
}

function cacheCarFx(root: THREE.Group): CarFxRefs {
  const wheels: Array<{ obj: THREE.Object3D; radius: number }> = [];
  root.traverse((o) => {
    if (o.name === 'spinWheel') {
      wheels.push({ obj: o, radius: Number(o.userData.radius) || 0.32 });
    }
  });
  return {
    wheels,
    brake: root.getObjectByName('brakelight') || null,
    indL: root.getObjectByName('indL') || null,
    indR: root.getObjectByName('indR') || null,
    wiperL: root.getObjectByName('wiperL') || null,
    wiperR: root.getObjectByName('wiperR') || null,
    autoBeam: root.getObjectByName('autoHeadlight') || null,
    busDoor: root.getObjectByName('busDoor') || null,
  };
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface EngineCallbacks {
  onHud: (snapshot: HudSnapshot) => void;
  onFinish: (summary: RideEndSummary) => void;
  onRoadSwap: () => void;
  onContextLost: (lost: boolean) => void;
}

export class KovaiGameEngine {
  private host: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private cam: THREE.PerspectiveCamera;
  private sun: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private motionBlurPass: ShaderPass | null = null;
  private isSoftwareGl: boolean;
  private isMobile: boolean;
  private street: ReturnType<typeof createStreetManager>;
  private atmosphere: ReturnType<typeof createAtmosphere>;
  private bikeModels = new Map<BikeCC, THREE.Group>();
  private coffeePoses = new Map<BikeCC, CoffeePoseFn>();
  private player: THREE.Group;
  private playerPose: CoffeePoseFn;
  private stopBlend = 0;
  private carMeshes = new Map<number, THREE.Group>();
  private pedMeshes = new Map<number, THREE.Group>();
  private cowMeshes = new Map<number, THREE.Group>();
  private eventMeshes = new Map<number, THREE.Group>();
  private puddleMeshes = new Map<number, THREE.Mesh>();
  private trapMeshes = new Map<number, THREE.Group>();
  private breakerMeshes = new Map<number, THREE.Mesh>();
  private hornRing: THREE.Mesh;
  private bikeLight: THREE.PointLight;
  private policeBike: THREE.Group;
  private lastComboCount = 0;
  private lastHitFlash = 0;
  private headlightBeam: THREE.Mesh;
  private fxPoints: THREE.Points;
  private fxPos: Float32Array;
  private fxCol: Float32Array;
  private fxVel: Float32Array;
  private fxLife: Float32Array;
  private fxCursor = 0;
  private splashTimer = 0;
  private carPools: THREE.Group[][] = Array.from({ length: 14 }, () => []);
  private stopMarker: THREE.Group;
  private cockpit: THREE.Group;
  private mirrorScreen: THREE.Mesh;
  private speedNeedle: THREE.Object3D;
  private fuelNeedle: THREE.Object3D;
  private lowFuelLed: THREE.Mesh;
  private lastCalloutKey = '';
  private lastRefuels = 0;

  private sim: SimulationHandle | null = null;
  private opts: GameOptions;
  private keys: InputKeys;
  private callbacks: EngineCallbacks;

  private active = false;
  private frameId = 0;
  private prevTime = 0;
  private elapsed = 0;
  private lastSave = 0;
  private lastHud = 0;
  private sayText = '';
  private sayUntil = 0;
  private budget = 0;
  private frameCount = 0;
  private scale = 1;
  private lightQuality = false;
  private selectedLevel = -1;
  private winsBefore = 0;
  private disposed = false;
  private onContextLostHandler: ((e: Event) => void) | null = null;
  private onContextRestoredHandler: (() => void) | null = null;
  private lastResizeW = 0;
  private lastResizeH = 0;
  private lastResizeRatio = 0;

  // Reusable math scratch objects (zero GC in loop)
  private _look = new THREE.Vector3();
  private _target = new THREE.Vector3();

  constructor(
    host: HTMLElement,
    opts: GameOptions,
    keys: InputKeys,
    callbacks: EngineCallbacks,
  ) {
    this.host = host;
    this.opts = opts;
    this.keys = keys;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.isMobile =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        Math.min(window.innerWidth, window.innerHeight) < 760);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    const maxDpr = this.isSoftwareGl || this.isMobile ? 1 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    const initShadows = !this.isSoftwareGl && !this.isMobile && opts.quality !== 'low';
    this.renderer.shadowMap.enabled = initShadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    setMaxAnisotropy(this.isMobile ? Math.min(2, this.renderer.capabilities.getMaxAnisotropy()) : this.renderer.capabilities.getMaxAnisotropy());

    this.renderer.domElement.className = 'w-full h-full block';
    host.innerHTML = '';
    host.appendChild(this.renderer.domElement);

    this.onContextLostHandler = (e: Event) => {
      e.preventDefault();
      callbacks.onContextLost(true);
    };
    this.onContextRestoredHandler = () => {
      callbacks.onContextLost(false);
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostHandler);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredHandler);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xffdfb8);
    this.scene.fog = new THREE.FogExp2(0xe8dac7, 0.0115);

    // Studio environment map for metallic bike paint, chrome exhaust, davara steel
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.15, this.isMobile ? 135 : 185);
    this.scene.add(this.cam);

    this.hemi = new THREE.HemisphereLight(0x98b5cc, 0x453b31, 1.06);
    this.scene.add(this.hemi);

    // Moody dusk raking key light (tight shadow frustum + fast crisp PCF shadows on desktop)
    this.sun = new THREE.DirectionalLight(0xffb870, 1.68);
    this.sun.position.set(-22, 16, -14);
    this.sun.castShadow = initShadows;
    const shadowRes = this.isMobile ? 512 : 1024;
    this.sun.shadow.mapSize.set(shadowRes, shadowRes);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 72;
    this.sun.shadow.camera.left = -20;
    this.sun.shadow.camera.right = 20;
    this.sun.shadow.camera.top = 20;
    this.sun.shadow.camera.bottom = -20;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // Warm-amber rim light outlining rider shoulders, helmet clearcoat & chrome exhaust
    this.rimLight = new THREE.DirectionalLight(0xffd296, 0.36);
    this.rimLight.position.set(14, 10, -24);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    // Dynamic warm headlamp fill illuminating passing vehicles, cows, roadwork & speed breakers at dusk/rain/night
    this.bikeLight = new THREE.PointLight(0xffe0a3, 0, 20, 1.6);
    this.scene.add(this.bikeLight);

    // Expanding 3D golden horn shockwave ring ahead of the bike
    this.hornRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.9, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffd24d,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.hornRing.rotation.x = -Math.PI / 2;
    this.hornRing.visible = false;
    this.scene.add(this.hornRing);

    // Post-processing pipeline (desktop GPU only; mobile & software WebGL render directly for smooth FPS)
    if (!this.isSoftwareGl && !this.isMobile) {
      const w = this.host.clientWidth || window.innerWidth;
      const h = this.host.clientHeight || window.innerHeight;
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.cam));
      const bloomScale = this.isMobile ? 0.25 : 0.35;
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w * bloomScale)), Math.max(1, Math.floor(h * bloomScale))),
        0.09,
        0.24,
        1.28,
      );
      this.composer.addPass(this.bloomPass);
      this.motionBlurPass = new ShaderPass(MotionBlurVignetteShader);
      this.composer.addPass(this.motionBlurPass);
      this.composer.addPass(new OutputPass());
    }

    this.atmosphere = createAtmosphere(
      this.scene,
      this.renderer,
      this.cam,
      this.sun,
      this.hemi,
      this.isSoftwareGl,
      this.isMobile,
    );
    this.street = createStreetManager(this.scene);

    // Lazily build only the active player vehicle upfront (avoids compiling 7x 13.9k-tri rigs on mobile startup)
    const initial = this.getOrBuildPlayerVehicle(opts.bike);
    initial.model.visible = true;
    this.player = initial.model;
    this.playerPose = initial.pose;

    // Mission delivery stop lane marker
    this.stopMarker = new THREE.Group();
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 6.2),
      new THREE.MeshBasicMaterial({
        color: 0x126b49,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.04;
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 3.8, 10),
      new THREE.MeshBasicMaterial({ color: 0xd9a843, transparent: true, opacity: 0.56, depthWrite: false }),
    );
    beacon.position.y = 1.9;
    this.stopMarker.add(pad, beacon);
    this.stopMarker.visible = false;
    this.scene.add(this.stopMarker);

    // Minimalist helmet cockpit + live rear-view mirror + 3D handlebar speedo & fuel dials!
    this.cockpit = new THREE.Group();
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1d20, roughness: 0.5, metalness: 0.6 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e6, roughness: 0.18, metalness: 0.9 });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 10), darkMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, -0.34, -0.62);
    this.cockpit.add(bar);

    // Grips on handlebar ends
    for (const d of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 10), darkMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(d * 0.34, -0.34, -0.62);
      this.cockpit.add(grip);
    }

    // Dual-dial cluster backing
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.115, 0.028), darkMat);
    dash.position.set(0, -0.255, -0.6);
    dash.rotation.x = -0.32;
    this.cockpit.add(dash);

    // Speedometer dial face texture (0–100 km/h)
    const speedTex = canvasTexture(160, 160, (ctx) => {
      ctx.fillStyle = '#11161b';
      ctx.beginPath();
      ctx.arc(80, 80, 76, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.stroke();
      for (let k = 0; k <= 10; k++) {
        const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
        ctx.strokeStyle = k >= 8 ? '#ff5442' : '#f5ebd6';
        ctx.lineWidth = k % 2 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(80 + Math.cos(a) * 52, 80 + Math.sin(a) * 52);
        ctx.lineTo(80 + Math.cos(a) * 66, 80 + Math.sin(a) * 66);
        ctx.stroke();
      }
      ctx.fillStyle = '#f5b92a';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KM/H', 80, 118);
    });
    const speedDial = new THREE.Mesh(
      new THREE.CircleGeometry(0.056, 24),
      new THREE.MeshBasicMaterial({ map: speedTex }),
    );
    speedDial.position.set(-0.062, -0.252, -0.583);
    speedDial.rotation.x = -0.32;
    this.cockpit.add(speedDial);

    const sBezel = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.005, 8, 24), chromeMat);
    sBezel.position.set(-0.062, -0.252, -0.582);
    sBezel.rotation.x = -0.32;
    this.cockpit.add(sBezel);

    this.speedNeedle = new THREE.Group();
    this.speedNeedle.position.set(-0.062, -0.252, -0.58);
    this.speedNeedle.rotation.x = -0.32;
    const snBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.0045, 0.044, 0.003),
      new THREE.MeshBasicMaterial({ color: 0xff453a }),
    );
    snBar.position.y = 0.018;
    this.speedNeedle.add(snBar);
    this.cockpit.add(this.speedNeedle);

    // Fuel gauge dial face texture (E–F)
    const fuelTex = canvasTexture(128, 128, (ctx) => {
      ctx.fillStyle = '#11161b';
      ctx.beginPath();
      ctx.arc(64, 64, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.stroke();
      for (let k = 0; k <= 4; k++) {
        const a = Math.PI * 0.8 + (k / 4) * Math.PI * 1.4;
        ctx.strokeStyle = k === 0 ? '#d42f36' : k === 4 ? '#5cd09d' : '#f5f1e6';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(64 + Math.cos(a) * 38, 64 + Math.sin(a) * 38);
        ctx.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52);
        ctx.stroke();
      }
      ctx.fillStyle = '#5cd09d';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('F', 96, 86);
      ctx.fillStyle = '#d42f36';
      ctx.fillText('E', 32, 86);
    });
    const fuelDial = new THREE.Mesh(
      new THREE.CircleGeometry(0.044, 24),
      new THREE.MeshBasicMaterial({ map: fuelTex }),
    );
    fuelDial.position.set(0.068, -0.252, -0.583);
    fuelDial.rotation.x = -0.32;
    this.cockpit.add(fuelDial);

    const fBezel = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0045, 8, 24), chromeMat);
    fBezel.position.set(0.068, -0.252, -0.582);
    fBezel.rotation.x = -0.32;
    this.cockpit.add(fBezel);

    this.fuelNeedle = new THREE.Group();
    this.fuelNeedle.position.set(0.068, -0.252, -0.58);
    this.fuelNeedle.rotation.x = -0.32;
    const fnBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.034, 0.003),
      new THREE.MeshBasicMaterial({ color: 0xd42f36 }),
    );
    fnBar.position.y = 0.014;
    this.fuelNeedle.add(fnBar);
    this.cockpit.add(this.fuelNeedle);

    this.lowFuelLed = new THREE.Mesh(
      new THREE.CircleGeometry(0.0085, 10),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    );
    this.lowFuelLed.position.set(0.008, -0.215, -0.578);
    this.lowFuelLed.rotation.x = -0.32;
    this.lowFuelLed.visible = false;
    this.cockpit.add(this.lowFuelLed);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.145, 0.018), darkMat);
    frame.position.set(0, 0.25, -0.58);
    this.cockpit.add(frame);

    this.mirrorScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.255, 0.125),
      new THREE.MeshBasicMaterial({ map: this.atmosphere.mirrorTexture }),
    );
    this.mirrorScreen.position.set(0, 0.25, -0.57);
    this.mirrorScreen.scale.x = -1; // mirror flip
    this.cockpit.add(this.mirrorScreen);
    this.cockpit.visible = false;
    this.cam.add(this.cockpit);

    this.policeBike = buildPoliceBike();
    this.policeBike.visible = false;
    this.scene.add(this.policeBike);

    // Volumetric player headlight beam cone (visible at night & softly in monsoon)
    const beamGeo = new THREE.ConeGeometry(2.65, 16, 18, 1, true);
    beamGeo.translate(0, -8, 0);
    beamGeo.rotateX(Math.PI / 2 - 0.08);
    this.headlightBeam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfff2c2,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.headlightBeam.visible = false;
    this.scene.add(this.headlightBeam);

    // Zero-GC pooled particle system (rain tyre spray, pothole sparks, crash dust)
    this.fxPos = new Float32Array(FX_COUNT * 3);
    this.fxCol = new Float32Array(FX_COUNT * 3);
    this.fxVel = new Float32Array(FX_COUNT * 3);
    this.fxLife = new Float32Array(FX_COUNT);
    for (let i = 0; i < FX_COUNT; i++) {
      this.fxPos[i * 3 + 1] = -999;
    }
    const fxGeo = new THREE.BufferGeometry();
    fxGeo.setAttribute('position', new THREE.BufferAttribute(this.fxPos, 3));
    fxGeo.setAttribute('color', new THREE.BufferAttribute(this.fxCol, 3));
    this.fxPoints = new THREE.Points(
      fxGeo,
      new THREE.PointsMaterial({
        size: 0.22,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.fxPoints.frustumCulled = false;
    this.scene.add(this.fxPoints);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cam);
    }
    this.resize();
  }

  private emitFx(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    life: number,
  ): void {
    const i = this.fxCursor;
    this.fxCursor = (this.fxCursor + 1) % FX_COUNT;
    const i3 = i * 3;
    this.fxPos[i3] = x;
    this.fxPos[i3 + 1] = y;
    this.fxPos[i3 + 2] = z;
    this.fxVel[i3] = vx;
    this.fxVel[i3 + 1] = vy;
    this.fxVel[i3 + 2] = vz;
    this.fxCol[i3] = r;
    this.fxCol[i3 + 1] = g;
    this.fxCol[i3 + 2] = b;
    this.fxLife[i] = life;
  }

  private updateFx(dt: number): void {
    let dirty = false;
    for (let i = 0; i < FX_COUNT; i++) {
      if (this.fxLife[i] <= 0) continue;
      dirty = true;
      this.fxLife[i] -= dt;
      const i3 = i * 3;
      if (this.fxLife[i] <= 0) {
        this.fxPos[i3 + 1] = -999;
        continue;
      }
      this.fxVel[i3 + 1] -= 9.5 * dt;
      this.fxPos[i3] += this.fxVel[i3] * dt;
      this.fxPos[i3 + 1] += this.fxVel[i3 + 1] * dt;
      this.fxPos[i3 + 2] += this.fxVel[i3 + 2] * dt;
      if (this.fxPos[i3 + 1] < 0.04) {
        this.fxPos[i3 + 1] = 0.04;
        this.fxVel[i3 + 1] *= -0.3;
        this.fxVel[i3] *= 0.65;
        this.fxVel[i3 + 2] *= 0.65;
      }
    }
    if (dirty) {
      (this.fxPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (this.fxPoints.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private getOrBuildPlayerVehicle(cc: BikeCC): { model: THREE.Group; pose: CoffeePoseFn } {
    const resolvedCc = BIKE_ORDER.includes(cc) ? cc : 100;
    const existing = this.bikeModels.get(resolvedCc);
    const existingPose = this.coffeePoses.get(resolvedCc);
    if (existing && existingPose) {
      return { model: existing, pose: existingPose };
    }
    const m = buildBike(resolvedCc, true);
    m.visible = false;
    this.scene.add(m);
    const pose = createCoffeePose(m);
    this.bikeModels.set(resolvedCc, m);
    this.coffeePoses.set(resolvedCc, pose);
    return { model: m, pose };
  }

  resize(): void {
    const w = Math.max(1, this.host.clientWidth || window.innerWidth);
    const h = Math.max(1, this.host.clientHeight || window.innerHeight);
    this.lightQuality =
      this.isSoftwareGl ||
      this.opts.quality === 'low' ||
      (this.opts.quality === 'auto' && (this.isMobile || this.scale < 0.92));
    const shadowsEnabled = !this.isSoftwareGl && !this.lightQuality && this.opts.quality !== 'low';
    this.renderer.shadowMap.enabled = shadowsEnabled;
    this.sun.castShadow = shadowsEnabled;
    const maxDpr = this.isSoftwareGl ? 1 : this.isMobile ? (this.opts.quality === 'high' ? 1.2 : 1) : 1.5;
    const baseRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
    const ratio = Math.max(0.65, this.opts.quality === 'low' ? Math.min(baseRatio, 1) * 0.8 : baseRatio * this.scale);
    const sizeChanged =
      w !== this.lastResizeW ||
      h !== this.lastResizeH ||
      Math.abs(ratio - this.lastResizeRatio) > 0.001;

    if (sizeChanged) {
      this.lastResizeW = w;
      this.lastResizeH = h;
      this.lastResizeRatio = ratio;
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(w, h, false);
      if (this.composer && !this.lightQuality) {
        this.composer.setPixelRatio(ratio);
        this.composer.setSize(w, h);
      }
      if (this.bloomPass) {
        const bloomScale = this.isMobile ? 0.25 : 0.35;
        this.bloomPass.resolution.set(Math.max(1, Math.floor(w * bloomScale)), Math.max(1, Math.floor(h * bloomScale)));
      }
    }
    this.cam.aspect = w / Math.max(1, h);
    this.cam.updateProjectionMatrix();
    if (sizeChanged && this.sim) {
      this.draw(0, this.sim.state);
    }
  }

  private say(text: string, dur = 1.9, fromCrash = false): void {
    this.sayText = text;
    this.sayUntil = this.elapsed + dur;
    if (fromCrash) return;
    if (text.startsWith('Pothole') || text.startsWith('Flooded pothole')) soundEngine.speakEvent('pothole', true);
    else if (text.startsWith('Red light')) soundEngine.speakEvent('redLight', true);
    else if (text.startsWith('Speed trap')) soundEngine.speakEvent('speedTrap', true);
    else if (text.startsWith('Speed check clear')) soundEngine.speakEvent('speedClear');
    else if (text.startsWith('Near miss') || text.startsWith('Clean weave')) soundEngine.speakEvent('nearMiss');
    else if (text.startsWith('Low fuel')) soundEngine.speakEvent('lowFuel', true);
    else if (text.startsWith('Tank full') || text.startsWith('Refuelled')) soundEngine.speakEvent('refuel');
    else if (text.startsWith('Enjoying ')) soundEngine.speakEvent('coffee');
    else if (text.startsWith('Bike serviced') || text.startsWith('Bike repaired') || text.startsWith('Bike fully repaired')) soundEngine.speakEvent('repair');
    else if (text.startsWith('Cow stepping') || text.startsWith('Aiyo maadu') || text.startsWith('Aiyo naai') || text.startsWith('Path cleared')) soundEngine.speakEvent('cowClear');
    else if (text.startsWith('Auto yielding') || text.startsWith('Wrong-way auto') || text.startsWith('Traffic parting') || text.startsWith('Vehicle yielding')) soundEngine.speakEvent('autoYield');
    else if (text.startsWith('Patrol cleared') || text.startsWith('Warning issued')) soundEngine.speakEvent('patrolClear');
    else if (text.startsWith('Monsoon clouds')) soundEngine.speakEvent('rain');
    else if (text.startsWith('Evening dusk')) soundEngine.speakEvent('night');
    else if (text.startsWith('Clear Coimbatore')) soundEngine.speakEvent('clearSky');
    else if (text.startsWith('Rush wave')) soundEngine.speakEvent('rushWave');
    else if (text.startsWith('Bike damage') || text.startsWith('Critical damage') || text.startsWith('Bike totalled')) soundEngine.speakEvent('speedTrap', true);
  }

  private applyPaint(colorHex: number): void {
    this.player.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mat = o.material;
      if (mat instanceof THREE.MeshPhysicalMaterial && mat.name === 'enamel') {
        mat.color.setHex(colorHex || mat.userData.factory);
      }
    });
    // Ensure active player vehicle models wear the selected Pushpa Raj outfit
    for (const model of this.bikeModels.values()) {
      applyOutfitToObject(model, this.opts.outfit || 'emerald');
    }
  }

  startRide(
    opts: GameOptions,
    level = -1,
    cleanRun = false,
    extra?: {
      endless?: boolean;
      daily?: DailyChallengeDef;
      startS?: number;
      route?: number;
      startPaused?: boolean;
    },
  ): void {
    this.opts = opts;
    this.selectedLevel = level;
    this.winsBefore = countWins(opts);
    this.elapsed = 0;
    this.lastSave = 0;
    this.lastHud = 0;
    this.budget = 0;
    this.frameCount = 0;
    this.scale = 1;
    this.sayText = '';
    this.sayUntil = 0;
    this.lastHitFlash = 0;
    this.lastCalloutKey = '';
    this.lastRefuels = 0;
    for (let i = 0; i < FX_COUNT; i++) {
      this.fxLife[i] = 0;
      this.fxPos[i * 3 + 1] = -999;
    }
    (this.fxPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

    this.clearActors();
    this.street.reset();
    this.resize();

    const chosen = this.getOrBuildPlayerVehicle(opts.bike);
    for (const m of this.bikeModels.values()) {
      m.visible = m === chosen.model;
    }
    this.player = chosen.model;
    this.playerPose = chosen.pose;
    this.applyPaint(opts.paint);

    const routeOverride = extra?.daily ? extra.daily.route : extra?.route;
    this.sim = createSimulation(
      {
        ...opts,
        route: cleanRun ? 0 : (routeOverride ?? opts.route),
        level: cleanRun || extra?.endless || extra?.daily ? -1 : level,
        free: cleanRun ? true : extra?.endless || extra?.daily ? true : level >= 0 ? false : opts.free,
        endless: extra?.endless,
        daily: extra?.daily,
        startS: extra?.startS,
      },
      this.keys,
      (isPed, side, targetType) => {
        if (!cleanRun) this.say(soundEngine.contact(isPed, side, targetType), 2.5, true);
        else soundEngine.contact(isPed, side, targetType);
      },
      (msg, d) => this.say(msg, d),
      (side) => soundEngine.rearHorn(side),
    );
    this.sim.state.cleanRun = cleanRun;
    if (extra?.daily) {
      this.sayText = `Daily: ${extra.daily.title}`;
      this.sayUntil = this.elapsed + 2.6;
    } else if (extra?.endless) {
      this.sayText = 'Endless Rush · Ride as far as you can!';
      this.sayUntil = this.elapsed + 2.4;
    }

    if (extra?.startPaused) {
      this.draw(0.016, this.sim.state);
      this.pushHud(this.sim.state);
      this.setPaused(true);
    } else {
      this.setPaused(false);
      this.pushHud(this.sim.state);
    }
  }

  jumpToCheckpoint(route: number, startS: number): void {
    if (!this.sim) return;
    const prior = this.sim.state;
    this.opts.route = route;
    this.opts.free = true;
    saveProgress(this.opts);
    this.clearActors();
    this.street.reset();
    this.sim = createSimulation(
      { ...this.opts, route, level: -1, free: true, startS },
      this.keys,
      (isPed, side, targetType) => this.say(soundEngine.contact(isPed, side, targetType), 2.5, true),
      (msg, d) => this.say(msg, d),
      (side) => soundEngine.rearHorn(side),
    );
    const next = this.sim.state;
    next.time = prior.time;
    next.tripDistance = prior.tripDistance;
    next.stress = Math.min(80, prior.stress);
    next.peak = prior.peak;
    next.contacts = prior.contacts;
    next.people = prior.people;
    next.reds = prior.reds;
    next.earnings = prior.earnings;
    next.nearMissBonus = prior.nearMissBonus;
    next.nearMissBest = prior.nearMissBest;
    next.nearMissCount = prior.nearMissCount;
    next.policeStops = prior.policeStops;
    next.repairs = prior.repairs;
    next.fines = prior.fines;
    next.fuel = prior.fuel;
    next.fuelCost = prior.fuelCost;
    next.refuels = prior.refuels;
    next.lowFuelWarned = prior.lowFuelWarned;
    next.coffeeCost = prior.coffeeCost;
    next.breaks = prior.breaks;
    next.damage = prior.damage;
    next.paint = prior.paint;
    next.started = true;
    this.lastRefuels = next.refuels;
    this.lastCalloutKey = '';
    this.sim.update(0.001, prior.music);
    this.callbacks.onRoadSwap();
    this.say(`${next.trip.from} · ${Math.round(startS)} m`, 2.0);
    this.setPaused(false);
    this.pushHud(next);
  }

  setPaused(paused: boolean): void {
    if (paused && this.sim) {
      saveProgress(this.opts);
    }
    this.active = !paused;
    this.prevTime = 0;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    soundEngine.setStreetActive(!paused && Boolean(this.sim));
    if (this.active) {
      this.scheduleNext();
    }
  }

  setWeather(weather: WeatherMode): void {
    if (!this.sim || this.sim.state.mission) return;
    this.sim.state.weather = weather;
    this.opts.weather = weather;
    saveProgress(this.opts);
  }

  toggleCruise(): void {
    if (!this.sim) return;
    this.sim.state.cruise = !this.sim.state.cruise;
    this.say(
      this.sim.state.cruise
        ? 'Cruise on · Steer freely · Brake to take over'
        : 'Cruise off',
      1.8,
    );
  }

  honk(): void {
    if (!this.sim) return;
    if (this.sim.honk()) {
      soundEngine.horn(true);
    }
  }

  orderCoffee(drink: CoffeeDrinkDef): void {
    this.sim?.orderCoffee(drink);
    if (this.sim) this.pushHud(this.sim.state);
  }

  closeCoffeeMenu(): void {
    this.sim?.closeCoffeeMenu();
    if (this.sim) this.pushHud(this.sim.state);
  }

  buyFuel(costRupees: number, targetPct: number): void {
    this.sim?.buyFuel(costRupees, targetPct);
    if (this.sim) this.pushHud(this.sim.state);
  }

  repairBike(costRupees: number): void {
    this.sim?.repairBike(costRupees);
    if (this.sim) this.pushHud(this.sim.state);
  }

  closeRefuelMenu(): void {
    this.sim?.closeRefuelMenu();
    if (this.sim) this.pushHud(this.sim.state);
  }

  updateOptions(opts: GameOptions): void {
    this.opts = opts;
    this.applyPaint(opts.paint);
    this.resize();
  }

  private clearActors(): void {
    for (const [id, mesh] of this.carMeshes.entries()) {
      this.scene.remove(mesh);
      const t = mesh.userData.type as number;
      if (t !== undefined) this.carPools[t].push(mesh);
      this.carMeshes.delete(id);
    }
    for (const m of this.pedMeshes.values()) this.scene.remove(m);
    this.pedMeshes.clear();
    for (const m of this.cowMeshes.values()) this.scene.remove(m);
    this.cowMeshes.clear();
    for (const m of this.eventMeshes.values()) this.scene.remove(m);
    this.eventMeshes.clear();
    for (const m of this.puddleMeshes.values()) this.scene.remove(m);
    this.puddleMeshes.clear();
    for (const m of this.trapMeshes.values()) this.scene.remove(m);
    this.trapMeshes.clear();
    for (const m of this.breakerMeshes.values()) this.scene.remove(m);
    this.breakerMeshes.clear();
    this.hornRing.visible = false;
    this.policeBike.visible = false;
    this.lastComboCount = 0;
  }

  private plot(obj: THREE.Object3D, s: number, x: number, y: number): void {
    obj.position.set(roadCenter(s) + x, y, -s);
    obj.rotation.set(0, roadYaw(s), 0);
  }

  private syncCars(state: SimState): void {
    const seen = new Set<number>();
    const liftAt = (t: number) => roadElevation(t, state.route, Boolean(state.exit));
    const blink = Math.floor(state.worldTime * 4.5) % 2 === 0;
    const laneXs = state.highway ? [-4.45, 0, 10.35, 4.45] : [-3.95, 0.08, 4.18];
    const wiping = state.weather === 'rain';
    const wiperSweep = wiping ? Math.sin(state.worldTime * 5.2) * 0.68 : -0.62;
    const showAutoLights = state.weather === 'night' || state.weather === 'rain' || state.route === 5;

    for (const c of state.cars) {
      seen.add(c.id);
      let m = this.carMeshes.get(c.id);
      if (!m) {
        m = this.carPools[c.type].pop() || buildVehicle(c.type);
        m.userData.type = c.type;
        m.userData.fx = cacheCarFx(m);
        if (this.isMobile || this.lightQuality) {
          m.traverse((o) => {
            if (o instanceof THREE.Mesh) o.castShadow = false;
          });
        }
        this.carMeshes.set(c.id, m);
        this.scene.add(m);
      }
      const cElev = liftAt(c.s);
      this.plot(m, c.s, c.x, cElev);
      const slopePitch = Math.atan((liftAt(c.s + 1) - liftAt(c.s - 1)) * 0.5);
      const oncoming = c.lane === 2 || Boolean(c.wrongWay);
      m.rotation.order = 'YXZ';
      m.rotation.y += (oncoming ? Math.PI : 0) + (c.turn || 0);
      m.rotation.x = oncoming ? -slopePitch : slopePitch;

      const fx = m.userData.fx as CarFxRefs | undefined;
      if (fx) {
        const dirSign = c.lane === 2 || c.wrongWay ? 1 : -1;
        for (const w of fx.wheels) {
          w.obj.rotation.x = (c.s / w.radius) * dirSign;
        }
        if (fx.brake) fx.brake.visible = Boolean(c.brake);
        const hazard = (c.dwell || 0) > 0 || Boolean(c.wrongWay);
        if (hazard) {
          if (fx.indL) fx.indL.visible = blink;
          if (fx.indR) fx.indR.visible = blink;
        } else if (c.to != null && c.from !== undefined) {
          const tx = laneXs[c.to] ?? c.from;
          if (fx.indL) fx.indL.visible = blink && tx < c.from;
          if (fx.indR) fx.indR.visible = blink && tx > c.from;
        } else {
          if (fx.indL) fx.indL.visible = false;
          if (fx.indR) fx.indR.visible = false;
        }
        // Working windshield wipers in monsoon rain
        if (fx.wiperL) fx.wiperL.rotation.z = wiperSweep;
        if (fx.wiperR) fx.wiperR.rotation.z = wiperSweep;
        // Working auto-rickshaw headlights in dusk/rain/night or wrong-way alert
        if (fx.autoBeam) fx.autoBeam.visible = showAutoLights || Boolean(c.wrongWay);
        // Sliding bus passenger door when dwelling at bus stop
        if (fx.busDoor) {
          const baseZ = Number(fx.busDoor.userData.baseZ) || -2.85;
          const openTarget = hazard ? baseZ + 0.92 : baseZ;
          fx.busDoor.position.z += (openTarget - fx.busDoor.position.z) * 0.12;
        }
      }
    }

    for (const [id, m] of this.carMeshes.entries()) {
      if (!seen.has(id)) {
        this.scene.remove(m);
        const t = m.userData.type as number;
        this.carPools[t].push(m);
        this.carMeshes.delete(id);
      }
    }
  }

  private syncPeds(state: SimState): void {
    const seen = new Set<number>();
    const wt = state.worldTime;
    const liftAt = (t: number) => roadElevation(t, state.route, Boolean(state.exit));
    for (const p of state.peds) {
      seen.add(p.id);
      let m = this.pedMeshes.get(p.id);
      if (!m) {
        m = buildPedestrian(p.id);
        m.userData.bones = {
          pelvis: m.getObjectByName('pelvis'),
          torso: m.getObjectByName('torso'),
          head: m.getObjectByName('head'),
          hipL: m.getObjectByName('hipL'),
          hipR: m.getObjectByName('hipR'),
          kneeL: m.getObjectByName('kneeL'),
          kneeR: m.getObjectByName('kneeR'),
          ankleL: m.getObjectByName('ankleL'),
          ankleR: m.getObjectByName('ankleR'),
          shL: m.getObjectByName('shoulderL'),
          shR: m.getObjectByName('shoulderR'),
          elL: m.getObjectByName('elbowL'),
          elR: m.getObjectByName('elbowR'),
        };
        this.pedMeshes.set(p.id, m);
        this.scene.add(m);
      }

      const { pelvis, torso, head, hipL, hipR, kneeL, kneeR, ankleL, ankleR, shL, shR, elL, elR } = m.userData.bones as Record<string, THREE.Object3D | undefined>;
      const rw = roadWidth(p.s);
      const curbT = Math.max(0, Math.min(1, (Math.abs(p.x) - (rw - 0.08)) / 0.24));
      const curbLift = curbT * curbT * (3 - 2 * curbT) * 0.165;
      const pElev = liftAt(p.s) + curbLift;

      if (p.fall >= 0) {
        // Smooth stumble -> fall flat -> brief pause -> push up & recover
        let fallAngle = Math.PI * 0.48;
        if (p.fall < 0.38) {
          fallAngle = Math.sin((p.fall / 0.38) * (Math.PI / 2)) * (Math.PI * 0.48);
        } else if (p.fall > 2.35) {
          const rec = Math.min(1, (p.fall - 2.35) / 0.85);
          fallAngle = (1 - rec * rec * (3 - 2 * rec)) * (Math.PI * 0.48);
        }
        this.plot(m, p.s, p.x, pElev + 0.14 * (fallAngle / (Math.PI * 0.48)));
        // Apply yaw before pitch so fallen pedestrians drop straight along their crossing direction on curves
        m.rotation.order = 'YXZ';
        m.rotation.y += p.d > 0 ? Math.PI / 2 : -Math.PI / 2;
        m.rotation.x = fallAngle;
        if (pelvis) {
          pelvis.position.set(0, 0.9, 0);
          pelvis.rotation.set(0, 0, 0);
        }
        if (torso) torso.rotation.set(0, 0, 0);
        if (head) head.rotation.set(0, 0, 0);
        if (hipL) hipL.rotation.set(-0.22, 0, -0.1);
        if (hipR) hipR.rotation.set(0.18, 0, 0.1);
        if (kneeL) kneeL.rotation.x = 0.55;
        if (kneeR) kneeR.rotation.x = 0.32;
        if (shL) shL.rotation.set(-0.6, 0, -0.35);
        if (shR) shR.rotation.set(-0.4, 0, 0.35);
        if (elL) elL.rotation.x = -0.7;
        if (elR) elR.rotation.x = -0.5;
        continue;
      }

      this.plot(m, p.s, p.x, pElev);
      m.rotation.order = 'YXZ';
      m.rotation.y += p.d > 0 ? Math.PI / 2 : -Math.PI / 2;
      m.rotation.x = 0;

      if (p.wait) {
        // Lifelike idle wait at crosswalk: subtle breathing, weight shift & traffic head scan
        const idlePhase = wt * 1.6 + p.id * 1.37;
        const breathe = Math.sin(idlePhase);
        if (pelvis) {
          pelvis.position.set(Math.sin(idlePhase * 0.45) * 0.015, 0.9, 0);
          pelvis.rotation.set(0, 0, Math.sin(idlePhase * 0.45) * 0.02);
        }
        if (torso) {
          torso.rotation.set(0.02 + breathe * 0.012, Math.sin(idlePhase * 0.3) * 0.04, 0);
        }
        if (head) {
          head.rotation.set(0.02, Math.sin(idlePhase * 0.65) * 0.28, 0);
        }
        if (hipL) hipL.rotation.set(-0.02, 0, -0.015);
        if (hipR) hipR.rotation.set(0.02, 0, 0.015);
        if (kneeL) kneeL.rotation.x = 0.05;
        if (kneeR) kneeR.rotation.x = 0.04;
        if (ankleL) ankleL.rotation.x = -0.02;
        if (ankleR) ankleR.rotation.x = -0.02;
        if (shL) shL.rotation.set(0.02, 0, -0.06);
        if (shR) shR.rotation.set(0.02, 0, 0.06);
        if (elL) elL.rotation.x = -0.18 + breathe * 0.02;
        if (elR) elR.rotation.x = -0.18 + breathe * 0.02;
      } else {
        // Full articulated human walk cycle (right-handed math: -hipX swings forward, +kneeX bends backward, -elbowX bends forward!)
        const phase = p.steps * 4.75 + p.id * 0.9;
        const s1 = Math.sin(phase);
        const c1 = Math.cos(phase);
        const strideAmp = p.recovered ? 0.64 : 0.48;

        // Pelvis double-frequency vertical bob + natural hip sway & yaw rotation
        if (pelvis) {
          const bob = Math.abs(s1) * 0.036;
          pelvis.position.set(c1 * 0.016, 0.885 + bob, 0);
          pelvis.rotation.set(0.02, s1 * 0.1, c1 * 0.035);
        }
        // Torso counter-rotates smoothly against pelvis twist + slight athletic forward lean
        if (torso) {
          torso.rotation.set(0.055 + Math.abs(c1) * 0.018, -s1 * 0.14, -c1 * 0.025);
        }
        // Head stays stabilized while looking ahead across the road
        if (head) {
          head.rotation.set(-0.04, s1 * 0.05, 0);
        }

        // Left leg stride
        const lSwing = s1 * strideAmp;
        const lLift = Math.max(0, -Math.sin(phase - 0.55));
        if (hipL) hipL.rotation.set(-lSwing, 0, -0.02);
        if (kneeL) kneeL.rotation.x = 0.06 + lLift * 0.72 + Math.max(0, lSwing) * 0.14;
        if (ankleL) ankleL.rotation.x = lSwing * 0.24 - lLift * 0.18;

        // Right leg stride (180 deg out of phase)
        const rSwing = -s1 * strideAmp;
        const rLift = Math.max(0, Math.sin(phase - 0.55));
        if (hipR) hipR.rotation.set(-rSwing, 0, 0.02);
        if (kneeR) kneeR.rotation.x = 0.06 + rLift * 0.72 + Math.max(0, rSwing) * 0.14;
        if (ankleR) ankleR.rotation.x = rSwing * 0.24 - rLift * 0.18;

        // Counter-swinging arms with naturally bent elbows (tuck slightly more on forward swing)
        if (shL) shL.rotation.set(lSwing * 0.86, 0, -0.08);
        if (elL) elL.rotation.x = -0.22 - Math.max(0, -lSwing) * 0.55;
        if (shR) shR.rotation.set(rSwing * 0.86, 0, 0.08);
        if (elR) elR.rotation.x = -0.22 - Math.max(0, -rSwing) * 0.55;
      }
    }

    for (const [id, m] of this.pedMeshes.entries()) {
      if (!seen.has(id)) {
        this.scene.remove(m);
        this.pedMeshes.delete(id);
      }
    }
  }

  private syncDynamicProps(state: SimState): void {
    const liftAt = (t: number) => roadElevation(t, state.route, Boolean(state.exit));
    const slopeAt = (t: number) => Math.atan((liftAt(t + 1) - liftAt(t - 1)) * 0.5);
    const blink = Math.floor(state.worldTime * 8) % 2 === 0;

    // Cows, stray dogs & street pushcarts
    const seenCows = new Set<number>();
    for (const cow of state.cows) {
      seenCows.add(cow.id);
      let m = this.cowMeshes.get(cow.id);
      if (!m) {
        if (cow.kind === 'dog') {
          m = buildDog(cow.id);
        } else if (cow.kind === 'cart') {
          m = buildStreetCart(cow.id);
        } else {
          m = buildCow(cow.id);
        }
        m.userData.legs = {
          fl: m.getObjectByName('legFL'),
          fr: m.getObjectByName('legFR'),
          bl: m.getObjectByName('legBL'),
          br: m.getObjectByName('legBR'),
          tail: m.getObjectByName('tail'),
          head: m.getObjectByName('head'),
          wheelL: m.getObjectByName('wheelL'),
          wheelR: m.getObjectByName('wheelR'),
        };
        this.cowMeshes.set(cow.id, m);
        this.scene.add(m);
      }
      const { fl, fr, bl, br, tail, head, wheelL, wheelR } = m.userData.legs as Record<string, THREE.Object3D | undefined>;
      if (cow.kind === 'cart') {
        this.plot(m, cow.s, cow.x, liftAt(cow.s));
        // Pitch wooden pushcart flush along Ghat / Ooty hill slopes and spin spoked wheels
        m.rotation.order = 'YXZ';
        m.rotation.x = slopeAt(cow.s);
        const spin = -cow.s / 0.42;
        if (wheelL) wheelL.rotation.x = spin;
        if (wheelR) wheelR.rotation.x = spin;
      } else {
        const isDog = cow.kind === 'dog';
        const rw = roadWidth(cow.s);
        const curbT = Math.max(0, Math.min(1, (Math.abs(cow.x) - (rw - 0.08)) / 0.24));
        const curbLift = curbT * curbT * (3 - 2 * curbT) * 0.165;
        const moving = !cow.wait && cow.steps > 0;
        const bob = moving ? Math.abs(Math.sin(cow.steps * 4.5)) * (isDog ? 0.025 : 0.018) : 0;
        this.plot(m, cow.s, cow.x, liftAt(cow.s) + curbLift + bob);
        m.rotation.order = 'YXZ';
        m.rotation.y += cow.d > 0 ? -Math.PI / 2 : Math.PI / 2;
        m.rotation.x = 0;
        const amp = isDog ? 0.42 : 0.26;
        const swing = cow.wait ? 0 : Math.sin(cow.steps * 4.5) * amp;
        if (fl) fl.rotation.x = swing;
        if (br) br.rotation.x = swing;
        if (fr) fr.rotation.x = -swing;
        if (bl) bl.rotation.x = -swing;
        if (tail) tail.rotation.z = Math.sin(state.worldTime * (isDog ? 7.5 : 3.4) + cow.id) * (isDog ? 0.36 : 0.24);
        if (head) head.rotation.x = cow.wait ? Math.sin(state.worldTime * 1.4 + cow.id) * 0.05 : Math.sin(cow.steps * 4.5) * 0.06;
      }
    }
    for (const [id, m] of this.cowMeshes.entries()) {
      if (!seenCows.has(id)) {
        this.scene.remove(m);
        this.cowMeshes.delete(id);
      }
    }

    // Dynamic events (processions, police barricades & monsoon roadwork)
    const seenEv = new Set<number>();
    for (const ev of state.events) {
      seenEv.add(ev.id);
      let m = this.eventMeshes.get(ev.id);
      if (!m) {
        m =
          ev.kind === 'procession'
            ? buildProcessionGroup()
            : ev.kind === 'roadwork'
            ? buildRoadworkGroup()
            : buildBarricadeGroup();
        this.eventMeshes.set(ev.id, m);
        this.scene.add(m);
      }
      this.plot(m, ev.s, ev.x, liftAt(ev.s));
      m.rotation.order = 'YXZ';
      m.rotation.x = slopeAt(ev.s);
      const amber = m.getObjectByName('beaconAmber');
      if (amber) amber.visible = blink;
    }
    for (const [id, m] of this.eventMeshes.entries()) {
      if (!seenEv.has(id)) {
        this.scene.remove(m);
        this.eventMeshes.delete(id);
      }
    }

    // Speed breakers spanning across the road (pitched flush on hill slopes!)
    const seenBr = new Set<number>();
    for (const br of state.breakers) {
      seenBr.add(br.id);
      let m = this.breakerMeshes.get(br.id);
      if (!m) {
        const bw = roadWidth(br.s) * 2;
        m = buildSpeedBreakerMesh(bw);
        this.breakerMeshes.set(br.id, m);
        this.scene.add(m);
      }
      this.plot(m, br.s, 0, liftAt(br.s) + 0.015);
      m.rotation.order = 'YXZ';
      m.rotation.x = Math.atan((liftAt(br.s + 1) - liftAt(br.s - 1)) * 0.5);
    }
    for (const [id, m] of this.breakerMeshes.entries()) {
      if (!seenBr.has(id)) {
        this.scene.remove(m);
        this.breakerMeshes.delete(id);
      }
    }

    // Monsoon water puddles aligned flush to curves and hills
    const seenPud = new Set<number>();
    for (const pd of state.puddles) {
      seenPud.add(pd.id);
      let m = this.puddleMeshes.get(pd.id);
      if (!m) {
        m = buildPuddleMesh(pd.w * (pd.flooded ? 1.25 : 1), pd.l * (pd.flooded ? 1.18 : 1));
        this.puddleMeshes.set(pd.id, m);
        this.scene.add(m);
      }
      const pSlope = Math.atan((liftAt(pd.s + 1) - liftAt(pd.s - 1)) * 0.5);
      m.position.set(roadCenter(pd.s) + pd.x, liftAt(pd.s) + 0.032, -pd.s);
      m.rotation.order = 'YXZ';
      m.rotation.set(-Math.PI / 2 + pSlope, roadYaw(pd.s), 0);
    }
    for (const [id, m] of this.puddleMeshes.entries()) {
      if (!seenPud.has(id)) {
        this.scene.remove(m);
        this.puddleMeshes.delete(id);
      }
    }

    // Police speed traps
    const seenTr = new Set<number>();
    for (const tr of state.traps) {
      seenTr.add(tr.s);
      let m = this.trapMeshes.get(tr.s);
      if (!m) {
        m = buildSpeedTrapGroup();
        this.trapMeshes.set(tr.s, m);
        this.scene.add(m);
      }
      this.plot(m, tr.s, state.highway ? -5.9 : -5.5, liftAt(tr.s));
      const tb = m.getObjectByName('trapBlue');
      const tre = m.getObjectByName('trapRed');
      if (tb) tb.visible = blink;
      if (tre) tre.visible = !blink;
    }
    for (const [id, m] of this.trapMeshes.entries()) {
      if (!seenTr.has(id)) {
        this.scene.remove(m);
        this.trapMeshes.delete(id);
      }
    }

    // Active police chase interceptor bike
    this.policeBike.visible = state.policeChase > 0;
    if (this.policeBike.visible) {
      this.plot(this.policeBike, state.policeS, state.policeX, liftAt(state.policeS));
      const rb = this.policeBike.getObjectByName('beaconRed');
      const bb = this.policeBike.getObjectByName('beaconBlue');
      if (rb) rb.visible = blink;
      if (bb) bb.visible = !blink;
    }
  }

  private switchRoad(): void {
    if (!this.sim) return;
    const prior = this.sim.state;
    const exit = prior.exit;
    this.clearActors();
    this.street.reset();

    this.sim = createSimulation(
      { ...this.opts, route: exit ? exit.route : 3, level: -1, free: true },
      this.keys,
      (isPed, side, targetType) => this.say(soundEngine.contact(isPed, side, targetType), 2.5, true),
      (msg, d) => this.say(msg, d),
      (side) => soundEngine.rearHorn(side),
    );
    const next = this.sim.state;
    next.time = prior.time;
    next.started = prior.started;
    next.peak = prior.peak;
    next.people = prior.people;
    next.contacts = prior.contacts;
    next.reds = prior.reds;
    next.stress = prior.stress;
    next.paint = prior.paint;
    next.tripDistance = prior.tripDistance;
    next.cruise = prior.cruise;
    next.feet = [...prior.feet] as [number, number];
    next.earnings = prior.earnings;
    next.nearMissBonus = prior.nearMissBonus;
    next.nearMissBest = prior.nearMissBest;
    next.nearMissCount = prior.nearMissCount;
    next.policeStops = prior.policeStops;
    next.repairs = prior.repairs;
    next.fines = prior.fines;
    next.fuel = prior.fuel;
    next.fuelCost = prior.fuelCost;
    next.refuels = prior.refuels;
    next.lowFuelWarned = prior.lowFuelWarned;
    next.coffeeCost = prior.coffeeCost;
    next.breaks = prior.breaks;
    next.damage = prior.damage;

    const startAt = exit ? 0 : (prior.resume || 0);
    if (exit) {
      next.returnAt = next.trip.km;
      next.resume = prior.s + 56;
    } else {
      for (const c of next.cars) c.s += startAt;
      next.s = startAt;
    }
    next.v = Math.min(prior.v, exit ? 4 : 10);
    this.lastRefuels = next.refuels;
    this.lastCalloutKey = '';
    this.sim.update(0.001, prior.music);
    this.callbacks.onRoadSwap();
    this.say(
      exit ? `Exit · ${exit.name} / ${next.trip.label}` : 'Rejoining Avinashi Road Highway',
      2.5,
    );
  }

  private draw(dt: number, state: SimState): void {
    const s = state.s;
    const isPitStop = state.coffeeMenuOpen || state.coffeeTime > 0 || state.refuelMenuOpen || state.refuelTime > 0;
    const helmet = this.opts.view === 'helmet' && !isPitStop;
    const liftAt = (t: number) => roadElevation(t, state.route, Boolean(state.exit));
    const base = liftAt(s);

    const trainProx = this.street.update(s, state.worldTime, this.lightQuality, state.route, state.free);
    this.syncCars(state);
    this.syncPeds(state);
    this.syncDynamicProps(state);

    // One-shot audio cues for new gameplay events
    if (state.nearMissCount > this.lastComboCount) {
      this.lastComboCount = state.nearMissCount;
      soundEngine.nearMiss(state.nearMissCombo);
    }
    if (state.policeAlert) {
      state.policeAlert = false;
      soundEngine.policeSiren();
    }
    if (state.cowBell) {
      state.cowBell = false;
      soundEngine.cowBell();
    }
    if (state.splashPulse > 0.92) {
      state.splashPulse = 0.85;
      soundEngine.splash();
    }
    if (state.refuels > this.lastRefuels) {
      this.lastRefuels = state.refuels;
      soundEngine.refuelChime();
    }

    // Short male Coimbatore Tamil landmark & signal callouts
    if (this.opts.callouts && state.started) {
      let cKey = '';
      let cEn = '';
      let cId: VoiceId | undefined;
      if (state.route === 0 && Math.abs(s - 360) < 12) {
        cKey = 'townhall';
        cEn = 'Town Hall manikoondu ahead';
        cId = 'lm_townhall';
      } else if (state.route === 0 && Math.abs(s - 240) < 12) {
        cKey = 'brookefields';
        cEn = 'BrookeFields mall on right';
        cId = 'lm_brookefields';
      } else if (state.route === 1 && Math.abs(s - 460) < 12) {
        cKey = 'valankulam';
        cEn = 'Valankulam floating bridge';
        cId = 'lm_valankulam';
      } else if (state.route === 3 && Math.abs(s - 2560) < 28) {
        cKey = 'cjb';
        cEn = 'Coimbatore Airport ahead';
        cId = 'lm_cjb';
      } else if (state.route === 4 && Math.abs(s - 260) < 14) {
        cKey = 'marudhamalai';
        cEn = 'Marudhamalai hill road ahead';
        cId = 'lm_marudhamalai';
      } else if (state.route === 5 && Math.abs(s - 200) < 14) {
        cKey = 'racecourse';
        cEn = 'Race Course boulevard';
        cId = 'lm_racecourse';
      } else if (state.route === 6 && Math.abs(s - 240) < 14) {
        cKey = 'ooty';
        cEn = 'Ooty foothills ghat road';
        cId = 'lm_ooty';
      } else if (state.signal >= 8) {
        cKey = `sig_${Math.floor(s / 192)}`;
        cEn = 'Sivappu signal, stop';
        cId = 'evt_signalRed_0';
      }
      if (cKey && cKey !== this.lastCalloutKey) {
        this.lastCalloutKey = cKey;
        soundEngine.callout(cEn, undefined, cId);
      }
    }

    // Update 3D handlebar speedometer & fuel dial needles
    const kmh = Math.min(100, Math.abs(state.v) * 3.6);
    this.speedNeedle.rotation.z = (Math.PI * 0.75) - (kmh / 100) * (Math.PI * 1.5);
    this.fuelNeedle.rotation.z = (Math.PI * 0.7) - (state.fuel / 100) * (Math.PI * 1.4);
    this.lowFuelLed.visible = state.fuel <= 18 && Math.floor(state.worldTime * 6) % 2 === 0;

    // Update mission stop lane marker (grounded flush to road elevation on Ghat & Ooty!)
    if (state.mission && state.stop != null && state.targetX != null) {
      this.stopMarker.visible = true;
      this.plot(this.stopMarker, state.stop, state.targetX, liftAt(state.stop));
    } else {
      this.stopMarker.visible = false;
    }

    const isAuto = state.cc === 'auto';
    const isPajero = state.cc === 'pajero';
    const isFourWheeler = isAuto || isPajero;
    // Player bike & rider pose (with air jump height from speed breakers + wheelie nose-up pitch!)
    this.stopBlend += ((isPitStop ? 1 : 0) - this.stopBlend) * 0.14;
    const totalY = state.bounce + base + state.airY;
    this.plot(this.player, s, state.x, totalY);
    this.player.rotation.order = 'YXZ';
    const slopePitch = Math.atan((liftAt(s + 1) - liftAt(s - 1)) / 2);
    const airPitch = state.airY > 0.02 ? state.airVel * 0.03 : 0;
    this.player.rotation.x = state.pitch + slopePitch + state.wheelie * 0.42 + airPitch;
    // Subtle physical settle tilt toward whichever single foot is balancing the bike (zero kickstand tilt on 3-wheel Auto / 4-wheel Pajero)
    const footTilt = isFourWheeler ? 0 : (state.feet[0] - state.feet[1]) * 0.032;
    this.player.rotation.z = state.lean + footTilt + (isFourWheeler ? 0 : this.stopBlend * 0.14);
    this.player.rotation.y -= state.steer * (isPajero ? 0.06 : isAuto ? 0.07 : 0.11);

    // Warm dynamic headlamp fill illuminating nearby vehicles, cows, roadwork & speed breakers
    const wantFillLight = state.weather === 'night' || state.weather === 'rain' || state.route === 5;
    this.bikeLight.intensity = wantFillLight && !isPitStop ? (state.weather === 'night' || state.route === 5 ? 3.2 : 1.9) : 0;
    if (this.bikeLight.intensity > 0) {
      this.bikeLight.position.set(roadCenter(s + 4.5) + state.x, totalY + 1.55, -(s + 4.5));
    }

    // Expanding 3D golden horn shockwave ring ahead of the bike
    if (state.hornPulse > 0.02) {
      this.hornRing.visible = true;
      const p = 1 - state.hornPulse;
      const ringS = s + 2 + p * 18;
      const ringSlope = Math.atan((liftAt(ringS + 1) - liftAt(ringS - 1)) * 0.5);
      this.hornRing.position.set(roadCenter(ringS) + state.x, liftAt(ringS) + 0.18, -ringS);
      this.hornRing.rotation.order = 'YXZ';
      this.hornRing.rotation.set(-Math.PI / 2 + ringSlope, roadYaw(ringS), 0);
      const sc = 0.8 + p * 5.2;
      this.hornRing.scale.set(sc, sc, 1);
      (this.hornRing.material as THREE.MeshBasicMaterial).opacity = state.hornPulse * 0.55;
    } else {
      this.hornRing.visible = false;
    }

    // Fiery golden-orange exhaust sparks trailing accurately from rear wheel along road curve!
    if (state.wheelieActive && !isPitStop && Math.random() < (this.isMobile ? 0.45 : 0.85)) {
      const sparkS = s - 0.95;
      this.emitFx(
        roadCenter(sparkS) + state.x + (Math.random() - 0.5) * 0.18,
        totalY + 0.22,
        -sparkS,
        (Math.random() - 0.5) * 1.1,
        0.5 + Math.random() * 1.2,
        2.5 + Math.random() * 2.2,
        1.0,
        0.68 + Math.random() * 0.26,
        0.15,
        0.22 + Math.random() * 0.16,
      );
    }

    const isScooter = state.cc === 125 || isFourWheeler;
    const isBullet = state.cc === 500;
    for (let i = 0; i < 2; i++) {
      const side = i ? 'R' : 'L';
      const a = isFourWheeler ? 0 : state.feet[i];
      // Outward lateral sign: Left (i=0, x=-0.145) -> d=-1 (rotZ negative sends -Y toward -X OUTWARD)
      // Right (i=1, x=+0.145) -> d=+1 (rotZ positive sends -Y toward +X OUTWARD)
      const d = i ? 1 : -1;
      const ul = this.player.getObjectByName(`UpperLeg_${side}`);
      const ll = this.player.getObjectByName(`LowerLeg_${side}`);
      const ft = this.player.getObjectByName(`Foot_${side}`);

      // Riding (a=0): knees forward beside tank/floorboard, shins bent back onto pegs
      // Planted (a=1): leg extends down & outward straddling bike with boot sole flush on asphalt
      const hipRide = isScooter ? 1.24 : 1.04;
      const hipDown = 0.24;
      const kneeRide = isScooter ? -1.2 : -1.32;
      const kneeDown = -0.34;
      const spreadRide = isScooter ? 0.07 : 0.17;
      const spreadDown = isScooter ? 0.25 : 0.28;

      const ulX = hipRide + (hipDown - hipRide) * a;
      const ulZ = d * (spreadRide + (spreadDown - spreadRide) * a + 0.09 * Math.sin(Math.PI * a));
      const llX = kneeRide + (kneeDown - kneeRide) * a;
      const llZ = -d * (0.06 + 0.04 * a);
      const ftX = -(ulX + llX);
      const ftZ = -(ulZ + llZ);

      if (ul) ul.rotation.set(ulX, 0, ulZ, 'XYZ');
      if (ll) ll.rotation.set(llX, 0, llZ, 'XYZ');
      if (ft) ft.rotation.set(ftX, 0, ftZ, 'XYZ');
    }
    this.playerPose(
      state.coffeeTime || 0,
      state.coffee,
      state.coffeeMenuOpen,
      state.refuelMenuOpen || state.refuelTime > 0,
      state.coffeeDrink?.color,
      state.coffeeDrink?.froth,
    );

    // Alive riding posture: subtle speed tuck, wheelie balance, breathing & funky back hair wind flutter!
    const fwdSpeed = Math.max(0, state.v);
    const hairTailObj = this.player.getObjectByName('heroHairTail');
    if (hairTailObj) {
      const windLift = Math.min(0.42, fwdSpeed * 0.02 + state.wheelie * 0.12);
      const flutter = fwdSpeed > 2 ? Math.sin(state.worldTime * (12 + fwdSpeed * 0.45)) * (0.03 + Math.min(0.06, fwdSpeed * 0.003)) : 0;
      hairTailObj.rotation.x = -(windLift + flutter);
      hairTailObj.rotation.z = state.lean * 0.42 + (fwdSpeed > 2 ? Math.sin(state.worldTime * 8.5) * 0.045 : 0);
    }
    if (!isPitStop && this.stopBlend < 0.05) {
      const torsoObj = this.player.getObjectByName('riderTorso');
      const headObj = this.player.getObjectByName('riderHead');
      const baseLean = isScooter ? -0.06 : isBullet ? -0.10 : -0.19;
      const speedTuck = Math.min(1, fwdSpeed / 22) * (isScooter ? -0.035 : -0.075);
      const breath = Math.sin(state.worldTime * 2.1) * 0.012;
      if (torsoObj) {
        torsoObj.rotation.x = baseLean + speedTuck + breath - state.wheelie * 0.1;
        torsoObj.rotation.z = state.lean * 0.22; // gentle upper-body counter-lean into corners
        torsoObj.rotation.y = -state.steer * 0.06;
      }
      if (headObj) {
        headObj.rotation.x = -(baseLean + speedTuck) * 0.92 - breath * 0.5 - state.wheelie * 0.26;
        headObj.rotation.y = -state.steer * 0.16;
        headObj.rotation.z = -state.lean * 0.16; // horizon-level rider head!
      }
    }

    const fw = this.player.getObjectByName('frontWheel');
    const rw = this.player.getObjectByName('rearWheel');
    if (fw) fw.rotation.set(-s / 0.327, -state.steer * 0.19, 0, 'YXZ');
    if (rw) rw.rotation.x = -s / 0.327;
    const bl = this.player.getObjectByName('brakelight');
    if (bl) bl.visible = state.brake;
    this.player.visible = !helmet && !this.keys.rear;

    // Volumetric headlight beam cone following bike height, wheelie pitch & hill slope
    const showBeam =
      (state.weather === 'night' || state.weather === 'rain' || state.route === 5) &&
      !this.keys.rear &&
      !isPitStop;
    this.headlightBeam.visible = showBeam;
    if (showBeam) {
      this.plot(this.headlightBeam, s + 0.85, state.x, totalY + 0.72);
      this.headlightBeam.rotation.order = 'YXZ';
      this.headlightBeam.rotation.x = slopePitch + state.wheelie * 0.42 + airPitch;
      this.headlightBeam.rotation.y -= state.steer * 0.12;
      const bm = this.headlightBeam.material as THREE.MeshBasicMaterial;
      bm.opacity = state.weather === 'night' || state.route === 5 ? 0.19 : 0.08;
    }

    // Particle FX emitters: rain tyre spray, puddle splash, pothole sparks, crash dust
    const px = roadCenter(s) + state.x;
    const pz = -s;
    const py = base;
    if ((state.weather === 'rain' && state.v > 6) || state.splashPulse > 0.84) {
      this.splashTimer -= dt;
      if (this.splashTimer <= 0 || state.splashPulse > 0.88) {
        this.splashTimer = this.isMobile ? 0.085 : 0.045;
        const count = state.splashPulse > 0.88 ? (this.isMobile ? 8 : 14) : this.isMobile ? 1 : 2;
        const sprayS = s - 0.9;
        for (let k = 0; k < count; k++) {
          this.emitFx(
            roadCenter(sprayS) + state.x + (Math.random() - 0.5) * 0.35,
            py + 0.15,
            -sprayS,
            (Math.random() - 0.5) * (state.splashPulse > 0.88 ? 3.8 : 1.4),
            1.4 + Math.random() * 2.2,
            2.2 + Math.random() * 2.4,
            0.76,
            0.86,
            0.96,
            0.35 + Math.random() * 0.25,
          );
        }
      }
    }
    if (state.bumpSound > 0.25) {
      for (let k = 0; k < 14; k++) {
        this.emitFx(
          px + (Math.random() - 0.5) * 0.28,
          py + 0.12,
          pz + 0.2,
          (Math.random() - 0.5) * 4.5,
          1.8 + Math.random() * 3.1,
          (Math.random() - 0.2) * 3.8,
          1.0,
          0.78 + Math.random() * 0.2,
          0.22,
          0.28 + Math.random() * 0.2,
        );
      }
    }
    if (state.hit > 0.88 && this.lastHitFlash <= 0.88) {
      for (let k = 0; k < 20; k++) {
        this.emitFx(
          px + (Math.random() - 0.5) * 0.7,
          py + 0.35 + Math.random() * 0.3,
          pz - 0.4,
          (Math.random() - 0.5) * 5.2,
          1.4 + Math.random() * 2.8,
          (Math.random() - 0.5) * 5.2,
          0.84,
          0.74,
          0.56,
          0.42 + Math.random() * 0.3,
        );
      }
    }
    // Engine damage smoke wisps rising from bike exhaust/engine (heavier at 50%+ and 80%+)
    if (state.damage >= 35 && Math.random() < Math.min(0.75, state.damage / 100)) {
      const dark = state.damage >= 80 ? 0.1 : state.damage >= 50 ? 0.22 : 0.48;
      this.emitFx(
        px + (Math.random() - 0.5) * 0.22,
        py + 0.52,
        pz + 0.25,
        (Math.random() - 0.5) * 0.6,
        1.5 + Math.random() * 1.1,
        0.8 + Math.random() * 0.8,
        dark,
        dark,
        dark + 0.03,
        0.65 + Math.random() * 0.35,
      );
    }
    this.lastHitFlash = state.hit;
    this.updateFx(dt);

    // Camera choreography (+ dramatic slow-mo FOV punch & micro-shake on hard impacts)
    const aspect = this.cam.aspect;
    const slowFactor = state.slowMo > 0 ? Math.min(1, state.slowMo / 0.65) : 0;
    const fov = (helmet ? 66 : 55) + Math.max(0, state.v) * 0.51 + (aspect < 0.93 ? 12 : 0) - slowFactor * 5.5;
    this.cam.fov = fov;
    this.cam.updateProjectionMatrix();

    const shake = slowFactor > 0 ? Math.sin(this.elapsed * 58) * 0.09 * slowFactor : 0;
    if (helmet) {
      this.cam.position.set(
        roadCenter(s) + state.x - state.lean * 0.55 + shake + (isPajero ? 0.39 : 0),
        base + (isPajero ? 1.48 : isAuto ? 1.32 : 1.54) + shake * 0.5,
        -s - (isPajero ? 0.25 : isAuto ? 0.35 : 0.1),
      );
      this.cam.lookAt(
        roadCenter(s + 13) + state.x + state.steer * 1.02 + (isPajero ? 0.39 : 0),
        0.05 + liftAt(s + 13) + (isPajero ? 0.25 : 0),
        -s - 13,
      );
      this.cam.rotateZ(state.lean * 0.38);
    } else {
      const back = (aspect < 0.94 ? 4.37 : 4.01) + (isPajero ? 1.75 : isAuto ? 0.72 : 0) - slowFactor * 0.42;
      const bx = roadCenter(s - back) + state.x + state.lean * 0.88 + shake;
      this.cam.position.set(
        bx,
        liftAt(s - back) + 2.23 + (isPajero ? 0.72 : isAuto ? 0.38 : 0) - slowFactor * 0.22 + shake * 0.5,
        -s + back,
      );
      this.cam.lookAt(
        roadCenter(s + 7) + state.x + state.steer * 0.59,
        liftAt(s + 7) + (isPajero ? 0.65 : isAuto ? 0.48 : 0.25),
        -s - 7,
      );
      this.cam.rotateZ(state.lean * 0.088);
    }

    // Coffee shop / Petrol bunk cinematic push-in framing the parked bike + dismounted rider on the left!
    if (isPitStop || this.stopBlend > 0.02) {
      this.keys.rear = false;
      const u = state.coffeeTime
        ? easeQuintic(Math.min(state.coffeeTime, COFFEE_BREAK_DURATION - state.coffeeTime), 0, 0.75)
        : this.stopBlend;
      const isMenu = state.coffeeMenuOpen || state.refuelMenuOpen;
      const push = state.coffeeTime ? easeQuintic(state.coffeeTime, 0.8, 2.2) : 0;
      this.cam.getWorldDirection(this._look).multiplyScalar(5).add(this.cam.position);
      const angle = roadYaw(s);
      const pos = this.player.position;
      // Offset look slightly right when menu is open so rider & parked bike/SUV stay wide open on the left side!
      const camX = isMenu ? (isPajero ? 0.72 : 0.55) : (isPajero ? -1.05 : -0.78) - 0.14 * push;
      const lookX = isMenu ? (isPajero ? -0.25 : -0.1) : isPajero ? -0.85 : -0.58;
      const camZ = (aspect < 0.8 ? 3.8 : 3.25) + (isPajero ? 1.4 : 0) - 0.22 * push;
      this._target
        .set(camX, isPajero ? 1.56 : 1.38, camZ)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), angle)
        .add(pos);
      this.cam.position.lerp(this._target, Math.max(0.05, u));
      this._target
        .set(lookX, (isPajero ? 1.06 : 0.96) + 0.06 * push, 0.1)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), angle)
        .add(pos);
      this.cam.lookAt(this._look.lerp(this._target, Math.max(0.05, u)));
      this.cam.fov += (48 - 2 * push - this.cam.fov) * u;
      this.cam.updateProjectionMatrix();
    }

    if (this.keys.rear) {
      this.player.visible = false;
      this.cam.position.set(roadCenter(s) + state.x, base + 1.75, -s + 0.35);
      this.cam.lookAt(roadCenter(s - 12) + state.x, liftAt(s - 12) + 0.8, -s + 12);
    }

    this.cockpit.visible = helmet && !this.keys.rear && !isPitStop;

    this.atmosphere.sky.rotation.y = this.keys.rear ? Math.PI : 0;
    this.atmosphere.sky.position.set(
      this.cam.position.x + 1,
      state.weather === 'rain' ? 18 : 34,
      -s + (this.keys.rear ? 88 : -88),
    );
    // Low raking golden-hour sun & shoulder rim light follow player along road
    const rcx = roadCenter(s);
    this.sun.position.set(rcx - 22, state.weather === 'rain' ? 28 : 16, -s - 14);
    this.sun.target.position.set(rcx, 0, -s - 10);
    this.rimLight.position.set(rcx + 14, 10, -s - 24);
    this.rimLight.target.position.set(rcx + state.x, 1.0, -s);
    this.rimLight.intensity = state.weather === 'night' ? 0.22 : state.weather === 'rain' ? 0.24 : 0.28;
    this.rimLight.color.set(state.weather === 'night' ? 0x99bcff : 0xffd296);

    soundEngine.update(
      dt,
      state.v,
      state.rpm,
      state.throttle,
      trainProx,
      state.cc,
      state.stress,
      state.weather,
      state.bumpSound,
      state.rainAmount,
      state.sip,
    );
    state.bumpSound = 0;
    state.sip = false;

    const cs = this.player.userData.contactShadow as THREE.Mesh | undefined;
    if (cs) (cs.material as THREE.MeshBasicMaterial).opacity = state.weather === 'rain' ? 0.32 : 0.85;

    this.atmosphere.update(state, this.isSoftwareGl, this.lightQuality, this.keys.rear, helmet);

    const useComposer =
      this.composer && !this.isSoftwareGl && !this.lightQuality && !(this.isMobile && state.weather === 'rain');
    if (useComposer && this.composer) {
      if (this.bloomPass) {
        this.bloomPass.strength = state.weather === 'night' ? 0.2 : state.weather === 'rain' ? 0.13 : 0.09;
        this.bloomPass.radius = state.weather === 'night' ? 0.28 : state.weather === 'rain' ? 0.26 : 0.24;
        this.bloomPass.threshold = state.weather === 'night' ? 1.05 : state.weather === 'rain' ? 1.18 : 1.28;
      }
      if (this.motionBlurPass) {
        const speedNorm = Math.max(0, Math.min(1, (state.v * 3.6 - 26) / 62));
        this.motionBlurPass.uniforms.uBlur.value = isPitStop ? 0 : speedNorm * speedNorm * 0.024;
        this.motionBlurPass.uniforms.uVignette.value = state.weather === 'night' ? 0.32 : 0.22;
      }
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cam);
    }
  }

  private pushHud(p: SimState): void {
    const mission = p.mission;
    let objective = '';
    if (mission) {
      const idx = p.delivered;
      if (p.receipt && p.receipt > 0) {
        objective = `Stop ${idx} complete`;
      } else if (p.stop == null) {
        objective = `Head to ${mission.place}`;
      } else {
        const dist = Math.max(0, Math.ceil(p.stop - p.s));
        const sideLabel = idx % 2 ? 'Left lane' : 'Center lane';
        objective =
          p.dwell > 0
            ? `Hold · ${(mission.hold - p.dwell).toFixed(1)} s`
            : dist <= mission.radius && p.inLane
            ? `Brake to stop · ${mission.hold.toFixed(1)} s`
            : `Stop ${idx + 1}/${mission.stops.length} · ${sideLabel} · ${dist} m`;
      }
    }

    let district = p.trip.from.toUpperCase();
    let destination = p.trip.to;
    let distanceLabel = `${Math.max(0, (p.finish - p.s) / 1000).toFixed(1)} km`;
    let help =
      p.coffeeCue ||
      (p.stress >= 85
        ? p.music
          ? 'High stress · Leave more space'
          : 'High stress · Play Kovai FM for relief'
        : !p.started && !this.keys.Up && !p.cruise
        ? this.opts.touchOn
          ? 'Hold GAS to ride or tap CRUISE'
          : 'W Accelerate · A D Steer · S Brake · F Cruise'
        : p.x > 1.55
        ? 'Oncoming traffic'
        : p.signal
        ? `Red light · ${p.signal} s`
        : '');

    if (mission) {
      district = mission.name.toUpperCase();
      destination = mission.place;
      distanceLabel = `${Math.max(0, Math.ceil(p.finish - p.s))} m`;
    }
    if (p.exit && p.exitEnd) {
      district = 'SERVICE ROAD';
      destination = p.exit.name;
      distanceLabel = `${Math.max(0, Math.ceil(p.exitEnd - p.s))} m`;
      help = `Continue to ${p.exit.name}`;
    } else if (p.highway) {
      const e = upcomingExit(p.s);
      const dist = e ? Math.ceil(e.at - local(p.s)) : 0;
      district = `AVINASHI RD / ${bridgeName(p.s).toUpperCase()}`;
      destination = p.free && e ? `Exit · ${e.name}` : p.trip.to;
      distanceLabel =
        p.free && e
          ? `${dist} m`
          : `${Math.max(0, (p.finish - (p.free ? local(p.s) : p.s)) / 1000).toFixed(1)} km`;
      if (!p.free && e && dist < 120) help = 'Timed ride · stay on the highway';
      else if (p.free && e && dist < 150) {
        help = p.x < -6.92 ? `Taking exit · ${e.name}` : `Far left for ${e.name} · Straight for Hwy`;
      } else if (p.free && p.s >= 7200 && p.s < 7320) {
        help = 'Neelambur · Continue east to Kaniyur Toll';
      } else if (p.s > p.finish - 130) {
        help = `${p.trip.to} · ${Math.ceil(Math.max(0, p.finish - p.s))} m to finish`;
      }
    } else if (p.returnAt) {
      destination = 'Rejoin Avinashi Rd';
      distanceLabel = `${Math.max(0, Math.ceil(p.returnAt - p.s))} m`;
    }

    if (p.daily) {
      district = `DAILY · ${p.daily.title.toUpperCase()}`;
      destination = `${p.daily.targetMeters} m`;
      distanceLabel = `${Math.max(0, Math.ceil(p.finish - p.s))} m`;
      if (!help) {
        help = `Near misses ${p.nearMissCount}/${p.daily.minNearMisses} · Bumps ${p.contacts}/${p.daily.maxContacts}`;
      }
    } else if (p.endless) {
      district = `ENDLESS RUSH · WAVE ${(p.rushTier || 0) + 1}`;
      destination = `${Math.floor(p.s)} m`;
      distanceLabel = `Best ${Math.max(Math.floor(p.s), this.opts.rushBestMeters || 0)} m`;
    }

    // Build compact lane radar blips (-12 m behind to +68 m ahead)
    const radar: RadarBlip[] = [];
    const latNorm = p.highway ? 11.2 : 7.0;
    for (const c of p.cars) {
      const dz = c.s - p.s;
      if (dz < -12 || dz > 68) continue;
      if (radar.length >= 20) break;
      radar.push({
        dx: Math.max(-1, Math.min(1, (c.x - p.x) / latNorm)),
        dz,
        kind: c.lane === 2 || c.wrongWay ? 'oncoming' : 'car',
      });
    }
    for (const cow of p.cows) {
      const dz = cow.s - p.s;
      if (dz >= -8 && dz <= 64) {
        radar.push({ dx: Math.max(-1, Math.min(1, (cow.x - p.x) / latNorm)), dz, kind: 'cow' });
      }
    }
    for (const ev of p.events) {
      const dz = ev.s - p.s;
      if (dz >= -8 && dz <= 64) {
        radar.push({ dx: Math.max(-1, Math.min(1, (ev.x - p.x) / latNorm)), dz, kind: 'event' });
      }
    }
    for (const br of p.breakers) {
      const dz = br.s - p.s;
      if (dz >= -4 && dz <= 64) {
        radar.push({ dx: 0, dz, kind: 'breaker' });
      }
    }
    if (!p.highway && p.route < 4) {
      const ns = upcomingSignal(p.s);
      const sd = signalAt(ns) - p.s;
      if (sd >= -2 && sd <= 66) {
        radar.push({ dx: 0, dz: sd, kind: isSignalRed(ns, p.worldTime) ? 'signalRed' : 'signalGreen' });
      }
    }
    if (p.policeChase > 0) {
      radar.push({
        dx: Math.max(-1, Math.min(1, (p.policeX - p.x) / latNorm)),
        dz: Math.max(-12, Math.min(68, p.policeS - p.s)),
        kind: 'police',
      });
    }

    const activeTr = soundEngine.tracks[soundEngine.index];
    const radioStation = activeTr ? `${activeTr.freq ? `${activeTr.freq} · ` : ''}${activeTr.name}` : 'Kovai FM';

    const netRide = p.earnings - p.repairs - p.fines - p.fuelCost - p.coffeeCost;
    const ded: string[] = [];
    if (p.repairs) ded.push(`Service −₹${p.repairs}`);
    if (p.fines) ded.push(`Fines −₹${p.fines}`);
    if (p.fuelCost) ded.push(`Petrol −₹${p.fuelCost}`);
    if (p.coffeeCost) ded.push(`Coffee −₹${p.coffeeCost}`);

    this.callbacks.onHud({
      speedKmh: Math.round(Math.abs(p.v) * 3.6),
      gear: p.gear,
      rpm: p.rpm,
      stress: Math.round(p.stress),
      time: p.clock,
      goal: mission ? `/ ${formatClock(mission.limit)}` : p.endless ? '· RUSH' : p.free ? `· ${formatVehicleCc(p.cc)}` : `/ ${formatClock(p.trip.time)}`,
      district,
      destination,
      distanceLabel,
      progress: p.endless
        ? Math.min(1, (p.s % 500) / 500)
        : Math.min(1, Math.max(0, p.s / Math.max(1, p.finish))),
      tripKm: `TRIP ${(p.tripDistance / 1000).toFixed(2)} km`,
      help: p.refuelCue || help,
      say: this.elapsed <= this.sayUntil ? this.sayText : '',
      objective,
      musicRelief: p.music,
      cruise: p.cruise,
      rear: this.keys.rear,
      free: p.free,
      cc: p.cc,
      cash: this.opts.cash,
      netRide,
      deductions: ded.join(' · '),
      cleanHud: `${Math.min(1000, Math.floor(p.tripDistance))} / 1000 m · ${formatClock(p.time)}`,
      cleanRun: Boolean(p.cleanRun),
      coffeeHold: p.coffee,
      coffeeMenuOpen: p.coffeeMenuOpen,
      coffeeTime: p.coffeeTime,
      coffeeCue: p.coffeeCue,
      fuel: Math.floor(p.fuel),
      refuelHold: p.refuelHold,
      refuelMenuOpen: p.refuelMenuOpen,
      refuelCue: p.refuelCue,
      refuelTime: p.refuelTime,
      signal: p.signal,
      weather: p.weather,
      isMission: Boolean(mission),
      splitText: '',
      warning: p.stress >= 70,
      nearMissCombo: p.nearMissCombo,
      nearMissTimer: p.nearMissTimer,
      nearMissBonus: p.nearMissBonus,
      comboFlash: p.comboFlash,
      policeChase: p.policeChase,
      policeWarn: p.policeWarn,
      endless: Boolean(p.endless),
      rushBestMeters: Math.max(this.opts.rushBestMeters || 0, p.endless ? Math.floor(p.s) : 0),
      dailyActive: Boolean(p.daily),
      dailyTarget: p.daily ? `${p.daily.title} · ₹${p.daily.reward}` : '',
      radar,
      radioStation,
      damage: Math.round(p.damage),
      wheelieActive: p.wheelieActive,
      wheelieEnergy: Math.round(p.wheelieEnergy),
      hornReady: p.hornCooldown <= 0,
    });
  }

  private buildFinishSummary(s: SimState): RideEndSummary {
    const ms = Math.round(s.time * 1000);
    let isNewRecord = false;
    let bestMs = this.opts.cleanBestMs || 0;
    if (s.cleanRun) {
      if (!s.failure && (!bestMs || ms < bestMs)) {
        bestMs = ms;
        this.opts.cleanBestMs = ms;
        isNewRecord = true;
      }
      let cleanReward = 0;
      if (!s.failure && s.tripDistance >= 1000) {
        cleanReward = 1000;
        this.opts.cash += cleanReward;
        this.opts.stats.totalCashEarned += cleanReward;
      }
      saveProgress(this.opts);
      return {
        cleanRun: true,
        failure: s.failure,
        distance: Math.min(1000, Math.floor(s.tripDistance)),
        timeMs: ms,
        bestMs,
        isNewRecord,
        levelIndex: -1,
        routeLabel: 'Cross Cut Road · 1 km clean',
        routeTo: 'Town Hall',
        stress: Math.round(s.stress),
        peak: Math.round(s.peak),
        contacts: s.contacts,
        people: s.people,
        reds: s.reds,
        bumps: s.bumps,
        breaks: s.breaks,
        refuels: s.refuels,
        fuelCost: s.fuelCost,
        earnings: cleanReward,
        nearMissBonus: 0,
        nearMissBest: s.nearMissBest,
        nearMissCount: s.nearMissCount,
        policeStops: 0,
        repairs: 0,
        fines: 0,
        reward: cleanReward,
        totalMeters: this.opts.totalMeters,
        cash: this.opts.cash,
        free: false,
        nextLevelAvailable: false,
        timeStr: formatClock(s.time),
        limitStr: '—',
      };
    }

    let reward = 0;
    let unlockedBike: BikeCC | undefined;
    let dailyCompleted = false;
    let rushBestMeters = this.opts.rushBestMeters || 0;

    // Update lifetime rider statistics
    this.opts.stats.nearMisses += s.nearMissCount;
    this.opts.stats.coffeeBreaks += s.breaks;
    this.opts.stats.refuels += s.refuels;
    if (s.highway && !s.failure && s.s >= s.finish) {
      this.opts.stats.kaniyurFinished = true;
    }

    if (s.endless) {
      const distM = Math.floor(s.s);
      reward = Math.floor(distM * 1.5);
      this.opts.cash += reward;
      this.opts.stats.totalCashEarned += reward;
      if (distM > rushBestMeters) {
        rushBestMeters = distM;
        this.opts.rushBestMeters = distM;
        isNewRecord = true;
      }
    } else if (s.daily) {
      if (
        !s.failure &&
        s.contacts <= s.daily.maxContacts &&
        s.nearMissCount >= s.daily.minNearMisses
      ) {
        dailyCompleted = true;
        if (this.opts.dailyDoneDate !== s.daily.dateKey) {
          this.opts.dailyDoneDate = s.daily.dateKey;
          this.opts.dailyStreak = (this.opts.dailyStreak || 0) + 1;
          reward = s.daily.reward;
          this.opts.cash += reward;
          this.opts.stats.totalCashEarned += reward;
          isNewRecord = true;
        }
      }
    } else if (s.mission) {
      delete this.opts.checkpoints[this.selectedLevel];
      this.opts.lastLevel = this.selectedLevel;
      if (!s.failure) {
        const prevBest = this.opts.best[this.selectedLevel];
        if (!prevBest || s.time < prevBest) {
          this.opts.best[this.selectedLevel] = s.time;
          isNewRecord = true;
        }
        reward = 2500 + this.selectedLevel * 1000;
        this.opts.cash += reward;
        this.opts.stats.totalCashEarned += reward;
        const winsNow = countWins(this.opts);
        if (this.winsBefore < 1 && winsNow >= 1) unlockedBike = 250;
        else if (this.winsBefore < 3 && winsNow >= 3) unlockedBike = 350;
        else if (this.winsBefore < 5 && winsNow >= 5) unlockedBike = 500;
      }
    }

    if (s.earnings > 0) this.opts.stats.totalCashEarned += s.earnings;
    const newBadges = evaluateAchievements(this.opts, s.nearMissBest);
    saveProgress(this.opts);

    return {
      cleanRun: false,
      endless: Boolean(s.endless),
      daily: s.daily,
      dailyCompleted,
      rushBestMeters,
      failure: s.failure,
      distance: Math.floor(s.tripDistance),
      timeMs: ms,
      bestMs: 0,
      isNewRecord,
      mission: s.mission,
      levelIndex: this.selectedLevel,
      routeLabel: s.trip.label,
      routeTo: s.trip.to,
      stress: Math.round(s.stress),
      peak: Math.round(s.peak),
      contacts: s.contacts,
      people: s.people,
      reds: s.reds,
      bumps: s.bumps,
      breaks: s.breaks,
      refuels: s.refuels,
      fuelCost: s.fuelCost,
      earnings: s.earnings,
      nearMissBonus: s.nearMissBonus,
      nearMissBest: s.nearMissBest,
      nearMissCount: s.nearMissCount,
      policeStops: s.policeStops,
      repairs: s.repairs,
      fines: s.fines,
      reward,
      totalMeters: this.opts.totalMeters,
      cash: this.opts.cash,
      free: s.free,
      unlockedBike,
      newBadges,
      nextLevelAvailable: Boolean(s.mission && !s.failure && this.selectedLevel < levels.length - 1),
      timeStr: formatClock(s.time),
      limitStr: formatClock(s.mission?.limit ?? s.trip.time),
    };
  }

  private afterSoftwareDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || !this.active) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNext(): void {
    if (this.disposed || !this.active) return;
    if (this.isSoftwareGl) {
      this.afterSoftwareDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame((now) => this.tick(now));
    }
  }

  private tick(now: number): void {
    if (!this.active || !this.sim || this.disposed) return;
    const cost = this.prevTime ? Math.max(0.001, (now - this.prevTime) / 1000) : 0.016;
    this.prevTime = now;
    const dt = Math.min(cost, 0.05);
    this.elapsed += dt;

    const playingMusic = soundEngine.isMusicAudible();
    const state = this.sim.state;
    const prevDelivered = state.delivered;
    const beforeDist = state.tripDistance;
    const beforeNet = state.earnings - state.repairs - state.fines - state.fuelCost - state.coffeeCost;

    // Apply dramatic slow-mo time dilation on hard crashes while keeping real-time camera smooth
    let simDt = dt;
    if (state.slowMo > 0) {
      state.slowMo = Math.max(0, state.slowMo - dt);
      simDt = dt * 0.28;
    }

    const steps = Math.min(3, Math.max(1, Math.ceil(simDt * 60)));
    for (let i = 0; i < steps; i++) {
      this.sim.update(simDt / steps, playingMusic);
      if (state.failure) continue;
      if (
        (state.exitEnd != null && state.s >= state.exitEnd) ||
        (state.returnAt != null && state.s >= state.returnAt)
      ) {
        this.switchRoad();
        break;
      }
    }

    const activeState = this.sim.state;
    const dStep = activeState.tripDistance - beforeDist;
    this.opts.totalMeters = (this.opts.totalMeters || 0) + dStep;
    if (dStep > 0) {
      if (activeState.weather === 'night') this.opts.stats.nightMeters += dStep;
      else if (activeState.weather === 'rain') this.opts.stats.rainMeters += dStep;
    }
    const deltaCash = activeState.earnings - activeState.repairs - activeState.fines - activeState.fuelCost - activeState.coffeeCost - beforeNet;
    if (deltaCash) this.opts.cash += deltaCash;

    if (activeState.mission && activeState.delivered > prevDelivered && !activeState.failure) {
      this.opts.checkpoints[this.selectedLevel] = extractCheckpoint(activeState);
      saveProgress(this.opts);
      this.lastSave = this.elapsed;
    } else if (deltaCash || this.elapsed - this.lastSave > 4) {
      saveProgress(this.opts);
      this.lastSave = this.elapsed;
    }

    this.draw(dt, activeState);

    const hudInterval = this.isMobile ? 0.14 : 0.1;
    if (this.elapsed - this.lastHud > hudInterval) {
      this.lastHud = this.elapsed;
      this.pushHud(activeState);
    }

    if (activeState.cleanRun) {
      if (activeState.contacts || activeState.people) activeState.failure = 'Crash!';
      if (activeState.failure || activeState.tripDistance >= 1000) {
        this.active = false;
        soundEngine.setStreetActive(false);
        this.callbacks.onFinish(this.buildFinishSummary(activeState));
        return;
      }
    }

    if (rideEnded(activeState)) {
      this.active = false;
      soundEngine.setStreetActive(false);
      this.callbacks.onFinish(this.buildFinishSummary(activeState));
      return;
    }

    if (!this.isSoftwareGl && this.opts.quality === 'auto' && this.elapsed > 0.8) {
      this.budget += cost;
      this.frameCount++;
      if (this.budget > 1.2) {
        const fps = this.frameCount / this.budget;
        if (fps < 42 && this.scale > 0.7) {
          this.scale = Math.max(0.7, this.scale * 0.84);
          this.lightQuality = true;
          this.resize();
        }
        this.budget = 0;
        this.frameCount = 0;
      }
    }

    this.scheduleNext();
  }

  dispose(): void {
    this.disposed = true;
    this.active = false;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.onContextLostHandler) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostHandler);
    }
    if (this.onContextRestoredHandler) {
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredHandler);
    }
    this.fxPoints.geometry.dispose();
    (this.fxPoints.material as THREE.Material).dispose();
    this.headlightBeam.geometry.dispose();
    (this.headlightBeam.material as THREE.Material).dispose();
    this.hornRing.geometry.dispose();
    (this.hornRing.material as THREE.Material).dispose();
    this.composer?.dispose();
    this.atmosphere.dispose();
    this.renderer.dispose();
  }
}
