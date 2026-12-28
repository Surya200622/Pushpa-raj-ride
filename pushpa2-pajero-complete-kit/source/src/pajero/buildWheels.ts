import * as THREE from 'three';
import { PajeroMaterials } from './materials';

export const WHEEL_RADIUS = 0.41;
export const WHEEL_WIDTH = 0.275;

export interface WheelAssembly {
  knuckle: THREE.Group;
  spinGroup: THREE.Group;
  caliper: THREE.Mesh;
}

export interface ChassisWheelsRig {
  group: THREE.Group;
  frontLeft: WheelAssembly;
  frontRight: WheelAssembly;
  rearLeft: WheelAssembly;
  rearRight: WheelAssembly;
  all: WheelAssembly[];
}

/**
 * Builds one authentic 2nd-gen Pajero 5-spoke gunmetal alloy wheel
 * wrapped in a chunky all-terrain tire, plus ventilated brake disc & red caliper.
 */
export function buildSingleWheel(mats: PajeroMaterials, isLeftSide: boolean): WheelAssembly {
  const knuckle = new THREE.Group();
  const spinGroup = new THREE.Group();
  knuckle.add(spinGroup);

  const sideSign = isLeftSide ? 1 : -1;

  // Tire tread outer carcass (cylinder with open ends + curved Lathe shoulder!)
  const tireProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.245, -WHEEL_WIDTH * 0.46),
    new THREE.Vector2(0.30, -WHEEL_WIDTH * 0.51),
    new THREE.Vector2(0.375, -WHEEL_WIDTH * 0.50),
    new THREE.Vector2(WHEEL_RADIUS, -WHEEL_WIDTH * 0.42),
    new THREE.Vector2(WHEEL_RADIUS + 0.008, 0),
    new THREE.Vector2(WHEEL_RADIUS, WHEEL_WIDTH * 0.42),
    new THREE.Vector2(0.375, WHEEL_WIDTH * 0.50),
    new THREE.Vector2(0.30, WHEEL_WIDTH * 0.51),
    new THREE.Vector2(0.245, WHEEL_WIDTH * 0.46),
  ];
  const tireGeo = new THREE.LatheGeometry(tireProfile, 44);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, mats.tireRubber);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  spinGroup.add(tireMesh);

  // Sidewall branding rings (outer & inner)
  const sideGeo = new THREE.RingGeometry(0.248, 0.398, 40);
  const outerWall = new THREE.Mesh(sideGeo, mats.tireSidewall);
  outerWall.rotation.y = sideSign * (Math.PI / 2);
  outerWall.position.x = sideSign * (WHEEL_WIDTH * 0.485);
  spinGroup.add(outerWall);

  const innerWall = new THREE.Mesh(sideGeo, mats.tireSidewall);
  innerWall.rotation.y = -sideSign * (Math.PI / 2);
  innerWall.position.x = -sideSign * (WHEEL_WIDTH * 0.485);
  spinGroup.add(innerWall);

  // Rim outer barrel (machined silver lip)
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.252, 0.252, WHEEL_WIDTH * 0.88, 32, 1, true),
    mats.gunmetalAlloy
  );
  barrel.rotation.z = Math.PI / 2;
  spinGroup.add(barrel);

  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(0.248, 0.015, 10, 36),
    mats.claddingSilver
  );
  lip.rotation.y = Math.PI / 2;
  lip.position.x = sideSign * (WHEEL_WIDTH * 0.42);
  spinGroup.add(lip);

  // Classic Pajero 5 chunky gunmetal star spokes (matching turnaround sheet!)
  const spokeCount = 5;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const spokeGroup = new THREE.Group();
    spokeGroup.rotation.x = a;

    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.195, 0.078), mats.gunmetalAlloy);
    spoke.position.set(sideSign * (WHEEL_WIDTH * 0.34), 0.142, 0);
    spoke.castShadow = true;
    spokeGroup.add(spoke);

    // Subtle machined silver highlight ridge along spoke face
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.056), mats.claddingSilver);
    ridge.position.set(sideSign * (WHEEL_WIDTH * 0.362), 0.142, 0);
    spokeGroup.add(ridge);

    spinGroup.add(spokeGroup);
  }

  // Central hub bowl & brushed bronze/gold cap (exact match to turnaround!)
  const hubBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.05, 24), mats.gunmetalAlloy);
  hubBowl.rotation.z = Math.PI / 2;
  hubBowl.position.x = sideSign * (WHEEL_WIDTH * 0.33);
  spinGroup.add(hubBowl);

  const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.048, 20), mats.brushedGold);
  centerCap.rotation.z = Math.PI / 2;
  centerCap.position.x = sideSign * (WHEEL_WIDTH * 0.368);
  spinGroup.add(centerCap);

  // 6 chrome lug nuts around center cap
  const lugGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.028, 6);
  lugGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const la = (i / 6) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, mats.chrome);
    lug.position.set(
      sideSign * (WHEEL_WIDTH * 0.365),
      Math.cos(la) * 0.082,
      Math.sin(la) * 0.082
    );
    spinGroup.add(lug);
  }

  // Ventilated Steel Brake Disc (spins with hub)
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.026, 28), mats.brakeDisc);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = sideSign * (WHEEL_WIDTH * 0.12);
  spinGroup.add(disc);

  // Red Brake Caliper (mounted to knuckle so it steers without spinning!)
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.135, 0.085), mats.brakeCaliper);
  caliper.position.set(sideSign * (WHEEL_WIDTH * 0.14), 0.06, -0.145);
  knuckle.add(caliper);

  return { knuckle, spinGroup, caliper };
}

