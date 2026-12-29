import * as THREE from 'three';
import {
  LEVEL_CROSSINGS,
  RAILWAY_SECOND_TRACK_OFFSET,
  RAILWAY_Z,
  type LevelCrossingDef,
} from './openWorldData';
import { buildBike, buildVehicle, canvasTexture } from './models';

export const COACH_COUNT = 25;
const LOCO_LEN = 18.2;
const COACH_LEN = 19.6;
const GAP_LEN = 1.05;
const UNIT_SPAN_LOCO = LOCO_LEN + GAP_LEN;
const UNIT_SPAN_COACH = COACH_LEN + GAP_LEN;

/** Total train length from nose of Loco 1 to tail of Coach 25 (~555 m!) */
export const TOTAL_TRAIN_LENGTH = 2 * UNIT_SPAN_LOCO + COACH_COUNT * UNIT_SPAN_COACH;

const TRAIN_START_X = -1580;
const TRAIN_END_X = 1650;
const TRAIN_SPEED = 24; // ~86 km/h authentic Indian Express crossing speed!
const GATE_WARN_MARGIN = 230; // close gate well before loco reaches crossing
const GATE_CLEAR_MARGIN = 55; // reopen shortly after Coach 25 tail clears crossing

export interface GateStatus {
  def: LevelCrossingDef;
  closed: boolean; // physically closed / closing
  armAngle: number; // 0 = horizontal closed, ~1.35 = raised open
  etaSeconds: number | null;
  trainHere: boolean;
}

export interface TrainSystem {
  group: THREE.Group;
  update: (dt: number, worldTime: number, isNight: boolean, playerX: number, playerZ: number) => {
    nearestGateClosed: boolean;
    nearestGateDist: number;
    nearestGateName: string;
    trainFrontX: number;
    trainTailX: number;
    trainActive: boolean;
    hornTrigger: boolean;
    bellIntensity: number;
    gates: GateStatus[];
  };
  dispatchNow: (nearX: number) => void;
  /** Returns true if a point (x,z) is blocked by a closed LC gate barrier */
  isBlockedByGate: (x: number, z: number, prevZ: number) => { blocked: boolean; clampZ: number; gateName: string };
  getState: () => { frontX: number; tailX: number; speed: number; active: boolean; gates: GateStatus[] };
}

function makeLocoSideTexture(num: string): THREE.CanvasTexture {
  return canvasTexture(1024, 256, (g, w, h) => {
    // Classic Indian Railways KJM WDG-4 / WDP-4 emerald green + yellow livery
    g.fillStyle = '#1b6d3c';
    g.fillRect(0, 0, w, h);

    // Subtle metallic grime & vertical panel seams
    g.fillStyle = '#155830';
    g.fillRect(0, h * 0.72, w, h * 0.28);
    g.strokeStyle = 'rgba(0,0,0,0.22)';
    g.lineWidth = 3;
    for (let x = 96; x < w; x += 128) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }

    // Iconic bright yellow mid-stripe
    g.fillStyle = '#f2ca2a';
    g.fillRect(0, h * 0.56, w, h * 0.14);
    g.fillStyle = '#e5a912';
    g.fillRect(0, h * 0.69, w, h * 0.03);

    // Radiator louvered vents
    g.fillStyle = '#134125';
    g.fillRect(w * 0.18, h * 0.18, w * 0.28, h * 0.28);
    g.strokeStyle = '#0c2c18';
    g.lineWidth = 2;
    for (let vx = w * 0.19; vx < w * 0.45; vx += 14) {
      g.beginPath();
      g.moveTo(vx, h * 0.18);
      g.lineTo(vx, h * 0.46);
      g.stroke();
    }

    // Cab window & KJM shed mark (matching uploaded photo!)
    g.fillStyle = '#12202a';
    g.fillRect(w * 0.06, h * 0.16, w * 0.09, h * 0.26);
    g.fillRect(w * 0.85, h * 0.16, w * 0.09, h * 0.26);
    g.fillStyle = '#f2ca2a';
    g.font = '800 30px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('KJM', w * 0.105, h * 0.87);

    // Bold "INDIAN RAILWAYS" stenciling
    g.fillStyle = '#f8f8f0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 58px "Barlow Condensed", sans-serif';
    g.fillText('INDIAN RAILWAYS', w * 0.64, h * 0.36);

    g.font = '700 22px "Barlow Condensed", sans-serif';
    g.fillStyle = '#d9eadf';
    g.fillText('KRISHNARAJAPURAM · SOUTH WESTERN', w * 0.64, h * 0.49);

    // Loco number
    g.fillStyle = '#161b18';
    g.font = '900 38px "Barlow Condensed", sans-serif';
    g.fillText(num, w * 0.64, h * 0.86);
  });
}

