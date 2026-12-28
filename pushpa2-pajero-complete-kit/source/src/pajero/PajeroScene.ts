import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createPajeroTextures, PajeroTexturePack } from './textures';
import { createPajeroMaterials, PajeroMaterials } from './materials';
import { buildPushpaPajero, InteractivePartId, PajeroRig } from './buildPajero';
import { buildShowroomEnvironment, ShowroomEnvironment } from './buildEnvironment';
import {
  downloadCarGLB,
  downloadCarGLTF,
  downloadCompleteBundleZip,
  downloadSourceZip,
  downloadTexturesZip,
} from './exporters';
import { CameraPreset, INITIAL_RIG_STATE, PajeroRigState } from './types';
import { WHEEL_RADIUS } from './buildWheels';

interface CameraPose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPreset, CameraPose> = {
  hero: { pos: new THREE.Vector3(4.55, 2.05, 5.15), target: new THREE.Vector3(0, 1.0, 0.0) },
  front: { pos: new THREE.Vector3(0.0, 1.25, 6.25), target: new THREE.Vector3(0, 1.02, 0.2) },
  left: { pos: new THREE.Vector3(6.65, 1.25, 0.05), target: new THREE.Vector3(0, 1.0, 0.0) },
  rear: { pos: new THREE.Vector3(0.0, 1.32, -6.25), target: new THREE.Vector3(0, 1.02, -0.2) },
  right: { pos: new THREE.Vector3(-6.65, 1.25, 0.05), target: new THREE.Vector3(0, 1.0, 0.0) },
  interior: { pos: new THREE.Vector3(-0.32, 1.38, -0.35), target: new THREE.Vector3(-0.22, 1.08, 1.05) },
  engine: { pos: new THREE.Vector3(1.55, 2.15, 3.05), target: new THREE.Vector3(0, 1.08, 1.45) },
};

