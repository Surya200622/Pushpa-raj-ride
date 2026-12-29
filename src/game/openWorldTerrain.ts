import * as THREE from 'three';

export interface GhatRoadSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  t: number;
  s: number;
}

export interface GhatRoadData {
  id: 'marudhamalai_ghat' | 'ooty_ghat';
  curve: THREE.CatmullRomCurve3;
  samples: GhatRoadSample[];
  width: number;
  totalLen: number;
  /** Bounds for fast early-exit during elevation queries */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Closed loop? If true, returning past the summit descends back to the bottom! */
  loop: boolean;
}

/**
 * MARUDHAMALAI HILL TEMPLE LOOP (West of Coimbatore, branching off ns_marudhamalai at x=-1020, z=-360!)
 * Ascent (South-West Hairpin Malai Bends) -> Top Murugan Temple Parking Deck (y=42m)
 * -> Behind-temple Return Downhill Road -> back to Bottom Bus Stand Plaza (y=0)!
 */
const MARUDHAMALAI_WAYPOINTS: Array<[number, number, number]> = [
  // Start at bottom bus stand plaza (y=0) aligned directly with ns_marudhamalai (x=-1020, z=-360)
  [-1020, 0, -360],
  [-1056, 0, -360],
  [-1098, 0.5, -356],
  // Pass bottom Rajagopuram arch & turn South-West into Hairpin 1
  [-1132, 3.0, -330],
  [-1176, 7.2, -304],
  // Hairpin Bend 1 (sweeping left turn climbing West-North)
  [-1236, 12.0, -310],
  [-1260, 15.8, -342],
  [-1234, 19.6, -372],
  // Hairpin Bend 2 (sweeping right turn climbing South-West)
  [-1274, 24.0, -396],
  [-1328, 27.6, -384],
  [-1348, 31.2, -348],
  // Hairpin Bend 3 (climbing up to high parking deck right below the blue twin stairs!)
  [-1318, 35.4, -316],
  [-1356, 39.2, -296],
  [-1416, 41.8, -306],
  // Hilltop Parking Deck & Murugan Temple DROP-OFF (front of blue double stairs!)
  [-1458, 42.0, -336],
  [-1474, 42.0, -372],
  // Loop AROUND behind the temple prakaram wall -> Return downhill road!
  [-1466, 41.8, -424],
  [-1420, 39.2, -456],
  [-1364, 34.4, -464],
  [-1308, 27.8, -448],
  [-1252, 20.6, -428],
  [-1192, 13.0, -412],
  [-1134, 6.2, -396],
  [-1086, 1.2, -376],
  [-1052, 0, -366],
];

/**
 * OOTY NILGIRIS LONG MALAI GHAT ROAD (North of Coimbatore, branching off north_ring at x=-680, z=-680!)
 * Bottom Mettupalayam Bus Stand (y=0) -> Stone River Bridge -> Gateway Arch
 * -> 7 Dramatic Sweeping Hairpin Switchbacks climbing to y=78m!
 * -> Ooty Hilltop Bus Stand & Town (y=78m) -> Ooty Lake Scenic Loop
 * -> Return Downhill Road back to Mettupalayam Foothills!
 */
