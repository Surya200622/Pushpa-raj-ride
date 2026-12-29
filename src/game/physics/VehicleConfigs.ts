import type { BikeCC } from '../types';

export type VehicleCategory = 'motorcycle' | 'scooter' | 'auto' | 'suv';

export interface WheelSpec {
  id: 'front' | 'rear' | 'frontLeft' | 'frontRight' | 'rearLeft' | 'rearRight';
  position: [number, number, number]; // local [x, y, z], -Z forward
  radius: number;
  restLength: number;
  maxTravel: number;
  spring: number;
  damper: number;
  driven: boolean;
  steered: boolean;
  brakeShare: number;
}

export interface VehiclePhysicsConfig {
  id: BikeCC;
  name: string;
  category: VehicleCategory;
  mass: number;
  chassisHalfExtents: [number, number, number];
  centerOfMassY: number;
  wheelBase: number;
  trackWidth: number;
  maxSpeedMs: number;
  maxReverseMs: number;
  maxSteerAngle: number;
  steerResponse: number;
  steerSpeedSens: number;
  maxLeanAngle: number; // bikes/scooters (rad)
  maxBodyRoll: number; // auto/suv (rad)
  rollStiffness: number;
  pitchDiveGain: number;
  pitchSquatGain: number;
  engine: {
    maxTorque: number;
    idleRPM: number;
    maxRPM: number;
    upshiftRPM: number;
    downshiftRPM: number;
  };
  transmission: {
    type: 'manual' | 'CVT' | 'automatic';
    gearRatios: number[];
    finalDrive: number;
    reverseRatio: number;
    efficiency: number;
  };
  brakes: {
    maxForce: number;
    absEnabled: boolean;
  };
  tire: {
    grip: number;
    longStiffness: number;
    latStiffness: number;
  };
  aeroDrag: number;
  wheels: WheelSpec[];
}

