import * as THREE from 'three';
import { expressChunk } from './express';
import {
  addKanpurMedianRailing,
  addKanpurRoadDecals,
  addKanpurUtilityPolesAndWires,
  buildKanpurShopRow,
  getKanpurPack,
} from './kanpurStyle';
import {
  PartBatch,
  buildPedestrian,
  canvasTexture,
  makeMesh,
  sharedMats,
  signTexture,
} from './models';
import {
  buildBougainvilleaBush,
  buildMunicipalTree,
  buildParkedScooterGroup,
  makeBusCornerSign,
  makeClothesStall,
  makeCornShop,
  makeCrossStreetBranch,
  makeDetailedCornerShopBlock,
  makeFastFoodStall,
  makeFestoonLights,
  makeGatedApartmentBuilding,
  makePaniPuriStall,
  makeRoutePortal,
  makeVegSpiceStall,
  spawnSidewalkStroller,
  updateSmartPedestrians,
  type SmartPedActor,
} from './gandhipuram';
import {
  coffeeBayFactor,
  isSignalRed,
  leftEdgeAt,
  petrolAt,
  petrolBayFactor,
  potholeAt,
  roadCenter,
  roadElevation,
  roadWidth,
  roadYaw,
  setActiveRoadRoute,
  signalAt,
  upcomingSignal,
} from './sim';
import { getTexturePack } from './textures';

const PI = Math.PI;
const METAL = 0x454a4d;
const INK = 0x26282b;
const CREAM = 0xd6cdb8;

let shopMats: THREE.MeshLambertMaterial[] = [];
let facadeMats: THREE.MeshStandardMaterial[] = [];
let sidewalkMat: THREE.MeshStandardMaterial;
let curbMat: THREE.MeshStandardMaterial;
let sidewalkMats: THREE.MeshStandardMaterial[] = [];
let curbMats: THREE.MeshStandardMaterial[] = [];
let soilMat: THREE.MeshStandardMaterial;
let waterMat: THREE.MeshStandardMaterial;
let millMat: THREE.MeshStandardMaterial;
let pierMat: THREE.MeshStandardMaterial;
let glassTowerMat: THREE.MeshLambertMaterial;
let awningMats: THREE.MeshStandardMaterial[] = [];
let neonShopMat: THREE.MeshLambertMaterial;
let neonMallMat: THREE.MeshLambertMaterial;
let neonPinkMat: THREE.MeshBasicMaterial;
let neonCyanMat: THREE.MeshBasicMaterial;
let neonGoldMat: THREE.MeshBasicMaterial;
let neonBlueMat: THREE.MeshBasicMaterial;
let clockMat: THREE.MeshLambertMaterial;
let flyoverSignTex: THREE.CanvasTexture;
let mallSignTex: THREE.CanvasTexture;
let coffeeSignTex: THREE.CanvasTexture;
let petrolSignTex: THREE.CanvasTexture;
let busStopSignTex: THREE.CanvasTexture;
let gandhipuramSignTex: THREE.CanvasTexture;
let crossCutSignTex: THREE.CanvasTexture;
let loveCovaiSignTex: THREE.CanvasTexture;
let lakshmiMillsSignTex: THREE.CanvasTexture;
let tidelSignTex: THREE.CanvasTexture;
let marudhamalaiSignTex: THREE.CanvasTexture;
let raceCourseSignTex: THREE.CanvasTexture;
let nilgiriTeaSignTex: THREE.CanvasTexture;
let potholeTex: THREE.CanvasTexture;
let ballastMat: THREE.MeshStandardMaterial;
let railMat: THREE.MeshStandardMaterial;
let wallCreamMat: THREE.MeshStandardMaterial;
let wallGreenMat: THREE.MeshStandardMaterial;
let ready = false;

function makeFoliageSssMat(hex: number, rough = 0.86): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.02 });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float leafWrap = pow(clamp(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 1.8);
       outgoingLight += vec3(0.32, 0.36, 0.08) * leafWrap * 0.34;
       #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'foliage_sss_v1';
  return m;
}

let plainRoadMat: THREE.MeshStandardMaterial;
let palmBarkMat: THREE.MeshStandardMaterial;
let treeBarkMat: THREE.MeshStandardMaterial;
let palmFrondMat: THREE.MeshStandardMaterial;
let leafSprayMat: THREE.MeshStandardMaterial;
let gulmoharSprayMat: THREE.MeshStandardMaterial;
let coconutMat: THREE.MeshStandardMaterial;
let treePitMat: THREE.MeshStandardMaterial;
let catEyeMat: THREE.MeshBasicMaterial;
let grateMat: THREE.MeshStandardMaterial;

let curvedFrondGeo: THREE.BufferGeometry | null = null;
let leafCardGeo: THREE.BufferGeometry | null = null;

function initMaterials(): void {
  if (ready) return;
  ready = true;
  const pack = getTexturePack();
  const K = getKanpurPack();

  sharedMats.road.map = pack.asphaltCity;
  sharedMats.road.normalMap = pack.asphaltNormal;
  sharedMats.road.normalScale.set(0.2, 0.2);
  sharedMats.road.roughnessMap = pack.asphaltRoughness;
  sharedMats.road.roughness = 0.88;
  sharedMats.road.needsUpdate = true;

  sharedMats.roadHighway.map = pack.asphaltHighway;
  sharedMats.roadHighway.normalMap = pack.asphaltNormal;
  sharedMats.roadHighway.normalScale.set(0.18, 0.18);
  sharedMats.roadHighway.roughnessMap = pack.asphaltRoughness;
  sharedMats.roadHighway.roughness = 0.85;
  sharedMats.roadHighway.needsUpdate = true;

  shopMats = pack.shopAtlases.map((tex) => {
    const m = new THREE.MeshLambertMaterial({ map: tex });
    sharedMats.signs.push(m);
    return m;
  });

  facadeMats = K.facadeMats;

  sidewalkMats = [
    K.paverMat,      // Route 0: Gandhipuram warm terracotta interlocking pavers (Kanpur style!)
    K.paverSandMat,  // Route 1: Valankulam sandstone promenade
    K.paverMat,      // Route 2: Textile Corridor pavers
    K.paverMat,      // Route 3: Avinashi Hwy pavers
    new THREE.MeshStandardMaterial({
      map: pack.routeSidewalks[4],
      normalMap: pack.sidewalkNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.9,
      metalness: 0.02,
    }),
    K.paverTerraMat, // Route 5: Race Course terracotta jogging loop
    new THREE.MeshStandardMaterial({
      map: pack.routeSidewalks[6],
      normalMap: pack.sidewalkNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.9,
      metalness: 0.02,
    }),
  ];
  sidewalkMat = sidewalkMats[0];
  curbMats = pack.routeCurbs.map(
    (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0.04 }),
  );
  curbMats[0] = K.curbYellowBlackMat;
  curbMats[2] = K.curbYellowBlackMat;
  curbMats[3] = K.curbYellowBlackMat;
  curbMat = curbMats[0];
  glassTowerMat = new THREE.MeshLambertMaterial({ map: pack.glassTower });
  sharedMats.signs.push(glassTowerMat);
  soilMat = new THREE.MeshStandardMaterial({ map: pack.konguSoil, roughness: 0.98, metalness: 0 });
  waterMat = new THREE.MeshStandardMaterial({
    map: pack.waterLake,
    normalMap: pack.asphaltNormal,
    normalScale: new THREE.Vector2(0.14, 0.14),
    roughness: 0.12,
    metalness: 0.45,
    envMapIntensity: 1.35,
  });
  millMat = new THREE.MeshStandardMaterial({
    map: pack.millBrick,
    normalMap: pack.brickNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.88,
    metalness: 0.04,
  });
  pierMat = K.concreteRawMat;

  plainRoadMat = K.plainRoadMat;

  palmBarkMat = new THREE.MeshStandardMaterial({
    map: pack.palmBark,
    normalMap: pack.barkNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.92,
    metalness: 0.02,
  });
  treeBarkMat = new THREE.MeshStandardMaterial({
    map: pack.treeBark,
    normalMap: pack.barkNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.95,
    metalness: 0.02,
  });

  const addLeafTranslucency = (m: THREE.MeshStandardMaterial, tint: string, key: string) => {
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float leafWrap = pow(clamp(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 1.6);
         outgoingLight += vec3(${tint}) * leafWrap * 0.24;
         #include <opaque_fragment>`,
      );
    };
    m.customProgramCacheKey = () => key;
    return m;
  };

  palmFrondMat = addLeafTranslucency(
    new THREE.MeshStandardMaterial({
      map: pack.palmFrondTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.76,
      metalness: 0.02,
    }),
    '0.24, 0.34, 0.08',
    'palm_frond_sss_v2',
  );
  leafSprayMat = addLeafTranslucency(
    new THREE.MeshStandardMaterial({
      map: pack.leafClusterTex,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.02,
    }),
    '0.20, 0.32, 0.07',
    'leaf_spray_sss_v2',
  );
  gulmoharSprayMat = addLeafTranslucency(
    new THREE.MeshStandardMaterial({
      map: pack.gulmoharClusterTex,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.02,
    }),
    '0.36, 0.18, 0.06',
    'gulmohar_sss_v2',
  );
  coconutMat = new THREE.MeshStandardMaterial({ color: 0x4f6127, roughness: 0.68, metalness: 0.02 });
  treePitMat = new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.98, metalness: 0 });
  catEyeMat = new THREE.MeshBasicMaterial({ color: 0xffc438 });
  grateMat = new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.62, metalness: 0.65 });
  void makeFoliageSssMat;

  awningMats = [
    new THREE.MeshStandardMaterial({ map: pack.awningStripe('#a32a1d', '#f5eedc'), roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ map: pack.awningStripe('#126344', '#f2bd34'), roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ map: pack.awningStripe('#1f4c7a', '#f2f5f7'), roughness: 0.85 }),
  ];

  neonShopMat = new THREE.MeshLambertMaterial({ map: pack.neonShopAtlas });
  sharedMats.signs.push(neonShopMat);
  neonMallMat = new THREE.MeshLambertMaterial({ map: pack.neonMallFacade });
  sharedMats.signs.push(neonMallMat);
  neonPinkMat = new THREE.MeshBasicMaterial({ color: 0xff52c4 });
  neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x3ef2d8 });
  neonGoldMat = new THREE.MeshBasicMaterial({ color: 0xffd15c });
  neonBlueMat = new THREE.MeshBasicMaterial({ color: 0x56c2ff });
  clockMat = new THREE.MeshLambertMaterial({ map: pack.clockFace });
  sharedMats.signs.push(clockMat);

  flyoverSignTex = signTexture('காந்திபுரம் மேம்பாலம் · GANDHIPURAM FLYOVER', '#0e5c42', '#ffd86b');
  mallSignTex = signTexture('புரூக்ஃபீல்ட்ஸ் · BROOKEFIELDS', '#241136', '#ff7ae2');
  coffeeSignTex = signTexture('ஃபில்டர் காபி · FILTER COFFEE', '#0d5e42', '#ffd86b');
  petrolSignTex = signTexture('பெட்ரோல் · INDIAN PETROL', '#d9531e', '#ffffff');
  busStopSignTex = signTexture('பேருந்து நிறுத்தம் · BUS STOP', '#0d4e78', '#ffd86b');
  gandhipuramSignTex = signTexture('காந்திபுரம் பேருந்து நிலையம் · GANDHIPURAM CBS', '#0e5c42', '#f7f3e4');
  crossCutSignTex = signTexture('கிராஸ் கட் சாலை · CROSS CUT MARKET', '#7d1e1e', '#ffd86b');
  loveCovaiSignTex = signTexture('#LOVECOVAI · VALANKULAM LAKEFRONT', '#b81d38', '#ffffff');
  lakshmiMillsSignTex = signTexture('லக்ஷ்மி மில்ஸ் · LAKSHMI MILLS · 1910', '#5e2319', '#f5dfa0');
  tidelSignTex = signTexture('டைடல் பார்க் · TIDEL PARK COIMBATORE', '#0e3454', '#5ef2ff');
  marudhamalaiSignTex = signTexture('மருதமலை முருகன் கோவில் · MARUDHAMALAI', '#8f2419', '#ffe07a');
  raceCourseSignTex = signTexture('ரேஸ் கோர்ஸ் · RACE COURSE HERITAGE LOOP', '#2b4738', '#f5e1a4');
  nilgiriTeaSignTex = signTexture('நீலகிரி தேநீர் · NILGIRI MOUNTAIN TEA', '#165232', '#ffd86b');
  potholeTex = canvasTexture(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 12, 64, 64, 58);
    gr.addColorStop(0, 'rgba(14,12,10,0.96)');
    gr.addColorStop(0.62, 'rgba(32,28,24,0.88)');
    gr.addColorStop(0.84, 'rgba(84,74,60,0.48)');
    gr.addColorStop(1, 'rgba(84,74,60,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(64, 64, 58, 42, 0.2, 0, PI * 2);
    g.fill();
  });
  ballastMat = new THREE.MeshStandardMaterial({ color: 0x5c5349, roughness: 0.96 });
  railMat = new THREE.MeshStandardMaterial({ color: 0x80878f, roughness: 0.35, metalness: 0.8 });
  wallCreamMat = new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.85 });
  wallGreenMat = new THREE.MeshStandardMaterial({ color: 0x165e48, roughness: 0.72 });
}

function getCurvedFrondGeo(): THREE.BufferGeometry {
  if (curvedFrondGeo) return curvedFrondGeo;
  // Multi-segment gracefully arching V-creased palm frond blade along +X (length ~3.7 m)
  const segs = 7;
  const len = 3.7;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * len;
    const archY = Math.sin(t * 1.45) * 0.78 - t * t * 1.38;
    const halfW = 0.68 * (0.65 + 0.45 * Math.sin(t * PI));
    // Left leaflet edge, raised central rachis ridge, right leaflet edge
    positions.push(x, archY - 0.11, -halfW);
    positions.push(x, archY + 0.05, 0);
    positions.push(x, archY - 0.11, halfW);
    uvs.push(t, 0, t, 0.5, t, 1);
  }
  for (let i = 0; i < segs; i++) {
    const b = i * 3;
    indices.push(b, b + 3, b + 1, b + 1, b + 3, b + 4);
    indices.push(b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.shared = true;
  curvedFrondGeo = geo;
  return geo;
}

function getLeafCardGeo(): THREE.BufferGeometry {
  if (leafCardGeo) return leafCardGeo;
  // Slightly domed organic foliage spray card (never looks like a flat billboard slab)
  const geo = new THREE.PlaneGeometry(2.55, 2.35, 2, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const dome = 0.36 - (px * px + py * py) * 0.16;
    pos.setZ(i, dome);
  }
  geo.computeVertexNormals();
  geo.userData.shared = true;
  leafCardGeo = geo;
  return geo;
}

const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 7);
unitCylGeo.userData.shared = true;
const unitSphGeo = new THREE.SphereGeometry(1, 6, 5);
unitSphGeo.userData.shared = true;
const treePitGeo = new THREE.BoxGeometry(1.55, 0.08, 1.55);
treePitGeo.userData.shared = true;
const pineTrunkGeo = new THREE.CylinderGeometry(0.11, 0.22, 1, 7);
pineTrunkGeo.userData.shared = true;
const pineConeGeos = [
  new THREE.ConeGeometry(1.85, 2.6, 7),
  new THREE.ConeGeometry(1.43, 2.35, 7),
  new THREE.ConeGeometry(1.01, 2.1, 7),
];
pineConeGeos.forEach((cg) => { cg.userData.shared = true; });
let pineMatA: THREE.MeshStandardMaterial | null = null;
let pineMatB: THREE.MeshStandardMaterial | null = null;