const OOTY_WAYPOINTS: Array<[number, number, number]> = [
  // Junction with North Ring Rd (z=-680)
  [-680, 0, -680],
  [-680, 0, -720],
  // Cross stone arch bridge over Bhavani mountain river
  [-680, 1.4, -764],
  [-680, 1.4, -804],
  [-680, 0.8, -834],
  // Enter Foothills Gateway & climb Hairpin 1
  [-636, 4.5, -862],
  [-560, 8.8, -870],
  [-512, 12.6, -894],
  [-532, 16.0, -932],
  // Hairpin 2 (crossing East->West)
  [-616, 19.6, -936],
  [-712, 23.0, -942],
  [-782, 26.2, -964],
  [-768, 29.5, -1002],
  // Hairpin 3 (past lower waterfall & NMR viaduct!)
  [-688, 33.2, -1008],
  [-586, 36.8, -1012],
  [-516, 40.2, -1034],
  [-534, 43.4, -1072],
  // Hairpin 4 (mid tea estate viewing bay!)
  [-624, 46.8, -1078],
  [-728, 50.2, -1082],
  [-796, 53.6, -1104],
  [-780, 56.8, -1140],
  // Hairpin 5 (upper pine forest!)
  [-692, 60.2, -1146],
  [-588, 63.4, -1152],
  [-528, 66.6, -1178],
  [-548, 69.8, -1214],
  // Hairpin 6 -> approach Ooty Hilltop Bus Stand & Colonial Station!
  [-634, 73.2, -1220],
  [-726, 76.2, -1228],
  [-774, 77.8, -1258],
  // Hilltop Ooty Bus Stand Plaza (DROP-OFF DECK!)
  [-744, 78.0, -1298],
  [-678, 78.0, -1304],
  [-614, 78.0, -1296],
  // Scenic return loop around Ooty Lake East side -> sweeping downhill descent
  [-540, 77.0, -1282],
  [-476, 73.0, -1240],
  [-442, 64.0, -1176],
  [-426, 52.0, -1104],
  [-428, 40.0, -1028],
  [-444, 28.0, -956],
  [-476, 17.0, -892],
  [-528, 8.2, -834],
  [-596, 2.2, -772],
  [-652, 0.2, -736],
  [-680, 0, -714],
];

function buildGhatRoadData(
  id: 'marudhamalai_ghat' | 'ooty_ghat',
  waypoints: Array<[number, number, number]>,
  width: number,
  sampleCount: number,
  loop: boolean,
): GhatRoadData {
  const pts = waypoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.45);
  const totalLen = curve.getLength();
  const samples: GhatRoadSample[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const up = new THREE.Vector3(0, 1, 0);
  const tmpT = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  let accS = 0;
  let prevP: THREE.Vector3 | null = null;

  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const p = curve.getPointAt(t);
    if (prevP) accS += p.distanceTo(prevP);
    prevP = p;
    curve.getTangentAt(t, tmpT);
    tmpT.y = 0;
    if (tmpT.lengthSq() < 1e-6) tmpT.set(1, 0, 0);
    tmpT.normalize();
    tmpN.crossVectors(up, tmpT).normalize();
    samples.push({ x: p.x, y: p.y, z: p.z, tx: tmpT.x, tz: tmpT.z, nx: tmpN.x, nz: tmpN.z, t, s: accS });
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  const pad = width * 2 + 28;
  return { id, curve, samples, width, totalLen, minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad, loop };
}

export const MARUDHAMALAI_GHAT = buildGhatRoadData('marudhamalai_ghat', MARUDHAMALAI_WAYPOINTS, 10.6, 260, true);
export const OOTY_GHAT = buildGhatRoadData('ooty_ghat', OOTY_WAYPOINTS, 11.4, 420, true);
export const ALL_GHAT_ROADS: ReadonlyArray<GhatRoadData> = [MARUDHAMALAI_GHAT, OOTY_GHAT];

/** Key world anchors shared between terrain, 3D modeling, landmarks, and GPS */
export const MARUDHAMALAI_ANCHORS = {
  baseStand: { x: -1056, y: 0, z: -360 },
  baseArch: { x: -1090, y: 0.4, z: -358 },
  templeCenter: { x: -1404, y: 42.0, z: -380 },
  parkingDeck: { x: -1458, y: 42.0, z: -336 },
  dropOff: { x: -1458, y: 42.0, z: -336 },
};

export const OOTY_ANCHORS = {
  baseStand: { x: -680, y: 0, z: -720 },
  riverBridge: { x: -680, y: 1.4, z: -782 },
  baseArch: { x: -680, y: 0.8, z: -832 },
  topBusStand: { x: -678, y: 78.0, z: -1304 },
  lakeCenter: { x: -535, y: 77.6, z: -1372 },
  dropOff: { x: -678, y: 78.0, z: -1304 },
};

export interface GhatQueryResult {
  onGhat: boolean;
  y: number;
  road: GhatRoadData | null;
  nearest: GhatRoadSample | null;
  dist: number;
  /** Signed lateral distance along road normal */
  lat: number;
}

