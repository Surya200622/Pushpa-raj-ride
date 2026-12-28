import * as THREE from 'three';
import { PajeroMaterials } from './materials';
import { buildInterior, buildDoorCard, InteriorRig } from './buildInterior';
import { buildChassisWheelsAndSuspension, ChassisWheelsRig } from './buildWheels';

export type InteractivePartId =
  | 'frontLeftDoor'
  | 'frontRightDoor'
  | 'rearLeftDoor'
  | 'rearRightDoor'
  | 'hood'
  | 'tailgate';

export interface PajeroRig {
  root: THREE.Group; // Grounded at y = 0
  bodyGroup: THREE.Group; // Sprung chassis & body (heave/pitch/roll)
  wheels: ChassisWheelsRig;
  interior: InteriorRig;
  doors: {
    frontLeft: THREE.Group;
    frontRight: THREE.Group;
    rearLeft: THREE.Group;
    rearRight: THREE.Group;
  };
  windows: {
    frontLeft: THREE.Mesh;
    frontRight: THREE.Mesh;
    rearLeft: THREE.Mesh;
    rearRight: THREE.Mesh;
  };
  hood: THREE.Group;
  hoodPropRod: THREE.Mesh;
  tailgate: THREE.Group;
  engineFan: THREE.Group;
  wipersFront: THREE.Group[];
  wiperRear: THREE.Group;
  roofRack: THREE.Group;
  bullBar: THREE.Group;
  spareCover: THREE.Group;
  headlightSpotLeft: THREE.SpotLight;
  headlightSpotRight: THREE.SpotLight;
  lightBeams: THREE.Mesh[];
  interactiveTargets: THREE.Object3D[];
  exhaustTipWorldAnchor: THREE.Object3D;
}

/**
 * Helper to create a flat extruded side panel with smooth wheel-arch cutout
 * and proper world-space UV mapping.
 */
function createSidePanelWithArch(
  zStart: number,
  zEnd: number,
  yBottom: number,
  yTop: number,
  archCenterZ: number,
  archRadius: number,
  thickness: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const minZ = Math.min(zStart, zEnd);
  const maxZ = Math.max(zStart, zEnd);

  shape.moveTo(minZ, yBottom);

  const archLeft = archCenterZ - archRadius;
  const archRight = archCenterZ + archRadius;

  if (archLeft > minZ) {
    shape.lineTo(archLeft, yBottom);
  }

  // Semicircular wheel-well cutout curving upward
  const segments = 24;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = Math.PI - t * Math.PI;
    const pz = archCenterZ + Math.cos(a) * archRadius;
    const py = yBottom + Math.sin(a) * archRadius * 0.96;
    if (pz >= minZ && pz <= maxZ) {
      shape.lineTo(pz, Math.min(py, yTop - 0.04));
    }
  }

  if (archRight < maxZ) {
    shape.lineTo(archRight, yBottom);
  }
  shape.lineTo(maxZ, yBottom);
  shape.lineTo(maxZ, yTop);
  shape.lineTo(minZ, yTop);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  // Shape lies in (x=z, y=y), extruded along +z -> rotate so X is thickness, Z is car length
  geo.rotateY(-Math.PI / 2);
  return geo;
}

/**
 * Helper to create a curved wheel-arch metallic silver fender flare.
 */
function createFenderFlare(
  archCenterZ: number,
  archY: number,
  innerRadius: number,
  outerRadius: number,
  widthX: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const segs = 22;
  const startA = -0.06;
  const endA = Math.PI + 0.06;

  for (let i = 0; i <= segs; i++) {
    const a = startA + (i / segs) * (endA - startA);
    const px = Math.cos(a) * outerRadius;
    const py = Math.sin(a) * outerRadius;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const a = startA + (i / segs) * (endA - startA);
    const px = Math.cos(a) * innerRadius;
    const py = Math.sin(a) * innerRadius;
    shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: widthX,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(widthX * 0.5, archY, archCenterZ);
  return geo;
}

/**
 * Creates a sub-mapped PlaneGeometry showing only horizontal UV slice [u0, u1]
 * so continuous decals split cleanly across hinged door seams!
 */
function createSlicedDecalPlane(
  width: number,
  height: number,
  u0: number,
  u1: number
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.attributes.uv;
  uv.setX(0, u0);
  uv.setX(1, u1);
  uv.setX(2, u0);
  uv.setX(3, u1);
  uv.needsUpdate = true;
  return geo;
}

function tagInteractive(obj: THREE.Object3D, id: InteractivePartId, list: THREE.Object3D[]) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.interactivePart = id;
      child.layers.enable(1);
    }
  });
  list.push(obj);
}

/**
 * Builds the 3D red Mitsubishi three-diamond emblem.
 */
function buildMitsubishiEmblem(mat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const diamondShape = new THREE.Shape();
  diamondShape.moveTo(0, 0.048);
  diamondShape.lineTo(0.026, 0);
  diamondShape.lineTo(0, -0.048);
  diamondShape.lineTo(-0.026, 0);
  diamondShape.closePath();

  const dGeo = new THREE.ExtrudeGeometry(diamondShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 1,
  });

  const top = new THREE.Mesh(dGeo, mat);
  top.position.set(0, 0.048, 0);

  const left = new THREE.Mesh(dGeo, mat);
  left.rotation.z = (Math.PI * 2) / 3;
  left.position.set(-0.042, -0.024, 0);

  const right = new THREE.Mesh(dGeo, mat);
  right.rotation.z = -(Math.PI * 2) / 3;
  right.position.set(0.042, -0.024, 0);

  g.add(top, left, right);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds a classic round chrome off-road rally spotlight.
 */
function buildRallyLamp(
  mats: PajeroMaterials,
  lensMat: THREE.Material,
  radius: number,
  depth: number
): THREE.Group {
  const lamp = new THREE.Group();

  // Rear chrome parabolic shell
  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.72, depth, 24),
    mats.chrome
  );
  shell.rotation.x = Math.PI / 2;
  shell.position.z = -depth * 0.4;
  shell.castShadow = true;
  lamp.add(shell);

  // Outer bezel ring
  const bezel = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.1, 10, 28),
    mats.chrome
  );
  bezel.position.z = depth * 0.1;
  lamp.add(bezel);

  // Glowing ribbed lens
  const lens = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.94, 24), lensMat);
  lens.position.z = depth * 0.12;
  lamp.add(lens);

  // Mounting foot stalk
  const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.06, 0.04), mats.matteBlack);
  stalk.position.set(0, -radius - 0.015, -depth * 0.25);
  lamp.add(stalk);

  return lamp;
}

