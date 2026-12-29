import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  MARUDHAMALAI_ANCHORS,
  MARUDHAMALAI_GHAT,
  OOTY_ANCHORS,
  OOTY_GHAT,
  marudhamalaiBaseHeight,
  ootyBaseHeight,
  type GhatRoadData,
} from './openWorldTerrain';
import { getHillPbrPack, type HillPbrPack } from './openWorldTextures';
import { buildVehicle } from './models';

export interface AnimatedHillSystem {
  group: THREE.Group;
  update: (dt: number, worldTime: number) => void;
}

/** Builds a smooth drivable asphalt ribbon + masonry retaining wall + striped parapet + guardrails + ghat signage! */
function buildGhatRoadMesh(
  road: GhatRoadData,
  pbr: HillPbrPack,
  isOoty: boolean,
): THREE.Group {
  const grp = new THREE.Group();
  const hw = road.width * 0.5;
  const samples = road.samples;

  // 1. Top drivable asphalt deck ribbon
  const topPos: number[] = [];
  const topUv: number[] = [];
  const topIdx: number[] = [];

  // 2. Outer stone masonry retaining wall skirt dropping straight down to ground!
  const wallPos: number[] = [];
  const wallUv: number[] = [];
  const wallIdx: number[] = [];

  // 3. Low black-and-yellow striped parapet curb on outer shoulder
  const parPos: number[] = [];
  const parUv: number[] = [];
  const parIdx: number[] = [];

  let tv = 0;
  let wv = 0;
  let pv = 0;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const lx = s.x - s.nx * hw;
    const lz = s.z - s.nz * hw;
    const rx = s.x + s.nx * hw;
    const rz = s.z + s.nz * hw;
    const vCoord = s.s / 14;

    topPos.push(lx, s.y + 0.08, lz, rx, s.y + 0.08, rz);
    topUv.push(0, vCoord, 1, vCoord);

    if (i < samples.length - 1) {
      topIdx.push(tv, tv + 1, tv + 2, tv + 1, tv + 3, tv + 2);
    }
    tv += 2;

    // Retaining wall skirts on BOTH sides (drops deep into terrain so road never floats!)
    const baseDrop = Math.max(-2, s.y - 28);
    // Left side wall
    wallPos.push(lx - s.nx * 0.45, baseDrop, lz - s.nz * 0.45, lx - s.nx * 0.45, s.y + 0.15, lz - s.nz * 0.45);
    wallUv.push(vCoord * 1.4, 0, vCoord * 1.4, Math.max(1, (s.y - baseDrop) / 5));
    // Right side wall
    wallPos.push(rx + s.nx * 0.45, s.y + 0.15, rz + s.nz * 0.45, rx + s.nx * 0.45, baseDrop, rz + s.nz * 0.45);
    wallUv.push(vCoord * 1.4, Math.max(1, (s.y - baseDrop) / 5), vCoord * 1.4, 0);

    if (i < samples.length - 1) {
      // Left quad
      wallIdx.push(wv, wv + 1, wv + 4, wv + 1, wv + 5, wv + 4);
      // Right quad
      wallIdx.push(wv + 2, wv + 3, wv + 6, wv + 3, wv + 7, wv + 6);
    }
    wv += 4;

    // Concrete safety parapet wall (0.72m high) on both sides when elevated above ground
    const parH = s.y > 2.2 ? 0.85 : 0.25;
    parPos.push(lx - s.nx * 0.15, s.y + 0.05, lz - s.nz * 0.15, lx - s.nx * 0.15, s.y + parH, lz - s.nz * 0.15);
    parUv.push(vCoord * 3.0, 0, vCoord * 3.0, 1);
    parPos.push(rx + s.nx * 0.15, s.y + parH, rz + s.nz * 0.15, rx + s.nx * 0.15, s.y + 0.05, rz + s.nz * 0.15);
    parUv.push(vCoord * 3.0, 1, vCoord * 3.0, 0);
    if (i < samples.length - 1) {
      parIdx.push(pv, pv + 1, pv + 4, pv + 1, pv + 5, pv + 4);
      parIdx.push(pv + 2, pv + 3, pv + 6, pv + 3, pv + 7, pv + 6);
    }
    pv += 4;
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUv, 2));
  roadGeo.setIndex(topIdx);
  roadGeo.computeVertexNormals();
  const roadMat = new THREE.MeshStandardMaterial({
    map: pbr.ghatAsphaltMap,
    normalMap: pbr.ghatAsphaltNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.84,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  grp.add(roadMesh);

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUv, 2));
  wallGeo.setIndex(wallIdx);
  wallGeo.computeVertexNormals();
  const wallMat = new THREE.MeshStandardMaterial({
    map: pbr.stoneWallMap,
    normalMap: pbr.stoneWallNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  grp.add(new THREE.Mesh(wallGeo, wallMat));

  const parGeo = new THREE.BufferGeometry();
  parGeo.setAttribute('position', new THREE.Float32BufferAttribute(parPos, 3));
  parGeo.setAttribute('uv', new THREE.Float32BufferAttribute(parUv, 2));
  parGeo.setIndex(parIdx);
  parGeo.computeVertexNormals();
  const parMat = new THREE.MeshStandardMaterial({
    map: pbr.parapetStripeMap,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  grp.add(new THREE.Mesh(parGeo, parMat));

  // Add steel guardrail reflectors, chevron curve signs, hairpin bend boards & yellow-top milestones!
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.55, metalness: 0.6 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
  const chevRMat = new THREE.MeshBasicMaterial({ map: pbr.chevronRightTex, side: THREE.DoubleSide });
  const chevLMat = new THREE.MeshBasicMaterial({ map: pbr.chevronLeftTex, side: THREE.DoubleSide });
  const steepMat = new THREE.MeshBasicMaterial({ map: pbr.steepDescentTex, side: THREE.DoubleSide });
  const shelterRoofMat = new THREE.MeshStandardMaterial({ map: pbr.corrugatedTerraMap, roughness: 0.85 });

  let bendCount = 0;
  const totalBends = isOoty ? 6 : 3;

  for (let i = 10; i < samples.length - 12; i += 4) {
    const s = samples[i];
    const prev = samples[i - 4];
    const next = samples[i + 4];
    // Compute curvature to detect sharp hairpin bends!
    const crossY = (s.tx - prev.tx) * (next.tz - s.tz) - (s.tz - prev.tz) * (next.tx - s.tx);
    const turnDot = prev.tx * next.tx + prev.tz * next.tz;

    // Place chevron signs along outer curve of every bend!
    if (turnDot < 0.91 && s.y > 2.5) {
      const outerSign = crossY >= 0 ? 1 : -1;
      const sx = s.x + s.nx * outerSign * (hw + 0.65);
      const sz = s.z + s.nz * outerSign * (hw + 0.65);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.9, 5), postMat);
      post.position.set(sx, s.y + 0.95, sz);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), outerSign > 0 ? chevRMat : chevLMat);
      plate.position.set(sx, s.y + 1.85, sz);
      plate.rotation.y = Math.atan2(-s.tx, -s.tz);
      grp.add(post, plate);

      // Major hairpin warning board once per sharp apex
      if (turnDot < 0.72 && i % 16 === 0 && bendCount < totalBends) {
        bendCount++;
        const bx = s.x - s.nx * outerSign * (hw + 1.2);
        const bz = s.z - s.nz * outerSign * (hw + 1.2);
        const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.8, 6), postMat);
        bp.position.set(bx, s.y + 1.4, bz);
        const bSign = new THREE.Mesh(
          new THREE.PlaneGeometry(1.45, 1.45),
          new THREE.MeshBasicMaterial({ map: pbr.hairpinSignTex(bendCount, totalBends), side: THREE.DoubleSide }),
        );
        bSign.position.set(bx, s.y + 2.65, bz);
        bSign.rotation.y = Math.atan2(-s.tx, -s.tz);
        grp.add(bp, bSign);
      }
    }

    // Ghat road streetlamps & stone milestones periodically
    if (i % 24 === 0 && s.y > 1.5) {
      const lx = s.x + s.nx * (hw + 0.6);
      const lz = s.z + s.nz * (hw + 0.6);
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.4, 6), postMat);
      lp.position.set(lx, s.y + 2.7, lz);
      const lh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.24), lampMat);
      lh.position.set(lx - s.nx * 0.45, s.y + 5.35, lz - s.nz * 0.45);
      grp.add(lp, lh);
    }

    if (i % 48 === 0 && s.y > 4 && s.y < (isOoty ? 74 : 38)) {
      const mx = s.x - s.nx * (hw + 1.1);
      const mz = s.z - s.nz * (hw + 1.1);
      const kmLeft = Math.max(1, Math.round((1 - s.t) * (isOoty ? 28 : 7)));
      const kmDone = Math.max(1, Math.round(s.t * (isOoty ? 28 : 7)));
      const msTex = pbr.milestoneTex(
        isOoty ? `OOTY ${kmLeft} KM` : `TEMPLE ${kmLeft} KM`,
        isOoty ? `MTP ${kmDone} KM` : `BASE ${kmDone} KM`,
      );
      const ms = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 1.15, 0.36),
        new THREE.MeshStandardMaterial({ map: msTex, roughness: 0.78 }),
      );
      ms.position.set(mx, s.y + 0.58, mz);
      ms.rotation.y = Math.atan2(s.nx, s.nz);
      grp.add(ms);
    }

    // Steep descent sign on downhill return segments
    if (i === Math.floor(samples.length * (isOoty ? 0.78 : 0.76))) {
      const dx = s.x + s.nx * (hw + 1.0);
      const dz = s.z + s.nz * (hw + 1.0);
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.7, 6), postMat);
      sp.position.set(dx, s.y + 1.35, dz);
      const sBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.05), steepMat);
      sBoard.position.set(dx, s.y + 2.55, dz);
      sBoard.rotation.y = Math.atan2(-s.tx, -s.tz);
      grp.add(sp, sBoard);
    }

    // Roadside rest shelter pavilion matching Ooty reference sheet!
    if (isOoty && (i === 130 || i === 230)) {
      const rx = s.x - s.nx * (hw + 3.8);
      const rz = s.z - s.nz * (hw + 3.8);
      const shelter = new THREE.Group();
      shelter.position.set(rx, s.y, rz);
      shelter.rotation.y = Math.atan2(s.tx, s.tz);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.4, 3.2), new THREE.MeshStandardMaterial({ color: 0x9b968d, roughness: 0.9 }));
      pad.position.y = 0.2;
      shelter.add(pad);
      for (const px of [-1.9, 1.9]) {
        for (const pz of [-1.2, 1.2]) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.5, 0.24), new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.85 }));
          p.position.set(px, 1.45, pz);
          shelter.add(p);
        }
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.15, 4), shelterRoofMat);
      roof.position.y = 3.2;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.15, 1, 0.85);
      shelter.add(roof);
      grp.add(shelter);
    }
  }

  return grp;
}

