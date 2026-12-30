import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildBike, canvasTexture, setMaxAnisotropy } from './models';
import { applyOutfitToObject, buildHeroStanding } from './hero';
import { buildHillsAndGhatSystems, type AnimatedHillSystem } from './openWorldHills';
import {
  MARUDHAMALAI_ANCHORS,
  MARUDHAMALAI_GHAT,
  OOTY_ANCHORS,
  OOTY_GHAT,
  clampToGhatRoad,
  getGhatMinimapPoints,
  queryGhatRoadAt,
  resolveHillSolidCollision,
  sampleHillTerrainHeight,
} from './openWorldTerrain';
import { VehiclePhysicsRig } from './physics/VehiclePhysicsRig';
import type { SurfaceType } from './physics/TireModel';
import { getTexturePack } from './textures';
import { soundEngine } from './sound';
import type { BikeCC, GameOptions, InputKeys, OutfitId, WeatherMode } from './types';

export type HillMapId = 'marudhamalai' | 'ooty';
export type HillCamMode = 'chase' | 'close' | 'helmet' | 'top';

export interface HillRideSnapshot {
  mapId: HillMapId;
  title: string;
  tamil: string;
  phase: 'toSummit' | 'toBase';
  distMeters: number;
  altitudeM: number;
  laps: number;
  speedKmh: number;
  gear: number;
  rpm: number;
  steerAngle: number;
  x: number;
  z: number;
  y: number;
  heading: number;
  bike: BikeCC;
  weather: WeatherMode;
  camMode: HillCamMode;
  onFoot: boolean;
  notice: string;
}

export interface HillRideCallbacks {
  onSnapshot: (snap: HillRideSnapshot) => void;
  onContextLost: (lost: boolean) => void;
}

function makeMountainSkyTex(isOoty: boolean): THREE.CanvasTexture {
  return canvasTexture(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (isOoty) {
      gr.addColorStop(0, '#4a6e8c');
      gr.addColorStop(0.5, '#8bb0c4');
      gr.addColorStop(0.82, '#c8d6dc');
      gr.addColorStop(1, '#dce4df');
    } else {
      gr.addColorStop(0, '#2e465e');
      gr.addColorStop(0.45, '#64798b');
      gr.addColorStop(0.76, '#b88b68');
      gr.addColorStop(1, '#e0b278');
    }
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Distant Western Ghats / Nilgiris horizon ridges
    g.fillStyle = isOoty ? 'rgba(56,92,76,0.42)' : 'rgba(64,74,82,0.44)';
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 12) {
      const u = x / w;
      const y = h * 0.72 - Math.abs(Math.sin(u * Math.PI * 5)) * 68 - Math.sin(u * Math.PI * 11) * 18;
      g.lineTo(x, y);
    }
    g.lineTo(w, h);
    g.closePath();
    g.fill();
  });
}

/**
 * Lightweight STANDALONE 3D Hill Ride Engine for Start Ride mode!
 * Loads ONLY the selected hill map (Marudhamalai Hill Temple OR Ooty 7-Hairpin Ghat) —
 * zero city buildings, zero city traffic, zero railway clutter — starting right at the
 * bottom bus stand and looping summit drop-off -> downhill return road continuously!
 */
export class HillRideEngine {
  private host: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private cam: THREE.PerspectiveCamera;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private skyDome: THREE.Mesh;
  private opts: GameOptions;
  private keys: InputKeys;
  private callbacks: HillRideCallbacks;
  public readonly mapId: HillMapId;

  private hillSystem: AnimatedHillSystem;
  private playerPivot = new THREE.Group();
  private playerModel: THREE.Group;
  private footHero: THREE.Group;
  private footJoints: {
    hipL: THREE.Object3D | null;
    hipR: THREE.Object3D | null;
    kneeL: THREE.Object3D | null;
    kneeR: THREE.Object3D | null;
    armL: THREE.Object3D | null;
    armR: THREE.Object3D | null;
    torso: THREE.Object3D | null;
  };
  private vehicleRig: VehiclePhysicsRig;
  private gpsLine: THREE.Line;
  private targetBeacon: THREE.Group;

  private px: number;
  private py: number;
  private pz: number;
  private vx: number;
  private vy: number;
  private vz: number;
  private heading: number;
  private vHeading: number;
  private heroFaceYaw: number;
  private slopePitch = 0;
  private slopeRoll = 0;
  private fixedPhysAcc = 0;