function makeCoachSideTexture(scheme: 'blue' | 'utkrisht' | 'green', coachIdx: number): THREE.CanvasTexture {
  return canvasTexture(1024, 256, (g, w, h) => {
    const bg = scheme === 'blue' ? '#1c4d8c' : scheme === 'utkrisht' ? '#7a252d' : '#1b6d3c';
    const band = scheme === 'blue' ? '#4f88cc' : scheme === 'utkrisht' ? '#efe2c3' : '#f2ca2a';
    const stripe = scheme === 'blue' ? '#dce7f5' : scheme === 'utkrisht' ? '#c93a32' : '#f2ca2a';

    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Window band
    g.fillStyle = band;
    g.fillRect(0, h * 0.25, w, h * 0.34);

    // Accent stripe
    g.fillStyle = stripe;
    g.fillRect(0, h * 0.66, w, h * 0.06);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(0, h * 0.84, w, h * 0.16);

    // Doors at both ends
    g.fillStyle = bg;
    g.fillRect(16, h * 0.18, 52, h * 0.72);
    g.fillRect(w - 68, h * 0.18, 52, h * 0.72);
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 3;
    g.strokeRect(18, h * 0.2, 48, h * 0.68);
    g.strokeRect(w - 66, h * 0.2, 48, h * 0.68);

    // 10 Passenger barred sleeper windows with faint silhouette faces
    for (let i = 0; i < 10; i++) {
      const wx = 98 + i * 84;
      g.fillStyle = '#182430';
      g.fillRect(wx, h * 0.29, 64, h * 0.26);
      // Warm cabin glow peek
      g.fillStyle = i % 3 === 0 ? 'rgba(255,214,120,0.34)' : 'rgba(255,228,170,0.16)';
      g.fillRect(wx + 4, h * 0.32, 56, h * 0.2);
      // Metallic horizontal sleeper bars
      g.strokeStyle = 'rgba(210,220,230,0.45)';
      g.lineWidth = 2;
      for (let by = h * 0.35; by < h * 0.53; by += 11) {
        g.beginPath();
        g.moveTo(wx, by);
        g.lineTo(wx + 64, by);
        g.stroke();
      }
    }

    // Coach number + "INDIAN RAILWAYS"
    g.fillStyle = '#f5f2e8';
    g.font = '800 26px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText(`S-${coachIdx}  ·  SOUTHERN RAILWAY`, w * 0.5, h * 0.16);
    g.font = '700 22px "Barlow Condensed", sans-serif';
    g.fillStyle = '#ffe28a';
    g.fillText(coachIdx === 25 ? 'SLR / GUARD' : coachIdx <= 3 ? 'AC 3-TIER' : 'SLEEPER', w * 0.5, h * 0.78);
  });
}

function makeYellowBlackStripeTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 64, (g, w, h) => {
    g.fillStyle = '#f6c927';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#19191b';
    for (let x = -64; x < w + 64; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 30, 0);
      g.lineTo(x + 8, h);
      g.lineTo(x - 22, h);
      g.closePath();
      g.fill();
    }
  });
}

function makeRedWhitePostTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 256, (g, w, h) => {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 === 0 ? '#d92828' : '#f4f4f2';
      g.fillRect(0, i * (h / 4), w, h / 4);
    }
  });
}

function makeEndXTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#1c4d8c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffd230';
    g.lineWidth = 34;
    g.beginPath();
    g.moveTo(28, 28);
    g.lineTo(w - 28, h - 28);
    g.moveTo(w - 28, 28);
    g.lineTo(28, h - 28);
    g.stroke();
  });
}

function buildBananaMoped(): THREE.Group {
  // Real sculpted scooter/moped model loaded with green & yellow banana bunches (no primitive cube riders!)
  const g = buildBike(125, true, 2);
  const bananaGreen = new THREE.MeshStandardMaterial({ color: 0x62a82e, roughness: 0.6 });
  const bananaYellow = new THREE.MeshStandardMaterial({ color: 0xf4c92e, roughness: 0.55 });

  const bunchL = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.032, 0.32, 7), bananaGreen);
    b.position.set(-0.28 - (i % 2) * 0.05, 0.72 - Math.floor(i / 2) * 0.045, 0.34 + i * 0.055);
    b.rotation.set(0.3, 0, 0.45);
    bunchL.add(b);
  }
  const bunchR = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.032, 0.32, 7), bananaYellow);
    b.position.set(0.28 + (i % 2) * 0.05, 0.74 - Math.floor(i / 2) * 0.045, 0.36 + i * 0.055);
    b.rotation.set(0.25, 0, -0.45);
    bunchR.add(b);
  }
  g.add(bunchL, bunchR);
  return g;
}

function buildWaitingAuto(): THREE.Group {
  // Real detailed TN Auto-Rickshaw model from models.ts (replaces primitive box auto!)
  return buildVehicle(0);
}

function buildWaitingScooter(_bodyColor: number, _shirtColor: number): THREE.Group {
  // Real detailed scooter with sculpted rider from models.ts (replaces primitive cube rider!)
  return buildVehicle(4);
}

