import * as THREE from 'three';
import { clampTireForces, computeEngineTorque, SURFACE_TABLE, type SurfaceType } from './TireModel';
import { VEHICLE_PHYSICS_CONFIGS, type VehiclePhysicsConfig, type WheelSpec } from './VehicleConfigs';
import type { BikeCC } from '../types';

export interface WheelRuntimeState {
  spec: WheelSpec;
  compression: number; // meters (+ = compressed upward)
  prevLength: number;
  spinAngle: number; // rad
  angularVel: number; // rad/s
  steerAngle: number; // rad
  slipRatio: number;
  grounded: boolean;
  contactY: number;
}

export interface BoundWheelVisual {
  wheelIdx: number;
  obj: THREE.Object3D;
  basePosY: number;
  baseRot: THREE.Euler;
  axis: 'x' | 'y' | 'z';
  spinSign: number;
  isSteered: boolean;
  isFrontFork?: boolean;
}

export interface VehicleTelemetry {
  speedKmh: number;
  forwardSpeed: number;
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..6
  steerAngle: number;
  leanAngle: number;
  rollAngle: number;
  pitchAngle: number;
  slipRatio: number;
  surface: SurfaceType;
  wheelCompressions: number[];
  wheelSpinAngle: number;
}

export interface GroundSamplerResult {
  y: number;
  nx: number;
  ny: number;
  nz: number;
  surface: SurfaceType;
}

/**
 * Modular Realistic Indian Vehicle Physics Rig (Car/SUV, Motorcycle, Scooter, 3-Wheel Auto).
 * Features:
 *  - Fixed-step multi-ray suspension spring-damper solver (2/3/4 wheels)
 *  - Real engine torque curve, gearbox/CVT shifting, differential, hill-climb torque
 *  - Surface-dependent grip & friction-circle tire clamp
 *  - Motorcycle/scooter dynamic lean atan(v^2 * kappa / g) & balance assist
 *  - Auto-rickshaw narrow-track high-CoM body roll & rollover limiting
 *  - True wheel visual synchronization (spin, steer, vertical suspension travel)
 */
export class VehiclePhysicsRig {
  public config: VehiclePhysicsConfig;
  public wheels: WheelRuntimeState[] = [];
  public speed = 0; // signed forward speed (m/s)
  public lateralVel = 0; // m/s drift/slip sideways
  public verticalVel = 0; // m/s
  public heading = Math.PI;
  public steerInputSmoothed = 0;
  public steerAngle = 0;
  public leanAngle = 0;
  public rollAngle = 0;
  public pitchAngle = 0;
  public bodyBounceY = 0;
  public bodyBounceVel = 0;
  public rpm = 1200;
  public gear = 1;
  public shiftCooldown = 0;
  public slipRatio = 0;
  public currentSurface: SurfaceType = 'asphalt';
  private boundVisuals: BoundWheelVisual[] = [];
  private steerPivots: Array<{ obj: THREE.Object3D; baseRotY: number; gain: number }> = [];
  private forkPivot: THREE.Object3D | null = null;
  private forkBaseRotY = 0;
  private _lastGlbRoot: THREE.Object3D | null = null;
  private _lastGlbChildCount = 0;

  constructor(cc: BikeCC) {
    this.config = VEHICLE_PHYSICS_CONFIGS[cc];
    this.resetForVehicle(cc);
  }

  public resetForVehicle(cc: BikeCC): void {
    this.config = VEHICLE_PHYSICS_CONFIGS[cc];
    this.wheels = this.config.wheels.map((spec) => ({
      spec,
      compression: 0,
      prevLength: spec.restLength,
      spinAngle: 0,
      angularVel: 0,
      steerAngle: 0,
      slipRatio: 0,
      grounded: true,
      contactY: 0,
    }));
    this.rpm = this.config.engine.idleRPM;
    this.gear = 1;
    this.shiftCooldown = 0;
    this.leanAngle = 0;
    this.rollAngle = 0;
    this.pitchAngle = 0;
    this.bodyBounceY = 0;
    this.bodyBounceVel = 0;
    this.lateralVel = 0;
    this.verticalVel = 0;
    this.boundVisuals = [];
    this.forkPivot = null;
    this._lastGlbRoot = null;
    this._lastGlbChildCount = 0;
  }

