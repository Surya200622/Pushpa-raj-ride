import * as THREE from 'three';

export interface PedJoints {
  hipL: THREE.Group;
  hipR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  foreL: THREE.Group;
  foreR: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
}

const _matCache = new Map<number, THREE.MeshStandardMaterial>();
function sharedMat(hex: number, rough = 0.78, metal = 0.04): THREE.MeshStandardMaterial {
  const key = (hex << 4) | Math.round(rough * 10);
  let m = _matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal });
    _matCache.set(key, m);
  }
  return m;
}

// Shared low-poly smooth rounded limb geometries (fast across 300+ humans!)
let _geoReady = false;
let gThigh: THREE.CylinderGeometry;
let gShin: THREE.CylinderGeometry;
let gFoot: THREE.BoxGeometry;
let gUpperArm: THREE.CylinderGeometry;
let gForeArm: THREE.CylinderGeometry;
let gHand: THREE.SphereGeometry;
let gShoulder: THREE.SphereGeometry;
let gNeck: THREE.CylinderGeometry;
let gHead: THREE.SphereGeometry;
let gEar: THREE.SphereGeometry;
let gHairCap: THREE.SphereGeometry;
let gHairBun: THREE.SphereGeometry;
let gGajra: THREE.TorusGeometry;
let gPelvis: THREE.CylinderGeometry;
let gTorsoM: THREE.CylinderGeometry;
let gTorsoF: THREE.CylinderGeometry;
let gSareeSkirt: THREE.CylinderGeometry;
let gSareePallu: THREE.BoxGeometry;
let gZariBorder: THREE.CylinderGeometry;
let gBindi: THREE.CircleGeometry;
let gEye: THREE.SphereGeometry;

function ensureGeos(): void {
  if (_geoReady) return;
  _geoReady = true;
  gThigh = new THREE.CylinderGeometry(0.088, 0.068, 0.42, 8);
  gShin = new THREE.CylinderGeometry(0.064, 0.046, 0.40, 8);
  gFoot = new THREE.BoxGeometry(0.095, 0.065, 0.22);
  gUpperArm = new THREE.CylinderGeometry(0.056, 0.046, 0.28, 7);
  gForeArm = new THREE.CylinderGeometry(0.044, 0.036, 0.25, 7);
  gHand = new THREE.SphereGeometry(0.041, 6, 5);
  gShoulder = new THREE.SphereGeometry(0.068, 7, 6);
  gNeck = new THREE.CylinderGeometry(0.052, 0.062, 0.10, 7);
  gHead = new THREE.SphereGeometry(0.118, 10, 8);
  gEar = new THREE.SphereGeometry(0.022, 5, 4);
  gHairCap = new THREE.SphereGeometry(0.125, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.58);
  gHairBun = new THREE.SphereGeometry(0.058, 7, 6);
  gGajra = new THREE.TorusGeometry(0.045, 0.012, 5, 10);
  gPelvis = new THREE.CylinderGeometry(0.155, 0.15, 0.16, 8);
  gTorsoM = new THREE.CylinderGeometry(0.195, 0.155, 0.48, 8);
  gTorsoF = new THREE.CylinderGeometry(0.165, 0.135, 0.44, 8);
  gSareeSkirt = new THREE.CylinderGeometry(0.165, 0.225, 0.80, 10);
  gSareePallu = new THREE.BoxGeometry(0.12, 0.54, 0.05);
  gZariBorder = new THREE.CylinderGeometry(0.222, 0.228, 0.06, 10);
  gBindi = new THREE.CircleGeometry(0.01, 6);
  gEye = new THREE.SphereGeometry(0.013, 5, 4);
}