export function createOpenWorldTrainSystem(parentScene: THREE.Scene): TrainSystem {
  const group = new THREE.Group();
  group.name = 'indianRailwaysSystem';
  parentScene.add(group);

  // === BUILD CONTINUOUS DOUBLE-LINE BROAD-GAUGE RAILWAY TRACK BED ===
  const trackLen = 2800;
  const ballastMat = new THREE.MeshStandardMaterial({ color: 0x5c5349, roughness: 0.96 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xaab2ba, roughness: 0.32, metalness: 0.85 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3b3127, roughness: 0.94 });

  // Ballast bed spanning both tracks
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(trackLen, 0.34, 13.8), ballastMat);
  ballast.position.set(0, 0.02, RAILWAY_Z + RAILWAY_SECOND_TRACK_OFFSET * 0.5);
  ballast.receiveShadow = true;
  group.add(ballast);

  // Twin steel rails on both tracks
  for (const trackOffset of [0, RAILWAY_SECOND_TRACK_OFFSET]) {
    const tz = RAILWAY_Z + trackOffset;
    for (const rz of [-0.84, 0.84]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(trackLen, 0.16, 0.11), railMat);
      rail.position.set(0, 0.25, tz + rz);
      group.add(rail);
    }
  }

  // Instanced sleepers along the full 2.8 km main track (super fast single draw call!)
  const sleeperStep = 2.4;
  const sleeperCount = Math.floor(trackLen / sleeperStep);
  const sleeperGeo = new THREE.BoxGeometry(0.32, 0.1, 2.75);
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount * 2);
  const dummy = new THREE.Object3D();
  let sIdx = 0;
  for (const trackOffset of [0, RAILWAY_SECOND_TRACK_OFFSET]) {
    const tz = RAILWAY_Z + trackOffset;
    for (let x = -trackLen * 0.5; x < trackLen * 0.5; x += sleeperStep) {
      if (sIdx >= sleeperCount * 2) break;
      dummy.position.set(x, 0.19, tz);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  group.add(sleeperInst);

  // Overhead electric catenary masts (OHE portals) every 65 m
  const oheMat = new THREE.MeshStandardMaterial({ color: 0x5c646c, roughness: 0.6, metalness: 0.55 });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1c1e22 });
  const wire = new THREE.Mesh(new THREE.BoxGeometry(trackLen, 0.04, 0.04), wireMat);
  wire.position.set(0, 6.2, RAILWAY_Z);
  group.add(wire);
  for (let x = -1240; x <= 1240; x += 72) {
    // Skip right on top of roads
    if (LEVEL_CROSSINGS.some((lc) => Math.abs(lc.x - x) < 12)) continue;
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.2, 0.28), oheMat);
    mast.position.set(x, 3.6, RAILWAY_Z - 7.8);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 9.2), oheMat);
    arm.position.set(x, 6.5, RAILWAY_Z - 3.2);
    group.add(mast, arm);
  }

  // === BUILD TWIN KJM GREEN & YELLOW LOCOMOTIVES + 25 PASSENGER COACHES ===
  const trainGroup = new THREE.Group();
  trainGroup.name = 'train_25_coaches';
  group.add(trainGroup);

  const locoSide1 = new THREE.MeshStandardMaterial({ map: makeLocoSideTexture('43304'), roughness: 0.42, metalness: 0.24 });
  const locoSide2 = new THREE.MeshStandardMaterial({ map: makeLocoSideTexture('43305'), roughness: 0.42, metalness: 0.24 });
  const locoGreen = new THREE.MeshStandardMaterial({ color: 0x1b6d3c, roughness: 0.45, metalness: 0.22 });
  const locoYellow = new THREE.MeshStandardMaterial({ color: 0xf2ca2a, roughness: 0.42, metalness: 0.18 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x4b5158, roughness: 0.72, metalness: 0.3 });
  const bogieMat = new THREE.MeshStandardMaterial({ color: 0x222528, roughness: 0.78, metalness: 0.45 });
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const redTailMat = new THREE.MeshBasicMaterial({ color: 0xff2b20 });
  const endXMat = new THREE.MeshStandardMaterial({ map: makeEndXTexture(), roughness: 0.5 });

  // Headlight beam cone for the lead locomotive
  const beamGeo = new THREE.ConeGeometry(4.2, 46, 12, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  beamGeo.translate(23, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe9a8,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const locoBeam = new THREE.Mesh(beamGeo, beamMat);
  locoBeam.position.set(LOCO_LEN * 0.5, 2.35, 0);

  // Train moves toward +X (so offset behind nose is -offset)
  let offsetFromNose = 0;

  // Twin Indian Railways KJM locomotives (like the uploaded photo!)
  for (let lIdx = 0; lIdx < 2; lIdx++) {
    const unit = new THREE.Group();
    const cx = -offsetFromNose - LOCO_LEN * 0.5;
    unit.position.set(cx, 0.28, RAILWAY_Z);

    const sideMat = lIdx === 0 ? locoSide1 : locoSide2;
    const bodyMats = [
      locoGreen, // +X nose
      locoGreen, // -X rear
      roofMat, // top
      bogieMat, // bottom
      sideMat, // +Z side facing camera/road!
      sideMat, // -Z other side
    ];
    const body = new THREE.Mesh(new THREE.BoxGeometry(LOCO_LEN, 3.65, 3.22), bodyMats);
    body.position.y = 2.42;
    unit.add(body);

    // Yellow nose stripe & buffer beam
    const noseBand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 3.28), locoYellow);
    noseBand.position.set(LOCO_LEN * 0.5, 1.55, 0);
    unit.add(noseBand);

    // Cab windshield
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.72, 2.45),
      new THREE.MeshStandardMaterial({ color: 0x101c26, roughness: 0.18, metalness: 0.5 }),
    );
    shield.position.set(LOCO_LEN * 0.5 - 0.02, 3.35, 0);
    unit.add(shield);

    // Bright twin headlights on lead loco
    if (lIdx === 0) {
      for (const hz of [-0.75, 0.75]) {
        const hl = new THREE.Mesh(new THREE.CircleGeometry(0.24, 12), hlMat);
        hl.position.set(LOCO_LEN * 0.5 + 0.06, 2.38, hz);
        hl.rotation.y = Math.PI / 2;
        unit.add(hl);
      }
      unit.add(locoBeam);
    }

    // Roof exhaust vents & twin pantographs
    for (const rx of [-5.2, 0, 5.2]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 2.1), roofMat);
      vent.position.set(rx, 4.4, 0);
      unit.add(vent);
    }
    const pantoBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 1.8), bogieMat);
    pantoBase.position.set(-2.5, 4.58, 0);
    const pantoArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 0.12), bogieMat);
    pantoArm.position.set(-2.1, 5.3, 0);
    pantoArm.rotation.z = -0.35;
    const pantoBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.9), bogieMat);
    pantoBar.position.set(-1.6, 5.95, 0);
    unit.add(pantoBase, pantoArm, pantoBar);

    // Co-Co heavy bogies
    for (const bx of [-5.8, 5.8]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 2.6), bogieMat);
      bogie.position.set(bx, 0.45, 0);
      unit.add(bogie);
    }

    trainGroup.add(unit);
    offsetFromNose += UNIT_SPAN_LOCO;
  }

  // Shared coach materials (only 3 textures reused across all 25 coaches for blazing 60 FPS!)
  const coachMatsBlue = new THREE.MeshStandardMaterial({ map: makeCoachSideTexture('blue', 5), roughness: 0.48, metalness: 0.18 });
  const coachMatsUtkrisht = new THREE.MeshStandardMaterial({ map: makeCoachSideTexture('utkrisht', 12), roughness: 0.48, metalness: 0.18 });
  const coachMatsGreen = new THREE.MeshStandardMaterial({ map: makeCoachSideTexture('green', 2), roughness: 0.48, metalness: 0.18 });
  const coachEndBlue = new THREE.MeshStandardMaterial({ color: 0x1c4d8c, roughness: 0.52 });
  const coachEndUtkrisht = new THREE.MeshStandardMaterial({ color: 0x7a252d, roughness: 0.52 });
  const coachEndGreen = new THREE.MeshStandardMaterial({ color: 0x1b6d3c, roughness: 0.52 });

  const tailLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), redTailMat);

  // Build ALL 25 passenger coaches!
  for (let i = 1; i <= COACH_COUNT; i++) {
    const scheme: 'blue' | 'utkrisht' | 'green' =
      i <= 3 ? 'green' : i % 5 === 0 ? 'utkrisht' : 'blue';
    const sideMat = scheme === 'green' ? coachMatsGreen : scheme === 'utkrisht' ? coachMatsUtkrisht : coachMatsBlue;
    const endMat = scheme === 'green' ? coachEndGreen : scheme === 'utkrisht' ? coachEndUtkrisht : coachEndBlue;
    const isLast = i === COACH_COUNT;

    const unit = new THREE.Group();
    const cx = -offsetFromNose - COACH_LEN * 0.5;
    unit.position.set(cx, 0.28, RAILWAY_Z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(COACH_LEN, 3.35, 3.16), [
      endMat,
      isLast ? endXMat : endMat,
      roofMat,
      bogieMat,
      sideMat,
      sideMat,
    ]);
    body.position.y = 2.34;
    unit.add(body);

    // Vestibule bellows connector linking every coach seamlessly
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(GAP_LEN + 0.15, 2.65, 1.8), bogieMat);
    bellows.position.set(COACH_LEN * 0.5 + GAP_LEN * 0.5, 2.2, 0);
    unit.add(bellows);

    // Curved roof crown & vents
    const roof = new THREE.Mesh(new THREE.BoxGeometry(COACH_LEN - 0.1, 0.26, 2.85), roofMat);
    roof.position.y = 4.12;
    unit.add(roof);

    // Bogies
    for (const bx of [-6.4, 6.4]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 2.4), bogieMat);
      bogie.position.set(bx, 0.42, 0);
      unit.add(bogie);
    }

    // Authentic flashing red tail lamp on Coach #25
    if (isLast) {
      tailLamp.position.set(-COACH_LEN * 0.5 - 0.14, 1.9, 0.0);
      unit.add(tailLamp);
    }

    trainGroup.add(unit);
    offsetFromNose += UNIT_SPAN_COACH;
  }

  // === BUILD ALL 7 LEVEL CROSSING GATES (YELLOW-BLACK BARRIERS, RED-WHITE POSTS, WAITING VEHICLES) ===
  const gateStripeMat = new THREE.MeshStandardMaterial({ map: makeYellowBlackStripeTexture(), roughness: 0.45 });
  const redWhitePostMat = new THREE.MeshStandardMaterial({ map: makeRedWhitePostTexture(), roughness: 0.55 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.65, metalness: 0.55 });
  const whiteFenceMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.78 });
  const warnOffMat = new THREE.MeshBasicMaterial({ color: 0x3a0f0e });
  const warnOnMat = new THREE.MeshBasicMaterial({ color: 0xff2b20 });

  interface GateRuntime {
    def: LevelCrossingDef;
    northArm: THREE.Group;
    southArm: THREE.Group;
    lampN: THREE.Mesh;
    lampS: THREE.Mesh;
    queueGroup: THREE.Group;
    armAngle: number;
    closed: boolean;
  }

  const gates: GateRuntime[] = [];

  for (const def of LEVEL_CROSSINGS) {
    const gg = new THREE.Group();
    gg.position.set(def.x, 0, def.z);
    group.add(gg);

    const hw = def.roadWidth * 0.5;
    const northZ = -9.6; // well clear of both tracks
    const southZ = 7.4;

    // Concrete level-crossing asphalt apron flush across the rails
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(def.roadWidth + 1.4, 0.24, 14.4),
      new THREE.MeshStandardMaterial({ color: 0x3d3f42, roughness: 0.9 }),
    );
    apron.position.set(0, 0.14, RAILWAY_SECOND_TRACK_OFFSET * 0.5);
    apron.receiveShadow = true;
    gg.add(apron);

    // Build North & South gate posts + hinged yellow/black boom barriers
    const makeGateSide = (sideZ: number, sideSign: number) => {
      const postX = -hw - 0.7;
      // Red/white striped post (from uploaded photo!)
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.35, 0.32), redWhitePostMat);
      post.position.set(postX, 1.18, sideZ);
      gg.add(post);

      // Opposite red/white resting cradle post
      const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.65, 0.28), redWhitePostMat);
      cradle.position.set(hw + 0.65, 0.82, sideZ);
      gg.add(cradle);

      // Hinged yellow-black boom barrier arm
      const pivot = new THREE.Group();
      pivot.position.set(postX + 0.1, 1.24, sideZ);
      const boomLen = def.roadWidth + 1.5;
      const boom = new THREE.Mesh(new THREE.BoxGeometry(boomLen, 0.22, 0.14), gateStripeMat);
      boom.position.set(boomLen * 0.5, 0, 0);
      pivot.add(boom);

      // Counterweight stub on left side of hinge
      const weight = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.38, 0.26), darkIronMat);
      weight.position.set(-0.62, 0, 0);
      pivot.add(weight);

      // Red warning disc in middle of barrier
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 12), warnOnMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(boomLen * 0.5, 0, 0.08 * sideSign);
      pivot.add(disc);
      gg.add(pivot);

      // Signal mast with flashing red lamp
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.8, 8), darkIronMat);
      mast.position.set(postX - 0.9, 1.9, sideZ + 0.3 * sideSign);
      gg.add(mast);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), warnOffMat);
      lamp.position.set(postX - 0.9, 3.55, sideZ + 0.42 * sideSign);
      gg.add(lamp);

      // Iconic white railway picket fence beside road
      for (let fx = hw + 2.2; fx <= hw + 11.2; fx += 1.2) {
        const picket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.1, 0.08), whiteFenceMat);
        picket.position.set(fx, 0.55, sideZ + 0.3 * sideSign);
        gg.add(picket);
      }

      return { pivot, lamp };
    };

    const north = makeGateSide(northZ, -1);
    const south = makeGateSide(southZ, 1);

    // Gatekeeper small yellow cabin on left side of major crossings
    if (def.roadWidth >= 12) {
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 2.9, 2.6),
        new THREE.MeshStandardMaterial({ color: 0xe6d4a8, roughness: 0.85 }),
      );
      cabin.position.set(-hw - 4.2, 1.45, southZ + 2.6);
      const cRoof = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 0.28, 3.0),
        new THREE.MeshStandardMaterial({ color: 0x8d3528, roughness: 0.7 }),
      );
      cRoof.position.set(-hw - 4.2, 3.0, southZ + 2.6);
      gg.add(cabin, cRoof);
    }

    // Keep an empty queueGroup so LC gate only blocks REAL city AI traffic & player
    // (removed fake attached pop-in autos/mopeds/riders that overlapped waiting vehicles!)
    const queueGroup = new THREE.Group();
    queueGroup.visible = false;
    gg.add(queueGroup);

    gates.push({
      def,
      northArm: north.pivot,
      southArm: south.pivot,
      lampN: north.lamp,
      lampS: south.lamp,
      queueGroup,
      armAngle: 1.32,
      closed: false,
    });
  }

  // Start the train already approaching Gandhipuram LC Gate so player sees it fast!
  let trainFrontX = -840;
  let hornFiredForCrossing = new Set<string>();

  function dispatchNow(nearX: number): void {
    // Position the locomotive just ~175 m West of the requested spot so gates close immediately and train thunders in!
    trainFrontX = Math.max(TRAIN_START_X, Math.min(TRAIN_END_X - 400, nearX - 175));
    hornFiredForCrossing.clear();
  }

  function update(dt: number, worldTime: number, isNight: boolean, playerX: number, playerZ: number) {
    trainFrontX += TRAIN_SPEED * dt;
    if (trainFrontX - TOTAL_TRAIN_LENGTH > TRAIN_END_X) {
      trainFrontX = TRAIN_START_X;
      hornFiredForCrossing.clear();
    }

    trainGroup.position.x = trainFrontX;
    locoBeam.visible = true;
    (locoBeam.material as THREE.MeshBasicMaterial).opacity = isNight ? 0.28 : 0.11;
    // Blinking red guard tail lamp on Coach #25
    tailLamp.visible = Math.sin(worldTime * 8.5) > -0.15;

    const trainTailX = trainFrontX - TOTAL_TRAIN_LENGTH;
    const trainActive = trainFrontX > -1450 && trainTailX < 1450;

    let nearestGateClosed = false;
    let nearestGateDist = Infinity;
    let nearestGateName = '';
    let hornTrigger = false;
    let bellIntensity = 0;

    const gateStatuses: GateStatus[] = [];
    const flashOn = Math.sin(worldTime * 11) > 0;

    for (const g of gates) {
      const distAhead = g.def.x - trainFrontX;
      const tailCleared = trainTailX > g.def.x + GATE_CLEAR_MARGIN;
      const trainHere = trainFrontX >= g.def.x - 10 && trainTailX <= g.def.x + 10;
      const shouldClose = distAhead < GATE_WARN_MARGIN && !tailCleared;

      g.closed = shouldClose;
      const targetAngle = shouldClose ? 0 : 1.32;
      g.armAngle += (targetAngle - g.armAngle) * Math.min(1, dt * 4.5);
      g.northArm.rotation.z = g.armAngle;
      g.southArm.rotation.z = g.armAngle;

      // Keep waiting queue visible while gate is closed OR lowering/raising — only hide vehicles once arm is completely open!
      g.queueGroup.visible = g.armAngle < 1.24;

      // Warning lamps flash red when closed
      const lampMat = shouldClose && flashOn ? warnOnMat : warnOffMat;
      g.lampN.material = lampMat;
      g.lampS.material = lampMat;

      // Trigger loud Indian Railways horn as lead loco nears a crossing near the player
      const dPlayer = Math.hypot(playerX - g.def.x, playerZ - g.def.z);
      if (dPlayer < nearestGateDist) {
        nearestGateDist = dPlayer;
        nearestGateName = g.def.name;
        nearestGateClosed = shouldClose;
      }

      if (shouldClose && dPlayer < 130) {
        bellIntensity = Math.max(bellIntensity, Math.max(0, 1 - dPlayer / 130));
      }

      if (distAhead < 145 && distAhead > 60 && !hornFiredForCrossing.has(g.def.id)) {
        hornFiredForCrossing.add(g.def.id);
        if (dPlayer < 260) hornTrigger = true;
      }

      const etaSeconds =
        shouldClose && distAhead > 0
          ? Math.round(distAhead / TRAIN_SPEED)
          : shouldClose
          ? Math.max(1, Math.round((g.def.x + GATE_CLEAR_MARGIN - trainTailX) / TRAIN_SPEED))
          : null;

      gateStatuses.push({
        def: g.def,
        closed: shouldClose,
        armAngle: g.armAngle,
        etaSeconds,
        trainHere,
      });
    }

    return {
      nearestGateClosed,
      nearestGateDist,
      nearestGateName,
      trainFrontX,
      trainTailX,
      trainActive,
      hornTrigger,
      bellIntensity,
      gates: gateStatuses,
    };
  }

  function isBlockedByGate(x: number, z: number, prevZ: number) {
    for (const g of gates) {
      // Block as soon as gate starts closing OR while boom arm is lowered (< 1.15 rad)!
      if (!g.closed && g.armAngle > 1.15) continue;
      if (Math.abs(x - g.def.x) > g.def.roadWidth * 0.5 + 1.6) continue;
      const northBarrier = g.def.z - 9.8;
      const southBarrier = g.def.z + 7.6;
      // Moving south across north barrier
      if (prevZ <= northBarrier - 0.2 && z > northBarrier - 2.2) {
        return { blocked: true, clampZ: northBarrier - 2.2, gateName: g.def.name };
      }
      // Moving north across south barrier
      if (prevZ >= southBarrier + 0.2 && z < southBarrier + 2.2) {
        return { blocked: true, clampZ: southBarrier + 2.2, gateName: g.def.name };
      }
      // Prevent spawning/clipping/stopping onto the active track slab when train is approaching or crossing!
      if (z > northBarrier - 2.2 && z < southBarrier + 2.2) {
        const distN = Math.abs(prevZ - northBarrier);
        const distS = Math.abs(prevZ - southBarrier);
        return {
          blocked: true,
          clampZ: distN < distS ? northBarrier - 2.4 : southBarrier + 2.4,
          gateName: g.def.name,
        };
      }
    }
    return { blocked: false, clampZ: z, gateName: '' };
  }

  function getState() {
    const trainTailX = trainFrontX - TOTAL_TRAIN_LENGTH;
    return {
      frontX: trainFrontX,
      tailX: trainTailX,
      speed: TRAIN_SPEED,
      active: trainFrontX > -1450 && trainTailX < 1450,
      gates: gates.map((g) => ({
        def: g.def,
        closed: g.closed,
        armAngle: g.armAngle,
        etaSeconds: null,
        trainHere: trainFrontX >= g.def.x - 10 && trainTailX <= g.def.x + 10,
      })),
    };
  }

  return { group, update, dispatchNow, isBlockedByGate, getState };
}
