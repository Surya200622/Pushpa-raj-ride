import * as THREE from 'three';
import { PartBatch, canvasTexture, signTexture } from './models';
import { roadCenter, roadElevation, roadYaw } from './sim';

const PI = Math.PI;
const BASE = '/assets/kanpur';

export interface KanpurMaterialPack {
  ready: boolean;
  /** Route-specific worn asphalt materials (indices 0..6) using real Kanpur asphalt_worn PBR maps */
  routeRoadMats: THREE.MeshStandardMaterial[];
  /** Plain unmarked Kanpur worn asphalt (pull-in bays, shoulders, ramps, cross-streets) */
  plainRoadMat: THREE.MeshStandardMaterial;
  /** Raw monsoon-streaked concrete for flyovers, viaducts, piers, retaining walls */
  concreteRawMat: THREE.MeshStandardMaterial;
  /** Interlocking floor tile / footpath paver material */
  paverMat: THREE.MeshStandardMaterial;
  /** Warm terracotta footpath mat (Race Course heritage track & urban corners) */
  paverTerraMat: THREE.MeshStandardMaterial;
  /** Sandstone paver mat (Valankulam promenade) */
  paverSandMat: THREE.MeshStandardMaterial;
  /** Marble slab material (temple, Town Hall, Race Course Pavilion) */
  marbleMat: THREE.MeshStandardMaterial;
  /** Weathered Indian plaster walls in authentic muted tones */
  wallPlasterMats: THREE.MeshStandardMaterial[];
  /** 6 weathered Kanpur-style multi-story Indian commercial/residential building facades */
  facadeMats: THREE.MeshStandardMaterial[];
  /** Metal yellow pedestrian guardrail material (matches kanpur street.webp & ghantaghar.webp) */
  railYellowMat: THREE.MeshStandardMaterial;
  /** Dark weathered metal pole/cable/grille material */
  wireMat: THREE.LineBasicMaterial;
  poleMat: THREE.MeshStandardMaterial;
  /** Tarpaulin awning materials (classic Indian bright blue, yellow, red, orange, green) */
  tarpMats: THREE.MeshStandardMaterial[];
  /** Vertical projecting hanging blade sign materials */
  bladeSignMats: THREE.MeshLambertMaterial[];
  /** Painted wall ad / poster decals */
  wallAdMats: THREE.MeshLambertMaterial[];
  /** Road oil / litter / drain decals */
  oilDecalMat: THREE.MeshBasicMaterial;
  litterDecalMat: THREE.MeshBasicMaterial;
  /** Corrugated metal shutter door */
  shutterMat: THREE.MeshStandardMaterial;
  /** Warm lit open shop interior */
  shopInteriorMat: THREE.MeshStandardMaterial;
  /** Bold Kanpur-style painted signboard mats (Coimbatore Tamil + English) */
  shopSignMats: THREE.MeshLambertMaterial[];
  /** Black-and-yellow striped curb material */
  curbYellowBlackMat: THREE.MeshStandardMaterial;
}