/**
 * Builds the detailed turbo-diesel intercooler engine bay inside the nose.
 */
function buildEngineBay(mats: PajeroMaterials): { group: THREE.Group; fan: THREE.Group } {
  const bay = new THREE.Group();
  bay.name = 'engine_bay';
  bay.position.set(0, 0.78, 1.5);

  // Lower bay splash floor & inner wheel-arch tubs
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.96), mats.matteBlack);
  floor.position.set(0, -0.08, 0.02);
  bay.add(floor);

  [-0.58, 0.58].forEach((sx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.88), mats.paintRed);
    tower.position.set(sx, 0.14, 0.02);
    bay.add(tower);
  });

  // Engine Block (2.8L/3.2L Turbo Diesel)
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.58), mats.chassisIron);
  block.position.set(0, 0.1, -0.04);
  bay.add(block);

  // Red-coated valve cover
  const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.52), mats.engineRedCover);
  valveCover.position.set(0, 0.31, -0.04);
  bay.add(valveCover);

  // Oil filler cap
  const oilCap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.028, 12), mats.brushedGold);
  oilCap.position.set(-0.08, 0.365, 0.12);
  bay.add(oilCap);

  // Top-mount brushed aluminum Intercooler right beneath the hood scoop!
  const ic = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.3), mats.engineAluminum);
  ic.position.set(0.04, 0.4, -0.02);
  bay.add(ic);
  // Cooling fins
  for (let i = -4; i <= 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.014), mats.dashCharcoal);
    fin.position.set(0.04, 0.445, -0.02 + i * 0.028);
    bay.add(fin);
  }

  // Blue silicone turbo couplers & charge pipes
  const couplerGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.09, 12);
  couplerGeo.rotateZ(Math.PI / 2);
  const c1 = new THREE.Mesh(couplerGeo, mats.siliconeBlue);
  c1.position.set(0.24, 0.39, 0.04);
  const c2 = new THREE.Mesh(couplerGeo, mats.siliconeBlue);
  c2.position.set(-0.16, 0.39, -0.04);
  bay.add(c1, c2);

  // Charge piping curve
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.28, 0.39, 0.04),
    new THREE.Vector3(0.42, 0.32, 0.12),
    new THREE.Vector3(0.42, 0.18, 0.2),
  ]);
  bay.add(new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 14, 0.026, 8, false), mats.engineAluminum));

  // Radiator & spinning cooling fan
  const rad = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.38, 0.06), mats.engineAluminum);
  rad.position.set(0, 0.16, 0.38);
  bay.add(rad);

  const shroud = new THREE.Mesh(
    new THREE.TorusGeometry(0.165, 0.018, 8, 24),
    mats.matteBlack
  );
  shroud.position.set(0, 0.15, 0.34);
  bay.add(shroud);

  const fan = new THREE.Group();
  fan.position.set(0, 0.15, 0.33);
  const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 12), mats.engineAluminum);
  fanHub.rotation.x = Math.PI / 2;
  fan.add(fanHub);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.008), mats.matteBlack);
    blade.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0);
    blade.rotation.z = a - Math.PI / 2;
    blade.rotation.y = 0.38;
    fan.add(blade);
  }
  bay.add(fan);

  // Air filter intake box (+X left side)
  const airbox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.24), mats.matteBlack);
  airbox.position.set(0.42, 0.2, -0.18);
  bay.add(airbox);

  // 12V Battery (-X right side)
  const battery = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.24), mats.batteryBody);
  battery.position.set(-0.4, 0.18, 0.16);
  bay.add(battery);
  const posTerm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.04), mats.brakeCaliper);
  posTerm.position.set(-0.34, 0.295, 0.12);
  const negTerm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.04), mats.chrome);
  negTerm.position.set(-0.46, 0.295, 0.12);
  bay.add(posTerm, negTerm);

  // Coolant reservoir bottle
  const coolant = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.16, 12), mats.coolantBottle);
  coolant.position.set(-0.4, 0.22, -0.14);
  bay.add(coolant);

  // Radiator upper hose
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.3, 0.24),
    new THREE.Vector3(-0.24, 0.34, 0.3),
    new THREE.Vector3(-0.22, 0.31, 0.37),
  ]);
  bay.add(new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.022, 8, false), mats.engineRubberHose));

  return { group: bay, fan };
}

/**
 * Builds the exact Mitsubishi Pajero - Pushpa 2: The Rule 3D master rig!
 * Facing +Z (nose at +Z, rear at -Z, left/passenger = +X, right/driver RHD = -X).
 */
