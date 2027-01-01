import * as THREE from 'three';
import { airport, bridgeName, exits, height, ramp, serviceAt, serviceLength } from './highway';
import { PartBatch, sharedMats, signTexture } from './models';
import { roadCenter } from './sim';
import { getKanpurPack, addKanpurMedianRailing } from './kanpurStyle';
import { getTexturePack } from './textures';

const PI = Math.PI;
const INK = 0x29323a;
const RAIL = 0xc2bdb0;

let signTex: THREE.CanvasTexture[] = [];
let towerMats: THREE.Material[] = [];
let curbMat: THREE.MeshStandardMaterial;
let soilMat: THREE.MeshStandardMaterial;
let pierMat: THREE.MeshStandardMaterial;
let railMat: THREE.MeshStandardMaterial;

let plainRoadMat: THREE.MeshStandardMaterial;
let catEyeMat: THREE.MeshBasicMaterial;

function ensureAssets(): void {
  if (signTex.length) return;
  const pack = getTexturePack();
  const K = getKanpurPack();
  curbMat = K.curbYellowBlackMat;
  soilMat = new THREE.MeshStandardMaterial({ map: pack.konguSoil, roughness: 0.98 });
  pierMat = K.concreteRawMat;
  railMat = new THREE.MeshStandardMaterial({ color: RAIL, roughness: 0.65, metalness: 0.35 });
  plainRoadMat = K.plainRoadMat;
  catEyeMat = new THREE.MeshBasicMaterial({ color: 0xffc438 });

  const labels = [
    'UPPILIPALAYAM',
    'LAKSHMI MILLS',
    'HOPES COLLEGE',
    'PEELAMEDU',
    'SITRA · CJB',
    'CHINNIYAMPALAYAM',
    'NEELAMBUR',
    ...exits.map((e) => `↖  ${e.name.toUpperCase()}`),
    'AVINASHI ROAD HWY',
    'KANIYUR TOLL PLAZA',
    'OPEN  ↓',
    'SALEM  ↑',
    'AIRPORT  T1 · CJB',
    'FUN REPUBLIC MALL',
    'KMCH HOSPITAL · 24×7',
    'GANDHIPURAM / VELANKULAM / PEELAMEDU',
  ];
  signTex = labels.map((n, i) => {
    if (i === 15) return signTexture(n, '#7a194a', '#ffd86b');
    if (i === 16) return signTexture(n, '#0d5478', '#a8f0ff');
    if (i === 17) return signTexture(n, '#0b6046', '#f4fff8');
    return signTexture(n, i < 7 ? '#154e84' : '#0b6046');
  });

  towerMats = [
    new THREE.MeshLambertMaterial({ map: pack.glassTower }),
    new THREE.MeshLambertMaterial({ map: pack.neonMallFacade }),
    K.facadeMats[0],
    K.facadeMats[2],
    K.facadeMats[3],
    new THREE.MeshLambertMaterial({ map: pack.millBrick }),
  ];
  sharedMats.signs.push(towerMats[0] as THREE.MeshLambertMaterial, towerMats[1] as THREE.MeshLambertMaterial);
}

function buildAtcTower(b: PartBatch, x: number, z: number): void {
  // Modern Coimbatore International Airport (CJB) Glass Terminal, Hangars & ATC Control Tower
  const K = getKanpurPack();
  // Cantilevered glass terminal hall + overhanging sweeping roof canopy
  b.box(0xdde4e8, x + 6.5, 4.2, z, 11.2, 8.4, 23.6);
  b.box(towerMats[0], x + 0.85, 4.0, z, 0.2, 6.2, 22.8);
  b.box(0xcfd8dc, x + 4.4, 8.75, z, 15.6, 0.85, 25.0, 0, 0, -0.05);
  b.box(0x154e84, x - 3.2, 8.95, z, 0.65, 0.65, 25.0);
  // Terminal drop-off canopy pillars
  for (const pz of [-9, -3, 3, 9]) {
    b.cyl(0xd8dde0, x - 2.2, 4.2, z + pz, 0.22, 8.4);
  }
  // Distant curved aircraft hangar behind terminal
  b.box(K.concreteRawMat, x + 22.0, 3.6, z - 8, 12.0, 7.2, 16.0);
  b.oval(0xcfd5da, x + 22.0, 7.2, z - 8, 6.1, 2.2, 8.0);
  // ATC Control Tower
  b.cyl(K.concreteRawMat, x + 3.2, 14.0, z, 1.9, 23.0, 0, 0, 0, 1.45, 12);
  b.box(0x154e84, x + 3.2, 25.8, z, 5.4, 0.85, 5.4);
  b.cyl(0x1d405c, x + 3.2, 27.6, z, 3.2, 2.8, 0, 0, 0, 2.55, 8);
  b.cyl(0x2a6185, x + 3.2, 27.8, z, 3.35, 1.8, 0, 0, 0, 2.85, 8);
  b.cyl(0xf2f0ea, x + 3.2, 29.4, z, 3.4, 0.55, 0, 0, 0, 3.4, 10);
  b.oval(0xf4f4f0, x + 3.2, 30.7, z, 1.15, 0.9, 1.15);
  b.cyl(0x3a3f44, x + 3.2, 32.6, z, 0.08, 2.6);
  b.oval(0xff2e2e, x + 3.2, 34.0, z, 0.24, 0.24, 0.24);
  b.box(0xedf2f6, x + 0.8, 30.5, z, 2.1, 0.65, 0.18, 0, 0.45);
}