let cachedPack: KanpurMaterialPack | null = null;

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadTex(
  path: string,
  opts: { srgb?: boolean; repeatX?: number; repeatY?: number; onLoad?: (img: HTMLImageElement) => void } = {},
): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(path, (loaded) => {
    if (opts.onLoad && loaded.image instanceof HTMLImageElement) {
      opts.onLoad(loaded.image);
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (opts.repeatX || opts.repeatY) tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  tex.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function drawRouteRoadOverlay(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  route: number,
  baseImg?: HTMLImageElement,
): void {
  const rnd = mulberry(900 + route * 37);
  if (baseImg) {
    // Draw authentic Kanpur worn asphalt base scaled slightly warmer/darker to match real Coimbatore tarmac
    g.drawImage(baseImg, 0, 0, w, h);
    const tint =
      route === 1
        ? 'rgba(20, 32, 42, 0.34)'
        : route === 2
        ? 'rgba(72, 74, 76, 0.28)'
        : route === 4
        ? 'rgba(64, 42, 32, 0.34)'
        : route === 5
        ? 'rgba(18, 22, 30, 0.44)'
        : route === 6
        ? 'rgba(20, 32, 28, 0.38)'
        : route === 3
        ? 'rgba(22, 26, 32, 0.34)'
        : 'rgba(30, 28, 24, 0.32)';
    g.fillStyle = tint;
    g.fillRect(0, 0, w, h);
  } else {
    g.fillStyle = route === 2 ? '#5a5c5e' : route === 4 ? '#4a3d36' : route === 5 ? '#2c3038' : '#3d3c3a';
    g.fillRect(0, 0, w, h);
  }

  // Subtle compacted rubber wheel wear bands along physics lanes
  const bands = route === 3 ? [0.18, 0.5, 0.82] : [0.16, 0.49, 0.81];
  for (const frac of bands) {
    const cx = w * frac;
    const bw = w * 0.095;
    const gr = g.createLinearGradient(cx - bw, 0, cx + bw, 0);
    gr.addColorStop(0, 'rgba(14,16,20,0)');
    gr.addColorStop(0.5, 'rgba(12,14,18,0.28)');
    gr.addColorStop(1, 'rgba(14,16,20,0)');
    g.fillStyle = gr;
    g.fillRect(cx - bw, 0, bw * 2, h);
  }

  // Route-specific realistic Indian shoulder dust / cobble / moss / expansion joints
  if (route === 0 || route === 4) {
    // Dusty ochre/laterite Indian kerbside grit
    const col = route === 4 ? '138,76,46' : '116,96,72';
    const alpha = route === 4 ? 0.58 : 0.32;
    for (const [ex, left] of [[0, true], [w - 110, false]] as const) {
      const gr = g.createLinearGradient(ex, 0, ex + 110, 0);
      gr.addColorStop(0, left ? `rgba(${col},${alpha})` : `rgba(${col},0)`);
      gr.addColorStop(1, left ? `rgba(${col},0)` : `rgba(${col},${alpha})`);
      g.fillStyle = gr;
      g.fillRect(ex, 0, 110, h);
    }
  } else if (route === 2) {
    // Concrete arterial expansion seams across road
    for (let y = 0; y < h; y += 256) {
      g.fillStyle = 'rgba(22,24,26,0.55)';
      g.fillRect(0, y, w, 5);
      g.fillStyle = 'rgba(220,224,226,0.16)';
      g.fillRect(0, y + 5, w, 2);
    }
  } else if (route === 5) {
    // Race Course terracotta brick heritage cobble edge bands
    for (const sx of [0, w - 58]) {
      g.fillStyle = '#7e3c2e';
      g.fillRect(sx, 0, 58, h);
      for (let by = 0; by < h; by += 24) {
        const off = (by / 24) % 2 === 0 ? 0 : 12;
        for (let bx = 0; bx < 58; bx += 24) {
          g.fillStyle = (bx + by) % 48 === 0 ? '#964a38' : '#733528';
          g.fillRect(sx + ((bx + off) % 42) + 2, by + 2, 19, 19);
        }
      }
    }
  } else if (route === 6) {
    // Damp moss & mist edge along Ooty Foothills ghat
    for (const [ex, left] of [[0, true], [w - 92, false]] as const) {
      const gr = g.createLinearGradient(ex, 0, ex + 92, 0);
      gr.addColorStop(0, left ? 'rgba(42,74,48,0.56)' : 'rgba(42,74,48,0)');
      gr.addColorStop(1, left ? 'rgba(42,74,48,0)' : 'rgba(42,74,48,0.56)');
      g.fillStyle = gr;
      g.fillRect(ex, 0, 92, h);
    }
  } else if (route === 1) {
    // Lakefront teal accent kerbside line
    g.fillStyle = 'rgba(42,162,138,0.78)';
    g.fillRect(0, 0, 18, h);
    g.fillRect(w - 18, 0, 18, h);
  }

  // Slight realistic painted-line wear breaks so lines feel like real Kanpur streets
  const drawWornRect = (rx: number, ry: number, rw: number, rh: number, fill: string) => {
    g.fillStyle = fill;
    g.fillRect(rx, ry, rw, rh);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = 'rgba(32,30,28,0.16)';
      g.fillRect(rx + rnd() * rw, ry + rnd() * rh, 2 + rnd() * 4, 4 + rnd() * 14);
    }
  };

  if (route === 3) {
    // Highway 3-lane NH markings aligned to physics lanes [-4.45, 0, +4.45]
    drawWornRect(18, 0, 16, h, 'rgba(244,242,234,0.9)');
    drawWornRect(w - 30, 0, 18, h, 'rgba(246,194,48,0.94)');
    for (const frac of [0.35, 0.65]) {
      for (let y = 32; y < h; y += 256) {
        drawWornRect(w * frac - 7, y, 14, 138, 'rgba(246,244,238,0.9)');
      }
    }
  } else {
    // Edge lines
    const edgeL = route === 5 ? 62 : route === 1 ? 22 : 20;
    const edgeCol =
      route === 2
        ? 'rgba(246,188,42,0.92)'
        : route === 5
        ? 'rgba(248,228,166,0.9)'
        : 'rgba(242,238,224,0.9)';
    drawWornRect(edgeL, 0, 15, h, edgeCol);
    drawWornRect(w - edgeL - 15, 0, 15, h, edgeCol);

    // Double divider strictly at u = 0.659 (physics lane separation!)
    const divX = w * 0.659;
    const divCol1 = route === 1 ? 'rgba(242,246,248,0.92)' : route === 5 ? 'rgba(248,236,204,0.92)' : 'rgba(246,194,42,0.94)';
    const divCol2 = route === 1 ? 'rgba(62,204,174,0.9)' : divCol1;
    drawWornRect(divX - 13, 0, 9, h, divCol1);
    drawWornRect(divX + 4, 0, 9, h, divCol2);

    // Dashed white lane line strictly at u = 0.355
    const dashCol = route === 6 ? 'rgba(248,250,252,0.94)' : 'rgba(242,238,226,0.9)';
    for (let y = 36; y < h; y += 256) {
      drawWornRect(w * 0.355 - 7, y, 14, 134, dashCol);
    }
  }
}

function drawKanpurFacade(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  pal: { base: string; trim: string; accent: string; windowGlow: number },
  idx: number,
  plasterImg?: HTMLImageElement,
): void {
  const rnd = mulberry(1400 + idx * 53);
  g.fillStyle = pal.base;
  g.fillRect(0, 0, w, h);

  if (plasterImg) {
    // Multiply real monsoon-streaked Kanpur plaster texture onto painted building wall!
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.72;
    g.drawImage(plasterImg, 0, 0, w, h);
    g.restore();
  } else {
    // Soft vertical grime streaks fallback while texture streams in
    for (let sx = 0; sx < w; sx += 22) {
      const grad = g.createLinearGradient(0, 0, 0, h * 0.6);
      grad.addColorStop(0, `rgba(28,24,20,${0.08 + rnd() * 0.1})`);
      grad.addColorStop(1, 'rgba(28,24,20,0)');
      g.fillStyle = grad;
      g.fillRect(sx, 0, 6 + rnd() * 12, h * 0.6);
    }
  }

  // Authentic concrete floor slab ledges + chajja sunshade shadow bands
  const floors = 4;
  const fh = h / floors;
  for (let f = 1; f < floors; f++) {
    const fy = f * fh;
    g.fillStyle = pal.trim;
    g.fillRect(0, fy - 7, w, 14);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, fy + 7, w, 9);
  }

  // Upper 3 floors: recessed barred windows, concrete balconies, steel railings, AC outdoor units
  for (let row = 0; row < 3; row++) {
    const yBase = row * fh;
    for (let col = 0; col < 4; col++) {
      const bx = col * (w / 4);
      const wx = bx + 18;
      const wy = yBase + 26;
      const ww = 90;
      const wh = 62;

      // Projecting sunshade chajja + drop shadow
      g.fillStyle = pal.trim;
      g.fillRect(wx - 8, wy - 10, ww + 16, 10);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(wx - 6, wy, ww + 12, 6);

      // Dark window recess with glass reflections or warm evening glow
      g.fillStyle = '#1d2730';
      g.fillRect(wx, wy + 4, ww, wh);
      if (rnd() < pal.windowGlow) {
        g.fillStyle = '#ffdf9a';
        g.fillRect(wx + 8, wy + 12, 34, wh - 16);
        g.fillStyle = '#e8b86a';
        g.fillRect(wx + 48, wy + 12, 34, wh - 16);
      } else {
        g.fillStyle = 'rgba(130,170,198,0.16)';
        g.fillRect(wx + 6, wy + 8, 36, wh - 14);
      }

      // Authentic white/silver Indian steel window grille bars
      g.strokeStyle = '#d4d8da';
      g.lineWidth = 2.5;
      for (let gx = wx + 18; gx < wx + ww - 8; gx += 18) {
        g.beginPath();
        g.moveTo(gx, wy + 4);
        g.lineTo(gx, wy + wh + 4);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(wx, wy + wh * 0.52);
      g.lineTo(wx + ww, wy + wh * 0.52);
      g.stroke();

      // Balcony railing on alternate bays
      if ((col + row) % 2 === 1 && row < 2) {
        g.fillStyle = pal.accent;
        g.fillRect(wx - 10, wy + wh + 6, ww + 20, 26);
        g.fillStyle = '#d4dadb';
        for (let rx = wx - 4; rx < wx + ww + 6; rx += 12) {
          g.fillRect(rx, wy + wh + 10, 3, 18);
        }
      }

      // Split AC outdoor unit with dark fan grille
      if (rnd() > 0.52) {
        g.fillStyle = '#dce0de';
        g.fillRect(wx + ww + 4, wy + 24, 24, 20);
        g.fillStyle = '#2d3338';
        g.beginPath();
        g.arc(wx + ww + 14, wy + 34, 6.5, 0, PI * 2);
        g.fill();
      }
    }
  }

  // Ground floor: painted shop pillars + realistic metal shutters & lit warm interior bay
  const gy = 3 * fh;
  for (let col = 0; col < 3; col++) {
    const sx = 14 + col * 166;
    g.fillStyle = pal.accent;
    g.fillRect(sx - 12, gy, 12, fh);
    if (col === 1 && idx % 2 === 0) {
      // Open lit shop doorway
      g.fillStyle = '#f2cc7c';
      g.fillRect(sx, gy + 8, 144, fh - 8);
      g.fillStyle = '#6c4928';
      g.fillRect(sx + 8, gy + 66, 128, fh - 66);
      g.fillStyle = '#ffffff';
      g.fillRect(sx + 18, gy + 14, 108, 7);
    } else {
      // Corrugated steel roller shutter
      g.fillStyle = col === 0 ? '#5c666e' : '#3e5e6c';
      g.fillRect(sx, gy + 8, 144, fh - 8);
      for (let ry = gy + 14; ry < h; ry += 10) {
        g.fillStyle = ry % 20 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.22)';
        g.fillRect(sx, ry, 144, 4);
      }
    }
  }
}

function makeBladeSignMat(label: string, bg: string, fg: string): THREE.MeshLambertMaterial {
  const tex = canvasTexture(128, 384, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = fg;
    g.lineWidth = 6;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.font = '800 32px "Barlow Condensed", sans-serif';
    const chars = label.toUpperCase().split('');
    const step = Math.min(34, (h - 40) / Math.max(1, chars.length));
    const startY = (h - step * chars.length) * 0.5 + step * 0.72;
    chars.forEach((ch, i) => g.fillText(ch, w * 0.5, startY + i * step));
  });
  return new THREE.MeshLambertMaterial({
    map: tex,
    emissive: new THREE.Color(bg),
    emissiveIntensity: 0.28,
  });
}