/** Tiny iconic Tamil Nadu TNSTC bus (green/white or yellow/black) for Bus Stands! */
function makeTnstcBus(greenTheme: boolean): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(2.6, 2.4, 9.2, 2, 0.16),
    new THREE.MeshStandardMaterial({ color: greenTheme ? 0x1e8a4e : 0xf2f0e6, roughness: 0.55 }),
  );
  body.position.y = 1.65;
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(2.66, 0.85, 9.24),
    new THREE.MeshStandardMaterial({ color: greenTheme ? 0xecf0ea : 0x1f7d47, roughness: 0.55 }),
  );
  band.position.y = 2.05;
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2.68, 0.72, 8.2),
    new THREE.MeshStandardMaterial({ color: 0x17242e, roughness: 0.15, metalness: 0.45 }),
  );
  glass.position.y = 2.25;
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.9 });
  for (const wz of [-2.8, 2.8]) {
    for (const wx of [-1.25, 1.25]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.32, 10), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.52, wz);
      g.add(w);
    }
  }
  g.add(body, band, glass);
  return g;
}

function makeTinyAuto(): THREE.Group {
  const g = new THREE.Group();
  const yMat = new THREE.MeshStandardMaterial({ color: 0xf4c41c, roughness: 0.5 });
  const blk = new THREE.MeshStandardMaterial({ color: 0x1f2224, roughness: 0.85 });
  const hull = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.85, 2.4, 2, 0.12), yMat);
  hull.position.y = 0.65;
  const canopy = new THREE.Mesh(new RoundedBoxGeometry(1.32, 0.72, 1.65, 2, 0.16), blk);
  canopy.position.set(0, 1.38, 0.15);
  g.add(hull, canopy);
  return g;
}

