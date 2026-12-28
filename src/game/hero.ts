import * as THREE from 'three';
import { HERO_OUTFITS, type OutfitId } from './types';

/**
 * Low-Poly Hero character for Gully Rush: Coimbatore.
 * Uses the sculpted ~13.9k-tri anatomical character geometry & 2K textures
 * adapted to the articulated game rig (driving IK, leg/footpegs, hair wind-flutter,
 * coffee-break dismount/sip animation, standing turntable showcase, and all 4 outfits).
 */

let cachedHeroShirtTex: THREE.CanvasTexture | null = null;
let cachedHeroSleeveTex: THREE.CanvasTexture | null = null;
let cachedHeroCollarTex: THREE.CanvasTexture | null = null;
let cachedHeroTrouserTex: THREE.CanvasTexture | null = null;
let cachedHeroBeardTex: THREE.CanvasTexture | null = null;
let cachedHeroStubbleTex: THREE.CanvasTexture | null = null;
let cachedLeopardUpperSleeveTex: THREE.CanvasTexture | null = null;

const outfitShirtCache = new Map<OutfitId, THREE.CanvasTexture>();
const outfitSleeveCache = new Map<OutfitId, THREE.CanvasTexture>();
const outfitReadyCallbacks = new Map<OutfitId, Set<() => void>>();
const outfitLoadingStarted = new Set<OutfitId>();
const outfitImages = new Map<string, HTMLImageElement>();

function loadImg(url: string): Promise<HTMLImageElement> {
  const existing = outfitImages.get(url);
  if (existing && existing.complete && existing.naturalWidth > 0) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      outfitImages.set(url, img);
      resolve(img);
    };
    img.onerror = reject;
    img.src = url;
  });
}

function getOutfitDef(id: OutfitId) {
  return HERO_OUTFITS.find((o) => o.id === id) ?? HERO_OUTFITS[0];
}

function notifyOutfitReady(id: OutfitId) {
  const cbs = outfitReadyCallbacks.get(id);
  if (!cbs) return;
  for (const cb of cbs) cb();
}

export function onOutfitTexturesReady(id: OutfitId, cb: () => void): () => void {
  if (id === 'emerald') {
    cb();
    return () => {};
  }
  let set = outfitReadyCallbacks.get(id);
  if (!set) {
    set = new Set();
    outfitReadyCallbacks.set(id, set);
  }
  set.add(cb);
  ensureOutfitAssets(id);
  return () => {
    set?.delete(cb);
  };
}

// ============================================================================
// GEOMETRY LOFTERS & MATH HELPERS
// ============================================================================

