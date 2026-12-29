export type SurfaceType =
  | 'asphalt'
  | 'wetAsphalt'
  | 'concrete'
  | 'ghatAsphalt'
  | 'sand'
  | 'grass'
  | 'gravel';

export interface SurfaceProps {
  grip: number;
  rollingResistance: number;
  label: string;
}

export const SURFACE_TABLE: Record<SurfaceType, SurfaceProps> = {
  asphalt: { grip: 1.0, rollingResistance: 0.015, label: 'Asphalt' },
  concrete: { grip: 0.96, rollingResistance: 0.018, label: 'Concrete' },
  ghatAsphalt: { grip: 0.92, rollingResistance: 0.019, label: 'Mountain Ghat' },
  wetAsphalt: { grip: 0.68, rollingResistance: 0.022, label: 'Wet Asphalt' },
  gravel: { grip: 0.62, rollingResistance: 0.045, label: 'Gravel' },
  grass: { grip: 0.52, rollingResistance: 0.068, label: 'Grass / Slope' },
  sand: { grip: 0.38, rollingResistance: 0.11, label: 'Beach Sand' },
};

/** Simplified friction-circle clamp preventing impossible combined braking + cornering forces */
export function clampTireForces(
  longitudinal: number,
  lateral: number,
  maxForce: number,
): { longitudinal: number; lateral: number } {
  const mag = Math.hypot(longitudinal, lateral);
  if (mag <= maxForce || mag < 1e-5) {
    return { longitudinal, lateral };
  }
  const scale = maxForce / mag;
  return {
    longitudinal: longitudinal * scale,
    lateral: lateral * scale,
  };
}

/** Realistic mid-range-peaked Indian engine torque curve */
export function computeEngineTorque(
  rpm: number,
  throttle: number,
  idleRPM: number,
  maxRPM: number,
  maxTorque: number,
): number {
  const n = Math.max(0, Math.min(1, (rpm - idleRPM) / Math.max(100, maxRPM - idleRPM)));
  const curve = 0.62 + 0.38 * Math.sin(n * Math.PI);
  return maxTorque * curve * Math.max(0, Math.min(1, throttle));
}