  /**
   * Automatically discovers and binds real wheel & steering fork nodes inside the player's 3D model
   * (works for RX100, Scooter 125, Street 250, Cruiser 350, Bullet 500, AND async-loaded Auto/Pajero GLBs!).
   */
  public bindVisualModel(modelRoot: THREE.Object3D): void {
    this.boundVisuals = [];
    this.steerPivots = [];
    this.forkPivot = null;
    this._lastGlbRoot = modelRoot;

    // 1. Named procedural bike/scooter wheels ('frontWheel', 'rearWheel')
    const fw = modelRoot.getObjectByName('frontWheel');
    const rw = modelRoot.getObjectByName('rearWheel');
    if (fw) {
      this.boundVisuals.push({
        wheelIdx: 0,
        obj: fw,
        basePosY: fw.position.y,
        baseRot: fw.rotation.clone(),
        axis: 'x',
        spinSign: -1, // rotating forward along -Z rolls top forward (-X Euler)
        isSteered: true,
      });
    }
    if (rw) {
      this.boundVisuals.push({
        wheelIdx: Math.min(1, this.wheels.length - 1),
        obj: rw,
        basePosY: rw.position.y,
        baseRot: rw.rotation.clone(),
        axis: 'x',
        spinSign: -1,
        isSteered: false,
      });
    }

    // 2. Also scan GLB slots (Pushpa Auto / Pushpa Pajero) for any wheel/tire/tyre/rim nodes!
    const glbMatches: THREE.Object3D[] = [];
    if (this.boundVisuals.length === 0) {
      modelRoot.traverse((obj) => {
        const nm = obj.name.toLowerCase();
        if (
          nm.includes('wheel') ||
          nm.includes('tyre') ||
          nm.includes('tire') ||
          nm.includes('rim') ||
          nm.includes('spinwheel')
        ) {
          // Skip parent duplicates if a child matches inside
          if (obj.parent && glbMatches.includes(obj.parent)) return;
          if ((obj as THREE.Mesh).isMesh || obj.children.length > 0) {
            glbMatches.push(obj);
          }
        }
      });

      const localPos = new THREE.Vector3();
      const box = new THREE.Box3();
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();

      for (const m of glbMatches) {
        box.setFromObject(m);
        if (box.isEmpty()) continue;
        box.getSize(size);
        box.getCenter(center);
        modelRoot.worldToLocal(center);
        // Ignore body parts mistakenly named 'wheelarch' or oversized panels
        if (Math.max(size.x, size.y, size.z) > 1.35 || Math.max(size.x, size.y, size.z) < 0.16) continue;
        localPos.copy(center);
        const isFront = localPos.z < 0;
        const wIdx =
          this.wheels.length === 3
            ? isFront ? 0 : localPos.x < 0 ? 1 : 2
            : this.wheels.length === 4
            ? isFront ? (localPos.x < 0 ? 0 : 1) : (localPos.x < 0 ? 2 : 3)
            : isFront ? 0 : 1;

        this.boundVisuals.push({
          wheelIdx: Math.min(wIdx, this.wheels.length - 1),
          obj: m,
          basePosY: m.position.y,
          baseRot: m.rotation.clone(),
          axis: 'x',
          spinSign: typeof m.userData.spinSign === 'number' ? m.userData.spinSign : -1,
          isSteered: m.userData.skipAutoSteer ? false : isFront,
        });
      }
    }

    // Track child count of async GLB slots so we automatically re-bind when GLB finishes streaming!
    const slot =
      modelRoot.getObjectByName('pushpaAutoGlbSlot') ||
      modelRoot.getObjectByName('pushpaPajeroGlbSlot');
    this._lastGlbChildCount = slot ? slot.children.length : -1;

    // Collect tagged steering pivots (e.g. FrontSteering, SteeringHandle in indian_auto_rickshaw_lod0.glb)
    modelRoot.traverse((obj) => {
      if (obj.userData?.isSteerPivot) {
        this.steerPivots.push({
          obj,
          baseRotY: obj.rotation.y,
          gain: obj.name === 'SteeringHandle' ? 0.65 : 0.9,
        });
      }
    });

    // Optional fork / steering group for realistic handlebar turning
    const fk = modelRoot.getObjectByName('frontFork') || modelRoot.getObjectByName('SteeringWheel');
    if (fk) {
      this.forkPivot = fk;
      this.forkBaseRotY = fk.rotation.y;
    }
  }