function buildTollPlaza(b: PartBatch, z: number): void {
  b.box(0x153d56, 7.4, 6.4, z, 30.8, 0.8, 10.6);
  b.box(0xf5b92a, 7.4, 6.62, z + 5.35, 30.8, 0.16, 0.14);
  for (const x of [-7.55, 7.4, 22.35]) {
    b.box(curbMat, x, 0.42, z, 1.04, 0.84, 12.8);
    b.box(0x146e55, x, 1.12, z, 1.03, 1.4, 3.2);
    b.box(0x203548, x, 2.32, z, 1.04, 1.16, 3.2);
    b.box(0xabadae, x, 3.0, z + 3.8, 0.62, 6.0, 0.72);
    b.box(0xabadae, x, 3.0, z - 3.8, 0.62, 6.0, 0.72);
  }
  b.plane(signTex[11], 0, 7.8, z + 5.38, 12.2, 2.1, 0, 0, true);
  b.plane(signTex[12], -4.45, 5.35, z + 5.45, 2.8, 0.95, 0, 0, true);
  b.plane(signTex[12], 0, 5.35, z + 5.45, 2.8, 0.95, 0, 0, true);
  b.plane(signTex[13], 14.8, 7.8, z + 5.38, 11.4, 2.1, 0, 0, true);
}