const SKIN_TONES = [0x8d5838, 0x9c6644, 0x7b4a2e, 0xa8714d, 0x6f4328];
const SHIRT_COLORS = [0x1c6a5b, 0xf2eee4, 0x265c96, 0xd46a2a, 0x9e2b2b, 0x3b4d63, 0xe8b92e, 0x567d46, 0x6c3d75];
const PANT_COLORS = [0x1f2630, 0x2e3540, 0x3b332b, 0x1a304d, 0xece8dd]; // last is classic white veshti!
const SAREE_COLORS = [0xb91c3c, 0x0f7a5a, 0xd98a14, 0x6d28d9, 0x1d4ed8, 0xe11d48, 0x0e7490, 0xb45309];
const SHOE_COLORS = [0x1b1d20, 0x4a2f1d, 0x2b2d30];

/**
 * Builds a realistic articulated South Indian human pedestrian (2 sculpted arms w/ elbows & hands,
 * 2 sculpted legs w/ knees & feet, torso, neck, head, hair, sarees/kurtas/shirts/veshtis),
 * grounded precisely at y = 0 with joints ready for smooth walking & idle animation!
 */
export function buildHumanPedestrian(
  seed: number,
  genderOverride?: 'male' | 'female',
): { root: THREE.Group; joints: PedJoints } {
  ensureGeos();
  const gender: 'male' | 'female' = genderOverride ?? (seed % 2 === 0 ? 'male' : 'female');
  const isFemale = gender === 'female';
  const isSaree = isFemale && seed % 3 !== 0;

  const skin = sharedMat(SKIN_TONES[Math.abs(seed * 3) % SKIN_TONES.length], 0.68, 0.02);
  const hair = sharedMat(0x161412, 0.85, 0.05);
  const shoe = sharedMat(SHOE_COLORS[Math.abs(seed) % SHOE_COLORS.length], 0.72, 0.08);
  const topHex = isFemale
    ? SAREE_COLORS[Math.abs(seed * 5) % SAREE_COLORS.length]
    : SHIRT_COLORS[Math.abs(seed * 7) % SHIRT_COLORS.length];
  const topMat = sharedMat(topHex, 0.78, 0.04);
  const botHex = isFemale
    ? isSaree ? topHex : SHIRT_COLORS[Math.abs(seed * 2) % SHIRT_COLORS.length]
    : PANT_COLORS[Math.abs(seed * 11) % PANT_COLORS.length];
  const botMat = sharedMat(botHex, 0.82, 0.03);
  const goldMat = sharedMat(0xe5b832, 0.35, 0.6);
  const eyeMat = sharedMat(0x121212, 0.4, 0.0);

  const root = new THREE.Group();
  // Slight organic height diversity (1.60m .. 1.80m)
  const heightScale = isFemale ? 0.91 + (Math.abs(seed) % 5) * 0.015 : 0.97 + (Math.abs(seed) % 6) * 0.018;

  const torso = new THREE.Group();
  torso.position.set(0, 0.88, 0);

  // Pelvis
  const pelvis = new THREE.Mesh(gPelvis, botMat);
  pelvis.position.set(0, 0.0, 0);
  torso.add(pelvis);

  // Chest / Torso
  const chest = new THREE.Mesh(isFemale ? gTorsoF : gTorsoM, topMat);
  chest.position.set(0, isFemale ? 0.28 : 0.30, 0);
  chest.scale.set(1.0, 1.0, isFemale ? 0.76 : 0.72);
  torso.add(chest);

  // Diagonal draped saree pallu + golden border for authentic Tamil Nadu look!
  if (isSaree) {
    const pallu = new THREE.Mesh(gSareePallu, topMat);
    pallu.position.set(0.05, 0.27, 0.10);
    pallu.rotation.z = -0.38;
    torso.add(pallu);
    const skirt = new THREE.Mesh(gSareeSkirt, botMat);
    skirt.position.set(0, -0.38, 0);
    const zari = new THREE.Mesh(gZariBorder, goldMat);
    zari.position.set(0, -0.74, 0);
    torso.add(skirt, zari);
  }

  // Head + Neck + Face details + Hair!
  const head = new THREE.Group();
  head.position.set(0, isFemale ? 0.56 : 0.60, 0);
  const neck = new THREE.Mesh(gNeck, skin);
  neck.position.y = -0.02;
  const skull = new THREE.Mesh(gHead, skin);
  skull.position.y = 0.11;
  skull.scale.set(0.92, 1.06, 0.98);
  head.add(neck, skull);

  // Ears
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(gEar, skin);
    ear.position.set(sx * 0.108, 0.105, -0.005);
    head.add(ear);
  }
  // Eyes facing +Z (forward!)
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(gEye, eyeMat);
    eye.position.set(sx * 0.038, 0.125, 0.102);
    head.add(eye);
  }
  if (isFemale) {
    const bindi = new THREE.Mesh(gBindi, sharedMat(0xc81e1e, 0.6));
    bindi.position.set(0, 0.155, 0.113);
    head.add(bindi);
  }

  // Hair cap + South Indian bun / jasmine gajra for women!
  const hairCap = new THREE.Mesh(gHairCap, hair);
  hairCap.position.set(0, 0.118, -0.01);
  hairCap.rotation.x = -0.14;
  head.add(hairCap);
  if (isFemale) {
    const bun = new THREE.Mesh(gHairBun, hair);
    bun.position.set(0, 0.085, -0.128);
    const gajra = new THREE.Mesh(gGajra, sharedMat(0xf8f4e8, 0.85));
    gajra.position.set(0, 0.095, -0.112);
    head.add(bun, gajra);
  }
  torso.add(head);

  // === 2 ARTICULATED ARMS (Shoulder + Upper Arm + Elbow Pivot + Forearm + Hand!) ===
  const makeArm = (side: -1 | 1): { arm: THREE.Group; fore: THREE.Group } => {
    const arm = new THREE.Group();
    const shX = side * (isFemale ? 0.195 : 0.235);
    arm.position.set(shX, isFemale ? 0.46 : 0.50, 0);

    const sh = new THREE.Mesh(gShoulder, topMat);
    arm.add(sh);
    const upper = new THREE.Mesh(gUpperArm, isFemale ? topMat : seed % 3 === 0 ? topMat : skin);
    upper.position.set(0, -0.14, 0);
    arm.add(upper);

    // Sleeve cuff for short-sleeve shirts/blouses
    const sleeve = new THREE.Mesh(gUpperArm, topMat);
    sleeve.scale.set(1.06, 0.48, 1.06);
    sleeve.position.set(0, -0.06, 0);
    arm.add(sleeve);

    const fore = new THREE.Group();
    fore.position.set(0, -0.27, 0);
    const fMesh = new THREE.Mesh(gForeArm, skin);
    fMesh.position.set(0, -0.125, 0);
    const hand = new THREE.Mesh(gHand, skin);
    hand.position.set(0, -0.255, 0.01);
    fore.add(fMesh, hand);
    arm.add(fore);

    torso.add(arm);
    return { arm, fore };
  };
  const { arm: armL, fore: foreL } = makeArm(-1);
  const { arm: armR, fore: foreR } = makeArm(1);

  // === 2 ARTICULATED LEGS (Hip + Thigh + Knee Pivot + Shin + Shoe/Foot!) ===
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * (isFemale ? 0.088 : 0.098), 0.85, 0);

    const thigh = new THREE.Mesh(gThigh, isSaree ? skin : botMat);
    thigh.position.set(0, -0.21, 0);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.41, 0);
    const shin = new THREE.Mesh(gShin, isSaree ? skin : botMat);
    shin.position.set(0, -0.20, 0);
    const foot = new THREE.Mesh(gFoot, shoe);
    foot.position.set(0, -0.41, 0.045);
    knee.add(shin, foot);
    hip.add(knee);

    root.add(hip);
    return { hip, knee };
  };
  const { hip: hipL, knee: kneeL } = makeLeg(-1);
  const { hip: hipR, knee: kneeR } = makeLeg(1);

  root.add(torso);
  root.scale.setScalar(heightScale);
  root.frustumCulled = false;
  root.traverse((o) => {
    o.frustumCulled = false;
  });

  return {
    root,
    joints: { hipL, hipR, kneeL, kneeR, armL, armR, foreL, foreR, torso, head },
  };
}