/**
 * Builds all 4 wheels positioned on the axles plus visible coil springs,
 * shock absorbers, front control arms, rear solid axle, and differential pumpkin.
 */
export function buildChassisWheelsAndSuspension(mats: PajeroMaterials): ChassisWheelsRig {
  const group = new THREE.Group();
  group.name = 'wheels_and_suspension';

  const trackHalf = 0.855;
  const frontZ = 1.38;
  const rearZ = -1.26;
  const axleY = WHEEL_RADIUS;

  const frontLeft = buildSingleWheel(mats, true);
  frontLeft.knuckle.position.set(trackHalf, axleY, frontZ);

  const frontRight = buildSingleWheel(mats, false);
  frontRight.knuckle.position.set(-trackHalf, axleY, frontZ);

  const rearLeft = buildSingleWheel(mats, true);
  rearLeft.knuckle.position.set(trackHalf, axleY, rearZ);

  const rearRight = buildSingleWheel(mats, false);
  rearRight.knuckle.position.set(-trackHalf, axleY, rearZ);

  group.add(frontLeft.knuckle, frontRight.knuckle, rearLeft.knuckle, rearRight.knuckle);

  // Rear solid live axle tube & center differential pumpkin
  const rearAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, trackHalf * 1.9, 14), mats.chassisIron);
  rearAxle.rotation.z = Math.PI / 2;
  rearAxle.position.set(0, axleY, rearZ);
  rearAxle.castShadow = true;
  group.add(rearAxle);

  const diffPumpkin = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), mats.chassisIron);
  diffPumpkin.position.set(0.06, axleY, rearZ);
  group.add(diffPumpkin);

  // Front crossmember & IFS control arms + driveshaft
  const frontCross = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.1, 0.16), mats.chassisIron);
  frontCross.position.set(0, axleY + 0.04, frontZ);
  group.add(frontCross);

  const driveShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 2.2, 12), mats.chassisIron);
  driveShaft.rotation.x = Math.PI / 2;
  driveShaft.position.set(0.04, axleY + 0.08, 0.06);
  group.add(driveShaft);

  // Helical Coil Springs + Shock Absorbers inside each wheel well
  const buildCoilAndShock = (x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, axleY + 0.18, z);

    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.34, 10), mats.brakeCaliper);
    g.add(shock);

    const pts: THREE.Vector3[] = [];
    const turns = 4.5;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const a = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.056, (t - 0.5) * 0.3, Math.sin(a) * 0.056));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const spring = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.011, 6, false), mats.matteBlack);
    g.add(spring);

    return g;
  };

  group.add(
    buildCoilAndShock(0.62, frontZ),
    buildCoilAndShock(-0.62, frontZ),
    buildCoilAndShock(0.62, rearZ),
    buildCoilAndShock(-0.62, rearZ)
  );

  // Lower control arms reaching out to front knuckles
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.18), mats.chassisIron);
    arm.position.set(side * 0.52, axleY - 0.03, frontZ);
    group.add(arm);
  });

  return {
    group,
    frontLeft,
    frontRight,
    rearLeft,
    rearRight,
    all: [frontLeft, frontRight, rearLeft, rearRight],
  };
}