export function buildRealisticTree(
  x: number,
  z: number,
  species: 'palm' | 'rain' | 'gulmohar',
  seed = 1,
  baseY = 0.16,
): THREE.Group {
  initMaterials();
  const g = new THREE.Group();
  g.position.set(x, baseY, z);
  const h = (n: number) => {
    const v = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  if (species === 'palm') {
    const leanAngle = h(1) * PI * 2;
    const leanAmt = 0.45 + h(2) * 0.55;
    const height = 6.8 + h(3) * 2.1;
    const segs = 6;
    let px = 0;
    let py = 0;
    let pz = 0;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const rBot = (i === 0 ? 0.31 : 0.23 - t0 * 0.085);
      const rTop = 0.22 - t1 * 0.085;
      const nx = Math.cos(leanAngle) * leanAmt * t1 * t1;
      const nz = Math.sin(leanAngle) * leanAmt * t1 * t1;
      const ny = height * t1;
      const dx = nx - px;
      const dy = ny - py;
      const dz = nz - pz;
      const segLen = Math.hypot(dx, dy, dz) + 0.06;
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, segLen, 9),
        palmBarkMat,
      );
      seg.position.set((px + nx) * 0.5, (py + ny) * 0.5, (pz + nz) * 0.5);
      seg.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(dx, dy, dz).normalize(),
      );
      seg.castShadow = true;
      seg.receiveShadow = true;
      g.add(seg);
      px = nx;
      py = ny;
      pz = nz;
    }

    // Crown shaft & cluster of green coconuts
    const crown = new THREE.Group();
    crown.position.set(px, py - 0.15, pz);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.55, 8), coconutMat);
    crown.add(shaft);
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * PI * 2 + h(4);
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), coconutMat);
      nut.position.set(Math.cos(ca) * 0.18, -0.06, Math.sin(ca) * 0.18);
      crown.add(nut);
    }

    // 9 arching pinnate palm fronds in 2 realistic crown tiers (shared geometry, zero shadow alpha-discard cost)
    const frondGeo = getCurvedFrondGeo();
    for (let i = 0; i < 9; i++) {
      const tier = i < 4 ? 0 : 1;
      const yaw = ((i - tier * 4) / (tier === 0 ? 4 : 5)) * PI * 2 + tier * 0.42 + h(10 + i) * 0.35;
      const pitch = tier === 0 ? 0.38 + h(20 + i) * 0.22 : -0.14 + h(30 + i) * 0.2;
      const frond = new THREE.Mesh(frondGeo, palmFrondMat);
      frond.position.y = tier === 0 ? 0.22 : 0.08;
      frond.rotation.order = 'YXZ';
      frond.rotation.y = yaw;
      frond.rotation.z = pitch;
      frond.scale.setScalar(0.88 + h(40 + i) * 0.28);
      crown.add(frond);
    }
    g.add(crown);
    return g;
  }

  // Coimbatore Rain Tree / Neem / Flame Gulmohar with soil pit, buttressed trunk, forked limbs & alpha-cutout leaf sprays
  const isGulmohar = species === 'gulmohar';
  const leafMat = isGulmohar ? gulmoharSprayMat : leafSprayMat;

  // Compact sidewalk concrete soil pit rim grounded flush (shared geometry)
  const pit = new THREE.Mesh(treePitGeo, treePitMat);
  pit.position.y = 0.02;
  pit.receiveShadow = true;
  g.add(pit);

  const trunkH = 2.9 + h(1) * 0.85;
  const trunkBaseR = 0.32 + h(2) * 0.06;
  const leanX = (h(4) - 0.5) * 0.26;
  const leanZ = (h(5) - 0.5) * 0.26;

  // Flared root collar
  const root = new THREE.Mesh(unitCylGeo, treeBarkMat);
  root.scale.set(trunkBaseR * 1.35, 0.65, trunkBaseR * 1.35);
  root.position.y = 0.3;
  root.receiveShadow = true;
  g.add(root);

  // Main gnarled bark trunk
  const trunk = new THREE.Mesh(unitCylGeo, treeBarkMat);
  trunk.scale.set(trunkBaseR * 0.82, trunkH, trunkBaseR * 0.82);
  trunk.position.set(leanX * 0.5, trunkH * 0.5 + 0.2, leanZ * 0.5);
  trunk.rotation.z = -leanX * 0.25;
  trunk.rotation.x = leanZ * 0.25;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 4 forked woody limbs radiating outward to support the wide tropical canopy
  const forkY = trunkH + 0.05;
  const limbCount = 4;
  const cardGeo = getLeafCardGeo();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < limbCount; i++) {
    const a = (i / limbCount) * PI * 2 + h(10 + i) * 0.45;
    const spread = 1.6 + h(20 + i) * 0.9;
    const reachY = 1.7 + h(30 + i) * 0.9;
    const end = new THREE.Vector3(leanX + Math.cos(a) * spread, forkY + reachY, leanZ + Math.sin(a) * spread);
    const start = new THREE.Vector3(leanX, forkY - 0.12, leanZ);
    const dir = end.clone().sub(start);
    const limbLen = dir.length();
    const limb = new THREE.Mesh(unitCylGeo, treeBarkMat);
    limb.scale.set(0.11, limbLen, 0.11);
    limb.position.copy(start).addScaledVector(dir, 0.5);
    limb.quaternion.setFromUnitVectors(up, dir.normalize());
    g.add(limb);

    // 2 crossed domed alpha-cutout leaf spray cards per limb tip for rich multi-angle volumetric foliage
    for (let k = 0; k < 2; k++) {
      const card = new THREE.Mesh(cardGeo, leafMat);
      card.position.set(
        end.x + (h(40 + i * 5 + k) - 0.5) * 0.72,
        end.y + 0.15 + k * 0.3,
        end.z + (h(50 + i * 5 + k) - 0.5) * 0.72,
      );
      card.rotation.order = 'YXZ';
      card.rotation.y = a + k * 1.45 + h(60 + i + k) * 0.4;
      card.rotation.x = -0.58 - k * 0.28 + (h(70 + i + k) - 0.5) * 0.3;
      card.scale.setScalar(0.95 + h(80 + i + k) * 0.36);
      card.receiveShadow = true;
      g.add(card);
    }
  }

  // Central crown dome cluster tying the canopy together seamlessly from above and behind
  for (let c = 0; c < 3; c++) {
    const topCard = new THREE.Mesh(cardGeo, leafMat);
    topCard.position.set(
      leanX + (h(90 + c) - 0.5) * 0.9,
      forkY + 2.35 + c * 0.22,
      leanZ + (h(95 + c) - 0.5) * 0.9,
    );
    topCard.rotation.order = 'YXZ';
    topCard.rotation.y = (c / 3) * PI + h(99 + c) * 0.5;
    topCard.rotation.x = -PI * 0.42 + (h(102 + c) - 0.5) * 0.25;
    topCard.scale.setScalar(1.12 + h(106 + c) * 0.25);
    topCard.receiveShadow = true;
    g.add(topCard);
  }
  return g;
}

function buildTree(g: THREE.Group, x: number, z: number, palm = false, seed = 1): void {
  const species: 'palm' | 'rain' | 'gulmohar' = palm ? 'palm' : seed % 5 === 0 ? 'gulmohar' : 'rain';
  g.add(buildRealisticTree(x, z, species, seed, 0.16));
}

function buildLampPole(b: PartBatch, x: number, z: number, dir: number): void {
  b.cyl(METAL, x, 3.1, z, 0.09, 6.2, 0, 0, 0, 0.07, 6);
  b.box(METAL, x - dir * 0.58, 6.1, z, 1.25, 0.09, 0.09);
  b.box(sharedMats.light, x - dir * 1.05, 6.02, z, 0.36, 0.08, 0.18);
}

// Explicit upward-facing (+Y normal, CCW from above) curved ribbon geometry
function buildUpwardRibbonGeo(
  startS: number,
  leftAt: (s: number) => number,
  rightAt: (s: number) => number,
  yLeft: number,
  uScale = 1,
  vDiv = 12,
  segs = 12,
  route = 0,
  yRight = yLeft,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const at = startS + (24 * i) / segs;
    const cx = roadCenter(at);
    const e = roadElevation(at, route);
    const z = -at;
    const v = at / vDiv;
    positions.push(cx + leftAt(at), yLeft + e, z);
    uvs.push(0, v);
    positions.push(cx + rightAt(at), yRight + e, z);
    uvs.push(uScale, v);
  }
  for (let i = 0; i < segs; i++) {
    const b = i * 2;
    // CCW viewed from +Y: (b, b+1, b+3) and (b, b+3, b+2) => normal (0, +1, 0)
    indices.push(b, b + 1, b + 3, b, b + 3, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function roadPitch(s: number, route: number): number {
  if (route !== 4 && route !== 6) return 0;
  return Math.atan2(roadElevation(s + 1, route) - roadElevation(s - 1, route), 2);
}

function makeRoadStrip(startS: number, isHighway = false, route = isHighway ? 3 : 0): THREE.Mesh {
  // Keep city road width strictly [-roadWidth, +roadWidth] so painted lane markings stay locked to traffic lanes!
  const K = getKanpurPack();
  const segs = route === 4 || route === 6 || route === 3 ? 16 : 12;
  const geo = buildUpwardRibbonGeo(
    startS,
    (at) => (isHighway ? -7.4 : -roadWidth(at)),
    (at) => (isHighway ? 7.4 : roadWidth(at)),
    0,
    1,
    12,
    segs,
    route,
  );
  const roadMat = isHighway ? K.routeRoadMats[3] : K.routeRoadMats[route] || sharedMats.road;
  const mesh = new THREE.Mesh(geo, roadMat);
  mesh.receiveShadow = true;
  return mesh;
}

function makeCurvedRibbon(
  startS: number,
  leftAt: (s: number) => number,
  rightAt: (s: number) => number,
  yLeft: number,
  mat: THREE.Material,
  uScale = 1,
  vDiv = 6,
  segs = 12,
  route = 0,
  yRight = yLeft,
): THREE.Mesh {
  const geo = buildUpwardRibbonGeo(startS, leftAt, rightAt, yLeft, uScale, vDiv, segs, route, yRight);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function makeCurvedCurbWall(
  startS: number,
  offsetAt: (s: number) => number,
  width: number,
  yBottom: number,
  yTop: number,
  mat: THREE.Material,
  vDiv = 4,
  segs = 12,
  route = 0,
): THREE.Mesh {
  const hw = width * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vtx = 0;

  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    v0: number,
    v1: number,
  ) => {
    positions.push(...a, ...b, ...c, ...d);
    uvs.push(0, v0, 1, v0, 1, v1, 0, v1);
    indices.push(vtx, vtx + 1, vtx + 2, vtx, vtx + 2, vtx + 3);
    vtx += 4;
  };

  for (let i = 0; i < segs; i++) {
    const s0 = startS + (24 * i) / segs;
    const s1 = startS + (24 * (i + 1)) / segs;
    const x0 = roadCenter(s0) + offsetAt(s0);
    const x1 = roadCenter(s1) + offsetAt(s1);
    const e0 = roadElevation(s0, route);
    const e1 = roadElevation(s1, route);
    const z0 = -s0;
    const z1 = -s1;
    const v0 = s0 / vDiv;
    const v1 = s1 / vDiv;

    // Top face
    pushQuad([x0 - hw, yTop + e0, z0], [x0 + hw, yTop + e0, z0], [x1 + hw, yTop + e1, z1], [x1 - hw, yTop + e1, z1], v0, v1);
    // Left vertical face
    pushQuad([x0 - hw, yBottom + e0, z0], [x0 - hw, yTop + e0, z0], [x1 - hw, yTop + e1, z1], [x1 - hw, yBottom + e1, z1], v0, v1);
    // Right vertical face
    pushQuad([x0 + hw, yTop + e0, z0], [x0 + hw, yBottom + e0, z0], [x1 + hw, yBottom + e1, z1], [x1 + hw, yTop + e1, z1], v0, v1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function makeCoffeeKiosk(b: PartBatch, s: number): void {
  const pack = getTexturePack();
  const cx = roadCenter(s);
  const yaw = roadYaw(s);
  const kg = new THREE.Group();
  kg.position.set(cx, 0, -s);
  kg.rotation.y = yaw;
  const kb = new PartBatch();
  const x = -9.65;
  // Deep concrete plinth extending below grade so kiosks never float on Marudhamalai or Ooty hills
  kb.box(0x52575c, x, -0.82, 0, 2.35, 1.96, 5.2);
  // Detailed green & cream filter coffee stall
  kb.box(0x136a4a, x, 1.32, 0, 2.0, 2.64, 4.8);
  kb.box(0xf0e8d0, x + 0.96, 0.98, 0, 0.56, 0.12, 4.2);
  kb.box(0x0c4c34, x + 0.55, 2.74, 0, 3.0, 0.24, 5.2);
  kb.box(0xf5b92a, x + 2.04, 2.74, 0, 0.08, 0.28, 5.22);
  // Striped awning front
  kb.box(awningMats[1], x + 1.5, 2.48, 0, 1.2, 0.1, 4.9, 0, 0, -0.35);
  // Signage & menu board
  kb.plane(coffeeSignTex, x + 2.05, 2.98, 0, 4.2, 0.62, PI / 2, 0, true);
  kb.plane(pack.coffeeMenu, x + 1.02, 1.72, 0, 2.0, 0.96, PI / 2, 0, true);
  // Brass filter coffee urns + steaming stainless tea boiler drum
  kb.cyl(0xd9a133, x + 1.02, 1.2, -0.9, 0.15, 0.36, 0, 0, 0, 0.13, 12, 0.2, 0.9);
  kb.cyl(0xc8d0d6, x + 1.02, 1.15, 0.6, 0.13, 0.28, 0, 0, 0, 0.11, 12, 0.2, 0.9);
  kb.cyl(0xb8c2cc, x + 1.02, 1.24, 1.48, 0.2, 0.48, 0, 0, 0, 0.18, 12, 0.18, 0.85);
  kb.cyl(0x282a2c, x + 1.02, 0.98, 1.48, 0.22, 0.08, 0, 0, 0, 0.22, 12);
  // Marigold garland accent
  for (let mz = -2.1; mz <= 2.1; mz += 0.42) {
    kb.oval(mz % 0.84 === 0 ? 0xf59e0b : 0xfacc15, x + 2.0, 2.58, mz, 0.09, 0.09, 0.09);
  }
  kg.add(kb.bake(false, true));
  b.addObj(kg);
}

function makeFlowerCart(g: THREE.Group, x: number, y: number, z: number, yaw: number): void {
  const cg = new THREE.Group();
  cg.position.set(x, y, z);
  cg.rotation.y = yaw;
  const cb = new PartBatch();
  // Wooden pushcart frame & spoked wheels
  cb.box(0x6e4322, 0, 0.78, 0, 1.25, 0.12, 2.25);
  cb.box(0x523117, 0, 0.88, -1.08, 1.26, 0.18, 0.08);
  cb.box(0x523117, 0, 0.88, 1.08, 1.26, 0.18, 0.08);
  cb.box(0x523117, -0.58, 0.88, 0, 0.08, 0.18, 2.16);
  cb.box(0x523117, 0.58, 0.88, 0, 0.08, 0.18, 2.16);
  for (const dz of [-0.52, 0.52]) {
    cb.cyl(0x2d241c, -0.66, 0.36, dz, 0.34, 0.06, 0, 0, PI / 2, 0.34, 12);
    cb.cyl(0x2d241c, 0.66, 0.36, dz, 0.34, 0.06, 0, 0, PI / 2, 0.34, 12);
  }
  // Striped umbrella poles & shade canopy
  for (const [px, pz] of [[-0.56, -0.98], [0.56, -0.98], [-0.56, 0.98], [0.56, 0.98]]) {
    cb.cyl(0x4a3b2c, px, 1.48, pz, 0.032, 1.3);
  }
  cb.box(awningMats[0], 0, 2.14, 0, 1.46, 0.08, 2.42, 0, 0, 0.08);
  // Overflowing mounds of jasmine (malli poo), marigold orange, yellow & rose garlands!
  const heaps: Array<[number, number, number]> = [
    [0xf7f5eb, -0.68, 0.32],
    [0xf97316, -0.22, 0.34],
    [0xfacc15, 0.24, 0.3],
    [0xe11d48, 0.68, 0.28],
  ];
  for (const [col, hz, hr] of heaps) {
    cb.oval(col, 0, 0.96, hz, 0.42, hr, 0.26);
  }
  // Hanging marigold strings from front edge
  for (let hz = -0.9; hz <= 0.9; hz += 0.36) {
    cb.cyl(hz % 0.72 === 0 ? 0xf59e0b : 0xfacc15, 0.68, 1.72, hz, 0.055, 0.68, 0, 0, 0, 0.045, 7);
  }
  cg.add(cb.bake(false, true));
  g.add(cg);
}

function makeSpinningFan(g: THREE.Group, x: number, y: number, z: number, yaw: number, fans: THREE.Object3D[]): void {
  const fg = new THREE.Group();
  fg.position.set(x, y, z);
  fg.rotation.y = yaw;
  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.16, 12),
    new THREE.MeshStandardMaterial({ color: 0x383d42, roughness: 0.62, metalness: 0.4 }),
  );
  housing.rotation.z = PI / 2;
  fg.add(housing);
  const rotor = new THREE.Group();
  rotor.position.x = 0.09;
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.45, metalness: 0.6 });
  for (let i = 0; i < 4; i++) {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.09), bladeMat);
    bl.rotation.x = (i / 4) * PI * 2;
    bl.position.set(0, Math.cos((i / 4) * PI * 2) * 0.16, Math.sin((i / 4) * PI * 2) * 0.16);
    rotor.add(bl);
  }
  fg.add(rotor);
  g.add(fg);
  fans.push(rotor);
}