export function buildPushpaPajero(mats: PajeroMaterials): PajeroRig {
  const root = new THREE.Group();
  root.name = 'pushpa2_pajero_root';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'pajero_body_sprung';
  root.add(bodyGroup);

  const interactiveTargets: THREE.Object3D[] = [];

  // 1. Grounded Wheels & Suspension Hardware
  const wheels = buildChassisWheelsAndSuspension(mats);
  root.add(wheels.group);

  // 2. Detailed RHD Interior Cabin
  const interior = buildInterior(mats);
  bodyGroup.add(interior.group);

  // 3. Engine Bay
  const engine = buildEngineBay(mats);
  bodyGroup.add(engine.group);

  // 4. Ladder Frame Rails, Skid Plate, Fuel Tank & Dual Exhaust
  const chassis = new THREE.Group();
  chassis.name = 'underbody_chassis';
  [-0.44, 0.44].forEach((fx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 4.05), mats.chassisIron);
    rail.position.set(fx, 0.48, 0.04);
    rail.castShadow = true;
    chassis.add(rail);
  });

  // Front aluminum skid / bash plate angled beneath front bumper
  const skid = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.62), mats.aluminumSkid);
  skid.position.set(0, 0.48, 1.98);
  skid.rotation.x = -0.36;
  skid.castShadow = true;
  chassis.add(skid);

  // Floor belly pan
  const belly = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 2.95), mats.matteBlack);
  belly.position.set(0, 0.52, -0.34);
  chassis.add(belly);

  // Dual Chrome Exhaust Tips tucked under the RIGHT (-X) rear bumper (exact turnaround match!)
  const exhaustMain = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.1, 10), mats.exhaustPipe);
  exhaustMain.rotation.x = Math.PI / 2;
  exhaustMain.position.set(-0.56, 0.42, -0.92);
  chassis.add(exhaustMain);

  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.48, 14), mats.exhaustPipe);
  muffler.rotation.x = Math.PI / 2;
  muffler.position.set(-0.56, 0.42, -1.58);
  chassis.add(muffler);

  [-0.51, -0.60].forEach((tx) => {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.24, 16, 1, true), mats.chrome);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(tx, 0.41, -2.02);
    chassis.add(tip);
  });

  const exhaustTipWorldAnchor = new THREE.Object3D();
  exhaustTipWorldAnchor.position.set(-0.555, 0.41, -2.14);
  chassis.add(exhaustTipWorldAnchor);

  bodyGroup.add(chassis);

  // Side Silver Running Boards / Step Bars (between front & rear wheel arches)
  [-0.90, 0.90].forEach((sx) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 1.72), mats.claddingSilver);
    step.position.set(sx, 0.43, 0.06);
    step.castShadow = true;
    step.receiveShadow = true;
    bodyGroup.add(step);

    // Anti-slip rubber tread pads on top of step
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 1.62), mats.matteBlack);
    tread.position.set(sx, 0.462, 0.06);
    bodyGroup.add(tread);
  });

  // 5. FRONT FENDERS (Glossy Red with wheel arch cutouts + Metallic Silver flares + Fender Mirror!)
  const frontZ = 1.38;
  const rearZ = -1.26;
  const bodySideX = 0.855;

  const buildFrontFender = (isLeft: boolean) => {
    const side = isLeft ? 1 : -1;
    const g = new THREE.Group();

    // Red upper fender panel (z: 0.96 -> 2.04, y: 0.62 -> 1.24)
    const panelGeo = createSidePanelWithArch(0.96, 2.04, 0.58, 1.23, frontZ, 0.47, 0.08);
    const panel = new THREE.Mesh(panelGeo, mats.paintRed);
    panel.position.x = isLeft ? 0.882 : -0.802;
    panel.castShadow = true;
    panel.receiveShadow = true;
    g.add(panel);

    // Recessed inner wheel well liner (matte black)
    const liner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.42, 24, 1, true, 0, Math.PI),
      mats.matteBlack
    );
    liner.rotation.z = Math.PI / 2;
    liner.position.set(side * 0.72, 0.43, frontZ);
    g.add(liner);

    // Wide Metallic Silver Fender Flare wrapping front wheel arch
    const flare = new THREE.Mesh(createFenderFlare(frontZ, 0.43, 0.44, 0.56, 0.14), mats.claddingSilver);
    flare.position.x = side * 0.895;
    flare.castShadow = true;
    flare.receiveShadow = true;
    g.add(flare);

    // Lower front corner silver cladding connecting flare to front bumper
    const cornerLower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.24), mats.claddingSilver);
    cornerLower.position.set(side * 0.84, 0.68, 1.94);
    cornerLower.castShadow = true;
    g.add(cornerLower);

    // Small amber side repeater indicator on front fender
    const repeater = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.085), mats.turnSignalAmber);
    repeater.position.set(side * 0.895, 0.94, 1.08);
    g.add(repeater);

    // Front slice of Flaming Sun aura decal (u: 0 -> 0.14 on left, 0.86 -> 1 on right)
    const sliceW = 0.22;
    const decalGeo = isLeft
      ? createSlicedDecalPlane(sliceW, 0.64, 0.0, 0.16)
      : createSlicedDecalPlane(sliceW, 0.64, 0.84, 1.0);
    const decal = new THREE.Mesh(decalGeo, isLeft ? mats.decalSunLeft : mats.decalSunRight);
    decal.rotation.y = side * (Math.PI / 2);
    decal.position.set(side * (bodySideX + 0.048), 0.96, 1.07);
    g.add(decal);

    return g;
  };
  bodyGroup.add(buildFrontFender(true), buildFrontFender(false));

  // Iconic JDM/RHD Pajero Chrome Fender Curb Mirror on LEFT (+X) front fender!
  const fenderMirror = new THREE.Group();
  fenderMirror.position.set(0.76, 1.24, 1.88);
  const fmBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.08), mats.matteBlack);
  const fmStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.15, 8), mats.chrome);
  fmStalk.position.set(0.025, 0.075, -0.01);
  fmStalk.rotation.z = -0.3;
  const fmHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.05), mats.chrome);
  fmHead.position.set(0.055, 0.15, -0.02);
  fenderMirror.add(fmBase, fmStalk, fmHead);
  bodyGroup.add(fenderMirror);

  // 6. FRONT FASCIA, GRILLE, MITSUBISHI EMBLEM, HEADLIGHTS, BUMPER & CHROME BULL BAR
  const frontFascia = new THREE.Group();
  frontFascia.name = 'front_fascia';

  // Core radiator wall
  const radWall = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.56, 0.12), mats.paintRed);
  radWall.position.set(0, 0.92, 2.01);
  frontFascia.add(radWall);

  // Horizontal slatted dark-chrome grille opening
  const grilleHousing = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.25, 0.08), mats.grilleMesh);
  grilleHousing.position.set(0, 0.94, 2.05);
  frontFascia.add(grilleHousing);

  // Chrome surround bars on grille
  [1.06, 0.98, 0.90, 0.82].forEach((gy, idx) => {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, idx === 0 || idx === 3 ? 0.024 : 0.014, 0.04),
      mats.chrome
    );
    slat.position.set(0, gy, 2.085);
    frontFascia.add(slat);
  });

  // Bright Red Mitsubishi Three-Diamond Emblem centered in grille!
  const emblem = buildMitsubishiEmblem(mats.redDiamond, 1.35);
  emblem.position.set(0, 0.94, 2.1);
  frontFascia.add(emblem);

  // Rectangular Multi-Reflector Glass Headlights + Amber Corner Indicators
  [-1, 1].forEach((side) => {
    const hlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.23, 0.08), mats.chrome);
    hlBezel.position.set(side * 0.62, 0.94, 2.05);
    frontFascia.add(hlBezel);

    const hlLens = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.19), mats.headlightGlass);
    hlLens.position.set(side * 0.62, 0.94, 2.094);
    frontFascia.add(hlLens);

    // Wrap-around amber turn signal corner lenses
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.21, 0.14), mats.turnSignalAmber);
    corner.position.set(side * 0.82, 0.94, 2.02);
    frontFascia.add(corner);
  });

  // Bulky Two-Tone Metallic Silver Front Bumper (matches turnaround!)
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.29, 0.34), mats.claddingSilver);
  fBumper.position.set(0, 0.66, 2.06);
  fBumper.castShadow = true;
  fBumper.receiveShadow = true;
  frontFascia.add(fBumper);

  // Bumper side wrap wings
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.27, 0.32), mats.claddingSilver);
    wing.position.set(side * 0.9, 0.66, 1.9);
    frontFascia.add(wing);

    // Bumper lower indicator/fog pocket
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.06), mats.matteBlack);
    pocket.position.set(side * 0.65, 0.64, 2.21);
    frontFascia.add(pocket);

    const lowerSignal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.025), mats.turnSignalAmber);
    lowerSignal.position.set(side * 0.65, 0.64, 2.238);
    frontFascia.add(lowerSignal);
  });

  // Lower cooling intake vent slots inside silver bumper
  [-0.24, 0, 0.24].forEach((vx) => {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.08), mats.matteBlack);
    slot.position.set(vx, 0.62, 2.20);
    frontFascia.add(slot);
  });

  // Upper bumper dark rub pad
  const bPad = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 0.14), mats.matteBlack);
  bPad.position.set(0, 0.805, 2.16);
  frontFascia.add(bPad);

  bodyGroup.add(frontFascia);

  // Heavy-Duty Chrome Tubular Bull Bar / Brush Guard + 2 Rally Spotlights
  const bullBar = new THREE.Group();
  bullBar.name = 'chrome_bull_bar';

  // Twin vertical main chrome uprights
  [-0.38, 0.38].forEach((bx) => {
    const upCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx, 0.56, 2.22),
      new THREE.Vector3(bx, 0.78, 2.28),
      new THREE.Vector3(bx, 1.09, 2.23),
      new THREE.Vector3(bx, 1.13, 2.14),
    ]);
    const post = new THREE.Mesh(new THREE.TubeGeometry(upCurve, 18, 0.032, 12, false), mats.chrome);
    post.castShadow = true;
    bullBar.add(post);
  });

  // Upper & lower horizontal center crossbars
  [1.07, 0.78, 0.58].forEach((by, idx) => {
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(idx === 1 ? 0.026 : 0.028, idx === 1 ? 0.026 : 0.028, 0.78, 14),
      mats.chrome
    );
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, by, idx === 0 ? 2.24 : 2.28);
    bar.castShadow = true;
    bullBar.add(bar);
  });

  // Outer headlight protective wrap loops
  [-1, 1].forEach((side) => {
    const loopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.38, 1.07, 2.24),
      new THREE.Vector3(side * 0.84, 1.07, 2.20),
      new THREE.Vector3(side * 0.91, 0.95, 2.14),
      new THREE.Vector3(side * 0.88, 0.80, 2.16),
      new THREE.Vector3(side * 0.38, 0.78, 2.28),
    ]);
    const loop = new THREE.Mesh(new THREE.TubeGeometry(loopCurve, 22, 0.02, 10, false), mats.chrome);
    loop.castShadow = true;
    bullBar.add(loop);
  });

  // 2 Center Round Chrome Auxiliary Rally Spotlights mounted on bull bar
  [-0.19, 0.19].forEach((lx) => {
    const lamp = buildRallyLamp(mats, mats.rallyLightGlass, 0.095, 0.085);
    lamp.position.set(lx, 0.93, 2.28);
    bullBar.add(lamp);
  });
  bodyGroup.add(bullBar);

  // 7. HINGED HOOD (BONNET) with Intercooler Scoop & Flaming Sun Decal!
  const hood = new THREE.Group();
  hood.name = 'hood_bonnet';
  hood.position.set(0, 1.245, 1.04); // hinge pivot at windshield cowl

  const hoodMain = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.055, 1.0), mats.paintRed);
  hoodMain.position.set(0, -0.02, 0.50);
  hoodMain.rotation.x = 0.065; // subtle downward slope toward grille
  hoodMain.castShadow = true;
  hoodMain.receiveShadow = true;
  hood.add(hoodMain);

  // Beveled front nose lip of hood
  const hoodLip = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.09, 0.14), mats.paintRed);
  hoodLip.position.set(0, -0.065, 0.99);
  hoodLip.rotation.x = 0.25;
  hood.add(hoodLip);

  // Raised center power bulge
  const bulge = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.045, 0.88), mats.paintRed);
  bulge.position.set(0, 0.015, 0.45);
  bulge.rotation.x = 0.065;
  hood.add(bulge);

  // Signature Pajero Intercooler Hood Scoop (slightly rear-center matching turnaround!)
  const scoop = new THREE.Group();
  scoop.position.set(0.06, 0.055, 0.24);
  scoop.rotation.x = 0.065;
  const scoopShell = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.075, 0.34), mats.paintRed);
  scoopShell.castShadow = true;
  scoop.add(scoopShell);
  const scoopIntake = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.048, 0.04), mats.matteBlack);
  scoopIntake.position.set(0, 0.002, 0.16);
  scoop.add(scoopIntake);
  hood.add(scoop);

  // Flaming Sun + Crossed Axes HOOD DECAL (facing upward, top toward windshield when viewed from front!)
  const hoodDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.62), mats.decalSunHood);
  hoodDecal.rotation.x = -Math.PI / 2 + 0.065;
  hoodDecal.position.set(0, 0.041, 0.54);
  hood.add(hoodDecal);

  // Hood underside sound-deadening liner pad
  const hoodLiner = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.02, 0.82), mats.matteBlack);
  hoodLiner.position.set(0, -0.05, 0.48);
  hoodLiner.rotation.x = 0.065;
  hood.add(hoodLiner);

  // Twin windshield washer nozzles
  [-0.36, 0.36].forEach((nx) => {
    const jet = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.018, 0.03), mats.matteBlack);
    jet.position.set(nx, 0.036, 0.08);
    hood.add(jet);
  });

  // Hood prop rod (visible when hood opens)
  const hoodPropRod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.72, 8), mats.chrome);
  hoodPropRod.position.set(0.56, 1.48, 1.66);
  hoodPropRod.rotation.x = -0.35;
  hoodPropRod.visible = false;
  bodyGroup.add(hoodPropRod);

  tagInteractive(hood, 'hood', interactiveTargets);
  bodyGroup.add(hood);

  // 8. 4 INDEPENDENTLY HINGED DOORS (with exact Pushpa 2 split decals, PAJERO logo, glass, handles & interior door cards!)
  const buildDoor = (
    isLeft: boolean,
    isRear: boolean
  ): { doorGroup: THREE.Group; windowPane: THREE.Mesh } => {
    const side = isLeft ? 1 : -1;
    const len = isRear ? 0.86 : 0.94;
    const hingeZ = isRear ? 0.02 : 0.96;

    const doorGroup = new THREE.Group();
    doorGroup.name = `${isRear ? 'rear' : 'front'}_${isLeft ? 'left' : 'right'}_door`;
    doorGroup.position.set(side * (bodySideX + 0.01), 0.92, hingeZ);

    // Local Z extends backwards (-len to 0)
    const centerZ = -len * 0.5;

    // Lower Red steel outer panel (y: -0.34 -> +0.30 relative to 0.92 = 0.58 -> 1.22)
    const outerSkin = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.64, len - 0.012), mats.paintRed);
    outerSkin.position.set(-side * 0.02, -0.02, centerZ);
    outerSkin.castShadow = true;
    outerSkin.receiveShadow = true;
    doorGroup.add(outerSkin);

    // Metallic Silver lower cladding band (y: 0.50 -> 0.74)
    const lowerClad = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.24, len - 0.012), mats.claddingSilver);
    lowerClad.position.set(-side * 0.01, -0.27, centerZ);
    lowerClad.castShadow = true;
    lowerClad.receiveShadow = true;
    doorGroup.add(lowerClad);

    // Black window trim beltline molding
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.036, len - 0.01), mats.matteBlack);
    belt.position.set(-side * 0.015, 0.30, centerZ);
    doorGroup.add(belt);

    // Glossy Black Upper Window Frame (A-pillar slant on front door!)
    const frameGroup = new THREE.Group();
    frameGroup.position.set(-side * 0.02, 0.31, 0);

    // Rear vertical pillar frame of door
    const rearFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.06), mats.paintBlack);
    rearFrame.position.set(-side * 0.045, 0.28, -len + 0.032);
    rearFrame.rotation.z = side * 0.14;
    frameGroup.add(rearFrame);

    // Front vertical/slanted pillar frame
    if (isRear) {
      const fFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.06), mats.paintBlack);
      fFrame.position.set(-side * 0.045, 0.28, -0.032);
      fFrame.rotation.z = side * 0.14;
      frameGroup.add(fFrame);

      const topFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, len), mats.paintBlack);
      topFrame.position.set(-side * 0.088, 0.555, centerZ);
      frameGroup.add(topFrame);
    } else {
      // Slanted A-pillar leading edge matching windshield angle!
      const aCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.0, -0.03),
        new THREE.Vector3(-side * 0.088, 0.555, -0.28),
      ]);
      const aBar = new THREE.Mesh(new THREE.TubeGeometry(aCurve, 6, 0.032, 8, false), mats.paintBlack);
      frameGroup.add(aBar);

      const topFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, len - 0.25), mats.paintBlack);
      topFrame.position.set(-side * 0.088, 0.555, -len + (len - 0.25) * 0.5);
      frameGroup.add(topFrame);
    }
    doorGroup.add(frameGroup);

    // Roll-Down Tinted Glass Pane
    const winW = isRear ? len - 0.1 : len - 0.24;
    const windowPane = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.50, winW), mats.glassTint);
    windowPane.position.set(-side * 0.056, 0.565, isRear ? centerZ : -len + winW * 0.5 + 0.04);
    windowPane.rotation.z = side * 0.14;
    windowPane.renderOrder = 2;
    doorGroup.add(windowPane);

    // Chrome Exterior Door Handle
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.045, 0.13), mats.chrome);
    handle.position.set(side * 0.032, 0.20, -len + 0.16);
    doorGroup.add(handle);

    // Front Door Chrome Wing Mirror (mounted at front corner!)
    if (!isRear) {
      const mirrorGroup = new THREE.Group();
      mirrorGroup.position.set(side * 0.04, 0.34, -0.14);
      const mBase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.11), mats.matteBlack);
      const mArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.06), mats.matteBlack);
      mArm.position.set(side * 0.06, 0.02, -0.01);
      const mShell = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.145, 0.095), mats.chrome);
      mShell.position.set(side * 0.16, 0.055, -0.025);
      mShell.castShadow = true;
      const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.12), mats.brakeDisc);
      mGlass.rotation.y = Math.PI;
      mGlass.position.set(side * 0.16, 0.055, -0.075);
      mirrorGroup.add(mBase, mArm, mShell, mGlass);
      doorGroup.add(mirrorGroup);
    }

    // AUTHENTIC PUSHPA 2 SPLIT DECALS ON DOORS!
    // 1) Flaming Sun + Crossed Axes across Front Door (u: 0.16..0.84) & trailing flame tips on Rear Door (u: 0.84..1.0)!
    // Remember left side (+X) faces +X so front (+Z) is to the LEFT; right side (-X) faces -X so front (+Z) is to the RIGHT!
    if (!isRear) {
      const sunGeo = isLeft
        ? createSlicedDecalPlane(len - 0.01, 0.64, 0.16, 0.78)
        : createSlicedDecalPlane(len - 0.01, 0.64, 0.22, 0.84);
      const sunMesh = new THREE.Mesh(sunGeo, isLeft ? mats.decalSunLeft : mats.decalSunRight);
      sunMesh.rotation.y = side * (Math.PI / 2);
      sunMesh.position.set(side * 0.022, 0.04, centerZ);
      doorGroup.add(sunMesh);
    } else {
      // Trailing flame tips reaching neatly onto the leading half of the rear door!
      const tailLen = 0.34;
      const sunGeo = isLeft
        ? createSlicedDecalPlane(tailLen, 0.64, 0.78, 1.0)
        : createSlicedDecalPlane(tailLen, 0.64, 0.0, 0.22);
      const sunMesh = new THREE.Mesh(sunGeo, isLeft ? mats.decalSunLeft : mats.decalSunRight);
      sunMesh.rotation.y = side * (Math.PI / 2);
      sunMesh.position.set(side * 0.022, 0.04, -tailLen * 0.5);
      doorGroup.add(sunMesh);
    }

    // 2) Bold "PAJERO" Silver Cladding Band spanning seamlessly across both doors!
    // Front door carries leading half (left half on +X, right half on -X)
    const pajGeo = isLeft
      ? isRear
        ? createSlicedDecalPlane(len - 0.01, 0.29, 0.52, 1.0)
        : createSlicedDecalPlane(len - 0.01, 0.29, 0.0, 0.52)
      : isRear
        ? createSlicedDecalPlane(len - 0.01, 0.29, 0.0, 0.48)
        : createSlicedDecalPlane(len - 0.01, 0.29, 0.48, 1.0);
    const pajMesh = new THREE.Mesh(pajGeo, isLeft ? mats.decalPajeroLeft : mats.decalPajeroRight);
    pajMesh.rotation.y = side * (Math.PI / 2);
    pajMesh.position.set(side * 0.042, -0.26, centerZ);
    doorGroup.add(pajMesh);

    // Full Tan Leather & Charcoal Interior Door Card!
    const card = buildDoorCard(mats, isLeft, isRear);
    card.position.set(0, -0.02, centerZ);
    doorGroup.add(card);

    return { doorGroup, windowPane };
  };

  const fl = buildDoor(true, false);
  const fr = buildDoor(false, false);
  const rl = buildDoor(true, true);
  const rr = buildDoor(false, true);

  tagInteractive(fl.doorGroup, 'frontLeftDoor', interactiveTargets);
  tagInteractive(fr.doorGroup, 'frontRightDoor', interactiveTargets);
  tagInteractive(rl.doorGroup, 'rearLeftDoor', interactiveTargets);
  tagInteractive(rr.doorGroup, 'rearRightDoor', interactiveTargets);
  bodyGroup.add(fl.doorGroup, fr.doorGroup, rl.doorGroup, rr.doorGroup);

  // 9. REAR QUARTER PANELS (GLOSSY OBSIDIAN BLACK right behind rear door seam! Matches turnaround!)
  const buildRearQuarter = (isLeft: boolean) => {
    const side = isLeft ? 1 : -1;
    const g = new THREE.Group();

    // Main Black rear quarter steel panel (z: -1.96 -> -0.84, y: 0.58 -> 1.24)
    const rqGeo = createSidePanelWithArch(-1.96, -0.84, 0.58, 1.24, rearZ, 0.47, 0.08);
    const rq = new THREE.Mesh(rqGeo, mats.paintBlack);
    rq.position.x = isLeft ? 0.882 : -0.802;
    rq.castShadow = true;
    rq.receiveShadow = true;
    g.add(rq);

    // Inner wheel arch liner
    const liner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.42, 24, 1, true, 0, Math.PI),
      mats.matteBlack
    );
    liner.rotation.z = Math.PI / 2;
    liner.position.set(side * 0.72, 0.43, rearZ);
    g.add(liner);

    // Silver Rear Fender Flare wrapping rear wheel arch
    const flare = new THREE.Mesh(createFenderFlare(rearZ, 0.43, 0.44, 0.56, 0.14), mats.claddingSilver);
    flare.position.x = side * 0.895;
    flare.castShadow = true;
    flare.receiveShadow = true;
    g.add(flare);

    // Lower silver quarter cladding behind rear wheel leading into rear bumper
    const rearLower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.48), mats.claddingSilver);
    rearLower.position.set(side * 0.84, 0.68, -1.78);
    rearLower.castShadow = true;
    g.add(rearLower);

    // Molded Silver/Black Mud Flap behind rear tire
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.03), mats.matteBlack);
    flap.position.set(side * 0.84, 0.38, -1.74);
    g.add(flap);

    // B-pillar, C-pillar & D-pillar (Glossy Black)
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.13), mats.paintBlack);
    cPillar.position.set(side * 0.78, 1.52, -0.88);
    cPillar.rotation.z = side * 0.14;
    g.add(cPillar);

    const dPillar = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.62, 0.14), mats.paintBlack);
    dPillar.position.set(side * 0.78, 1.52, -1.9);
    dPillar.rotation.z = side * 0.14;
    dPillar.rotation.x = 0.08;
    g.add(dPillar);

    // Panoramic Side Cargo Window (tinted glass!)
    const cargoWin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.52, 0.92), mats.glassTint);
    cargoWin.position.set(side * 0.79, 1.52, -1.39);
    cargoWin.rotation.z = side * 0.14;
    cargoWin.renderOrder = 2;
    g.add(cargoWin);

    // Window divider bar (classic sliding/split quarter glass look)
    const div = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.53, 0.025), mats.matteBlack);
    div.position.set(side * 0.79, 1.52, -1.4);
    div.rotation.z = side * 0.14;
    g.add(div);

    // Small fuel filler cap door on left (+X) rear quarter
    if (isLeft) {
      const fuel = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.14, 0.16), mats.paintBlack);
      fuel.position.set(0.865, 1.0, -1.62);
      g.add(fuel);
    }

    return g;
  };
  bodyGroup.add(buildRearQuarter(true), buildRearQuarter(false));

  // Glossy Black B-pillars between front & rear doors
  [-1, 1].forEach((side) => {
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.09), mats.paintBlack);
    bPillar.position.set(side * 0.78, 1.52, 0.02);
    bPillar.rotation.z = side * 0.14;
    bodyGroup.add(bPillar);
  });

  // 10. SCULPTED GLOSSY BLACK ROOF & WINDSHIELD
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 2.58), mats.paintBlack);
  roof.position.set(0, 1.84, -0.64);
  roof.castShadow = true;
  roof.receiveShadow = true;
  bodyGroup.add(roof);

  // Roof chamfer rails
  [-0.73, 0.73].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 2.56), mats.paintBlack);
    rail.position.set(rx, 1.86, -0.64);
    bodyGroup.add(rail);
  });

  // Front A-Pillars (Black) & Tinted Front Windshield
  [-0.77, 0.77].forEach((ax) => {
    const side = Math.sign(ax);
    const aCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ax, 1.22, 1.02),
      new THREE.Vector3(ax - side * 0.08, 1.83, 0.64),
    ]);
    const aP = new THREE.Mesh(new THREE.TubeGeometry(aCurve, 6, 0.042, 8, false), mats.paintBlack);
    bodyGroup.add(aP);
  });

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.72, 0.022), mats.glassWindshield);
  windshield.position.set(0, 1.53, 0.83);
  windshield.rotation.x = -0.56;
  windshield.renderOrder = 3;
  bodyGroup.add(windshield);

  // Front windshield rubber cowl strip
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 0.12), mats.matteBlack);
  cowl.position.set(0, 1.23, 1.01);
  bodyGroup.add(cowl);

  // Animated Front Windshield Wipers
  const wipersFront: THREE.Group[] = [];
  [-0.36, 0.24].forEach((wx) => {
    const wp = new THREE.Group();
    wp.position.set(wx, 1.255, 1.01);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.016, 0.018), mats.matteBlack);
    arm.position.set(-0.24, 0.05, -0.04);
    arm.rotation.z = 0.2;
    wp.rotation.x = -0.56;
    wp.add(arm);
    bodyGroup.add(wp);
    wipersFront.push(wp);
  });

  // 11. MATTE-BLACK TUBULAR ROOF RACK & 4 CHROME RALLY SPOTLIGHTS
  const roofRack = new THREE.Group();
  roofRack.name = 'roof_rack_with_spotlights';
  roofRack.position.set(0, 1.91, -0.22);

  // Side longitudinal roof rails & feet
  [-0.62, 0.62].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.62, 10), mats.matteBlack);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(rx, 0.08, -0.08);
    rail.castShadow = true;
    roofRack.add(rail);

    const lowerRail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.56, 10), mats.matteBlack);
    lowerRail.rotation.x = Math.PI / 2;
    lowerRail.position.set(rx, 0.02, -0.08);
    roofRack.add(lowerRail);

    [-0.66, 0.50].forEach((fz) => {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.08), mats.matteBlack);
      foot.position.set(rx, -0.02, fz);
      roofRack.add(foot);
    });
  });

  // Crossbars & front basket bar
  [-0.86, -0.45, 0.0, 0.42, 0.72].forEach((cz) => {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.24, 10), mats.matteBlack);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, cz === 0.72 || cz === -0.86 ? 0.08 : 0.03, cz);
    bar.castShadow = true;
    roofRack.add(bar);
  });

  // Front rack light bar & 4 Large Chrome Round Off-Road Rally Spotlights!
  const lightBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.18, 10), mats.matteBlack);
  lightBar.rotation.z = Math.PI / 2;
  lightBar.position.set(0, 0.13, 0.70);
  roofRack.add(lightBar);

  [-0.45, -0.15, 0.15, 0.45].forEach((lx) => {
    const spot = buildRallyLamp(mats, mats.roofLightGlass, 0.095, 0.09);
    spot.position.set(lx, 0.21, 0.74);
    roofRack.add(spot);
  });
  bodyGroup.add(roofRack);

  // 12. REAR BUMPER, VERTICAL TAILLIGHTS & HINGED SIDE-SWING TAILGATE
  const rearFascia = new THREE.Group();
  rearFascia.name = 'rear_fascia';

  // Vertical Multi-Chamber Taillights flanking tailgate
  [-1, 1].forEach((side) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), mats.matteBlack);
    housing.position.set(side * 0.80, 0.99, -1.94);
    rearFascia.add(housing);

    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.44), mats.taillightLens);
    lens.rotation.y = Math.PI;
    lens.position.set(side * 0.80, 0.99, -2.015);
    rearFascia.add(lens);
  });

  // Metallic Silver Rear Bumper with dark rubber step pad & bumper reflectors
  const rBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.27, 0.30), mats.claddingSilver);
  rBumper.position.set(0, 0.62, -1.98);
  rBumper.castShadow = true;
  rBumper.receiveShadow = true;
  rearFascia.add(rBumper);

  const stepPad = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.04, 0.16), mats.matteBlack);
  stepPad.position.set(0, 0.76, -2.06);
  rearFascia.add(stepPad);

  // Lower bumper reflector lights & tow hitch receiver
  [-0.64, 0.64].forEach((rx) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.03), mats.taillightLens);
    lamp.position.set(rx, 0.60, -2.135);
    rearFascia.add(lamp);
  });

  const hitch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.16), mats.matteBlack);
  hitch.position.set(0, 0.48, -2.10);
  rearFascia.add(hitch);
  const hitchBall = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), mats.chrome);
  hitchBall.position.set(0, 0.56, -2.14);
  rearFascia.add(hitchBall);

  bodyGroup.add(rearFascia);

  // Hinged Side-Swing REAR TAILGATE (hinged on right side x = -0.76, z = -1.96!)
  const tailgate = new THREE.Group();
  tailgate.name = 'rear_tailgate';
  tailgate.position.set(-0.76, 1.24, -1.96);

  // Local X extends from 0 -> +1.52 (toward left +X side)
  const tgLower = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.54, 0.09), mats.paintBlack);
  tgLower.position.set(0.76, -0.22, -0.02);
  tgLower.castShadow = true;
  tgLower.receiveShadow = true;
  tailgate.add(tgLower);

  // Iconic CRIMSON RED rear window surround frame matching turnaround Rear View!
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 0.095), mats.paintRed);
  frameTop.position.set(0.76, 0.55, 0.01);
  const frameBot = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.07, 0.095), mats.paintRed);
  frameBot.position.set(0.76, 0.05, -0.01);
  const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 0.095), mats.paintRed);
  frameLeft.position.set(1.43, 0.30, 0.0);
  const frameRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 0.095), mats.paintRed);
  frameRight.position.set(0.09, 0.30, 0.0);
  tailgate.add(frameTop, frameBot, frameLeft, frameRight);

  // Rear tinted glass pane
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.44, 0.02), mats.glassTint);
  rearGlass.position.set(0.76, 0.30, 0.0);
  rearGlass.renderOrder = 2;
  tailgate.add(rearGlass);

  // High-mount Center Brake Light Strip inside rear glass top
  const chmsl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, 0.035), mats.brakeEmissive);
  chmsl.position.set(0.76, 0.48, -0.025);
  tailgate.add(chmsl);

  // ICONIC PUSHPA 2 RED HANDPRINT DECAL on left (+X) side of rear glass!
  const handprint = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), mats.redHandprint);
  handprint.rotation.y = Math.PI; // face rear (-Z)
  handprint.position.set(1.10, 0.30, -0.026);
  handprint.renderOrder = 4;
  tailgate.add(handprint);

  // Animated Rear Windshield Wiper
  const wiperRear = new THREE.Group();
  wiperRear.position.set(0.76, 0.08, -0.068);
  const rwArm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.018), mats.matteBlack);
  rwArm.position.set(0.18, 0.04, 0);
  rwArm.rotation.z = 0.22;
  wiperRear.add(rwArm);
  tailgate.add(wiperRear);

  // Left-side AP 07 / 19 6665 License Plate + Chrome MITSUBISHI PAJERO Garnish
  const plateRecess = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.04), mats.matteBlack);
  plateRecess.position.set(1.14, -0.22, -0.06);
  tailgate.add(plateRecess);

  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.20), mats.licensePlate);
  plate.rotation.y = Math.PI;
  plate.position.set(1.14, -0.22, -0.082);
  tailgate.add(plate);

  const rearGarnish = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.07), mats.rearBadge);
  rearGarnish.rotation.y = Math.PI;
  rearGarnish.position.set(1.14, -0.055, -0.075);
  tailgate.add(rearGarnish);

  // Tailgate Chrome Exterior Handle
  const tgHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.04), mats.chrome);
  tgHandle.position.set(1.38, -0.34, -0.075);
  tailgate.add(tgHandle);

  // Inner Tailgate Upholstered Trim Panel
  const innerTg = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.48, 0.04), mats.dashCharcoal);
  innerTg.position.set(0.76, -0.22, 0.04);
  tailgate.add(innerTg);

  // SIGNATURE SPARE TIRE COVER (RED OUTER RING + ANTIQUE GOLD CROSSED-AXES FACE!)
  const spareCover = new THREE.Group();
  spareCover.name = 'spare_tire_cover';
  spareCover.position.set(0.46, -0.06, -0.18); // right-of-center (-X side) matching turnaround!

  // Outer glossy RED tire cover ring shell
  const spareRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.41, 0.24, 40),
    mats.paintRed
  );
  spareRing.rotation.x = Math.PI / 2;
  spareRing.castShadow = true;
  spareCover.add(spareRing);

  // Rounded red outer lip molding
  const spareLip = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.032, 12, 40),
    mats.paintRed
  );
  spareLip.position.z = -0.115;
  spareCover.add(spareLip);

  // Recessed Antique Brushed Gold/Bronze Crossed-Axes Center Disc!
  const spareDisc = new THREE.Mesh(new THREE.CircleGeometry(0.31, 40), mats.spareFace);
  spareDisc.rotation.y = Math.PI; // face rear (-Z)
  spareDisc.position.z = -0.125;
  spareCover.add(spareDisc);

  // Thin dark metallic trim ring framing the bronze disc
  const discRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.012, 10, 40), mats.matteBlack);
  discRing.position.z = -0.126;
  spareCover.add(discRing);

  tailgate.add(spareCover);
  tagInteractive(tailgate, 'tailgate', interactiveTargets);
  bodyGroup.add(tailgate);

  // 13. Real Headlight SpotLights & Subtle Volumetric Glow Cones
  const headlightSpotLeft = new THREE.SpotLight(0xfff1d2, 22, 18, Math.PI / 5.5, 0.55, 1.5);
  headlightSpotLeft.position.set(0.62, 0.94, 2.12);
  headlightSpotLeft.target.position.set(0.55, 0.1, 8.5);
  bodyGroup.add(headlightSpotLeft, headlightSpotLeft.target);

  const headlightSpotRight = new THREE.SpotLight(0xfff1d2, 22, 18, Math.PI / 5.5, 0.55, 1.5);
  headlightSpotRight.position.set(-0.62, 0.94, 2.12);
  headlightSpotRight.target.position.set(-0.55, 0.1, 8.5);
  bodyGroup.add(headlightSpotRight, headlightSpotRight.target);

  // Soft additive light beam cones for dramatic night / studio mode
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffeec4,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const lightBeams: THREE.Mesh[] = [];
  const beamGeo = new THREE.ConeGeometry(0.85, 3.2, 24, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 1.6);

  [-0.62, 0.62].forEach((bx) => {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(bx, 0.92, 2.12);
    beam.rotation.x = 0.09;
    bodyGroup.add(beam);
    lightBeams.push(beam);
  });

  // Roof spotlights subtle beams
  [-0.45, -0.15, 0.15, 0.45].forEach((lx) => {
    const beam = new THREE.Mesh(beamGeo, beamMat.clone());
    beam.scale.set(0.6, 0.6, 1.15);
    beam.position.set(lx, 2.12, 0.55);
    beam.rotation.x = 0.14;
    bodyGroup.add(beam);
    lightBeams.push(beam);
  });

  return {
    root,
    bodyGroup,
    wheels,
    interior,
    doors: {
      frontLeft: fl.doorGroup,
      frontRight: fr.doorGroup,
      rearLeft: rl.doorGroup,
      rearRight: rr.doorGroup,
    },
    windows: {
      frontLeft: fl.windowPane,
      frontRight: fr.windowPane,
      rearLeft: rl.windowPane,
      rearRight: rr.windowPane,
    },
    hood,
    hoodPropRod,
    tailgate,
    engineFan: engine.fan,
    wipersFront,
    wiperRear,
    roofRack,
    bullBar,
    spareCover,
    headlightSpotLeft,
    headlightSpotRight,
    lightBeams,
    interactiveTargets,
    exhaustTipWorldAnchor,
  };
}