interface ExhaustParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class PajeroSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private textures: PajeroTexturePack;
  private materials: PajeroMaterials;
  private pajero: PajeroRig;
  private env: ShowroomEnvironment;
  private pmremGenerator: THREE.PMREMGenerator;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private state: PajeroRigState = { ...INITIAL_RIG_STATE };
  private onInteractiveToggle: (part: InteractivePartId) => void;
  private onContextLost?: (lost: boolean) => void;

  // Animation state
  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;
  private cameraTransitionActive = false;
  private targetCamPos = new THREE.Vector3();
  private targetControlsCenter = new THREE.Vector3();
  private pointerDownPos = new THREE.Vector2();
  private exhaustParticles: ExhaustParticle[] = [];
  private exhaustSpawnAccum = 0;
  private wheelSpinAngle = 0;
  private hazardTimer = 0;
  private wiperPhase = 0;

  // Pre-allocated math helpers (zero GC in render loop)
  private readonly _worldPos = new THREE.Vector3();
  private readonly _baseExhaustColor = new THREE.Color(0x9b9e9f);

  // Damped rig scalar states
  private curFL = 0;
  private curFR = 0;
  private curRL = 0;
  private curRR = 0;
  private curHood = 0;
  private curTailgate = 0;
  private curWindows = 0;
  private curSteer = 0;
  private curLift = 0;
  private curExplode = 0;
  private curSpeed = 0;
  private curMoodApplied = '';

  constructor(
    container: HTMLElement,
    onInteractiveToggle: (part: InteractivePartId) => void,
    onContextLost?: (lost: boolean) => void
  ) {
    this.container = container;
    this.onInteractiveToggle = onInteractiveToggle;
    this.onContextLost = onContextLost;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x16181d);
    this.scene.fog = new THREE.FogExp2(0x16181d, 0.032);

    // Studio environment IBL (mandatory on all devices for realistic chrome/paint)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    this.camera.position.copy(CAMERA_PRESETS.hero.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 0.9;
    this.controls.maxDistance = 14;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.target.copy(CAMERA_PRESETS.hero.target);
    this.controls.update();

    this.controls.addEventListener('start', this.handleControlStart);

    // Build textures, materials, showroom, and Pajero rig
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createPajeroTextures(maxAniso);
    this.materials = createPajeroMaterials(this.textures, this.isSoftwareGl);
    this.env = buildShowroomEnvironment(this.scene, this.textures, this.isSoftwareGl);
    this.scene.add(this.env.group);

    this.pajero = buildPushpaPajero(this.materials);
    this.scene.add(this.pajero.root);

    this.raycaster.layers.set(1);

    // Pre-allocate subtle exhaust smoke pool
    this.initExhaustPool();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    window.addEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('webglcontextlost', this.handleContextLost, false);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.applyImmediateState();
    this.startLoop();
  }

  private initExhaustPool() {
    const geo = new THREE.SphereGeometry(0.065, 8, 6);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: this._baseExhaustColor,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.exhaustParticles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 99,
        maxLife: 1.0,
      });
    }
  }

  private spawnExhaustParticle(driving: boolean) {
    const slot = this.exhaustParticles.find((p) => p.life >= p.maxLife);
    if (!slot) return;
    this.pajero.exhaustTipWorldAnchor.getWorldPosition(this._worldPos);
    slot.mesh.position.copy(this._worldPos);
    slot.mesh.scale.setScalar(0.55 + Math.random() * 0.35);
    slot.vel.set(
      (Math.random() - 0.5) * 0.18,
      0.16 + Math.random() * 0.14,
      -(driving ? 1.85 : 0.45) - Math.random() * 0.35
    );
    slot.life = 0;
    slot.maxLife = driving ? 0.75 : 1.05;
    slot.mesh.visible = true;
  }

  private handleControlStart = () => {
    this.cameraTransitionActive = false;
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos.set(e.clientX, e.clientY);
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pajero.interactiveTargets, true);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // ignore drag orbits

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pajero.interactiveTargets, true);
    if (hits.length > 0) {
      const id = hits[0].object.userData.interactivePart as InteractivePartId | undefined;
      if (id) {
        this.onInteractiveToggle(id);
      }
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLost?.(true);
  };

  private handleContextRestored = () => {
    this.onContextLost?.(false);
  };

  public updateState(next: PajeroRigState) {
    const prevPreset = this.state.cameraPreset;
    const prevMood = this.state.lightingMood;
    this.state = { ...next };

    if (next.cameraPreset !== prevPreset) {
      this.goToPreset(next.cameraPreset);
    }
    if (next.lightingMood !== prevMood) {
      this.env.applyMood(next.lightingMood);
      this.curMoodApplied = next.lightingMood;
    }
    this.controls.autoRotate = !this.isSoftwareGl && (next.autoRotate || next.turnaroundMode);
    this.controls.autoRotateSpeed = next.turnaroundMode ? 1.85 : 1.1;
  }

  public goToPreset(preset: CameraPreset) {
    const pose = CAMERA_PRESETS[preset];
    this.targetCamPos.copy(pose.pos);
    this.targetControlsCenter.copy(pose.target);
    this.cameraTransitionActive = true;
  }

  public async exportGLB(): Promise<void> {
    await downloadCarGLB(this.pajero);
  }

  public async exportGLTF(): Promise<void> {
    await downloadCarGLTF(this.pajero);
  }

  public async exportTextures(): Promise<void> {
    await downloadTexturesZip(this.textures);
  }

  public async exportSource(): Promise<void> {
    await downloadSourceZip();
  }

  public async exportCompleteKit(): Promise<void> {
    await downloadCompleteBundleZip(this.pajero, this.textures);
  }

  private applyImmediateState() {
    this.env.applyMood(this.state.lightingMood);
    this.curMoodApplied = this.state.lightingMood;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;
      this.stepAnimation(dt, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    tick();
  }

  private stepAnimation(dt: number, elapsed: number) {
    const s = this.state;

    // 1. Camera smooth damping transition
    if (this.cameraTransitionActive) {
      const lam = 5.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.targetCamPos.x, lam, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.targetCamPos.y, lam, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.targetCamPos.z, lam, dt);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.targetControlsCenter.x, lam, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.targetControlsCenter.y, lam, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.targetControlsCenter.z, lam, dt);

      if (
        this.camera.position.distanceTo(this.targetCamPos) < 0.025 &&
        this.controls.target.distanceTo(this.targetControlsCenter) < 0.02
      ) {
        this.cameraTransitionActive = false;
      }
    }
    this.controls.update();

    // 2. Smooth Hinged Doors, Hood, Tailgate & Roll-Down Windows
    const doorLam = 6.5;
    this.curFL = THREE.MathUtils.damp(this.curFL, s.frontLeftDoorOpen ? 1 : 0, doorLam, dt);
    this.curFR = THREE.MathUtils.damp(this.curFR, s.frontRightDoorOpen ? 1 : 0, doorLam, dt);
    this.curRL = THREE.MathUtils.damp(this.curRL, s.rearLeftDoorOpen ? 1 : 0, doorLam, dt);
    this.curRR = THREE.MathUtils.damp(this.curRR, s.rearRightDoorOpen ? 1 : 0, doorLam, dt);
    this.curHood = THREE.MathUtils.damp(this.curHood, s.hoodOpen ? 1 : 0, 5.2, dt);
    this.curTailgate = THREE.MathUtils.damp(this.curTailgate, s.tailgateOpen ? 1 : 0, 4.8, dt);
    this.curWindows = THREE.MathUtils.damp(this.curWindows, s.windowsDown ? 1 : 0, 4.5, dt);

    // Doors swing outward around their forward hinge edges (local -Z under right-hand rotateY: x' = -len * sin(theta))
    this.pajero.doors.frontLeft.rotation.y = -this.curFL * 1.05;
    this.pajero.doors.frontRight.rotation.y = this.curFR * 1.05;
    this.pajero.doors.rearLeft.rotation.y = -this.curRL * 1.02;
    this.pajero.doors.rearRight.rotation.y = this.curRR * 1.02;

    // Hood lifts UP around rear cowl hinge (negative X rotation lifts +Z nose!)
    this.pajero.hood.rotation.x = -this.curHood * 0.88;
    this.pajero.hoodPropRod.visible = this.curHood > 0.45;

    // Tailgate swings sideways OUT to the right (-X side hinge at x = -0.76, extends to +X!)
    this.pajero.tailgate.rotation.y = this.curTailgate * 1.48;

    // Roll-down windows tuck smoothly into lower door panels
    const drop = this.curWindows * 0.43;
    this.pajero.windows.frontLeft.position.y = 0.565 - drop;
    this.pajero.windows.frontRight.position.y = 0.565 - drop;
    this.pajero.windows.rearLeft.position.y = 0.565 - drop;
    this.pajero.windows.rearRight.position.y = 0.565 - drop;

    // 3. Exploded Assembly Offsets (subtle showcase separation)
    this.curExplode = THREE.MathUtils.damp(this.curExplode, s.explodedAmount, 4.8, dt);
    const e = this.curExplode;
    this.pajero.roofRack.position.y = 1.91 + e * 0.55;
    this.pajero.bullBar.position.z = e * 0.65;
    this.pajero.spareCover.position.z = -0.18 - e * 0.55;
    this.pajero.hood.position.y = 1.245 + e * 0.28;
    this.pajero.wheels.frontLeft.knuckle.position.x = 0.855 + e * 0.35;
    this.pajero.wheels.rearLeft.knuckle.position.x = 0.855 + e * 0.35;
    this.pajero.wheels.frontRight.knuckle.position.x = -0.855 - e * 0.35;
    this.pajero.wheels.rearRight.knuckle.position.x = -0.855 - e * 0.35;

    // 4. Synchronized Steering (Front Wheels + RHD Steering Wheel!)
    this.curSteer = THREE.MathUtils.damp(this.curSteer, s.steeringAngle, 7.0, dt);
    const maxWheelSteer = 0.52;
    this.pajero.wheels.frontLeft.knuckle.rotation.y = -this.curSteer * maxWheelSteer;
    this.pajero.wheels.frontRight.knuckle.rotation.y = -this.curSteer * maxWheelSteer;
    this.pajero.interior.steeringWheel.rotation.z = this.curSteer * 1.9;

    // 5. Suspension Lift, Engine Idle Vibration & Off-Road Drive Physics
    const targetSpeed = s.driveMode === 'drive' ? s.driveSpeed : 0;
    this.curSpeed = THREE.MathUtils.damp(this.curSpeed, targetSpeed, 2.4, dt);
    this.curLift = THREE.MathUtils.damp(this.curLift, s.suspensionLift, 4.0, dt);

    const engineRunning = s.driveMode === 'idle' || s.driveMode === 'drive';
    if (engineRunning) {
      // Radiator cooling fan spins smoothly
      this.pajero.engineFan.rotation.z += dt * (12 + this.curSpeed * 28);
    }

    // Wheel spin & rolling showroom floor
    if (this.curSpeed > 0.005) {
      const linearVel = this.curSpeed * 9.0; // m/s feel
      this.wheelSpinAngle += (linearVel / WHEEL_RADIUS) * dt;
      this.pajero.wheels.all.forEach((w) => {
        w.spinGroup.rotation.x = this.wheelSpinAngle;
      });
      this.env.updateFloorScroll(dt, this.curSpeed);
      this.env.turntableGroup.visible = false;
    } else {
      this.env.turntableGroup.visible = true;
    }

    // Sprung chassis heave, pitch, roll & diesel rumble!
    let heave = this.curLift * 0.14;
    let pitch = 0;
    let roll = 0;

    if (engineRunning) {
      // Subtle classic diesel idle tremor
      const idleAmp = s.driveMode === 'idle' ? 0.0022 : 0.003;
      heave += Math.sin(elapsed * 38) * idleAmp;
      roll += Math.sin(elapsed * 29) * idleAmp * 0.8;
    }
    if (this.curSpeed > 0.01) {
      // Realistic off-road chassis suspension undulations
      heave += (Math.sin(elapsed * 5.2) * 0.018 + Math.sin(elapsed * 11.4) * 0.008) * this.curSpeed;
      pitch += Math.sin(elapsed * 3.9) * 0.014 * this.curSpeed - this.curSpeed * 0.008;
      roll += Math.sin(elapsed * 2.8) * 0.018 * this.curSpeed + this.curSteer * 0.032 * this.curSpeed;
    }
    // Gentle interior shift lever vibration
    this.pajero.interior.gearLever.rotation.x = Math.sin(elapsed * 32) * (engineRunning ? 0.008 : 0);

    this.pajero.bodyGroup.position.y = heave;
    this.pajero.bodyGroup.rotation.x = pitch;
    this.pajero.bodyGroup.rotation.z = roll;

    // 6. Exhaust Smoke Particles
    if (engineRunning && !this.isSoftwareGl) {
      this.exhaustSpawnAccum += dt * (s.driveMode === 'drive' ? 14 : 4.5);
      while (this.exhaustSpawnAccum >= 1) {
        this.spawnExhaustParticle(s.driveMode === 'drive');
        this.exhaustSpawnAccum -= 1;
      }
    }
    for (const p of this.exhaustParticles) {
      if (p.life < p.maxLife) {
        p.life += dt;
        const t = p.life / p.maxLife;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.y += dt * 0.14;
        p.mesh.scale.setScalar(0.55 + t * 2.2);
        const mat = p.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - t) * (1 - t) * (s.driveMode === 'drive' ? 0.24 : 0.12);
        if (p.life >= p.maxLife) {
          p.mesh.visible = false;
          mat.opacity = 0;
        }
      }
    }

    // 7. Lights, Roof Rally Spotlights, Volumetric Beams & Hazard Blinkers
    const isNight = this.curMoodApplied === 'night';
    const hlIntensity = s.headlightsOn ? (isNight ? 2.8 : 1.7) : 0;
    this.materials.headlightGlass.emissiveIntensity = hlIntensity;
    this.materials.rallyLightGlass.emissiveIntensity = s.headlightsOn ? hlIntensity * 0.9 : 0;
    this.materials.taillightLens.emissiveIntensity = s.headlightsOn ? (isNight ? 1.15 : 0.55) : 0.08;
    this.materials.brakeEmissive.emissiveIntensity = s.headlightsOn ? 1.55 : 0.25;
    this.materials.domeLight.emissiveIntensity =
      s.frontLeftDoorOpen || s.frontRightDoorOpen || s.rearLeftDoorOpen || s.rearRightDoorOpen || s.tailgateOpen
        ? 2.2
        : 0.15;

    const spotPower = s.headlightsOn ? (isNight ? 42 : 18) : 0;
    this.pajero.headlightSpotLeft.intensity = spotPower;
    this.pajero.headlightSpotRight.intensity = spotPower;

    const roofIntensity = s.roofLightsOn ? (isNight ? 3.2 : 2.1) : 0;
    this.materials.roofLightGlass.emissiveIntensity = roofIntensity;

    // Beam cones visibility
    this.pajero.lightBeams.forEach((b, idx) => {
      const mat = b.material as THREE.MeshBasicMaterial;
      if (idx < 2) {
        mat.opacity = s.headlightsOn ? (isNight ? 0.16 : 0.05) : 0;
      } else {
        mat.opacity = s.roofLightsOn ? (isNight ? 0.14 : 0.045) : 0;
      }
    });

    // Hazards blinking amber
    if (s.hazardsOn) {
      this.hazardTimer += dt;
      const blink = Math.floor(this.hazardTimer * 2.1) % 2 === 0;
      this.materials.turnSignalAmber.emissiveIntensity = blink ? 2.4 : 0.05;
    } else {
      this.hazardTimer = 0;
      this.materials.turnSignalAmber.emissiveIntensity = 0;
    }

    // 8. Windshield Wipers (Front + Rear!)
    if (s.wipersOn) {
      this.wiperPhase += dt * 4.4;
      const sweep = (Math.sin(this.wiperPhase) * 0.5 + 0.5) * 1.15;
      this.pajero.wipersFront[0].rotation.z = -sweep;
      this.pajero.wipersFront[1].rotation.z = -sweep;
      this.pajero.wiperRear.rotation.z = Math.sin(this.wiperPhase * 0.85) * 0.65;
    } else {
      this.pajero.wipersFront[0].rotation.z = THREE.MathUtils.damp(this.pajero.wipersFront[0].rotation.z, 0, 6, dt);
      this.pajero.wipersFront[1].rotation.z = THREE.MathUtils.damp(this.pajero.wipersFront[1].rotation.z, 0, 6, dt);
      this.pajero.wiperRear.rotation.z = THREE.MathUtils.damp(this.pajero.wiperRear.rotation.z, 0, 6, dt);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.removeEventListener('start', this.handleControlStart);
    this.controls.dispose();

    this.env.dispose();
    this.pajero.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) m.geometry?.dispose();
    });
    this.exhaustParticles.forEach((p) => {
      p.mesh.geometry?.dispose();
      (p.mesh.material as THREE.Material).dispose();
    });
    this.materials.all.forEach((mat) => mat.dispose());
    this.textures.all.forEach((tex) => tex.dispose());
    if (this.scene.environment) this.scene.environment.dispose();
    this.pmremGenerator.dispose();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