function makeTempleGopuram(g: THREE.Group, b: PartBatch, x: number, y: number, z: number): void {
  // Authentic South-Indian Dravidian Marudhamalai Murugan Temple Complex:
  // Deep granite cliff plinth, red-and-white thiruman courtyard walls, pillared mandapam,
  // 7-tier sculpted Rajagopuram with arched kudu niches, sala shikhara roof, golden kalasams,
  // brass kodimaram flagstaff & sacred Murugan Vel crest!
  const graniteDark = 0x45433e;
  const graniteLight = 0x6b675e;
  const templeIvory = 0xf2e8cf;
  const templeRed = 0xa82e24;
  const templeSaffron = 0xdf822c;
  const templeTeal = 0x165e48;
  const templeCyan = 0x267978;
  const goldMat = 0xf5c036;
  const goldBright = 0xffe06b;

  // 1. Massive sculpted granite cliff plinth extending well below downhill road level (-4.2 m)
  b.box(graniteDark, x + 1.2, y - 3.0, z, 15.6, 6.0, 20.6);
  b.box(graniteLight, x + 0.4, y + 0.25, z, 13.8, 0.85, 18.8);
  b.box(templeIvory, x + 0.2, y + 0.72, z, 13.2, 0.28, 18.2);

  // 2. Red-and-white (thiruman) striped sacred compound parapet walls framing the courtyard
  for (const wz of [-8.8, 8.8]) {
    b.box(templeIvory, x + 0.2, y + 1.55, z + wz, 12.6, 1.4, 0.55);
    b.box(templeRed, x + 0.2, y + 1.55, z + wz, 12.7, 0.34, 0.58);
    b.box(templeRed, x + 0.2, y + 2.15, z + wz, 12.8, 0.2, 0.62);
  }
  // Front courtyard flanking wall segments (leaving wide open staircase gateway in center!)
  for (const wz of [-5.8, 5.8]) {
    b.box(templeIvory, x - 5.9, y + 1.55, z + wz, 0.55, 1.4, 6.2);
    b.box(templeRed, x - 5.9, y + 1.55, z + wz, 0.58, 0.34, 6.3);
    b.box(templeRed, x - 5.9, y + 2.15, z + wz, 0.62, 0.2, 6.4);
  }
  // Corner carved temple wall lamp posts with glowing diya globes
  for (const wz of [-8.8, -2.9, 2.9, 8.8]) {
    b.box(templeIvory, x - 5.9, y + 2.0, z + wz, 0.78, 2.35, 0.78);
    b.box(templeSaffron, x - 5.9, y + 3.25, z + wz, 0.92, 0.22, 0.92);
    b.oval(goldBright, x - 5.9, y + 3.55, z + wz, 0.22, 0.24, 0.22);
  }

  // 3. Tall golden brass Kodimaram (temple flagstaff) & sacred Murugan Vel spear inside front plaza
  const fx = x - 3.6;
  b.box(templeIvory, fx, y + 1.25, z - 4.1, 1.15, 0.9, 1.15);
  b.box(templeRed, fx, y + 1.72, z - 4.1, 1.0, 0.18, 1.0);
  b.cyl(goldMat, fx, y + 5.2, z - 4.1, 0.11, 7.2, 0, 0, 0, 0.08, 10);
  b.box(goldBright, fx + 0.36, y + 8.3, z - 4.1, 0.68, 0.36, 0.08);
  // Iconic Vel spear leaf crest on opposite side of the gateway
  b.box(templeIvory, fx, y + 1.25, z + 4.1, 1.15, 0.9, 1.15);
  b.cyl(goldMat, fx, y + 4.1, z + 4.1, 0.08, 4.8, 0, 0, 0, 0.08, 8);
  b.oval(goldBright, fx, y + 6.95, z + 4.1, 0.36, 0.85, 0.14);

  // 4. Pillared Granite Mandapam Base & Recessed Sanctum Gateway
  const gx = x + 1.2;
  b.box(graniteLight, gx, y + 2.95, z, 8.2, 4.3, 12.2);
  // Striped thiruman granite podium trim
  b.box(templeRed, gx - 4.12, y + 1.55, z, 0.14, 0.42, 12.3);
  b.box(templeIvory, gx - 4.12, y + 2.0, z, 0.14, 0.32, 12.3);
  // Recessed dark gateway portal with warm sanctuary glow & ornate brass door frame
  b.box(0x160e0a, gx - 3.92, y + 2.6, z, 0.55, 3.6, 2.85);
  b.box(goldMat, gx - 4.02, y + 4.42, z, 0.42, 0.32, 3.45);
  b.box(goldMat, gx - 4.02, y + 2.6, z - 1.55, 0.4, 3.55, 0.3);
  b.box(goldMat, gx - 4.02, y + 2.6, z + 1.55, 0.4, 3.55, 0.3);
  b.box(sharedMats.light, gx - 3.72, y + 2.35, z, 0.18, 2.1, 1.35);
  // Sculpted mandapam portico pilasters along front facade
  for (const pz of [-4.8, -3.1, 3.1, 4.8]) {
    b.box(templeIvory, gx - 4.22, y + 2.95, z + pz, 0.48, 4.1, 0.56);
    b.box(templeSaffron, gx - 4.26, y + 4.68, z + pz, 0.62, 0.34, 0.72);
  }
  // Ornate projecting base cornice (kapota) with golden rim
  b.box(templeIvory, gx, y + 5.25, z, 9.0, 0.55, 13.0);
  b.box(templeTeal, gx, y + 5.62, z, 9.35, 0.24, 13.35);
  b.box(goldMat, gx - 4.65, y + 5.62, z, 0.16, 0.28, 13.38);

  // 5. Grand 7-tier sculpted Dravidian Rajagopuram with pilasters, cornices & corner kuta domes
  const tiers = 7;
  const palette = [templeIvory, templeRed, templeSaffron, templeIvory, templeTeal, templeSaffron, templeIvory];
  const trimPalette = [templeTeal, goldMat, templeRed, templeCyan, goldMat, templeTeal, goldMat];
  let curY = y + 5.74;
  for (let t = 0; t < tiers; t++) {
    const frac = t / (tiers - 1);
    const tw = 6.9 - frac * 3.85;
    const td = 9.8 - frac * 4.5;
    const th = 2.05 - frac * 0.48;
    const cy = curY + th * 0.5;
    const bodyCol = palette[t % palette.length];
    const trimCol = trimPalette[t % trimPalette.length];

    // Core tier masonry
    b.box(bodyCol, gx, cy, z, tw, th, td);

    // Repeating sculpted vertical pilasters & recessed central arched kudu niche
    const nicheW = Math.min(td * 0.28, 1.85);
    b.box(trimCol, gx - tw * 0.5 - 0.12, cy, z, 0.24, th * 0.88, nicheW);
    b.box(goldBright, gx - tw * 0.5 - 0.22, cy + th * 0.08, z, 0.12, th * 0.46, nicheW * 0.48);
    // Flanking miniature shrine pilasters
    for (const side of [-1, 1]) {
      const pz = side * td * 0.34;
      b.box(templeIvory, gx - tw * 0.5 - 0.1, cy, z + pz, 0.22, th * 0.86, 0.52);
      b.box(templeRed, gx - tw * 0.5 - 0.12, cy + th * 0.32, z + pz, 0.24, 0.22, 0.62);
      // Corner kuta dome crests accentuating authentic Dravidian stepped silhouette
      b.oval(trimCol, gx - tw * 0.46, curY + th + 0.28, z + side * td * 0.46, 0.42 - frac * 0.12, 0.34, 0.42 - frac * 0.12);
      b.oval(trimCol, gx + tw * 0.46, curY + th + 0.28, z + side * td * 0.46, 0.42 - frac * 0.12, 0.34, 0.42 - frac * 0.12);
    }

    // Overhanging kapota cornice band tying each tier together
    b.box(trimCol, gx, curY + th + 0.14, z, tw + 0.56, 0.28, td + 0.56);
    curY += th + 0.28;
  }

  // 6. Iconic curved barrel-vaulted Sala Shikhara roof + 5 gleaming golden Kalasam finials!
  const shW = 2.65;
  const shD = 5.4;
  b.box(templeTeal, gx, curY + 0.35, z, shW + 0.3, 0.72, shD + 0.3);
  b.oval(goldMat, gx, curY + 1.15, z, shW * 0.56, 1.05, shD * 0.52);
  b.box(templeRed, gx, curY + 1.98, z, 0.55, 0.32, shD * 0.78);
  const kalasamCount = 5;
  for (let k = 0; k < kalasamCount; k++) {
    const kz = (k - (kalasamCount - 1) * 0.5) * 0.96;
    const scale = k === 2 ? 1.25 : k === 1 || k === 3 ? 1.05 : 0.88;
    const kh = 0.68 * scale;
    const baseY = curY + 2.08;
    b.cyl(goldBright, gx, baseY + kh * 0.5, z + kz, 0.11 * scale, kh, 0, 0, 0, 0.04, 8, 0.28, 0.95);
    b.oval(goldBright, gx, baseY + kh + 0.07 * scale, z + kz, 0.11 * scale, 0.13 * scale, 0.11 * scale);
  }

  // 7. Warm subtle floodlight wash illuminating the Rajagopuram front face at dusk/night
  for (const lz of [-3.4, 3.4]) {
    b.box(0x28302c, gx - 5.2, y + 0.92, z + lz, 0.52, 0.32, 0.65);
    b.box(sharedMats.light, gx - 4.92, y + 1.12, z + lz, 0.22, 0.18, 0.58);
  }
  // Ornate sanctuary plaque centered cleanly on the ivory cornice band
  b.plane(marudhamalaiSignTex, gx - 4.74, y + 5.24, z, 5.8, 0.48, -PI / 2, 0, true);
  void g;
}

function makePineOrEucalyptus(x: number, y: number, z: number, seed: number): THREE.Group {
  if (!pineMatA) pineMatA = new THREE.MeshStandardMaterial({ color: 0x264838, roughness: 0.9 });
  if (!pineMatB) pineMatB = new THREE.MeshStandardMaterial({ color: 0x315946, roughness: 0.9 });
  const tg = new THREE.Group();
  tg.position.set(x, y, z);
  const h = 7.2 + ((seed * 19) % 4) * 1.1;
  const trunk = new THREE.Mesh(pineTrunkGeo, treeBarkMat);
  trunk.scale.set(1, h * 0.65, 1);
  trunk.position.y = h * 0.32;
  tg.add(trunk);
  const foliageMat = seed % 2 === 0 ? pineMatA : pineMatB;
  for (let tier = 0; tier < 3; tier++) {
    const cone = new THREE.Mesh(pineConeGeos[tier], foliageMat);
    cone.position.y = h * 0.48 + tier * 1.35;
    tg.add(cone);
  }
  return tg;
}

function makePetrolBunk(b: PartBatch, s: number): void {
  const cx = roadCenter(s);
  const yaw = roadYaw(s);
  const pg = new THREE.Group();
  pg.position.set(cx, 0, -s);
  pg.rotation.y = yaw;
  const pb = new PartBatch();
  const x = -10.65;

  // Solid concrete apron foundation seated cleanly behind the bay curb and descending below grade
  pb.box(0x52575c, x - 0.15, -0.82, 0, 4.8, 1.64, 11.4);
  // Classic orange/blue Coimbatore roadside petrol bunk canopy & pillars
  pb.box(0x164a8a, x + 0.5, 4.18, 0, 4.8, 0.52, 10.6);
  pb.box(0xe85d1a, x + 2.86, 4.18, 0, 0.14, 0.56, 10.64);
  pb.box(0xffffff, x + 2.86, 3.84, 0, 0.14, 0.12, 10.64);
  for (const pz of [-4.2, 4.2]) {
    pb.box(0xe8e4da, x + 1.8, 2.08, pz, 0.34, 4.16, 0.34);
    pb.box(0xe85d1a, x + 1.8, 1.0, pz, 0.38, 0.52, 0.38);
  }
  // Fuel island + two petrol dispensers
  pb.box(0xd9d4c6, x + 0.9, 0.18, 0, 1.6, 0.36, 6.2);
  for (const dz of [-1.7, 1.7]) {
    pb.box(0xd9531e, x + 0.9, 1.15, dz, 0.56, 1.68, 0.62);
    pb.box(0x164a8a, x + 1.2, 1.45, dz, 0.06, 0.42, 0.48);
    pb.box(0x111820, x + 1.22, 1.45, dz, 0.04, 0.24, 0.34);
  }
  // Small cashier cabin behind island
  pb.box(0xf2efe6, x - 1.35, 1.55, 0, 2.4, 3.1, 5.2);
  pb.box(0x164a8a, x - 1.35, 3.22, 0, 2.6, 0.26, 5.4);
  // Warm canopy lights + signage
  pb.box(sharedMats.light, x + 0.6, 3.88, -2.5, 0.7, 0.08, 2.2);
  pb.box(sharedMats.light, x + 0.6, 3.88, 2.5, 0.7, 0.08, 2.2);
  pb.plane(petrolSignTex, x + 2.94, 4.18, 0, 6.8, 0.58, PI / 2, 0, true);
  pg.add(pb.bake(false, true));
  b.addObj(pg);
}

function makeBusStopShelter(g: THREE.Group, s: number, idleCrowd: THREE.Group[]): void {
  const cx = roadCenter(s);
  const yaw = roadYaw(s);
  const lEdge = leftEdgeAt(s);
  const sg = new THREE.Group();
  sg.position.set(cx, 0, -s);
  sg.rotation.y = yaw;
  const sb = new PartBatch();
  const bx = -lEdge - 2.35;

  // Concrete kerb pad, back panel, cantilevered roof & bench
  sb.box(0x165e48, bx - 0.85, 1.35, 0, 0.14, 2.55, 5.4);
  sb.box(0xe9e4d6, bx - 0.85, 2.55, 0, 0.18, 0.24, 5.5);
  sb.box(0x0d4e78, bx + 0.1, 2.66, 0, 2.1, 0.14, 5.8, 0, 0, -0.06);
  sb.box(0xf5b92a, bx + 1.12, 2.62, 0, 0.08, 0.16, 5.82);
  // Roof posts
  for (const pz of [-2.4, 2.4]) {
    sb.cyl(METAL, bx + 0.85, 1.38, pz, 0.07, 2.5);
  }
  // Bench
  sb.box(0x6e472a, bx - 0.35, 0.62, 0, 0.52, 0.09, 3.8);
  // Illuminated shelter sign & warm under-canopy bulb
  sb.plane(busStopSignTex, bx + 0.2, 2.95, 0, 3.8, 0.68, PI / 2, 0, true);
  sb.box(sharedMats.light, bx + 0.15, 2.52, 0, 0.35, 0.08, 1.8);
  sg.add(sb.bake(false, true));

  // Commuter queue facing the approaching lane!
  for (let i = 0; i < 3; i++) {
    const ped = buildPedestrian(Math.floor(s) + i * 7 + 3);
    ped.position.set(bx + 0.65 + (i % 2) * 0.28, 0.16, -1.6 + i * 1.55);
    ped.rotation.y = PI / 2 + (i - 1) * 0.14;
    ped.userData.phase = i * 1.9 + s * 0.13;
    sg.add(ped);
    idleCrowd.push(ped);
  }
  g.add(sg);
}