  /**
   * Advances vehicle physics by a fixed step dt (typically 1/60s).
   * Returns displacement delta in world space (dx, dz), target ground height, and slope pitch/roll!
   */
  public step(
    dt: number,
    throttleInput: number,
    brakeInput: number,
    steerInput: number,
    px: number,
    py: number,
    pz: number,
    isRaining: boolean,
    sampleGround: (x: number, z: number, curY: number) => GroundSamplerResult,
  ): {
    dx: number;
    dz: number;
    targetY: number;
    slopePitch: number;
    slopeRoll: number;
    accelMs2: number;
    blockedSurface: SurfaceType;
  } {
    const cfg = this.config;
    const prevSpeed = this.speed;

    // Check surface grip at center + front/rear wheels
    const gCenter = sampleGround(px, pz, py);
    const effectiveSurface: SurfaceType =
      isRaining && (gCenter.surface === 'asphalt' || gCenter.surface === 'ghatAsphalt' || gCenter.surface === 'concrete')
        ? 'wetAsphalt'
        : gCenter.surface;
    this.currentSurface = effectiveSurface;
    const surf = SURFACE_TABLE[effectiveSurface];
    const maxGrip = cfg.tire.grip * surf.grip;

    // 1. Speed-sensitive steering smoothing (NO snappy teleport steering!)
    this.steerInputSmoothed += (steerInput - this.steerInputSmoothed) * Math.min(1, cfg.steerResponse * dt);
    const speedKmh = Math.abs(this.speed) * 3.6;
    const speedFactor = 1 / (1 + (speedKmh * cfg.steerSpeedSens) / 100);
    this.steerAngle = this.steerInputSmoothed * cfg.maxSteerAngle * speedFactor;

    // 2. Sample independent wheel contact rays (2 / 3 / 4 wheels!)
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    let frontY = gCenter.y;
    let rearY = gCenter.y;
    let leftY = gCenter.y;
    let rightY = gCenter.y;
    let avgSuspForce = 0;

    for (const w of this.wheels) {
      w.steerAngle = w.spec.steered ? this.steerAngle : 0;
      // Rotate local wheel mount [x, y, z] (-Z forward) by world heading (+PI convention!)
      const wx = px + rightX * w.spec.position[0] - fwdX * w.spec.position[2];
      const wz = pz + rightZ * w.spec.position[0] - fwdZ * w.spec.position[2];
      const gw = sampleGround(wx, wz, py);
      w.contactY = gw.y;

      const diffY = gw.y - py;
      // Compute realistic spring-damper compression from elevation change + road micro-bump + acceleration!
      const roadBump = Math.abs(this.speed) > 1.2
        ? Math.sin((px * 0.45 + pz * 0.45) * 1.1) * (effectiveSurface === 'grass' || effectiveSurface === 'sand' ? 0.045 : 0.008)
        : 0;
      const targetLen = THREE.MathUtils.clamp(
        w.spec.restLength - diffY * 0.45 - roadBump,
        w.spec.restLength - w.spec.maxTravel,
        w.spec.restLength + w.spec.maxTravel,
      );
      w.compression = w.spec.restLength - targetLen;
      const compVel = (w.prevLength - targetLen) / Math.max(dt, 1e-4);
      w.prevLength = targetLen;
      w.grounded = diffY > -1.2;

      const fSpring = Math.max(0, w.spec.spring * w.compression + w.spec.damper * compVel);
      avgSuspForce += fSpring;

      if (w.spec.position[2] < 0) frontY = gw.y;
      else rearY = gw.y;
      if (w.spec.position[0] < 0) leftY = gw.y;
      else if (w.spec.position[0] > 0) rightY = gw.y;
    }

    // 3. Real engine RPM, torque curve & automatic/CVT/manual gearbox!
    if (this.shiftCooldown > 0) this.shiftCooldown -= dt;
    const avgRadius = cfg.wheels[0].radius;
    const wheelRpm = (Math.abs(this.speed) / (2 * Math.PI * avgRadius)) * 60;
    const curRatio =
      this.gear < 0
        ? cfg.transmission.reverseRatio
        : cfg.transmission.gearRatios[Math.max(0, Math.min(cfg.transmission.gearRatios.length - 1, this.gear - 1))];

    const targetRpm = Math.max(
      cfg.engine.idleRPM + throttleInput * (cfg.engine.idleRPM * 0.9),
      wheelRpm * curRatio * cfg.transmission.finalDrive,
    );
    this.rpm += (THREE.MathUtils.clamp(targetRpm, cfg.engine.idleRPM, cfg.engine.maxRPM) - this.rpm) * Math.min(1, dt * 8.5);

    if (this.speed >= -0.2 && this.shiftCooldown <= 0) {
      if (cfg.transmission.type === 'CVT') {
        this.gear = this.speed > 0.3 ? 1 : 0;
      } else {
        if (this.gear === 0 && throttleInput > 0.05) this.gear = 1;
        if (this.rpm > cfg.engine.upshiftRPM && this.gear < cfg.transmission.gearRatios.length) {
          this.gear++;
          this.shiftCooldown = 0.24;
        } else if (this.rpm < cfg.engine.downshiftRPM && this.gear > 1) {
          this.gear--;
          this.shiftCooldown = 0.2;
        }
      }
    }

    // 4. Longitudinal drive, braking (with optional ABS), slope gravity & drag forces!
    const slopeSin = THREE.MathUtils.clamp((frontY - rearY) / Math.max(0.6, cfg.wheelBase), -0.45, 0.45);
    const slopeGravity = -9.81 * slopeSin; // pulls back when climbing up, helps descend!

    let driveForce = 0;
    if (this.shiftCooldown <= 0.04 && throttleInput > 0) {
      const eTq = computeEngineTorque(this.rpm, throttleInput, cfg.engine.idleRPM, cfg.engine.maxRPM, cfg.engine.maxTorque);
      const gearTq = eTq * curRatio * cfg.transmission.finalDrive * cfg.transmission.efficiency;
      driveForce = (gearTq / avgRadius) * (cfg.category === 'suv' ? 1.45 : cfg.category === 'auto' ? 1.6 : 1.35);
      // Reverse recovery if braking while stopped
      if (this.gear < 0) this.gear = 1;
    }

    let brakeForce = 0;
    if (brakeInput > 0) {
      if (this.speed > 0.4) {
        const absPulse = cfg.brakes.absEnabled ? 0.88 + 0.12 * Math.sin(performance.now() * 0.08) : 1.0;
        brakeForce = -cfg.brakes.maxForce * brakeInput * absPulse;
      } else {
        // Reverse from standstill!
        this.gear = -1;
        driveForce = -cfg.mass * (cfg.category === 'suv' ? 5.8 : cfg.category === 'auto' ? 4.2 : 2.6) * brakeInput;
      }
    }

    const dragForce = -cfg.aeroDrag * this.speed * Math.abs(this.speed) * (cfg.category === 'suv' ? 1.6 : 0.7);
    const rollingForce = -surf.rollingResistance * cfg.mass * 9.81 * Math.sign(this.speed) * Math.min(1, Math.abs(this.speed) / 0.5);
    const engineBrake = throttleInput === 0 && brakeInput === 0 ? -cfg.mass * 1.45 * Math.sign(this.speed) * Math.min(1, Math.abs(this.speed) / 0.6) : 0;

    // 5. Friction-circle clamp between longitudinal & lateral cornering forces!
    const turnRadius = Math.abs(this.steerAngle) > 0.01 ? cfg.wheelBase / Math.tan(Math.abs(this.steerAngle)) : 9999;
    const latAccelReq = (this.speed * this.speed) / Math.max(2.5, turnRadius);
    const maxTireForce = cfg.mass * 9.81 * maxGrip;
    const clamped = clampTireForces(
      driveForce + brakeForce,
      latAccelReq * cfg.mass * Math.sign(this.steerAngle),
      maxTireForce,
    );

    const netAccel = clamped.longitudinal / cfg.mass + (dragForce + rollingForce + engineBrake) / cfg.mass + slopeGravity;
    this.speed += netAccel * dt;
    this.speed = THREE.MathUtils.clamp(this.speed, -cfg.maxReverseMs, cfg.maxSpeedMs);
    if (throttleInput === 0 && brakeInput === 0 && Math.abs(this.speed) < 0.14 && Math.abs(slopeSin) < 0.04) {
      this.speed = 0;
    }

    const accelMs2 = (this.speed - prevSpeed) / Math.max(dt, 1e-4);

    // Real slip ratio calculation (for subtle wheelspin + audio/HUD feedback)
    const desiredSlip =
      throttleInput > 0.7 && Math.abs(this.speed) < 8
        ? 0.22 * throttleInput
        : brakeInput > 0.7 && Math.abs(this.speed) > 4 && !cfg.brakes.absEnabled
        ? -0.35
        : 0;
    this.slipRatio += (desiredSlip - this.slipRatio) * Math.min(1, dt * 10);

    // 6. Real Ackermann / Bicycle yaw rate driven by wheelbase & steering angle (with gentle rear slip on wet/sand!)
    const yawRate =
      Math.abs(this.speed) > 0.12
        ? (this.speed / Math.max(1.2, cfg.wheelBase)) * Math.tan(this.steerAngle) * (cfg.category === 'motorcycle' ? 1.08 : 0.96)
        : 0;
    this.heading += yawRate * dt;

    const newFwdX = Math.sin(this.heading);
    const newFwdZ = Math.cos(this.heading);
    // Subtle authentic lateral drift on wet asphalt / sand / sharp high-speed auto bends
    const slipGripLoss = Math.max(0, (latAccelReq - 9.81 * maxGrip * 0.72)) * Math.sign(this.steerAngle);
    this.lateralVel += (slipGripLoss * 0.14 - this.lateralVel * 4.5) * dt;
    const dx = (newFwdX * this.speed + Math.cos(this.heading) * this.lateralVel) * dt;
    const dz = (newFwdZ * this.speed - Math.sin(this.heading) * this.lateralVel) * dt;

    // 7. Dynamic Motorcycle Lean vs Auto/SUV Body Roll + Fork Dive / Squat + Vertical Body Bounce!
    const latAccel = this.speed * yawRate;
    if (cfg.category === 'motorcycle' || cfg.category === 'scooter') {
      // Exact physics lean formula: atan(v^2 * curvature / g) = atan(latAccel / 9.81)!
      const balanceFactor = Math.min(1, Math.abs(this.speed) / 3.5);
      const rawLean = Math.atan(latAccel / 9.81) * balanceFactor;
      const targetLean = THREE.MathUtils.clamp(rawLean, -cfg.maxLeanAngle, cfg.maxLeanAngle);
      this.leanAngle += (targetLean - this.leanAngle) * Math.min(1, dt * 8.5);
      this.rollAngle = 0;
    } else {
      // Authentic Auto-Rickshaw (tippy narrow track!) & Pajero SUV cornering body roll!
      const rawRoll = -(latAccel / 9.81) * (cfg.category === 'auto' ? 0.36 : 0.16);
      const targetRoll = THREE.MathUtils.clamp(rawRoll, -cfg.maxBodyRoll, cfg.maxBodyRoll);
      this.rollAngle += (targetRoll - this.rollAngle) * Math.min(1, dt * (cfg.category === 'auto' ? 7.0 : 5.8));
      this.leanAngle = 0;
    }

    // Brake nose-dive & acceleration rear-squat!
    const targetPitch =
      brakeInput > 0 && this.speed > 1.2
        ? cfg.pitchDiveGain * Math.min(1, Math.abs(accelMs2) / 10 + 0.35)
        : throttleInput > 0
        ? -cfg.pitchSquatGain * Math.min(1, Math.abs(accelMs2) / 8 + 0.25)
        : 0;
    this.pitchAngle += (targetPitch - this.pitchAngle) * Math.min(1, dt * 9.5);

    // Subtle chassis vertical spring-damper bounce (clamped >= 0 so tires NEVER sink below asphalt!)
    const targetBounce = THREE.MathUtils.clamp((avgSuspForce / Math.max(1, cfg.wheels.length)) / 180000, 0.0, 0.075);
    const bounceForce = (targetBounce - this.bodyBounceY) * 90 - this.bodyBounceVel * 11;
    this.bodyBounceVel += bounceForce * dt;
    this.bodyBounceY = Math.max(0, this.bodyBounceY + this.bodyBounceVel * dt);

    // 8. Spin EVERY wheel accurately from linear ground speed + slip ratio!
    for (const w of this.wheels) {
      const slipBoost = w.spec.driven ? 1 + this.slipRatio * 0.45 : brakeInput > 0.6 ? Math.max(0.25, 1 + this.slipRatio) : 1;
      w.angularVel = (this.speed / w.spec.radius) * slipBoost;
      w.spinAngle += w.angularVel * dt;
    }

    // Terrain/road slope pitch & cross-slope roll matching Marudhamalai & Ooty inclines!
    const slopePitch = Math.atan2(frontY - rearY, Math.max(0.6, cfg.wheelBase));
    const slopeRoll =
      cfg.trackWidth > 0.2
        ? Math.atan2(rightY - leftY, cfg.trackWidth)
        : 0;

    return {
      dx,
      dz,
      targetY: gCenter.y,
      slopePitch: THREE.MathUtils.clamp(slopePitch, -0.36, 0.36),
      slopeRoll: THREE.MathUtils.clamp(slopeRoll, -0.22, 0.22),
      accelMs2,
      blockedSurface: effectiveSurface,
    };
  }