function makeParkedCar(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.3 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(1.85, 0.65, 4.1, 2, 0.12), mat);
  base.position.y = 0.58;
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.58, 2.15, 2, 0.16), mat);
  cab.position.set(0, 1.15, 0.18);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.42, 1.85), new THREE.MeshStandardMaterial({ color: 0x1b2733, roughness: 0.15 }));
  win.position.set(0, 1.14, 0.18);
  g.add(base, cab, win);
  return g;
}

/** Stylized lush tropical / hill pine tree for rapid instancing on mountain slopes */
function makeTreeClump(x: number, y: number, z: number, scale: number, isPine: boolean): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 2.8 * scale, 5),
    new THREE.MeshStandardMaterial({ color: 0x563f2c, roughness: 0.95 }),
  );
  trunk.position.y = 1.4 * scale;
  g.add(trunk);
  if (isPine) {
    const pMat = new THREE.MeshStandardMaterial({ color: 0x244d2a, roughness: 0.92 });
    for (let k = 0; k < 3; k++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry((2.4 - k * 0.55) * scale, (3.4 - k * 0.4) * scale, 7), pMat);
      cone.position.y = (3.4 + k * 1.9) * scale;
      g.add(cone);
    }
  } else {
    const lMat = new THREE.MeshStandardMaterial({ color: 0x35692a, roughness: 0.9 });
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6 * scale, 0), lMat);
    crown.position.y = 3.5 * scale;
    crown.scale.set(1.2, 0.85, 1.15);
    g.add(crown);
  }
  return g;
}