function makeShopBlock(
  g: THREE.Group,
  b: PartBatch,
  cx: number,
  side: number,
  s: number,
  route: number,
  id: number,
  localZ = -s,
): void {
  const wEdge = roadWidth(s);
  const baseW = 5.6;
  const h = 6.2 + ((id * 17 + (side > 0 ? 5 : 11)) % 4) * 2.4;
  const x = cx + side * (wEdge + 4.4 + baseW * 0.5);
  const z = localZ;

  // Textured multi-story facade (brick mill on Route 2 industrial blocks!)
  const facadeMat =
    route === 2 && id % 3 === 1
      ? millMat
      : facadeMats[(id + (side > 0 ? 1 : 0)) % facadeMats.length];
  const building = new THREE.Mesh(new THREE.BoxGeometry(baseW, h, 21.8), facadeMat);
  building.position.set(x, h / 2, z);
  building.receiveShadow = true;
  g.add(building);

  // Parapet cornice & rooftop water tank (authentic Indian skyline!)
  b.box(CREAM, x, h + 0.28, z, baseW + 0.24, 0.56, 22.1, 0, 0, 0, 0.9);
  if ((id + side) % 2 === 0) {
    b.cyl(0x1e2226, x + side * 0.6, h + 1.25, z - 4, 0.72, 1.35, 0, 0, 0, 0.72, 10, 0.55);
  }

  // Striped cloth shop awning over sidewalk
  const awnMat = awningMats[(id + (side > 0 ? 1 : 0)) % awningMats.length];
  b.box(awnMat, x - side * (baseW * 0.5 + 0.62), 3.25, z, 1.35, 0.08, 19.6, 0, 0, side * 0.34);

  // Crisp Tamil + English bilingual signboard slice (alternating glowing RS Puram neon!)
  const useNeon = (route === 0 || route === 1) && (id + (side > 0 ? 1 : 0)) % 3 === 0;
  const atlasMat = useNeon ? neonShopMat : shopMats[route] || shopMats[0];
  const slots = useNeon ? 8 : 12;
  const shopIdx = Math.abs(id * 3 + (side > 0 ? 7 : 0)) % slots;
  const boardGeo = new THREE.PlaneGeometry(9.2, 1.75);
  const uv = boardGeo.attributes.uv as THREE.BufferAttribute;
  const v0 = shopIdx / slots;
  const v1 = (shopIdx + 1) / slots;
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, uv.getY(i) > 0.5 ? v1 : v0);
  }
  const board = new THREE.Mesh(boardGeo, atlasMat);
  board.position.set(x - side * (baseW * 0.5 + 0.14), 4.02, z);
  board.rotation.y = side > 0 ? -PI / 2 : PI / 2;
  g.add(board);

  // Second smaller signboard for lively Indian street density
  const shopIdx2 = (shopIdx + 3) % slots;
  const b2Geo = new THREE.PlaneGeometry(6.4, 1.35);
  const uv2 = b2Geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv2.count; i++) {
    uv2.setY(i, uv2.getY(i) > 0.5 ? (shopIdx2 + 1) / slots : shopIdx2 / slots);
  }
  const board2 = new THREE.Mesh(b2Geo, atlasMat);
  board2.position.set(x - side * (baseW * 0.5 + 0.14), 4.02, z + 7.6);
  board2.rotation.y = side > 0 ? -PI / 2 : PI / 2;
  g.add(board2);

  // Evening neon accent edge strip on RS Puram boutique roofs
  if (useNeon) {
    b.box(
      id % 2 === 0 ? neonPinkMat : neonCyanMat,
      x - side * (baseW * 0.5 + 0.08),
      h + 0.04,
      z,
      0.16,
      0.2,
      21.4,
    );
  }
}

function makeTownHallClockTower(
  g: THREE.Group,
  b: PartBatch,
  cx: number,
  side: number,
  s: number,
  localZ = -s,
): void {
  const K = getKanpurPack();
  const wEdge = roadWidth(s);
  const tx = cx + side * (wEdge + 7.4);
  const z = localZ;
  // Grand ochre/terracotta Indo-Saracenic Town Hall Clock Tower (inspired by Coimbatore Town Hall & kanpur ghantaghar.webp!)
  b.box(K.wallPlasterMats[3], tx, 3.2, z, 7.6, 6.4, 10.2);
  b.box(K.marbleMat, tx, 6.65, z, 8.0, 0.58, 10.6);
  // Decorative colonnade arches facing road
  for (const az of [-3.0, 0, 3.0]) {
    b.box(0x281814, tx - side * 3.82, 1.9, z + az, 0.14, 3.4, 1.6);
    b.box(K.marbleMat, tx - side * 3.88, 3.72, z + az, 0.24, 0.28, 1.95);
  }
  // Tall stepped ochre-and-terracotta clock tower shaft
  b.box(0xd6a638, tx, 11.4, z, 4.4, 9.2, 4.4);
  b.box(0x9a4232, tx, 7.4, z, 4.55, 0.48, 4.55);
  b.box(K.marbleMat, tx, 11.6, z, 4.62, 0.38, 4.62);
  b.box(0x9a4232, tx, 15.85, z, 4.82, 0.6, 4.82);
  // Clock faces visible along the approach & from road
  for (const [ox, oz, ry] of [
    [0, 2.26, 0],
    [0, -2.26, PI],
    [-2.26, 0, -PI / 2],
    [2.26, 0, PI / 2],
  ] as const) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 2.45), clockMat);
    face.position.set(tx + ox, 13.85, z + oz);
    face.rotation.y = ry;
    g.add(face);
  }
  // Terracotta domed cupola & golden spire finial
  b.oval(0xc4482e, tx, 17.65, z, 2.0, 1.75, 2.0);
  b.cyl(0xd8a133, tx, 19.85, z, 0.12, 1.9, 0, 0, 0, 0.04, 8, 0.25, 0.85);
}

function makeBrookeFieldsMall(
  g: THREE.Group,
  b: PartBatch,
  cx: number,
  side: number,
  s: number,
  localZ = -s,
): void {
  const wEdge = roadWidth(s);
  const mx = cx + side * (wEdge + 9.2);
  const z = localZ;
  const mall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 14.5, 22.8), neonMallMat);
  mall.position.set(mx, 7.25, z);
  g.add(mall);
  // Curved rooftop neon crown & vertical glowing fins
  b.box(0x161b2c, mx, 15.1, z, 10.1, 1.25, 23.2);
  b.box(neonPinkMat, mx - side * 5.08, 15.1, z, 0.18, 0.34, 22.6);
  b.box(neonCyanMat, mx - side * 5.08, 14.4, z, 0.18, 0.22, 22.6);
  for (let fz = -9; fz <= 9; fz += 4.5) {
    b.box(fz % 9 === 0 ? neonGoldMat : neonBlueMat, mx - side * 4.92, 7.6, z + fz, 0.2, 13.8, 0.24);
  }
  b.plane(mallSignTex, mx - side * 5.15, 11.8, z, 10.5, 2.2, side > 0 ? -PI / 2 : PI / 2, 0, true);
}

function makeWelcomeArch(
  cx: number,
  ey: number,
  z: number,
  yaw: number,
  midS: number,
  pillarColor: number,
  crownColor: number,
  signTex: THREE.CanvasTexture,
  archHeight = 7.6,
): THREE.Group {
  const ag = new THREE.Group();
  ag.position.set(cx, ey, z);
  ag.rotation.y = yaw;
  const ab = new PartBatch();
  const lEdge = leftEdgeAt(midS);
  const rEdge = roadWidth(midS);
  const lx = -lEdge - 2.1;
  const rx = rEdge + 2.1;
  const span = rx - lx;
  const midX = (lx + rx) * 0.5;
  // Deep footings so welcome arch pillars never float on Marudhamalai Ghat slopes
  ab.box(pillarColor, lx, archHeight * 0.5 - 0.8, 0, 1.2, archHeight + 1.6, 1.35);
  ab.box(pillarColor, rx, archHeight * 0.5 - 0.8, 0, 1.2, archHeight + 1.6, 1.35);
  ab.box(crownColor, lx, archHeight + 0.35, 0, 1.48, 0.72, 1.62);
  ab.box(crownColor, rx, archHeight + 0.35, 0, 1.48, 0.72, 1.62);
  ab.box(pillarColor, midX, archHeight + 0.25, 0, span + 1.4, 1.45, 1.15);
  ab.box(crownColor, midX, archHeight + 1.15, 0, span + 0.6, 0.36, 1.28);
  ab.plane(signTex, midX, archHeight + 0.28, 0.62, Math.min(span - 0.6, 11.4), 1.45, 0, 0, true);
  ab.plane(signTex, midX, archHeight + 0.28, -0.62, Math.min(span - 0.6, 11.4), 1.45, PI, 0, true);
  ag.add(ab.bake(false, true));
  return ag;
}

function makeGandhipuramBusStand(lg: THREE.Group, lb: PartBatch, rEdge: number): void {
  const bx = rEdge + 9.2;
  // Green & cream arched Coimbatore Central Bus Stand bay canopy
  lb.box(0xded8c8, bx, 2.4, 0, 8.2, 4.8, 22.0);
  lb.box(0x0e5c42, bx - 4.15, 5.25, 0, 1.8, 0.9, 22.6);
  lb.oval(0x0e5c42, bx - 0.6, 5.55, 0, 5.4, 1.05, 11.1);
  for (const bz of [-8, -2.6, 2.6, 8]) {
    lb.cyl(0xd9d4c6, bx - 4.4, 2.4, bz, 0.16, 4.8);
  }
  lb.box(sharedMats.light, bx - 3.6, 4.65, 0, 0.4, 0.12, 16.0);
  lb.plane(gandhipuramSignTex, bx - 5.1, 5.25, 0, 14.5, 1.65, -PI / 2, 0, true);
  void lg;
}

function makeTidelParkTower(lg: THREE.Group, lb: PartBatch, rEdge: number): void {
  const tx = rEdge + 11.5;
  const tower = new THREE.Mesh(new THREE.BoxGeometry(10.5, 22, 20.5), glassTowerMat);
  tower.position.set(tx, 11, 0);
  lg.add(tower);
  // Signature angled white-aluminum IT fins & glowing cyan rooftop crown
  lb.box(0xe6ecef, tx - 5.4, 11, -7.2, 0.6, 22.4, 1.4);
  lb.box(0xe6ecef, tx - 5.4, 11, 7.2, 0.6, 22.4, 1.4);
  lb.box(0x0e3454, tx, 22.6, 0, 11.2, 1.4, 21.2);
  lb.box(neonCyanMat, tx - 5.65, 22.6, 0, 0.2, 0.42, 20.8);
  lb.plane(tidelSignTex, tx - 5.72, 19.8, 0, 13.0, 2.0, -PI / 2, 0, true);
}

function makeLoveCovaiPlaza(lg: THREE.Group, lb: PartBatch, rEdge: number): void {
  const px = rEdge + 6.4;
  lb.box(0xf0ece2, px, 0.35, 0, 4.8, 0.5, 12.2);
  // Bold red & white monument backdrop + glowing heart emblem
  lb.box(0xb81d38, px + 1.4, 1.65, 0, 0.45, 2.6, 9.6);
  lb.oval(0xff2e54, px + 1.0, 1.9, -2.5, 0.35, 0.65, 0.65);
  lb.plane(loveCovaiSignTex, px + 1.12, 1.65, 0, 8.8, 1.85, -PI / 2, 0, true);
  lb.box(sharedMats.light, px + 0.5, 0.65, 0, 0.25, 0.12, 7.8);
  void lg;
}

function makeKulfiCart(g: THREE.Group, x: number, y: number, z: number, yaw: number): void {
  const cg = new THREE.Group();
  cg.position.set(x, y, z);
  cg.rotation.y = yaw;
  const cb = new PartBatch();
  cb.box(0xd93838, 0, 0.72, 0, 0.85, 0.62, 1.55);
  cb.box(0xf5e8c8, 0, 1.06, 0, 0.88, 0.12, 1.58);
  cb.cyl(0x282c30, -0.44, 0.34, 0, 0.34, 0.08, 0, 0, PI / 2);
  cb.cyl(0x282c30, 0.44, 0.34, 0, 0.34, 0.08, 0, 0, PI / 2);
  cb.cyl(METAL, 0, 1.65, 0, 0.04, 1.35);
  cb.cyl(0xf2a918, 0, 2.15, 0, 0.92, 0.32, 0, 0, 0, 0.15, 8);
  cg.add(cb.bake(false, true));
  g.add(cg);
}

function makeRaceCoursePavilion(lg: THREE.Group, lb: PartBatch, rEdge: number): void {
  const K = getKanpurPack();
  const px = rEdge + 11.4;
  // Classic marble-deck octagonal heritage gazebo + tiered water fountain + iconic silver loop sculpture!
  lb.cyl(K.marbleMat, px, 0.45, 0, 4.6, 0.9, 0, 0, 0, 4.6, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    lb.cyl(K.marbleMat, px + Math.cos(a) * 3.5, 2.35, Math.sin(a) * 3.5, 0.18, 3.4);
  }
  lb.cyl(0x2b4738, px, 4.35, 0, 4.7, 1.25, 0, 0, 0, 0.55, 8);
  lb.oval(neonGoldMat, px, 5.15, 0, 0.25, 0.3, 0.25);
  // Foreground fountain bowl
  lb.cyl(K.marbleMat, px - 5.2, 0.55, 0, 1.45, 0.65, 0, 0, 0, 1.2, 10);
  lb.cyl(0x4ca8cf, px - 5.2, 0.85, 0, 1.12, 0.12, 0, 0, 0, 1.12, 10);
  lb.cyl(K.marbleMat, px - 5.2, 1.25, 0, 0.22, 0.85);
  // Iconic silver Race Course loop sculpture next to pavilion
  const sculpt = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.22, 10, 24, PI * 1.65),
    new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.28, metalness: 0.82 }),
  );
  sculpt.position.set(px - 3.8, 1.85, 6.2);
  sculpt.rotation.y = PI * 0.35;
  lg.add(sculpt);
  lb.box(K.concreteRawMat, px - 3.8, 0.45, 6.2, 1.6, 0.9, 1.6);
  lb.plane(raceCourseSignTex, px - 4.4, 2.9, 0, 7.2, 1.1, -PI / 2, 0, true);
}

/** Iconic red-brick Lakshmi Mills Spinning Complex with sawtooth skylight roofs & twin brick chimneys! */
function makeLakshmiMillsComplex(lg: THREE.Group, lb: PartBatch, rEdge: number): void {
  const K = getKanpurPack();
  const mx = rEdge + 11.2;
  // Brick perimeter compound wall with cream coping
  lb.box(millMat, rEdge + 5.2, 1.1, 0, 0.45, 2.2, 22.0);
  lb.box(K.marbleMat, rEdge + 5.2, 2.28, 0, 0.56, 0.18, 22.2);
  // Main red-brick mill hall
  const hall = new THREE.Mesh(new THREE.BoxGeometry(10.8, 7.2, 21.4), millMat);
  hall.position.set(mx, 3.6, 0);
  hall.receiveShadow = true;
  lg.add(hall);
  // Iconic sawtooth north-light factory roof ridges
  for (let rz = -7.6; rz <= 7.6; rz += 5.0) {
    lb.box(0x525860, mx, 8.2, rz, 10.6, 1.4, 3.2, 0.35, 0, 0);
    lb.box(0xc8dce8, mx - 2.1, 8.5, rz - 1.5, 9.8, 1.1, 0.16, 0, 0, 0);
  }
  // Landmark signboard mounted facing the avenue
  lb.plane(lakshmiMillsSignTex, mx - 5.48, 5.4, 0, 10.6, 1.75, -PI / 2, 0, true);
}

function makeNilgiriViaduct(
  cx: number,
  ey: number,
  z: number,
  yaw: number,
  midS: number,
  stoneMat: THREE.Material,
): THREE.Group {
  const vg = new THREE.Group();
  vg.position.set(cx, ey, z);
  vg.rotation.y = yaw;
  const vb = new PartBatch();
  const lEdge = leftEdgeAt(midS);
  const rEdge = roadWidth(midS);
  const span = lEdge + rEdge + 14;
  const midX = (rEdge - lEdge) * 0.5;
  // Stone-arch masonry piers outside the roadway
  vb.box(stoneMat, -lEdge - 5.4, 4.8, 0, 2.4, 9.6, 3.4);
  vb.box(stoneMat, rEdge + 5.4, 4.8, 0, 2.4, 9.6, 3.4);
  vb.box(stoneMat, midX, 9.3, 0, span, 1.8, 3.6);
  vb.box(0xd9d4c6, midX, 10.35, 0, span, 0.45, 3.9);
  // Iconic Blue Mountain (Nilgiri Mountain Railway) toy train coaches crossing overhead!
  for (let i = -1; i <= 1; i++) {
    const tx = midX + i * 5.8;
    vb.box(0x1f629a, tx, 11.75, 0, 4.8, 2.2, 2.1);
    vb.box(0xf4eee0, tx, 12.1, 0, 4.86, 0.85, 2.14);
    vb.box(0x3a3f44, tx, 12.95, 0, 4.9, 0.25, 2.2);
  }
  // Tiny heritage black steam loco chimney puff
  vb.box(0x1d242a, midX + 9.2, 11.4, 0, 2.8, 1.7, 1.9);
  vb.cyl(0x15191d, midX + 9.9, 12.75, 0, 0.28, 1.15);
  vg.add(vb.bake(false, true));
  return vg;
}