export const VEHICLE_PHYSICS_CONFIGS: Record<BikeCC, VehiclePhysicsConfig> = {
  100: {
    id: 100,
    name: 'Yamaha RX100',
    category: 'motorcycle',
    mass: 112,
    chassisHalfExtents: [0.34, 0.56, 0.96],
    centerOfMassY: -0.18,
    wheelBase: 1.38,
    trackWidth: 0.0,
    maxSpeedMs: 30,
    maxReverseMs: 2.2,
    maxSteerAngle: 0.48,
    steerResponse: 7.5,
    steerSpeedSens: 0.85,
    maxLeanAngle: 0.66,
    maxBodyRoll: 0.0,
    rollStiffness: 0,
    pitchDiveGain: 0.085,
    pitchSquatGain: 0.065,
    engine: { maxTorque: 16, idleRPM: 1300, maxRPM: 9200, upshiftRPM: 7800, downshiftRPM: 3600 },
    transmission: { type: 'manual', gearRatios: [3.2, 2.15, 1.52, 1.18, 0.96], finalDrive: 3.1, reverseRatio: 2.5, efficiency: 0.9 },
    brakes: { maxForce: 1150, absEnabled: false },
    tire: { grip: 1.12, longStiffness: 1800, latStiffness: 2400 },
    aeroDrag: 0.34,
    wheels: [
      { id: 'front', position: [0, 0.326, -0.71], radius: 0.326, restLength: 0.24, maxTravel: 0.14, spring: 13500, damper: 1550, driven: false, steered: true, brakeShare: 0.68 },
      { id: 'rear', position: [0, 0.326, 0.67], radius: 0.326, restLength: 0.22, maxTravel: 0.12, spring: 15500, damper: 1700, driven: true, steered: false, brakeShare: 0.32 },
    ],
  },
  125: {
    id: 125,
    name: 'City Scooter 125',
    category: 'scooter',
    mass: 118,
    chassisHalfExtents: [0.36, 0.54, 0.92],
    centerOfMassY: -0.24,
    wheelBase: 1.28,
    trackWidth: 0.0,
    maxSpeedMs: 24,
    maxReverseMs: 2.0,
    maxSteerAngle: 0.52,
    steerResponse: 8.5,
    steerSpeedSens: 0.95,
    maxLeanAngle: 0.54,
    maxBodyRoll: 0.0,
    rollStiffness: 0,
    pitchDiveGain: 0.072,
    pitchSquatGain: 0.045,
    engine: { maxTorque: 12.5, idleRPM: 1400, maxRPM: 7800, upshiftRPM: 6600, downshiftRPM: 3200 },
    transmission: { type: 'CVT', gearRatios: [2.6, 1.9, 1.35, 1.05], finalDrive: 3.3, reverseRatio: 2.4, efficiency: 0.86 },
    brakes: { maxForce: 1050, absEnabled: true },
    tire: { grip: 1.06, longStiffness: 1600, latStiffness: 2200 },
    aeroDrag: 0.38,
    wheels: [
      { id: 'front', position: [0, 0.255, -0.66], radius: 0.255, restLength: 0.2, maxTravel: 0.11, spring: 11500, damper: 1300, driven: false, steered: true, brakeShare: 0.6 },
      { id: 'rear', position: [0, 0.238, 0.62], radius: 0.238, restLength: 0.2, maxTravel: 0.11, spring: 13500, damper: 1450, driven: true, steered: false, brakeShare: 0.4 },
    ],
  },
  250: {
    id: 250,
    name: 'Street Fighter 250',
    category: 'motorcycle',
    mass: 158,
    chassisHalfExtents: [0.36, 0.58, 1.0],
    centerOfMassY: -0.16,
    wheelBase: 1.38,
    trackWidth: 0.0,
    maxSpeedMs: 36,
    maxReverseMs: 2.4,
    maxSteerAngle: 0.44,
    steerResponse: 7.8,
    steerSpeedSens: 0.78,
    maxLeanAngle: 0.74,
    maxBodyRoll: 0.0,
    rollStiffness: 0,
    pitchDiveGain: 0.09,
    pitchSquatGain: 0.075,
    engine: { maxTorque: 27, idleRPM: 1350, maxRPM: 9800, upshiftRPM: 8500, downshiftRPM: 4000 },
    transmission: { type: 'manual', gearRatios: [2.9, 2.0, 1.48, 1.18, 0.96, 0.84], finalDrive: 3.05, reverseRatio: 2.5, efficiency: 0.92 },
    brakes: { maxForce: 1750, absEnabled: true },
    tire: { grip: 1.18, longStiffness: 2300, latStiffness: 3000 },
    aeroDrag: 0.31,
    wheels: [
      { id: 'front', position: [0, 0.315, -0.71], radius: 0.315, restLength: 0.22, maxTravel: 0.13, spring: 17500, damper: 1950, driven: false, steered: true, brakeShare: 0.72 },
      { id: 'rear', position: [0, 0.318, 0.67], radius: 0.318, restLength: 0.22, maxTravel: 0.12, spring: 19500, damper: 2100, driven: true, steered: false, brakeShare: 0.28 },
    ],
  },
  350: {
    id: 350,
    name: 'Classic Cruiser 350',
    category: 'motorcycle',
    mass: 192,
    chassisHalfExtents: [0.39, 0.58, 1.08],
    centerOfMassY: -0.22,
    wheelBase: 1.44,
    trackWidth: 0.0,
    maxSpeedMs: 34,
    maxReverseMs: 2.4,
    maxSteerAngle: 0.45,
    steerResponse: 6.2,
    steerSpeedSens: 0.82,
    maxLeanAngle: 0.58,
    maxBodyRoll: 0.0,
    rollStiffness: 0,
    pitchDiveGain: 0.078,
    pitchSquatGain: 0.068,
    engine: { maxTorque: 34, idleRPM: 1050, maxRPM: 6800, upshiftRPM: 5800, downshiftRPM: 2400 },
    transmission: { type: 'manual', gearRatios: [3.0, 2.02, 1.45, 1.15, 0.94], finalDrive: 2.85, reverseRatio: 2.6, efficiency: 0.9 },
    brakes: { maxForce: 1900, absEnabled: true },
    tire: { grip: 1.1, longStiffness: 2400, latStiffness: 3100 },
    aeroDrag: 0.35,
    wheels: [
      { id: 'front', position: [0, 0.336, -0.74], radius: 0.336, restLength: 0.26, maxTravel: 0.15, spring: 18500, damper: 2100, driven: false, steered: true, brakeShare: 0.65 },
      { id: 'rear', position: [0, 0.322, 0.7], radius: 0.322, restLength: 0.24, maxTravel: 0.14, spring: 21000, damper: 2300, driven: true, steered: false, brakeShare: 0.35 },
    ],
  },
  500: {
    id: 500,
    name: 'Bullet Thumper 500',
    category: 'motorcycle',
    mass: 205,
    chassisHalfExtents: [0.4, 0.6, 1.1],
    centerOfMassY: -0.22,
    wheelBase: 1.45,
    trackWidth: 0.0,
    maxSpeedMs: 38,
    maxReverseMs: 2.5,
    maxSteerAngle: 0.44,
    steerResponse: 6.0,
    steerSpeedSens: 0.8,
    maxLeanAngle: 0.6,
    maxBodyRoll: 0.0,
    rollStiffness: 0,
    pitchDiveGain: 0.08,
    pitchSquatGain: 0.072,
    engine: { maxTorque: 48, idleRPM: 950, maxRPM: 6200, upshiftRPM: 5300, downshiftRPM: 2200 },
    transmission: { type: 'manual', gearRatios: [2.95, 1.98, 1.42, 1.12, 0.92], finalDrive: 2.75, reverseRatio: 2.6, efficiency: 0.91 },
    brakes: { maxForce: 2150, absEnabled: true },
    tire: { grip: 1.12, longStiffness: 2600, latStiffness: 3300 },
    aeroDrag: 0.36,
    wheels: [
      { id: 'front', position: [0, 0.345, -0.75], radius: 0.345, restLength: 0.27, maxTravel: 0.15, spring: 19500, damper: 2250, driven: false, steered: true, brakeShare: 0.66 },
      { id: 'rear', position: [0, 0.335, 0.7], radius: 0.335, restLength: 0.24, maxTravel: 0.14, spring: 22000, damper: 2450, driven: true, steered: false, brakeShare: 0.34 },
    ],
  },
  auto: {
    id: 'auto',
    name: 'Pushpa 2 Auto-Rickshaw',
    category: 'auto',
    mass: 390,
    chassisHalfExtents: [0.68, 0.78, 1.28],
    centerOfMassY: -0.14, // Higher CoM -> authentic 3-wheel cornering body roll!
    wheelBase: 1.96,
    trackWidth: 1.12,
    maxSpeedMs: 22.5,
    maxReverseMs: 5.2,
    maxSteerAngle: 0.56,
    steerResponse: 6.4,
    steerSpeedSens: 1.05,
    maxLeanAngle: 0.0,
    maxBodyRoll: 0.24, // Authentic tippy 3-wheeler roll under sharp bends!
    rollStiffness: 0.85,
    pitchDiveGain: 0.068,
    pitchSquatGain: 0.055,
    engine: { maxTorque: 26, idleRPM: 1100, maxRPM: 5800, upshiftRPM: 4900, downshiftRPM: 2100 },
    transmission: { type: 'manual', gearRatios: [3.8, 2.35, 1.5, 1.0], finalDrive: 4.1, reverseRatio: 3.4, efficiency: 0.86 },
    brakes: { maxForce: 3200, absEnabled: false },
    tire: { grip: 0.98, longStiffness: 4200, latStiffness: 5100 },
    aeroDrag: 0.58,
    wheels: [
      { id: 'front', position: [0, 0.24, -1.04], radius: 0.24, restLength: 0.24, maxTravel: 0.14, spring: 17500, damper: 2100, driven: false, steered: true, brakeShare: 0.34 },
      { id: 'rearLeft', position: [-0.56, 0.24, 0.86], radius: 0.24, restLength: 0.24, maxTravel: 0.14, spring: 21500, damper: 2400, driven: true, steered: false, brakeShare: 0.33 },
      { id: 'rearRight', position: [0.56, 0.24, 0.86], radius: 0.24, restLength: 0.24, maxTravel: 0.14, spring: 21500, damper: 2400, driven: true, steered: false, brakeShare: 0.33 },
    ],
  },
  pajero: {
    id: 'pajero',
    name: 'Pushpa 2 Pajero SUV',
    category: 'suv',
    mass: 1920,
    chassisHalfExtents: [0.96, 0.86, 2.24],
    centerOfMassY: -0.34,
    wheelBase: 2.74,
    trackWidth: 1.58,
    maxSpeedMs: 40,
    maxReverseMs: 9.5,
    maxSteerAngle: 0.54,
    steerResponse: 5.5,
    steerSpeedSens: 0.65,
    maxLeanAngle: 0.0,
    maxBodyRoll: 0.13,
    rollStiffness: 1.25,
    pitchDiveGain: 0.055,
    pitchSquatGain: 0.048,
    engine: { maxTorque: 360, idleRPM: 820, maxRPM: 5600, upshiftRPM: 4700, downshiftRPM: 1950 },
    transmission: { type: 'automatic', gearRatios: [3.9, 2.35, 1.52, 1.05, 0.82], finalDrive: 3.9, reverseRatio: 3.4, efficiency: 0.88 },
    brakes: { maxForce: 19500, absEnabled: true },
    tire: { grip: 1.06, longStiffness: 14500, latStiffness: 16200 },
    aeroDrag: 0.44,
    wheels: [
      { id: 'frontLeft', position: [-0.79, 0.38, -1.38], radius: 0.38, restLength: 0.32, maxTravel: 0.18, spring: 36000, damper: 4100, driven: true, steered: true, brakeShare: 0.32 },
      { id: 'frontRight', position: [0.79, 0.38, -1.38], radius: 0.38, restLength: 0.32, maxTravel: 0.18, spring: 36000, damper: 4100, driven: true, steered: true, brakeShare: 0.32 },
      { id: 'rearLeft', position: [-0.79, 0.38, 1.36], radius: 0.38, restLength: 0.34, maxTravel: 0.18, spring: 34000, damper: 3850, driven: true, steered: false, brakeShare: 0.18 },
      { id: 'rearRight', position: [0.79, 0.38, 1.36], radius: 0.38, restLength: 0.34, maxTravel: 0.18, spring: 34000, damper: 3850, driven: true, steered: false, brakeShare: 0.18 },
    ],
  },
};