function makeWallAdMat(title: string, sub: string, bg: string, fg: string, accent: string): THREE.MeshLambertMaterial {
  const tex = canvasTexture(256, 160, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = accent;
    g.fillRect(0, 0, w, 24);
    g.strokeStyle = fg;
    g.lineWidth = 4;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.font = '800 38px "Barlow Condensed", sans-serif';
    g.fillText(title, w * 0.5, 86);
    g.fillStyle = accent;
    g.font = '700 22px "Barlow Condensed", sans-serif';
    g.fillText(sub, w * 0.5, 128);
  });
  return new THREE.MeshLambertMaterial({ map: tex });
}

export function getKanpurPack(): KanpurMaterialPack {
  if (cachedPack) return cachedPack;

  // Shared real Kanpur normal maps (no-color-space linear)
  const asphaltNormal = loadTex(`${BASE}/asphalt_worn_normal.jpg`);
  const concreteNormal = loadTex(`${BASE}/concrete_raw_normal.jpg`);
  const concreteOrm = loadTex(`${BASE}/concrete_raw_orm.jpg`);
  const floorNormal = loadTex(`${BASE}/floor_tile_normal.jpg`);
  const floorOrm = loadTex(`${BASE}/floor_tile_orm.jpg`);
  const marbleNormal = loadTex(`${BASE}/marble_normal.jpg`);
  const marbleOrm = loadTex(`${BASE}/marble_orm.jpg`);
  const plasterNormal = loadTex(`${BASE}/plaster_normal.jpg`);
  const plasterOrm = loadTex(`${BASE}/plaster_orm.jpg`);

  // Route-specific road canvases composited with real Kanpur asphalt_worn_albedo.jpg once loaded!
  const routeRoadCanvases: Array<{ canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; mat: THREE.MeshStandardMaterial }> = [];
  for (let r = 0; r < 7; r++) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const g = canvas.getContext('2d')!;
    drawRouteRoadOverlay(g, 512, 512, r);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      normalMap: asphaltNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: r === 5 ? 0.72 : r === 6 ? 0.76 : 0.84,
      metalness: 0.05,
    });
    routeRoadCanvases.push({ canvas, tex, mat });
  }

  const plainRoadTex = loadTex(`${BASE}/asphalt_worn_albedo.jpg`, {
    srgb: true,
    onLoad: (img) => {
      routeRoadCanvases.forEach(({ canvas, tex }, r) => {
        const g = canvas.getContext('2d')!;
        drawRouteRoadOverlay(g, canvas.width, canvas.height, r, img);
        tex.needsUpdate = true;
      });
    },
  });
  const plainRoadMat = new THREE.MeshStandardMaterial({
    map: plainRoadTex,
    normalMap: asphaltNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.86,
    metalness: 0.04,
    color: 0xc2bcb2,
  });

  const concreteRawMat = new THREE.MeshStandardMaterial({
    map: loadTex(`${BASE}/concrete_raw_albedo.jpg`, { srgb: true }),
    normalMap: concreteNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: concreteOrm,
    roughness: 0.92,
    metalness: 0.03,
  });

  const floorAlbedo = loadTex(`${BASE}/floor_tile_albedo.jpg`, { srgb: true, repeatX: 2, repeatY: 2 });
  const paverMat = new THREE.MeshStandardMaterial({
    map: floorAlbedo,
    normalMap: floorNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: floorOrm,
    color: 0xd4b6a4, // warm dusty terracotta paver tint matching kanpur street.webp!
    roughness: 0.88,
    metalness: 0.02,
  });
  const paverTerraMat = new THREE.MeshStandardMaterial({
    map: floorAlbedo,
    normalMap: floorNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: floorOrm,
    color: 0xb97462,
    roughness: 0.84,
    metalness: 0.02,
  });
  const paverSandMat = new THREE.MeshStandardMaterial({
    map: floorAlbedo,
    normalMap: floorNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: floorOrm,
    color: 0xddd1b8,
    roughness: 0.86,
    metalness: 0.02,
  });

  const marbleMat = new THREE.MeshStandardMaterial({
    map: loadTex(`${BASE}/marble_albedo.jpg`, { srgb: true }),
    normalMap: marbleNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: marbleOrm,
    roughness: 0.42,
    metalness: 0.06,
  });

  // Authentic weathered Indian plaster building palettes (exact vibe of kanpur street.webp & ghantaghar.webp!)
  const facadePalettes = [
    { base: '#d9caa4', trim: '#b4a27d', accent: '#1e5b48', windowGlow: 0.35 }, // warm ochre
    { base: '#e2dac6', trim: '#bab19d', accent: '#8e2d22', windowGlow: 0.3 },  // dusty cream
    { base: '#c9a68c', trim: '#a17e64', accent: '#3d3028', windowGlow: 0.25 }, // weathered terracotta
    { base: '#b9c6cb', trim: '#92a2a8', accent: '#1e4a6b', windowGlow: 0.38 }, // faded slate blue
    { base: '#d1cdb8', trim: '#a6a18b', accent: '#5a432e', windowGlow: 0.32 }, // aged sandstone
    { base: '#c6bea0', trim: '#9b9374', accent: '#9a2822', windowGlow: 0.4 },  // Ghantaghar muted gold
  ];

  const facadeCanvases: Array<{ canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; mat: THREE.MeshStandardMaterial }> = [];
  facadePalettes.forEach((pal, idx) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    drawKanpurFacade(canvas.getContext('2d')!, 512, 512, pal, idx);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      normalMap: plasterNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: plasterOrm,
      roughness: 0.88,
      metalness: 0.03,
    });
    facadeCanvases.push({ canvas, tex, mat });
  });

  const plasterAlbedo = loadTex(`${BASE}/plaster_albedo.jpg`, {
    srgb: true,
    onLoad: (img) => {
      facadeCanvases.forEach(({ canvas, tex }, idx) => {
        drawKanpurFacade(canvas.getContext('2d')!, canvas.width, canvas.height, facadePalettes[idx], idx, img);
        tex.needsUpdate = true;
      });
    },
  });

  const wallPlasterMats = [0xdfd2ba, 0xd4b698, 0xc4b8a6, 0xd4c694, 0xbec8ca].map(
    (col) =>
      new THREE.MeshStandardMaterial({
        map: plasterAlbedo,
        normalMap: plasterNormal,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughnessMap: plasterOrm,
        color: col,
        roughness: 0.9,
        metalness: 0.02,
      }),
  );

  // Corrugated steel shutter & warm open shop interior
  const shutterTex = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#7b8792';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      g.fillStyle = '#9aa7b2';
      g.fillRect(0, y, w, 3);
      g.fillStyle = '#535c64';
      g.fillRect(0, y + 5, w, 3);
    }
    g.fillStyle = '#b42c24';
    g.fillRect(0, h - 22, w, 9);
    g.fillStyle = '#252a2e';
    g.fillRect(18, h - 9, 12, 7);
    g.fillRect(w - 30, h - 9, 12, 7);
  });
  const shopIntTex = canvasTexture(256, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#fff2ca');
    gr.addColorStop(1, '#d9b578');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.fillRect(18, 4, w - 36, 7);
    const cols = ['#e03131', '#f59f00', '#2f9e44', '#1971c2', '#e8590c', '#c2255c', '#f8f9fa'];
    for (let row = 0; row < 4; row++) {
      const sy = 20 + row * 24;
      g.fillStyle = '#4e3b2b';
      g.fillRect(4, sy + 18, w - 8, 4);
      let x = 8;
      while (x < w - 12) {
        const bw = 9 + ((x * 7 + row * 11) % 9);
        const bh = 10 + ((x * 3 + row * 5) % 6);
        g.fillStyle = cols[(x + row * 3) % cols.length];
        g.fillRect(x, sy + 18 - bh, bw, bh);
        x += bw + 3;
      }
    }
  });

  // Bold Kanpur-style painted Indian signboards (Coimbatore Tamil + English!)
  const shopSignSpecs: Array<[string, string, string]> = [
    ['சாயா · சமோசா | CHAI · SAMOSA', '#f2bd1d', '#1d160c'],
    ['கணபதி பேக்கரி | BAKERY & SWEETS', '#b82520', '#fff29c'],
    ['ஆர்.எஸ்.புரம் மெடிக்கல்ஸ் | MEDICALS', '#146b3e', '#ffffff'],
    ['மொபைல் சென்டர் | MOBILE HUB', '#1d4f9c', '#ffe999'],
    ['கிராஸ் கட் பழம் | FRUITS & JUICE', '#d9531e', '#fff8dc'],
    ['லக்ஷ்மி சில்க்ஸ் | SILK HOUSE', '#9c1c4e', '#ffe07a'],
    ['கோவை ஹார்ட்வேர் | HARDWARE', '#212529', '#f6c927'],
    ['டீ & பன் | TEA STALL', '#0f5c44', '#ffe473'],
  ];
  const shopSignMats = shopSignSpecs.map(([label, bg, fg]) => {
    const tex = signTexture(label, bg, fg);
    return new THREE.MeshLambertMaterial({
      map: tex,
      emissive: new THREE.Color(bg),
      emissiveIntensity: 0.18,
    });
  });

  // Vertical hanging blade signs (classic kanpur street.webp detail!)
  const bladeSignMats = [
    makeBladeSignMat('BEAUTY', '#d96ba8', '#ffffff'),
    makeBladeSignMat('LODGE', '#d92828', '#ffe46b'),
    makeBladeSignMat('MEDICAL', '#127344', '#ffffff'),
    makeBladeSignMat('MOBILE', '#1d4f9c', '#ffe473'),
    makeBladeSignMat('BAKERY', '#f0a818', '#1d160c'),
    makeBladeSignMat('SWEETS', '#b82520', '#ffffff'),
  ];

  // Authentic parody wall ads & posters
  const wallAdMats = [
    makeWallAdMat('KOVAI CEMENT', 'STRONG LIKE MARUDHAMALAI', '#f2be1a', '#24180c', '#b82420'),
    makeWallAdMat('NILGIRI CHAI', 'FRESH ESTATE LEAF', '#145a3e', '#ffffff', '#f5c036'),
    makeWallAdMat('SWACHH KOVAI', 'KEEP ROADS CLEAN', '#15548a', '#ffffff', '#52e2c8'),
    makeWallAdMat('RS COLA', 'CHILLED · ₹15', '#b01c28', '#ffffff', '#ffe066'),
  ];

  // Subtle oil stain & roadside litter decals
  const oilDecalTex = canvasTexture(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 10, 64, 64, 54);
    gr.addColorStop(0, 'rgba(18,16,14,0.62)');
    gr.addColorStop(0.55, 'rgba(24,22,18,0.34)');
    gr.addColorStop(1, 'rgba(24,22,18,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(64, 64, 52, 34, 0.3, 0, PI * 2);
    g.fill();
  });
  const litterDecalTex = canvasTexture(128, 128, (g) => {
    const rnd = mulberry(777);
    g.clearRect(0, 0, 128, 128);
    const cols = ['#e8e4d8', '#f2bd34', '#2874b8', '#d94832', '#9c8668'];
    for (let i = 0; i < 6; i++) {
      g.save();
      g.translate(22 + rnd() * 84, 22 + rnd() * 84);
      g.rotate(rnd() * PI);
      g.fillStyle = cols[i % cols.length];
      g.fillRect(-7, -5, 14, 10);
      g.restore();
    }
  });

  // Curb black-and-yellow striped material
  const curbTex = canvasTexture(64, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 64) {
      const yellow = (y / 64) % 2 === 0;
      g.fillStyle = yellow ? '#f5be18' : '#16191e';
      g.fillRect(0, y, w, 64);
      g.fillStyle = yellow ? 'rgba(255,248,196,0.34)' : 'rgba(255,255,255,0.08)';
      g.fillRect(0, y, w, 7);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(0, y + 60, w, 4);
    }
  });
  curbTex.wrapS = THREE.RepeatWrapping;
  curbTex.wrapT = THREE.RepeatWrapping;

  cachedPack = {
    ready: true,
    routeRoadMats: routeRoadCanvases.map((r) => r.mat),
    plainRoadMat,
    concreteRawMat,
    paverMat,
    paverTerraMat,
    paverSandMat,
    marbleMat,
    wallPlasterMats,
    facadeMats: facadeCanvases.map((f) => f.mat),
    railYellowMat: new THREE.MeshStandardMaterial({ color: 0xe6b41e, roughness: 0.45, metalness: 0.48 }),
    poleMat: new THREE.MeshStandardMaterial({ color: 0x7a7e80, roughness: 0.9, metalness: 0.08 }),
    wireMat: new THREE.LineBasicMaterial({ color: 0x1e2024, transparent: true, opacity: 0.8 }),
    tarpMats: [
      new THREE.MeshStandardMaterial({ color: 0x1b62b8, roughness: 0.72, side: THREE.DoubleSide }), // classic blue tarp
      new THREE.MeshStandardMaterial({ color: 0xe8b41a, roughness: 0.72, side: THREE.DoubleSide }), // bright yellow tarp
      new THREE.MeshStandardMaterial({ color: 0xc22e24, roughness: 0.75, side: THREE.DoubleSide }), // red tarp
      new THREE.MeshStandardMaterial({ color: 0xd9621a, roughness: 0.75, side: THREE.DoubleSide }), // orange tarp
      new THREE.MeshStandardMaterial({ color: 0x146e48, roughness: 0.75, side: THREE.DoubleSide }), // green tarp
    ],
    bladeSignMats,
    wallAdMats,
    oilDecalMat: new THREE.MeshBasicMaterial({ map: oilDecalTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    litterDecalMat: new THREE.MeshBasicMaterial({ map: litterDecalTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    shutterMat: new THREE.MeshStandardMaterial({ map: shutterTex, roughness: 0.56, metalness: 0.48 }),
    shopInteriorMat: new THREE.MeshStandardMaterial({
      map: shopIntTex,
      emissive: new THREE.Color(0xffdfa8),
      emissiveMap: shopIntTex,
      emissiveIntensity: 0.45,
      roughness: 0.72,
    }),
    shopSignMats,
    curbYellowBlackMat: new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.82, metalness: 0.05 }),
  };
  return cachedPack;
}

/** Authentic Kanpur-style yellow metal pedestrian guard railing riding on top of a black-and-yellow striped median curb */
export function addKanpurMedianRailing(
  g: THREE.Group,
  startS: number,
  offsetAt: (s: number) => number,
  yBase: number,
  route: number,
): void {
  const K = getKanpurPack();
  const rb = new PartBatch();
  const step = 3.0;
  for (let s = startS + 0.5; s < startS + 23.5; s += step) {
    const cx0 = roadCenter(s) + offsetAt(s);
    const y0 = roadElevation(s, route) + yBase;
    const z0 = -s;
    rb.box(K.railYellowMat, cx0, y0 + 0.42, z0, 0.06, 0.84, 0.06);
    if (s + step <= startS + 24.1) {
      const s1 = s + step;
      const cx1 = roadCenter(s1) + offsetAt(s1);
      const y1 = roadElevation(s1, route) + yBase;
      const z1 = -s1;
      const mx = (cx0 + cx1) * 0.5;
      const my = (y0 + y1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const len = Math.hypot(cx1 - cx0, z1 - z0);
      const yaw = Math.atan2(cx1 - cx0, z1 - z0);
      rb.box(K.railYellowMat, mx, my + 0.76, mz, 0.05, 0.05, len, 0, yaw);
      rb.box(K.railYellowMat, mx, my + 0.42, mz, 0.04, 0.04, len, 0, yaw);
      rb.box(K.poleMat, mx, my + 0.59, mz, 0.03, 0.3, 0.03);
      // Mid vertical bars
      for (const frac of [0.25, 0.5, 0.75]) {
        const bx = cx0 + (cx1 - cx0) * frac;
        const by = y0 + (y1 - y0) * frac;
        const bz = z0 + (z1 - z0) * frac;
        rb.box(K.poleMat, bx, by + 0.46, bz, 0.025, 0.62, 0.025);
      }
    }
  }
  g.add(rb.bake(false, false));
}

/** Authentic Kanpur-style concrete electricity poles with crossbars & sagging overhead utility cables! */
export function addKanpurUtilityPolesAndWires(
  g: THREE.Group,
  startS: number,
  lEdgeAt: (s: number) => number,
  rEdgeAt: (s: number) => number,
  route: number,
  includeLeft: boolean,
  includeRight: boolean,
  crossStreet = false,
): void {
  const K = getKanpurPack();
  const s0 = startS + 1.2;
  const s1 = startS + 25.2;
  const pb = new PartBatch();

  const drawSagWire = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      p.y -= Math.sin(t * PI) * sag;
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    g.add(new THREE.Line(geo, K.wireMat));
  };

  const placePoleAndSpan = (side: -1 | 1) => {
    const off0 = side < 0 ? -(lEdgeAt(s0) + 1.65) : rEdgeAt(s0) + 1.65;
    const off1 = side < 0 ? -(lEdgeAt(s1) + 1.65) : rEdgeAt(s1) + 1.65;
    const p0x = roadCenter(s0) + off0;
    const p0y = roadElevation(s0, route) + 0.16;
    const p1x = roadCenter(s1) + off1;
    const p1y = roadElevation(s1, route) + 0.16;
    const yaw = roadYaw(s0);

    // Tapered Indian concrete utility pole + horizontal steel crossbar + insulators
    pb.box(K.poleMat, p0x, p0y + 4.1, -s0, 0.22, 8.2, 0.22, 0, yaw);
    pb.box(K.poleMat, p0x, p0y + 7.45, -s0, 1.45, 0.12, 0.12, 0, yaw);
    pb.box(K.poleMat, p0x, p0y + 6.75, -s0, 1.15, 0.1, 0.1, 0, yaw);

    // 3 sagging parallel longitudinal wires linking to next chunk pole
    for (const wx of [-0.55, 0, 0.55]) {
      drawSagWire(
        new THREE.Vector3(p0x + wx, p0y + 7.48, -s0),
        new THREE.Vector3(p1x + wx, p1y + 7.48, -s1),
        0.58 + Math.abs(wx) * 0.25,
      );
    }
    // Lower messy telecom wire bundle
    drawSagWire(
      new THREE.Vector3(p0x - side * 0.35, p0y + 6.78, -s0),
      new THREE.Vector3(p1x - side * 0.35, p1y + 6.78, -s1),
      0.88,
    );
  };

  if (includeLeft) placePoleAndSpan(-1);
  if (includeRight) placePoleAndSpan(1);

  if (crossStreet && includeLeft && includeRight) {
    const lx = roadCenter(s0) - (lEdgeAt(s0) + 1.65);
    const rx = roadCenter(s0) + rEdgeAt(s0) + 1.65;
    const y = roadElevation(s0, route) + 7.55;
    drawSagWire(new THREE.Vector3(lx, y, -s0), new THREE.Vector3(rx, y, -s0), 0.72);
    drawSagWire(new THREE.Vector3(lx, y - 0.52, -s0), new THREE.Vector3(rx, y - 0.52, -s0), 0.96);
  }
  g.add(pb.bake(false, false));
}

/**
 * Authentic Kanpur-style multi-shop Indian street block:
 * real plaster PBR multi-story facades, corrugated shutters, bright open interiors,
 * bold high-contrast Tamil+English signboards, slanted tarpaulin awnings on poles,
 * vertical hanging blade signs, wall poster ads, parapet & rooftop water tank.
 */
export function buildKanpurShopRow(
  lg: THREE.Group,
  lb: PartBatch,
  edgeOffset: number,
  side: number,
  id: number,
  route: number,
  withBladeSigns = true,
): void {
  const K = getKanpurPack();
  const face = side > 0 ? -1 : 1;
  const bW = 6.4;
  const h = 7.4 + ((id * 13 + (side > 0 ? 5 : 2)) % 3) * 3.1;
  const x = side * (edgeOffset + 4.85 + bW * 0.5);
  const frontX = x + face * (bW * 0.5 + 0.04);

  // Main weathered Kanpur plaster multi-story block
  const fMat = K.facadeMats[(id + route + (side > 0 ? 1 : 0)) % K.facadeMats.length];
  const bldg = new THREE.Mesh(new THREE.BoxGeometry(bW, h, 21.6), fMat);
  bldg.position.set(x, h * 0.5, 0);
  bldg.receiveShadow = true;
  lg.add(bldg);

  // Concrete parapet rim, upper balconies & rooftop black Sintex tank
  lb.box(0xdcd3be, x, h + 0.3, 0, bW + 0.32, 0.58, 21.9);
  if ((id + side) % 2 === 0) {
    lb.cyl(0x1f2428, x + side * 0.7, h + 1.35, -4.8, 0.76, 1.45, 0, 0, 0, 0.76, 10);
  }
  // Upper-floor concrete balcony ledge & thin steel railing
  lb.box(0xcfc6b2, frontX + face * 0.42, 4.95, 0, 0.88, 0.16, 19.8);
  lb.box(0x282d32, frontX + face * 0.8, 5.48, 0, 0.05, 0.86, 19.8);

  // 3 ground-floor shops: bold Kanpur signage, shutters/open interiors & blue/yellow/red tarpaulin awnings on poles!
  for (let i = 0; i < 3; i++) {
    const sz = -6.8 + i * 6.8;
    const isOpen = (id + i + (side > 0 ? 1 : 0)) % 3 !== 0;
    const bayMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 2.75),
      isOpen ? K.shopInteriorMat : K.shutterMat,
    );
    bayMesh.position.set(frontX + face * 0.04, 1.54, sz);
    bayMesh.rotation.y = side > 0 ? -PI / 2 : PI / 2;
    lg.add(bayMesh);

    // Classic slanted tarpaulin awning supported by 2 thin steel poles
    const tarpMat = K.tarpMats[(id + i + route + (side > 0 ? 2 : 0)) % K.tarpMats.length];
    const aw = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 6.1), tarpMat);
    aw.position.set(frontX + face * 0.88, 2.95, sz);
    aw.rotation.z = side * 0.28;
    lg.add(aw);
    lb.cyl(K.poleMat, frontX + face * 1.66, 1.38, sz - 2.65, 0.032, 2.7);
    lb.cyl(K.poleMat, frontX + face * 1.66, 1.38, sz + 2.65, 0.032, 2.7);

    // Bold high-contrast hand-painted Indian signboard directly above awning
    const signMat = K.shopSignMats[(id * 3 + i + route * 2 + (side > 0 ? 1 : 0)) % K.shopSignMats.length];
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 1.08), signMat);
    sign.position.set(frontX + face * 0.08, 3.74, sz);
    sign.rotation.y = side > 0 ? -PI / 2 : PI / 2;
    lg.add(sign);

    // Wall ad / poster pasted on shop divider pillar
    if (i < 2 && (id + i) % 2 === 0) {
      const ad = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 0.72),
        K.wallAdMats[(id + i) % K.wallAdMats.length],
      );
      ad.position.set(frontX + face * 0.05, 1.25, sz + 3.4);
      ad.rotation.y = side > 0 ? -PI / 2 : PI / 2;
      lg.add(ad);
    }
  }

  // Iconic vertical projecting hanging blade signs jutting over footpath (just like kanpur street.webp!)
  if (withBladeSigns && id % 2 === 0) {
    const bladeMat = K.bladeSignMats[(id + route + (side > 0 ? 2 : 0)) % K.bladeSignMats.length];
    const bz = side > 0 ? -2.8 : 2.8;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.35, 0.12), bladeMat);
    blade.position.set(frontX + face * 0.92, 5.85, bz);
    lg.add(blade);
    lb.box(0x282d32, frontX + face * 0.35, 6.45, bz, 0.7, 0.06, 0.06);
    lb.box(0x282d32, frontX + face * 0.35, 5.25, bz, 0.7, 0.06, 0.06);
  }
}

/** Subtle Kanpur-style road edge oil stain & scattered litter decals */
export function addKanpurRoadDecals(
  g: THREE.Group,
  startS: number,
  cx: number,
  ey: number,
  pitch: number,
  yaw: number,
  id: number,
): void {
  const K = getKanpurPack();
  if (id % 2 === 0) {
    const xOff = (id % 4 === 0 ? -3.2 : 2.4);
    const oil = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.2), K.oilDecalMat);
    oil.rotation.order = 'YXZ';
    oil.rotation.y = yaw;
    oil.rotation.x = -PI / 2 + pitch;
    oil.position.set(cx + xOff, ey + 0.018, -(startS + 8 + (id % 5)));
    g.add(oil);
  }
  if (id % 3 === 1) {
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.5), K.litterDecalMat);
    lit.rotation.order = 'YXZ';
    lit.rotation.y = yaw + 0.4;
    lit.rotation.x = -PI / 2 + pitch;
    lit.position.set(cx - 5.2, ey + 0.019, -(startS + 14));
    g.add(lit);
  }
}