/** Smooth procedural human limb animation for walking, idle/talking, and angry shouting! */
export function animateHumanPedestrian(
  j: PedJoints,
  phase: number,
  mode: 'walk' | 'idle' | 'talk' | 'angry',
): void {
  if (mode === 'walk') {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    // Legs swing opposite (+Z forward -> negative X rotation lifts thigh forward!)
    j.hipL.rotation.x = -s * 0.52;
    j.hipR.rotation.x = s * 0.52;
    // Knee bends backward (positive X rotation!)
    j.kneeL.rotation.x = Math.max(0, c) * 0.62;
    j.kneeR.rotation.x = Math.max(0, -c) * 0.62;
    // Opposite-phase arm swing with relaxed natural elbow bend!
    j.armL.rotation.set(s * 0.48, 0, -0.06);
    j.armR.rotation.set(-s * 0.48, 0, 0.06);
    j.foreL.rotation.x = -0.26 - Math.max(0, -s) * 0.35;
    j.foreR.rotation.x = -0.26 - Math.max(0, s) * 0.35;
    // Natural torso bounce & gentle shoulder counter-twist
    j.torso.position.y = 0.88 + Math.abs(Math.sin(phase)) * 0.032;
    j.torso.rotation.set(0.04, s * 0.06, 0);
    j.head.rotation.set(0, -s * 0.04, 0);
  } else if (mode === 'angry') {
    j.hipL.rotation.x = 0.04;
    j.hipR.rotation.x = -0.04;
    j.kneeL.rotation.x = 0.08;
    j.kneeR.rotation.x = 0.08;
    // Shake both hands upward angrily!
    j.armL.rotation.set(-1.35 + Math.sin(phase * 3.5) * 0.35, 0, -0.25);
    j.armR.rotation.set(-1.35 - Math.sin(phase * 3.5) * 0.35, 0, 0.25);
    j.foreL.rotation.x = -0.9;
    j.foreR.rotation.x = -0.9;
    j.torso.position.y = 0.88 + Math.abs(Math.sin(phase * 2.4)) * 0.04;
    j.torso.rotation.set(0.08, Math.sin(phase * 1.8) * 0.14, 0);
    j.head.rotation.set(-0.08, 0, Math.sin(phase * 2.1) * 0.08);
  } else if (mode === 'talk') {
    j.hipL.rotation.x *= 0.85;
    j.hipR.rotation.x *= 0.85;
    j.kneeL.rotation.x *= 0.85;
    j.kneeR.rotation.x *= 0.85;
    // Natural conversational hand gestures + head nod!
    j.armL.rotation.set(-0.35 + Math.sin(phase * 1.1) * 0.22, 0, -0.1);
    j.armR.rotation.set(-0.48 + Math.cos(phase * 0.9) * 0.28, 0, 0.1);
    j.foreL.rotation.x = -0.75 + Math.sin(phase * 1.3) * 0.25;
    j.foreR.rotation.x = -0.82 + Math.cos(phase * 1.1) * 0.28;
    j.torso.position.y = 0.88 + Math.sin(phase * 0.8) * 0.008;
    j.torso.rotation.set(0, Math.sin(phase * 0.6) * 0.06, 0);
    j.head.rotation.set(Math.sin(phase * 1.2) * 0.07, Math.cos(phase * 0.7) * 0.12, 0);
  } else {
    // Calm breathing idle stance!
    j.hipL.rotation.x *= 0.82;
    j.hipR.rotation.x *= 0.82;
    j.kneeL.rotation.x *= 0.82;
    j.kneeR.rotation.x *= 0.82;
    j.armL.rotation.set(Math.sin(phase * 0.6) * 0.04, 0, -0.08);
    j.armR.rotation.set(-Math.sin(phase * 0.6) * 0.04, 0, 0.08);
    j.foreL.rotation.x = -0.14;
    j.foreR.rotation.x = -0.14;
    j.torso.position.y = 0.88 + Math.sin(phase * 0.9) * 0.006;
    j.torso.rotation.set(0, 0, 0);
    j.head.rotation.set(0, Math.sin(phase * 0.45) * 0.14, 0);
  }
}