  private onFoot = false;
  private runHeld = false;
  private walkPhase = 0;
  private jumpOffsetY = 0;
  private jumpVelY = 0;
  private phase: 'toSummit' | 'toBase' = 'toSummit';
  private laps = 0;

  private camMode: HillCamMode = 'chase';
  private camYaw = 0;
  private camYawTarget = 0;
  private camPitch = 0;
  private camPitchTarget = 0;
  private mouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private lastMouseMoveTime = 0;
  private cleanupMouse: () => void;

  private worldTime = 0;
  private prevTime = 0;
  private lastHudEmit = 0;
  private notice = '';
  private noticeUntil = 0;
  private frameId = 0;
  private disposed = false;

  private _camTarget = new THREE.Vector3();
  private _lookTarget = new THREE.Vector3();

  constructor(
    host: HTMLElement,
    mapId: HillMapId,
    opts: GameOptions,
    keys: InputKeys,
    callbacks: HillRideCallbacks,
  ) {
    this.host = host;
    this.mapId = mapId;
    this.opts = { ...opts };
    this.keys = keys;
    this.callbacks = callbacks;

    const isMobile =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 4) <= 4);
    this.renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(isMobile ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.shadowMap.enabled = false;
    setMaxAnisotropy(Math.min(isMobile ? 2 : 4, this.renderer.capabilities.getMaxAnisotropy()));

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

    const isOoty = mapId === 'ooty';
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(isOoty ? 0x8fb0c2 : 0x7a8894);
    this.scene.fog = new THREE.FogExp2(isOoty ? 0xb8ccd4 : 0x9fa29e, isOoty ? 0.0014 : 0.0012);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.2, isMobile ? 760 : 1200);

    // 360° Mountain Sky Dome
    this.skyDome = new THREE.Mesh(
      new THREE.CylinderGeometry(1100, 1100, 680, 40, 1, true),
      new THREE.MeshBasicMaterial({ map: makeMountainSkyTex(isOoty), side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.skyDome.position.y = 180;
    this.scene.add(this.skyDome);

    this.hemi = new THREE.HemisphereLight(isOoty ? 0xc8e0ee : 0xbad0e0, 0x454e3c, 1.12);
    this.sun = new THREE.DirectionalLight(isOoty ? 0xfff0d4 : 0xffcb8c, 1.55);
    this.sun.position.set(-140, 220, 110);
    this.scene.add(this.hemi, this.sun);

    // Ground meadow/foothills apron under ONLY the chosen mountain!
    const pack = getTexturePack();
    pack.konguSoil.wrapS = THREE.RepeatWrapping;
    pack.konguSoil.wrapT = THREE.RepeatWrapping;
    pack.konguSoil.repeat.set(36, 36);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1800, 1800),
      new THREE.MeshStandardMaterial({
        map: pack.konguSoil,
        color: isOoty ? 0x5c8a44 : 0x8ea06c,
        roughness: 0.96,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    const anchor = isOoty ? OOTY_ANCHORS.baseStand : MARUDHAMALAI_ANCHORS.baseStand;
    ground.position.set(isOoty ? -680 : -1280, -0.22, isOoty ? -1080 : -370);
    this.scene.add(ground);

    // === BUILD ONLY THE SELECTED HILL MAP MODEL (Zero city buildings, zero city cars!) ===
    this.hillSystem = buildHillsAndGhatSystems(this.scene, mapId);

    // Start directly inside the BOTTOM BUS STAND facing the entrance arch & climb!
    this.px = anchor.x;
    this.pz = anchor.z;
    this.py = 0;
    this.heading = isOoty ? Math.PI : -Math.PI / 2;
    this.vx = this.px;
    this.vz = this.pz;
    this.vy = 0;
    this.vHeading = this.heading;
    this.heroFaceYaw = this.heading;

    // Build player vehicle & real suspension/wheel physics rig
    this.vehicleRig = new VehiclePhysicsRig(opts.bike);
    this.vehicleRig.heading = this.heading;
    this.playerModel = this.createVehicleMesh(opts.bike, opts.paint, opts.outfit);
    this.vehicleRig.bindVisualModel(this.playerModel);
    this.playerPivot.add(this.playerModel);
    this.scene.add(this.playerPivot);

    // Standing Pushpa Raj character (E exit/enter, Space jump!)
    this.footHero = buildHeroStanding(opts.outfit || 'emerald', pack.fabricNormal);
    this.footHero.visible = false;
    this.footJoints = {
      hipL: this.footHero.getObjectByName('UpperLeg_L') || null,
      hipR: this.footHero.getObjectByName('UpperLeg_R') || null,
      kneeL: this.footHero.getObjectByName('LowerLeg_L') || null,
      kneeR: this.footHero.getObjectByName('LowerLeg_R') || null,
      armL: this.footHero.getObjectByName('riderArmL') || null,
      armR: this.footHero.getObjectByName('riderArmR') || null,
      torso: this.footHero.getObjectByName('riderTorso') || null,
    };
    this.scene.add(this.footHero);

    // Glowing Summit / Base Loop Beacon + Road-Following GPS Ribbon
    this.targetBeacon = this.buildBeacon(0xf6c927);
    this.scene.add(this.targetBeacon);
    this.gpsLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xf6c927, transparent: true, opacity: 0.92 }),
    );
    this.gpsLine.frustumCulled = false;
    this.scene.add(this.gpsLine);
    this.rebuildLoopGps();

    this.applyWeather(opts.weather);

    // Smooth first-person cockpit lock (no FPS pointer-lock spin when driving inside windshield!)
    const canvas = this.renderer.domElement;
    const onDown = (e: MouseEvent) => {
      const isFirstPersonVehicle = this.camMode === 'helmet' && !this.onFoot;
      if (!isFirstPersonVehicle && e.button === 0 && document.pointerLockElement !== canvas) {
        canvas.requestPointerLock?.();
      }
      this.mouseDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    };
    const onUp = () => {
      this.mouseDragging = false;
      if (this.camMode === 'helmet' && !this.onFoot) {
        this.camYawTarget = 0;
        this.camPitchTarget = 0;
      }
    };
    const onMove = (e: MouseEvent) => {
      const isFirstPersonVehicle = this.camMode === 'helmet' && !this.onFoot;
      if (isFirstPersonVehicle) {
        if (document.pointerLockElement === canvas) document.exitPointerLock?.();
        if (this.mouseDragging) {
          const dx = e.clientX - this.lastMouseX;
          const dy = e.clientY - this.lastMouseY;
          this.lastMouseX = e.clientX;
          this.lastMouseY = e.clientY;
          this.camYawTarget = Math.max(-0.42, Math.min(0.42, this.camYawTarget - dx * 0.004));
          this.camPitchTarget = Math.max(-0.08, Math.min(0.16, this.camPitchTarget + dy * 0.0025));
          this.lastMouseMoveTime = this.worldTime;
        }
        return;
      }
      if (document.pointerLockElement === canvas) {
        this.camYawTarget -= e.movementX * 0.0042;
        this.camPitchTarget = Math.max(-0.22, Math.min(0.68, this.camPitchTarget + e.movementY * 0.0032));
        this.lastMouseMoveTime = this.worldTime;
      } else if (this.mouseDragging) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.camYawTarget -= dx * 0.007;
        this.camPitchTarget = Math.max(-0.22, Math.min(0.68, this.camPitchTarget + dy * 0.004));
        this.lastMouseMoveTime = this.worldTime;
      }
    };
    const onDbl = () => this.resetCameraLook();
    const onCtx = (e: MouseEvent) => e.preventDefault();
    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('mousemove', onMove);
    canvas.addEventListener('dblclick', onDbl);
    canvas.addEventListener('contextmenu', onCtx);
    this.cleanupMouse = () => {
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('dblclick', onDbl);
      canvas.removeEventListener('contextmenu', onCtx);
    };

    this.resize();
    this.showNotice(
      isOoty
        ? 'Ooty Foothills Bus Stand · Drive up 7 hairpins to Ooty Hilltop!'
        : 'Marudhamalai Bus Stand · Drive up the malai bends to Murugan Temple Top!',
      5.0,
    );
    this.prevTime = performance.now();
    this.emitHud();
    this.loop(this.prevTime);
  }

  private createVehicleMesh(bike: BikeCC, paint: number, outfit: OutfitId): THREE.Group {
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

  private buildBeacon(colorHex: number): THREE.Group {
    const g = new THREE.Group();
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 48, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    pillar.position.y = 24;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 5.8, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.28;
    g.add(pillar, ring);
    return g;
  }

  private getTargetAnchor() {
    if (this.mapId === 'ooty') {
      return this.phase === 'toSummit' ? OOTY_ANCHORS.dropOff : OOTY_ANCHORS.baseStand;
    }
    return this.phase === 'toSummit' ? MARUDHAMALAI_ANCHORS.dropOff : MARUDHAMALAI_ANCHORS.baseStand;
  }

  private rebuildLoopGps(): void {
    const road = this.mapId === 'ooty' ? OOTY_GHAT : MARUDHAMALAI_GHAT;
    const splitT = this.mapId === 'ooty' ? 0.69 : 0.58;
    const pts: THREE.Vector3[] = [];
    for (const s of road.samples) {
      if (this.phase === 'toSummit' && s.t <= splitT + 0.01) {
        pts.push(new THREE.Vector3(s.x, s.y + 0.55, s.z));
      } else if (this.phase === 'toBase' && s.t >= splitT - 0.01) {
        pts.push(new THREE.Vector3(s.x, s.y + 0.55, s.z));
      }
    }
    const colorHex = this.phase === 'toSummit' ? 0xf6c927 : 0x1ee07c;
    this.gpsLine.geometry.dispose();
    this.gpsLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    (this.gpsLine.material as THREE.LineBasicMaterial).color.setHex(colorHex);
    const tg = this.getTargetAnchor();
    this.targetBeacon.position.set(tg.x, tg.y, tg.z);
    this.targetBeacon.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial) {
        o.material.color.setHex(colorHex);
      }
    });
  }

  private showNotice(msg: string, sec = 3.2): void {
    this.notice = msg;
    this.noticeUntil = this.worldTime + sec;
  }

  private sampleHeight(x: number, z: number, curY: number): { y: number; nx: number; ny: number; nz: number; surface: SurfaceType } {
    const gh = queryGhatRoadAt(x, z, curY);
    if (gh.onGhat) {
      return { y: gh.y, nx: 0, ny: 1, nz: 0, surface: 'ghatAsphalt' };
    }
    const hill = sampleHillTerrainHeight(x, z);
    if (hill.inHill) {
      return { y: hill.y, nx: 0, ny: 1, nz: 0, surface: 'grass' };
    }
    return { y: 0, nx: 0, ny: 1, nz: 0, surface: 'asphalt' };
  }

  private applyWeather(w: WeatherMode): void {
    const isOoty = this.mapId === 'ooty';
    if (w === 'night') {
      this.scene.background = new THREE.Color(0x090e1a);
      this.scene.fog = new THREE.FogExp2(0x0d1424, 0.0028);
      this.hemi.intensity = 0.4;
      this.sun.intensity = 0.34;
      this.scene.environmentIntensity = 0.08;
      this.renderer.toneMappingExposure = 0.85;
      (this.skyDome.material as THREE.MeshBasicMaterial).color.setHex(0x111a2e);
    } else if (w === 'rain') {
      this.scene.background = new THREE.Color(0x4f6d7d);
      this.scene.fog = new THREE.FogExp2(0x567180, 0.0028);
      this.hemi.intensity = 0.82;
      this.sun.intensity = 0.7;
      this.scene.environmentIntensity = 0.5;
      this.renderer.toneMappingExposure = 0.96;
      (this.skyDome.material as THREE.MeshBasicMaterial).color.setHex(0xbad2dc);
    } else {
      this.scene.background = new THREE.Color(isOoty ? 0x8fb0c2 : 0xb9cfe0);
      this.scene.fog = new THREE.FogExp2(isOoty ? 0xb8ccd4 : 0xd8cdb8, isOoty ? 0.0014 : 0.0012);
      this.hemi.intensity = 1.24;
      this.sun.intensity = 1.95;
      this.scene.environmentIntensity = 0.72;
      this.renderer.toneMappingExposure = 1.05;
      (this.skyDome.material as THREE.MeshBasicMaterial).color.setHex(0xffffff);
    }
  }

  public resize(): void {
    const w = Math.max(1, this.host.clientWidth || window.innerWidth);
    const h = Math.max(1, this.host.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  public switchVehicle(bike: BikeCC, paint?: number, outfit?: OutfitId): void {
    this.opts.bike = bike;
    if (paint !== undefined) this.opts.paint = paint;
    if (outfit !== undefined) {
      this.opts.outfit = outfit;
      applyOutfitToObject(this.footHero, outfit);
    }
    this.playerPivot.remove(this.playerModel);
    this.playerModel = this.createVehicleMesh(this.opts.bike, this.opts.paint, this.opts.outfit);
    this.playerPivot.add(this.playerModel);
    this.vehicleRig.resetForVehicle(this.opts.bike);
    this.vehicleRig.heading = this.heading;
    this.vehicleRig.bindVisualModel(this.playerModel);
    this.showNotice(`Switched to ${bike === 'pajero' ? 'Pushpa 2 Pajero SUV' : bike === 'auto' ? 'Auto-Rickshaw' : `${bike} cc Bike`}`, 2.2);
    this.emitHud();
  }

  public setWeather(w: WeatherMode): void {
    this.opts.weather = w;
    this.applyWeather(w);
    this.emitHud();
  }

  public cycleCamera(): void {
    const order: HillCamMode[] = ['chase', 'close', 'helmet', 'top'];
    this.camMode = order[(order.indexOf(this.camMode) + 1) % order.length];
    if (this.camMode === 'helmet' && !this.onFoot && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.resetCameraLook();
    this.camYaw = 0;
    this.camPitch = 0;
    this.emitHud();
  }

  public resetCameraLook(): void {
    this.camYawTarget = 0;
    this.camPitchTarget = 0;
  }

  public resetToBusStand(): void {
    const isOoty = this.mapId === 'ooty';
    const anchor = isOoty ? OOTY_ANCHORS.baseStand : MARUDHAMALAI_ANCHORS.baseStand;
    this.onFoot = false;
    this.footHero.visible = false;
    this.px = anchor.x;
    this.pz = anchor.z;
    this.py = 0;
    this.vx = this.px;
    this.vz = this.pz;
    this.vy = 0;
    this.heading = isOoty ? Math.PI : -Math.PI / 2;
    this.vHeading = this.heading;
    this.vehicleRig.speed = 0;
    this.vehicleRig.lateralVel = 0;
    this.vehicleRig.leanAngle = 0;
    this.vehicleRig.rollAngle = 0;
    this.vehicleRig.pitchAngle = 0;
    this.vehicleRig.heading = this.heading;
    this.phase = 'toSummit';
    this.rebuildLoopGps();
    this.showNotice('Back at Bottom Bus Stand!', 2.2);
    this.emitHud();
  }

  public toggleOnFoot(): void {
    if (!this.onFoot) {
      this.onFoot = true;
      this.vehicleRig.speed = 0;
      const rightX = Math.cos(this.heading);
      const rightZ = -Math.sin(this.heading);
      this.px = this.vx + rightX * 1.65;
      this.pz = this.vz + rightZ * 1.65;
      this.heroFaceYaw = this.heading + Math.PI;
      this.footHero.visible = true;
      const sr = this.playerModel.getObjectByName('rider');
      if (sr) sr.visible = false;
    } else {
      if (Math.hypot(this.px - this.vx, this.pz - this.vz) > 8) {
        this.showNotice('Walk closer to your vehicle to re-enter!', 2.0);
        return;
      }
      this.onFoot = false;
      this.jumpOffsetY = 0;
      this.jumpVelY = 0;
      if (this.camMode === 'helmet') {
        if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock?.();
        this.camYawTarget = 0;
        this.camPitchTarget = 0;
        this.camYaw = 0;
        this.camPitch = 0;
      }
      this.px = this.vx;
      this.pz = this.vz;
      this.py = this.vy;
      this.heading = this.vHeading;
      this.footHero.visible = false;
      const sr = this.playerModel.getObjectByName('rider');
      if (sr) sr.visible = true;
    }
    this.emitHud();
  }

  public setRunning(active: boolean): void {
    this.runHeld = active;
  }

  public jump(): void {
    if (!this.onFoot) return;
    if (this.jumpOffsetY <= 0.04 && this.jumpVelY <= 0.1) {
      this.jumpVelY = 6.4;
    }
  }

  public honk(): void {
    soundEngine.horn(true);
  }

  public getMinimapSvgPoints(w = 100, h = 100): { path: string; px: number; pz: number; tx: number; tz: number } {
    const road = this.mapId === 'ooty' ? OOTY_GHAT : MARUDHAMALAI_GHAT;
    const minX = road.minX;
    const maxX = road.maxX;
    const minZ = road.minZ;
    const maxZ = road.maxZ;
    const sx = (v: number) => ((v - minX) / (maxX - minX)) * w;
    const sz = (v: number) => ((v - minZ) / (maxZ - minZ)) * h;
    const pts = getGhatMinimapPoints(road, this.mapId === 'ooty' ? 8 : 5)
      .map((p) => `${sx(p.x).toFixed(1)},${sz(p.z).toFixed(1)}`)
      .join(' ');
    const tg = this.getTargetAnchor();
    return { path: pts, px: sx(this.px), pz: sz(this.pz), tx: sx(tg.x), tz: sz(tg.z) };
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.cleanupMouse();
    this.renderer.dispose();
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.frameId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.prevTime) / 1000));
    this.prevTime = now;
    this.update(dt);
    this.renderer.render(this.scene, this.cam);
  };

  private update(dt: number): void {
    this.worldTime += dt;
    this.hillSystem.update(dt, this.worldTime);

    const throttle = this.keys.Up ? 1 : 0;
    const brake = this.keys.Down ? 1 : 0;
    let steerInput = 0;
    if (this.keys.Left) steerInput += 1;
    if (this.keys.Right) steerInput -= 1;
    if (this.keys.wheel && Math.abs(this.keys.wheel) > 0.04) steerInput = -this.keys.wheel;
    if (this.keys.tilt && Math.abs(this.keys.tilt) > 0.04) steerInput = -this.keys.tilt;
    steerInput = Math.max(-1, Math.min(1, steerInput));

    const isAuto = this.opts.bike === 'auto';
    const isPajero = this.opts.bike === 'pajero';
    const roadLift = isAuto ? 0.11 : isPajero ? 0.06 : 0.045;

    if (this.onFoot) {
      const camYaw = this.heading + this.camYaw;
      const fIn = throttle - brake;
      const hasInput = fIn !== 0 || steerInput !== 0;
      let moveX = 0;
      let moveZ = 0;
      const walkSpd = hasInput ? (this.runHeld ? 8.2 : 4.2) : 0;
      if (hasInput) {
        moveX = Math.sin(camYaw) * fIn + Math.cos(camYaw) * steerInput;
        moveZ = Math.cos(camYaw) * fIn - Math.sin(camYaw) * steerInput;
        const len = Math.hypot(moveX, moveZ) || 1;
        moveX /= len;
        moveZ /= len;
        const tgtYaw = Math.atan2(moveX, moveZ);
        let diff = tgtYaw - this.heroFaceYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.heroFaceYaw += diff * Math.min(1, dt * 12);
      }
      let nx = this.px + moveX * walkSpd * dt;
      let nz = this.pz + moveZ * walkSpd * dt;
      const col = resolveHillSolidCollision(nx, nz, this.py, 0.55);
      nx = col.x;
      nz = col.z;
      this.px = nx;
      this.pz = nz;
      const ty = this.sampleHeight(this.px, this.pz, this.py).y;
      if (ty >= this.py) this.py = ty;
      else this.py += (ty - this.py) * Math.min(1, dt * 20);

      if (this.jumpOffsetY > 0 || this.jumpVelY > 0) {
        this.jumpOffsetY += this.jumpVelY * dt;
        this.jumpVelY -= 17.8 * dt;
        if (this.jumpOffsetY <= 0) {
          this.jumpOffsetY = 0;
          this.jumpVelY = 0;
        }
      }

      this.playerPivot.position.set(this.vx, this.vy + roadLift, this.vz);
      this.playerPivot.rotation.set(0, this.vHeading + Math.PI, 0);
      this.footHero.position.set(this.px, this.py + this.jumpOffsetY, this.pz);
      this.footHero.rotation.set(0, this.heroFaceYaw, 0);

      if (this.jumpOffsetY > 0.08) {
        if (this.footJoints.hipL) this.footJoints.hipL.rotation.x = 0.58;
        if (this.footJoints.hipR) this.footJoints.hipR.rotation.x = -0.22;
        if (this.footJoints.kneeL) this.footJoints.kneeL.rotation.x = -0.78;
        if (this.footJoints.kneeR) this.footJoints.kneeR.rotation.x = -0.46;
        if (this.footJoints.armL) this.footJoints.armL.rotation.x = -0.72;
        if (this.footJoints.armR) this.footJoints.armR.rotation.x = -0.72;
      } else if (walkSpd > 0.2) {
        this.walkPhase += dt * (this.runHeld ? 13.5 : 8.2);
        const s = Math.sin(this.walkPhase);
        const c = Math.cos(this.walkPhase);
        if (this.footJoints.hipL) this.footJoints.hipL.rotation.x = s * 0.48;
        if (this.footJoints.hipR) this.footJoints.hipR.rotation.x = -s * 0.48;
        if (this.footJoints.kneeL) this.footJoints.kneeL.rotation.x = -Math.max(0, -c) * 0.58;
        if (this.footJoints.kneeR) this.footJoints.kneeR.rotation.x = -Math.max(0, c) * 0.58;
        if (this.footJoints.armL) this.footJoints.armL.rotation.x = -s * 0.48;
        if (this.footJoints.armR) this.footJoints.armR.rotation.x = s * 0.48;
      } else {
        if (this.footJoints.hipL) this.footJoints.hipL.rotation.x *= 0.82;
        if (this.footJoints.hipR) this.footJoints.hipR.rotation.x *= 0.82;
        if (this.footJoints.kneeL) this.footJoints.kneeL.rotation.x *= 0.82;
        if (this.footJoints.kneeR) this.footJoints.kneeR.rotation.x *= 0.82;
        if (this.footJoints.armL) this.footJoints.armL.rotation.x *= 0.82;
        if (this.footJoints.armR) this.footJoints.armR.rotation.x *= 0.82;
      }
    } else {
      // Fixed-timestep VehiclePhysicsRig driving up & down the hill bends!
      this.vehicleRig.heading = this.heading;
      const fixedStep = 1 / 60;
      this.fixedPhysAcc = Math.min(this.fixedPhysAcc + dt, 0.08);
      let nx = this.px;
      let nz = this.pz;
      let targetY = this.py;
      let steps = 0;
      while (this.fixedPhysAcc >= fixedStep && steps < 4) {
        const res = this.vehicleRig.step(
          fixedStep,
          throttle,
          brake,
          steerInput,
          nx,
          this.py,
          nz,
          this.opts.weather === 'rain',
          (sx, sz, cy) => this.sampleHeight(sx, sz, cy),
        );
        nx += res.dx;
        nz += res.dz;
        targetY = res.targetY;
        this.slopePitch += (res.slopePitch - this.slopePitch) * Math.min(1, fixedStep * 10);
        this.slopeRoll += (res.slopeRoll - this.slopeRoll) * Math.min(1, fixedStep * 10);
        this.fixedPhysAcc -= fixedStep;
        steps++;
      }

      // Guardrail clamp + solid temple/arch/station collision!
      const rad = isPajero ? 1.65 : isAuto ? 1.15 : 0.72;
      const col = resolveHillSolidCollision(nx, nz, this.py, rad);
      if (col.hit) {
        nx = col.x;
        nz = col.z;
        this.vehicleRig.speed *= -0.15;
      }
      const cl = clampToGhatRoad(nx, nz, this.py, isPajero ? 1.55 : isAuto ? 1.25 : 1.0);
      this.px = cl.x;
      this.pz = cl.z;
      if (targetY >= this.py) this.py = targetY;
      else this.py += (targetY - this.py) * Math.min(1, dt * 24);
      this.heading = this.vehicleRig.heading;
      this.vx = this.px;
      this.vz = this.pz;
      this.vy = this.py;
      this.vHeading = this.heading;

      const flat = targetY < 0.15 && Math.abs(this.slopePitch) < 0.03;
      this.playerPivot.position.set(this.px, this.py + roadLift + this.vehicleRig.bodyBounceY, this.pz);
      this.playerPivot.rotation.set(flat ? 0 : this.slopePitch, this.heading + Math.PI, flat ? 0 : this.slopeRoll, 'YXZ');
      this.playerModel.rotation.set(this.vehicleRig.pitchAngle, 0, -this.vehicleRig.leanAngle + this.vehicleRig.rollAngle);
      this.vehicleRig.syncVisualWheels(this.playerModel);
    }

    // Check summit / base loop completion!
    const tg = this.getTargetAnchor();
    const dTarget = Math.hypot(this.px - tg.x, this.pz - tg.z);
    if (dTarget < 24) {
      if (this.phase === 'toSummit') {
        this.phase = 'toBase';
        this.rebuildLoopGps();
        this.showNotice(
          this.mapId === 'ooty'
            ? 'Reached Ooty Hilltop! Follow green GPS down the return road!'
            : 'Reached Murugan Temple Top! Follow green GPS down the return road!',
          5.0,
        );
      } else {
        this.phase = 'toSummit';
        this.laps++;
        this.rebuildLoopGps();
        this.showNotice('Returned to Bottom Bus Stand! Ready for next climb loop!', 4.5);
      }
    }

    // Sky dome tracks player + camera smooth orbit
    this.skyDome.position.set(this.px, 180, this.pz);
    if (!this.onFoot && Math.abs(this.vehicleRig.speed) > 3.5 && this.worldTime - this.lastMouseMoveTime > 2.2 && !this.mouseDragging) {
      this.camYawTarget *= Math.max(0, 1 - dt * 1.9);
      this.camPitchTarget *= Math.max(0, 1 - dt * 1.9);
    }
    this.camYaw += (this.camYawTarget - this.camYaw) * Math.min(1, dt * 10);
    this.camPitch += (this.camPitchTarget - this.camPitch) * Math.min(1, dt * 10);

    const lookYaw = this.heading + this.camYaw;
    const lx = Math.sin(lookYaw);
    const lz = Math.cos(lookYaw);
    const targetFov = this.camMode === 'helmet' && !this.onFoot ? (isPajero ? 68 : 72) : 55;
    if (Math.abs(this.cam.fov - targetFov) > 0.05) {
      this.cam.fov += (targetFov - this.cam.fov) * Math.min(1, dt * 10);
      this.cam.updateProjectionMatrix();
    }
    const seatedRider = this.playerModel.getObjectByName('rider');
    if (seatedRider) seatedRider.visible = !this.onFoot && this.camMode !== 'helmet';
    if (this.camMode === 'top') {
      this.playerModel.visible = true;
      this._camTarget.set(this.px, this.py + 88, this.pz + 34);
      this._lookTarget.set(this.px, this.py, this.pz);
    } else if (this.camMode === 'helmet') {
      // Real 3D first-person cockpit view inside the actual vehicle model!
      this.playerModel.visible = true;
      if (!this.mouseDragging) {
        this.camYawTarget *= Math.max(0, 1 - dt * 10);
        this.camPitchTarget *= Math.max(0, 1 - dt * 10);
      }
      const safeYaw = Math.max(-0.42, Math.min(0.42, this.camYaw));
      const safePitch = Math.max(-0.08, Math.min(0.16, this.camPitch));
      const eyeX = isPajero ? 0.39 : 0;
      const eyeY = isPajero ? 1.41 : isAuto ? 1.18 : 1.32;
      const eyeZ = isPajero ? -0.05 : isAuto ? -0.14 : 0.14;
      const lookY = isPajero ? 0.94 : isAuto ? 1.00 : 0.66;
      this.playerModel.updateMatrixWorld(true);
      this.playerModel.localToWorld(this._camTarget.set(eyeX, eyeY, eyeZ));
      this.playerModel.localToWorld(
        this._lookTarget.set(eyeX - Math.sin(safeYaw) * 14, lookY - safePitch * 3.0, -14 * Math.cos(safeYaw)),
      );
    } else {
      this.playerModel.visible = true;
      const dist = (this.camMode === 'close' ? 3.8 : 4.6) + (isPajero ? 1.8 : isAuto ? 0.8 : 0);
      const h = (this.camMode === 'close' ? 2.1 : 2.5) + (isPajero ? 0.8 : isAuto ? 0.4 : 0) + this.camPitch * 2.8;
      this._camTarget.set(this.px - lx * dist, this.py + Math.max(0.95, h), this.pz - lz * dist);
      this._lookTarget.set(this.px + lx * 8, this.py + 0.65 - this.camPitch * 0.8, this.pz + lz * 8);
    }
    this.cam.position.lerp(this._camTarget, this.camMode === 'helmet' ? 0.65 : Math.min(1, dt * 10));
    this.cam.lookAt(this._lookTarget);

    if (!this.opts.muted) {
      soundEngine.update(
        dt,
        Math.abs(this.vehicleRig.speed),
        this.onFoot ? 1050 : this.vehicleRig.rpm,
        throttle > 0,
        0,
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
      this.emitHud();
    }
  }

  private emitHud(): void {
    const tg = this.getTargetAnchor();
    this.callbacks.onSnapshot({
      mapId: this.mapId,
      title: this.mapId === 'ooty' ? 'Ooty 7-Hairpin Ghat' : 'Marudhamalai Hill Temple',
      tamil: this.mapId === 'ooty' ? 'உதகமண்டலம் மலைப்பாதை' : 'மருதமலை முருகன் கோவில்',
      phase: this.phase,
      distMeters: Math.round(Math.hypot(this.px - tg.x, this.pz - tg.z)),
      altitudeM: Math.max(0, Math.round(this.py)),
      laps: this.laps,
      speedKmh: Math.round(Math.abs(this.vehicleRig.speed) * 3.6),
      gear: this.onFoot ? 0 : this.vehicleRig.gear,
      rpm: Math.round(this.vehicleRig.rpm),
      steerAngle: this.vehicleRig.steerAngle,
      x: Math.round(this.px),
      z: Math.round(this.pz),
      y: Math.round(this.py * 10) / 10,
      heading: this.heading,
      bike: this.opts.bike,
      weather: this.opts.weather,
      camMode: this.camMode,
      onFoot: this.onFoot,
      notice: this.worldTime < this.noticeUntil ? this.notice : '',
    });
  }
}