function makeTeaStall(g: THREE.Group, x: number, y: number, z: number, yaw: number): void {
  const K = getKanpurPack();
  const tg = new THREE.Group();
  tg.position.set(x, y, z);
  tg.rotation.y = yaw;
  const tb = new PartBatch();
  tb.box(K.wallPlasterMats[0], 0, 1.45, 0, 3.2, 2.9, 4.8);
  tb.box(0x284e36, 0.15, 3.05, 0, 3.8, 0.26, 5.4, 0, 0, -0.14);
  // Blue tarpaulin awning extension on thin poles (Kanpur-style hillside chai stall!)
  tb.box(K.tarpMats[0], 1.72, 2.45, 0, 1.45, 0.06, 4.9, 0, 0, -0.32);
  tb.cyl(K.poleMat, 2.38, 1.15, -2.2, 0.032, 2.3);
  tb.cyl(K.poleMat, 2.38, 1.15, 2.2, 0.032, 2.3);
  tb.box(0x8e623c, 1.68, 0.95, 0, 0.35, 0.9, 4.4);
  tb.plane(nilgiriTeaSignTex, 1.75, 2.75, 0, 4.6, 0.88, PI / 2, 0, true);
  tb.box(sharedMats.light, 1.45, 2.65, 0, 0.22, 0.12, 1.8);
  tg.add(tb.bake(false, true));
  g.add(tg);
}

function makeFlyoverSpanGroup(cx: number, z: number, yaw: number, midS: number): THREE.Group {
  const flyGroup = new THREE.Group();
  flyGroup.position.set(cx, 0, z);
  flyGroup.rotation.y = yaw;
  const fb = new PartBatch();
  const fw = roadWidth(midS);
  // Piers cleanly outside sidewalks so they never clip the road or pavers
  fb.box(pierMat, -fw - 4.85, 4.6, 0, 2.0, 9.2, 3.6);
  fb.box(pierMat, fw + 4.85, 4.6, 0, 2.0, 9.2, 3.6);
  // Overhead concrete elevated flyover deck spanning across the avenue
  fb.box(pierMat, 0, 9.4, 0, fw * 2 + 12.8, 1.45, 7.6);
  fb.box(0xf5b92a, 0, 9.15, 3.84, fw * 2 + 9.2, 0.24, 0.14);
  // Green & gold bilingual signboard mounted on the front girder
  fb.plane(flyoverSignTex, 0, 9.65, 3.92, 10.2, 1.65, 0, 0, true);
  // Decorative parapet rib & soffit lights
  fb.box(0xd9d4c6, 0, 10.45, 3.4, fw * 2 + 9.6, 0.32, 0.32);
  fb.box(sharedMats.light, -2.8, 8.62, 0, 0.6, 0.1, 0.35);
  fb.box(sharedMats.light, 2.8, 8.62, 0, 0.6, 0.1, 0.35);
  flyGroup.add(fb.bake(false, true));
  return flyGroup;
}

function makeLakeFloatingBridge(b: PartBatch, cx: number, rEdge: number, z: number, id: number): void {
  const wx = cx + rEdge + 11.5;
  // White illuminated lakeside floating deck extending across Valankulam
  b.box(0xe9e4d6, wx, 0.26, z, 9.2, 0.28, 22.8);
  b.box(0x2d6a54, wx - 4.45, 0.72, z, 0.22, 0.85, 22.8);
  b.box(0x2d6a54, wx + 4.45, 0.72, z, 0.22, 0.85, 22.8);
  // Arched white pergola ribs & warm glowing promenade bollards
  for (let pz = -8; pz <= 8; pz += 8) {
    b.box(0xf6f3ea, wx - 4.2, 2.15, z + pz, 0.22, 3.6, 0.22);
    b.box(0xf6f3ea, wx + 4.2, 2.15, z + pz, 0.22, 3.6, 0.22);
    b.box(0xf6f3ea, wx, 3.92, z + pz, 8.8, 0.26, 0.28);
    b.oval(sharedMats.light, wx - 4.2, 1.38, z + pz + 3.5, 0.16, 0.2, 0.16);
    b.oval(sharedMats.light, wx + 4.2, 1.38, z + pz + 3.5, 0.16, 0.2, 0.16);
  }
  // Floating lotus / lily pads on the shimmering water
  for (let i = 0; i < 4; i++) {
    const lx = cx + rEdge + 6.2 + ((id * 7 + i * 11) % 18);
    const lz = z - 8 + i * 5.2;
    b.cyl(0x2d7341, lx, -0.09, lz, 0.52, 0.04, 0, 0, 0, 0.52, 8);
    if (i % 2 === 0) b.oval(0xf48fb1, lx + 0.08, -0.03, lz, 0.12, 0.09, 0.12);
  }
  // Viewing gazebo pavilion every 2nd bridge chunk
  if (id % 2 === 0) {
    b.box(0xd99e32, wx + 5.8, 3.85, z, 4.8, 0.36, 4.8);
    b.oval(0x165e48, wx + 5.8, 4.55, z, 2.2, 0.9, 2.2);
  }
}

function buildTrain(): THREE.Group[] {
  const coaches: THREE.Group[] = [];
  const body = new THREE.MeshStandardMaterial({ color: 0x1e538d, roughness: 0.42, metalness: 0.25 });
  const locoMat = new THREE.MeshStandardMaterial({ color: 0xb83624, roughness: 0.4, metalness: 0.28 });
  const stripe = new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.45 });
  const win = new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffc65a, emissiveIntensity: 0.35, roughness: 0.2 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x747b82, roughness: 0.68 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.72, metalness: 0.5 });

  for (let i = 0; i < 6; i++) {
    const isLoco = i === 0;
    const car = new THREE.Group();
    car.add(makeMesh(new THREE.BoxGeometry(3.0, 3.25, 15.6), isLoco ? locoMat : body, 0, 2.22, 0));
    car.add(makeMesh(new THREE.BoxGeometry(3.06, 0.38, 15.68), isLoco ? 0xf5b92a : stripe, 0, 1.48, 0));
    if (isLoco) {
      // Sculpted WAP/DEMU locomotive cab nose, bright headlight & pantograph
      car.add(makeMesh(new THREE.BoxGeometry(2.8, 1.4, 0.8), 0xf5b92a, 0, 1.45, -7.85));
      car.add(makeMesh(new THREE.BoxGeometry(2.4, 0.85, 0.2), 0x1a2634, 0, 2.75, -7.88));
      car.add(makeMesh(new THREE.CircleGeometry(0.28, 12), sharedMats.light, 0, 2.08, -8.27));
      // Roof pantograph frame
      car.add(makeMesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), 0x3b4046, -0.5, 4.3, 0, 0.35));
      car.add(makeMesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), 0x3b4046, 0.5, 4.3, 0, 0.35));
      car.add(makeMesh(new THREE.BoxGeometry(1.7, 0.1, 0.14), 0x3b4046, 0, 4.72, 0.28));
    } else {
      // Warm lit Southern Railway ICF passenger windows
      for (let wz = -6.2; wz <= 6.2; wz += 2.06) {
        car.add(makeMesh(new THREE.BoxGeometry(3.06, 0.86, 1.32), win, 0, 2.48, wz));
      }
      // Subtle vestibule connector bellows
      car.add(makeMesh(new THREE.BoxGeometry(1.7, 2.5, 0.7), 0x22262a, 0, 2.1, -8.0));
    }
    car.add(makeMesh(new THREE.BoxGeometry(2.65, 0.32, 15.4), roof, 0, 3.98, 0));
    // Bogie wheel sets resting cleanly on steel rails
    for (const bz of [-5.2, 5.2]) {
      car.add(makeMesh(new THREE.BoxGeometry(2.2, 0.45, 2.6), wheelMat, 0, 0.42, bz));
    }
    coaches.push(car);
  }
  return coaches;
}

export interface StreetController {
  update: (s: number, worldTime: number, light: boolean, route: number, free: boolean) => number;
  reset: () => void;
}