  /** Synchronizes real 3D wheel spinning, front steering angle, fork yaw, and suspension travel! */
  public syncVisualWheels(modelRoot: THREE.Object3D): void {
    // Re-bind automatically if an async GLB (Auto / Pajero) just finished attaching!
    const slot =
      modelRoot.getObjectByName('pushpaAutoGlbSlot') ||
      modelRoot.getObjectByName('pushpaPajeroGlbSlot');
    const curCount = slot ? slot.children.length : -1;
    if (modelRoot !== this._lastGlbRoot || curCount !== this._lastGlbChildCount) {
      this.bindVisualModel(modelRoot);
    }

    for (const bw of this.boundVisuals) {
      const w = this.wheels[bw.wheelIdx];
      if (!w) continue;
      // Vertical suspension compression/rebound
      bw.obj.position.y = bw.basePosY + THREE.MathUtils.clamp(w.compression * 0.65, -0.09, 0.11);
      // Spin around wheel axle + front steering angle!
      bw.obj.rotation.order = 'YXZ';
      bw.obj.rotation.y = bw.baseRot.y + (bw.isSteered ? w.steerAngle * 0.92 : 0);
      bw.obj.rotation.x = bw.baseRot.x + w.spinAngle * bw.spinSign;
      bw.obj.rotation.z = bw.baseRot.z;
    }

    if (this.forkPivot) {
      this.forkPivot.rotation.y = this.forkBaseRotY + this.steerAngle * 0.85;
    }
    for (const sp of this.steerPivots) {
      sp.obj.rotation.y = sp.baseRotY + this.steerAngle * sp.gain;
    }
  }

  public getTelemetry(): VehicleTelemetry {
    return {
      speedKmh: Math.round(Math.abs(this.speed) * 3.6),
      forwardSpeed: this.speed,
      rpm: Math.round(this.rpm),
      gear: this.gear,
      steerAngle: this.steerAngle,
      leanAngle: this.leanAngle,
      rollAngle: this.rollAngle,
      pitchAngle: this.pitchAngle,
      slipRatio: this.slipRatio,
      surface: this.currentSurface,
      wheelCompressions: this.wheels.map((w) => Math.round(w.compression * 1000) / 1000),
      wheelSpinAngle: this.wheels[0]?.spinAngle ?? 0,
    };
  }
}