function makeExpressWall(
  startS: number,
  offsetX: number,
  width: number,
  yBottomOffset: number,
  yTopOffset: number,
  mat: THREE.Material,
  vDiv = 4,
  segs = 12,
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
    const x0 = roadCenter(s0) + offsetX;
    const x1 = roadCenter(s1) + offsetX;
    const h0 = height(s0);
    const h1 = height(s1);
    const z0 = -s0;
    const z1 = -s1;
    const v0 = s0 / vDiv;
    const v1 = s1 / vDiv;
    pushQuad([x0 - hw, h0 + yTopOffset, z0], [x0 + hw, h0 + yTopOffset, z0], [x1 + hw, h1 + yTopOffset, z1], [x1 - hw, h1 + yTopOffset, z1], v0, v1);
    pushQuad([x0 - hw, h0 + yBottomOffset, z0], [x0 - hw, h0 + yTopOffset, z0], [x1 - hw, h1 + yTopOffset, z1], [x1 - hw, h1 + yBottomOffset, z1], v0, v1);
    pushQuad([x0 + hw, h0 + yTopOffset, z0], [x0 + hw, h0 + yBottomOffset, z0], [x1 + hw, h1 + yBottomOffset, z1], [x1 + hw, h1 + yTopOffset, z1], v0, v1);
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

export function expressChunk(
  id: number,
  roadBuilder: (startS: number, isHighway?: boolean) => THREE.Mesh,
  free: boolean,
  treeBuilder?: (x: number, z: number, species: 'palm' | 'rain' | 'gulmohar', seed: number, baseY: number) => THREE.Group,
): THREE.Group {
  ensureAssets();
  const start = id * 24;
  const s = start + 12;
  const z = -s;
  const cx = roadCenter(s);
  const g = new THREE.Group();
  const b = new PartBatch();
  const city = new PartBatch();

  // Wide textured Kongu soil ground plane
  city.box(soilMat, 0, -0.35, z, 280, 0.4, 25.0);

  const deckGroup = new THREE.Group();
  const deck = roadBuilder(start, true);
  const pos = deck.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const at = -pos.getZ(i);
    pos.setY(i, height(at));
  }
  deck.geometry.computeVertexNormals();
  deckGroup.add(deck);

  // Adjacent oncoming carriageway shifted cleanly +14.8 m (zero z-fighting overlap under median barrier!)
  const oncoming = roadBuilder(start, true);
  const op = oncoming.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < op.count; i++) {
    const at = -op.getZ(i);
    op.setX(i, op.getX(i) + 14.8);
    op.setY(i, height(at));
  }
  oncoming.geometry.computeVertexNormals();
  deckGroup.add(oncoming);

  // Curved & elevation-conforming median barrier, paved shoulders, and guardrails (zero z-fighting overlap with main lanes!)
  const svc = serviceAt(s);
  const hasExitRamp = free && (svc || ramp(s) > 0.05);
  deckGroup.add(makeExpressWall(start, 7.4, 0.56, 0.0, 1.02, curbMat, 4, 16));
  // Kanpur-style yellow metal pedestrian guard railing atop highway median divider (outside toll plaza)
  if (!(s >= 11100 && s < 11150) && !airport(s)) {
    addKanpurMedianRailing(deckGroup, start, () => 7.4, 1.02, 3);
  }
  if (!hasExitRamp) {
    deckGroup.add(makeExpressWall(start, -7.825, 0.85, -0.2, -0.002, plainRoadMat, 6, 16));
    deckGroup.add(makeExpressWall(start, -8.22, 0.34, -0.02, 0.92, railMat, 4, 16));
  }
  deckGroup.add(makeExpressWall(start, 22.625, 0.85, -0.2, -0.002, plainRoadMat, 6, 16));
  deckGroup.add(makeExpressWall(start, 23.02, 0.34, -0.02, 0.92, railMat, 4, 16));

  // Concrete elevated viaduct deck slab & side girders when rising onto flyovers
  const hMid = height(s);
  if (hMid > 0.25) {
    deckGroup.add(makeExpressWall(start, 7.4, 31.6, -1.15, -0.02, pierMat, 12, 16));
    deckGroup.add(makeExpressWall(start, -8.3, 0.45, -1.3, 0.55, pierMat, 8, 16));
    deckGroup.add(makeExpressWall(start, 23.1, 0.45, -1.3, 0.55, pierMat, 8, 16));
  }
  if (hMid > 0.6) {
    b.box(pierMat, cx + 7.4, hMid / 2 - 0.3, z, 2.5, hMid, 2.8);
  }

  // Median reflector cat's-eyes & dual-arm highway sodium lamp masts
  for (let cs = start + 3; cs < start + 24; cs += 6) {
    const ch = height(cs);
    const pitch = Math.atan2(height(cs + 1) - height(cs - 1), 2);
    b.box(catEyeMat, roadCenter(cs) + 6.95, ch + 0.02, -cs, 0.12, 0.025, 0.18, pitch);
    b.box(catEyeMat, roadCenter(cs) + 7.85, ch + 0.02, -cs, 0.12, 0.025, 0.18, pitch);
  }

  // Median bougainvillea planters (magenta & green bursts along Avinashi Road!)
  if (id % 2 === 0 && !airport(s)) {
    for (const mz of [-6, 0, 6]) {
      const mh = height(s - mz);
      const mcx = roadCenter(s - mz);
      b.cyl(0x1f6237, mcx + 7.4, mh + 1.18, z + mz, 0.34, 0.38, 0, 0, 0, 0.26, 7);
      b.oval(id % 4 === 0 ? 0xd9387a : 0xe85a98, mcx + 7.4, mh + 1.44, z + mz, 0.38, 0.26, 0.44);
    }
  }

  b.cyl(INK, cx + 7.4, hMid + 3.6, z, 0.09, 6.2);
  b.box(INK, cx + 7.4, hMid + 6.55, z, 2.5, 0.1, 0.1);
  b.box(sharedMats.light, cx + 6.25, hMid + 6.5, z, 0.46, 0.08, 0.2);
  b.box(sharedMats.light, cx + 8.55, hMid + 6.5, z, 0.46, 0.08, 0.2);

  if (hasExitRamp) {
    deckGroup.add(makeExpressWall(start, -9.6, 4.4, -0.18, -0.004, plainRoadMat, 12, 16));
  }

  const ex = exits.find((e) => Math.abs(e.at - s) < 12 || Math.abs(e.at - 72 - s) < 12);
  if (ex) {
    const idx = exits.indexOf(ex);
    b.cyl(INK, cx - 7.7, hMid + 4.2, z, 0.18, 8.4);
    b.cyl(INK, cx + 7.6, hMid + 4.2, z, 0.18, 8.4);
    b.box(0x145088, cx - 0.05, hMid + 7.25, z, 16.2, 0.42, 0.42);
    b.box(0xf4f6f8, cx - 0.05, hMid + 7.62, z, 15.8, 0.18, 0.28);
    b.plane(signTex[7 + idx], cx - 3.3, hMid + 7.2, z + 0.26, 6.4, 1.5, 0, 0, true);
    b.plane(signTex[10], cx + 3.5, hMid + 7.2, z + 0.26, 5.4, 1.5, 0, 0, true);
  } else if (id % 8 === 3) {
    const label = bridgeName(s).toUpperCase();
    const bIdx = Math.min(6, Math.max(0, Math.floor(s / 1008)));
    // Signature blue-white arched steel highway gantry spanning carriageway
    b.cyl(0xf2f4f6, cx - 7.7, hMid + 4.1, z, 0.19, 8.2);
    b.cyl(0xf2f4f6, cx + 7.6, hMid + 4.1, z, 0.19, 8.2);
    b.box(0x154e84, cx - 0.05, hMid + 7.1, z, 16.0, 0.36, 0.38);
    b.box(0x154e84, cx - 0.05, hMid + 8.05, z, 14.0, 0.22, 0.24);
    b.box(0xf4f6f8, cx - 7.0, hMid + 7.6, z, 0.24, 1.1, 0.24, 0, 0, -0.35);
    b.box(0xf4f6f8, cx + 6.9, hMid + 7.6, z, 0.24, 1.1, 0.24, 0, 0, 0.35);
    b.plane(
      label === 'AIRPORT · CJB' ? signTex[14] : signTex[bIdx],
      cx,
      hMid + 7.0,
      z + 0.24,
      8.6,
      1.65,
      0,
      0,
      true,
    );
  }

  if (airport(s)) {
    b.box(0x9a998d, cx + 29.9, 2.5, z, 0.6, 5.0, 24.1);
    b.box(towerMats[0], cx + 29.55, 3.8, z, 0.15, 0.9, 24.1);
    if (id % 4 === 0) {
      b.plane(signTex[14], cx + 29.3, 2.6, z, 6.8, 1.6, -PI / 2, 0, true);
    }
    // Real Coimbatore International Airport (CJB) ATC Control Tower & Terminal
    if (id === 116 || id === 148) {
      buildAtcTower(b, cx + 35.4, z);
    }
  } else {
    for (const side of [-1, 1]) {
      const hT = 11 + ((id * 11 + (side > 0 ? 3 : 7)) % 5) * 6;
      const tx = cx + (side < 0 ? -27.3 : 36.9);
      const isFunMall = side < 0 && id > 0 && id % 26 === 10;
      const isKmch = side > 0 && id > 0 && id % 28 === 18;
      if (isFunMall) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(12, 16, 22), towerMats[1]);
        mesh.position.set(tx, 8, z);
        g.add(mesh);
        b.box(0xd9387a, tx + 6.1, 15.8, z, 0.25, 0.5, 21.8);
        b.plane(signTex[15], tx + 6.2, 12.6, z, 11.4, 2.3, PI / 2, 0, true);
      } else if (isKmch) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(12.5, 22, 20), towerMats[0]);
        mesh.position.set(tx, 11, z);
        g.add(mesh);
        // Hospital cross emblem & blue roof parapet
        b.box(0x0d5478, tx - 6.3, 21.5, z, 0.35, 1.2, 20.2);
        b.box(0xd93829, tx - 6.45, 18.2, z, 0.18, 2.2, 0.65);
        b.box(0xd93829, tx - 6.45, 18.2, z, 0.18, 0.65, 2.2);
        b.plane(signTex[16], tx - 6.45, 14.5, z, 11.2, 2.1, -PI / 2, 0, true);
      } else {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(11, hT, 16),
          towerMats[(id + (side > 0 ? 1 : 0)) % towerMats.length],
        );
        mesh.position.set(tx, hT / 2, z);
        g.add(mesh);
      }
    }
    // Realistic palms, rain trees & occasional gulmohar flanking Avinashi Road highway
    if (treeBuilder && !hasExitRamp) {
      const spL = id % 3 === 0 ? 'palm' : id % 5 === 0 ? 'gulmohar' : 'rain';
      const spR = id % 2 === 0 ? 'palm' : 'rain';
      g.add(treeBuilder(cx - 12.4, z - 4, spL, id * 7 + 3, -0.15));
      g.add(treeBuilder(cx + 27.0, z + 5, spR, id * 11 + 9, -0.15));
    }
  }

    // Add subtle green slip-lane directional signboard on left shoulder approaching Free Ride exits
    if (id === 14 || id === 48 || id === 88) {
      b.cyl(INK, cx - 8.4, hMid + 2.4, z, 0.1, 4.8);
      b.plane(signTex[17], cx - 10.6, hMid + 4.0, z + 0.12, 4.8, 1.25, 0, 0, true);
    }

  if (s >= 11112 && s < 11136) {
    const tollGroup = new THREE.Group();
    tollGroup.position.x = cx;
    const tb = new PartBatch();
    buildTollPlaza(tb, z);
    tollGroup.add(tb.bake(false, true));
    g.add(tollGroup);
  }

  g.add(deckGroup);
  g.add(b.bake(false, true));
  const cBake = city.bake(false, true);
  cBake.position.x = cx;
  g.add(cBake);

  void serviceLength;
  return g;
}
