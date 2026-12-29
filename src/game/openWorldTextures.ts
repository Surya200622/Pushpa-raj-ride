import * as THREE from 'three';
import { canvasTexture } from './models';

/** Deterministic pseudo-random generator for crisp repeatable PBR weathering */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate tangent-space normal map from a height callback (linear NoColorSpace) */
function makeNormalFromHeight(
  w: number,
  h: number,
  heightFn: (x: number, y: number) => number,
  strength = 2.4,
  repeat = true,
): THREE.CanvasTexture {
  const heights = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) heights[y * w + x] = heightFn(x, y);
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  const d = img.data;
  const at = (x: number, y: number) => heights[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1))) * strength;
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1))) * strength;
      const len = Math.hypot(dx, dy, 1.0) || 1;
      const idx = (y * w + x) * 4;
      d[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

export interface HillPbrPack {
  graniteMap: THREE.CanvasTexture;
  graniteNormal: THREE.CanvasTexture;
  stoneWallMap: THREE.CanvasTexture;
  stoneWallNormal: THREE.CanvasTexture;
  templeStripeMap: THREE.CanvasTexture;
  templeStripeNormal: THREE.CanvasTexture;
  gopuramTierMap: THREE.CanvasTexture;
  teaTerraceMap: THREE.CanvasTexture;
  teaTerraceNormal: THREE.CanvasTexture;
  ghatAsphaltMap: THREE.CanvasTexture;
  ghatAsphaltNormal: THREE.CanvasTexture;
  parapetStripeMap: THREE.CanvasTexture;
  cobblePlazaMap: THREE.CanvasTexture;
  cobblePlazaNormal: THREE.CanvasTexture;
  redBrickArchMap: THREE.CanvasTexture;
  redBrickArchNormal: THREE.CanvasTexture;
  corrugatedBlueMap: THREE.CanvasTexture;
  corrugatedTerraMap: THREE.CanvasTexture;
  corrugatedNormal: THREE.CanvasTexture;
  standingSeamRoofMap: THREE.CanvasTexture;
  stoneBridgeMap: THREE.CanvasTexture;
  waterFoamMap: THREE.CanvasTexture;
  grassSlopeMap: THREE.CanvasTexture;
  chevronRightTex: THREE.CanvasTexture;
  chevronLeftTex: THREE.CanvasTexture;
  hairpinSignTex: (num: number, total: number) => THREE.CanvasTexture;
  steepDescentTex: THREE.CanvasTexture;
  milestoneTex: (topText: string, botText: string) => THREE.CanvasTexture;
  iLoveKovaiTex: THREE.CanvasTexture;
  tamilSignTex: (line1: string, line2: string, bg: string, fg: string) => THREE.CanvasTexture;
  clockDialTex: THREE.CanvasTexture;
  lighthouseStripeTex: THREE.CanvasTexture;
}

let cached: HillPbrPack | null = null;

function wrapRepeat(t: THREE.CanvasTexture, rx = 1, ry = 1): THREE.CanvasTexture {
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}

export function getHillPbrPack(): HillPbrPack {
  if (cached) return cached;

  // 1. South Indian Warm Pink-Brown Granite (Marudhamalai Hill boulders!)
  const graniteMap = wrapRepeat(
    canvasTexture(256, 256, (g, w, h) => {
      const r = rng(1007);
      g.fillStyle = '#a47961';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        const x = r() * w;
        const y = r() * h;
        const rad = 6 + r() * 24;
        const tone = r();
        g.fillStyle = tone > 0.65 ? 'rgba(204,162,130,0.22)' : tone > 0.3 ? 'rgba(116,80,62,0.24)' : 'rgba(72,56,48,0.26)';
        g.beginPath();
        g.ellipse(x, y, rad, rad * (0.45 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
      // Subtle fracture striations
      g.strokeStyle = 'rgba(54,36,28,0.34)';
      for (let i = 0; i < 24; i++) {
        g.lineWidth = 1 + r() * 2;
        g.beginPath();
        const sy = r() * h;
        g.moveTo(0, sy);
        g.bezierCurveTo(w * 0.3, sy + (r() - 0.5) * 40, w * 0.7, sy + (r() - 0.5) * 40, w, sy + (r() - 0.5) * 18);
        g.stroke();
      }
      // Moss speckles in crevices
      for (let i = 0; i < 90; i++) {
        g.fillStyle = 'rgba(72,94,52,0.25)';
        g.beginPath();
        g.arc(r() * w, r() * h, 2 + r() * 6, 0, Math.PI * 2);
        g.fill();
      }
    }),
  );
  const graniteNormal = makeNormalFromHeight(128, 128, (x, y) => {
    const a = Math.sin(x * 0.14) * Math.cos(y * 0.11);
    const b = Math.sin((x + y) * 0.27) * 0.45;
    const c = Math.cos((x * 0.5 - y * 0.35)) * 0.2;
    return a + b + c;
  }, 2.6);

  // 2. Coursed Stone Masonry Retaining Wall (Ooty & Marudhamalai hairpins!)
  const stoneWallMap = wrapRepeat(
    canvasTexture(256, 256, (g, w, h) => {
      const r = rng(2023);
      g.fillStyle = '#5a534c'; // mortar
      g.fillRect(0, 0, w, h);
      const rows = 8;
      const rh = h / rows;
      for (let row = 0; row < rows; row++) {
        let x = row % 2 === 0 ? 0 : -18;
        while (x < w + 24) {
          const bw = 28 + Math.floor(r() * 34);
          const v = 128 + Math.floor((r() - 0.5) * 48);
          const warm = Math.floor((r() - 0.3) * 18);
          g.fillStyle = `rgb(${v + warm}, ${v}, ${v - 10})`;
          g.fillRect(x + 2, row * rh + 2, bw - 4, rh - 4);
          // subtle mossy edge on random blocks
          if (r() > 0.72) {
            g.fillStyle = 'rgba(72,96,52,0.34)';
            g.fillRect(x + 2, row * rh + 2, bw - 4, 5);
          }
          x += bw;
        }
      }
      // Rain grime streak vertically
      for (let i = 0; i < 16; i++) {
        const sx = r() * w;
        const grad = g.createLinearGradient(sx, 0, sx, h);
        grad.addColorStop(0, 'rgba(30,34,26,0.28)');
        grad.addColorStop(1, 'rgba(30,34,26,0)');
        g.fillStyle = grad;
        g.fillRect(sx, 0, 6 + r() * 14, h * (0.4 + r() * 0.5));
      }
    }),
  );
  const stoneWallNormal = makeNormalFromHeight(128, 128, (x, y) => {
    const row = Math.floor((y / 128) * 8);
    const ry = (y % 16) / 16;
    const off = (row % 2) * 14;
    const rx = ((x + off) % 28) / 28;
    const mortar = ry < 0.14 || ry > 0.88 || rx < 0.1 || rx > 0.92;
    return mortar ? 0.0 : 0.75 + Math.sin(x * 0.6 + y * 0.4) * 0.12;
  }, 3.6);

  // 3. Dravidian Red-and-White Vertical Striped Temple Prakaram Wall (Marudhamalai!)
  const templeStripeMap = wrapRepeat(
    canvasTexture(256, 256, (g, w, h) => {
      const stripes = 8;
      const sw = w / stripes;
      for (let i = 0; i < stripes; i++) {
        g.fillStyle = i % 2 === 0 ? '#9e2a25' : '#eee6d4';
        g.fillRect(i * sw, 0, sw, h);
      }
      // Subtle plaster weathering & top/bottom plinth bands
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(40,26,18,0.22)');
      gr.addColorStop(0.1, 'rgba(0,0,0,0)');
      gr.addColorStop(0.84, 'rgba(0,0,0,0)');
      gr.addColorStop(1, 'rgba(48,36,28,0.38)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      // Coping & plinth stone bands
      g.fillStyle = '#d7cbb5';
      g.fillRect(0, 0, w, 16);
      g.fillStyle = '#8b7e6b';
      g.fillRect(0, h - 24, w, 24);
    }),
  );
  const templeStripeNormal = makeNormalFromHeight(128, 128, (x, y) => {
    if (y < 8) return 0.95;
    if (y > 116) return 0.88;
    const s = Math.sin((x / 128) * Math.PI * 16);
    return 0.5 + s * 0.08 + Math.cos(y * 0.4) * 0.03;
  }, 1.8);

  // 4. Ornate Gopuram Tier Facade (sculpted Dravidian niches & deity pigments!)
  const gopuramTierMap = wrapRepeat(
    canvasTexture(512, 128, (g, w, h) => {
      const palette = ['#2d6fa3', '#d97a26', '#217d56', '#c93a32', '#e0b22d'];
      g.fillStyle = '#dfd0b4';
      g.fillRect(0, 0, w, h);
      // Base cornice band
      g.fillStyle = '#c2aa84';
      g.fillRect(0, h - 20, w, 20);
      g.fillStyle = '#f2e8d4';
      g.fillRect(0, 0, w, 14);
      const count = 8;
      const cw = w / count;
      for (let i = 0; i < count; i++) {
        const bx = i * cw;
        g.fillStyle = palette[i % palette.length];
        g.fillRect(bx + 6, 18, cw - 12, h - 42);
        // Sculpted arch niche
        g.fillStyle = '#f5e7cb';
        g.beginPath();
        g.arc(bx + cw * 0.5, 42, cw * 0.24, Math.PI, 0);
        g.lineTo(bx + cw * 0.74, h - 26);
        g.lineTo(bx + cw * 0.26, h - 26);
        g.closePath();
        g.fill();
        // Stylized figure silhouette inside niche
        g.fillStyle = i % 2 === 0 ? '#e39a2b' : '#26699e';
        g.fillRect(bx + cw * 0.41, 46, cw * 0.18, h - 74);
        g.fillStyle = '#ffd56e';
        g.beginPath();
        g.arc(bx + cw * 0.5, 40, 7, 0, Math.PI * 2);
        g.fill();
      }
    }),
  );

  // 5. Lush Nilgiri Terraced Tea Estates (iconic contour rows of emerald green bushes!)
  const teaTerraceMap = wrapRepeat(
    canvasTexture(512, 256, (g, w, h) => {
      const r = rng(3049);
      g.fillStyle = '#2d5723';
      g.fillRect(0, 0, w, h);
      const rows = 10;
      const rh = h / rows;
      for (let i = 0; i < rows; i++) {
        const y0 = i * rh;
        // Dark shadow trough between contour rows
        g.fillStyle = '#1b3816';
        g.fillRect(0, y0, w, 5);
        // Bright sunlit tea bush canopy band
        const gr = g.createLinearGradient(0, y0 + 5, 0, y0 + rh);
        gr.addColorStop(0, '#5a9b34');
        gr.addColorStop(0.48, '#457e28');
        gr.addColorStop(1, '#2b541c');
        g.fillStyle = gr;
        g.fillRect(0, y0 + 5, w, rh - 5);
        // Fine leaf tufts
        for (let j = 0; j < 70; j++) {
          const lx = r() * w;
          const ly = y0 + 6 + r() * (rh - 8);
          g.fillStyle = r() > 0.5 ? 'rgba(130,192,72,0.38)' : 'rgba(28,60,18,0.32)';
          g.beginPath();
          g.arc(lx, ly, 2.5 + r() * 4, 0, Math.PI * 2);
          g.fill();
        }
      }
    }),
  );
  const teaTerraceNormal = makeNormalFromHeight(128, 128, (x, y) => {
    const band = Math.sin((y / 128) * Math.PI * 20);
    const tuft = Math.sin(x * 0.45) * Math.cos(y * 0.7) * 0.3;
    return band * 0.7 + tuft;
  }, 3.0);

  // 6. Ghat Road Winding Asphalt (slightly weathered mountain tarmac, crisp white edges & double yellow dash)
  const ghatAsphaltMap = wrapRepeat(
    canvasTexture(512, 512, (g, w, h) => {
      const r = rng(4077);
      g.fillStyle = '#3f444a';
      g.fillRect(0, 0, w, h);
      // Darker tire tracks
      g.fillStyle = 'rgba(0,0,0,0.14)';
      g.fillRect(w * 0.16, 0, w * 0.16, h);
      g.fillRect(w * 0.68, 0, w * 0.16, h);
      for (let i = 0; i < 3600; i++) {
        g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
        g.fillRect(r() * w, r() * h, 2, 2);
      }
      // Crisp white edge lines
      g.fillStyle = '#f5f2e8';
      g.fillRect(14, 0, 10, h);
      g.fillRect(w - 24, 0, 10, h);
      // Center dashed yellow/white warning line
      g.fillStyle = '#f6c72a';
      for (let y = 16; y < h; y += 96) {
        g.fillRect(w * 0.5 - 5, y, 10, 56);
      }
    }),
  );
  const ghatAsphaltNormal = makeNormalFromHeight(128, 128, (x, y) => {
    return (Math.sin(x * 1.9 + y * 0.7) + Math.cos(x * 0.9 - y * 2.1)) * 0.25;
  }, 1.2);

  // 7. Black & Yellow Striped Concrete Ghat Parapet Blocks
  const parapetStripeMap = wrapRepeat(
    canvasTexture(256, 64, (g, w, h) => {
      g.fillStyle = '#f5c221';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1b1d1f';
      const seg = 64;
      for (let x = 0; x < w; x += seg * 2) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + seg, 0);
        g.lineTo(x + seg - 14, h);
        g.lineTo(x - 14, h);
        g.closePath();
        g.fill();
      }
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(0, h - 10, w, 10);
    }),
  );

  // 8. Heritage Concentric Cobblestone Plaza (T. Nagar / RS Puram Clock Fountain!)
  const cobblePlazaMap = wrapRepeat(
    canvasTexture(512, 512, (g, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      g.fillStyle = '#8b8a86';
      g.fillRect(0, 0, w, h);
      for (let rad = 250; rad >= 20; rad -= 24) {
        const ringAlt = Math.floor(rad / 24) % 2 === 0;
        g.fillStyle = ringAlt ? '#b9b5ab' : '#6f6e6a';
        g.beginPath();
        g.arc(cx, cy, rad, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#4e4d49';
        g.lineWidth = 2;
        g.stroke();
        const segs = Math.max(12, Math.floor(rad / 5));
        for (let k = 0; k < segs; k++) {
          const a = (k / segs) * Math.PI * 2;
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * (rad - 24), cy + Math.sin(a) * (rad - 24));
          g.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
          g.stroke();
        }
      }
    }),
    1,
    1,
  );
  const cobblePlazaNormal = makeNormalFromHeight(128, 128, (x, y) => {
    const dx = x - 64;
    const dy = y - 64;
    const dist = Math.hypot(dx, dy);
    return Math.sin(dist * 0.9) * 0.45 + Math.cos(Math.atan2(dy, dx) * 18) * 0.25;
  }, 2.4);

  // 9. Indo-Saracenic Terracotta Red Brick + White Arched Trim (Chennai Central & Town Hall!)
  const redBrickArchMap = wrapRepeat(
    canvasTexture(512, 256, (g, w, h) => {
      g.fillStyle = '#9c2d23';
      g.fillRect(0, 0, w, h);
      // Brick courses
      g.strokeStyle = 'rgba(235,216,195,0.14)';
      g.lineWidth = 1;
      for (let y = 0; y < h; y += 10) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      // Crisp white frieze bands
      g.fillStyle = '#f2ebdc';
      g.fillRect(0, 0, w, 18);
      g.fillRect(0, h * 0.44, w, 14);
      g.fillRect(0, h - 18, w, 18);
      // White arched colonnade arcade windows (8 arches)
      const cols = 8;
      const cw = w / cols;
      for (let i = 0; i < cols; i++) {
        const bx = i * cw;
        for (const [ay, ah] of [
          [28, 72],
          [140, 84],
        ]) {
          g.fillStyle = '#f2ebdc';
          g.beginPath();
          g.arc(bx + cw * 0.5, ay + 20, cw * 0.34, Math.PI, 0);
          g.lineTo(bx + cw * 0.84, ay + ah);
          g.lineTo(bx + cw * 0.16, ay + ah);
          g.closePath();
          g.fill();
          // Dark arched gallery recess
          g.fillStyle = '#241b1b';
          g.beginPath();
          g.arc(bx + cw * 0.5, ay + 22, cw * 0.25, Math.PI, 0);
          g.lineTo(bx + cw * 0.75, ay + ah);
          g.lineTo(bx + cw * 0.25, ay + ah);
          g.closePath();
          g.fill();
        }
      }
    }),
  );
  const redBrickArchNormal = makeNormalFromHeight(128, 128, (x, y) => {
    const col = (x % 16) / 16;
    const inArch = col > 0.24 && col < 0.76 && ((y > 18 && y < 52) || (y > 72 && y < 112));
    return inArch ? 0.0 : 0.8 + Math.sin(y * 1.4) * 0.08;
  }, 2.8);

  // 10. Corrugated Blue & Terracotta Roof Sheets (Ooty Bus Stand, Cottages, Stations!)
  const makeCorrugated = (base: string, dark: string, rust: string) =>
    wrapRepeat(
      canvasTexture(256, 256, (g, w, h) => {
        const r = rng(base.charCodeAt(1) * 97);
        for (let x = 0; x < w; x += 8) {
          g.fillStyle = base;
          g.fillRect(x, 0, 4, h);
          g.fillStyle = dark;
          g.fillRect(x + 4, 0, 4, h);
        }
        for (let i = 0; i < 40; i++) {
          g.fillStyle = rust;
          g.globalAlpha = 0.25;
          g.fillRect(r() * w, r() * h, 10 + r() * 24, 18 + r() * 48);
        }
        g.globalAlpha = 1;
      }),
    );
  const corrugatedBlueMap = makeCorrugated('#4f8ab8', '#33628a', '#7c4c34');
  const corrugatedTerraMap = makeCorrugated('#b8593c', '#883a24', '#5b3022');
  const corrugatedNormal = makeNormalFromHeight(64, 64, (x) => Math.sin((x / 64) * Math.PI * 16), 3.4);

  // 11. Standing-seam airport vaulted roof
  const standingSeamRoofMap = wrapRepeat(
    canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#ddd7c9';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        g.fillStyle = '#b9b2a4';
        g.fillRect(x, 0, 3, h);
        g.fillStyle = '#ece7dc';
        g.fillRect(x + 3, 0, 3, h);
      }
      g.fillStyle = 'rgba(0,0,0,0.06)';
      g.fillRect(0, 120, w, 4);
    }),
  );

  // 12. Stone arch viaduct masonry
  const stoneBridgeMap = wrapRepeat(
    canvasTexture(256, 128, (g, w, h) => {
      const r = rng(881);
      g.fillStyle = '#5c544b';
      g.fillRect(0, 0, w, h);
      for (let row = 0; row < 6; row++) {
        let x = row % 2 ? -14 : 0;
        while (x < w + 20) {
          const bw = 24 + r() * 28;
          const l = 136 + Math.floor((r() - 0.5) * 44);
          g.fillStyle = `rgb(${l + 8},${l + 2},${l - 8})`;
          g.fillRect(x + 2, row * 21 + 2, bw - 3, 18);
          x += bw;
        }
      }
    }),
  );

  // 13. Animated waterfall foam ribbon
  const waterFoamMap = wrapRepeat(
    canvasTexture(128, 256, (g, w, h) => {
      const r = rng(515);
      const gr = g.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, 'rgba(92,168,196,0.65)');
      gr.addColorStop(0.5, 'rgba(218,244,252,0.92)');
      gr.addColorStop(1, 'rgba(92,168,196,0.65)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 65; i++) {
        g.fillStyle = 'rgba(255,255,255,0.58)';
        g.fillRect(r() * w, r() * h, 4 + r() * 10, 22 + r() * 68);
      }
    }),
  );

  // 14. Rich lush forest hillside grass
  const grassSlopeMap = wrapRepeat(
    canvasTexture(256, 256, (g, w, h) => {
      const r = rng(9001);
      g.fillStyle = '#3f6a2e';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 500; i++) {
        const c = r();
        g.fillStyle = c > 0.66 ? 'rgba(98,142,58,0.28)' : c > 0.3 ? 'rgba(42,74,30,0.32)' : 'rgba(130,98,64,0.16)';
        g.beginPath();
        g.ellipse(r() * w, r() * h, 8 + r() * 20, 6 + r() * 14, r() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    }),
  );

  // 15. Chevron curve signs (yellow & black!)
  const makeChevron = (dir: 'right' | 'left') =>
    canvasTexture(128, 128, (g, w, h) => {
      g.fillStyle = '#f6c72a';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#18191b';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#18191b';
      g.beginPath();
      if (dir === 'right') {
        g.moveTo(28, 18);
        g.lineTo(66, 18);
        g.lineTo(106, 64);
        g.lineTo(66, 110);
        g.lineTo(28, 110);
        g.lineTo(68, 64);
      } else {
        g.moveTo(100, 18);
        g.lineTo(62, 18);
        g.lineTo(22, 64);
        g.lineTo(62, 110);
        g.lineTo(100, 110);
        g.lineTo(60, 64);
      }
      g.closePath();
      g.fill();
    });
  const chevronRightTex = makeChevron('right');
  const chevronLeftTex = makeChevron('left');

  const hairpinSignTex = (num: number, total: number) =>
    canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#f6f2e8';
      g.fillRect(0, 0, w, h);
      // Red triangle warning
      g.strokeStyle = '#c82424';
      g.lineWidth = 18;
      g.beginPath();
      g.moveTo(w * 0.5, 22);
      g.lineTo(w - 26, 174);
      g.lineTo(26, 174);
      g.closePath();
      g.stroke();
      // U-turn hairpin arrow
      g.strokeStyle = '#16181a';
      g.lineWidth = 14;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(w * 0.38, 152);
      g.lineTo(w * 0.38, 98);
      g.arc(w * 0.5, 98, 30, Math.PI, 0, false);
      g.lineTo(w * 0.62, 140);
      g.stroke();
      // Plate text
      g.fillStyle = '#16181a';
      g.fillRect(10, 188, w - 20, 58);
      g.fillStyle = '#f6c72a';
      g.font = '800 28px "Barlow Condensed", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`HAIRPIN BEND ${num}/${total}`, w * 0.5, 217);
    });

  const steepDescentTex = canvasTexture(256, 160, (g, w, h) => {
    g.fillStyle = '#f6c72a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#18191b';
    g.lineWidth = 8;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#18191b';
    g.textAlign = 'center';
    g.font = '900 34px "Barlow Condensed", sans-serif';
    g.fillText('STEEP DESCENT', w * 0.5, 58);
    g.font = '800 28px "Barlow Condensed", sans-serif';
    g.fillText('USE FIRST GEAR', w * 0.5, 108);
  });

  const milestoneTex = (topText: string, botText: string) =>
    canvasTexture(192, 256, (g, w, h) => {
      g.fillStyle = '#f4f0e4';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f5c221';
      g.fillRect(0, 0, w, 92);
      g.fillStyle = '#1a1b1d';
      g.textAlign = 'center';
      g.font = '900 26px "Barlow Condensed", sans-serif';
      g.fillText('NH · GHAT', w * 0.5, 54);
      g.font = '800 24px "Barlow Condensed", sans-serif';
      g.fillText(topText, w * 0.5, 148);
      g.fillText(botText, w * 0.5, 198);
    });

  const iLoveKovaiTex = canvasTexture(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = '900 84px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 6;
    g.strokeStyle = '#153a5b';
    g.strokeText('I  ♥  KOVAI', w * 0.5, h * 0.52);
    g.fillStyle = '#1e7dc8';
    g.fillText('I', w * 0.14, h * 0.52);
    g.fillStyle = '#e02424';
    g.fillText('♥', w * 0.3, h * 0.52);
    const cols = ['#16a34a', '#eab308', '#f97316', '#2563eb', '#dc2626'];
    const letters = ['K', 'O', 'V', 'A', 'I'];
    letters.forEach((ch, idx) => {
      g.fillStyle = cols[idx];
      g.fillText(ch, w * (0.46 + idx * 0.1), h * 0.52);
    });
  });

  const tamilSignTex = (line1: string, line2: string, bg: string, fg: string) =>
    canvasTexture(768, 160, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = fg;
      g.lineWidth = 6;
      g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '800 50px "Barlow Condensed", sans-serif';
      g.fillText(line1, w * 0.5, h * 0.38);
      g.font = '700 34px "Barlow Condensed", sans-serif';
      g.fillText(line2, w * 0.5, h * 0.74);
    });

  const clockDialTex = canvasTexture(256, 256, (g, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    g.fillStyle = '#f8f5ea';
    g.beginPath();
    g.arc(cx, cy, 122, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#222222';
    g.lineWidth = 10;
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      g.strokeStyle = '#181818';
      g.lineWidth = i % 3 === 0 ? 9 : 5;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86);
      g.lineTo(cx + Math.cos(a) * 108, cy + Math.sin(a) * 108);
      g.stroke();
    }
    // Hands at 10:10
    g.strokeStyle = '#111111';
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx - 46, cy - 32);
    g.stroke();
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + 68, cy - 42);
    g.stroke();
  });

  const lighthouseStripeTex = wrapRepeat(
    canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#df9a78';
      g.fillRect(0, 0, w, h);
      // Bold iconic Chennai Marina vertical red & white stripe band!
      g.fillStyle = '#c82020';
      g.fillRect(w * 0.25, 0, w * 0.25, h);
      g.fillStyle = '#f4f2ec';
      g.fillRect(w * 0.5, 0, w * 0.25, h);
      g.fillStyle = '#c82020';
      g.fillRect(w * 0.75, 0, w * 0.25, h);
      // Small horizontal dark window openings
      g.fillStyle = '#1d242a';
      for (let y = 26; y < h; y += 64) {
        g.fillRect(w * 0.34, y, 18, 22);
        g.fillRect(w * 0.59, y, 18, 22);
      }
    }),
  );

  cached = {
    graniteMap,
    graniteNormal,
    stoneWallMap,
    stoneWallNormal,
    templeStripeMap,
    templeStripeNormal,
    gopuramTierMap,
    teaTerraceMap,
    teaTerraceNormal,
    ghatAsphaltMap,
    ghatAsphaltNormal,
    parapetStripeMap,
    cobblePlazaMap,
    cobblePlazaNormal,
    redBrickArchMap,
    redBrickArchNormal,
    corrugatedBlueMap,
    corrugatedTerraMap,
    corrugatedNormal,
    standingSeamRoofMap,
    stoneBridgeMap,
    waterFoamMap,
    grassSlopeMap,
    chevronRightTex,
    chevronLeftTex,
    hairpinSignTex,
    steepDescentTex,
    milestoneTex,
    iLoveKovaiTex,
    tamilSignTex,
    clockDialTex,
    lighthouseStripeTex,
  };
  return cached;
}