/** Shared exact mathematical height function for Marudhamalai Hill (used by BOTH visual mesh & solid collision!) */
export function marudhamalaiBaseHeight(x: number, z: number): number {
  const tWest = THREE.MathUtils.clamp((-1085 - x) / 340, 0, 1);
  const zMid = Math.abs(z + 376) / 140;
  const ridgeFalloff = Math.max(0, 1 - zMid * zMid);
  const baseRise = (tWest * tWest * (3 - 2 * tWest)) * 41.2 * (0.45 + 0.55 * ridgeFalloff);
  const rockBump = Math.sin(x * 0.045) * Math.cos(z * 0.05) * 2.8 * tWest;
  return Math.max(-0.5, baseRise + rockBump - 1.2);
}

/** Shared exact mathematical height function for Ooty Nilgiris Hill (used by BOTH visual mesh & solid collision!) */
export function ootyBaseHeight(x: number, z: number): number {
  const tNorth = THREE.MathUtils.clamp((-810 - z) / 485, 0, 1);
  const slope = (tNorth * tNorth * (3 - 2 * tNorth)) * 77.2;
  const xOff = Math.abs(x + 670) / 310;
  const flank = Math.max(0, 1 - xOff * xOff * 0.42);
  const backRidge = z < -1340 ? Math.min(26, (-1340 - z) * 0.24) : 0;
  const teaWave = Math.sin(z * 0.14) * 1.15 * tNorth;
  return Math.max(-0.6, slope * (0.58 + 0.42 * flank) + backRidge + teaWave - 1.4);
}

/** Exact carved heightfield sampling so vehicles NEVER sink through Marudhamalai or Ooty mountains like a ghost! */
export function sampleHillTerrainHeight(x: number, z: number): { inHill: boolean; y: number } {
  if (x >= -1550 && x <= -1075 && z >= -520 && z <= -240) {
    let h = marudhamalaiBaseHeight(x, z);
    const clearR = MARUDHAMALAI_GHAT.width * 0.5 + 8.5;
    for (let k = 0; k < MARUDHAMALAI_GHAT.samples.length; k += 2) {
      const s = MARUDHAMALAI_GHAT.samples[k];
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < clearR && h > s.y - 0.55) {
        const blend = Math.max(0, Math.min(1, d / clearR));
        h = THREE.MathUtils.lerp(s.y - 0.55, h, blend * blend * 0.35);
      }
    }
    return { inHill: true, y: Math.max(0, h) };
  }
  if (x >= -960 && x <= -380 && z >= -1485 && z <= -795) {
    let h = ootyBaseHeight(x, z);
    const clearR = OOTY_GHAT.width * 0.5 + 8.5;
    for (let k = 0; k < OOTY_GHAT.samples.length; k += 2) {
      const s = OOTY_GHAT.samples[k];
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < clearR && h > s.y - 0.55) {
        const blend = Math.max(0, Math.min(1, d / clearR));
        h = THREE.MathUtils.lerp(s.y - 0.55, h, blend * blend * 0.35);
      }
    }
    return { inHill: true, y: Math.max(0, h) };
  }
  return { inHill: false, y: 0 };
}

/**
 * Solid AABB obstacle collision against temple prakaram walls, bottom entrance arch pillars,
 * and Ooty hilltop colonial buildings so players NEVER ghost inside structures!
 */
export function resolveHillSolidCollision(
  x: number,
  z: number,
  y: number,
  radius = 1.0,
): { x: number; z: number; hit: boolean } {
  let outX = x;
  let outZ = z;
  let hit = false;

  const pushOutBox = (cx: number, cz: number, hw: number, hd: number, minY: number, maxY: number) => {
    if (y < minY - 1.5 || y > maxY) return;
    const dx = outX - cx;
    const dz = outZ - cz;
    const ox = hw + radius - Math.abs(dx);
    const oz = hd + radius - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      hit = true;
      if (ox < oz) outX += Math.sign(dx || 1) * ox;
      else outZ += Math.sign(dz || 1) * oz;
    }
  };

  // Marudhamalai bottom entrance arch pillars (center x=-1090, z=-358, rotated 90 deg -> pillars at z ± 8.2)
  pushOutBox(-1090, -358 - 8.2, 1.8, 1.8, 0, 14);
  pushOutBox(-1090, -358 + 8.2, 1.8, 1.8, 0, 14);
  // Marudhamalai hilltop Murugan Temple red-and-white striped prakaram wall!
  pushOutBox(-1396, -380, 39.5, 31.5, 40, 75);
  // Blue twin staircase base block right in front of Rajagopuram
  pushOutBox(-1438, -380, 7.2, 11.2, 40, 56);

  // Ooty bottom stone gateway arch pillars
  pushOutBox(-680 - 8.8, -832, 1.8, 1.8, 0, 14);
  pushOutBox(-680 + 8.8, -832, 1.8, 1.8, 0, 14);
  // Ooty hilltop red-brick colonial station building
  pushOutBox(-678, -1338, 46.5, 8.5, 76, 102);

  return { x: outX, z: outZ, hit };
}