export function createStreetManager(scene: THREE.Scene): StreetController {
  initMaterials();

  type ChunkRecord = {
    group: THREE.Group;
    crowd: Array<{ group: THREE.Group; torso: THREE.Object3D | null; head: THREE.Object3D | null; phase: number }>;
    smartPeds: SmartPedActor[];
    fans: THREE.Object3D[];
    gates: Array<{ arm: THREE.Object3D; s: number }>;
    smoke: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }>;
    boats: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }>;
  };
  const chunks = new Map<string, ChunkRecord>();
  const signalMeshes = new Map<number, { red: THREE.Mesh; green: THREE.Mesh; bar: THREE.Mesh }>();

  const trainCoaches = buildTrain();
  // Flashing electric pantograph spark burst mounted atop locomotive pantograph!
  const pantoSpark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshBasicMaterial({ color: 0xb8ecff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  pantoSpark.position.set(0, 4.88, 0.28);
  pantoSpark.visible = false;
  trainCoaches[0].add(pantoSpark);

  trainCoaches.forEach((c) => {
    c.visible = false;
    scene.add(c);
  });

  // Ambient circling sky birds (always lively overhead silhouettes)
  const birds: Array<{ group: THREE.Group; lw: THREE.Mesh; rw: THREE.Mesh; r: number; h: number; spd: number; ph: number }> = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x1a1e22, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const bg = new THREE.Group();
    const wingGeo = new THREE.PlaneGeometry(0.55, 0.16);
    const lw = new THREE.Mesh(wingGeo, birdMat);
    lw.position.x = -0.26;
    const rw = new THREE.Mesh(wingGeo, birdMat);
    rw.position.x = 0.26;
    bg.add(lw, rw);
    scene.add(bg);
    birds.push({ group: bg, lw, rw, r: 10 + (i % 3) * 5.5, h: 16 + (i % 4) * 3.2, spd: 0.45 + (i % 3) * 0.12, ph: i * 1.1 });
  }

  // Floating warm sky lanterns over Valankulam Lake & Race Course night boulevard
  const lanterns: Array<{ mesh: THREE.Mesh; ox: number; oz: number; h: number; ph: number }> = [];
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffc668, transparent: true, opacity: 0.88 });
  const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.34, 6);
  for (let i = 0; i < 10; i++) {
    const lm = new THREE.Mesh(lanternGeo, lanternMat);
    lm.visible = false;
    scene.add(lm);
    lanterns.push({ mesh: lm, ox: -16 + ((i * 7.3) % 36), oz: -22 - i * 13, h: 5 + (i % 4) * 3.5, ph: i * 0.9 });
  }

  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xd8dce0, transparent: true, opacity: 0.28, depthWrite: false });
  const smokeGeo = new THREE.SphereGeometry(0.32, 6, 5);
  smokeGeo.userData.shared = true;
  const fairyMat = new THREE.MeshBasicMaterial({ color: 0xffe296 });
  const boulderMat = new THREE.MeshStandardMaterial({ color: 0x625d56, roughness: 0.95 });
  const teaEstateMat = new THREE.MeshStandardMaterial({ color: 0x2a5c36, roughness: 0.94 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x2d643d, roughness: 0.96 });
  const chevronYellow = new THREE.MeshBasicMaterial({ color: 0xf5b92a });
  const chevronBlack = new THREE.MeshBasicMaterial({ color: 0x16191c });
  const gateRedMat = new THREE.MeshStandardMaterial({ color: 0xc92a22, roughness: 0.55 });
  const gateWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.55 });

  const jetGroup = new THREE.Group();
  const jb = new PartBatch();
  jb.oval(0xf3f2ea, 0, 0, 0, 1.9, 1.8, 16, 0.3, 0.3);
  jb.oval(0x16344a, 0, 0.55, 14.4, 0.9, 0.56, 1.1);
  jb.box(0x136a4a, 0, 2.3, -12, 0.4, 7.2, 3.4, -0.4);
  for (const d of [-1, 1]) {
    jb.box(0xd1d8dd, d * 7.2, -0.45, -0.5, 15.8, 0.36, 3.2, 0, d * 0.38, d * 0.06);
    jb.cyl(0x195e48, d * 6.0, -1.5, 1.0, 1.15, 3.3, PI / 2);
  }
  jetGroup.add(jb.bake(false, false));
  jetGroup.rotation.order = 'YXZ';
  jetGroup.rotation.y = -PI / 2;
  jetGroup.rotation.x = -0.14;
  jetGroup.visible = false;
  scene.add(jetGroup);

  function buildCityChunk(id: number, route: number): ChunkRecord {
    const startS = id * 24;
    const midS = startS + 12;
    const cx = roadCenter(midS);
    const ey = roadElevation(midS, route);
    const yaw = roadYaw(midS);
    const pitch = roadPitch(midS, route);
    const hillSegs = route === 0 ? 18 : route === 4 || route === 6 ? 16 : 12;
    const z = -midS;
    const g = new THREE.Group();
    const idleCrowd: THREE.Group[] = [];
    const smartPeds: SmartPedActor[] = [];
    const fans: THREE.Object3D[] = [];
    const gates: Array<{ arm: THREE.Object3D; s: number }> = [];
    const smoke: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
    const boats: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
    g.add(makeRoadStrip(startS, false, route));
    // Structural curved under-bed preventing any void seams on curves or hill crests
    g.add(
      makeCurvedRibbon(
        startS,
        (at) => -leftEdgeAt(at) - 5.2,
        (at) => roadWidth(at) + 5.2,
        -0.24,
        plainRoadMat,
        2,
        12,
        hillSegs,
        route,
      ),
    );
    // Flush unmarked tarmac pull-in apron extending smoothly to leftEdgeAt for coffee/petrol bays without shifting lane lines!
    const hasLeftBay =
      coffeeBayFactor(startS) > 0.01 ||
      coffeeBayFactor(midS) > 0.01 ||
      coffeeBayFactor(startS + 24) > 0.01 ||
      petrolBayFactor(startS) > 0.01 ||
      petrolBayFactor(midS) > 0.01 ||
      petrolBayFactor(startS + 24) > 0.01;
    if (hasLeftBay) {
      g.add(
        makeCurvedRibbon(
          startS,
          (at) => -leftEdgeAt(at) - 0.02,
          (at) => -roadWidth(at) + 0.04,
          -0.003,
          plainRoadMat,
          1,
          8,
          hillSegs,
          route,
        ),
      );
    }

    // Route-specific interlocking paver / sandstone / concrete / stone / terracotta sidewalks & curbs
    const routeSidewalk = sidewalkMats[route] || sidewalkMat;
    const routeCurb = curbMats[route] || curbMat;
    g.add(
      makeCurvedRibbon(
        startS,
        (at) => -leftEdgeAt(at) - 4.88,
        (at) => -leftEdgeAt(at) - 0.28,
        0.16,
        routeSidewalk,
        1.0,
        4.6,
        hillSegs,
        route,
      ),
    );
    g.add(
      makeCurvedRibbon(
        startS,
        (at) => roadWidth(at) + 0.28,
        (at) => roadWidth(at) + 4.88,
        0.16,
        routeSidewalk,
        1.0,
        4.6,
        hillSegs,
        route,
      ),
    );
    g.add(makeCurvedCurbWall(startS, (at) => -leftEdgeAt(at) - 0.14, 0.34, -0.24, 0.165, routeCurb, 4, hillSegs, route));
    g.add(makeCurvedCurbWall(startS, (at) => roadWidth(at) + 0.14, 0.34, -0.24, 0.165, routeCurb, 4, hillSegs, route));
    // Yellow-and-black striped center median divider + Kanpur yellow metal guard railing on Routes 0 & 2 (with breaks at signal crosswalks!)
    if (route === 0 || route === 2) {
      const sigHere = signalAt(upcomingSignal(startS));
      const hasSigHere = sigHere >= startS && sigHere < startS + 24;
      if (!hasSigHere && id > 0 && id < (route === 0 ? 75 : 220)) {
        const medOff = (at: number) => -roadWidth(at) + roadWidth(at) * 2 * 0.659;
        g.add(
          makeCurvedCurbWall(
            startS,
            medOff,
            0.34,
            -0.02,
            0.18,
            routeCurb,
            4,
            hillSegs,
            route,
          ),
        );
        addKanpurMedianRailing(g, startS, medOff, 0.18, route);
      }
    }
    // Subtle Kanpur-style road edge oil stains & litter decals on urban corridors
    if (route <= 2) {
      addKanpurRoadDecals(g, startS, cx, ey, pitch, yaw, id);
    }

    // Curved elevation-following outer ground skirts — ZERO overlap on Ooty terraces, flush with sidewalks!
    const groundMat = route === 6 ? teaEstateMat : route === 5 ? lawnMat : soilMat;
    if (route === 6) {
      // Seamless stepped tea-estate terraces meeting the sidewalk cleanly with zero z-fighting
      g.add(makeCurvedRibbon(startS, (at) => -leftEdgeAt(at) - 20, (at) => -leftEdgeAt(at) - 4.84, 2.2, teaEstateMat, 3, 12, hillSegs, route, 0.145));
      g.add(makeCurvedRibbon(startS, (at) => -leftEdgeAt(at) - 38, (at) => -leftEdgeAt(at) - 19.95, 5.2, lawnMat, 3, 12, hillSegs, route, 2.18));
      g.add(makeCurvedRibbon(startS, (at) => -leftEdgeAt(at) - 140, (at) => -leftEdgeAt(at) - 37.95, 8.6, teaEstateMat, 10, 12, hillSegs, route, 5.18));
      g.add(makeCurvedRibbon(startS, (at) => roadWidth(at) + 4.84, (at) => roadWidth(at) + 20, 0.145, teaEstateMat, 3, 12, hillSegs, route, 2.2));
      g.add(makeCurvedRibbon(startS, (at) => roadWidth(at) + 19.95, (at) => roadWidth(at) + 38, 2.18, lawnMat, 3, 12, hillSegs, route, 5.2));
      g.add(makeCurvedRibbon(startS, (at) => roadWidth(at) + 37.95, (at) => roadWidth(at) + 140, 5.18, teaEstateMat, 10, 12, hillSegs, route, 8.6));
    } else {
      const hillRiseL = route === 4 ? 3.4 : 0.1;
      const hillRiseR = route === 4 ? 1.0 : 0.1;
      g.add(
        makeCurvedRibbon(
          startS,
          (at) => -leftEdgeAt(at) - 140,
          (at) => -leftEdgeAt(at) - 4.84,
          hillRiseL,
          groundMat,
          14,
          12,
          hillSegs,
          route,
          0.145,
        ),
      );
      if (route !== 1) {
        g.add(
          makeCurvedRibbon(
            startS,
            (at) => roadWidth(at) + 4.84,
            (at) => roadWidth(at) + 140,
            0.145,
            groundMat,
            14,
            12,
            hillSegs,
            route,
            hillRiseR,
          ),
        );
      }
    }

    const b = new PartBatch();
    const addSlopeBox = (
      colOrMat: number | THREE.Material,
      bx: number,
      by: number,
      bz: number,
      w: number,
      h: number,
      d: number,
      px: number,
      py: number,
      rough = 0.62,
    ) => {
      const m = makeMesh(new THREE.BoxGeometry(w, h, d), colOrMat, bx, by, bz, 0, 0, 0, rough);
      m.rotation.order = 'YXZ';
      m.rotation.set(px, py, 0);
      m.receiveShadow = true;
      g.add(m);
    };

    // Subtle reflective amber cat's-eye road studs aligned to road curve & hill slope + drainage grates at curbs
    for (let cs = startS + 3; cs < startS + 24; cs += 6) {
      const rw = roadWidth(cs);
      const medOffset = -rw + rw * 2 * 0.659;
      addSlopeBox(
        catEyeMat,
        roadCenter(cs) + medOffset,
        roadElevation(cs, route) + 0.015,
        -cs,
        0.12,
        0.025,
        0.18,
        roadPitch(cs, route),
        roadYaw(cs),
      );
    }
    if (id % 2 === 0) {
      addSlopeBox(grateMat, cx + roadWidth(midS) - 0.36, ey + 0.01, z, 0.42, 0.016, 0.72, pitch, yaw);
      addSlopeBox(grateMat, cx - leftEdgeAt(midS) + 0.36, ey + 0.01, z, 0.42, 0.016, 0.72, pitch, yaw);
    }

    // Filter coffee bay every 240 m on far left (+ waiting customers & rising tea steam!)
    const isPetrol = Math.abs(midS - petrolAt(midS)) < 12;
    const isCoffee = !isPetrol && Math.abs(midS - (56 + 240 * Math.round((midS - 56) / 240))) < 12;
    const lEdge = leftEdgeAt(midS);
    const rEdge = roadWidth(midS);
    if (isPetrol) {
      const pgWrap = new THREE.Group();
      pgWrap.position.y = ey;
      const pb = new PartBatch();
      makePetrolBunk(pb, midS);
      pgWrap.add(pb.bake(false, true));
      g.add(pgWrap);
      addSlopeBox(0xe85d1a, cx - lEdge + 0.14, ey + 0.014, z, 0.16, 0.012, 13.5, pitch, yaw, 0.92);
      addSlopeBox(0xe85d1a, cx - lEdge + 1.15, ey + 0.014, z, 0.12, 0.012, 13.5, pitch, yaw, 0.72);
    } else if (isCoffee) {
      const cgWrap = new THREE.Group();
      cgWrap.position.y = ey;
      const cb = new PartBatch();
      makeCoffeeKiosk(cb, midS);
      cgWrap.add(cb.bake(false, true));
      g.add(cgWrap);
      addSlopeBox(0x199668, cx - lEdge + 0.14, ey + 0.014, z, 0.16, 0.012, 13.5, pitch, yaw, 0.92);
      addSlopeBox(0x199668, cx - lEdge + 1.15, ey + 0.014, z, 0.12, 0.012, 13.5, pitch, yaw, 0.72);
      // Rising steam/smoke puffs above stainless tea boiler drum (local offset aligned with road yaw)
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const toWorld = (lx: number, lz: number): [number, number] => [
        cx + lx * cosY + lz * sinY,
        z - lx * sinY + lz * cosY,
      ];
      const [smX, smZ] = toWorld(-8.63, 1.48);
      for (let sk = 0; sk < 3; sk++) {
        const sm = new THREE.Mesh(smokeGeo, smokeMat);
        sm.position.set(smX, ey + 1.85 + sk * 0.65, smZ);
        g.add(sm);
        smoke.push({ mesh: sm, baseY: ey + 1.75, phase: id * 0.7 + sk * 2.1 });
      }
      // Spinning kitchen exhaust fan on kiosk side wall
      const [fanX, fanZ] = toWorld(-8.64, -1.5);
      makeSpinningFan(g, fanX, ey + 2.32, fanZ, yaw, fans);
      for (let ci = 0; ci < 2; ci++) {
        const cust = buildPedestrian(id * 13 + ci * 5 + 2);
        const [cuX, cuZ] = toWorld(-lEdge - 0.38 - (ci % 2) * 0.14, -1.3 + ci * 2.1);
        cust.position.set(cuX, ey + 0.16, cuZ);
        cust.rotation.y = yaw - PI * 0.48 + (ci ? -0.3 : 0.25);
        cust.userData.phase = id + ci * 2.1;
        g.add(cust);
        idleCrowd.push(cust);
      }
    }

    // Iconic Coimbatore malli poo / marigold flower pushcarts along market & temple edges
    if (!isCoffee && !isPetrol && (route === 0 || route === 4) && id % 5 === 2) {
      makeFlowerCart(g, cx - lEdge - 2.3, ey + 0.16, z - 3.5, yaw);
    }

    // TNSTC Bus stop shelters every 192 m starting at 118 m (aligned with AI bus stop dwell!)
    const stopIdx = Math.ceil((startS - 118) / 192);
    const stopS = 118 + 192 * stopIdx;
    if (stopS >= startS && stopS < startS + 24 && !isCoffee && !isPetrol && route < 4) {
      makeBusStopShelter(g, stopS, idleCrowd);
    }

    // Lively sidewalk browsers outside shops (left & right pavements)
    if (!isCoffee && !isPetrol && id % 2 === 0) {
      const pedL = buildPedestrian(id * 3 + route * 7 + 1);
      const sOff = midS + (id % 4 === 0 ? -4 : 5);
      pedL.position.set(roadCenter(sOff) - leftEdgeAt(sOff) - 2.35, roadElevation(sOff, route) + 0.16, -sOff);
      pedL.rotation.y = roadYaw(sOff) + (id % 4 === 0 ? PI * 0.1 : PI * 0.88);
      pedL.userData.phase = id * 1.4;
      g.add(pedL);
      idleCrowd.push(pedL);
    }
    if (route !== 1 && id % 2 === 1) {
      const pedR = buildPedestrian(id * 5 + route * 3 + 4);
      const sOff = midS + 3;
      pedR.position.set(roadCenter(sOff) + roadWidth(sOff) + 2.25, roadElevation(sOff, route) + 0.16, -sOff);
      pedR.rotation.y = roadYaw(sOff) - PI * 0.55;
      pedR.userData.phase = id * 2.3;
      g.add(pedR);
      idleCrowd.push(pedR);
    } else if (route === 1 && id % 3 === 0) {
      // Evening walkers/viewers along Valankulam lakefront promenade wall
      const walker = buildPedestrian(id * 7 + 3);
      walker.position.set(roadCenter(midS) + roadWidth(midS) + 2.6, ey + 0.16, -midS);
      walker.rotation.y = roadYaw(midS) + PI * 0.48;
      walker.userData.phase = id * 1.7;
      g.add(walker);
      idleCrowd.push(walker);
    }

    // Potholes pitched precisely to the hill slope & road yaw
    const holeX = potholeAt(id);
    if (holeX != null) {
      const hole = new THREE.Mesh(
        new THREE.PlaneGeometry(1.45, 1.2),
        new THREE.MeshBasicMaterial({
          map: potholeTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      );
      hole.rotation.order = 'YXZ';
      hole.rotation.y = yaw;
      hole.rotation.x = -PI / 2 + pitch;
      hole.position.set(cx + holeX, ey + 0.025, z);
      g.add(hole);
    }

    // Build road-aligned side block group so buildings & landmarks never cut diagonally across curves
    const addRotatedBlock = (fn: (lg: THREE.Group, lb: PartBatch) => void) => {
      const lg = new THREE.Group();
      lg.position.set(cx, ey, z);
      lg.rotation.y = yaw;
      const lb = new PartBatch();
      fn(lg, lb);
      lg.add(lb.bake(false, true));
      g.add(lg);
    };

    if (route === 0) {
      const isTownHall = id > 0 && id % 18 === 15;
      const isBrookeFields = id > 0 && id % 24 === 10;
      const isBusStand = id === 2 || id === 26;
      const isCrossRight = id > 1 && id < 74 && id % 6 === 3 && !isTownHall && !isBrookeFields && !isBusStand;
      const isCrossLeft = id > 2 && id < 74 && id % 7 === 4 && !isCoffee && !isPetrol;
      addRotatedBlock((lg, lb) => {
        // Route start (Gandhipuram Arch at s=0) and finish (Town Hall Arch at s=1800)
        if (id === 0) makeRoutePortal(lg, lEdge, rEdge, false);
        if (id === 75) makeRoutePortal(lg, lEdge, rEdge, true);

        // Right-side street block: cross-street OR landmark OR gated apartment OR detailed corner shops
        if (isCrossRight) {
          makeCrossStreetBranch(lg, rEdge, 1);
          makeBusCornerSign(lg, smartPeds, rEdge, 1, id * 19 + 3, midS);
        } else if (isBusStand) {
          makeGandhipuramBusStand(lg, lb, rEdge);
        } else if (isTownHall) {
          makeTownHallClockTower(lg, lb, 0, 1, midS, 0);
        } else if (isBrookeFields) {
          makeBrookeFieldsMall(lg, lb, 0, 1, midS, 0);
        } else if (id % 2 === 0) {
          makeGatedApartmentBuilding(lg, lb, smartPeds, rEdge, 1, id, midS);
        } else {
          buildKanpurShopRow(lg, lb, rEdge, 1, id, route, true);
        }

        // Left-side street block (keeps coffee & petrol bays clear)
        if (!isCoffee && !isPetrol) {
          if (isCrossLeft) {
            makeCrossStreetBranch(lg, lEdge, -1);
          } else if (id % 3 === 0) {
            makeGatedApartmentBuilding(lg, lb, smartPeds, lEdge, -1, id + 5, midS);
          } else {
            buildKanpurShopRow(lg, lb, lEdge, -1, id + 2, route, true);
          }

          // Street food & market stalls (Pani Puri, Roasted Corn, Fast Food, Veg & Spice, Clothes)
          const stallTypeL = Math.abs(id) % 5;
          const sxL = -(lEdge + 2.15);
          if (!isCrossLeft) {
            if (stallTypeL === 0) makePaniPuriStall(lg, lb, smartPeds, smoke, sxL, -2.5, -1, id * 7 + 1, midS);
            else if (stallTypeL === 1) makeCornShop(lg, smartPeds, smoke, sxL, 2.0, -1, id * 7 + 2, midS);
            else if (stallTypeL === 2) makeFastFoodStall(lg, lb, smartPeds, smoke, sxL, 0.5, -1, id * 7 + 3, midS);
            else if (stallTypeL === 3) makeVegSpiceStall(lg, lb, smartPeds, sxL, -1.5, -1, id * 7 + 4, midS);
            else makeClothesStall(lg, smartPeds, sxL, 0.0, -1, id * 7 + 5, midS);
          }
          if (id % 2 === 0 && !isCrossLeft) {
            lg.add(buildParkedScooterGroup(-(lEdge + 1.05), 0.16, 6.2, PI * 0.45, [0xf2f0eb, 0x2c6eb5, 0xc93532, 0x3b8c58][id % 4]));
          }
        }

        // Right-side street food / market stalls & parked scooters
        if (!isCrossRight && !isBusStand && !isTownHall && !isBrookeFields) {
          const stallTypeR = Math.abs(id + 2) % 5;
          const sxR = rEdge + 2.15;
          if (stallTypeR === 0 && id % 2 === 1) makeVegSpiceStall(lg, lb, smartPeds, sxR, -3.5, 1, id * 9 + 1, midS);
          else if (stallTypeR === 1 && id % 2 === 1) makeClothesStall(lg, smartPeds, sxR, -2.0, 1, id * 9 + 2, midS);
          else if (stallTypeR === 2 && id % 2 === 1) makePaniPuriStall(lg, lb, smartPeds, smoke, sxR, 2.5, 1, id * 9 + 3, midS);
          else if (stallTypeR === 3 && id % 2 === 1) makeCornShop(lg, smartPeds, smoke, sxR, -4.0, 1, id * 9 + 4, midS);
          if (id % 3 === 1) {
            lg.add(buildParkedScooterGroup(rEdge + 1.05, 0.16, 5.4, -PI * 0.48, [0x9e3468, 0xe8ebf0, 0x3a6eb5][id % 3]));
          }
        }

        // Realistic municipal avenue trees (white/terracotta trunk bands + wide canopies) & bougainvillea shrubs
        if (!isCoffee && !isPetrol && !isCrossLeft) {
          lg.add(buildMunicipalTree(-(lEdge + 3.45), -7.6, id * 3 + 11, 0.16));
          if (id % 2 === 0) lg.add(buildBougainvilleaBush(-(lEdge + 4.05), 4.8, id * 5 + 3, 0.16));
        }
        if (!isCrossRight && !isBusStand) {
          lg.add(buildMunicipalTree(rEdge + 3.45, 7.2, id * 5 + 17, 0.16));
          if (id % 2 === 1) lg.add(buildBougainvilleaBush(rEdge + 4.05, -5.2, id * 7 + 9, 0.16));
        }

        // Overhead glowing festoon fairy lights & star lanterns
        if (id % 3 === 1) {
          makeFestoonLights(lg, lEdge, rEdge, id);
        }

        // Smart sidewalk pedestrians walking & browsing along the curved yellow-and-black pavements
        if (!isCoffee && !isPetrol && !isCrossLeft) {
          spawnSidewalkStroller(lg, smartPeds, id * 11 + 2, -(lEdge + 1.45), 0.16, 0, 0, midS, id % 2 === 0 ? 'stroller' : 'shopper');
        }
        if (!isCrossRight && id % 2 === 0) {
          spawnSidewalkStroller(lg, smartPeds, id * 13 + 5, rEdge + 1.45, 0.16, 0, 0, midS, 'stroller');
        }
      });

      // Iconic Cross Cut Market Welcome Arch spanning the avenue
      if (id === 4 || id === 28) {
        g.add(makeWelcomeArch(cx, ey, z, yaw, midS, 0x8e3a2d, 0xf5b92a, crossCutSignTex, 7.6));
      }

      // Authentic Kanpur-style concrete utility poles & sagging overhead cables!
      addKanpurUtilityPolesAndWires(g, startS, leftEdgeAt, roadWidth, route, !isCoffee && !isPetrol, !isBusStand, id % 3 === 1);

      // Iconic Gandhipuram flyover overhead crossing!
      if (id > 0 && id % 20 === 8) {
        g.add(makeFlyoverSpanGroup(cx, z, yaw, midS));
      }

      // Dedicated curved Western Railway Corridor at -34.5 m (cleanly outside ALL gated apartments & buildings!)
      g.add(makeCurvedCurbWall(startS, () => -34.5, 4.8, -0.22, 0.18, ballastMat, 8));
      g.add(makeCurvedCurbWall(startS, () => -33.55, 0.16, 0.18, 0.32, railMat, 4));
      g.add(makeCurvedCurbWall(startS, () => -35.45, 0.16, 0.18, 0.32, railMat, 4));
      for (let rs = startS + 1; rs < startS + 24; rs += 2.0) {
        const rx = roadCenter(rs) - 34.5;
        b.box(0x3a2c20, rx, 0.19, -rs, 2.9, 0.08, 0.34, 0, roadYaw(rs));
      }
      // Spinning exhaust fan on bakery/shop walls every 3rd chunk
      if (id % 3 === 1 && !isCoffee) {
        makeSpinningFan(g, cx + rEdge + 4.35, ey + 2.65, z + 2.2, yaw + PI, fans);
      }
      // Animated railway crossing gate boom barriers on Route 0 beside track corridor!
      if (id % 9 === 4) {
        const postX = cx - lEdge - 5.1;
        b.box(chevronBlack, postX, ey + 0.85, z, 0.24, 1.7, 0.24);
        const arm = new THREE.Group();
        arm.position.set(postX, ey + 1.55, z);
        for (let k = 0; k < 6; k++) {
          const seg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.09), k % 2 === 0 ? gateRedMat : gateWhiteMat);
          seg.position.x = -0.55 - k * 0.95;
          arm.add(seg);
        }
        g.add(arm);
        gates.push({ arm, s: midS });
      }
      // Overhead electric catenary mast
      if (id % 2 === 0) {
        const mx = roadCenter(midS) - 37.3;
        b.cyl(METAL, mx, 3.3, z, 0.12, 6.6);
        b.box(METAL, mx + 2.8, 6.1, z, 5.8, 0.12, 0.12, 0, yaw);
      }
    } else if (route === 1) {
      if (!isCoffee && !isPetrol) {
        addRotatedBlock((lg, lb) => {
          buildKanpurShopRow(lg, lb, lEdge, -1, id, route, true);
        });
      }
      // Kanpur-style utility poles & wires running along the town/shop side of Valankulam Lake
      addKanpurUtilityPolesAndWires(g, startS, leftEdgeAt, roadWidth, route, !isCoffee && !isPetrol, false, false);
      // Valankulam Lake curved shimmering water + curved ornamental stone balustrade promenade wall + floating bridge!
      g.add(makeCurvedRibbon(startS, (at) => roadWidth(at) + 4.4, (at) => roadWidth(at) + 74, -0.14, waterMat, 4, 12));
      g.add(makeCurvedCurbWall(startS, (at) => roadWidth(at) + 4.55, 0.42, 0.08, 1.02, getKanpurPack().marbleMat, 4));
      g.add(makeCurvedCurbWall(startS, (at) => roadWidth(at) + 4.55, 0.52, 1.02, 1.15, wallGreenMat, 4));
      if (id === 6 || id === 24) {
        addRotatedBlock((lg, lb) => {
          makeLoveCovaiPlaza(lg, lb, rEdge);
        });
      }
      if (!isCoffee && !isPetrol && id % 4 === 1) {
        makeKulfiCart(g, cx - lEdge - 2.3, ey + 0.16, z - 2.5, yaw);
      }
      if (id % 6 >= 1 && id % 6 <= 2) {
        const bg = new THREE.Group();
        bg.position.set(cx, 0, z);
        bg.rotation.y = yaw;
        const bb = new PartBatch();
        makeLakeFloatingBridge(bb, 0, rEdge + 1.1, 0, id);
        bg.add(bb.bake(false, true));
        g.add(bg);
        // Moored swan/pedal boats bobbing gently beside the Ukkadam Boating Pier
        for (let bi = 0; bi < 2; bi++) {
          const boat = new THREE.Group();
          const bpb = new PartBatch();
          bpb.oval(bi === 0 ? 0xf6f3ea : 0xf2c94c, 0, 0.14, 0, 0.85, 0.3, 1.55);
          bpb.box(bi === 0 ? 0xd93838 : 0x165e48, 0, 0.55, 0, 1.1, 0.52, 1.1);
          bpb.oval(0xffffff, 0, 0.65, 0.95, 0.22, 0.42, 0.26);
          boat.add(bpb.bake(false, true));
          boat.position.set(cx + rEdge + 19.5 + bi * 3.8, -0.02, z - 5 + bi * 9.5);
          boat.rotation.y = yaw + 0.3 + bi * 0.7;
          g.add(boat);
          boats.push({ mesh: boat, baseY: -0.02, phase: id * 1.3 + bi * 2.4 });
        }
      }
      buildTree(g, roadCenter(midS + 5) + roadWidth(midS + 5) + 2.4, -(midS + 5), true, id * 2 + 1);
      buildTree(g, roadCenter(midS - 7) + roadWidth(midS - 7) + 2.4, -(midS - 7), true, id * 2 + 2);
    } else if (route === 4) {
      // Marudhamalai Ghat: recessed stone retaining wall (never blocks coffee/petrol bays!), hairpin chevrons, boulders & GRAND Murugan Temple!
      const isTempleChunk = id === 14 || id === 22 || id === 36 || (id > 40 && id % 20 === 10);
      const wallOffset = isCoffee || isPetrol ? (at: number) => -leftEdgeAt(at) - 9.4 : (at: number) => -leftEdgeAt(at) - 5.1;
      g.add(makeCurvedCurbWall(startS, wallOffset, 1.35, -0.8, 1.65, boulderMat, 8, hillSegs, route));
      g.add(makeCurvedCurbWall(startS, wallOffset, 1.55, 1.65, 1.82, pierMat, 8, hillSegs, route));
      if (isCoffee || isPetrol) {
        for (const endS of [startS + 0.4, startS + 23.6]) {
          const ewX = roadCenter(endS) - leftEdgeAt(endS) - 7.25;
          const ewY = roadElevation(endS, route);
          b.box(boulderMat, ewX, ewY + 0.42, -endS, 4.6, 2.45, 0.9, 0, roadYaw(endS));
          b.box(pierMat, ewX, ewY + 1.72, -endS, 4.75, 0.22, 1.1, 0, roadYaw(endS));
        }
      }
      // Marudhamalai Murugan Temple welcoming gateway arches leading into each temple landmark
      if (id === 2 || id === 20 || id === 34) {
        g.add(makeWelcomeArch(cx, ey, z, yaw, midS, 0x9a2e24, 0xf5c036, marudhamalaiSignTex, 7.8));
      }
      if (id % 2 === 0 && !isTempleChunk) {
        // Yellow/black hairpin bend chevron warning board on right outer parapet
        b.cyl(METAL, cx + rEdge + 1.25, ey + 0.55, z, 0.05, 1.1);
        b.box(chevronBlack, cx + rEdge + 1.25, ey + 1.12, z, 0.9, 0.72, 0.1, 0, yaw);
        b.box(chevronYellow, cx + rEdge + 1.25, ey + 1.12, z + 0.06, 0.62, 0.44, 0.04, 0, yaw);
      }
      // Convex hairpin safety mirror at steep curves
      if (id % 5 === 2 && !isTempleChunk) {
        const mx = cx + rEdge + 1.65;
        b.cyl(METAL, mx, ey + 1.2, z + 6, 0.06, 2.4);
        b.cyl(0xd93829, mx, ey + 2.35, z + 6, 0.48, 0.08, PI / 2, yaw - 0.5);
        b.cyl(0xc8dce8, mx, ey + 2.35, z + 5.95, 0.4, 0.06, PI / 2, yaw - 0.5);
      }
      // Faceted granite boulders seated securely on hillside terrain (clear of bays & temple steps!)
      for (const side of [-1, 1]) {
        if (side < 0 && (isCoffee || isPetrol)) continue;
        if (side > 0 && isTempleChunk) continue;
        const edge = side < 0 ? lEdge : rEdge;
        const bx = cx + side * (edge + 9.2 + ((id * 7) % 4));
        const rGeo = new THREE.DodecahedronGeometry(1.75 + (id % 3) * 0.45, 0);
        const rock = new THREE.Mesh(rGeo, boulderMat);
        rock.position.set(bx, ey + 0.45, z + side * 3.5);
        rock.scale.set(1.45, 0.88, 1.2);
        rock.rotation.set((id % 5) * 0.25, (id * 1.1 + side) % 3, 0.18);
        rock.receiveShadow = true;
        g.add(rock);
      }
      // Grand Marudhamalai Murugan Hill Temple Rajagopuram + continuous granite staircase from sidewalk!
      if (isTempleChunk) {
        addRotatedBlock((lg, lb) => {
          const templeBaseX = rEdge + 17.8;
          const templeBaseY = 2.0;
          makeTempleGopuram(lg, lb, templeBaseX, templeBaseY, 0);
          // Continuous granite hill staircase connecting sidewalk (rEdge + 4.4) straight up to plaza (rEdge + 12.2)
          const steps = 8;
          for (let st = 0; st < steps; st++) {
            const frac = st / (steps - 1);
            const sx = rEdge + 4.5 + frac * 7.7;
            const sy = 0.22 + frac * (templeBaseY + 0.38);
            // Solid stone foundation descending deep beneath slope so steps never float
            lb.box(0x524e47, sx, sy - 2.1, 0, 1.38, 4.2, 4.8);
            lb.box(0xf4f0e6, sx, sy, 0, 1.26, 0.34, 4.4);
            // Twin red-and-white striped temple parapet walls flanking stairs
            for (const pz of [-2.35, 2.35]) {
              lb.box(0xf2e8cf, sx, sy + 0.55, pz, 1.28, 0.85, 0.42);
              lb.box(0xa82e24, sx, sy + 0.58, pz, 1.3, 0.26, 0.45);
              if (st === 0 || st === 3 || st === 7) {
                lb.box(0xdf822c, sx, sy + 1.08, pz, 0.52, 0.22, 0.52);
                lb.oval(fairyMat, sx, sy + 1.32, pz, 0.16, 0.18, 0.16);
              }
            }
          }
          // Flanking temple entrance banner arches / welcome pillars at foot of stairs
          for (const pz of [-2.35, 2.35]) {
            lb.box(0xa82e24, rEdge + 4.35, 1.8, pz, 0.65, 3.6, 0.65);
            lb.box(0xf5c036, rEdge + 4.35, 3.7, pz, 0.82, 0.28, 0.82);
          }
        });
      }
      // Weathered Kanpur-style foothill shops & tea stalls along the Vadavalli approach (id < 10)
      if (!isCoffee && !isPetrol && id < 10) {
        addRotatedBlock((lg, lb) => {
          buildKanpurShopRow(lg, lb, lEdge, -1, id, route, false);
        });
        addKanpurUtilityPolesAndWires(g, startS, leftEdgeAt, roadWidth, route, true, false, false);
      }
      if (!isCoffee && !isPetrol) {
        g.add(buildRealisticTree(cx - lEdge - 3.6, z + 3, 'rain', id * 3 + 5, ey + 0.16));
      }
      if (!isTempleChunk) {
        g.add(buildRealisticTree(cx + rEdge + 3.8, z - 4, id % 3 === 0 ? 'gulmohar' : 'rain', id * 5 + 9, ey + 0.16));
      }
    } else if (route === 5) {
      // Race Course Night Loop: manicured green walking avenue, heritage pavilion, fairy-light canopies & bungalows
      if (id === 7 || id === 25) {
        addRotatedBlock((lg, lb) => {
          makeRaceCoursePavilion(lg, lb, rEdge);
        });
      }
      for (const side of [-1, 1]) {
        const edge = side < 0 ? lEdge : rEdge;
        const bx = cx + side * (edge + 11.2);
        // Classic Coimbatore white heritage bungalow (or cozy corner cafe!) set behind wrought-iron park fence
        if (!(side > 0 && (id === 7 || id === 25))) {
          if (side < 0 && !isCoffee && !isPetrol && id % 5 === 3) {
            addRotatedBlock((lg, lb) => {
              buildKanpurShopRow(lg, lb, lEdge, -1, id, route, false);
            });
          } else {
            b.box(getKanpurPack().wallPlasterMats[0], bx, ey + 3.0, z, 7.6, 6.0, 12.2, 0, yaw);
            b.box(0x8e3a2d, bx, ey + 6.3, z, 8.2, 0.9, 12.8, 0, yaw);
            b.box(sharedMats.light, bx - side * 3.82, ey + 2.8, z - 2.6, 0.1, 1.1, 1.4, 0, yaw);
            b.box(sharedMats.light, bx - side * 3.82, ey + 2.8, z + 2.6, 0.1, 1.1, 1.4, 0, yaw);
          }
        }
        // Keep left pull-in bays 100% clear of park fences, trees, benches & bollards!
        if (side < 0 && (isCoffee || isPetrol)) continue;
        // Wrought-iron heritage park fence & stone bench along walking track
        b.box(0x23272b, cx + side * (edge + 5.05), ey + 0.65, z, 0.12, 1.0, 22.0, 0, yaw);
        if (id % 3 === 0) {
          b.box(0xd9d4c6, cx + side * (edge + 3.55), ey + 0.55, z + 4.5, 0.65, 0.14, 2.2, 0, yaw);
        }
        // Fairy-lit rain tree trunk wrap glowing golden!
        const tx = cx + side * (edge + 2.45);
        const tz = z + (side > 0 ? -4 : 5);
        g.add(buildRealisticTree(tx, tz, 'rain', id * 7 + (side > 0 ? 1 : 2), ey + 0.16));
        for (let fy = 0.8; fy <= 2.6; fy += 0.45) {
          b.cyl(fairyMat, tx, ey + fy, tz, 0.34, 0.09, 0, 0, 0, 0.34, 10);
        }
        // Ornamental Race Course warm globe bollard
        b.cyl(METAL, cx + side * (edge + 1.05), ey + 0.9, z, 0.06, 1.8);
        b.oval(fairyMat, cx + side * (edge + 1.05), ey + 1.85, z, 0.18, 0.22, 0.18);
      }
      // Golden fairy-light string canopy arching overhead along Race Course boulevard
      if (id % 2 === 0) {
        const span = lEdge + rEdge + 2.2;
        const midX = cx + (rEdge - lEdge) * 0.5;
        for (let fi = -4; fi <= 4; fi++) {
          const fx = midX + (fi / 4) * (span * 0.48);
          const sag = Math.cos((fi / 4) * (PI * 0.5)) * 0.55;
          b.oval(fairyMat, fx, ey + 6.9 - (0.55 - sag), z, 0.13, 0.13, 0.13);
        }
      }
    } else if (route === 6) {
      // Ooty Mettupalayam Foothills: hedge rows seated on zero-overlap terraced slopes, pines, Nilgiri viaduct & wooden tea stall
      for (const side of [-1, 1]) {
        const edge = side < 0 ? lEdge : rEdge;
        if (side < 0 && (isCoffee || isPetrol)) continue;
        for (let row = 0; row < 2; row++) {
          const off = (edge + 7.4 + row * 4.4) * side;
          const ry = ey + 0.55 + row * 0.68;
          addSlopeBox(0x23522e, cx + off, ry, z, 2.2, 1.05, 22.0, pitch, yaw, 0.92);
        }
        g.add(makePineOrEucalyptus(cx + side * (edge + 5.1), ey + 0.16, z - 4, id * 5 + (side > 0 ? 1 : 3)));
        g.add(makePineOrEucalyptus(cx + side * (edge + 8.8), ey + 0.85, z + 6, id * 3 + (side > 0 ? 2 : 4)));
      }
      // Nilgiri Mountain Railway (Blue Mountain toy train) stone arch viaduct spanning overhead!
      if (id === 15 || id === 35) {
        g.add(makeNilgiriViaduct(cx, ey, z, yaw, midS, boulderMat));
      }
      // Mettupalayam / Coonoor wooden hillside tea stall
      if (id % 12 === 6 && !isCoffee && !isPetrol) {
        makeTeaStall(g, cx - lEdge - 2.6, ey + 0.16, z, yaw);
      }
      // Red/white Nilgiri ghat reflective guardstones & steel valley guardrails along the outer right edge
      for (let gs = startS + 4; gs < startS + 24; gs += 8) {
        const gcx = roadCenter(gs) + roadWidth(gs) + 0.65;
        const gey = roadElevation(gs, route);
        b.box(0xf4f2ec, gcx, gey + 0.36, -gs, 0.34, 0.72, 0.34);
        b.box(0xd93829, gcx, gey + 0.64, -gs, 0.35, 0.2, 0.35);
      }
      g.add(makeCurvedCurbWall(startS, (at) => roadWidth(at) + 0.45, 0.18, 0.55, 0.84, railMat, 4, hillSegs, route));
      // Subtle low mountain mist veil drifting softly across terraced tea slopes
      if (id % 3 === 0) {
        const mist = new THREE.Mesh(
          new THREE.PlaneGeometry(46, 22),
          new THREE.MeshBasicMaterial({ color: 0xe6f0ef, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
        );
        mist.position.set(cx + (id % 2 === 0 ? -24 : 26), ey + 4.8, z);
        mist.rotation.y = yaw + 0.25;
        g.add(mist);
      }
      if (id % 2 === 1) {
        b.cyl(METAL, cx + rEdge + 1.15, ey + 0.5, z, 0.05, 1.0);
        b.box(chevronBlack, cx + rEdge + 1.15, ey + 1.02, z, 0.72, 0.56, 0.1, 0, yaw);
        b.box(chevronYellow, cx + rEdge + 1.15, ey + 1.02, z + 0.06, 0.48, 0.32, 0.04, 0, yaw);
      }
    } else {
      const isTidel = id > 0 && id % 14 === 5;
      const isMill = id > 0 && (id === 4 || id % 9 === 3) && !isTidel;
      addRotatedBlock((lg, lb) => {
        if (isTidel) {
          makeTidelParkTower(lg, lb, rEdge);
        } else if (isMill) {
          makeLakshmiMillsComplex(lg, lb, rEdge);
        } else {
          buildKanpurShopRow(lg, lb, rEdge, 1, id, route, true);
        }
        if (!isCoffee && !isPetrol) buildKanpurShopRow(lg, lb, lEdge, -1, id + 3, route, true);
      });
      // Kanpur-style utility poles & sagging overhead cables flanking Textile Corridor shops
      addKanpurUtilityPolesAndWires(g, startS, leftEdgeAt, roadWidth, route, !isCoffee && !isPetrol, !isTidel, id % 4 === 2);
      // Lakshmi Mills Heritage Brick Gate Arch spanning the Textile Corridor
      if (id === 3 || id === 27) {
        g.add(makeWelcomeArch(cx, ey, z, yaw, midS, 0x8e3a2d, 0xf4e8c8, lakshmiMillsSignTex, 7.6));
      }
      // Elevated viaduct piers cleanly outside left shop blocks!
      b.box(pierMat, cx - lEdge - 13.8, 4.6, z, 2.3, 9.2, 2.8, 0, yaw);
      b.box(pierMat, cx - lEdge - 13.8, 9.2, z, 6.4, 1.35, 24.4, 0, yaw);
      if (id > 0 && id % 16 === 6) {
        g.add(makeFlyoverSpanGroup(cx, z, yaw, midS));
      }
      if (id % 3 === 0) {
        b.cyl(0x8e4b3c, cx + 25.5, 13, z, 1.4, 26, 0, 0, 0, 0.8, 10, 0.9);
        // Subtle rising brick-chimney smoke puffs above classic Coimbatore textile mill stacks
        for (let sk = 0; sk < 2; sk++) {
          const sm = new THREE.Mesh(smokeGeo, smokeMat);
          sm.position.set(cx + 25.5, 26.8 + sk * 1.4, z);
          g.add(sm);
          smoke.push({ mesh: sm, baseY: 26.2, phase: id * 0.9 + sk * 1.7 });
        }
      }
    }

    if (route !== 0 && route !== 1 && route < 4) {
      if (!isCoffee && !isPetrol) {
        buildTree(g, roadCenter(midS + 6) - leftEdgeAt(midS + 6) - 2.35, -(midS + 6), id % 3 === 0, id * 3 + route + 7);
      }
      buildTree(g, roadCenter(midS - 5) + roadWidth(midS - 5) + 2.35, -(midS - 5), id % 2 === 0, id * 5 + route + 13);
    }
    const lampS = midS - 9;
    const lampY = roadElevation(lampS, route);
    const lbWrap = new THREE.Group();
    lbWrap.position.y = lampY;
    const lpb = new PartBatch();
    buildLampPole(lpb, roadCenter(lampS) - leftEdgeAt(lampS) - 1.35, -lampS, -1);
    buildLampPole(lpb, roadCenter(lampS) + roadWidth(lampS) + 1.35, -lampS, 1);
    lbWrap.add(lpb.bake(false, true));
    g.add(lbWrap);

    // Subtle roadside kilometer milestone on right verge
    if (id % 8 === 2) {
      b.box(0xf4f0e4, cx + rEdge + 0.95, ey + 0.45, z, 0.28, 0.72, 0.42, 0, yaw);
      b.box(0xf2b824, cx + rEdge + 0.95, ey + 0.78, z, 0.29, 0.22, 0.43, 0, yaw);
    }

    // Authentic Coimbatore roadside utility boxes (TNEB grey-green cabinets) & reflective sidewalk bollards
    if (!isCoffee && !isPetrol && route < 4 && id % 6 === 3) {
      b.box(0x6d7c75, cx - lEdge - 3.9, ey + 0.68, z + 6.5, 0.72, 1.12, 0.92, 0, yaw);
      b.box(0xf5b92a, cx - lEdge - 3.53, ey + 0.92, z + 6.5, 0.04, 0.22, 0.34, 0, yaw);
    }
    if ((route === 1 || route === 5) && id % 2 === 0) {
      for (const bz of [-7, 0, 7]) {
        const bx = cx + rEdge + 0.72;
        b.cyl(0x283138, bx, ey + 0.48, z + bz, 0.08, 0.72);
        b.cyl(0xf5c024, bx, ey + 0.74, z + bz, 0.088, 0.12);
      }
    }
    // Colorful overhead marigold / festival bunting garlands on market & temple routes
    if ((route === 0 || route === 4) && id % 7 === 3) {
      const span = lEdge + rEdge + 3.4;
      const midX = cx + (rEdge - lEdge) * 0.5;
      const flagCols = [0xff8c1a, 0xffd53b, 0xd93838, 0x1e8f5a];
      for (let fi = -5; fi <= 5; fi++) {
        const fx = midX + (fi / 5) * (span * 0.48);
        const sag = (1 - Math.cos((fi / 5) * (PI * 0.5))) * 0.65;
        b.box(flagCols[Math.abs(fi) % flagCols.length], fx, ey + 6.45 - sag, z, 0.42, 0.48, 0.08, 0, yaw, 0.2 * (fi % 2 ? 1 : -1));
      }
    }

    // Signals every 192 m starting at 84 m — aligned cleanly to road curve & elevation!
    const sigN = upcomingSignal(startS);
    const sigS = signalAt(sigN);
    if (sigS >= startS && sigS < startS + 24 && route < 4) {
      const scx = roadCenter(sigS);
      const syaw = roadYaw(sigS);
      const sz = -sigS;
      const w = roadWidth(sigS);
      const sigGroup = new THREE.Group();
      sigGroup.position.set(scx, roadElevation(sigS, route), sz);
      sigGroup.rotation.y = syaw;
      const sb = new PartBatch();
      for (let zx = -w + 0.8; zx <= w - 0.8; zx += 1.2) {
        sb.box(0xeeeade, zx, 0.025, 1.2, 0.55, 0.02, 2.8);
      }
      sb.cyl(METAL, w + 0.85, 3.1, 0, 0.14, 6.2);
      sb.box(METAL, w * 0.4, 5.95, 0, w + 1.6, 0.24, 0.24);
      sigGroup.add(sb.bake(false, true));
      const box = makeMesh(new THREE.BoxGeometry(0.45, 1.05, 0.36), INK, 0.1, 5.7, 0);
      const red = makeMesh(new THREE.CircleGeometry(0.14, 12), sharedMats.red, 0.1, 5.95, 0.19);
      const green = makeMesh(new THREE.CircleGeometry(0.14, 12), sharedMats.green, 0.1, 5.45, 0.19);
      const bar = makeMesh(new THREE.BoxGeometry(w * 2, 0.03, 0.22), 0xf5b92a, 0, 0.028, 3.0);
      sigGroup.add(box, red, green, bar);
      g.add(sigGroup);
      signalMeshes.set(sigN, { red, green, bar });
    }

    g.add(b.bake(false, true));
    const crowdCached = idleCrowd.map((ped) => ({
      group: ped,
      torso: ped.getObjectByName('torso') || null,
      head: ped.getObjectByName('head') || null,
      phase: Number(ped.userData.phase) || 0,
    }));
    return { group: g, crowd: crowdCached, smartPeds, fans, gates, smoke, boats };
  }

  let currentRoute = -1;
  let currentFree = false;
  let prevTime = 0;
  let lastPedTime = 0;
  let jetEnter = 0;
  let jetPass = -1;
  let jetCrossS = 0;

  function disposeChunk(group: THREE.Group): void {
    group.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry && !o.geometry.userData.shared) {
        o.geometry.dispose();
      }
    });
  }

  function clearChunks(): void {
    for (const c of chunks.values()) {
      scene.remove(c.group);
      disposeChunk(c.group);
    }
    chunks.clear();
    signalMeshes.clear();
  }

  function update(s: number, worldTime: number, light: boolean, route: number, free: boolean): number {
    setActiveRoadRoute(route);
    if (currentRoute !== route || currentFree !== free) {
      clearChunks();
      currentRoute = route;
      currentFree = free;
    }
    const pedDt = lastPedTime > 0 ? Math.min(0.08, Math.max(0, worldTime - lastPedTime)) : 0.016;
    lastPedTime = worldTime;

    const minId = Math.floor((s - 24) / 24);
    const maxId = Math.floor((s + (light ? 96 : 132)) / 24);

    for (const [k, obj] of chunks.entries()) {
      const id = Number(k.split('_')[1]);
      if (id < minId - 1 || id > maxId + 1) {
        scene.remove(obj.group);
        disposeChunk(obj.group);
        chunks.delete(k);
      }
    }

    // Build all initial chunks immediately; throttle while riding (1/frame on mobile/light) to prevent hitching!
    const initialLoad = chunks.size === 0;
    const maxBuild = light ? 1 : 2;
    let builtNow = 0;
    for (let id = minId; id <= maxId; id++) {
      const key = `${route}_${id}`;
      if (!chunks.has(key)) {
        if (!initialLoad && builtNow >= maxBuild) break;
        const built: ChunkRecord =
          route === 3
            ? { group: expressChunk(id, makeRoadStrip, free, buildRealisticTree), crowd: [], smartPeds: [], fans: [], gates: [], smoke: [], boats: [] }
            : buildCityChunk(id, route);
        chunks.set(key, built);
        scene.add(built.group);
        builtNow++;
      }
    }

    // Subtle living idle sway, spinning exhaust fans, rising coffee/mill smoke, bobbing boats & railway gates
    const headS = route === 0 ? s + 130 - ((s + worldTime * 19 + 130) % 280) : -9999;
    for (const chunk of chunks.values()) {
      for (const ped of chunk.crowd) {
        if (Math.abs(-ped.group.position.z - s) > (light ? 45 : 80)) continue;
        const ph = worldTime * 1.45 + ped.phase;
        if (ped.torso) ped.torso.rotation.x = 0.02 + Math.sin(ph) * 0.015;
        if (ped.head) ped.head.rotation.y = Math.sin(ph * 0.55) * 0.25;
      }
      if (chunk.smartPeds.length > 0) {
        updateSmartPedestrians(chunk.smartPeds, pedDt, worldTime, s, light);
      }
      for (const fan of chunk.fans) {
        fan.rotation.x = worldTime * 9.5;
      }
      for (const sm of chunk.smoke) {
        const cycle = (worldTime * 0.65 + sm.phase) % 1;
        sm.mesh.position.y = sm.baseY + cycle * 2.15;
        const sc = 0.55 + cycle * 1.15;
        sm.mesh.scale.setScalar(sc);
      }
      for (const bt of chunk.boats) {
        bt.mesh.position.y = bt.baseY + Math.sin(worldTime * 1.6 + bt.phase) * 0.06;
        bt.mesh.rotation.z = Math.sin(worldTime * 1.1 + bt.phase) * 0.035;
      }
      for (const gt of chunk.gates) {
        const nearTrain = Math.abs(headS - 35 - gt.s) < 75;
        const targetRot = nearTrain ? 0 : -1.28;
        gt.arm.rotation.z += (targetRot - gt.arm.rotation.z) * 0.08;
      }
    }

    // Ambient circling birds drifting gently across the skyline above the player
    const rcx = roadCenter(s);
    const baseElev = roadElevation(s, route);
    for (const bd of birds) {
      const ang = worldTime * bd.spd + bd.ph;
      bd.group.position.set(rcx + Math.cos(ang) * bd.r, baseElev + bd.h + Math.sin(ang * 1.7) * 0.9, -s - 38 + Math.sin(ang) * bd.r);
      bd.group.rotation.y = -ang + PI / 2;
      const flap = Math.sin(worldTime * 8.5 + bd.ph) * 0.48;
      bd.lw.rotation.z = flap;
      bd.rw.rotation.z = -flap;
    }

    // Floating sky lanterns softly drifting above Valankulam Lake & Race Course night boulevard
    const showLanterns = route === 1 || route === 5;
    for (const ln of lanterns) {
      ln.mesh.visible = showLanterns;
      if (showLanterns) {
        ln.mesh.position.set(
          rcx + ln.ox + Math.sin(worldTime * 0.4 + ln.ph) * 1.4,
          baseElev + ln.h + ((worldTime * 0.65 + ln.ph * 2) % 9),
          -s + ln.oz,
        );
      }
    }

    for (const [n, refs] of signalMeshes.entries()) {
      const red = isSignalRed(n, worldTime);
      refs.red.visible = red;
      refs.green.visible = !red;
      refs.bar.visible = red;
    }

    // Subtle shimmer scroll on Valankulam Lake
    if (route === 1) {
      getTexturePack().waterLake.offset.y = (worldTime * 0.04) % 1;
    }

    // Fully articulated 6-coach Southern Railway train smoothly riding the curved -34.5 m track + pantograph sparks!
    let trainProximity = 0;
    if (route === 0) {
      trainCoaches.forEach((coach, i) => {
        const cs = headS - i * 16.2;
        coach.visible = cs > s - 56 && cs < s + 178;
        if (coach.visible) {
          coach.position.set(roadCenter(cs) - 34.5, 0.0, -cs);
          coach.rotation.y = roadYaw(cs);
        }
      });
      pantoSpark.visible = trainCoaches[0].visible && Math.sin(worldTime * 37) > 0.78;
      if (pantoSpark.visible) {
        pantoSpark.scale.setScalar(0.6 + (Math.sin(worldTime * 53) * 0.5 + 0.5) * 0.9);
      }
      trainProximity = Math.max(0, 1 - Math.abs(headS - 40 - s) / 85);
    } else {
      pantoSpark.visible = false;
      trainCoaches.forEach((c) => {
        c.visible = false;
      });
    }

    if (route === 3 && s >= 2600 && s < 3960) {
      if (!prevTime || worldTime < prevTime) jetEnter = worldTime;
      prevTime = worldTime;
      const elapsed = worldTime - jetEnter;
      const phase = elapsed % 27;
      if (jetPass !== Math.floor(elapsed / 27) || elapsed === 0) {
        jetPass = Math.floor(elapsed / 27);
        jetCrossS = s + 98;
      }
      jetGroup.visible = phase < 7.6;
      if (jetGroup.visible) {
        const x = (3.65 - phase) * 33;
        jetGroup.position.set(roadCenter(jetCrossS) + x, 19 - 0.14 * x, -jetCrossS - phase * 4);
      }
    } else {
      jetGroup.visible = false;
      prevTime = 0;
      jetPass = -1;
    }

    void coffeeBayFactor;
    return trainProximity;
  }

  return { update, reset: clearChunks };
}