function lerpStops(val: number, stops: ReadonlyArray<[number, number]>): number {
  if (val <= stops[0][0]) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const x0 = stops[i][0];
    const y0 = stops[i][1];
    const x1 = stops[i + 1][0];
    const y1 = stops[i + 1][1];
    if (val >= x0 && val <= x1) {
      const t = x1 === x0 ? 0 : (val - x0) / (x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return stops[stops.length - 1][1];
}

type Pt3 = [number, number, number];
type DeformFn = (x: number, y: number, z: number, a: number, sa: number, ca: number) => Pt3;

/**
 * Generates an elliptical ring oriented in XZ (viewer space: +Z front, -Z back):
 *  a=0     => (-rx, y, 0)  [character RIGHT side]
 *  a=PI/2  => (0, y, +rzF) [exact FRONT center]
 *  a=PI    => (+rx, y, 0)  [character LEFT side]
 *  a=3PI/2 => (0, y, -rzB) [exact BACK center]
 */
function makeEllipseRing(
  y: number,
  rx: number,
  rzF: number,
  rzB: number,
  segs: number,
  cx = 0,
  cz = 0,
  deformFn: DeformFn | null = null,
): Pt3[] {
  const ring: Pt3[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    let x = cx - ca * rx;
    let z = cz + sa * (sa >= 0 ? rzF : rzB);
    let py = y;
    if (deformFn) {
      const res = deformFn(x, py, z, a, sa, ca);
      x = res[0];
      py = res[1];
      z = res[2];
    }
    ring.push([x, py, z]);
  }
  return ring;
}

interface LoftOptions {
  closedLoop?: boolean;
  capBottom?: boolean;
  capTop?: boolean;
  bottomCenter?: Pt3;
  topCenter?: Pt3;
  flipV?: boolean;
}

function createLoftedGeo(rings: Pt3[][], options: LoftOptions = {}): THREE.BufferGeometry {
  const closedLoop = options.closedLoop !== false;
  const capBottom = !!options.capBottom;
  const capTop = !!options.capTop;
  const flipV = !!options.flipV;
  const rowCount = rings.length;
  if (rowCount < 2) return new THREE.BufferGeometry();
  const ptCount = rings[0].length;
  const colCount = closedLoop ? ptCount + 1 : ptCount;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rowCount; r++) {
    const vRaw = rowCount === 1 ? 0 : r / (rowCount - 1);
    const v = flipV ? 1 - vRaw : vRaw;
    const ring = rings[r];
    for (let c = 0; c < colCount; c++) {
      const pt = ring[c % ptCount];
      const u = closedLoop ? c / ptCount : ptCount === 1 ? 0 : c / (ptCount - 1);
      positions.push(pt[0], pt[1], pt[2]);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rowCount - 1; r++) {
    for (let c = 0; c < colCount - 1; c++) {
      const a = r * colCount + c;
      const b = a + 1;
      const d = (r + 1) * colCount + c;
      const e = d + 1;
      indices.push(a, b, e);
      indices.push(a, e, d);
    }
  }

  const avgCenter = (ring: Pt3[]): Pt3 => {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let i = 0; i < ring.length; i++) {
      sx += ring[i][0];
      sy += ring[i][1];
      sz += ring[i][2];
    }
    return [sx / ring.length, sy / ring.length, sz / ring.length];
  };

  if (capBottom && closedLoop) {
    const bc = options.bottomCenter || avgCenter(rings[0]);
    const ci = positions.length / 3;
    positions.push(bc[0], bc[1], bc[2]);
    uvs.push(0.5, flipV ? 1 : 0);
    for (let c = 0; c < ptCount; c++) {
      indices.push(ci, c + 1, c);
    }
  }

  if (capTop && closedLoop) {
    const tc = options.topCenter || avgCenter(rings[rowCount - 1]);
    const ci = positions.length / 3;
    positions.push(tc[0], tc[1], tc[2]);
    uvs.push(0.5, flipV ? 0 : 1);
    const base = (rowCount - 1) * colCount;
    for (let c = 0; c < ptCount; c++) {
      indices.push(ci, base + c, base + c + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface TubeStation {
  p: Pt3;
  rx?: number;
  rzF?: number;
  rzB?: number;
}

function buildTubeAlongCurve(stations: TubeStation[], segs = 12, options: LoftOptions = {}): THREE.BufferGeometry {
  const rings: Pt3[][] = [];
  const pts = stations.map((s) => new THREE.Vector3(s.p[0], s.p[1], s.p[2]));
  const refZ = new THREE.Vector3(0, 0, 1);
  const refX = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const tang = new THREE.Vector3().subVectors(next, prev).normalize();
    const ref = Math.abs(tang.dot(refZ)) > 0.92 ? refX : refZ;
    const right = new THREE.Vector3().crossVectors(tang, ref).normalize();
    const fwd = new THREE.Vector3().crossVectors(right, tang).normalize();

    const ring: Pt3[] = [];
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rx = st.rx || 0.05;
      const rz = sa >= 0 ? st.rzF || rx : st.rzB || rx;
      const vx = pts[i].x + right.x * (-ca * rx) + fwd.x * (sa * rz);
      const vy = pts[i].y + right.y * (-ca * rx) + fwd.y * (sa * rz);
      const vz = pts[i].z + right.z * (-ca * rx) + fwd.z * (sa * rz);
      ring.push([vx, vy, vz]);
    }
    rings.push(ring);
  }
  return createLoftedGeo(rings, options);
}

function makeMat(
  hex: number,
  roughness = 0.68,
  metalness = 0.06,
  map: THREE.Texture | null = null,
  extra: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  const opts: THREE.MeshStandardMaterialParameters = {
    color: hex,
    roughness,
    metalness,
    flatShading: true,
    ...extra,
  };
  if (map) opts.map = map;
  return new THREE.MeshStandardMaterial(opts);
}

function addPoly(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

// ============================================================================
// PROCEDURAL TEXTURES (2K EMERALD SHIRT, SLEEVE, COLLAR, BEARD, STUBBLE, OUTFITS)
// ============================================================================

function drawEmeraldFacets(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cell = 110) {
  const palette = ['#046232', '#067a3f', '#078d4a', '#0aa154', '#05532b', '#0d9a57', '#056e39'];
  const cols = Math.ceil(w / cell) + 1;
  const rows = Math.ceil(h / cell) + 1;
  const grid: Array<Array<[number, number]>> = [];
  const hash = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + x * 0.013) * 43758.5453;
    return s - Math.floor(s);
  };

  for (let r = 0; r <= rows; r++) {
    const row: Array<[number, number]> = [];
    for (let c = 0; c <= cols; c++) {
      const jitterX = c === 0 || c === cols ? 0 : (hash(c, r) - 0.5) * cell * 0.55;
      const jitterY = r === 0 || r === rows ? 0 : (hash(r + 17, c + 31) - 0.5) * cell * 0.55;
      row.push([x + c * cell + jitterX, y + r * cell + jitterY]);
    }
    grid.push(row);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p0 = grid[r][c];
      const p1 = grid[r][c + 1];
      const p2 = grid[r + 1][c + 1];
      const p3 = grid[r + 1][c];
      const c1 = palette[Math.floor(hash(c * 3, r * 5) * palette.length)];
      const c2 = palette[Math.floor(hash(c * 7 + 9, r * 11 + 4) * palette.length)];
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.lineTo(p3[0], p3[1]);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawGoldScroll(ctx: CanvasRenderingContext2D, cx: number, cy: number, sx = 1, sy = 1, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(sx, sy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const strokeScroll = (color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(-66, 60);
    ctx.bezierCurveTo(-82, 6, -32, -56, 22, -54);
    ctx.bezierCurveTo(64, -52, 72, -6, 38, 12);
    ctx.bezierCurveTo(16, 24, 0, 2, 16, -12);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-26, 22);
    ctx.bezierCurveTo(-52, 34, -56, 74, -22, 78);
    ctx.bezierCurveTo(4, 82, 18, 58, 0, 44);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(14, -50);
    ctx.bezierCurveTo(38, -80, 74, -74, 72, -46);
    ctx.stroke();
  };

  strokeScroll('#4a2906', 22);
  strokeScroll('#d49a1e', 14);
  strokeScroll('#fce07a', 6.5);

  ctx.fillStyle = '#fce07a';
  for (const [dx, dy] of [
    [-52, 2],
    [28, -50],
    [46, -64],
    [-22, 70],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRedHandprint(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale = 1.0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const paintCol = '#f41a18';
  ctx.fillStyle = paintCol;
  ctx.strokeStyle = paintCol;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Rounded distressed upper palm dome
  ctx.beginPath();
  ctx.moveTo(-78, 22);
  ctx.bezierCurveTo(-84, -36, -34, -72, 18, -78);
  ctx.bezierCurveTo(64, -84, 86, -42, 78, -6);
  ctx.bezierCurveTo(72, 22, 34, 48, -10, 42);
  ctx.bezierCurveTo(-40, 38, -58, 12, -78, 22);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(2, 26, 36, 22, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // 2. Thumb pointing DOWN-LEFT
  ctx.beginPath();
  ctx.moveTo(-72, 28);
  ctx.lineTo(-96, 68);
  ctx.lineTo(-108, 62);
  ctx.lineTo(-82, 18);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-102, 66, 9, 14, 0.55, 0, Math.PI * 2);
  ctx.fill();

  // 3. Segmented fingers splaying DOWN-RIGHT
  const fingers = [
    { segs: [[[-8, 52], [-4, 82]], [[-1, 92], [5, 134]]], w: 19 },
    { segs: [[[22, 46], [42, 86]], [[49, 98], [68, 136]]], w: 18 },
    { segs: [[[54, 24], [84, 58]], [[92, 68], [116, 96]]], w: 15 },
    { segs: [[[76, -2], [112, 22]], [[122, 30], [142, 44]]], w: 12 },
  ];
  for (const f of fingers) {
    f.segs.forEach((s, idx) => {
      ctx.lineWidth = idx === 0 ? f.w : f.w * 0.88;
      ctx.beginPath();
      ctx.moveTo(s[0][0], s[0][1]);
      ctx.lineTo(s[1][0], s[1][1]);
      ctx.stroke();
    });
  }

  // 4. Distressed dry-brush speckles & inner palm crease cutouts
  ctx.fillStyle = '#089a56';
  ctx.beginPath();
  ctx.ellipse(-10, -24, 15, 22, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(26, -8, 6, 18, 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d91311';
  for (const [sx, sy, sr] of [
    [-52, -46, 5],
    [-24, -68, 4],
    [48, -66, 4.5],
    [14, 145, 4],
    [-22, 72, 3.5],
    [108, 108, 3.5],
    [-112, 78, 3],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#089a56';
  ctx.lineWidth = 4;
  for (const [x0, y0, x1, y1] of [
    [-38, -28, -26, -4],
    [8, 14, 24, 34],
    [52, -26, 62, -10],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBraidedGoldRope(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width = 16) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(angle);

  ctx.fillStyle = '#4e2e07';
  ctx.fillRect(0, -width * 0.56, len, width * 1.12);
  ctx.fillStyle = '#d9a42c';
  ctx.fillRect(0, -width * 0.42, len, width * 0.84);

  ctx.strokeStyle = '#6c3e08';
  ctx.lineWidth = 3.2;
  for (let t = -8; t < len + 12; t += 14) {
    ctx.beginPath();
    ctx.moveTo(t, -width * 0.45);
    ctx.lineTo(t + 10, width * 0.45);
    ctx.stroke();
  }
  ctx.strokeStyle = '#fef0a8';
  ctx.lineWidth = 2.4;
  for (let t = -2; t < len + 12; t += 14) {
    ctx.beginPath();
    ctx.moveTo(t, -width * 0.35);
    ctx.lineTo(t + 9, width * 0.32);
    ctx.stroke();
  }
  ctx.restore();
}

function getHeroShirtTexture(): THREE.CanvasTexture {
  if (cachedHeroShirtTex) return cachedHeroShirtTex;

  const W = 2048;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#067a3f';
  ctx.fillRect(0, 0, W, H);
  drawEmeraldFacets(ctx, 0, 0, W, H, 108);

  const makeSideShadow = (cx: number, spread: number) => {
    const g = ctx.createRadialGradient(cx, H * 0.72, 20, cx, H * 0.72, spread);
    g.addColorStop(0, 'rgba(2, 34, 18, 0.58)');
    g.addColorStop(1, 'rgba(2, 34, 18, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(Math.max(0, cx - spread), 0, spread * 2, H);
  };
  makeSideShadow(0, 260);
  makeSideShadow(1024, 300);
  makeSideShadow(2048, 260);

  // ---------------- FRONT PANEL (centered at x = 512, u = 0.25) ----------------
  const drawFrontStripeWing = (dir: -1 | 1) => {
    ctx.save();
    ctx.beginPath();
    if (dir === -1) {
      ctx.moveTo(222, H);
      ctx.quadraticCurveTo(346, 610, 480, 470);
      ctx.lineTo(480, H);
    } else {
      ctx.moveTo(802, H);
      ctx.quadraticCurveTo(678, 610, 544, 470);
      ctx.lineTo(544, H);
    }
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = '#032b17';
    ctx.fillRect(dir === -1 ? 210 : 538, 460, 300, H - 460);

    ctx.strokeStyle = '#efe9d0';
    ctx.lineWidth = 7.2;
    for (let i = 0; i < 10; i++) {
      const xBot = dir === -1 ? 246 + i * 24 : 778 - i * 24;
      const xCtrl = dir === -1 ? 320 + i * 16 : 704 - i * 16;
      const xTop = dir === -1 ? 482 : 542;
      const yTop = 478 + i * 52;
      ctx.beginPath();
      ctx.moveTo(xBot, H + 10);
      ctx.quadraticCurveTo(xCtrl, 670 + i * 24, xTop, yTop);
      ctx.stroke();
    }

    const wg = ctx.createLinearGradient(dir === -1 ? 478 : 546, 0, dir === -1 ? 440 : 584, 0);
    wg.addColorStop(0, 'rgba(1, 20, 10, 0.55)');
    wg.addColorStop(1, 'rgba(1, 20, 10, 0)');
    ctx.fillStyle = wg;
    ctx.fillRect(dir === -1 ? 440 : 546, 460, 38, H - 460);
    ctx.restore();
  };
  drawFrontStripeWing(-1);
  drawFrontStripeWing(1);

  drawGoldScroll(ctx, 336, 260, 1.38, 1.24, -0.35);
  drawGoldScroll(ctx, 688, 260, -1.38, 1.24, 0.35);
  drawGoldScroll(ctx, 212, 540, 1.48, 1.48, 0.55);
  drawGoldScroll(ctx, 812, 540, -1.48, 1.48, -0.55);
  drawGoldScroll(ctx, 286, 770, 1.22, 1.15, -0.82);
  drawGoldScroll(ctx, 738, 770, -1.22, 1.15, 0.82);
  drawGoldScroll(ctx, 130, 320, 1.1, 1.15, 0.9);
  drawGoldScroll(ctx, 894, 320, -1.1, 1.15, -0.9);

  // Burnt-orange center button placket with gold diamonds
  ctx.fillStyle = '#4e2107';
  ctx.fillRect(474, 340, 76, H - 340);
  ctx.fillStyle = '#c85814';
  ctx.fillRect(482, 340, 60, H - 340);
  ctx.fillStyle = '#f8d86b';
  ctx.fillRect(478, 340, 7, H - 340);
  ctx.fillRect(539, 340, 7, H - 340);

  for (let py = 390; py < H; py += 72) {
    ctx.fillStyle = '#fde07c';
    ctx.beginPath();
    ctx.moveTo(512, py - 24);
    ctx.lineTo(532, py);
    ctx.lineTo(512, py + 24);
    ctx.lineTo(492, py);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a6420d';
    ctx.beginPath();
    ctx.moveTo(512, py - 12);
    ctx.lineTo(522, py);
    ctx.lineTo(512, py + 12);
    ctx.lineTo(502, py);
    ctx.closePath();
    ctx.fill();

    if (py > 440 && Math.round((py - 390) / 72) % 2 === 1) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(512, py, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8d86b';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  // ---------------- BACK PANEL (centered at x = 1536, u = 0.75) ----------------
  const paintDarkPocket = (cx: number, cy: number, rx: number, ry: number) => {
    const g = ctx.createRadialGradient(cx, cy, 18, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, '#012414');
    g.addColorStop(0.68, '#023b20');
    g.addColorStop(1, 'rgba(6, 122, 63, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  paintDarkPocket(1265, 760, 175, 255);
  paintDarkPocket(1807, 760, 175, 255);

  ctx.save();
  ctx.beginPath();
  ctx.rect(1336, 700, 400, H - 700);
  ctx.clip();
  ctx.fillStyle = '#044225';
  ctx.beginPath();
  ctx.moveTo(1536, 680);
  ctx.lineTo(1710, H);
  ctx.lineTo(1362, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0eb262';
  ctx.lineWidth = 10;
  for (let k = -8; k <= 8; k++) {
    ctx.beginPath();
    ctx.moveTo(1536, 900);
    ctx.lineTo(1536 + k * 42, 660);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1536, 900);
    ctx.lineTo(1536 + k * 36, H + 40);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1065, 180);
  ctx.lineTo(1995, 180);
  ctx.lineTo(1915, 790);
  ctx.quadraticCurveTo(1536, 920, 1157, 790);
  ctx.closePath();
  ctx.clip();

  ctx.strokeStyle = '#04381e';
  ctx.lineWidth = 19;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(1060 + i * 24, 170);
    ctx.quadraticCurveTo(1230 + i * 18, 490, 1455 - i * 8, 860);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2012 - i * 24, 170);
    ctx.quadraticCurveTo(1842 - i * 18, 490, 1617 + i * 8, 860);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f3efdd';
  ctx.lineWidth = 9.5;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(1060 + i * 24, 170);
    ctx.quadraticCurveTo(1230 + i * 18, 490, 1455 - i * 8, 860);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2012 - i * 24, 170);
    ctx.quadraticCurveTo(1842 - i * 18, 490, 1617 + i * 8, 860);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = '#089955';
  ctx.beginPath();
  ctx.moveTo(1312, 180);
  ctx.lineTo(1760, 180);
  ctx.lineTo(1720, 492);
  ctx.quadraticCurveTo(1536, 775, 1536, 800);
  ctx.quadraticCurveTo(1536, 775, 1352, 492);
  ctx.closePath();
  ctx.fill();

  const shieldGrad = ctx.createLinearGradient(1320, 180, 1752, 680);
  shieldGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
  shieldGrad.addColorStop(0.5, 'rgba(0,0,0,0.00)');
  shieldGrad.addColorStop(1, 'rgba(0,30,15,0.16)');
  ctx.fillStyle = shieldGrad;
  ctx.fill();

  drawBraidedGoldRope(ctx, 1336, 180, 1304, 520, 18);
  drawBraidedGoldRope(ctx, 1736, 180, 1768, 520, 18);

  ctx.strokeStyle = '#f5f0d8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(1352, 492);
  ctx.quadraticCurveTo(1432, 650, 1502, 795);
  ctx.moveTo(1720, 492);
  ctx.quadraticCurveTo(1640, 650, 1570, 795);
  ctx.stroke();

  drawGoldScroll(ctx, 1218, 600, 1.56, 1.54, 0.36);
  drawGoldScroll(ctx, 1854, 600, -1.56, 1.54, -0.36);
  drawGoldScroll(ctx, 1272, 865, 1.38, 1.28, -0.62);
  drawGoldScroll(ctx, 1800, 865, -1.38, 1.28, 0.62);
  drawGoldScroll(ctx, 1410, 945, 0.92, 0.85, -1.25);
  drawGoldScroll(ctx, 1662, 945, -0.92, 0.85, 1.25);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1112, 182);
  ctx.lineTo(1188, 0);
  ctx.lineTo(1884, 0);
  ctx.lineTo(1960, 182);
  ctx.closePath();
  ctx.clip();

  ctx.fillStyle = '#053a20';
  ctx.fillRect(1024, 0, 1024, 182);

  ctx.strokeStyle = '#f5f2e2';
  ctx.lineWidth = 10.5;
  for (let i = -24; i <= 32; i++) {
    ctx.beginPath();
    ctx.moveTo(1000 + i * 32, 195);
    ctx.lineTo(1545 + i * 18, -20);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2072 - i * 32, 195);
    ctx.lineTo(1527 - i * 18, -20);
    ctx.stroke();
  }
  ctx.fillStyle = '#05753b';
  ctx.beginPath();
  ctx.moveTo(1540, 182);
  ctx.quadraticCurveTo(1760, 96, 1995, 182);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#04381d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1112, 181);
  ctx.lineTo(1960, 181);
  ctx.stroke();

  drawRedHandprint(ctx, 1528, 434, 1.08);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  cachedHeroShirtTex = tex;
  return tex;
}

function getHeroSleeveTexture(): THREE.CanvasTexture {
  if (cachedHeroSleeveTex) return cachedHeroSleeveTex;

  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#067a3f';
  ctx.fillRect(0, 0, W, H);
  drawEmeraldFacets(ctx, 0, 0, W, H, 68);

  drawGoldScroll(ctx, 128, 250, 0.96, 0.92, 0.35);
  drawGoldScroll(ctx, 384, 250, -0.96, 0.92, -0.35);
  drawGoldScroll(ctx, 256, 170, 0.72, 0.72, -0.2);

  // Gold cuff trim band at sleeve BOTTOM HEM (v = 0 => canvas bottom y = H - 56..H)
  ctx.fillStyle = '#04381d';
  ctx.fillRect(0, H - 56, W, 56);
  ctx.fillStyle = '#b44d10';
  ctx.fillRect(0, H - 44, W, 36);
  ctx.fillStyle = '#f8d86b';
  ctx.fillRect(0, H - 49, W, 9);
  ctx.fillRect(0, H - 13, W, 9);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  cachedHeroSleeveTex = tex;
  return tex;
}

function getHeroCollarTexture(): THREE.CanvasTexture {
  if (cachedHeroCollarTex) return cachedHeroCollarTex;

  const W = 1024;
  const H = 192;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#05773d';
  ctx.fillRect(0, 0, W, H);
  drawEmeraldFacets(ctx, 0, 0, W, H, 64);

  // Back collar striped section strictly at rear neck center (x = 408..616)
  ctx.save();
  ctx.beginPath();
  ctx.rect(408, 0, 208, H);
  ctx.clip();
  ctx.fillStyle = '#053a20';
  ctx.fillRect(408, 0, 208, H);
  ctx.strokeStyle = '#f5f1e0';
  ctx.lineWidth = 10;
  for (let i = -8; i <= 14; i++) {
    ctx.beginPath();
    ctx.moveTo(395 + i * 26, H + 12);
    ctx.lineTo(395 + i * 26 + 130, -12);
    ctx.stroke();
  }
  drawGoldScroll(ctx, 512, 92, 0.44, 0.44, 0.14);
  ctx.restore();

  drawGoldScroll(ctx, 118, 92, 0.94, 0.72, -0.25);
  drawGoldScroll(ctx, 272, 96, 0.7, 0.62, 0.25);
  drawGoldScroll(ctx, 906, 92, -0.94, 0.72, 0.25);
  drawGoldScroll(ctx, 752, 96, -0.7, 0.62, -0.25);

  ctx.fillStyle = '#b44d10';
  ctx.fillRect(0, H - 20, 408, 20);
  ctx.fillRect(616, H - 20, 408, 20);
  ctx.fillStyle = '#f8d870';
  ctx.fillRect(0, H - 24, 408, 8);
  ctx.fillRect(616, H - 24, 408, 8);

  ctx.fillStyle = '#f8d870';
  ctx.fillRect(0, 0, 14, H);
  ctx.fillRect(W - 14, 0, 14, H);
  ctx.fillStyle = '#b44d10';
  ctx.fillRect(14, 0, 9, H);
  ctx.fillRect(W - 23, 0, 9, H);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedHeroCollarTex = tex;
  return tex;
}

function getHeroTrouserTexture(): THREE.CanvasTexture {
  if (cachedHeroTrouserTex) return cachedHeroTrouserTex;
  // Neutral grayscale wool twill so mat.color tints cleanly to espresso OR jet-black!
  const W = 256;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(28, 24, 22, 0.34)';
  ctx.lineWidth = 2;
  for (let i = -H; i < W + H; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + H, H);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  for (let x = 0; x < W; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedHeroTrouserTex = tex;
  return tex;
}

function getHeroBeardTexture(): THREE.CanvasTexture {
  if (cachedHeroBeardTex) return cachedHeroBeardTex;
  const W = 256;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#151211';
  ctx.fillRect(0, 0, W, H);

  const shades = ['#0d0b0a', '#1d1917', '#26211e', '#110f0e', '#2c2623'];
  for (let i = 0; i < 680; i++) {
    const sx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const sy = (Math.sin(i * 78.233) * 19341.123) % 1;
    const x = Math.abs(sx) * W;
    const y = Math.abs(sy) * H;
    const ang = (x / W - 0.5) * 0.42;
    const len = 8 + (i % 11);
    ctx.strokeStyle = shades[i % shades.length];
    ctx.lineWidth = 1.4 + (i % 3) * 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(ang) * len, y + Math.cos(ang) * len);
    ctx.stroke();
  }

  const topG = ctx.createLinearGradient(0, 0, 0, 26);
  topG.addColorStop(0, 'rgba(64, 52, 46, 0.36)');
  topG.addColorStop(1, 'rgba(20, 16, 15, 0)');
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, W, 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedHeroBeardTex = tex;
  return tex;
}

function getHeroStubbleTexture(): THREE.CanvasTexture {
  if (cachedHeroStubbleTex) return cachedHeroStubbleTex;
  const W = 256;
  const H = 96;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);

  const baseG = ctx.createLinearGradient(0, H, 0, 0);
  baseG.addColorStop(0.0, 'rgba(24, 19, 17, 0.78)');
  baseG.addColorStop(0.42, 'rgba(28, 22, 19, 0.44)');
  baseG.addColorStop(0.76, 'rgba(34, 26, 22, 0.16)');
  baseG.addColorStop(1.0, 'rgba(34, 26, 22, 0.00)');
  ctx.fillStyle = baseG;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 920; i++) {
    const rx = Math.abs((Math.sin(i * 19.19) * 23415.7) % 1);
    const ry = Math.abs((Math.sin(i * 47.73) * 18312.3) % 1);
    const x = rx * W;
    const y = Math.pow(ry, 0.72) * H;
    const uDist = Math.abs(rx - 0.5) * 2;
    const pocketFade = uDist > 0.08 && uDist < 0.25 && y > 18 ? 0.35 : 1.0;
    const alpha = (0.14 + (y / H) * 0.62) * pocketFade;
    ctx.fillStyle = `rgba(22, 18, 16, ${alpha.toFixed(2)})`;
    ctx.fillRect(x, y, 1.5, 2.8 + (i % 3) * 0.8);
  }

  const cutPocket = (px: number) => {
    const pg = ctx.createRadialGradient(px, H * 0.44, 2, px, H * 0.44, 18);
    pg.addColorStop(0, 'rgba(0,0,0,0.68)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, H * 0.44, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  cutPocket(W * 0.42);
  cutPocket(W * 0.58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedHeroStubbleTex = tex;
  return tex;
}

// --- Additional outfits (crimson, cerulean, leopard) ---

function drawCrimsonSleeveCanvas(ctx: CanvasRenderingContext2D, S: number) {
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, '#861529');
  g.addColorStop(0.75, '#720f20');
  g.addColorStop(1, '#580b18');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  ctx.save();
  ctx.lineCap = 'round';
  const step = 68;
  for (let pass = 0; pass < 3; pass++) {
    ctx.strokeStyle = pass === 0 ? '#3e0c14' : pass === 1 ? '#cf922a' : '#ffe082';
    ctx.lineWidth = pass === 0 ? 9 : pass === 1 ? 5.2 : 1.8;
    ctx.setLineDash(pass === 2 ? [6, 5] : []);
    for (let x = -S; x < S * 2; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + S * 0.35, S * 0.45, x + S * 0.72, S);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + step * 0.5, 0);
      ctx.quadraticCurveTo(x - S * 0.25, S * 0.45, x - S * 0.65, S);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.restore();

  ctx.fillStyle = '#520a16';
  ctx.fillRect(0, S - 24, S, 24);
  ctx.fillStyle = '#e4b144';
  ctx.fillRect(0, S - 18, S, 7);
  ctx.fillStyle = '#ffe38d';
  ctx.fillRect(0, S - 15, S, 2.5);
}

function drawCeruleanSleeveCanvas(ctx: CanvasRenderingContext2D, S: number) {
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, '#1698d0');
  g.addColorStop(0.6, '#128cc2');
  g.addColorStop(1, '#0e78a8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  ctx.strokeStyle = '#cf9638';
  ctx.lineWidth = 4;
  for (let i = 0; i < 2; i++) {
    const cx = S * (0.25 + i * 0.5);
    ctx.beginPath();
    ctx.arc(cx, S * 0.08, S * 0.26, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.strokeStyle = '#ffe28e';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#cf9638';
    ctx.lineWidth = 4;
  }

  const drawPetal = (px: number, py: number, rad: number) => {
    ctx.fillStyle = '#f2f7fb';
    ctx.beginPath();
    ctx.arc(px, py, rad + 4, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#6c7cd8';
    ctx.beginPath();
    ctx.arc(px, py, rad + 1, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#eb6ca7';
    ctx.beginPath();
    ctx.arc(px, py, rad * 0.78, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#9f1a33';
    ctx.beginPath();
    ctx.arc(px, py + 2, rad * 0.54, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f7a5a8';
    ctx.beginPath();
    ctx.arc(px, py + 3, rad * 0.3, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f5f8fc';
    for (let a = 0; a < 5; a++) {
      const ang = Math.PI + ((a + 0.5) / 5) * Math.PI;
      ctx.beginPath();
      ctx.arc(px + Math.cos(ang) * (rad * 0.65), py + Math.sin(ang) * (rad * 0.65), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  for (let x = 0; x <= S; x += S / 3) {
    drawPetal(x, S - 28, 38);
  }
  ctx.fillStyle = '#0e85bc';
  ctx.fillRect(0, S - 28, S, 28);
  ctx.fillStyle = '#25ade3';
  ctx.fillRect(0, S - 28, S, 5);
  ctx.fillStyle = '#095f88';
  ctx.fillRect(0, S - 6, S, 6);
}

function drawLeopardSleeveCanvas(ctx: CanvasRenderingContext2D, S: number) {
  ctx.fillStyle = '#f3f3f0';
  ctx.fillRect(0, 0, S, S);

  const sh = ctx.createLinearGradient(0, 0, S, 0);
  sh.addColorStop(0, 'rgba(0,0,0,0.05)');
  sh.addColorStop(0.5, 'rgba(255,255,255,0.2)');
  sh.addColorStop(1, 'rgba(0,0,0,0.05)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, S, S);

  ctx.fillStyle = '#dfa838';
  ctx.fillRect(0, S - 82, S, 10);
  ctx.fillStyle = '#f4f4f2';
  for (let x = 10; x < S; x += 20) {
    ctx.beginPath();
    ctx.arc(x, S - 72, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#111114';
  ctx.fillRect(0, S - 70, S, 54);

  for (let x = 22; x < S; x += 48) {
    ctx.fillStyle = '#d49a2a';
    ctx.beginPath();
    ctx.arc(x, S - 43, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe082';
    ctx.beginPath();
    ctx.arc(x, S - 43, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#75490b';
    ctx.beginPath();
    ctx.arc(x, S - 43, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f0c45c';
  ctx.fillRect(0, S - 68, S, 3.5);
  ctx.fillRect(0, S - 20, S, 3.5);
  ctx.fillStyle = '#111114';
  ctx.fillRect(0, S - 16, S, 16);
}

function drawProceduralBaseShirt(ctx: CanvasRenderingContext2D, id: OutfitId, W: number, H: number) {
  const frontX = W * 0.25;
  const backX = W * 0.75;
  if (id === 'crimson') {
    ctx.fillStyle = '#720b18';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fe9aa4';
    ctx.beginPath();
    ctx.moveTo(W * 0.5, H * 0.1);
    ctx.lineTo(W, H * 0.1);
    ctx.lineTo(W, H * 0.26);
    ctx.quadraticCurveTo(backX + 110, H * 0.34, backX, H * 0.56);
    ctx.quadraticCurveTo(backX - 110, H * 0.34, W * 0.5, H * 0.26);
    ctx.closePath();
    ctx.fill();
    drawRedHandprint(ctx, backX, H * 0.28, 0.9);
    drawGoldScroll(ctx, frontX - 150, H * 0.45, 0.9, 0.9, 0);
    drawGoldScroll(ctx, frontX + 150, H * 0.45, -0.9, 0.9, 0);
    drawGoldScroll(ctx, backX - 210, H * 0.72, 1.1, 1.1, 0);
    drawGoldScroll(ctx, backX + 210, H * 0.72, -1.1, 1.1, 0);
  } else if (id === 'cerulean') {
    ctx.fillStyle = '#1890c6';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d9532f';
    ctx.lineWidth = 36;
    ctx.beginPath();
    ctx.arc(backX, H * 0.39, 220, 0, Math.PI * 2);
    ctx.stroke();
    drawRedHandprint(ctx, backX, H * 0.4, 0.95);
    drawGoldScroll(ctx, frontX - 160, H * 0.45, 0.9, 0.9, 0);
    drawGoldScroll(ctx, frontX + 160, H * 0.45, -0.9, 0.9, 0);
  } else if (id === 'leopard') {
    ctx.fillStyle = '#f6f6f4';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#111114';
    ctx.fillRect(frontX - 220, 0, 440, H);
    ctx.fillStyle = '#d4822e';
    ctx.fillRect(frontX - 56, 0, 112, H);
    ctx.fillStyle = '#111114';
    ctx.fillRect(W * 0.5, 0, W * 0.5, H * 0.14);
    ctx.fillRect(W * 0.5, H * 0.74, W * 0.5, H * 0.18);
    ctx.fillStyle = '#c88032';
    ctx.fillRect(W * 0.5, H * 0.92, W * 0.5, H * 0.08);
  }
}

function compositeOutfitFromImages(
  id: OutfitId,
  frontImg: HTMLImageElement,
  backImg: HTMLImageElement,
  canvas: HTMLCanvasElement,
) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const frontX = W * 0.25;

  if (id === 'crimson') {
    ctx.fillStyle = '#720b18';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(
      frontImg,
      frontImg.width * 0.03,
      frontImg.height * 0.09,
      frontImg.width * 0.94,
      frontImg.height * 0.91,
      0,
      0,
      W * 0.5,
      H,
    );
    ctx.drawImage(backImg, 0, 0, backImg.width, backImg.height, W * 0.5, 0, W * 0.5, H);
    for (const sx of [0, W * 0.5, W]) {
      const sg = ctx.createLinearGradient(sx - 24, 0, sx + 24, 0);
      sg.addColorStop(0, 'rgba(114,11,24,0)');
      sg.addColorStop(0.5, 'rgba(114,11,24,0.72)');
      sg.addColorStop(1, 'rgba(114,11,24,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx - 24, 0, 48, H);
    }
  } else if (id === 'cerulean') {
    ctx.fillStyle = '#1890c6';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(frontImg, 0, 0, frontImg.width, frontImg.height, 0, 0, W * 0.5, H);
    const placketW = 92;
    ctx.fillStyle = '#1493c9';
    ctx.fillRect(frontX - placketW * 0.5, 0, placketW, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(frontX - 26, 0);
    ctx.lineTo(frontX - 26, H);
    ctx.moveTo(frontX + 26, 0);
    ctx.lineTo(frontX + 26, H);
    ctx.stroke();
    for (let by = H * 0.28; by < H * 0.94; by += 136) {
      ctx.fillStyle = '#111a22';
      ctx.beginPath();
      ctx.arc(frontX, by, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334656';
      ctx.beginPath();
      ctx.arc(frontX - 3, by - 3, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.drawImage(backImg, 0, 0, backImg.width, backImg.height, W * 0.5, 0, W * 0.5, H);
    for (const sx of [0, W * 0.5, W]) {
      const sg = ctx.createLinearGradient(sx - 28, 0, sx + 28, 0);
      sg.addColorStop(0, 'rgba(24,144,198,0)');
      sg.addColorStop(0.5, 'rgba(24,144,198,0.85)');
      sg.addColorStop(1, 'rgba(24,144,198,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx - 28, 0, 56, H);
    }
  } else if (id === 'leopard') {
    ctx.fillStyle = '#f6f6f4';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(
      frontImg,
      frontImg.width * 0.01,
      frontImg.height * 0.02,
      frontImg.width * 0.84,
      frontImg.height * 0.94,
      W * 0.01,
      0,
      W * 0.48,
      H,
    );
    ctx.drawImage(
      frontImg,
      frontImg.width * 0.36,
      frontImg.height * 0.35,
      frontImg.width * 0.14,
      frontImg.height * 0.25,
      frontX - 48,
      0,
      96,
      H * 0.2,
    );
    ctx.drawImage(backImg, 0, 0, backImg.width, backImg.height, W * 0.5, 0, W * 0.5, H);
    // Softly blend only the middle white zone at the side seams so top yoke & bottom frieze/leopard hem stay crisp
    for (const sx of [0, W * 0.5, W]) {
      const sg = ctx.createLinearGradient(sx - 28, 0, sx + 28, 0);
      sg.addColorStop(0, 'rgba(246,246,244,0)');
      sg.addColorStop(0.5, 'rgba(246,246,244,0.92)');
      sg.addColorStop(1, 'rgba(246,246,244,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx - 28, H * 0.14, 56, H * 0.58);
    }
  }
}

function getLeopardUpperSleeveTexture(): THREE.CanvasTexture {
  if (cachedLeopardUpperSleeveTex) return cachedLeopardUpperSleeveTex;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4f4f2';
  ctx.fillRect(0, 0, S, S);
  const sh = ctx.createLinearGradient(0, 0, S, 0);
  sh.addColorStop(0, 'rgba(0,0,0,0.06)');
  sh.addColorStop(0.5, 'rgba(255,255,255,0.2)');
  sh.addColorStop(1, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  cachedLeopardUpperSleeveTex = tex;
  return tex;
}

function ensureOutfitAssets(id: OutfitId) {
  if (id === 'emerald' || outfitLoadingStarted.has(id)) return;
  outfitLoadingStarted.add(id);
  const tex = getOutfitShirtTexture(id);
  const canvas = tex.image as HTMLCanvasElement;
  Promise.all([
    loadImg(`/assets/outfits/${id}_front.jpg`),
    loadImg(`/assets/outfits/${id}_back.jpg`),
    id === 'cerulean' || id === 'leopard'
      ? loadImg(`/assets/outfits/${id}_sleeve.jpg`).catch(() => null)
      : Promise.resolve(null),
  ])
    .then(([frontImg, backImg, sleeveImg]) => {
      compositeOutfitFromImages(id, frontImg, backImg, canvas);
      tex.needsUpdate = true;
      if (sleeveImg) {
        if (id === 'cerulean') {
          const sTex = getOutfitSleeveTexture(id);
          const sCanvas = sTex.image as HTMLCanvasElement;
          const sCtx = sCanvas.getContext('2d')!;
          const S = sCanvas.width;
          drawCeruleanSleeveCanvas(sCtx, S);
          sCtx.save();
          sCtx.globalAlpha = 0.86;
          sCtx.drawImage(
            sleeveImg,
            0,
            sleeveImg.height * 0.25,
            sleeveImg.width,
            sleeveImg.height * 0.65,
            0,
            S * 0.28,
            S,
            S * 0.62,
          );
          sCtx.restore();
          sCtx.fillStyle = '#0e85bc';
          sCtx.fillRect(0, S - 22, S, 22);
          sTex.needsUpdate = true;
        } else if (id === 'leopard') {
          // Apply leopard motif cleanly onto upper sleeve texture (lower sleeve keeps crisp white + black-gold wrist cuff)
          const uTex = getLeopardUpperSleeveTexture();
          const uCanvas = uTex.image as HTMLCanvasElement;
          const uCtx = uCanvas.getContext('2d')!;
          const S = uCanvas.width;
          uCtx.fillStyle = '#f4f4f2';
          uCtx.fillRect(0, 0, S, S);
          uCtx.drawImage(
            sleeveImg,
            sleeveImg.width * 0.1,
            0,
            sleeveImg.width * 0.52,
            sleeveImg.height * 0.84,
            S * 0.08,
            S * 0.08,
            S * 0.58,
            S * 0.84,
          );
          // Softly feather edges into pure crisp white so fabric wraps seamlessly around upper arm
          for (const gx of [0, S * 0.08, S * 0.66]) {
            const g = uCtx.createLinearGradient(gx - 18, 0, gx + 18, 0);
            g.addColorStop(0, 'rgba(244,244,242,0)');
            g.addColorStop(0.5, 'rgba(244,244,242,0.9)');
            g.addColorStop(1, 'rgba(244,244,242,0)');
            uCtx.fillStyle = g;
            uCtx.fillRect(gx - 18, 0, 36, S);
          }
          uTex.needsUpdate = true;
        }
      }
      notifyOutfitReady(id);
    })
    .catch(() => {
      // Keep crisp procedural fallback already drawn on canvas
    });
}

function getOutfitShirtTexture(id: OutfitId): THREE.CanvasTexture {
  if (id === 'emerald') return getHeroShirtTexture();
  const cached = outfitShirtCache.get(id);
  if (cached) {
    ensureOutfitAssets(id);
    return cached;
  }
  const W = 2048;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  drawProceduralBaseShirt(ctx, id, W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  outfitShirtCache.set(id, tex);
  ensureOutfitAssets(id);
  return tex;
}

function getOutfitSleeveTexture(id: OutfitId): THREE.CanvasTexture {
  if (id === 'emerald') return getHeroSleeveTexture();
  const cached = outfitSleeveCache.get(id);
  if (cached) return cached;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  if (id === 'crimson') drawCrimsonSleeveCanvas(ctx, S);
  else if (id === 'cerulean') drawCeruleanSleeveCanvas(ctx, S);
  else drawLeopardSleeveCanvas(ctx, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  outfitSleeveCache.set(id, tex);
  return tex;
}

/**
 * Applies any of the 4 Pushpa Raj outfits instantaneously to an existing rider or standing showcase model.
 */
export function applyOutfitToObject(root: THREE.Object3D, outfit: OutfitId): void {
  const def = getOutfitDef(outfit);
  const shirtTex = getOutfitShirtTexture(outfit);
  const sleeveTex = getOutfitSleeveTexture(outfit);
  const pocketHex = outfit === 'leopard' ? 0x09090b : 0x2a1a12;
  const beltHex = outfit === 'leopard' ? 0x141416 : 0x2a1a12;
  const loaferHex = outfit === 'emerald' ? 0x2e1b12 : def.loaferHex;
  const trousersHex = outfit === 'emerald' ? 0x3b2820 : def.trousersHex;
  const isFullSleeve = outfit === 'leopard';

  root.traverse((o) => {
    if (o.name === 'heroShortSleeve' || o.name === 'heroBareArm') {
      o.visible = !isFullSleeve;
    } else if (o.name === 'heroFullSleeve') {
      o.visible = isFullSleeve;
    }
    if (!(o instanceof THREE.Mesh)) return;
    const mat = o.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;
    if (mat.name === 'heroShirt') {
      mat.map = shirtTex;
      mat.flatShading = outfit === 'emerald';
      mat.needsUpdate = true;
    } else if (mat.name === 'heroSleeve') {
      mat.map = sleeveTex;
      mat.needsUpdate = true;
    } else if (mat.name === 'heroFullSleeveUpper') {
      mat.map = getLeopardUpperSleeveTexture();
      mat.needsUpdate = true;
    } else if (mat.name === 'heroCollar') {
      if (outfit === 'emerald') {
        mat.map = getHeroCollarTexture();
        mat.color.setHex(0xffffff);
      } else {
        mat.map = null;
        mat.color.setHex(def.collarHex);
      }
      mat.needsUpdate = true;
    } else if (mat.name === 'heroShirtTrim') {
      mat.color.setHex(outfit === 'emerald' ? 0x066e38 : def.collarHex);
      mat.needsUpdate = true;
    } else if (mat.name === 'heroTrousers') {
      mat.color.setHex(trousersHex);
      mat.needsUpdate = true;
    } else if (mat.name === 'heroPocketTrim') {
      mat.color.setHex(pocketHex);
      mat.needsUpdate = true;
    } else if (mat.name === 'heroBelt') {
      mat.color.setHex(beltHex);
      mat.needsUpdate = true;
    } else if (mat.name === 'heroLoafer') {
      mat.color.setHex(loaferHex);
      mat.needsUpdate = true;
    }
  });
}

// ============================================================================
// HEAD, FACE, BEARD, STUBBLE, HAIR & AVIATORS BUILDER
// ============================================================================

interface HeroMaterialSet {
  skin: THREE.MeshStandardMaterial;
  skinShade: THREE.MeshStandardMaterial;
  shirt: THREE.MeshStandardMaterial;
  sleeve: THREE.MeshStandardMaterial;
  collar: THREE.MeshStandardMaterial;
  shirtTrim: THREE.MeshStandardMaterial;
  trouser: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  pocketTrim: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  sole: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  watchDial: THREE.MeshStandardMaterial;
  nail: THREE.MeshStandardMaterial;
}

function buildHeadAndFace(headPivot: THREE.Group, mats: HeroMaterialSet): void {
  // Visual wrapper placed in viewer space (front +Z) rotated 180° around Y into bike space (front -Z)
  // headPivot sits at (0, 0.74, 0.006) in riderTorso, which corresponds to (0, 1.595, -0.006) in viewer space
  const headGroup = new THREE.Group();
  headGroup.name = 'Head_And_Face';
  headGroup.position.set(0, -1.595, -0.006);
  headGroup.rotation.y = Math.PI;
  headPivot.add(headGroup);

  const skinMat = mats.skin;
  const skinShadeMat = mats.skinShade;
  const lipUpperMat = makeMat(0x724136, 0.64, 0.02);
  const lipLowerMat = makeMat(0x955a4c, 0.54, 0.02);
  const mouthLineMat = makeMat(0x28110d, 0.88, 0.0);
  const nostrilMat = makeMat(0x462518, 0.88, 0.0);
  const scleraMat = makeMat(0xf4f5f7, 0.24, 0.0);
  const irisMat = makeMat(0x311a0c, 0.18, 0.06);
  const pupilMat = makeMat(0x0b0b0c, 0.12, 0.1);
  const catchlightMat = makeMat(0xffffff, 0.1, 0.0, null, { emissive: 0xffffff, emissiveIntensity: 0.48 });
  const browMat = makeMat(0x161211, 0.88, 0.02);
  const beardTex = getHeroBeardTexture();
  const beardMat = makeMat(0xffffff, 0.86, 0.04, beardTex, { side: THREE.DoubleSide });
  const stubbleTex = getHeroStubbleTexture();
  const stubbleMat = makeMat(0xffffff, 0.92, 0.02, stubbleTex, {
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const frameMat = makeMat(0x1e2125, 0.28, 0.86, null, { side: THREE.DoubleSide });
  const glassMat = makeMat(0x0b0d10, 0.08, 0.8, null, {
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  // 1. Sculpted Anatomical Head Loft: [y, rx, rzF, rzB, cz]
  const headStations: Array<[number, number, number, number, number]> = [
    [1.582, 0.044, 0.062, 0.03, 0.012],
    [1.598, 0.059, 0.075, 0.046, 0.006],
    [1.622, 0.073, 0.082, 0.064, 0.001],
    [1.652, 0.082, 0.085, 0.08, -0.005],
    [1.684, 0.086, 0.086, 0.089, -0.009],
    [1.71, 0.085, 0.082, 0.093, -0.011],
    [1.73, 0.085, 0.086, 0.095, -0.011],
    [1.76, 0.083, 0.084, 0.094, -0.012],
    [1.8, 0.072, 0.07, 0.082, -0.012],
    [1.822, 0.046, 0.045, 0.054, -0.011],
  ];

  function getHeadParams(y: number) {
    const rows = headStations;
    if (y <= rows[0][0]) return { rx: rows[0][1], rzF: rows[0][2], rzB: rows[0][3], cz: rows[0][4] };
    const last = rows[rows.length - 1];
    if (y >= last[0]) return { rx: last[1], rzF: last[2], rzB: last[3], cz: last[4] };
    let r0 = rows[0];
    let r1 = last;
    for (let i = 0; i < rows.length - 1; i++) {
      if (y >= rows[i][0] && y <= rows[i + 1][0]) {
        r0 = rows[i];
        r1 = rows[i + 1];
        break;
      }
    }
    const t = r1[0] === r0[0] ? 0 : (y - r0[0]) / (r1[0] - r0[0]);
    return {
      rx: r0[1] + (r1[1] - r0[1]) * t,
      rzF: r0[2] + (r1[2] - r0[2]) * t,
      rzB: r0[3] + (r1[3] - r0[3]) * t,
      cz: r0[4] + (r1[4] - r0[4]) * t,
    };
  }

  function evalHeadPoint(y: number, a: number, expand = 0): Pt3 {
    const p = getHeadParams(y);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rx = p.rx + expand;
    const rz = (sa >= 0 ? p.rzF : p.rzB) + expand;
    let x = -ca * rx;
    let z = p.cz + sa * rz;

    if (sa > 0.14) {
      const eyeBand = Math.exp(-Math.pow((y - 1.706) / 0.015, 2));
      const eyeSide = Math.exp(-Math.pow((Math.abs(ca) - 0.4) / 0.2, 2));
      z -= 0.0042 * eyeBand * eyeSide * sa;

      const cheekBand = Math.exp(-Math.pow((y - 1.672) / 0.022, 2));
      const cheekSide = Math.exp(-Math.pow((Math.abs(ca) - 0.52) / 0.26, 2));
      z += 0.0036 * cheekBand * cheekSide * sa;
      x += -Math.sign(ca) * 0.0028 * cheekBand * cheekSide;

      const browBand = Math.exp(-Math.pow((y - 1.724) / 0.013, 2));
      z += 0.0032 * browBand * Math.pow(sa, 1.25);

      if (y > 1.734 && y < 1.766 && sa > 0.65) {
        z -= 0.002 * (sa - 0.65);
      }

      if (y < 1.638 && Math.abs(ca) > 0.3 && Math.abs(ca) < 0.88) {
        const jawFactor = 1 - Math.max(0, (y - 1.596) / 0.042);
        x += -Math.sign(ca) * 0.0036 * jawFactor;
      }
    }
    return [x, y, z];
  }

  function evalFaceZ(x: number, y: number, extra = 0): number {
    const p = getHeadParams(y);
    const ca = Math.max(-0.98, Math.min(0.98, -x / Math.max(p.rx, 0.001)));
    return evalHeadPoint(y, Math.acos(ca), extra)[2];
  }

  const headSegs = 26;
  const headRings = headStations.map(([y]) => {
    const ring: Pt3[] = [];
    for (let i = 0; i < headSegs; i++) {
      ring.push(evalHeadPoint(y, (i / headSegs) * Math.PI * 2, 0));
    }
    return ring;
  });
  addPoly(
    headGroup,
    createLoftedGeo(headRings, {
      closedLoop: true,
      capBottom: true,
      bottomCenter: [0, 1.582, 0.012],
      capTop: true,
      topCenter: [0, 1.822, -0.01],
    }),
    skinMat,
  );

  // 2. Nose
  const noseStations = [
    { y: 1.716, w: 0.0115, tipOff: 0.0045, ridgeW: 0.0056 },
    { y: 1.696, w: 0.0125, tipOff: 0.0125, ridgeW: 0.0062 },
    { y: 1.676, w: 0.015, tipOff: 0.0185, ridgeW: 0.0078 },
    { y: 1.665, w: 0.0195, tipOff: 0.0218, ridgeW: 0.0094 },
    { y: 1.658, w: 0.019, tipOff: 0.0168, ridgeW: 0.0085 },
    { y: 1.653, w: 0.016, tipOff: 0.0075, ridgeW: 0.0062 },
  ];
  const noseRings: Pt3[][] = noseStations.map((st) => {
    const zMid = evalFaceZ(0, st.y) + st.tipOff;
    const zSide = evalFaceZ(st.w, st.y) - 0.0022;
    return [
      [-st.w, st.y, zSide],
      [-st.ridgeW, st.y, zMid - 0.0026],
      [0, st.y, zMid],
      [st.ridgeW, st.y, zMid - 0.0026],
      [st.w, st.y, zSide],
    ];
  });
  addPoly(headGroup, createLoftedGeo(noseRings.slice().reverse(), { closedLoop: false }), skinMat);

  const tipGeo = new THREE.SphereGeometry(0.0068, 8, 5);
  tipGeo.scale(1.36, 0.8, 0.82);
  addPoly(headGroup, tipGeo, skinMat, 0, 1.663, evalFaceZ(0, 1.663) + 0.0166);

  for (const side of [-1, 1] as const) {
    const wingGeo = new THREE.SphereGeometry(0.0066, 7, 5);
    wingGeo.scale(0.96, 0.78, 1.12);
    addPoly(headGroup, wingGeo, skinMat, side * 0.0126, 1.659, evalFaceZ(side * 0.0126, 1.659) + 0.006, 0, side * 0.24, 0);
    addPoly(headGroup, new THREE.SphereGeometry(0.0033, 5, 4), nostrilMat, side * 0.0078, 1.6548, evalFaceZ(side * 0.0078, 1.6548) + 0.008, 0.42, 0, 0);
  }

  // 3. Almond Eyes & Eyebrows
  for (const side of [-1, 1] as const) {
    const ex = side * 0.0345;
    const ey = 1.706;
    const ez = evalFaceZ(ex, ey, 0.0014);
    const eyeYaw = side * 0.36;

    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(ex, ey, ez);
    eyeGrp.rotation.y = eyeYaw;
    headGroup.add(eyeGrp);

    const eyeGeo = new THREE.SphereGeometry(0.0114, 12, 8);
    eyeGeo.scale(1.24, 0.5, 0.36);
    addPoly(eyeGrp, eyeGeo, scleraMat);

    const gazeX = -side * 0.0016;
    addPoly(eyeGrp, new THREE.CircleGeometry(0.0052, 10), irisMat, gazeX, 0.0001, 0.0042);
    addPoly(eyeGrp, new THREE.CircleGeometry(0.0027, 10), pupilMat, gazeX, 0.0001, 0.0046);
    addPoly(eyeGrp, new THREE.CircleGeometry(0.0011, 6), catchlightMat, gazeX + 0.0017, 0.0016, 0.0049);

    const lidPts = [
      new THREE.Vector3(-0.0135, -0.0005, 0.0008),
      new THREE.Vector3(-0.005, 0.0052, 0.0036),
      new THREE.Vector3(0.005, 0.005, 0.0036),
      new THREE.Vector3(0.0135, -0.0005, 0.0008),
    ];
    addPoly(eyeGrp, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lidPts), 10, 0.0017, 4, false), browMat);

    const lowLidPts = [
      new THREE.Vector3(-0.0118, -0.0018, 0.0008),
      new THREE.Vector3(0.0, -0.005, 0.003),
      new THREE.Vector3(0.0118, -0.0018, 0.0008),
    ];
    addPoly(eyeGrp, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowLidPts), 8, 0.0012, 4, false), skinShadeMat);

    const browStations: TubeStation[] = [
      { p: [side * 0.013, 1.7185, evalFaceZ(side * 0.013, 1.7185, 0.0005)], rx: 0.0036, rzF: 0.0032, rzB: 0.0028 },
      { p: [side * 0.028, 1.7215, evalFaceZ(side * 0.028, 1.7215, 0.0006)], rx: 0.004, rzF: 0.0036, rzB: 0.003 },
      { p: [side * 0.044, 1.7205, evalFaceZ(side * 0.044, 1.7205, 0.0005)], rx: 0.0034, rzF: 0.003, rzB: 0.0026 },
      { p: [side * 0.056, 1.7145, evalFaceZ(side * 0.056, 1.7145, 0.0002)], rx: 0.0018, rzF: 0.0016, rzB: 0.0014 },
    ];
    addPoly(headGroup, buildTubeAlongCurve(browStations, 6, { closedLoop: true, capTop: true, capBottom: true }), browMat);
  }

  // 4. Lips & Mouth Crease
  const lipXs = [-0.0225, -0.013, -0.005, 0.0, 0.005, 0.013, 0.0225];
  const lipUpperTop: Pt3[] = lipXs.map((x) => {
    const d = Math.abs(x) / 0.0225;
    const cupid = Math.abs(x) === 0 ? 0.0298 : Math.abs(x) <= 0.006 ? 0.0315 : 0.0254 + (1 - d) * 0.005;
    const y = 1.6 + cupid;
    return [x, y, evalFaceZ(x, y, d > 0.72 ? 0.0004 : 0.0018)];
  });
  const lipPartLine: Pt3[] = lipXs.map((x) => {
    const d = Math.abs(x) / 0.0225;
    const y = 1.6246 - Math.pow(d, 1.6) * 0.0014;
    return [x, y, evalFaceZ(x, y, d > 0.72 ? 0.0004 : 0.0024)];
  });
  const lipLowerBot: Pt3[] = lipXs.map((x) => {
    const d = Math.abs(x) / 0.0225;
    const y = 1.6164 + Math.pow(d, 1.45) * 0.0068;
    return [x, y, evalFaceZ(x, y, d > 0.72 ? 0.0004 : 0.0031)];
  });
  addPoly(headGroup, createLoftedGeo([lipPartLine, lipUpperTop], { closedLoop: false }), lipUpperMat);
  addPoly(headGroup, createLoftedGeo([lipLowerBot, lipPartLine], { closedLoop: false }), lipLowerMat);

  const mouthLinePts = lipPartLine.map((p) => new THREE.Vector3(p[0], p[1], p[2] + 0.0012));
  addPoly(headGroup, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mouthLinePts), 8, 0.001, 4, false), mouthLineMat);

  // 5. Ears
  for (const side of [-1, 1] as const) {
    const earG = new THREE.Group();
    earG.position.set(side * 0.0875, 1.693, -0.015);
    earG.rotation.y = side * 0.18;
    earG.rotation.z = side * -0.06;

    const earGeo = new THREE.SphereGeometry(0.0235, 8, 6);
    earGeo.scale(0.32, 1.15, 0.66);
    addPoly(earG, earGeo, skinMat);
    const conchaGeo = new THREE.SphereGeometry(0.013, 6, 5);
    conchaGeo.scale(0.28, 0.94, 0.56);
    addPoly(earG, conchaGeo, skinShadeMat, side * 0.0042, 0.001, 0.001);
    addPoly(earG, new THREE.BoxGeometry(0.004, 0.008, 0.005), skinMat, side * 0.005, -0.004, 0.009);
    headGroup.add(earG);
  }

  // 6. Short-Boxed Beard, Feathered Stubble, Mustache & Soul Patch
  const beardSteps = 30;
  const beardRows = 5;
  const beardGrid: Pt3[][] = [];

  function getBeardTopY(dFromCenter: number): number {
    if (dFromCenter < 0.16) {
      return 1.606 + Math.pow(dFromCenter / 0.16, 1.8) * 0.006;
    } else if (dFromCenter < 0.34) {
      const k = (dFromCenter - 0.16) / 0.18;
      return 1.612 + Math.pow(k, 1.15) * 0.018;
    } else if (dFromCenter < 0.72) {
      const k = (dFromCenter - 0.34) / 0.38;
      return 1.63 + Math.pow(k, 1.32) * 0.048;
    } else {
      const k = (dFromCenter - 0.72) / 0.28;
      return 1.678 + k * 0.03;
    }
  }

  for (let r = 0; r <= beardRows; r++) {
    const v = r / beardRows;
    const row: Pt3[] = [];
    for (let c = 0; c <= beardSteps; c++) {
      const t = c / beardSteps;
      const a = (0.012 + t * 0.976) * Math.PI;
      const dFromCenter = Math.abs(t - 0.5) * 2;
      const yTop = getBeardTopY(dFromCenter);
      const yBot = 1.578 + Math.pow(dFromCenter, 2.3) * 0.036;

      let pt: Pt3;
      if (v < 0.28) {
        const k = v / 0.28;
        const jawOuter = evalHeadPoint(yBot + 0.002, a, 0.004);
        const throatInnerX = jawOuter[0] * (0.76 + k * 0.24);
        const throatInnerZ = -0.012 + (jawOuter[2] + 0.012) * (0.48 + k * 0.52);
        const throatY = yBot + 0.003 * (1 - k);
        pt = [throatInnerX, throatY, throatInnerZ];
      } else {
        const k = (v - 0.28) / 0.72;
        const y = yBot + (yTop - yBot) * k;
        const thickness = 0.0046 * (1 - Math.pow(k, 2.2) * 0.68) + (dFromCenter < 0.28 ? 0.0018 * (1 - k) : 0);
        pt = evalHeadPoint(y, a, thickness);
        if (k < 0.34 && dFromCenter > 0.14 && dFromCenter < 0.64) {
          pt[1] -= 0.002 * (1 - k / 0.34);
        }
      }
      row.push(pt);
    }
    beardGrid.push(row);
  }
  addPoly(headGroup, createLoftedGeo(beardGrid, { closedLoop: false }), beardMat);

  const stubbleRows = 4;
  const stubbleGrid: Pt3[][] = [];
  for (let r = 0; r <= stubbleRows; r++) {
    const v = r / stubbleRows;
    const row: Pt3[] = [];
    for (let c = 0; c <= beardSteps; c++) {
      const t = c / beardSteps;
      const a = (0.012 + t * 0.976) * Math.PI;
      const dFromCenter = Math.abs(t - 0.5) * 2;
      const yBase = getBeardTopY(dFromCenter);
      const fadeH = dFromCenter < 0.24 ? 0.01 : dFromCenter < 0.74 ? 0.017 : 0.008;
      const y = yBase - 0.007 + (fadeH + 0.007) * v;
      row.push(evalHeadPoint(y, a, 0.0024));
    }
    stubbleGrid.push(row);
  }
  addPoly(headGroup, createLoftedGeo(stubbleGrid, { closedLoop: false }), stubbleMat);

  for (const side of [-1, 1] as const) {
    const mWing: TubeStation[] = [
      { p: [side * 0.002, 1.6395, evalFaceZ(side * 0.002, 1.6395, 0.0028)], rx: 0.0038, rzF: 0.0036, rzB: 0.003 },
      { p: [side * 0.0105, 1.64, evalFaceZ(side * 0.0105, 1.64, 0.0036)], rx: 0.0058, rzF: 0.005, rzB: 0.0038 },
      { p: [side * 0.0215, 1.6335, evalFaceZ(side * 0.0215, 1.6335, 0.0038)], rx: 0.0062, rzF: 0.0054, rzB: 0.004 },
      { p: [side * 0.032, 1.622, evalFaceZ(side * 0.032, 1.622, 0.003)], rx: 0.0046, rzF: 0.0042, rzB: 0.0032 },
      { p: [side * 0.038, 1.6125, evalFaceZ(side * 0.038, 1.6125, 0.002)], rx: 0.0028, rzF: 0.0026, rzB: 0.0022 },
    ];
    addPoly(headGroup, buildTubeAlongCurve(mWing, 7, { closedLoop: true, capTop: true, capBottom: true }), beardMat);
  }
  addPoly(headGroup, new THREE.SphereGeometry(0.0038, 6, 4), browMat, 0, 1.6375, evalFaceZ(0, 1.6375, 0.0022));

  const soulRows = [
    { y: 1.6162, hw: 0.005, ex: 0.0024 },
    { y: 1.6095, hw: 0.007, ex: 0.0036 },
    { y: 1.599, hw: 0.0096, ex: 0.0048 },
  ];
  const soulGrid: Pt3[][] = soulRows.map((sr) => [
    [-sr.hw, sr.y, evalFaceZ(-sr.hw, sr.y, sr.ex)],
    [0, sr.y, evalFaceZ(0, sr.y, sr.ex + 0.001)],
    [sr.hw, sr.y, evalFaceZ(sr.hw, sr.y, sr.ex)],
  ]);
  addPoly(headGroup, createLoftedGeo(soulGrid, { closedLoop: false }), beardMat);

  // 7. Hair: Tapered Sides + Wavy Swept-Up Quiff + Animated Funky Nape Drape (`heroHairTail`)
  const hGroup = new THREE.Group();
  hGroup.name = 'Hair_Style';
  const doubleHairMat = makeMat(0x161413, 0.84, 0.06, null, { side: THREE.DoubleSide });
  const doubleHairMid = makeMat(0x1e1b1a, 0.8, 0.07, null, { side: THREE.DoubleSide });
  const doubleHairHi = makeMat(0x262120, 0.76, 0.1, null, { side: THREE.DoubleSide });
  const doubleHairGlow = makeMat(0x2f2926, 0.72, 0.13, null, { side: THREE.DoubleSide });
  const hairShades = [doubleHairMat, doubleHairMid, doubleHairHi, doubleHairGlow];

  function evalNapeSafeZ(x: number, y: number): number {
    const neckRzB = lerpStops(y, [
      [1.512, 0.063],
      [1.552, 0.057],
      [1.59, 0.056],
      [1.622, 0.058],
      [1.665, 0.068],
    ]);
    const neckCenterZ = lerpStops(y, [
      [1.512, -0.01],
      [1.552, -0.009],
      [1.59, -0.008],
      [1.622, -0.009],
      [1.665, -0.01],
    ]);
    const nx = Math.min(0.95, Math.abs(x) / 0.064);
    return neckCenterZ - Math.sqrt(Math.max(0.08, 1 - nx * nx)) * neckRzB - 0.0055;
  }

  // Part A: Full Tapered Sides + Sideburn + Ear-Arch + Back Nape Base Shell
  const uSteps = 40;
  const vRows = 7;
  const shellGrid: Pt3[][] = [];

  for (let r = 0; r <= vRows; r++) {
    const v = r / vRows;
    const row: Pt3[] = [];
    for (let c = 0; c <= uSteps; c++) {
      const u = c / uSteps;
      const a = (0.19 - u * 1.38) * Math.PI;
      const normDistBack = Math.abs(Math.sin((u - 0.5) * Math.PI));
      const distFromBack = Math.abs(u - 0.5) * 2;

      let yBot: number;
      if (distFromBack >= 0.75) {
        yBot = 1.674;
      } else if (distFromBack >= 0.58) {
        const earPhase = (distFromBack - 0.58) / 0.17;
        yBot = 1.709 + Math.sin(earPhase * Math.PI) * 0.015;
      } else if (distFromBack >= 0.36) {
        const k = (distFromBack - 0.36) / 0.22;
        yBot = 1.616 + Math.pow(k, 1.35) * 0.093;
      } else {
        yBot = 1.592 + Math.pow(distFromBack / 0.36, 1.8) * 0.024;
      }

      const yTop = 1.792 - normDistBack * 0.022;
      const y = yBot + (yTop - yBot) * v;

      let thick: number;
      if (v === 0) {
        thick = distFromBack < 0.36 ? 0.0065 : distFromBack >= 0.75 ? 0.0018 : -0.003;
      } else if (v < 0.28) {
        thick = lerpStops(v, [
          [0, 0.002],
          [0.28, 0.0096],
        ]);
      } else {
        const backBulk = 0.011 * (1 - normDistBack * 0.28);
        thick = 0.01 + Math.sin(v * Math.PI * 0.78) * backBulk;
      }
      if (distFromBack > 0.76 && v < 0.62) {
        thick = Math.min(thick, 0.0064);
      }
      const backLayerAmp = distFromBack < 0.44 && v < 0.55 ? 0.0038 : 0.0022;
      const wave = Math.sin(u * 28 + v * 5) * backLayerAmp * Math.sin(v * Math.PI);
      const pt = evalHeadPoint(y, a, thick + wave);

      if (distFromBack < 0.46 && y < 1.648) {
        const backFactor = Math.max(0, 1 - distFromBack / 0.46);
        const safeZ =
          evalNapeSafeZ(pt[0], y) - backFactor * 0.0065 - (v < 0.22 ? (0.22 - v) * 0.022 * backFactor : 0);
        if (pt[2] > safeZ) pt[2] = safeZ;
      }
      row.push(pt);
    }
    shellGrid.push(row);
  }
  addPoly(hGroup, createLoftedGeo(shellGrid, { closedLoop: false }), doubleHairMat);

  // Part B1: Asymmetrical Swept-Up Crown Core Loft
  const crownSegs = 24;
  const crownLevels = [
    { y: 1.754, rx: 0.088, rzF: 0.09, rzB: 0.098, cz: -0.012, liftFront: 0.01, bump: 0.0018 },
    { y: 1.782, rx: 0.094, rzF: 0.1, rzB: 0.108, cz: -0.009, liftFront: 0.028, bump: 0.0046 },
    { y: 1.812, rx: 0.09, rzF: 0.102, rzB: 0.106, cz: -0.008, liftFront: 0.042, bump: 0.0062 },
    { y: 1.84, rx: 0.072, rzF: 0.084, rzB: 0.088, cz: -0.01, liftFront: 0.036, bump: 0.0054 },
    { y: 1.858, rx: 0.046, rzF: 0.054, rzB: 0.058, cz: -0.012, liftFront: 0.02, bump: 0.0032 },
  ];
  const crownRings = crownLevels.map((lv, rIdx) => {
    return makeEllipseRing(lv.y, lv.rx, lv.rzF, lv.rzB, crownSegs, 0, lv.cz, (x, py, z, _a, sa, ca) => {
      const asymBias = 1.0 + Math.max(-0.22, Math.min(0.42, -ca * 0.36));
      if (sa > 0) {
        py += lv.liftFront * Math.pow(sa, 1.25) * asymBias;
        z += 0.014 * sa * Math.min(1.0, rIdx * 0.45) * asymBias;
      } else {
        py -= 0.007 * Math.abs(sa);
      }
      if (lv.bump > 0) {
        const wave = Math.sin(ca * 8.0 + rIdx * 0.95) * lv.bump + Math.cos(sa * 6.0 + ca * 4.0) * lv.bump * 0.45;
        py += wave * 0.85;
        z += wave * 0.42;
        x += wave * 0.22 * -Math.sign(ca);
      }
      return [x, py, z];
    });
  });
  addPoly(
    hGroup,
    createLoftedGeo(crownRings, {
      closedLoop: true,
      capTop: true,
      topCenter: [-0.012, 1.878, 0.006],
      capBottom: true,
      bottomCenter: [0, 1.754, -0.012],
    }),
    doubleHairHi,
  );

  // Part B2: 14 Sculpted Fluffy Wavy Quiff Crest Locks
  const quiffLocks = [
    { x0: -0.064, z0: 0.056, x1: -0.072, z1: 0.022, y0: 1.768, y1: 1.842, arcY: 0.024, arcZ: 0.018, w: 0.032, h: 0.02, sh: 2 },
    { x0: -0.048, z0: 0.074, x1: -0.052, z1: 0.016, y0: 1.774, y1: 1.868, arcY: 0.032, arcZ: 0.026, w: 0.038, h: 0.024, sh: 3 },
    { x0: -0.024, z0: 0.084, x1: -0.018, z1: 0.01, y0: 1.776, y1: 1.882, arcY: 0.038, arcZ: 0.03, w: 0.042, h: 0.026, sh: 1 },
    { x0: 0.002, z0: 0.086, x1: 0.016, z1: 0.006, y0: 1.775, y1: 1.876, arcY: 0.035, arcZ: 0.028, w: 0.04, h: 0.024, sh: 2 },
    { x0: 0.028, z0: 0.08, x1: 0.044, z1: 0.008, y0: 1.772, y1: 1.86, arcY: 0.028, arcZ: 0.022, w: 0.036, h: 0.022, sh: 3 },
    { x0: 0.052, z0: 0.068, x1: 0.064, z1: 0.014, y0: 1.766, y1: 1.84, arcY: 0.02, arcZ: 0.016, w: 0.032, h: 0.019, sh: 0 },
    { x0: -0.058, z0: 0.028, x1: -0.054, z1: -0.058, y0: 1.816, y1: 1.832, arcY: 0.034, arcZ: 0.006, w: 0.038, h: 0.02, sh: 1 },
    { x0: -0.032, z0: 0.032, x1: -0.022, z1: -0.072, y0: 1.834, y1: 1.844, arcY: 0.042, arcZ: 0.008, w: 0.044, h: 0.024, sh: 3 },
    { x0: 0.0, z0: 0.034, x1: 0.012, z1: -0.076, y0: 1.838, y1: 1.842, arcY: 0.04, arcZ: 0.006, w: 0.044, h: 0.024, sh: 2 },
    { x0: 0.032, z0: 0.03, x1: 0.042, z1: -0.068, y0: 1.826, y1: 1.83, arcY: 0.032, arcZ: 0.004, w: 0.04, h: 0.022, sh: 0 },
    { x0: 0.058, z0: 0.022, x1: 0.062, z1: -0.052, y0: 1.808, y1: 1.814, arcY: 0.024, arcZ: 0.002, w: 0.034, h: 0.018, sh: 1 },
    { x0: -0.078, z0: 0.024, x1: -0.082, z1: -0.038, y0: 1.77, y1: 1.808, arcY: 0.022, arcZ: 0.006, w: 0.028, h: 0.018, sh: 3 },
    { x0: 0.076, z0: 0.022, x1: 0.08, z1: -0.036, y0: 1.766, y1: 1.8, arcY: 0.018, arcZ: 0.004, w: 0.026, h: 0.016, sh: 2 },
    { x0: -0.014, z0: 0.082, x1: 0.024, z1: 0.076, y0: 1.764, y1: 1.79, arcY: 0.022, arcZ: 0.022, w: 0.03, h: 0.018, sh: 3 },
  ];

  for (const ql of quiffLocks) {
    const rings: Pt3[][] = [];
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const arch = Math.sin(t * Math.PI);
      const sWaveX = Math.sin(t * Math.PI * 1.5) * 0.004;
      const cx = ql.x0 + (ql.x1 - ql.x0) * t + sWaveX;
      const cy = ql.y0 + (ql.y1 - ql.y0) * t + arch * ql.arcY;
      const cz = ql.z0 + (ql.z1 - ql.z0) * t + arch * ql.arcZ;
      const taper = 0.42 + 0.58 * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.9);
      const hw = ql.w * 0.5 * taper;
      const hh = ql.h * 0.5 * taper;

      rings.push([
        [cx - hw, cy - hh * 0.4, cz],
        [cx - hw * 0.45, cy - hh * 0.6, cz - 0.004],
        [cx + hw * 0.45, cy - hh * 0.6, cz - 0.004],
        [cx + hw, cy - hh * 0.4, cz],
        [cx + hw * 0.52, cy + hh * 0.55, cz + hh * 0.35],
        [cx, cy + hh, cz + hh * 0.65],
        [cx - hw * 0.52, cy + hh * 0.55, cz + hh * 0.35],
      ]);
    }
    addPoly(hGroup, createLoftedGeo(rings, { closedLoop: true, capTop: true, capBottom: true }), hairShades[ql.sh]);
  }

  headGroup.add(hGroup);

  // Part C: Animated Nape Hair Drape & Chunky Layered Back Locks (`heroHairTail`)
  // Placed directly inside `headPivot` in bike space at (0, 0.123, 0.068) so wind-flutter pivots naturally!
  function evalBackHairZ(x: number, y: number): number {
    const neckRzB = lerpStops(y, [
      [1.512, 0.063],
      [1.552, 0.057],
      [1.59, 0.056],
      [1.622, 0.058],
      [1.665, 0.068],
    ]);
    const neckCz = lerpStops(y, [
      [1.512, -0.01],
      [1.552, -0.009],
      [1.59, -0.008],
      [1.622, -0.009],
      [1.665, -0.01],
    ]);
    const nx = Math.min(0.95, Math.abs(x) / 0.064);
    const neckZ = neckCz - Math.sqrt(Math.max(0.08, 1 - nx * nx)) * neckRzB - 0.006;

    if (y <= 1.608) return neckZ;
    const hp = getHeadParams(y);
    const hx = Math.min(0.94, Math.abs(x) / Math.max(hp.rx, 0.01));
    const headZ = hp.cz - Math.sqrt(Math.max(0.08, 1 - hx * hx)) * hp.rzB - 0.009;
    if (y >= 1.668) return headZ;
    const blend = (y - 1.608) / (1.668 - 1.608);
    return neckZ * (1 - blend) + headZ * blend;
  }

  const hairTail = new THREE.Group();
  hairTail.name = 'heroHairTail';
  hairTail.position.set(0, 0.123, 0.068);
  headPivot.add(hairTail);

  const tailVisual = new THREE.Group();
  tailVisual.position.set(0, -1.718, -0.074);
  tailVisual.rotation.y = Math.PI;
  hairTail.add(tailVisual);

  const drapeCols = 22;
  const drapeRows = 6;
  const drapeOuter: Pt3[][] = [];
  const drapeInner: Pt3[][] = [];

  for (let r = 0; r <= drapeRows; r++) {
    const v = r / drapeRows;
    const rowO: Pt3[] = [];
    const rowI: Pt3[] = [];
    for (let c = 0; c <= drapeCols; c++) {
      const u = 1 - c / drapeCols;
      const s = (u - 0.5) * 2;
      const absS = Math.abs(s);

      const baseHem = 1.554 + Math.pow(absS, 1.85) * 0.06;
      const scallop =
        (Math.cos(s * Math.PI * 5.0) * 0.0055 + Math.cos(s * Math.PI * 3.0) * 0.0035) * (1 - absS * 0.35);
      const yBot = baseHem + scallop;
      const yTop = 1.718 - absS * 0.022;
      const y = yBot + (yTop - yBot) * v;

      const halfSpan = 0.064 + Math.sin(v * Math.PI * 0.72) * 0.012;
      const x = s * halfSpan;
      const d = 1 - v;

      const baseZ = evalBackHairZ(x, y);
      const curlKick = (0.015 + 0.009 * Math.cos(s * Math.PI * 0.6)) * Math.pow(d, 1.55);
      const strandRidge =
        (Math.sin(s * Math.PI * 4.5 + d * 1.4) * 0.0045 + Math.cos(s * Math.PI * 7.0) * 0.0022) *
        Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.85);
      const thickness = 0.005 + 0.012 * Math.sin(Math.pow(v, 0.75) * Math.PI * 0.88) * (1 - absS * 0.25);

      const zIn = baseZ - curlKick * 0.35 + (v === 1 ? 0.009 : 0);
      const zOut = zIn - thickness - curlKick * 0.65 - strandRidge;
      const xMod = x + s * 0.004 * Math.pow(d, 1.8);

      rowO.push([xMod, y, zOut]);
      rowI.push([xMod, y, zIn]);
    }
    drapeOuter.push(rowO);
    drapeInner.push(rowI);
  }

  addPoly(tailVisual, createLoftedGeo(drapeOuter, { closedLoop: false }), doubleHairMat);
  addPoly(tailVisual, createLoftedGeo(drapeInner.slice().reverse(), { closedLoop: false }), doubleHairMat);
  addPoly(tailVisual, createLoftedGeo([drapeInner[0], drapeOuter[0]], { closedLoop: false }), doubleHairHi);
  addPoly(
    tailVisual,
    createLoftedGeo([drapeOuter.map((row) => row[0]), drapeInner.map((row) => row[0])], { closedLoop: false }),
    doubleHairMat,
  );
  addPoly(
    tailVisual,
    createLoftedGeo(
      [drapeInner.map((row) => row[row.length - 1]), drapeOuter.map((row) => row[row.length - 1])],
      { closedLoop: false },
    ),
    doubleHairMat,
  );

  const chunkyLocks = [
    { x: 0.0, y0: 1.676, y1: 1.544, w0: 0.032, w1: 0.011, depth: 0.015, zKick: 0.022, sway: 0.004, curve: 0.005, sh: 2 },
    { x: -0.02, y0: 1.682, y1: 1.552, w0: 0.03, w1: 0.01, depth: 0.014, zKick: 0.02, sway: -0.009, curve: -0.004, sh: 1 },
    { x: 0.021, y0: 1.68, y1: 1.549, w0: 0.03, w1: 0.01, depth: 0.014, zKick: 0.021, sway: 0.01, curve: 0.004, sh: 0 },
    { x: -0.039, y0: 1.688, y1: 1.568, w0: 0.028, w1: 0.009, depth: 0.013, zKick: 0.017, sway: -0.014, curve: -0.005, sh: 3 },
    { x: 0.04, y0: 1.688, y1: 1.566, w0: 0.028, w1: 0.009, depth: 0.013, zKick: 0.018, sway: 0.015, curve: 0.005, sh: 2 },
    { x: -0.055, y0: 1.694, y1: 1.592, w0: 0.024, w1: 0.008, depth: 0.012, zKick: 0.014, sway: -0.015, curve: -0.004, sh: 1 },
    { x: 0.056, y0: 1.694, y1: 1.59, w0: 0.024, w1: 0.008, depth: 0.012, zKick: 0.015, sway: 0.015, curve: 0.004, sh: 1 },
    { x: -0.011, y0: 1.72, y1: 1.608, w0: 0.034, w1: 0.012, depth: 0.017, zKick: 0.026, sway: -0.007, curve: -0.006, sh: 3 },
    { x: 0.012, y0: 1.722, y1: 1.604, w0: 0.034, w1: 0.012, depth: 0.017, zKick: 0.028, sway: 0.008, curve: 0.006, sh: 2 },
    { x: -0.032, y0: 1.718, y1: 1.622, w0: 0.03, w1: 0.011, depth: 0.015, zKick: 0.022, sway: -0.012, curve: -0.005, sh: 1 },
    { x: 0.033, y0: 1.718, y1: 1.62, w0: 0.03, w1: 0.011, depth: 0.015, zKick: 0.023, sway: 0.013, curve: 0.005, sh: 3 },
    { x: -0.05, y0: 1.712, y1: 1.64, w0: 0.026, w1: 0.01, depth: 0.013, zKick: 0.017, sway: -0.012, curve: -0.003, sh: 2 },
    { x: 0.05, y0: 1.712, y1: 1.638, w0: 0.026, w1: 0.01, depth: 0.013, zKick: 0.018, sway: 0.012, curve: 0.003, sh: 0 },
  ];

  for (const lk of chunkyLocks) {
    const rings: Pt3[][] = [];
    const segs = 6;
    for (let s = 0; s <= segs; s++) {
      const p = s / segs;
      const d = 1 - p;
      const y = lk.y1 + (lk.y0 - lk.y1) * p;
      const sWave = Math.sin(p * Math.PI * 1.35) * lk.curve;
      const cx = lk.x + lk.sway * Math.pow(d, 1.35) + sWave;
      const widthFactor = p < 0.35 ? p / 0.35 : 1.0;
      const hw = (lk.w1 + (lk.w0 - lk.w1) * Math.pow(widthFactor, 0.55)) * 0.5;
      const baseZ = evalBackHairZ(cx, y) - (p === 1 ? -0.008 : 0.004 * (1 - p));
      const kickZ = lk.zKick * Math.pow(d, 1.55) + Math.sin(p * Math.PI) * 0.007;
      const thickness = lk.depth * (0.38 + 0.62 * Math.sin(Math.pow(p, 0.68) * Math.PI * 0.85));
      const zIn = baseZ - kickZ * 0.38;
      const zMid = zIn - thickness * 0.62;
      const zPeak = zIn - thickness - kickZ * 0.48;

      rings.push([
        [cx - hw, y, zIn],
        [cx - hw * 0.48, y, zIn + 0.004 * p],
        [cx + hw * 0.48, y, zIn + 0.004 * p],
        [cx + hw, y, zIn],
        [cx + hw * 0.52, y, zMid],
        [cx, y, zPeak],
        [cx - hw * 0.52, y, zMid],
      ]);
    }
    addPoly(tailVisual, createLoftedGeo(rings, { closedLoop: true, capTop: true, capBottom: true }), hairShades[lk.sh]);
  }

  // 8. Gunmetal Teardrop-Square Navigator Aviators
  const shadesGroup = new THREE.Group();
  shadesGroup.name = 'Sunglasses_Aviator';
  const shadeZ = evalFaceZ(0, 1.706) + 0.013;
  for (const side of [-1, 1] as const) {
    const lensShape = new THREE.Shape();
    lensShape.moveTo(-0.029, 0.0185);
    lensShape.lineTo(0.026, 0.017);
    lensShape.bezierCurveTo(0.033, 0.006, 0.031, -0.018, 0.01, -0.0245);
    lensShape.bezierCurveTo(-0.012, -0.0265, -0.031, -0.016, -0.029, 0.0185);

    const lensGeo = new THREE.ExtrudeGeometry(lensShape, { depth: 0.0026, bevelEnabled: false, curveSegments: 5 });
    if (side === -1) lensGeo.scale(-1, 1, 1);
    const rimGeo = new THREE.ExtrudeGeometry(lensShape, {
      depth: 0.0038,
      bevelEnabled: true,
      bevelSize: 0.0012,
      bevelThickness: 0.0008,
      bevelSegments: 1,
      curveSegments: 5,
    });
    if (side === -1) rimGeo.scale(-1, 1, 1);

    addPoly(shadesGroup, rimGeo, frameMat, side * 0.0355, 1.702, shadeZ - 0.003, 0.03, side * 0.14, 0);
    addPoly(shadesGroup, lensGeo, glassMat, side * 0.0355, 1.702, shadeZ - 0.0012, 0.03, side * 0.14, 0);

    const armPts = [
      new THREE.Vector3(side * 0.062, 1.714, shadeZ - 0.004),
      new THREE.Vector3(side * 0.084, 1.712, 0.044),
      new THREE.Vector3(side * 0.088, 1.706, -0.014),
      new THREE.Vector3(side * 0.086, 1.692, -0.036),
    ];
    addPoly(shadesGroup, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 10, 0.0018, 5, false), frameMat);
    addPoly(shadesGroup, new THREE.SphereGeometry(0.003, 5, 4), frameMat, side * 0.0105, 1.698, shadeZ - 0.004);
  }
  addPoly(shadesGroup, new THREE.BoxGeometry(0.03, 0.0024, 0.0032), frameMat, 0, 1.719, shadeZ + 0.003);
  const bridgePts = [
    new THREE.Vector3(-0.01, 1.708, shadeZ + 0.0025),
    new THREE.Vector3(0.0, 1.711, shadeZ + 0.0038),
    new THREE.Vector3(0.01, 1.708, shadeZ + 0.0025),
  ];
  addPoly(shadesGroup, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bridgePts), 6, 0.0014, 4, false), frameMat);
  headGroup.add(shadesGroup);
}

// ============================================================================
// SCULPTED ARTICULATED HAND (PALM + THUMB + 4 MULTI-KNUCKLE FINGERS + RINGS)
// ============================================================================

function buildSculptedHand(
  handG: THREE.Group,
  side: 'L' | 'R',
  mats: HeroMaterialSet,
  curledForGrip: boolean,
): void {
  // Viewer-space side: L = +1, R = -1 (with handVisual rotated PI around Y so dorsal faces outward in bike space)
  const sideV = side === 'L' ? 1 : -1;
  const handVisual = new THREE.Group();
  handVisual.rotation.y = Math.PI;
  handG.add(handVisual);

  // 1. Sculpted Palm Loft
  const palmLevels = [
    { y: -0.076, rx: 0.0155, rzF: 0.0355, rzB: 0.0335, cx: sideV * 0.001, cup: 0.0025, arch: 1.0 },
    { y: -0.056, rx: 0.018, rzF: 0.0395, rzB: 0.0365, cx: sideV * 0.001, cup: 0.0038, arch: 0.5 },
    { y: -0.032, rx: 0.0195, rzF: 0.042, rzB: 0.0355, cx: 0, cup: 0.0046, arch: 0.0 },
    { y: -0.008, rx: 0.0198, rzF: 0.036, rzB: 0.032, cx: 0, cup: 0.0022, arch: 0.0 },
    { y: 0.014, rx: 0.0192, rzF: 0.032, rzB: 0.03, cx: 0, cup: 0.0, arch: 0.0 },
  ];
  const palmRings = palmLevels.map((lv) =>
    makeEllipseRing(lv.y, lv.rx, lv.rzF, lv.rzB, 14, lv.cx, 0, (x, py, z) => {
      const isDorsal = x * sideV > 0;
      if (!isDorsal && lv.cup > 0) {
        if (z > 0.008 && py > -0.052) {
          x -= sideV * 0.0044 * Math.sin(Math.min(1, z / 0.04) * Math.PI * 0.8);
        } else {
          x += sideV * lv.cup * (1 - Math.min(1, Math.abs(z) / 0.035));
        }
      }
      if (lv.arch > 0) {
        const knuckleCurve =
          -0.004 * Math.exp(-Math.pow((z - 0.008) / 0.019, 2)) +
          (z < -0.01 ? Math.pow((-z - 0.01) / 0.025, 1.4) * 0.009 : 0);
        py += knuckleCurve * lv.arch;
        if (isDorsal) {
          x += sideV * 0.0022 * lv.arch * (0.5 + 0.5 * Math.cos((z - 0.008) * 165));
        }
      }
      return [x, py, z];
    }),
  );
  addPoly(handVisual, createLoftedGeo(palmRings, { closedLoop: true, capBottom: true, capTop: true }), mats.skin);

  // 2. Sculpted 3-Segment Tapered Thumb + Thumbnail
  const thumbCurl = curledForGrip ? 1.55 : 1.0;
  const thumbStations: TubeStation[] = [
    { p: [sideV * -0.005, -0.018, 0.024], rx: 0.0145, rzF: 0.0155, rzB: 0.0145 },
    { p: [sideV * -0.012, -0.036, 0.039], rx: 0.0126, rzF: 0.0136, rzB: 0.0126 },
    { p: [sideV * -0.018 * thumbCurl, -0.052, 0.049], rx: 0.0108, rzF: 0.0112, rzB: 0.0108 },
    { p: [sideV * -0.024 * thumbCurl, -0.066, 0.055], rx: 0.0094, rzF: 0.0098, rzB: 0.0094 },
    { p: [sideV * -0.027 * thumbCurl, -0.078, 0.056], rx: 0.0096, rzF: 0.0098, rzB: 0.0096 },
    { p: [sideV * -0.027 * thumbCurl, -0.088, 0.055], rx: 0.008, rzF: 0.0084, rzB: 0.008 },
    { p: [sideV * -0.025 * thumbCurl, -0.095, 0.053], rx: 0.0046, rzF: 0.0052, rzB: 0.0046 },
  ];
  addPoly(
    handVisual,
    buildTubeAlongCurve(thumbStations, 8, { closedLoop: true, capTop: true, capBottom: true }),
    mats.skin,
  );
  const thumbNailGeo = new THREE.SphereGeometry(0.0062, 6, 4);
  thumbNailGeo.scale(0.85, 1.15, 0.28);
  addPoly(
    handVisual,
    thumbNailGeo,
    mats.nail,
    sideV * -0.024 * thumbCurl,
    -0.089,
    0.0615,
    0.14,
    sideV * 0.42,
    0,
  );

  // 3. Four Seamless Curved Multi-Knuckle Fingers + Nails + Gold Signet Rings
  const curlMul = curledForGrip ? 1.85 : 1.0;
  const fingerSpecs = [
    { z: 0.026, rootY: -0.074, len: 0.08, r: 0.0093, splay: 0.004, curl: 0.024 * curlMul, ring: false },
    { z: 0.008, rootY: -0.079, len: 0.088, r: 0.0097, splay: 0.001, curl: 0.03 * curlMul, ring: false },
    { z: -0.01, rootY: -0.075, len: 0.081, r: 0.0091, splay: -0.003, curl: 0.034 * curlMul, ring: true },
    { z: -0.028, rootY: -0.068, len: 0.065, r: 0.0079, splay: -0.006, curl: 0.038 * curlMul, ring: sideV === -1 },
  ];

  const profile = [
    { t: -0.14, c: 0.0, s: 1.08 },
    { t: 0.02, c: 0.0, s: 1.08 },
    { t: 0.3, c: 0.14, s: 0.95 },
    { t: 0.48, c: 0.3, s: 1.02 },
    { t: 0.66, c: 0.54, s: 0.87 },
    { t: 0.79, c: 0.74, s: 0.86 },
    { t: 0.92, c: 0.92, s: 0.72 },
    { t: 1.0, c: 1.0, s: 0.38 },
  ];

  for (const f of fingerSpecs) {
    const knuckGeo = new THREE.SphereGeometry(f.r * 0.78, 6, 5);
    knuckGeo.scale(0.82, 0.9, 0.95);
    addPoly(handVisual, knuckGeo, mats.skin, sideV * 0.012, f.rootY + 0.003, f.z);

    const fStations: TubeStation[] = profile.map((pf) => {
      const py = f.rootY - Math.max(-0.012, pf.t) * f.len + pf.c * f.curl * 0.28;
      const px = sideV * (0.003 - pf.c * f.curl);
      const pz = f.z + Math.max(0, pf.t) * f.splay;
      const rad = f.r * pf.s;
      return { p: [px, py, pz], rx: rad * 0.94, rzF: rad, rzB: rad };
    });
    addPoly(
      handVisual,
      buildTubeAlongCurve(fStations, 8, { closedLoop: true, capTop: true, capBottom: true }),
      mats.skin,
    );

    const tipA = new THREE.Vector3(...fStations[5].p);
    const tipB = new THREE.Vector3(...fStations[6].p);
    const tipDir = new THREE.Vector3().subVectors(tipB, tipA).normalize();
    const tipOut = new THREE.Vector3().crossVectors(tipDir, new THREE.Vector3(0, 0, -sideV)).normalize();
    const nailPos = tipA.clone().lerp(tipB, 0.55).addScaledVector(tipOut, f.r * 0.62);
    const nailGeo = new THREE.SphereGeometry(f.r * 0.58, 6, 4);
    nailGeo.scale(0.32, 1.12, 0.84);
    const nailMesh = addPoly(handVisual, nailGeo, mats.nail, nailPos.x, nailPos.y, nailPos.z);
    nailMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tipDir);

    if (f.ring) {
      const rA = new THREE.Vector3(...fStations[1].p);
      const rB = new THREE.Vector3(...fStations[3].p);
      const rDir = new THREE.Vector3().subVectors(rB, rA).normalize();
      const rPos = rA.clone().lerp(rB, 0.52);
      const ringG = new THREE.Group();
      ringG.position.copy(rPos);
      ringG.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), rDir);
      handVisual.add(ringG);
      addPoly(ringG, new THREE.TorusGeometry(f.r * 1.04, 0.0028, 6, 12), mats.gold);
      addPoly(ringG, new THREE.BoxGeometry(0.0046, 0.0092, 0.0086), mats.gold, sideV * (f.r * 1.1), 0, 0);
    }
  }
}

// ============================================================================
// PUBLIC BUILDERS: RIDING POSE & STANDING SHOWCASE POSE
// ============================================================================

export interface HeroRiderOptions {
  isScooter: boolean;
  isBullet: boolean;
  seatY: number;
  seatZ: number;
  torsoLean: number;
  fabricNormal?: THREE.Texture;
  outfit?: OutfitId;
  standingPose?: boolean;
  gripOverride?: { x: number; y: number; z: number };
  hipXOverride?: number;
}

/**
 * Builds the complete articulated Pushpa Raj Hero rider with the new 13.9k-tri model.
 * Preserves every bone name required by `engine.ts`, `coffee.ts`, and `CharacterShowcase.tsx`.
 */
export function buildHeroRider(opts: HeroRiderOptions): THREE.Group {
  const { isScooter, isBullet, seatY, seatZ, torsoLean, outfit = 'emerald', standingPose = false } = opts;
  const outfitDef = getOutfitDef(outfit);

  const rider = new THREE.Group();
  rider.name = 'rider';

  const mats: HeroMaterialSet = {
    skin: makeMat(0xcf946a, 0.62, 0.02),
    skinShade: makeMat(0xa36a46, 0.7, 0.02),
    shirt: makeMat(0xffffff, 0.56, 0.06, getOutfitShirtTexture(outfit), {
      flatShading: outfit === 'emerald',
    }),
    sleeve: makeMat(0xffffff, 0.56, 0.06, getOutfitSleeveTexture(outfit), { side: THREE.DoubleSide }),
    collar: makeMat(
      outfit === 'emerald' ? 0xffffff : outfitDef.collarHex,
      0.52,
      0.08,
      outfit === 'emerald' ? getHeroCollarTexture() : null,
      { side: THREE.DoubleSide },
    ),
    shirtTrim: makeMat(outfit === 'emerald' ? 0x066e38 : outfitDef.collarHex, 0.56, 0.08),
    trouser: makeMat(
      outfit === 'emerald' ? 0x3b2820 : outfitDef.trousersHex,
      0.78,
      0.03,
      getHeroTrouserTexture(),
    ),
    belt: makeMat(outfit === 'leopard' ? 0x141416 : 0x2a1a12, 0.44, 0.14),
    pocketTrim: makeMat(outfit === 'leopard' ? 0x09090b : 0x2a1a12, 0.44, 0.14),
    leather: makeMat(outfit === 'emerald' ? 0x2e1b12 : outfitDef.loaferHex, 0.34, 0.18),
    sole: makeMat(0x161210, 0.86, 0.04),
    gold: makeMat(0xf5c84c, 0.24, 0.88),
    watchDial: makeMat(0x101827, 0.18, 0.52),
    nail: makeMat(0xdda88c, 0.36, 0.05),
  };

  const isFullSleeve = outfit === 'leopard';
  const fullSleeveUpperMat = makeMat(0xffffff, 0.56, 0.06, getLeopardUpperSleeveTexture(), {
    side: THREE.DoubleSide,
  });
  fullSleeveUpperMat.name = 'heroFullSleeveUpper';

  // Name materials for dynamic outfit switching via applyOutfitToObject()
  mats.skin.name = 'heroSkin';
  mats.shirt.name = 'heroShirt';
  mats.sleeve.name = 'heroSleeve';
  mats.collar.name = 'heroCollar';
  mats.shirtTrim.name = 'heroShirtTrim';
  mats.trouser.name = 'heroTrousers';
  mats.belt.name = 'heroBelt';
  mats.pocketTrim.name = 'heroPocketTrim';
  mats.leather.name = 'heroLoafer';
  mats.sole.name = 'heroSole';
  mats.gold.name = 'heroGold';
  mats.watchDial.name = 'heroWatchDial';

  // --- 1. ARTICULATED TAILORED TROUSER LEGS & HORSEBIT LOAFERS ---
  const hipX = opts.hipXOverride ?? (standingPose ? 0.104 : 0.142);
  for (const side of ['L', 'R'] as const) {
    const d = side === 'L' ? -1 : 1;
    const upper = new THREE.Group();
    upper.name = `UpperLeg_${side}`;
    upper.position.set(d * hipX, seatY, seatZ);

    // Smooth hip cap seated inside pelvis so bending leg forward never exposes gaps
    const hipCapGeo = new THREE.SphereGeometry(0.092, 10, 8);
    hipCapGeo.scale(1.0, 0.96, 1.15);
    addPoly(upper, hipCapGeo, mats.trouser, 0, 0, 0);

    // Thigh loft (y_local: +0.03 down to -0.37 around knee pivot at -0.35)
    const thighStations = [
      { y: -0.37, rx: 0.073, rzF: 0.077, rzB: 0.075, z: 0.008 },
      { y: -0.25, rx: 0.08, rzF: 0.086, rzB: 0.086, z: 0.006 },
      { y: -0.135, rx: 0.086, rzF: 0.096, rzB: 0.098, z: 0.004 },
      { y: 0.03, rx: 0.092, rzF: 0.106, rzB: 0.112, z: 0.0 },
    ];
    const thighRings = thighStations.map((st, idx) =>
      makeEllipseRing(st.y, st.rx, st.rzF, st.rzB, 12, 0, st.z, (x, py, z, _a, sa) => {
        if (sa > 0.9 && idx < 3) z += 0.008;
        if (sa < -0.9 && idx < 3) z -= 0.005;
        return [x, py, z];
      }),
    );
    const thighVisual = new THREE.Group();
    thighVisual.rotation.y = Math.PI;
    addPoly(thighVisual, createLoftedGeo(thighRings, { closedLoop: true, capTop: true, capBottom: true }), mats.trouser);
    upper.add(thighVisual);

    const lower = new THREE.Group();
    lower.name = `LowerLeg_${side}`;
    lower.position.set(0, -0.35, 0);

    // Knee cap sphere so bending shin back -1.32 rad stays completely solid
    const kneeCapGeo = new THREE.SphereGeometry(0.072, 10, 8);
    kneeCapGeo.scale(1.0, 1.0, 1.04);
    addPoly(lower, kneeCapGeo, mats.trouser, 0, 0, 0.004);

    // Calf loft (y_local: +0.015 down to -0.407 hem, Foot pivot at -0.425)
    const calfStations = [
      { y: -0.407, rx: 0.056, rzF: 0.058, rzB: 0.058, z: -0.002 },
      { y: -0.205, rx: 0.068, rzF: 0.068, rzB: 0.072, z: -0.004 },
      { y: 0.015, rx: 0.074, rzF: 0.078, rzB: 0.076, z: 0.006 },
    ];
    const calfRings = calfStations.map((st, idx) =>
      makeEllipseRing(st.y, st.rx, st.rzF, st.rzB, 12, 0, st.z, (x, py, z, _a, sa) => {
        if (sa > 0.9 && idx < 2) z += 0.008;
        if (sa < -0.9 && idx < 2) z -= 0.005;
        return [x, py, z];
      }),
    );
    const calfVisual = new THREE.Group();
    calfVisual.rotation.y = Math.PI;
    addPoly(calfVisual, createLoftedGeo(calfRings, { closedLoop: true, capTop: true, capBottom: true }), mats.trouser);
    lower.add(calfVisual);

    const foot = new THREE.Group();
    foot.name = `Foot_${side}`;
    foot.position.set(0, -0.425, 0);

    // Exposed ankle skin between trouser cuff & loafer collar
    addPoly(foot, new THREE.CylinderGeometry(0.036, 0.034, 0.062, 10), mats.skin, 0, 0.0, 0.002);

    // Glossy Espresso Horsebit Loafer resting flat at y_foot = -0.080 (ground y = 0 when standing)
    const shoeG = new THREE.Group();
    shoeG.position.set(0, -0.08, -0.044);
    shoeG.rotation.y = Math.PI - d * 0.1;
    foot.add(shoeG);

    addPoly(shoeG, new THREE.BoxGeometry(0.088, 0.018, 0.228), mats.sole, 0, 0.009, 0.01);
    addPoly(shoeG, new THREE.BoxGeometry(0.084, 0.014, 0.064), mats.sole, 0, 0.022, -0.072);

    const vampStations = [
      { p: [0, 0.04, -0.098] as Pt3, rx: 0.041, rzF: 0.042, rzB: 0.032 },
      { p: [0, 0.048, -0.032] as Pt3, rx: 0.044, rzF: 0.038, rzB: 0.03 },
      { p: [0, 0.042, 0.042] as Pt3, rx: 0.043, rzF: 0.026, rzB: 0.024 },
      { p: [0, 0.026, 0.116] as Pt3, rx: 0.034, rzF: 0.016, rzB: 0.016 },
    ];
    addPoly(
      shoeG,
      createLoftedGeo(
        vampStations.map((s) => makeEllipseRing(s.p[1], s.rx, s.rzF, s.rzB, 10, s.p[0], s.p[2])),
        { closedLoop: true, capTop: true, capBottom: true },
      ),
      mats.leather,
    );

    addPoly(shoeG, new THREE.BoxGeometry(0.08, 0.036, 0.145), mats.leather, 0, 0.034, -0.018);
    addPoly(shoeG, new THREE.BoxGeometry(0.074, 0.028, 0.084), mats.leather, 0, 0.028, 0.074, 0.16, 0, 0);

    addPoly(shoeG, new THREE.BoxGeometry(0.062, 0.008, 0.01), mats.gold, 0, 0.056, 0.028, 0.25, 0, 0);
    for (const bx of [-0.026, 0.026]) {
      addPoly(shoeG, new THREE.TorusGeometry(0.01, 0.003, 5, 8), mats.gold, bx, 0.056, 0.028, Math.PI * 0.44, 0, 0);
    }

    lower.add(foot);
    upper.add(lower);
    rider.add(upper);
  }

  // --- 2. TORSO, PELVIS, BELT, V-NECK, CHAINS, COLLAR & NECK ---
  const torso = new THREE.Group();
  torso.name = 'riderTorso';
  torso.position.set(0, seatY, seatZ);
  torso.rotation.x = torsoLean;

  const torsoVisual = new THREE.Group();
  torsoVisual.name = 'riderTorsoVisual';
  torsoVisual.position.set(0, -0.855, 0);
  torsoVisual.rotation.y = Math.PI;
  torso.add(torsoVisual);

  // Pelvis loft
  const pelvisStations: Array<[number, number, number, number]> = [
    [0.79, 0.184, 0.114, 0.12],
    [0.865, 0.194, 0.12, 0.128],
    [0.945, 0.186, 0.118, 0.122],
    [1.006, 0.178, 0.115, 0.11],
  ];
  const pelvisRings = pelvisStations.map(([y, rx, rzF, rzB]) =>
    makeEllipseRing(y, rx, rzF, rzB, 18, 0, 0, (x, py, z, _a, sa) => {
      if (y < 0.84 && sa < -0.2) z -= 0.006;
      return [x, py, z];
    }),
  );
  addPoly(torsoVisual, createLoftedGeo(pelvisRings, { closedLoop: true, capTop: true, capBottom: true }), mats.trouser);

  // Leather belt + loops + gold buckle + back welt pockets + front fly seam
  const beltRings = [makeEllipseRing(0.985, 0.183, 0.118, 0.114, 18), makeEllipseRing(1.022, 0.181, 0.116, 0.112, 18)];
  addPoly(torsoVisual, createLoftedGeo(beltRings, { closedLoop: true, capTop: true, capBottom: true }), mats.belt);

  for (const lx of [-0.145, -0.068, 0.068, 0.145]) {
    const lz = Math.sqrt(Math.max(0.01, 1 - (lx / 0.183) ** 2)) * 0.118;
    addPoly(torsoVisual, new THREE.BoxGeometry(0.012, 0.044, 0.012), mats.belt, lx, 1.004, lz + 0.002);
  }
  addPoly(torsoVisual, new THREE.BoxGeometry(0.056, 0.042, 0.012), mats.gold, 0, 1.004, 0.12);
  addPoly(torsoVisual, new THREE.BoxGeometry(0.036, 0.024, 0.014), mats.belt, 0, 1.004, 0.122);
  addPoly(torsoVisual, new THREE.BoxGeometry(0.016, 0.016, 0.016), mats.gold, 0, 1.004, 0.123);

  for (const side of [-1, 1] as const) {
    addPoly(
      torsoVisual,
      new THREE.BoxGeometry(0.072, 0.008, 0.006),
      mats.pocketTrim,
      side * 0.09,
      0.938,
      -0.116,
      0.12,
      side * 0.16,
      0,
    );
    addPoly(
      torsoVisual,
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.007, 6),
      mats.sole,
      side * 0.09,
      0.926,
      -0.117,
      Math.PI * 0.5,
      0,
      0,
    );
  }
  addPoly(torsoVisual, new THREE.BoxGeometry(0.006, 0.12, 0.006), mats.pocketTrim, 0, 0.916, 0.12, 0.04, 0, 0);

  // Anatomical shirt torso loft
  const torsoSegs = 20;
  const torsoStations: Array<[number, number, number, number, number]> = [
    [0.995, 0.172, 0.112, 0.105, 0.0],
    [1.065, 0.166, 0.114, 0.106, 0.0],
    [1.16, 0.184, 0.126, 0.112, 0.0],
    [1.268, 0.206, 0.138, 0.12, 0.012],
    [1.365, 0.22, 0.144, 0.124, 0.024],
    [1.438, 0.214, 0.122, 0.118, 0.008],
    [1.478, 0.166, 0.088, 0.1, 0.0],
    [1.504, 0.094, 0.062, 0.08, 0.0],
  ];
  const torsoRings = torsoStations.map(([y, rx, rzF, rzB, pecPush]) =>
    makeEllipseRing(y, rx, rzF, rzB, torsoSegs, 0, 0, (x, py, z, _a, sa, ca) => {
      if (pecPush > 0 && sa > 0.3) {
        const pecPeak = Math.sin(Math.min(1, Math.abs(x) / 0.14) * Math.PI);
        z += pecPush * 0.35 * pecPeak;
      }
      if (y > 1.28 && y < 1.45 && sa < -0.3) {
        z -= 0.008 * Math.sin(Math.min(1, Math.abs(x) / 0.16) * Math.PI);
      }
      if (sa > 0.85 && y < 1.22) {
        z += 0.005 * Math.abs(ca);
      }
      if (y > 1.49 && sa > 0) {
        py -= 0.012 * sa * sa;
        z -= 0.016 * sa * sa;
      }
      return [x, py, z];
    }),
  );
  addPoly(
    torsoVisual,
    createLoftedGeo(torsoRings, {
      closedLoop: true,
      capTop: true,
      topCenter: [0, 1.494, -0.012],
      capBottom: true,
      bottomCenter: [0, 0.995, 0],
    }),
    mats.shirt,
  );

  function evalTorsoFrontZ(x: number, y: number): number {
    const rows = [
      [1.268, 0.206, 0.138, 0.012],
      [1.365, 0.22, 0.144, 0.024],
      [1.438, 0.214, 0.122, 0.008],
      [1.478, 0.166, 0.088, 0.0],
      [1.504, 0.094, 0.062, 0.0],
    ];
    let r0 = rows[0];
    let r1 = rows[rows.length - 1];
    for (let i = 0; i < rows.length - 1; i++) {
      if (y >= rows[i][0] && y <= rows[i + 1][0]) {
        r0 = rows[i];
        r1 = rows[i + 1];
        break;
      }
    }
    const t = r1[0] === r0[0] ? 0 : Math.max(0, Math.min(1, (y - r0[0]) / (r1[0] - r0[0])));
    const rx = r0[1] + (r1[1] - r0[1]) * t;
    const rzF = r0[2] + (r1[2] - r0[2]) * t;
    const pecPush = r0[3] + (r1[3] - r0[3]) * t;
    const ratio = Math.min(0.95, Math.abs(x) / rx);
    const sa = Math.sqrt(1 - ratio * ratio);
    let z = sa * rzF;
    if (pecPush > 0 && sa > 0.3) {
      z += pecPush * 0.35 * Math.sin(Math.min(1, Math.abs(x) / 0.14) * Math.PI);
    }
    if (y > 1.49 && sa > 0) {
      z -= 0.016 * sa * sa;
    }
    return z;
  }

  // Open V-Neck chest skin patch
  const vNeckRows: Pt3[][] = [
    [-0.008, 0.0, 0.008].map((x) => [x, 1.334, evalTorsoFrontZ(x, 1.334) + 0.0065] as Pt3),
    [-0.03, 0.0, 0.03].map((x) => [x, 1.384, evalTorsoFrontZ(x, 1.384) + 0.0065] as Pt3),
    [-0.05, 0.0, 0.05].map((x) => [x, 1.432, evalTorsoFrontZ(x, 1.432) + (x === 0 ? 0.0052 : 0.0065)] as Pt3),
    [-0.058, 0.0, 0.058].map((x) => [x, 1.466, evalTorsoFrontZ(x, 1.466) + 0.0052] as Pt3),
    [-0.056, 0.0, 0.056].map((x) => [x, 1.49, evalTorsoFrontZ(x, 1.49) + 0.0038] as Pt3),
    [-0.054, 0.0, 0.054].map((x) => [x, 1.508, 0.042 - Math.abs(x) * 0.16] as Pt3),
  ];
  const vNeckSkinMat = makeMat(0xc48960, 0.64, 0.02, null, { side: THREE.DoubleSide });
  addPoly(torsoVisual, createLoftedGeo(vNeckRows, { closedLoop: false }), vNeckSkinMat);

  // Double gold chain necklaces + pendant
  [
    { y: 1.472, r: 0.054, drop: 0.046, thick: 0.0028 },
    { y: 1.466, r: 0.058, drop: 0.074, thick: 0.0025 },
  ].forEach((ch, idx) => {
    const pts: THREE.Vector3[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = (0.14 + t * 0.72) * Math.PI;
      const x = Math.cos(ang) * ch.r;
      const frontWeight = Math.sin(t * Math.PI);
      const y = ch.y - Math.pow(frontWeight, 1.38) * ch.drop;
      const skinZ = y < 1.49 ? evalTorsoFrontZ(x, y) + 0.0085 : 0.048 - Math.abs(x) * 0.14;
      pts.push(new THREE.Vector3(x, y, Math.max(-0.042, skinZ)));
    }
    pts.unshift(
      new THREE.Vector3(ch.r * 0.92, ch.y + 0.036, -0.022),
      new THREE.Vector3(ch.r * 1.04, ch.y + 0.018, 0.048),
    );
    pts.push(
      new THREE.Vector3(-ch.r * 1.04, ch.y + 0.018, 0.048),
      new THREE.Vector3(-ch.r * 0.92, ch.y + 0.036, -0.022),
    );
    addPoly(torsoVisual, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, ch.thick, 6, false), mats.gold);
    if (idx === 1) {
      const pendY = ch.y - ch.drop;
      const pendZ = evalTorsoFrontZ(0, pendY) + 0.0115;
      addPoly(torsoVisual, new THREE.BoxGeometry(0.011, 0.012, 0.0045), mats.gold, 0, pendY - 0.004, pendZ, 0.18, 0, 0);
    }
  });

  // Open V-neck lapel trim
  for (const side of [-1, 1] as const) {
    const edgeIdx = side === -1 ? 0 : 2;
    const trimPts = vNeckRows.map((row) => new THREE.Vector3(row[edgeIdx][0], row[edgeIdx][1], row[edgeIdx][2] + 0.0022));
    addPoly(torsoVisual, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts), 12, 0.0062, 5, false), mats.shirtTrim);
  }

  // 3D Spread Camp Collar
  const collarSteps = 24;
  const standBot: Pt3[] = [];
  const standTop: Pt3[] = [];
  const leafOuter: Pt3[] = [];
  const leafMid: Pt3[] = [];
  const leafInner: Pt3[] = [];

  for (let c = 0; c <= collarSteps; c++) {
    const t = c / collarSteps;
    const s = (t - 0.5) * 2;
    const absS = Math.abs(s);
    const ang = s * 0.78 * Math.PI;
    const sa = Math.sin(ang);
    const backC = -Math.cos(ang);
    const frontBlend = Math.max(0, backC);

    standBot.push([sa * 0.072, 1.498 - Math.pow(absS, 1.8) * 0.012, -0.01 + backC * (backC >= 0 ? 0.068 : 0.072)]);
    standTop.push([sa * 0.069, 1.54 - Math.pow(absS, 1.7) * 0.04, -0.01 + backC * (backC >= 0 ? 0.064 : 0.068)]);

    const ix = sa * 0.072;
    const iy = 1.542 - Math.pow(absS, 1.7) * 0.04;
    let iz = -0.01 + backC * (backC >= 0 ? 0.066 : 0.07);
    if (iz > 0.025) iz = Math.max(iz, evalTorsoFrontZ(ix, iy) + 0.008);
    leafInner.push([ix, iy, iz]);

    const mx = sa * 0.104;
    const my = 1.516 - Math.pow(absS, 1.45) * 0.044;
    let mz = -0.009 + backC * (backC >= 0 ? 0.088 : 0.088);
    if (frontBlend > 0.1) mz = Math.max(mz, evalTorsoFrontZ(mx, my) + 0.012);
    leafMid.push([mx, my, mz]);

    const wingDrop = Math.pow(Math.max(0, absS - 0.55) / 0.45, 1.4) * 0.024;
    const ox = sa * (0.126 + Math.max(0, absS - 0.72) * 0.016);
    const oy = 1.488 - Math.pow(absS, 1.25) * 0.028 - wingDrop;
    let oz = -0.008 + backC * (backC >= 0 ? 0.108 : 0.098);
    if (frontBlend > 0.08) oz = Math.max(oz, evalTorsoFrontZ(ox, oy) + 0.015);
    leafOuter.push([ox, oy, oz]);
  }
  addPoly(torsoVisual, createLoftedGeo([standBot, standTop], { closedLoop: false }), mats.collar);
  addPoly(torsoVisual, createLoftedGeo([leafOuter, leafMid, leafInner], { closedLoop: false }), mats.collar);

  // Anatomical Neck
  const neckStations: Array<[number, number, number, number, number]> = [
    [1.462, 0.074, 0.062, 0.068, -0.01],
    [1.512, 0.062, 0.055, 0.061, -0.01],
    [1.552, 0.054, 0.05, 0.055, -0.009],
    [1.59, 0.052, 0.048, 0.053, -0.008],
    [1.622, 0.054, 0.048, 0.05, -0.006],
    [1.665, 0.058, 0.054, 0.056, -0.006],
  ];
  const neckRings = neckStations.map(([y, rx, rzF, rzB, cz]) => makeEllipseRing(y, rx, rzF, rzB, 16, 0, cz));
  addPoly(torsoVisual, createLoftedGeo(neckRings, { closedLoop: true, capBottom: true, capTop: true }), mats.skin);

  // --- 3. HEAD, FACE, BEARD, HAIR & AVIATORS ---
  const head = new THREE.Group();
  head.name = 'riderHead';
  head.position.set(0, 0.74, 0.006);
  head.rotation.x = -torsoLean * 0.92;
  buildHeadAndFace(head, mats);
  torso.add(head);

  // --- 4. ARTICULATED SHORT SLEEVES, ARMS, ACCESSORIES & SCULPTED HANDS ---
  const gripX = opts.gripOverride?.x ?? (isScooter ? 0.275 : isBullet ? 0.34 : 0.305);
  const gripY = opts.gripOverride?.y ?? (isScooter ? 1.0 : 0.985);
  const gripZ = opts.gripOverride?.z ?? (isScooter ? -0.38 : -0.42);
  const upperLen = 0.305;
  const foreLen = 0.295;
  const palmReachOffset = 0.04;
  const downAxis = new THREE.Vector3(0, -1, 0);
  const invTorsoQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(torsoLean, 0, 0)).invert();

  for (const side of ['L', 'R'] as const) {
    const d = side === 'L' ? -1 : 1;
    const shoulderLocal = new THREE.Vector3(d * 0.205, 0.545, 0.007);

    let upperQuat: THREE.Quaternion;
    let foreLocalQuat: THREE.Quaternion;

    if (standingPose) {
      // Relaxed swagger stance matching the showcase turnaround
      upperQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, 0, d * 0.21));
      foreLocalQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.24, d * -0.1, d * -0.06));
    } else {
      const targetLocal = new THREE.Vector3(
        d * gripX - torso.position.x,
        gripY - torso.position.y,
        gripZ - torso.position.z,
      ).applyQuaternion(invTorsoQuat);

      const effForeLen = foreLen + palmReachOffset;
      const toTarget = targetLocal.clone().sub(shoulderLocal);
      const maxReach = upperLen + effForeLen - 0.012;
      const dist = Math.min(maxReach, Math.max(0.2, toTarget.length()));
      const dir = toTarget.clone().normalize();

      const pole = new THREE.Vector3(d * 0.85, -0.45, 0.28).normalize();
      const sideOrtho = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
      const cosA = THREE.MathUtils.clamp(
        (upperLen * upperLen + dist * dist - effForeLen * effForeLen) / (2 * upperLen * dist),
        -1,
        1,
      );
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      const elbowLocal = shoulderLocal
        .clone()
        .addScaledVector(dir, upperLen * cosA)
        .addScaledVector(sideOrtho, upperLen * sinA);

      const upperDir = elbowLocal.clone().sub(shoulderLocal).normalize();
      const foreDir = targetLocal.clone().sub(elbowLocal).normalize();
      upperQuat = new THREE.Quaternion().setFromUnitVectors(downAxis, upperDir);
      foreLocalQuat = upperQuat.clone().invert().multiply(new THREE.Quaternion().setFromUnitVectors(downAxis, foreDir));
    }

    const arm = new THREE.Group();
    arm.name = `riderArm${side}`;
    arm.position.copy(shoulderLocal);
    arm.quaternion.copy(upperQuat);

    // Tailored short sleeve tube tucked into sloped trapezius shoulder (emerald/crimson/cerulean)
    // flipV: true ensures v=0 is bottom cuff hem (matching all outfit sleeve textures)
    const sleeveStations: TubeStation[] = [
      { p: [0, 0.025, 0], rx: 0.064, rzF: 0.078, rzB: 0.08 },
      { p: [0, -0.012, 0], rx: 0.068, rzF: 0.078, rzB: 0.08 },
      { p: [0, -0.064, 0], rx: 0.068, rzF: 0.074, rzB: 0.076 },
      { p: [0, -0.125, 0], rx: 0.065, rzF: 0.07, rzB: 0.07 },
    ];
    const shortSleeveMesh = addPoly(
      arm,
      buildTubeAlongCurve(sleeveStations, 14, { closedLoop: true, capBottom: false, capTop: false, flipV: true }),
      mats.sleeve,
    );
    shortSleeveMesh.name = 'heroShortSleeve';
    shortSleeveMesh.visible = !isFullSleeve;

    // Upper bicep muscular tube down to elbow (hidden when wearing Golden Leopard full sleeve)
    const upperBicepStations: TubeStation[] = [
      { p: [0, -0.085, 0], rx: 0.056, rzF: 0.056, rzB: 0.056 },
      { p: [0, -0.175, 0], rx: 0.054, rzF: 0.054, rzB: 0.054 },
      { p: [0, -upperLen, 0], rx: 0.048, rzF: 0.048, rzB: 0.05 },
    ];
    const bareUpperMesh = addPoly(
      arm,
      buildTubeAlongCurve(upperBicepStations, 12, { closedLoop: true, capBottom: true, capTop: true }),
      mats.skin,
    );
    bareUpperMesh.name = 'heroBareArm';
    bareUpperMesh.visible = !isFullSleeve;

    // Full-length upper sleeve (shoulder -> elbow) for Golden Leopard outfit
    const fullUpperSleeveStations: TubeStation[] = [
      { p: [0, 0.025, 0], rx: 0.064, rzF: 0.078, rzB: 0.08 },
      { p: [0, -0.035, 0], rx: 0.068, rzF: 0.076, rzB: 0.078 },
      { p: [0, -0.155, 0], rx: 0.063, rzF: 0.066, rzB: 0.068 },
      { p: [0, -upperLen - 0.008, 0], rx: 0.056, rzF: 0.058, rzB: 0.058 },
    ];
    const fullUpperMesh = addPoly(
      arm,
      buildTubeAlongCurve(fullUpperSleeveStations, 14, { closedLoop: true, capBottom: false, capTop: false, flipV: true }),
      fullSleeveUpperMat,
    );
    fullUpperMesh.name = 'heroFullSleeve';
    fullUpperMesh.visible = isFullSleeve;

    // Articulated Elbow + Muscular Forearm + Watch/Bracelet + Sculpted Hand
    const elbow = new THREE.Group();
    elbow.position.set(0, -upperLen, 0);
    elbow.quaternion.copy(foreLocalQuat);

    const elbowCapGeo = new THREE.SphereGeometry(0.048, 10, 8);
    const bareElbowMesh = addPoly(elbow, elbowCapGeo, mats.skin);
    bareElbowMesh.name = 'heroBareArm';
    bareElbowMesh.visible = !isFullSleeve;

    // Full-sleeve elbow cap + forearm tapering down into the black-gold wrist cuff
    const fullElbowCap = addPoly(elbow, new THREE.SphereGeometry(0.056, 10, 8), fullSleeveUpperMat);
    fullElbowCap.name = 'heroFullSleeve';
    fullElbowCap.visible = isFullSleeve;

    const fullForearmStations: TubeStation[] = [
      { p: [0, 0.006, 0], rx: 0.056, rzF: 0.057, rzB: 0.057 },
      { p: [0, -foreLen * 0.36, 0], rx: 0.052, rzF: 0.052, rzB: 0.054 },
      { p: [0, -foreLen * 0.72, 0], rx: 0.045, rzF: 0.047, rzB: 0.048 },
      { p: [0, -foreLen + 0.052, 0], rx: 0.041, rzF: 0.044, rzB: 0.044 },
    ];
    const fullForearmMesh = addPoly(
      elbow,
      buildTubeAlongCurve(fullForearmStations, 14, { closedLoop: true, capBottom: true, capTop: false, flipV: true }),
      mats.sleeve,
    );
    fullForearmMesh.name = 'heroFullSleeve';
    fullForearmMesh.visible = isFullSleeve;

    const forearmStations: TubeStation[] = [
      { p: [0, 0, 0], rx: 0.048, rzF: 0.048, rzB: 0.05 },
      { p: [0, -foreLen * 0.34, 0], rx: 0.045, rzF: 0.044, rzB: 0.048 },
      { p: [0, -foreLen * 0.68, 0], rx: 0.038, rzF: 0.042, rzB: 0.043 },
      { p: [0, -foreLen + 0.025, 0], rx: 0.025, rzF: 0.032, rzB: 0.031 },
      { p: [0, -foreLen - 0.008, 0], rx: 0.021, rzF: 0.033, rzB: 0.031 },
    ];
    addPoly(
      elbow,
      buildTubeAlongCurve(forearmStations, 12, { closedLoop: true, capBottom: true, capTop: true }),
      mats.skin,
    );

    // Wrist Accessories: RIGHT = Chunky Faceted Cuban-Link Gold Bracelet; LEFT = Leather Watch
    const wristY = -foreLen + 0.032;
    if (side === 'R') {
      const bracG = new THREE.Group();
      bracG.position.set(0, wristY, 0);
      bracG.rotation.x = Math.PI * 0.5;
      elbow.add(bracG);
      const bracGeo = new THREE.TorusGeometry(0.033, 0.0072, 6, 14);
      bracGeo.scale(0.84, 1.08, 1.0);
      addPoly(bracG, bracGeo, mats.gold);
      for (let li = 0; li < 10; li++) {
        const la = (li / 10) * Math.PI * 2;
        addPoly(
          bracG,
          new THREE.BoxGeometry(0.0085, 0.0095, 0.011),
          mats.gold,
          Math.cos(la) * 0.03,
          Math.sin(la) * 0.037,
          0,
          0,
          0,
          la,
        );
      }
    } else {
      const watchG = new THREE.Group();
      watchG.position.set(0, wristY, 0);
      watchG.rotation.x = Math.PI * 0.5;
      elbow.add(watchG);
      const strapGeo = new THREE.TorusGeometry(0.032, 0.0056, 6, 14);
      strapGeo.scale(0.82, 1.08, 1.0);
      addPoly(watchG, strapGeo, mats.leather);
      addPoly(watchG, new THREE.CylinderGeometry(0.018, 0.018, 0.009, 12), mats.gold, -0.028, 0, 0, 0, 0, Math.PI * 0.5);
      addPoly(
        watchG,
        new THREE.CylinderGeometry(0.0145, 0.0145, 0.0108, 12),
        mats.watchDial,
        -0.0285,
        0,
        0,
        0,
        0,
        Math.PI * 0.5,
      );
      addPoly(watchG, new THREE.BoxGeometry(0.004, 0.004, 0.005), mats.gold, -0.028, 0.019, 0);
    }

    // Sculpted Hand (palm, thumb + nail, 4 multi-knuckle fingers + nails + gold signet rings)
    const handG = new THREE.Group();
    handG.name = `heroHand${side}`;
    handG.position.set(0, -foreLen, 0);
    if (!standingPose) {
      // Pronate hand over horizontal handlebar grip so fingers curl cleanly underneath
      handG.rotation.set(0.05, -d * 1.18, d * 0.14);
    }
    buildSculptedHand(handG, side, mats, !standingPose);
    elbow.add(handG);

    arm.add(elbow);
    torso.add(arm);
  }

  rider.add(torso);
  return rider;
}

/**
 * Builds the exact same Pushpa Raj Hero character in an upright full-body standing showcase pose
 * grounded precisely at y = 0 for the dedicated 3D Character Menu turntable.
 * Front (-Z in bike rig) is rotated to face +Z so camera at +Z sees his face straight-on!
 */
export function buildHeroStanding(outfit: OutfitId = 'emerald', fabricNormal?: THREE.Texture): THREE.Group {
  const root = new THREE.Group();
  root.name = 'heroShowcase';

  const hero = buildHeroRider({
    isScooter: false,
    isBullet: true,
    seatY: 0.855,
    seatZ: 0,
    torsoLean: 0,
    fabricNormal,
    outfit,
    standingPose: true,
  });

  // Rotate so face & open V-neck front face +Z toward turntable camera
  hero.rotation.y = Math.PI;

  for (const side of ['L', 'R'] as const) {
    const d = side === 'L' ? -1 : 1;
    const upper = hero.getObjectByName(`UpperLeg_${side}`);
    const lower = hero.getObjectByName(`LowerLeg_${side}`);
    const foot = hero.getObjectByName(`Foot_${side}`);
    if (upper) {
      upper.position.set(d * 0.104, 0.855, 0);
      upper.rotation.set(0, d * 0.02, d * 0.014);
    }
    if (lower) {
      lower.rotation.set(0, 0, -d * 0.014);
    }
    if (foot) {
      foot.rotation.set(0, 0, 0);
    }
  }

  const torso = hero.getObjectByName('riderTorso');
  if (torso) {
    torso.position.set(0, 0.855, 0);
    torso.rotation.set(0, 0, 0);
  }
  const head = hero.getObjectByName('riderHead');
  if (head) {
    head.rotation.set(0, 0, 0);
  }

  // Ground exact lowest sole vertex to y = 0
  root.add(hero);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(hero);
  if (Number.isFinite(box.min.y)) {
    hero.position.y -= box.min.y;
  }
  return root;
}