/**
 * Finds the exact drivable elevation on either Marudhamalai or Ooty winding hairpin ghat roads,
 * plus the hilltop temple parking deck and Ooty hilltop bus stand plaza!
 */
export function queryGhatRoadAt(x: number, z: number, currentY?: number): GhatQueryResult {
  let best: GhatQueryResult = { onGhat: false, y: 0, road: null, nearest: null, dist: Infinity, lat: 0 };

  // Hilltop flat parking decks (smoothly drive around temple or Ooty bus stand!)
  if (x >= -1495 && x <= -1380 && z >= -465 && z <= -300) {
    const deckDist = Math.hypot(x - -1458, z - -368);
    if (deckDist < 54 && (currentY === undefined || Math.abs(42.0 - currentY) < 9.5)) {
      best = { onGhat: true, y: 42.0, road: MARUDHAMALAI_GHAT, nearest: null, dist: 0, lat: 0 };
    }
  }
  if (x >= -792 && x <= -560 && z >= -1345 && z <= -1255) {
    if (currentY === undefined || Math.abs(78.0 - currentY) < 10.5) {
      best = { onGhat: true, y: 78.0, road: OOTY_GHAT, nearest: null, dist: 0, lat: 0 };
    }
  }

  for (const road of ALL_GHAT_ROADS) {
    if (x < road.minX || x > road.maxX || z < road.minZ || z > road.maxZ) continue;
    const hw = road.width * 0.5 + 1.4;
    let bestScore = Infinity;
    let bestSample: GhatRoadSample | null = null;
    let bestDist = Infinity;
    let bestLat = 0;

    for (let i = 0; i < road.samples.length; i++) {
      const s = road.samples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const d = Math.hypot(dx, dz);
      if (d > hw + 1.5) continue;
      // When currentY is given, strongly pick the switchback level matching player's elevation!
      const yDiff = currentY !== undefined ? Math.abs(s.y - currentY) : 0;
      if (currentY !== undefined && yDiff > 8.5) continue;
      const score = d + yDiff * 2.2;
      if (score < bestScore) {
        bestScore = score;
        bestSample = s;
        bestDist = d;
        bestLat = dx * s.nx + dz * s.nz;
      }
    }

    if (bestSample && bestDist <= hw) {
      if (!best.onGhat || best.nearest === null || (currentY !== undefined ? Math.abs(bestSample.y - currentY) < Math.abs(best.y - currentY) : bestSample.y > best.y)) {
        best = { onGhat: true, y: bestSample.y, road, nearest: bestSample, dist: bestDist, lat: bestLat };
      }
    }
  }

  return best;
}

/** Keeps vehicles safely inside the stone parapet guardrails when climbing high mountain switchbacks! */
export function clampToGhatRoad(x: number, z: number, currentY: number, margin = 1.15): { x: number; z: number } {
  if (currentY < 3.0) return { x, z };
  const q = queryGhatRoadAt(x, z, currentY);
  if (!q.onGhat || !q.road || !q.nearest) return { x, z };
  const maxLat = q.road.width * 0.5 - margin;
  if (Math.abs(q.lat) <= maxLat) return { x, z };
  const sign = Math.sign(q.lat);
  return {
    x: q.nearest.x + q.nearest.nx * sign * maxLat,
    z: q.nearest.z + q.nearest.nz * sign * maxLat,
  };
}

/** Extracts simplified 2D polyline points for rendering the hairpin bends cleanly on the SVG minimap */
export function getGhatMinimapPoints(road: GhatRoadData, step = 6): Array<{ x: number; z: number }> {
  const out: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < road.samples.length; i += step) {
    out.push({ x: road.samples[i].x, z: road.samples[i].z });
  }
  const last = road.samples[road.samples.length - 1];
  out.push({ x: last.x, z: last.z });
  return out;
}
