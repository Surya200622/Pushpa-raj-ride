export type CameraPreset =
  | 'hero'
  | 'front'
  | 'left'
  | 'rear'
  | 'right'
  | 'interior'
  | 'engine';

export type LightingMood = 'studio' | 'sunset' | 'night';

export type DriveMode = 'parked' | 'idle' | 'drive';

export interface PajeroRigState {
  frontLeftDoorOpen: boolean;
  frontRightDoorOpen: boolean;
  rearLeftDoorOpen: boolean;
  rearRightDoorOpen: boolean;
  hoodOpen: boolean;
  tailgateOpen: boolean;
  windowsDown: boolean;
  headlightsOn: boolean;
  roofLightsOn: boolean;
  hazardsOn: boolean;
  wipersOn: boolean;
  steeringAngle: number; // -1 (left) to +1 (right)
  suspensionLift: number; // 0 (stock) to 1 (lifted)
  driveMode: DriveMode;
  driveSpeed: number; // 0 to 1
  autoRotate: boolean;
  lightingMood: LightingMood;
  cameraPreset: CameraPreset;
  turnaroundMode: boolean; // smooth continuous showcase
  explodedAmount: number; // 0 to 1 subtle assembly view
}

export const INITIAL_RIG_STATE: PajeroRigState = {
  frontLeftDoorOpen: false,
  frontRightDoorOpen: false,
  rearLeftDoorOpen: false,
  rearRightDoorOpen: false,
  hoodOpen: false,
  tailgateOpen: false,
  windowsDown: false,
  headlightsOn: true,
  roofLightsOn: false,
  hazardsOn: false,
  wipersOn: false,
  steeringAngle: 0,
  suspensionLift: 0,
  driveMode: 'idle',
  driveSpeed: 0.45,
  autoRotate: false,
  lightingMood: 'studio',
  cameraPreset: 'hero',
  turnaroundMode: false,
  explodedAmount: 0,
};