/** Builds a continuous sculpted terrain mesh that ALWAYS stays cleanly beneath the drivable hairpin road! */
function buildSculptedHillMesh(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  segX: number,
  segZ: number,
  baseHeightFn: (x: number, z: number) => number,
  road: GhatRoadData,
  mat: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const clearR = road.width * 0.5 + 8.5;

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + cx;
    const wz = pos.getZ(i) + cz;
    let h = baseHeightFn(wx, wz);

    // Smoothly carve the road bench right underneath every winding switchback so road is NEVER buried!
    for (let k = 0; k < road.samples.length; k += 2) {
      const s = road.samples[k];
      const dx = wx - s.x;
      const dz = wz - s.z;
      const d = Math.hypot(dx, dz);
      if (d < clearR) {
        const capY = s.y - 0.55;
        if (h > capY) {
          const blend = Math.max(0, Math.min(1, d / clearR));
          h = THREE.MathUtils.lerp(capY, h, blend * blend * 0.35);
        }
      }
    }
    pos.setX(i, wx);
    pos.setY(i, h);
    pos.setZ(i, wz);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds the Marudhamalai Hill Temple Complex and/or Ooty Nilgiris Ghat Road & Hilltop Town.
 * Pass `only: 'marudhamalai' | 'ooty'` to load ONLY that single hill map for fast standalone Start Ride!
 */
export function buildHillsAndGhatSystems(
  parentScene: THREE.Scene,
  only?: 'marudhamalai' | 'ooty',
): AnimatedHillSystem {
  const buildMaru = !only || only === 'marudhamalai';
  const buildOoty = !only || only === 'ooty';
  const pbr = getHillPbrPack();
  const root = new THREE.Group();
  const waterfallMeshes: THREE.Mesh[] = [];
  const mistMeshes: THREE.Mesh[] = [];

  // Shared materials
  const graniteMat = new THREE.MeshStandardMaterial({
    map: pbr.graniteMap,
    normalMap: pbr.graniteNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
  });
  const hillGrassMat = new THREE.MeshStandardMaterial({
    map: pbr.grassSlopeMap,
    roughness: 0.96,
  });
  const teaMat = new THREE.MeshStandardMaterial({
    map: pbr.teaTerraceMap,
    normalMap: pbr.teaTerraceNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.9,
  });
  const templeStripeMat = new THREE.MeshStandardMaterial({
    map: pbr.templeStripeMap,
    normalMap: pbr.templeStripeNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.78,
  });
  const gopTierMat = new THREE.MeshStandardMaterial({
    map: pbr.gopuramTierMap,
    roughness: 0.72,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe8b92e,
    roughness: 0.24,
    metalness: 0.82,
  });
  const blueTempleMat = new THREE.MeshStandardMaterial({ color: 0x6c9dc7, roughness: 0.7 });
  const creamStoneMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc7, roughness: 0.86 });
  const plazaAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x4b4f54, roughness: 0.88 });
  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: pbr.stoneWallMap,
    normalMap: pbr.stoneWallNormal,
    roughness: 0.92,
  });

  // =========================================================================
  // 1. MARUDHAMALAI HILL TEMPLE COMPLEX (West of Coimbatore!)
  // =========================================================================
  const mGrp = new THREE.Group();

  // Main granite & green sculpted heightfield cradling the hairpin road & hilltop Murugan Temple!
  // Uses shared marudhamalaiBaseHeight() so visual mesh & solid collision match to the millimeter!
  const mTerrain = buildSculptedHillMesh(
    -1550,
    -1075,
    -520,
    -240,
    38,
    24,
    marudhamalaiBaseHeight,
    MARUDHAMALAI_GHAT,
    hillGrassMat,
  );
  mGrp.add(mTerrain);

  // Exposed warm pink-brown granite boulder outcrops framing the temple wall & stair edges (kept outside road lane!)
  const boulderSpots: Array<[number, number, number, number, number]> = [
    [-1330, 12, -356, 16, 11],
    [-1385, 22, -342, 14, 12],
    [-1415, 28, -424, 18, 12],
    [-1350, 22, -412, 15, 11],
    [-1280, 10, -344, 13, 9],
    [-1205, 4, -365, 14, 8],
    [-1460, 22, -460, 20, 12],
  ];
  for (const [bx, by, bz, r, h] of boulderSpots) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), graniteMat);
    b.position.set(bx, by, bz);
    b.scale.set(1.2, h / r, 0.95);
    mGrp.add(b);
  }

  // Drivable Winding Hairpin Ghat Road ("Malai Bend") + Return Downhill Loop!
  mGrp.add(buildGhatRoadMesh(MARUDHAMALAI_GHAT, pbr, false));

  // Bottom Bus Stand Plaza (wide-open & clean — duplicate static buses & boxy autos REMOVED!)
  const mBase = MARUDHAMALAI_ANCHORS.baseStand;
  const mPlaza = new THREE.Mesh(new THREE.BoxGeometry(72, 0.22, 86), plazaAsphaltMat);
  mPlaza.position.set(mBase.x + 6, 0.0, mBase.z);
  mGrp.add(mPlaza);

  // Clean row of roadside stalls neatly on the EAST side of the bus stand (well off the driving lane!)
  const stallColors = [0xc94f36, 0x246d99, 0x2d8a5b, 0xd49622, 0x7e4296];
  for (let i = 0; i < 5; i++) {
    const sz = -398 + i * 16;
    if (Math.abs(sz + 360) < 12) continue; // Keep road entry straight through bus stand 100% open!
    const stall = new THREE.Mesh(
      new THREE.BoxGeometry(7.5, 4.4, 13),
      new THREE.MeshStandardMaterial({ color: stallColors[i % stallColors.length], roughness: 0.85 }),
    );
    stall.position.set(mBase.x + 34, 2.2, sz);
    mGrp.add(stall);
  }

  // Bus stand shelter sign beside the pickup bay
  const mBaySign = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 2.2),
    new THREE.MeshBasicMaterial({
      map: pbr.tamilSignTex('MARUDHAMALAI BUS STOP', 'மலைப் பேருந்து நிறுத்தம் · 3 BUSES', '#135c3e', '#ffe072'),
      side: THREE.DoubleSide,
    }),
  );
  mBaySign.position.set(mBase.x + 12, 4.2, -396);
  mGrp.add(mBaySign);

  // Ornate Blue/Cream/Gold Marudhamalai Bottom Entrance Arch (Rajagopuram Gateway!)
  const archPos = MARUDHAMALAI_ANCHORS.baseArch;
  const mArch = new THREE.Group();
  mArch.position.set(archPos.x, 0, archPos.z);
  mArch.rotation.y = Math.PI / 2;
  for (const ax of [-8.2, 8.2]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11.5, 3.2), blueTempleMat);
    p.position.set(ax, 5.75, 0);
    mArch.add(p);
  }
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(20, 3.2, 3.6), creamStoneMat);
  archBeam.position.set(0, 11.2, 0);
  mArch.add(archBeam);
  for (let t = 0; t < 3; t++) {
    const tier = new THREE.Mesh(new THREE.BoxGeometry(16 - t * 3.4, 2.2, 3.0 - t * 0.4), gopTierMat);
    tier.position.set(0, 13.8 + t * 2.1, 0);
    mArch.add(tier);
  }
  for (let k = -2; k <= 2; k++) {
    const kal = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.35, 6), goldMat);
    kal.position.set(k * 1.4, 19.8, 0);
    mArch.add(kal);
  }
  const baseSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 2.6),
    new THREE.MeshBasicMaterial({ map: pbr.tamilSignTex('MARUDHAMALAI MURUGAN TEMPLE', 'மருதமலை சுப்பிரமணிய சுவாமி கோவில்', '#0e4a6d', '#ffe072'), side: THREE.DoubleSide }),
  );
  baseSign.position.set(0, 11.2, 1.9);
  mArch.add(baseSign);
  mGrp.add(mArch);

  // Small adjacent blue shrine beside bottom arch
  const smallShrine = new THREE.Group();
  smallShrine.position.set(archPos.x + 2, 0, archPos.z + 18);
  smallShrine.add(new THREE.Mesh(new THREE.BoxGeometry(6.5, 5.2, 6.5), blueTempleMat).translateY(2.6));
  smallShrine.add(new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.8, 4), goldMat).translateY(7.4).rotateY(Math.PI / 4));
  mGrp.add(smallShrine);

  // Steep stone pilgrim staircase straight up the granite hill + 4 covered mandapam pavilions!
  const stairStart = new THREE.Vector3(-1096, 0.2, -356);
  const stairEnd = new THREE.Vector3(-1358, 41.2, -374);
  const stairSteps = 32;
  for (let i = 0; i < stairSteps; i++) {
    const t = i / stairSteps;
    const sx = THREE.MathUtils.lerp(stairStart.x, stairEnd.x, t);
    const sy = THREE.MathUtils.lerp(stairStart.y, stairEnd.y, t);
    const sz = THREE.MathUtils.lerp(stairStart.z, stairEnd.z, t);
    const step = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.5, 6.8), creamStoneMat);
    step.position.set(sx, sy - 0.3, sz);
    mGrp.add(step);
    // Pillared mandapam rest pavilion every 8 steps
    if (i > 0 && i % 8 === 0) {
      const pav = new THREE.Group();
      pav.position.set(sx, sy, sz);
      pav.add(new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.8, 9.5), creamStoneMat).translateY(5.6));
      for (const px of [-4.2, 4.2]) {
        for (const pz of [-3.6, 3.6]) {
          pav.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.4, 0.6), creamStoneMat).translateX(px).translateY(2.7).translateZ(pz));
        }
      }
      mGrp.add(pav);
    }
  }

  // === HILLTOP MURUGAN TEMPLE (y = 42m!) ===
  const tc = MARUDHAMALAI_ANCHORS.templeCenter;
  const templeGrp = new THREE.Group();
  templeGrp.position.set(tc.x, tc.y, tc.z);

  // Hilltop wide paved parking terrace deck on high stone retaining wall!
  const deck = new THREE.Mesh(new THREE.BoxGeometry(116, 12, 114), stoneWallMat);
  deck.position.set(-48, -6.0, 2);
  templeGrp.add(deck);
  const deckTop = new THREE.Mesh(new THREE.PlaneGeometry(114, 112), plazaAsphaltMat);
  deckTop.rotation.x = -Math.PI / 2;
  deckTop.position.set(-48, 0.08, 2);
  templeGrp.add(deckTop);

  // Parked cars/vans on hilltop temple deck!
  const carCols = [0xf2f0eb, 0xd93830, 0x265c96, 0xe8b92e, 0x455a64];
  for (let i = 0; i < 8; i++) {
    const c = makeParkedCar(carCols[i % carCols.length]);
    c.position.set(-68 + (i % 4) * 9, 0.08, 38 - Math.floor(i / 4) * 14);
    templeGrp.add(c);
  }
  templeGrp.add(makeTnstcBus(true).translateX(-76).translateY(0.08).translateZ(-24).rotateY(0.4));

  // Red-and-white vertical striped Fortification Prakaram Wall sitting squarely on granite base!
  const prakaram = new THREE.Mesh(new THREE.BoxGeometry(78, 12.5, 62), templeStripeMat);
  prakaram.position.set(8, 6.25, 0);
  templeGrp.add(prakaram);

  // Inner carved temple mandapam courtyard roof
  const innerHall = new THREE.Mesh(new THREE.BoxGeometry(58, 9.5, 42), creamStoneMat);
  innerHall.position.set(10, 14.5, 0);
  templeGrp.add(innerHall);

  // Iconic Twin Pale-Blue Ceremonial Staircase leading from parking terrace up to main Rajagopuram!
  const blueStairs = new THREE.Group();
  blueStairs.position.set(-34, 0, 0);
  blueStairs.add(new THREE.Mesh(new THREE.BoxGeometry(14, 11.5, 22), blueTempleMat).translateY(5.75));
  blueStairs.add(new THREE.Mesh(new THREE.BoxGeometry(20, 4.5, 10), blueTempleMat).translateX(-8).translateY(2.25).translateZ(9).rotateZ(-0.42));
  blueStairs.add(new THREE.Mesh(new THREE.BoxGeometry(20, 4.5, 10), blueTempleMat).translateX(-8).translateY(2.25).translateZ(-9).rotateZ(-0.42));
  templeGrp.add(blueStairs);

  // Multi-tiered brightly painted Main Rajagopuram Tower (facing East toward Coimbatore!)
  const gopuram = new THREE.Group();
  gopuram.position.set(-24, 12.0, 0);
  for (let t = 0; t < 6; t++) {
    const w = 13.5 - t * 1.4;
    const d = 22.0 - t * 2.3;
    const h = 4.6 - t * 0.25;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), gopTierMat);
    tier.position.y = 2.3 + t * 4.2;
    gopuram.add(tier);
  }
  // Curved barrel-vault top sala & golden kalasams!
  const sala = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 9.5, 12), goldMat);
  sala.rotation.x = Math.PI / 2;
  sala.position.y = 27.6;
  gopuram.add(sala);
  for (let k = -3; k <= 3; k++) {
    const kal = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.1, 8), goldMat);
    kal.position.set(0, 31.2, k * 1.3);
    gopuram.add(kal);
  }
  templeGrp.add(gopuram);

  // Glowing Golden Murugan Sanctum Vimana Tower behind Rajagopuram!
  const vimana = new THREE.Group();
  vimana.position.set(22, 19.0, 0);
  for (let t = 0; t < 4; t++) {
    const s = 13 - t * 2.6;
    const vTier = new THREE.Mesh(new THREE.BoxGeometry(s, 3.8, s), goldMat);
    vTier.position.y = 1.9 + t * 3.5;
    vimana.add(vTier);
  }
  const vDome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 14, 10), goldMat);
  vDome.position.y = 16.2;
  const vKal = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.0, 8), goldMat);
  vKal.position.y = 20.6;
  vimana.add(vDome, vKal);
  templeGrp.add(vimana);

  // Smaller corner golden shrines flanking courtyard walls
  for (const [cx, cz] of [
    [22, -23],
    [22, 23],
    [-4, -23],
    [-4, 23],
  ]) {
    const mini = new THREE.Mesh(new THREE.ConeGeometry(3.6, 8.2, 4), goldMat);
    mini.position.set(cx, 20.5, cz);
    mini.rotation.y = Math.PI / 4;
    templeGrp.add(mini);
  }

  // Prominent Murugan Temple Top Signboard
  const topSign = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 3.0),
    new THREE.MeshBasicMaterial({ map: pbr.tamilSignTex('MURUGAN TEMPLE · DROP POINT', 'மருதமலை மலைக் கோவில்', '#7a1914', '#ffe16e'), side: THREE.DoubleSide }),
  );
  topSign.position.set(-54, 12.5, 22);
  topSign.rotation.y = Math.PI / 2;
  templeGrp.add(topSign);
  mGrp.add(templeGrp);

  // Scatter tropical trees around Marudhamalai granite hill
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 2;
    const rad = 72 + (i % 5) * 26;
    const tx = -1320 + Math.cos(ang) * rad * 1.4;
    const tz = -375 + Math.sin(ang) * rad * 0.85;
    const ty = Math.max(0, 12 + (1 - rad / 180) * 24);
    mGrp.add(makeTreeClump(tx, ty - 2, tz, 1.3 + (i % 3) * 0.45, false));
  }
  if (buildMaru) {
    root.add(mGrp);
  }

  // =========================================================================
  // 2. OOTY NILGIRIS LONG MALAI GHAT ROAD & HILLTOP TOWN (Far North!)
  // =========================================================================
  const oGrp = new THREE.Group();

  // Terraced lush green Nilgiri tea plantation sculpted mountain slope!
  // Uses shared ootyBaseHeight() so visual mesh & solid collision match to the millimeter!
  const oTerrain = buildSculptedHillMesh(
    -960,
    -380,
    -1485,
    -795,
    40,
    44,
    ootyBaseHeight,
    OOTY_GHAT,
    teaMat,
  );
  oGrp.add(oTerrain);

  // Flanking Nilgiri distant green tea peaks on far West & East edges (well clear of all roads!)
  for (const [rx, ry, rz, sx, sy, sz] of [
    [-955, 24, -1130, 0.9, 0.52, 1.35],
    [-355, 20, -1140, 0.85, 0.44, 1.25],
    [-700, 48, -1475, 1.85, 0.38, 0.62],
  ]) {
    const ridge = new THREE.Mesh(new THREE.DodecahedronGeometry(92, 1), teaMat);
    ridge.position.set(rx, ry, rz);
    ridge.scale.set(sx, sy, sz);
    oGrp.add(ridge);
  }

  // Drivable 7-Hairpin Long Malai Ghat Road + Ooty Lake Return Loop!
  oGrp.add(buildGhatRoadMesh(OOTY_GHAT, pbr, true));

  // Boulder-strewn Bhavani / Kallar mountain river at the foothills!
  const oRiverMat = new THREE.MeshStandardMaterial({ color: 0x2c7ea6, roughness: 0.16, metalness: 0.38 });
  const oRiver = new THREE.Mesh(new THREE.PlaneGeometry(540, 44), oRiverMat);
  oRiver.rotation.x = -Math.PI / 2;
  oRiver.position.set(-680, 0.02, -782);
  oGrp.add(oRiver);
  // Stone-arch bridge piers under the foothills road crossing!
  const bridgeMat = new THREE.MeshStandardMaterial({ map: pbr.stoneBridgeMap, roughness: 0.9 });
  const archSpan = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.2, 54), bridgeMat);
  archSpan.position.set(-680, 0.25, -782);
  oGrp.add(archSpan);
  for (const pz of [-764, -782, -800]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(15.5, 3.2, 4.5), bridgeMat);
    pier.position.set(-680, -0.6, pz);
    oGrp.add(pier);
  }

  // Mettupalayam Bottom Foothills Bus Stand
  const oBase = OOTY_ANCHORS.baseStand;
  const oBaseDeck = new THREE.Mesh(new THREE.BoxGeometry(92, 0.25, 48), plazaAsphaltMat);
  oBaseDeck.position.set(oBase.x - 10, 0.01, oBase.z);
  oGrp.add(oBaseDeck);
  for (let i = 0; i < 4; i++) {
    const b = makeTnstcBus(i !== 1);
    b.position.set(oBase.x - 42 + i * 14, 0.14, oBase.z + 10);
    oGrp.add(b);
  }
  const oBaseSign = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 3.0),
    new THREE.MeshBasicMaterial({ map: pbr.tamilSignTex('OOTY GHAT ROAD · START', 'மேட்டுப்பாளையம் அடிவாரம்', '#0d5e42', '#ffd86b'), side: THREE.DoubleSide }),
  );
  oBaseSign.position.set(oBase.x, 12.2, OOTY_ANCHORS.baseArch.z);
  oGrp.add(oBaseSign);
  // Stone Foothills Gateway Arch framing entry to the malai road!
  for (const ax of [-8.8, 8.8]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(3.0, 12.5, 3.2), bridgeMat);
    p.position.set(oBase.x + ax, 6.25, OOTY_ANCHORS.baseArch.z);
    oGrp.add(p);
  }
  const oArchTop = new THREE.Mesh(new THREE.BoxGeometry(20.6, 2.8, 3.6), bridgeMat);
  oArchTop.position.set(oBase.x, 12.2, OOTY_ANCHORS.baseArch.z);
  oGrp.add(oArchTop);

  // Two cascading multi-tier waterfalls tumbling past the switchbacks!
  const foamMat = new THREE.MeshBasicMaterial({ map: pbr.waterFoamMap, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  for (const [wx, wy, wz, wh] of [
    [-735, 38, -985, 34],
    [-555, 22, -918, 28],
    [-605, 58, -1122, 26],
  ]) {
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(12, wh), foamMat.clone());
    wf.position.set(wx, wy, wz);
    wf.rotation.x = -0.35;
    waterfallMeshes.push(wf);
    oGrp.add(wf);
  }

  // === NILGIRI MOUNTAIN RAILWAY (NMR) VIADUCT BRIDGES + STEAM TRAIN! ===
  const railCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-875, 28, -975),
    new THREE.Vector3(-760, 32, -990),
    new THREE.Vector3(-645, 35, -1005),
    new THREE.Vector3(-530, 38, -1020),
    new THREE.Vector3(-425, 42, -1040),
  ]);
  const railDeck = new THREE.Mesh(new THREE.BoxGeometry(460, 1.8, 5.2), bridgeMat);
  railDeck.position.set(-650, 35, -1008);
  railDeck.rotation.y = 0.14;
  railDeck.rotation.z = 0.03;
  oGrp.add(railDeck);
  for (let i = 0; i < 9; i++) {
    const vx = -850 + i * 48;
    const vy = 16 + i * 1.4;
    const vz = -978 - i * 6.8;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(6.4, 34, 6.2), bridgeMat);
    pier.position.set(vx, vy, vz);
    oGrp.add(pier);
  }

  // Miniature blue/cream NMR steam train animated along viaduct!
  const nmrTrain = new THREE.Group();
  const nmrBlue = new THREE.MeshStandardMaterial({ color: 0x1d5d99, roughness: 0.48 });
  const nmrCream = new THREE.MeshStandardMaterial({ color: 0xf2ebd9, roughness: 0.52 });
  const nmrLoc = new THREE.Mesh(new RoundedBoxGeometry(2.8, 3.2, 9.2, 2, 0.2), new THREE.MeshStandardMaterial({ color: 0x22384c, roughness: 0.45 }));
  nmrLoc.position.y = 1.9;
  nmrTrain.add(nmrLoc);
  for (let c = 1; c <= 4; c++) {
    const car = new THREE.Mesh(new RoundedBoxGeometry(2.6, 2.9, 8.2, 2, 0.15), c % 2 === 0 ? nmrBlue : nmrCream);
    car.position.set(0, 1.75, -c * 9.0);
    nmrTrain.add(car);
  }
  const steamPuffs: THREE.Mesh[] = [];
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 });
  for (let k = 0; k < 5; k++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1.1 + k * 0.45, 7, 6), puffMat);
    puff.position.set(0, 4.4 + k * 1.1, 2.0 - k * 1.6);
    steamPuffs.push(puff);
    nmrTrain.add(puff);
  }
  oGrp.add(nmrTrain);

  // === HILLTOP OOTY TOWN & BUS STAND (y = 78m!) ===
  const ot = OOTY_ANCHORS.topBusStand;
  const oTopGrp = new THREE.Group();
  oTopGrp.position.set(ot.x, ot.y, ot.z);

  // Stone embankment parking deck
  const oDeck = new THREE.Mesh(new THREE.BoxGeometry(204, 18, 86), stoneWallMat);
  oDeck.position.set(0, -9.0, 0);
  oTopGrp.add(oDeck);
  const oDeckAsphalt = new THREE.Mesh(new THREE.PlaneGeometry(200, 82), plazaAsphaltMat);
  oDeckAsphalt.rotation.x = -Math.PI / 2;
  oDeckAsphalt.position.y = 0.08;
  oTopGrp.add(oDeckAsphalt);

  // Iconic Blue Corrugated-Roof Ooty Bus Stand Sheds!
  const blueRoofMat = new THREE.MeshStandardMaterial({
    map: pbr.corrugatedBlueMap,
    normalMap: pbr.corrugatedNormal,
    roughness: 0.58,
    metalness: 0.35,
  });
  for (let bay = -2; bay <= 2; bay++) {
    const bx = bay * 20;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.55, 22), blueRoofMat);
    roof.position.set(bx, 7.2, -16);
    roof.rotation.z = bay % 2 === 0 ? 0.14 : -0.14;
    oTopGrp.add(roof);
    for (const px of [-7.5, 7.5]) {
      oTopGrp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 7.0, 6), creamStoneMat).translateX(bx + px).translateY(3.5).translateZ(-16));
    }
  }

  // Red-brick Colonial Clock-Tower Bus Stand / Station Building behind sheds!
  const brickMat = new THREE.MeshStandardMaterial({
    map: pbr.redBrickArchMap,
    normalMap: pbr.redBrickArchNormal,
    roughness: 0.8,
  });
  const colBldg = new THREE.Mesh(new THREE.BoxGeometry(92, 13.5, 16), brickMat);
  colBldg.position.set(0, 6.75, -34);
  oTopGrp.add(colBldg);
  const colTower = new THREE.Mesh(new THREE.BoxGeometry(10, 22, 10), brickMat);
  colTower.position.set(0, 11, -34);
  oTopGrp.add(colTower);
  const dialMat = new THREE.MeshBasicMaterial({ map: pbr.clockDialTex });
  for (const [fx, fz, ry] of [
    [0, 5.1, 0],
    [0, -5.1, Math.PI],
  ]) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(2.1, 16), dialMat);
    d.position.set(fx, 18.2, -34 + fz);
    d.rotation.y = ry;
    oTopGrp.add(d);
  }
  const topOotySign = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 3.6),
    new THREE.MeshBasicMaterial({ map: pbr.tamilSignTex('OOTY · UDHAGAMANDALAM BUS STAND', 'உதகமண்டலம் · DROP POINT', '#144e78', '#ffe278'), side: THREE.DoubleSide }),
  );
  topOotySign.position.set(0, 11.8, -5);
  oTopGrp.add(topOotySign);

  // TNSTC buses & yellow taxis parked inside Ooty Hilltop Bus Stand
  for (let i = 0; i < 6; i++) {
    const b = makeTnstcBus(i % 3 !== 0);
    b.position.set(-48 + i * 16, 0.08, -2);
    oTopGrp.add(b);
  }
  for (let i = 0; i < 6; i++) {
    const taxi = makeParkedCar(i % 2 === 0 ? 0xf5c824 : 0xedeae2);
    taxi.position.set(-36 + i * 14, 0.08, 18);
    oTopGrp.add(taxi);
  }

  // Hillside cluster of terracotta / blue tin-roofed Ooty cottages & town buildings!
  const cottageWallColors = [0xebd7bc, 0xd9a896, 0xcfdde3, 0xe8d9b8, 0xd6c4b0];
  const terraRoofMat = new THREE.MeshStandardMaterial({
    map: pbr.corrugatedTerraMap,
    normalMap: pbr.corrugatedNormal,
    roughness: 0.8,
  });
  for (let i = 0; i < 24; i++) {
    const cx = -110 + (i % 8) * 32 + ((i * 7) % 9);
    const cz = -62 - Math.floor(i / 8) * 26;
    const ch = 7 + (i % 4) * 3.5;
    const cy = Math.floor(i / 8) * 4.2;
    const wMat = new THREE.MeshStandardMaterial({ color: cottageWallColors[i % cottageWallColors.length], roughness: 0.84 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(16, ch, 14), wMat);
    box.position.set(cx, cy + ch * 0.5, cz);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(13, 4.6, 4), i % 3 === 0 ? blueRoofMat : terraRoofMat);
    roof.position.set(cx, cy + ch + 2.2, cz);
    roof.rotation.y = Math.PI / 4;
    oTopGrp.add(box, roof);
  }
  oGrp.add(oTopGrp);

  // Scenic Ooty Lake framed by tall pine/eucalyptus trees on the East summit!
  const lc = OOTY_ANCHORS.lakeCenter;
  const ootyLake = new THREE.Mesh(
    new THREE.CircleGeometry(78, 28),
    new THREE.MeshStandardMaterial({ color: 0x206f8c, roughness: 0.14, metalness: 0.42 }),
  );
  ootyLake.rotation.x = -Math.PI / 2;
  ootyLake.position.set(lc.x, lc.y, lc.z);
  ootyLake.scale.set(1.45, 0.88, 1);
  oGrp.add(ootyLake);

  // Pine / Eucalyptus forest covering the Nilgiri slopes & lake shoreline!
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    const rad = 120 + (i % 6) * 36;
    const tx = -660 + Math.cos(ang) * rad * 1.45;
    const tz = -1140 + Math.sin(ang) * rad * 0.95;
    // Skip main hilltop bus stand asphalt pad
    if (Math.abs(tx - ot.x) < 106 && Math.abs(tz - ot.z) < 48) continue;
    const distFromCenter = Math.hypot((tx + 660) / 1.4, tz + 1140);
    const ty = Math.max(0, 74 - Math.max(0, distFromCenter - 110) * 0.34);
    oGrp.add(makeTreeClump(tx, ty - 2, tz, 1.4 + (i % 3) * 0.55, true));
  }

  // Drifting translucent mountain mist clouds around Ooty summit!
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xeef5f8,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  for (let i = 0; i < 7; i++) {
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(28 + (i % 3) * 14, 10, 8), mistMat);
    cloud.position.set(-840 + i * 72, 86 + (i % 2) * 14, -1240 - (i % 3) * 58);
    cloud.scale.set(2.4, 0.36, 1.4);
    mistMeshes.push(cloud);
    oGrp.add(cloud);
  }

  // =========================================================================
  // 3. REAL ANIMATED TNSTC HILL SHUTTLE BUSES (3 on Marudhamalai + 3 on Ooty!)
  // Stop at bottom bus stand -> climb every hairpin bend -> stop at hilltop
  // drop-off deck -> return down the loop road continuously!
  // =========================================================================
  interface ShuttleBus {
    mesh: THREE.Group;
    road: GhatRoadData;
    phase: number; // 0..1 around loop
    cycleSec: number;
    topPhase: number; // exact t at hilltop drop-off
    laneOff: number;
  }
  const shuttleBuses: ShuttleBus[] = [];
  const evalLoopWithStops = (rawPhase: number, topStopT: number): number => {
    const p = ((rawPhase % 1) + 1) % 1;
    // Dwell cleanly at bottom bus stand (p in [0.00, 0.08]), drive up ([0.08, 0.46]),
    // dwell cleanly at hilltop temple / Ooty drop-off ([0.46, 0.54]), return down ([0.54, 1.00])!
    if (p < 0.08) return 0.02;
    if (p < 0.46) {
      const u = (p - 0.08) / 0.38;
      return 0.02 + u * (topStopT - 0.02);
    }
    if (p < 0.54) return topStopT;
    const u = (p - 0.54) / 0.46;
    return topStopT + u * (0.98 - topStopT);
  };

  // 3 Real Sculpted TNSTC Town Buses on Marudhamalai Temple Loop!
  if (buildMaru) {
    for (let i = 0; i < 3; i++) {
      const mesh = buildVehicle(i === 2 ? 11 : 1); // 2 emerald TNSTC + 1 AC deluxe coach!
      mGrp.add(mesh);
      shuttleBuses.push({
        mesh,
        road: MARUDHAMALAI_GHAT,
        phase: i / 3,
        cycleSec: 96,
        topPhase: 0.58,
        laneOff: -2.2,
      });
    }
  }
  // 3 Real Sculpted TNSTC Buses on Ooty 7-Hairpin Ghat Loop!
  if (buildOoty) {
    for (let i = 0; i < 3; i++) {
      const mesh = buildVehicle(i === 1 ? 11 : 1);
      oGrp.add(mesh);
      shuttleBuses.push({
        mesh,
        road: OOTY_GHAT,
        phase: i / 3,
        cycleSec: 168,
        topPhase: 0.69,
        laneOff: -2.3,
      });
    }
    root.add(oGrp);
  }
  parentScene.add(root);

  const _busPos = new THREE.Vector3();
  const _busNext = new THREE.Vector3();
  const _busTan = new THREE.Vector3();
  let animT = 0;
  return {
    group: root,
    update: (dt: number, worldTime: number) => {
      animT += dt;
      // Update all 6 looping TNSTC hill shuttle buses along exact Marudhamalai & Ooty spline roads!
      for (const b of shuttleBuses) {
        b.phase = (b.phase + dt / b.cycleSec) % 1;
        const t = evalLoopWithStops(b.phase, b.topPhase);
        const tAhead = Math.min(0.999, t + 0.008);
        b.road.curve.getPointAt(t, _busPos);
        b.road.curve.getPointAt(tAhead, _busNext);
        _busTan.subVectors(_busNext, _busPos);
        const flatLen = Math.hypot(_busTan.x, _busTan.z) || 1;
        const nx = -_busTan.z / flatLen;
        const nz = _busTan.x / flatLen;
        b.mesh.position.set(
          _busPos.x + nx * b.laneOff,
          _busPos.y + 0.08,
          _busPos.z + nz * b.laneOff,
        );
        // Vehicle local forward is -Z -> yaw = atan2(-tx, -tz), pitch hugs exact hill grade!
        const yaw = Math.atan2(-_busTan.x, -_busTan.z);
        const pitch = Math.atan2(_busTan.y, flatLen);
        b.mesh.rotation.set(pitch, yaw, 0, 'YXZ');
      }
      // Scroll cascading waterfall foam!
      for (const wf of waterfallMeshes) {
        const m = wf.material as THREE.MeshBasicMaterial;
        if (m.map) m.map.offset.y = -(worldTime * 0.85) % 1;
      }
      // Chug Nilgiri Mountain Railway steam train smoothly along the viaduct!
      const u = (Math.sin(animT * 0.14) * 0.5 + 0.5) * 0.82 + 0.09;
      const p = railCurve.getPointAt(u);
      const t = railCurve.getTangentAt(u);
      nmrTrain.position.copy(p);
      nmrTrain.position.y += 1.0;
      nmrTrain.rotation.y = Math.atan2(t.x, t.z);
      for (let k = 0; k < steamPuffs.length; k++) {
        const puff = steamPuffs[k];
        puff.position.y = 4.2 + ((worldTime * 1.8 + k * 0.9) % 5.2);
        puff.scale.setScalar(0.8 + ((worldTime * 0.6 + k * 0.3) % 1.4));
      }
      // Softly drift mountain mist clouds across Ooty ridge!
      for (let i = 0; i < mistMeshes.length; i++) {
        mistMeshes[i].position.x = -840 + i * 72 + Math.sin(worldTime * 0.18 + i) * 28;
      }
    },
  };
}
