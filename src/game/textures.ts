import * as THREE from 'three';

let maxAniso = 4;
export function setTextureAnisotropy(val: number): void {
  maxAniso = Math.max(1, val);
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat = false,
  isColor = true,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = maxAniso;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

// Deterministic pseudo-random for crisp repeatable weathering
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

// Procedural tangent-space normal map from a height callback (linear NoColorSpace)
function heightToNormalTex(
  w: number,
  h: number,
  heightFn: (x: number, y: number) => number,
  strength = 2.2,
  repeat = true,
): THREE.CanvasTexture {
  const heights = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      heights[y * w + x] = heightFn(x, y);
    }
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
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz) || 1;
      const idx = (y * w + x) * 4;
      d[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.NoColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

export interface TexturePack {
  asphaltCity: THREE.CanvasTexture;
  asphaltHighway: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  sidewalkNormal: THREE.CanvasTexture;
  facadeNormal: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  fabricRoughness: THREE.CanvasTexture;
  sidewalkTile: THREE.CanvasTexture;
  curbPaint: THREE.CanvasTexture;
  routeRoads: THREE.CanvasTexture[];
  routeCurbs: THREE.CanvasTexture[];
  routeSidewalks: THREE.CanvasTexture[];
  konguSoil: THREE.CanvasTexture;
  waterLake: THREE.CanvasTexture;
  autoSide: THREE.CanvasTexture;
  autoFront: THREE.CanvasTexture;
  autoBack: THREE.CanvasTexture;
  tnstcSide: THREE.CanvasTexture;
  tnstcFront: THREE.CanvasTexture;
  setcSide: THREE.CanvasTexture;
  setcFront: THREE.CanvasTexture;
  lorrySide: THREE.CanvasTexture;
  lorryRear: THREE.CanvasTexture;
  lorryFront: THREE.CanvasTexture;
  carSide: (paintHex: string, isTaxi?: boolean) => THREE.CanvasTexture;
  carFront: (paintHex: string, isTaxi?: boolean) => THREE.CanvasTexture;
  carRear: (paintHex: string, isTaxi?: boolean) => THREE.CanvasTexture;
  wheelRim: THREE.CanvasTexture;
  shutterDoor: THREE.CanvasTexture;
  facadeStyles: THREE.CanvasTexture[];
  millBrick: THREE.CanvasTexture;
  glassTower: THREE.CanvasTexture;
  concretePier: THREE.CanvasTexture;
  coffeeMenu: THREE.CanvasTexture;
  awningStripe: (c1: string, c2: string) => THREE.CanvasTexture;
  shopAtlases: THREE.CanvasTexture[];
  neonShopAtlas: THREE.CanvasTexture;
  neonMallFacade: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  asphaltPlain: THREE.CanvasTexture;
  palmBark: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  palmFrondTex: THREE.CanvasTexture;
  leafClusterTex: THREE.CanvasTexture;
  gulmoharClusterTex: THREE.CanvasTexture;
  barricadeTex: THREE.CanvasTexture;
  speedSignTex: THREE.CanvasTexture;
}

const STOREFRONTS: string[][] = [
  [
    'கணபதி பேக்கரி|Ganapathy Bakery',
    'அன்னபூர்ணா டிபன்|Annapoorna Tiffin',
    'ஆர்.எஸ்.புரம் மெடிக்கல்ஸ்|RS Puram Medicals',
    'சுல்தான் காபி|Sultan Filter Coffee',
    'லக்ஷ்மி சில்க்ஸ்|Lakshmi Silks',
    'டவுன் ஹால் ஜுவல்லரி|Town Hall Jewellery',
    'காந்திபுரம் ஸ்டோர்ஸ்|Gandhipuram Stores',
    'ஸ்ரீ முருகன் பூக்கடை|Sri Murugan Flowers',
    'கோவை ஸ்வீட்ஸ்|Kovai Sweets',
    'பா.நா.பாளையம் டெய்லர்ஸ்|P.N. Palayam Tailors',
    'கிராஸ் கட் ஆப்டிக்ஸ்|Cross Cut Optics',
    'ரேஸ் கோர்ஸ் ஜூஸ்|Race Course Juice',
  ],
  [
    'வாலாங்குளம் டீ|Valankulam Tea',
    'உக்கடம் ஃபிஷ் மார்க்கெட்|Ukkadam Market',
    'படகு இல்லம் கஃபே|Boathouse Cafe',
    'இளநீர் கடை|Tender Coconut',
    'சுண்டக்கமுத்தூர் மெடிக்கல்|Sundakkamuthur Med',
    'லேக் வியூ பேக்கரி|Lake View Bakery',
    'கோவை குல்ஃபி|Kovai Kulfi',
    'திருச்சி ரோடு பூக்கடை|Trichy Rd Florist',
    'கருப்பாயி மெஸ்|Karuppayi Mess',
    'கல்லூரி புத்தக நிலையம்|College Books',
    'சிங்காநல்லூர் ஸ்டோர்ஸ்|Singanallur Stores',
    'மலைக் காற்று கஃபே|Breeze Cafe',
  ],
  [
    'பீளமேடு மோட்டார்ஸ்|Peelamedu Motors',
    'லக்ஷ்மி மில்ஸ் டெக்ஸ்டைல்ஸ்|Lakshmi Mills',
    'ஹோப்ஸ் காலேஜ் டீ|Hopes College Tea',
    'சித்ரா டயர் ஹவுஸ்|SITRA Tyre House',
    'அவிநாசி ஹார்ட்வேர்|Avinashi Hardware',
    'கோவை பம்ப்ஸ்|Kovai Pumps',
    'ஃபன் மால் ஸ்நாக்ஸ்|Fun Mall Snacks',
    'டைடல் எலக்ட்ரிக்கல்ஸ்|TIDEL Electric',
    'நீலாம்பூர் ஸ்டீல்|Neelambur Steel',
    'பி.எஸ்.ஜி பேக்கரி|PSG Bakery',
    'தென்றல் மெடிக்கல்ஸ்|Thendral Medicals',
    'கோவை டெலிகாம்|Kovai Telecom',
  ],
];

let cachedPack: TexturePack | null = null;

export function getTexturePack(): TexturePack {
  if (cachedPack) return cachedPack;

  // 1. City Asphalt (smooth dark charcoal tarmac, subtle wheel tracks, crisp markings & double yellow divider)
  const asphaltCity = makeCanvasTex(512, 512, (g, w, h) => {
    const rnd = mulberry(101);
    g.fillStyle = '#272b30';
    g.fillRect(0, 0, w, h);

    // Subtle darker compacted tire wear bands along lanes
    for (const [cx, bw] of [
      [w * 0.16, 48],
      [w * 0.46, 54],
      [w * 0.8, 52],
    ]) {
      const gr = g.createLinearGradient(cx - bw, 0, cx + bw, 0);
      gr.addColorStop(0, 'rgba(18,20,24,0)');
      gr.addColorStop(0.5, 'rgba(14,16,20,0.36)');
      gr.addColorStop(1, 'rgba(18,20,24,0)');
      g.fillStyle = gr;
      g.fillRect(cx - bw, 0, bw * 2, h);
    }

    // Soft dusty red-grey Coimbatore kerbside shoulder blend
    for (const ex of [0, w - 36]) {
      const gr = g.createLinearGradient(ex, 0, ex + 36, 0);
      gr.addColorStop(0, ex === 0 ? 'rgba(98,84,68,0.28)' : 'rgba(98,84,68,0)');
      gr.addColorStop(1, ex === 0 ? 'rgba(98,84,68,0)' : 'rgba(98,84,68,0.28)');
      g.fillStyle = gr;
      g.fillRect(ex, 0, 36, h);
    }

    // Soft low-contrast aggregate grain (avoids shimmering pebble static on grazing sun)
    for (let i = 0; i < 6500; i++) {
      const v = 34 + Math.floor(rnd() * 14);
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }

    // Subtle sealed tar repair patches
    g.fillStyle = 'rgba(20,23,27,0.32)';
    g.fillRect(88, 178, 72, 48);
    g.fillRect(322, 44, 58, 84);
    g.strokeStyle = 'rgba(16,18,21,0.32)';
    g.lineWidth = 1.25;
    g.beginPath();
    g.moveTo(142, 0);
    g.lineTo(154, 72);
    g.lineTo(146, 130);
    g.stroke();

    // Crisp white edge lines
    g.fillStyle = 'rgba(242,238,224,0.92)';
    g.fillRect(10, 0, 9, h);
    g.fillRect(w - 19, 0, 9, h);

    // Double yellow median divider aligned to physics lanes (between lane 1 at +0.06 & oncoming lane 2 at +3.05 => u = 0.659)
    g.fillStyle = 'rgba(245,192,46,0.95)';
    g.fillRect(w * 0.659 - 7.5, 0, 5.5, h);
    g.fillRect(w * 0.659 + 2, 0, 5.5, h);

    // Crisp dashed white lane line (between lane 0 at -2.88 & lane 1 at +0.06 => u = 0.355)
    g.fillStyle = 'rgba(244,241,232,0.9)';
    for (let y = 20; y < h; y += 128) {
      g.fillRect(w * 0.355 - 4, y, 8, 70);
    }
  }, true);

  // Route 1: Valankulam Lakefront smooth slate-blue boulevard tarmac with teal/ivory edge stripes
  const asphaltLake = makeCanvasTex(512, 512, (g, w, h) => {
    const rnd = mulberry(111);
    g.fillStyle = '#25313d';
    g.fillRect(0, 0, w, h);
    for (const [cx, bw] of [[w * 0.16, 46], [w * 0.46, 52], [w * 0.8, 48]]) {
      const gr = g.createLinearGradient(cx - bw, 0, cx + bw, 0);
      gr.addColorStop(0, 'rgba(18,26,34,0)');
      gr.addColorStop(0.5, 'rgba(16,24,32,0.34)');
      gr.addColorStop(1, 'rgba(18,26,34,0)');
      g.fillStyle = gr;
      g.fillRect(cx - bw, 0, bw * 2, h);
    }
    for (let i = 0; i < 4200; i++) {
      const v = 34 + Math.floor(rnd() * 14);
      g.fillStyle = `rgba(${v},${v + 8},${v + 16},0.3)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
    // Crisp lakefront teal/emerald accent border inside white edge line
    g.fillStyle = 'rgba(42,162,138,0.85)';
    g.fillRect(0, 0, 12, h);
    g.fillRect(w - 12, 0, 12, h);
    g.fillStyle = 'rgba(244,248,250,0.92)';
    g.fillRect(14, 0, 8, h);
    g.fillRect(w - 22, 0, 8, h);
    // Double center ivory + teal divider (u = 0.659)
    g.fillStyle = 'rgba(242,246,248,0.94)';
    g.fillRect(w * 0.659 - 6.5, 0, 5, h);
    g.fillStyle = 'rgba(66,204,174,0.92)';
    g.fillRect(w * 0.659 + 1.5, 0, 5, h);
    // Clean dashed lane line (u = 0.355)
    g.fillStyle = 'rgba(232,242,246,0.9)';
    for (let y = 18; y < h; y += 128) g.fillRect(w * 0.355 - 3.5, y, 7, 68);
  }, true);

  // Route 2: Textile Corridor brushed grey reinforced concrete arterial with slab expansion joints
  const asphaltConcrete = makeCanvasTex(512, 512, (g, w, h) => {
    const rnd = mulberry(122);
    g.fillStyle = '#52565a';
    g.fillRect(0, 0, w, h);
    // Subtle concrete bay tonal variation
    for (let y = 0; y < h; y += 128) {
      g.fillStyle = (y / 128) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
      g.fillRect(0, y, w, 128);
      // Horizontal expansion seam filled with dark bitumen
      g.fillStyle = 'rgba(26,28,30,0.72)';
      g.fillRect(0, y, w, 4);
      g.fillStyle = 'rgba(220,224,226,0.16)';
      g.fillRect(0, y + 4, w, 2);
    }
    // Longitudinal center slab joint
    g.fillStyle = 'rgba(26,28,30,0.52)';
    g.fillRect(w * 0.5 - 2, 0, 4, h);
    // Brushed grain
    for (let i = 0; i < 4500; i++) {
      const v = 76 + Math.floor(rnd() * 22);
      g.fillStyle = `rgba(${v},${v + 1},${v + 2},0.24)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 4);
    }
    // Dark rubber tire tracks
    for (const [cx, bw] of [[w * 0.16, 42], [w * 0.48, 46], [w * 0.81, 44]]) {
      const gr = g.createLinearGradient(cx - bw, 0, cx + bw, 0);
      gr.addColorStop(0, 'rgba(30,32,34,0)');
      gr.addColorStop(0.5, 'rgba(24,26,28,0.22)');
      gr.addColorStop(1, 'rgba(30,32,34,0)');
      g.fillStyle = gr;
      g.fillRect(cx - bw, 0, bw * 2, h);
    }
    // High-contrast industrial yellow double edge & divider
    g.fillStyle = 'rgba(248,184,38,0.95)';
    g.fillRect(8, 0, 10, h);
    g.fillRect(w - 18, 0, 10, h);
    g.fillRect(w * 0.659 - 8, 0, 6, h);
    g.fillRect(w * 0.659 + 2, 0, 6, h);
    // Bold amber dashed lane divider (u = 0.355)
    g.fillStyle = 'rgba(255,244,210,0.94)';
    for (let y = 16; y < h; y += 128) g.fillRect(w * 0.355 - 4.5, y, 9, 76);
  }, true);

  // Route 4: Marudhamalai Ghat warm red-dust mountain chipseal road
  const asphaltGhat = makeCanvasTex(512, 512, (g, w, h) => {
    const rnd = mulberry(144);
    g.fillStyle = '#3b3430';
    g.fillRect(0, 0, w, h);
    // Heavy Kongu red-laterite dusty shoulders blending inward
    for (const [ex, left] of [[0, true], [w - 78, false]] as const) {
      const gr = g.createLinearGradient(ex, 0, ex + 78, 0);
      gr.addColorStop(0, left ? 'rgba(138,76,48,0.68)' : 'rgba(138,76,48,0)');
      gr.addColorStop(0.55, left ? 'rgba(116,66,44,0.34)' : 'rgba(116,66,44,0.34)');
      gr.addColorStop(1, left ? 'rgba(138,76,48,0)' : 'rgba(138,76,48,0.68)');
      g.fillStyle = gr;
      g.fillRect(ex, 0, 78, h);
    }
    // Coarse ghat chipseal grit
    for (let i = 0; i < 6200; i++) {
      const v = 46 + Math.floor(rnd() * 24);
      g.fillStyle = rnd() > 0.72
        ? `rgba(${v + 28},${v + 8},${v - 4},0.28)`
        : `rgba(${v},${v - 2},${v - 4},0.32)`;
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    // White edge lines with mountain warning dashed yellow ticks
    g.fillStyle = 'rgba(244,236,220,0.88)';
    g.fillRect(14, 0, 8, h);
    g.fillRect(w - 22, 0, 8, h);
    // Bold double solid yellow no-overtaking ghat divider (u = 0.659)
    g.fillStyle = 'rgba(250,192,36,0.96)';
    g.fillRect(w * 0.659 - 8, 0, 6.5, h);
    g.fillRect(w * 0.659 + 1.5, 0, 6.5, h);
    // Short cautionary dashed ochre line (u = 0.355)
    g.fillStyle = 'rgba(242,226,188,0.86)';
    for (let y = 16; y < h; y += 96) g.fillRect(w * 0.355 - 3.5, y, 7, 50);
  }, true);

  // Route 5: Race Course Heritage Boulevard — satin tarmac framed with terracotta brick edging!
  const asphaltHeritage = makeCanvasTex(512, 512, (g, w, h) => {
    const rnd = mulberry(155);
    g.fillStyle = '#22262b';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3600; i++) {
      const v = 30 + Math.floor(rnd() * 14);
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},0.3)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
    // Terracotta heritage cobblestone shoulder strips on both edges
    for (const sx of [0, w - 34]) {
      g.fillStyle = '#7e3c2e';
      g.fillRect(sx, 0, 34, h);
      for (let by = 0; by < h; by += 16) {
        const off = (by / 16) % 2 === 0 ? 0 : 8;
        for (let bx = 0; bx < 34; bx += 16) {
          g.fillStyle = (bx + by) % 32 === 0 ? '#964a38' : '#733528';
          g.fillRect(sx + ((bx + off) % 28) + 1, by + 1, 13, 13);
        }
      }
    }
    // Warm golden-ivory heritage border lines
    g.fillStyle = 'rgba(248,226,162,0.92)';
    g.fillRect(36, 0, 7, h);
    g.fillRect(w - 43, 0, 7, h);
    // Double heritage cream center divider (u = 0.659)
    g.fillStyle = 'rgba(248,236,204,0.94)';
    g.fillRect(w * 0.659 - 6, 0, 4.5, h);
    g.fillRect(w * 0.659 + 1.5, 0, 4.5, h);
    // Elegant slim dashed ivory lane line (u = 0.355)
    g.fillStyle = 'rgba(244,234,206,0.88)';
    for (let y = 24; y < h; y += 128) g.fillRect(w * 0.355 - 3, y, 6, 62);
  }, true);

  // Route 6: Ooty Foothills damp slate-moss mountain highway road
  const asphaltFoothills = makeCanvasTex(512, 512, (g, w, h) => {
    const rnd = mulberry(166);
    g.fillStyle = '#242b30';
    g.fillRect(0, 0, w, h);
    // Subtle dark-green Nilgiri moss & mist damp edge blend
    for (const [ex, left] of [[0, true], [w - 54, false]] as const) {
      const gr = g.createLinearGradient(ex, 0, ex + 54, 0);
      gr.addColorStop(0, left ? 'rgba(42,74,48,0.62)' : 'rgba(42,74,48,0)');
      gr.addColorStop(1, left ? 'rgba(42,74,48,0)' : 'rgba(42,74,48,0.62)');
      g.fillStyle = gr;
      g.fillRect(ex, 0, 54, h);
    }
    for (let i = 0; i < 4800; i++) {
      const v = 32 + Math.floor(rnd() * 18);
      g.fillStyle = `rgba(${v},${v + 5},${v + 8},0.3)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
    // Bright fog-safe double white mountain edge lines
    g.fillStyle = 'rgba(248,250,252,0.95)';
    g.fillRect(10, 0, 10, h);
    g.fillRect(w - 20, 0, 10, h);
    // High-visibility amber-yellow hill center line (u = 0.659)
    g.fillStyle = 'rgba(255,204,52,0.96)';
    g.fillRect(w * 0.659 - 4, 0, 8, h);
    // Crisp white dashes (u = 0.355)
    g.fillStyle = 'rgba(246,248,250,0.92)';
    for (let y = 18; y < h; y += 112) g.fillRect(w * 0.355 - 3.5, y, 7, 58);
  }, true);

  // 2. Highway Asphalt (Avinashi Road multi-lane clean NH texture)
  const asphaltHighway = makeCanvasTex(512, 512, (g, w, h) => {
    const rnd = mulberry(202);
    g.fillStyle = '#23282d';
    g.fillRect(0, 0, w, h);
    for (const [cx, bw] of [
      [w * 0.18, 44],
      [w * 0.5, 48],
      [w * 0.82, 44],
    ]) {
      const gr = g.createLinearGradient(cx - bw, 0, cx + bw, 0);
      gr.addColorStop(0, 'rgba(14,16,20,0)');
      gr.addColorStop(0.5, 'rgba(12,14,18,0.34)');
      gr.addColorStop(1, 'rgba(14,16,20,0)');
      g.fillStyle = gr;
      g.fillRect(cx - bw, 0, bw * 2, h);
    }
    for (let i = 0; i < 6000; i++) {
      const v = 30 + Math.floor(rnd() * 14);
      g.fillStyle = `rgba(${v},${v + 2},${v + 4},0.32)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
    // Three-lane highway dashes aligned to physics lanes [-3.32, 0, +3.32] inside [-5.6, +5.6]
    g.fillStyle = 'rgba(245,192,46,0.95)';
    g.fillRect(w - 15, 0, 9, h);
    g.fillStyle = 'rgba(244,242,236,0.92)';
    g.fillRect(8, 0, 8, h);
    for (const frac of [0.35, 0.65]) {
      for (let y = 16; y < h; y += 128) {
        g.fillRect(w * frac - 4, y, 8, 70);
      }
    }
  }, true);

  // 2b. Unmarked plain dark asphalt for pull-in coffee/petrol bays, highway shoulders & exit ramps
  const asphaltPlain = makeCanvasTex(256, 256, (g, w, h) => {
    const rnd = mulberry(244);
    g.fillStyle = '#24282e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {
      const v = 32 + Math.floor(rnd() * 12);
      g.fillStyle = `rgba(${v},${v + 2},${v + 4},0.32)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
  }, true);

  // 3. Asphalt bump map (linear)
  const asphaltBump = makeCanvasTex(
    256,
    256,
    (g, w, h) => {
      const rnd = mulberry(303);
      g.fillStyle = '#808080';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 12000; i++) {
        const v = 70 + Math.floor(rnd() * 120);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(rnd() * w, rnd() * h, 2, 2);
      }
    },
    true,
    false,
  );

  // 3b. Procedural Asphalt Normal Map (smoothed rolling wear + gentle micro-grain, no static shimmer)
  const asphaltNormal = (() => {
    const rnd = mulberry(309);
    const raw = new Float32Array(128 * 128);
    for (let i = 0; i < raw.length; i++) raw[i] = rnd();
    const smooth = new Float32Array(128 * 128);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            sum += raw[((y + dy + 128) % 128) * 128 + ((x + dx + 128) % 128)];
          }
        }
        smooth[y * 128 + x] = sum / 9;
      }
    }
    return heightToNormalTex(
      128,
      128,
      (x, y) => {
        const base = smooth[y * 128 + x] * 0.28;
        const coarse = Math.sin(x * 0.2) * Math.cos(y * 0.16) * 0.08;
        const rut = Math.exp(-Math.pow((x - 24) / 16, 2)) * -0.18 + Math.exp(-Math.pow((x - 98) / 16, 2)) * -0.18;
        return base + coarse + rut;
      },
      0.7,
      true,
    );
  })();

  // 3c. Procedural Asphalt Roughness Map (linear: smooth wheel ruts & tar patches vs matte dry shoulders)
  const asphaltRoughness = makeCanvasTex(
    256,
    256,
    (g, w, h) => {
      const rnd = mulberry(317);
      // Base matte-satin tarmac roughness (~0.80)
      g.fillStyle = '#cbcbcb';
      g.fillRect(0, 0, w, h);
      // Smoother compacted tire wear ruts
      for (const [cx, bw] of [
        [w * 0.18, 30],
        [w * 0.5, 34],
        [w * 0.82, 30],
      ]) {
        const gr = g.createLinearGradient(cx - bw, 0, cx + bw, 0);
        gr.addColorStop(0, 'rgba(130,130,130,0)');
        gr.addColorStop(0.5, 'rgba(110,110,110,0.48)');
        gr.addColorStop(1, 'rgba(130,130,130,0)');
        g.fillStyle = gr;
        g.fillRect(cx - bw, 0, bw * 2, h);
      }
      // Smoother tar repair patches
      g.fillStyle = 'rgba(105,105,105,0.45)';
      g.fillRect(46, 90, 44, 30);
      g.fillRect(160, 22, 34, 48);
      // Subtle low-contrast variation
      for (let i = 0; i < 2400; i++) {
        const v = 192 + Math.floor(rnd() * 34);
        g.fillStyle = `rgba(${v},${v},${v},0.3)`;
        g.fillRect(rnd() * w, rnd() * h, 2, 2);
      }
    },
    true,
    false,
  );

  // 3d. Interlocking paver block Normal Map (linear, 1:1 repeat matches ribbon vDiv)
  const sidewalkNormal = heightToNormalTex(
    128,
    128,
    (x, y) => {
      const row = Math.floor(y / 16);
      const bx = (x + (row % 2) * 8) % 16;
      const by = y % 16;
      const bevel = Math.min(bx, 15 - bx, by, 15 - by);
      return bevel < 1.5 ? 0.25 : 0.78 + Math.sin(x * 0.4 + y * 0.35) * 0.02;
    },
    1.25,
    true,
  );
  sidewalkNormal.repeat.set(1, 1);

  // 3e. Stucco facade & recessed plaster Normal Map (linear)
  const facadeNormal = (() => {
    const rnd = mulberry(331);
    const n = new Float32Array(128 * 128);
    for (let i = 0; i < n.length; i++) n[i] = rnd();
    return heightToNormalTex(
      128,
      128,
      (x, y) => {
        const band = y % 32 < 2 ? -0.25 : 0;
        const win = x % 32 > 7 && x % 32 < 25 && y % 32 > 7 && y % 32 < 24 ? -0.35 : 0;
        return n[y * 128 + x] * 0.28 + band + win;
      },
      1.8,
      true,
    );
  })();

  // 3f. Lakshmi Mills Brick Normal Map (linear)
  const brickNormal = heightToNormalTex(
    128,
    128,
    (x, y) => {
      const row = Math.floor(y / 12);
      const bx = (x + (row % 2) * 16) % 32;
      const by = y % 12;
      if (bx < 2 || by < 2) return 0.1;
      return 0.85 + Math.sin(bx * 0.4 + by * 0.6) * 0.06;
    },
    2.8,
    true,
  );

  // 3g. Rider Fabric Twill Normal & Roughness Maps (linear)
  const fabricNormal = heightToNormalTex(
    64,
    64,
    (x, y) => {
      const twill = ((x + y) % 4 < 2 ? 0.65 : 0.35);
      const warp = Math.sin(x * 1.57) * 0.12 + Math.cos(y * 1.57) * 0.12;
      return twill + warp;
    },
    1.1,
    true,
  );
  fabricNormal.repeat.set(6, 6);

  const fabricRoughness = makeCanvasTex(
    64,
    64,
    (g, w, h) => {
      g.fillStyle = '#cfcfcf';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const v = (x + y) % 4 === 0 ? 198 : 228;
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(x, y, 2, 2);
        }
      }
    },
    true,
    false,
  );
  fabricRoughness.repeat.set(6, 6);

  // 4. Coimbatore Smart City interlocking paver block footpath (clean muted stone, 1:1 repeat)
  const sidewalkTile = makeCanvasTex(256, 256, (g, w, h) => {
    const rnd = mulberry(404);
    g.fillStyle = '#6f6c66';
    g.fillRect(0, 0, w, h);
    const cols = 8;
    const rows = 8;
    const tw = w / cols;
    const th = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const shift = (r % 2) * (tw / 2);
        const shade = (r + c) % 4 === 0 ? '#978d80' : (r + c) % 2 === 0 ? '#8a867e' : '#7f7c75';
        const px = ((c * tw + shift) % w) + 1.5;
        g.fillStyle = shade;
        g.fillRect(px, r * th + 1.5, tw - 3, th - 3);
        if (rnd() > 0.65) {
          g.fillStyle = 'rgba(0,0,0,0.06)';
          g.fillRect(px, r * th + 1.5, tw - 3, th - 3);
        }
      }
    }
  }, true);
  sidewalkTile.repeat.set(1, 1);

  // 5. Indian Black-and-Yellow painted concrete curb (bold high-contrast municipal stripes!)
  const curbPaint = makeCanvasTex(64, 256, (g, w, h) => {
    const rnd = mulberry(488);
    for (let y = 0; y < h; y += 64) {
      const yellow = (y / 64) % 2 === 0;
      g.fillStyle = yellow ? '#f5be18' : '#16191e';
      g.fillRect(0, y, w, 64);
      // Crisp bevel top highlight
      g.fillStyle = yellow ? 'rgba(255,248,196,0.34)' : 'rgba(255,255,255,0.08)';
      g.fillRect(0, y, w, 7);
      // Painted edge joint shadow
      g.fillStyle = 'rgba(0,0,0,0.32)';
      g.fillRect(0, y + 60, w, 4);
      // Subtle lower roadside grime/dust weathering
      const dust = g.createLinearGradient(0, y + 40, 0, y + 64);
      dust.addColorStop(0, 'rgba(34,28,22,0)');
      dust.addColorStop(1, 'rgba(34,28,22,0.28)');
      g.fillStyle = dust;
      g.fillRect(0, y + 40, w, 24);
    }
    for (let i = 0; i < 240; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  }, true);
  curbPaint.repeat.set(1, 1);

  const makeStripedCurb = (c1: string, c2: string) =>
    makeCanvasTex(64, 256, (g, w, h) => {
      for (let y = 0; y < h; y += 64) {
        const alt = (y / 64) % 2 === 0;
        g.fillStyle = alt ? c1 : c2;
        g.fillRect(0, y, w, 64);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(0, y, w, 6);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(0, y + 60, w, 4);
      }
    }, true);

  const curbLake = makeStripedCurb('#176e56', '#f2ecdc');
  const curbIndustrial = makeStripedCurb('#e0641e', '#e9edf0');
  const curbRedWhite = makeStripedCurb('#c92d26', '#f4f0e6');
  const curbHeritage = makeStripedCurb('#ede7d6', '#262b30');

  // Route-specific sidewalks / promenade decks / jogging tracks
  const sidewalkSandstone = makeCanvasTex(256, 256, (g, w, h) => {
    const rnd = mulberry(411);
    g.fillStyle = '#9c8c72';
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        const off = (r % 2) * 21;
        g.fillStyle = (r + c) % 2 === 0 ? '#c9b898' : '#bca989';
        g.fillRect(((c * 42 + off) % w) + 2, r * 42 + 2, 38, 38);
        if (rnd() > 0.65) {
          g.fillStyle = 'rgba(80,68,52,0.08)';
          g.fillRect(((c * 42 + off) % w) + 2, r * 42 + 2, 38, 38);
        }
      }
    }
  }, true);

  const sidewalkConcrete = makeCanvasTex(256, 256, (g, w, h) => {
    const rnd = mulberry(422);
    g.fillStyle = '#7e8388';
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        g.fillStyle = (r + c) % 2 === 0 ? '#93999f' : '#888e94';
        g.fillRect(c * 64 + 2, r * 64 + 2, 60, 60);
      }
    }
    for (let i = 0; i < 1100; i++) {
      const v = 120 + Math.floor(rnd() * 35);
      g.fillStyle = `rgba(${v},${v},${v},0.2)`;
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  }, true);

  const sidewalkTerracotta = makeCanvasTex(256, 256, (g, w, h) => {
    const rnd = mulberry(455);
    g.fillStyle = '#6f2e24';
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const shift = (r % 2) * 16;
        g.fillStyle = (r + c) % 3 === 0 ? '#a84b36' : (r + c) % 2 === 0 ? '#96402e' : '#893a2a';
        g.fillRect(((c * 32 + shift) % w) + 1.5, r * 32 + 1.5, 29, 29);
        if (rnd() > 0.72) {
          g.fillStyle = 'rgba(255,220,180,0.08)';
          g.fillRect(((c * 32 + shift) % w) + 1.5, r * 32 + 1.5, 29, 29);
        }
      }
    }
    // Race Course jogging lane white edge line
    g.fillStyle = 'rgba(244,238,224,0.6)';
    g.fillRect(6, 0, 5, h);
    g.fillRect(w - 11, 0, 5, h);
  }, true);

  const sidewalkStone = makeCanvasTex(256, 256, (g, w, h) => {
    const rnd = mulberry(444);
    g.fillStyle = '#524f49';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) {
      const rx = rnd() * w;
      const ry = rnd() * h;
      const rw = 24 + rnd() * 34;
      const rh = 18 + rnd() * 24;
      const v = 96 + Math.floor(rnd() * 34);
      g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      g.fillRect(rx, ry, rw, rh);
      g.strokeStyle = 'rgba(30,28,24,0.45)';
      g.lineWidth = 2;
      g.strokeRect(rx, ry, rw, rh);
    }
  }, true);

  const routeRoads = [
    asphaltCity,
    asphaltLake,
    asphaltConcrete,
    asphaltHighway,
    asphaltGhat,
    asphaltHeritage,
    asphaltFoothills,
  ];
  const routeCurbs = [
    curbPaint,
    curbLake,
    curbIndustrial,
    curbPaint,
    curbRedWhite,
    curbHeritage,
    curbRedWhite,
  ];
  const routeSidewalks = [
    sidewalkTile,
    sidewalkSandstone,
    sidewalkConcrete,
    sidewalkTile,
    sidewalkStone,
    sidewalkTerracotta,
    sidewalkStone,
  ];

  // 6. Kongu Nadu dusty red-ochre soil & muted patchy grass (low-contrast natural ground)
  const konguSoil = makeCanvasTex(256, 256, (g, w, h) => {
    const rnd = mulberry(505);
    g.fillStyle = '#6f5945';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const isGrass = rnd() > 0.58;
      g.fillStyle = isGrass
        ? `rgba(${68 + Math.floor(rnd() * 18)},${86 + Math.floor(rnd() * 22)},${48 + Math.floor(rnd() * 14)},0.28)`
        : `rgba(${98 + Math.floor(rnd() * 24)},${76 + Math.floor(rnd() * 18)},${54 + Math.floor(rnd() * 14)},0.24)`;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 6 + rnd() * 18, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = rnd() > 0.4 ? 'rgba(60,46,36,0.18)' : 'rgba(130,104,78,0.14)';
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  }, true);

  // 7. Valankulam Lake shimmering water
  const waterLake = makeCanvasTex(256, 256, (g, w, h) => {
    const rnd = mulberry(606);
    g.fillStyle = '#1e5b78';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      const y = rnd() * h;
      const x = rnd() * w;
      const len = 18 + rnd() * 44;
      g.fillStyle = rnd() > 0.45 ? 'rgba(135,204,228,0.22)' : 'rgba(16,52,72,0.32)';
      g.fillRect(x, y, len, 2 + rnd() * 2);
    }
  }, true);
  waterLake.repeat.set(3, 1);

  // 8. Coimbatore Yellow & Green Auto-Rickshaw textures
  const autoSide = makeCanvasTex(256, 256, (g, w, h) => {
    // Upper black rexine tarp
    g.fillStyle = '#212426';
    g.fillRect(0, 0, w, h * 0.24);
    g.strokeStyle = '#383d40';
    g.lineWidth = 3;
    for (let x = 24; x < w; x += 48) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h * 0.24);
      g.stroke();
    }
    // Bright yellow mid panel with open passenger bay
    g.fillStyle = '#f2bc1b';
    g.fillRect(0, h * 0.24, w, h * 0.36);
    // Open dark passenger doorway with steel bar
    g.fillStyle = '#161b1e';
    g.fillRect(w * 0.24, h * 0.26, w * 0.46, h * 0.34);
    // Passenger silhouette hint
    g.fillStyle = '#734d34';
    g.beginPath();
    g.arc(w * 0.56, h * 0.36, 16, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#b94c3a';
    g.fillRect(w * 0.48, h * 0.44, 34, 42);
    // Metal safety bar
    g.fillStyle = '#c8d0d6';
    g.fillRect(w * 0.24, h * 0.46, w * 0.46, 5);
    // Emerald green lower metal body (classic Coimbatore auto!)
    g.fillStyle = '#125937';
    g.fillRect(0, h * 0.6, w, h * 0.4);
    // Yellow racing trim stripe
    g.fillStyle = '#f4c63a';
    g.fillRect(0, h * 0.62, w, 8);
    g.fillRect(0, h * 0.9, w, 6);
    // Side stencil text
    g.fillStyle = '#fff3c4';
    g.font = 'bold 20px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('KOVAI AUTO · TN 38', w * 0.5, h * 0.8);
  });

  const autoFront = makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#212426';
    g.fillRect(0, 0, w, h * 0.22);
    g.fillStyle = '#f2bc1b';
    g.fillRect(0, h * 0.22, w, h * 0.34);
    // Windshield
    g.fillStyle = '#1d2f3b';
    g.fillRect(28, h * 0.26, w - 56, h * 0.24);
    // Glare + wiper
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.moveTo(40, h * 0.26);
    g.lineTo(95, h * 0.26);
    g.lineTo(65, h * 0.5);
    g.lineTo(28, h * 0.5);
    g.fill();
    g.strokeStyle = '#0e1317';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.5);
    g.lineTo(w * 0.36, h * 0.29);
    g.stroke();
    // Green lower apron
    g.fillStyle = '#125937';
    g.fillRect(0, h * 0.56, w, h * 0.44);
    // Round headlamp
    g.fillStyle = '#fff6c8';
    g.beginPath();
    g.arc(w / 2, h * 0.72, 24, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#d4d8dc';
    g.lineWidth = 5;
    g.stroke();
    // Turn blinkers
    g.fillStyle = '#ff981a';
    g.fillRect(36, h * 0.68, 22, 16);
    g.fillRect(w - 58, h * 0.68, 22, 16);
    // Yellow commercial plate
    g.fillStyle = '#f4c531';
    g.fillRect(78, h * 0.85, 100, 26);
    g.strokeStyle = '#181a1c';
    g.lineWidth = 3;
    g.strokeRect(78, h * 0.85, 100, 26);
    g.fillStyle = '#14171a';
    g.font = 'bold 17px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('TN 38 AH 4219', w / 2, h * 0.905 + 1);
  });

  const autoBack = makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#202326';
    g.fillRect(0, 0, w, h * 0.55);
    // Rear window oval
    g.fillStyle = '#141d24';
    g.fillRect(72, h * 0.28, w - 144, h * 0.16);
    // Reflective tape
    g.fillStyle = '#f6c82f';
    g.fillRect(16, h * 0.54, w - 32, 12);
    // Green rear engine cover
    g.fillStyle = '#125937';
    g.fillRect(0, h * 0.58, w, h * 0.42);
    // Tail lights
    g.fillStyle = '#e02a20';
    g.fillRect(24, h * 0.68, 36, 22);
    g.fillRect(w - 60, h * 0.68, 36, 22);
    g.fillStyle = '#ffaa22';
    g.fillRect(62, h * 0.68, 18, 22);
    g.fillRect(w - 80, h * 0.68, 18, 22);
    // Plate
    g.fillStyle = '#f4c531';
    g.fillRect(78, h * 0.82, 100, 26);
    g.fillStyle = '#111';
    g.font = 'bold 17px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('TN 38 AH 4219', w / 2, h * 0.885);
    // Rear motto
    g.fillStyle = '#fff5cf';
    g.font = 'bold 19px "Barlow Condensed", sans-serif';
    g.fillText('KEEP DISTANCE', w / 2, h * 0.68);
  });

  // 9. TNSTC Classic Tamil Nadu Town Bus (cream upper, deep emerald green lower, crimson-gold stripe)
  const tnstcSide = makeCanvasTex(1024, 384, (g, w, h) => {
    // Upper cream
    g.fillStyle = '#ece6d1';
    g.fillRect(0, 0, w, h * 0.62);
    // Lower deep green
    g.fillStyle = '#156142';
    g.fillRect(0, h * 0.62, w, h * 0.38);
    // Iconic TNSTC double ribbon stripe
    g.fillStyle = '#c83c24';
    g.fillRect(0, h * 0.59, w, 12);
    g.fillStyle = '#f2be2e';
    g.fillRect(0, h * 0.62, w, 10);
    g.fillStyle = '#f0ebd9';
    g.fillRect(0, h * 0.78, w, 8);
    // Sliding bus windows with aluminum frames & seated passengers
    for (let i = 0; i < 8; i++) {
      const wx = 44 + i * 116;
      const wy = h * 0.16;
      g.fillStyle = '#1c2b36';
      g.fillRect(wx, wy, 98, 126);
      // Aluminum divider
      g.fillStyle = '#b9c1c7';
      g.fillRect(wx + 47, wy, 4, 126);
      g.fillRect(wx, wy + 72, 98, 4);
      // Glare
      g.fillStyle = 'rgba(255,255,255,0.1)';
      g.fillRect(wx + 6, wy + 6, 22, 60);
      // Silhouette
      if (i % 2 === 0 || i === 3) {
        g.fillStyle = '#382a24';
        g.beginPath();
        g.arc(wx + 28, wy + 62, 11, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#4c6270';
        g.fillRect(wx + 16, wy + 74, 24, 34);
      }
    }
    // Tamil Nadu State Transport lettering
    g.fillStyle = '#f5ecd4';
    g.font = '700 28px "Noto Sans Tamil", "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('தமிழ்நாடு அரசு போக்குவரத்து கழகம் · கோவை  |  TNSTC COIMBATORE', w / 2, h * 0.72);
    // Wheel arch cutouts
    for (const ax of [190, w - 210]) {
      g.fillStyle = '#121518';
      g.beginPath();
      g.arc(ax, h, 56, Math.PI, 0);
      g.fill();
    }
  });

  const tnstcFront = makeCanvasTex(256, 384, (g, w, h) => {
    g.fillStyle = '#ece6d1';
    g.fillRect(0, 0, w, h * 0.62);
    g.fillStyle = '#156142';
    g.fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle = '#c83c24';
    g.fillRect(0, h * 0.59, w, 12);
    g.fillStyle = '#f2be2e';
    g.fillRect(0, h * 0.62, w, 9);
    // Route board box
    g.fillStyle = '#0e281d';
    g.fillRect(22, 22, w - 44, 54);
    g.fillStyle = '#ffd14a';
    g.font = '700 24px "Noto Sans Tamil", "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('காந்திபுரம் · 1C', w / 2, 57);
    // Two-piece windshield
    g.fillStyle = '#172733';
    g.fillRect(16, 92, w * 0.42, 124);
    g.fillRect(w * 0.52, 92, w * 0.42, 124);
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.fillRect(22, 98, 22, 108);
    g.fillRect(w * 0.52 + 6, 98, 22, 108);
    // Metal radiator grille
    g.fillStyle = '#20262b';
    g.fillRect(62, 266, w - 124, 58);
    g.fillStyle = '#6f7982';
    for (let y = 274; y < 320; y += 10) g.fillRect(66, y, w - 132, 3);
    // Headlights
    g.fillStyle = '#fff5cf';
    g.fillRect(18, 276, 32, 24);
    g.fillRect(w - 50, 276, 32, 24);
    // Plate
    g.fillStyle = '#f4c531';
    g.fillRect(78, 336, 100, 28);
    g.fillStyle = '#111';
    g.font = 'bold 17px "Barlow Condensed", sans-serif';
    g.fillText('TN 38 N 2418', w / 2, 356);
  });

  // 10. SETC / Omni Highway AC Coach
  const setcSide = makeCanvasTex(1024, 384, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#0f4c75');
    gr.addColorStop(0.55, '#196f9d');
    gr.addColorStop(1, '#12537a');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // Sleek silver & gold sweep
    g.fillStyle = '#e6eef2';
    g.fillRect(0, h * 0.56, w, 24);
    g.fillStyle = '#f5b92a';
    g.fillRect(0, h * 0.62, w, 8);
    // Panoramic dark tinted glass
    g.fillStyle = '#0d1a24';
    g.fillRect(36, h * 0.14, w - 72, 134);
    g.fillStyle = 'rgba(180,220,255,0.12)';
    for (let x = 60; x < w - 80; x += 140) g.fillRect(x, h * 0.15, 58, 128);
    // Luggage bay seams
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 3;
    for (let x = 140; x < w - 120; x += 160) g.strokeRect(x, h * 0.68, 146, 98);
    g.fillStyle = '#f4f8fa';
    g.font = '700 32px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('KOVAI · SETC ULTRA DELUXE AC', w / 2, h * 0.86);
  });

  const setcFront = makeCanvasTex(256, 384, (g, w, h) => {
    g.fillStyle = '#12537a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0c1f2e';
    g.fillRect(14, 24, w - 28, 48);
    g.fillStyle = '#ffd14a';
    g.font = '700 22px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('COIMBATORE · SALEM', w / 2, 56);
    g.fillStyle = '#10202b';
    g.fillRect(14, 86, w - 28, 152);
    g.fillStyle = '#e6eef2';
    g.fillRect(0, 244, w, 16);
    g.fillStyle = '#fff5cf';
    g.fillRect(18, 290, 42, 22);
    g.fillRect(w - 60, 290, 42, 22);
    g.fillStyle = '#f4c531';
    g.fillRect(78, 336, 100, 26);
    g.fillStyle = '#111';
    g.font = 'bold 17px "Barlow Condensed", sans-serif';
    g.fillText('TN 01 AN 8812', w / 2, 355);
  });

  // 11. Classic Indian Painted Freight Lorry (Tata / Ashok Leyland style)
  const lorrySide = makeCanvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#205d4e';
    g.fillRect(0, 0, w, h);
    // Horizontal wooden slats
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = y % 64 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.06)';
      g.fillRect(0, y, w, 4);
    }
    // Colorful yellow & saffron border stripe
    g.fillStyle = '#f2b82a';
    g.fillRect(0, h - 52, w, 52);
    g.fillStyle = '#c83a22';
    g.fillRect(0, h - 56, w, 8);
    g.fillStyle = '#1b1a18';
    g.font = '700 30px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('ALL INDIA PERMIT · KOVAI CARGO', w / 2, h - 18);
  });

  const lorryRear = makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f2b82a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c6321e';
    g.lineWidth = 10;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.strokeStyle = '#176b4c';
    g.lineWidth = 4;
    g.strokeRect(20, 20, w - 40, h - 40);
    g.fillStyle = '#191410';
    g.textAlign = 'center';
    g.font = '700 38px "Barlow Condensed", sans-serif';
    g.fillText('SOUND HORN', w / 2, 74);
    g.fillStyle = '#b92b1a';
    g.font = '700 44px "Barlow Condensed", sans-serif';
    g.fillText('OK  ·  PLEASE', w / 2, 132);
    g.fillStyle = '#145a41';
    g.font = '700 26px "Barlow Condensed", sans-serif';
    g.fillText('TN 38 BQ 7714', w / 2, 184);
    // Red/white reflective chevron bottom bar
    for (let x = 22; x < w - 22; x += 26) {
      g.fillStyle = (x / 26) % 2 === 0 ? '#e32722' : '#f7f5ee';
      g.fillRect(x, 210, 24, 22);
    }
  });

  const lorryFront = makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9781b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#156a4b';
    g.fillRect(0, 0, w, 34);
    g.fillStyle = '#ffe58f';
    g.font = '700 22px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('GOODS CARRIER', w / 2, 24);
    g.fillStyle = '#182b36';
    g.fillRect(20, 48, w - 40, 82);
    g.fillStyle = '#1d2226';
    g.fillRect(46, 152, w - 92, 54);
    g.fillStyle = '#fff5cf';
    g.fillRect(16, 168, 26, 22);
    g.fillRect(w - 42, 168, 26, 22);
    g.fillStyle = '#f4c531';
    g.fillRect(78, 218, 100, 24);
  });

  // Cached Car texture builders
  const carCache = new Map<string, THREE.CanvasTexture>();
  const carSide = (hex: string, isTaxi = false) => {
    const k = `s_${hex}_${isTaxi}`;
    if (!carCache.has(k)) {
      carCache.set(
        k,
        makeCanvasTex(256, 128, (g, w, h) => {
          g.fillStyle = hex;
          g.fillRect(0, 0, w, h);
          // Lower body crease
          g.fillStyle = 'rgba(0,0,0,0.14)';
          g.fillRect(0, h * 0.72, w, 6);
          // Side windows
          g.fillStyle = '#192a38';
          g.fillRect(48, 14, 154, 42);
          g.fillStyle = hex;
          g.fillRect(122, 12, 8, 46);
          // Door seams & handles
          g.strokeStyle = 'rgba(0,0,0,0.3)';
          g.lineWidth = 2;
          g.strokeRect(50, 14, 72, 92);
          g.strokeRect(126, 14, 76, 92);
          g.fillStyle = '#202428';
          g.fillRect(104, 68, 12, 4);
          g.fillRect(178, 68, 12, 4);
          if (isTaxi) {
            g.fillStyle = '#f5c024';
            g.fillRect(0, h * 0.52, w, 12);
            g.fillStyle = '#111';
            g.font = 'bold 14px "Barlow Condensed", sans-serif';
            g.textAlign = 'center';
            g.fillText('TAXI · TN 38', 128, h * 0.92);
          }
        }),
      );
    }
    return carCache.get(k)!;
  };
  const carFront = (hex: string, isTaxi = false) => {
    const k = `f_${hex}_${isTaxi}`;
    if (!carCache.has(k)) {
      carCache.set(
        k,
        makeCanvasTex(192, 128, (g, w, h) => {
          g.fillStyle = hex;
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#172733';
          g.fillRect(22, 14, w - 44, 42);
          g.fillStyle = 'rgba(255,255,255,0.14)';
          g.fillRect(30, 18, 28, 34);
          // Grille
          g.fillStyle = '#1e2226';
          g.fillRect(58, 72, w - 116, 22);
          // Headlamps
          g.fillStyle = '#fff5cf';
          g.fillRect(12, 68, 36, 18);
          g.fillRect(w - 48, 68, 36, 18);
          // Plate
          g.fillStyle = isTaxi ? '#f4c531' : '#f4f2ec';
          g.fillRect(66, 100, 60, 18);
          g.fillStyle = '#111';
          g.font = 'bold 12px "Barlow Condensed", sans-serif';
          g.textAlign = 'center';
          g.fillText('TN 38', w / 2, 113);
        }),
      );
    }
    return carCache.get(k)!;
  };
  const carRear = (hex: string, isTaxi = false) => {
    const k = `r_${hex}_${isTaxi}`;
    if (!carCache.has(k)) {
      carCache.set(
        k,
        makeCanvasTex(192, 128, (g, w, h) => {
          g.fillStyle = hex;
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#172733';
          g.fillRect(26, 14, w - 52, 36);
          // Tail lamp clusters
          g.fillStyle = '#dc2820';
          g.fillRect(10, 62, 38, 20);
          g.fillRect(w - 48, 62, 38, 20);
          g.fillStyle = '#ffb326';
          g.fillRect(48, 64, 14, 16);
          g.fillRect(w - 62, 64, 14, 16);
          // Plate
          g.fillStyle = isTaxi ? '#f4c531' : '#f4f2ec';
          g.fillRect(66, 94, 60, 18);
          g.fillStyle = '#111';
          g.font = 'bold 12px "Barlow Condensed", sans-serif';
          g.textAlign = 'center';
          g.fillText('TN 38', w / 2, 107);
        }),
      );
    }
    return carCache.get(k)!;
  };

  // 12. Wheel rim texture
  const wheelRim = makeCanvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#1b1d20';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8cfd6';
    g.beginPath();
    g.arc(64, 64, 42, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#25292d';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath();
      g.moveTo(64, 64);
      g.arc(64, 64, 34, a, a + 0.42);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#adb4ba';
    g.beginPath();
    g.arc(64, 64, 12, 0, Math.PI * 2);
    g.fill();
  });

  // 13. Metal roll-up shutter door (iconic Indian ground floor)
  const shutterDoor = makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#5c666d';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) {
      g.fillStyle = y % 20 === 0 ? '#6c777f' : '#4b545b';
      g.fillRect(0, y, w, 5);
    }
    g.fillStyle = '#333a40';
    g.fillRect(w / 2 - 20, h - 22, 40, 14);
  });

  // 14. Realistic weathered South Indian plaster building facades (4 styles)
  const facadePalettes = [
    { wall: '#ddd1ba', trim: '#b7a487', accent: '#255a4a' }, // Coimbatore cream plaster
    { wall: '#d6ae92', trim: '#b3866a', accent: '#4d3b32' }, // Rose terracotta
    { wall: '#c4ced1', trim: '#9aa7ac', accent: '#244a63' }, // Dusty sky blue
    { wall: '#cfccb8', trim: '#a6a18a', accent: '#6d4b34' }, // Warm sandstone
  ];
  const facadeStyles = facadePalettes.map((pal, idx) =>
    makeCanvasTex(512, 512, (g, w, h) => {
      const rnd = mulberry(700 + idx * 19);
      g.fillStyle = pal.wall;
      g.fillRect(0, 0, w, h);

      // Vertical tropical monsoon weathering streaks
      for (let x = 0; x < w; x += 6) {
        g.fillStyle = `rgba(60,52,44,${rnd() * 0.09})`;
        g.fillRect(x, 0, 3 + rnd() * 5, 60 + rnd() * 180);
      }

      // Floor slabs / cornice ledges
      for (let fy = 128; fy < h; fy += 128) {
        g.fillStyle = pal.trim;
        g.fillRect(0, fy - 6, w, 14);
        g.fillStyle = 'rgba(0,0,0,0.16)';
        g.fillRect(0, fy + 8, w, 8);
      }

      // Upper floors: recessed balconies, barred windows, AC units
      for (let row = 0; row < 3; row++) {
        const yBase = row * 128;
        for (let col = 0; col < 4; col++) {
          const x = col * 128 + 18;
          const y = yBase + 28;
          // Sun-shade concrete chajja above window
          g.fillStyle = pal.trim;
          g.fillRect(x - 6, y - 10, 96, 10);
          g.fillStyle = 'rgba(0,0,0,0.18)';
          g.fillRect(x - 6, y, 96, 5);
          // Window recess & dark glass
          g.fillStyle = '#22323d';
          g.fillRect(x, y + 6, 84, 62);
          // Warm interior light glow in occasional windows
          if (rnd() > 0.72) {
            g.fillStyle = '#f2c777';
            g.fillRect(x + 8, y + 14, 30, 44);
          }
          // Window iron security grille bars
          g.strokeStyle = '#d4d9dc';
          g.lineWidth = 2.5;
          for (let gx = x + 16; gx < x + 80; gx += 16) {
            g.beginPath();
            g.moveTo(gx, y + 6);
            g.lineTo(gx, y + 68);
            g.stroke();
          }
          // Balcony railing on alternate bays
          if (col % 2 === 1 && row < 2) {
            g.fillStyle = pal.accent;
            g.fillRect(x - 8, y + 68, 100, 26);
            g.fillStyle = '#d8dee0';
            for (let rx = x - 2; rx < x + 88; rx += 12) g.fillRect(rx, y + 71, 3, 20);
          }
          // Split AC outdoor unit
          if (rnd() > 0.6) {
            g.fillStyle = '#e5e7e6';
            g.fillRect(x + 86, y + 36, 26, 22);
            g.fillStyle = '#333';
            g.beginPath();
            g.arc(x + 96, y + 47, 7, 0, Math.PI * 2);
            g.fill();
          }
        }
      }

      // Ground floor: Roll-up shutters & painted shop pillars
      const gy = 384;
      for (let col = 0; col < 3; col++) {
        const sx = 18 + col * 164;
        g.fillStyle = pal.accent;
        g.fillRect(sx - 10, gy, 10, 128);
        g.fillStyle = '#4c565e';
        g.fillRect(sx, gy + 10, 138, 118);
        for (let r = gy + 14; r < h; r += 10) {
          g.fillStyle = r % 20 === 0 ? '#5c6770' : '#3e474e';
          g.fillRect(sx, r, 138, 4);
        }
        // Subtle glowing warm counter interior at bottom
        if (col === 1) {
          g.fillStyle = '#f2c36b';
          g.fillRect(sx + 10, gy + 20, 118, 92);
          g.fillStyle = '#6c4928';
          g.fillRect(sx + 10, gy + 74, 118, 38);
        }
      }
    }),
  );

  // 15. Red-brick spinning mill facade (Coimbatore textile heritage!)
  const millBrick = makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8d4332';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(220,200,180,0.22)';
    g.lineWidth = 2;
    for (let y = 0; y < h; y += 16) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
      const off = (y / 16) % 2 ? 16 : 0;
      for (let x = off; x < w; x += 32) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 16);
        g.stroke();
      }
    }
    // Tall arched mill windows
    for (let x = 22; x < w; x += 82) {
      g.fillStyle = '#1b2b38';
      g.fillRect(x, 60, 44, 130);
      g.strokeStyle = '#d9cbb7';
      g.lineWidth = 3;
      g.strokeRect(x, 60, 44, 130);
    }
  }, true);

  // 16. IT Park Glass Curtain Wall
  const glassTower = makeCanvasTex(256, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#3a627d');
    gr.addColorStop(1, '#1c3345');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      for (let x = 0; x < w; x += 32) {
        g.fillStyle = (x * 7 + y * 13) % 5 === 0 ? 'rgba(246,204,126,0.55)' : 'rgba(180,220,248,0.12)';
        g.fillRect(x + 2, y + 2, 28, 28);
        g.strokeStyle = '#0e1d29';
        g.lineWidth = 2;
        g.strokeRect(x, y, 32, 32);
      }
    }
  });

  // 17. Concrete flyover pier weathering
  const concretePier = makeCanvasTex(256, 256, (g, w, h) => {
    const rnd = mulberry(808);
    g.fillStyle = '#9aa09e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      const v = 135 + Math.floor(rnd() * 35);
      g.fillStyle = `rgb(${v},${v + 2},${v + 1})`;
      g.fillRect(rnd() * w, rnd() * h, 2, 3);
    }
    // Expansion seams
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, 126, w, 4);
    g.fillRect(0, 220, w, 3);
  }, true);

  // 18. Filter Coffee Bay menu board
  const coffeeMenu = makeCanvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#0c3f2d';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f5b92a';
    g.lineWidth = 5;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#ffe596';
    g.textAlign = 'center';
    g.font = '700 26px "Noto Sans Tamil", sans-serif';
    g.fillText('கோவை ஃபில்டர் காபி', w / 2, 42);
    g.fillStyle = '#f4f2ec';
    g.font = '700 22px "Barlow Condensed", sans-serif';
    g.fillText('FILTER COFFEE ₹15  ·  VADAI ₹10', w / 2, 82);
    g.fillText('FREE STRESS RELIEF BAY', w / 2, 108);
  });

  // 19. Striped Indian Shop Awnings
  const awningCache = new Map<string, THREE.CanvasTexture>();
  const awningStripe = (c1: string, c2: string) => {
    const k = `${c1}_${c2}`;
    if (!awningCache.has(k)) {
      awningCache.set(
        k,
        makeCanvasTex(256, 128, (g, w, h) => {
          for (let x = 0; x < w; x += 32) {
            g.fillStyle = (x / 32) % 2 === 0 ? c1 : c2;
            g.fillRect(x, 0, 32, h);
          }
          // Bottom scalloped edge shadow
          g.fillStyle = 'rgba(0,0,0,0.22)';
          g.fillRect(0, h - 14, w, 14);
        }),
      );
    }
    return awningCache.get(k)!;
  };

  // 20. High-resolution bilingual Coimbatore shopboard atlases
  const boardPalettes = [
    ['#f0b32c', '#fff0cc', '#9c2d1c', '#125c42'],
    ['#135a68', '#fbe9c2', '#8c3543', '#166e50'],
    ['#213c68', '#c6401e', '#f2ca62', '#264f47'],
  ];
  const shopAtlases = STOREFRONTS.map((list, r) =>
    makeCanvasTex(1024, 192 * list.length, (g, w) => {
      list.forEach((name, i) => {
        const [ta, en] = name.split('|');
        const y = i * 192;
        const bg = boardPalettes[r][i % 4];
        const lightBg = ['#f0b32c', '#fff0cc', '#fbe9c2', '#f2ca62'].includes(bg);
        g.fillStyle = bg;
        g.fillRect(0, y, w, 192);
        // Inner decorative double border
        g.strokeStyle = lightBg ? '#5e1a12' : '#fff6d8';
        g.lineWidth = 6;
        g.strokeRect(10, y + 10, w - 20, 172);
        g.lineWidth = 2;
        g.strokeRect(20, y + 20, w - 40, 152);
        // Tamil top line + English bold title
        g.fillStyle = lightBg ? '#2f140e' : '#fff8e8';
        g.textAlign = 'center';
        g.font = '700 48px "Noto Sans Tamil", sans-serif';
        g.fillText(ta, w / 2, y + 78);
        g.font = '700 54px "Barlow Condensed", sans-serif';
        g.fillText(en.toUpperCase(), w / 2, y + 148);
      });
    }),
  );

  // RS Puram & BrookeFields glowing evening neon shopfront atlas
  const neonEntries: Array<[string, string, string, string]> = [
    ['புரூக்ஃபீல்ட்ஸ்|BROOKEFIELDS', '#18102a', '#ff5cc8', '#ffe678'],
    ['பூமிகா சில்க்ஸ்|POOTHYS SILKS', '#160d24', '#ffb838', '#ff647d'],
    ['ஆர்.எஸ்.புரம் கஃபே|RS PURAM CAFE', '#0d1e2b', '#44f2d2', '#fff0b8'],
    ['கோவை தங்க மாளிகை|KOVAI GOLD', '#24140b', '#ffd04d', '#ff9b26'],
    ['சரவணா எலக்ட்ரானிக்ஸ்|SARAVANA TECH', '#0d1a33', '#52b8ff', '#ffeb70'],
    ['கோவை சினிமாஸ்|KOVAI CINEMAS', '#260d1e', '#ff4f7a', '#5cf2e6'],
    ['நைட் பிசா|KOVAI BITES', '#1a0f2e', '#ff8c38', '#6effb0'],
    ['மலபார் ஃபேஷன்ஸ்|MALABAR STYLE', '#0f231e', '#76ffae', '#ffd966'],
  ];
  const neonShopAtlas = makeCanvasTex(1024, 192 * neonEntries.length, (g, w) => {
    neonEntries.forEach(([label, bg, neon1, neon2], i) => {
      const [ta, en] = label.split('|');
      const y = i * 192;
      g.fillStyle = bg;
      g.fillRect(0, y, w, 192);
      // Glowing outer border
      g.strokeStyle = neon1;
      g.lineWidth = 8;
      g.shadowColor = neon1;
      g.shadowBlur = 18;
      g.strokeRect(12, y + 12, w - 24, 168);
      g.shadowBlur = 12;
      g.strokeStyle = neon2;
      g.lineWidth = 3;
      g.strokeRect(24, y + 24, w - 48, 144);
      g.textAlign = 'center';
      g.fillStyle = neon2;
      g.shadowColor = neon2;
      g.font = '700 44px "Noto Sans Tamil", sans-serif';
      g.fillText(ta, w / 2, y + 78);
      g.fillStyle = '#ffffff';
      g.shadowColor = neon1;
      g.font = '700 56px "Barlow Condensed", sans-serif';
      g.fillText(en, w / 2, y + 148);
      g.shadowBlur = 0;
    });
  });

  // BrookeFields Mall curved glass & neon vertical fin facade
  const neonMallFacade = makeCanvasTex(512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#1a2742');
    gr.addColorStop(0.6, '#233654');
    gr.addColorStop(1, '#121a28');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // Illuminated mall floor glass bands
    const neonCols = ['#ff55be', '#42e8d6', '#ffcb47', '#5eb8ff'];
    for (let row = 0; row < 5; row++) {
      const y = 34 + row * 94;
      g.fillStyle = row % 2 === 0 ? 'rgba(255,222,150,0.42)' : 'rgba(130,220,255,0.34)';
      g.fillRect(20, y, w - 40, 48);
      // Warm interior glow mullions
      for (let x = 20; x < w - 20; x += 48) {
        g.fillStyle = '#151c29';
        g.fillRect(x, y, 6, 48);
      }
      // Subtle neon ribbon trim
      g.fillStyle = neonCols[row % neonCols.length];
      g.fillRect(14, y + 50, w - 28, 7);
    }
    // Vertical glass atrium highlight fins
    for (const fx of [w * 0.25, w * 0.5, w * 0.75]) {
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.fillRect(fx - 4, 0, 8, h);
    }
  });

  // Coimbatore Town Hall Indo-Saracenic Clock Tower Dial
  const clockFace = makeCanvasTex(256, 256, (g, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    g.fillStyle = '#6c2f24';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f8f2df';
    g.beginPath();
    g.arc(cx, cy, 108, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#d4a238';
    g.lineWidth = 10;
    g.stroke();
    g.strokeStyle = '#24201c';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, 95, 0, Math.PI * 2);
    g.stroke();
    // Hour ticks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      g.strokeStyle = '#1e1b18';
      g.lineWidth = i % 3 === 0 ? 7 : 4;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 74, cy + Math.sin(a) * 74);
      g.lineTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90);
      g.stroke();
    }
    // Hands showing iconic golden-hour 5:40 PM
    g.strokeStyle = '#1a1816';
    g.lineCap = 'round';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(1.38) * 52, cy + Math.sin(1.38) * 52);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(2.6) * 72, cy + Math.sin(2.6) * 72);
    g.stroke();
    g.fillStyle = '#d4a238';
    g.beginPath();
    g.arc(cx, cy, 9, 0, Math.PI * 2);
    g.fill();
  });

  // TN Police Barricade texture
  const barricadeTex = makeCanvasTex(512, 160, (g, w, h) => {
    g.fillStyle = '#f5b92a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#16181a';
    for (let x = -160; x < w + 160; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 28, 0);
      g.lineTo(x - 16, h);
      g.lineTo(x - 44, h);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#102448';
    g.fillRect(42, 34, w - 84, 92);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 4;
    g.strokeRect(46, 38, w - 92, 84);
    g.fillStyle = '#ffe072';
    g.textAlign = 'center';
    g.font = '700 44px "Barlow Condensed", sans-serif';
    g.fillText('COIMBATORE POLICE · SLOW', w / 2, 95);
  });

  // Police Speed Check sign
  const speedSignTex = makeCanvasTex(384, 160, (g, w, h) => {
    g.fillStyle = '#0e2854';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f5b92a';
    g.lineWidth = 8;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = '700 38px "Barlow Condensed", sans-serif';
    g.fillText('SPEED CHECK', w / 2, 66);
    g.fillStyle = '#ffd55e';
    g.font = '700 50px "Barlow Condensed", sans-serif';
    g.fillText('CAMERA AHEAD', w / 2, 124);
  });

  // 21. Botanical ringed coconut palm bark
  const palmBark = makeCanvasTex(128, 256, (g, w, h) => {
    const rnd = mulberry(911);
    g.fillStyle = '#5a4635';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 14) {
      g.fillStyle = y % 28 === 0 ? '#423326' : '#6b5440';
      g.fillRect(0, y, w, 6 + Math.floor(rnd() * 4));
      g.fillStyle = 'rgba(24,18,12,0.45)';
      g.fillRect(0, y + 6, w, 3);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(135,112,86,0.22)' : 'rgba(30,22,16,0.28)';
      g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2);
    }
  }, true);

  // 22. Fissured tropical rain-tree / neem bark
  const treeBark = makeCanvasTex(128, 256, (g, w, h) => {
    const rnd = mulberry(922);
    g.fillStyle = '#473728';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 85; i++) {
      const bx = rnd() * w;
      const bw = 2 + rnd() * 5;
      g.fillStyle = rnd() > 0.45 ? 'rgba(26,18,12,0.55)' : 'rgba(96,78,56,0.34)';
      g.fillRect(bx, rnd() * h * 0.4, bw, h * (0.4 + rnd() * 0.6));
    }
    // Subtle moss tint at root base
    const gr = g.createLinearGradient(0, h * 0.72, 0, h);
    gr.addColorStop(0, 'rgba(42,64,34,0)');
    gr.addColorStop(1, 'rgba(42,64,34,0.42)');
    g.fillStyle = gr;
    g.fillRect(0, h * 0.72, w, h * 0.28);
  }, true);

  const barkNormal = heightToNormalTex(
    64,
    128,
    (x, y) => Math.sin(x * 0.75) * 0.3 + Math.sin(y * 0.42 + x * 0.12) * 0.2 + Math.cos(x * 1.4 - y * 0.15) * 0.12,
    2.6,
    true,
  );

  // 23. Alpha-cutout pinnate coconut palm frond texture (curved central spine + individual serrated leaflets)
  const palmFrondTex = makeCanvasTex(512, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cy = h * 0.5;
    // Draw individual tapering leaflets radiating from central rachis
    const leafletCount = 30;
    for (let i = 0; i < leafletCount; i++) {
      const t = i / (leafletCount - 1);
      const x = 18 + t * (w - 30);
      const span = Math.sin(Math.pow(t, 0.75) * Math.PI) * (h * 0.46) * (1 - 0.15 * t) + 10;
      for (const dir of [-1, 1]) {
        g.beginPath();
        g.moveTo(x, cy + dir * 2);
        const lean = 26 + t * 24;
        g.quadraticCurveTo(x + lean * 0.45, cy + dir * span * 0.75, x + lean, cy + dir * span);
        g.quadraticCurveTo(x + lean * 0.4 + 9, cy + dir * span * 0.55, x + 12, cy + dir * 2);
        g.closePath();
        const lg = g.createLinearGradient(x, cy, x + lean, cy + dir * span);
        lg.addColorStop(0, i % 3 === 0 ? '#1f4d26' : '#265c2c');
        lg.addColorStop(0.65, i % 2 === 0 ? '#367537' : '#2d6830');
        lg.addColorStop(1, '#588c3e');
        g.fillStyle = lg;
        g.fill();
      }
    }
    // Central woody yellowish-green midrib spine
    g.strokeStyle = '#6f7e3c';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(0, cy);
    g.lineTo(w - 10, cy);
    g.stroke();
    g.strokeStyle = '#92a14c';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, cy - 1);
    g.lineTo(w - 10, cy - 1);
    g.stroke();
  });

  // 24. Alpha-cutout lush rain-tree / neem compound foliage spray
  const drawLeafCluster = (withBlossoms: boolean, seed: number) =>
    makeCanvasTex(256, 256, (g, w, h) => {
      const rnd = mulberry(seed);
      g.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.52;
      // Subtle inner twigs
      g.strokeStyle = '#3d2f22';
      g.lineWidth = 4;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + rnd() * 0.4;
        g.beginPath();
        g.moveTo(cx, cy + 16);
        g.lineTo(cx + Math.cos(a) * 68, cy + Math.sin(a) * 62);
        g.stroke();
      }
      // Dense overlapping compound oval leaves with natural dark-to-bright shading
      const greens = ['#1c3d1e', '#244d25', '#2d5e2b', '#387032', '#47823a', '#579242'];
      for (let i = 0; i < 165; i++) {
        const ang = rnd() * Math.PI * 2;
        const rad = Math.pow(rnd(), 0.62) * 102;
        const lx = cx + Math.cos(ang) * rad;
        const ly = cy + Math.sin(ang) * rad * 0.92;
        const rot = ang + (rnd() - 0.5) * 1.4;
        const lw = 11 + rnd() * 14;
        const lh = 5 + rnd() * 7;
        // Brighter leaves toward outer sunlit crown edge & top
        const sunBias = (1 - ly / h) * 0.5 + (rad / 102) * 0.35;
        const ci = Math.min(greens.length - 1, Math.max(0, Math.floor((rnd() * 0.55 + sunBias * 0.65) * greens.length)));
        g.save();
        g.translate(lx, ly);
        g.rotate(rot);
        g.fillStyle = greens[ci];
        g.beginPath();
        g.ellipse(0, 0, lw, lh, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      if (withBlossoms) {
        // Iconic Coimbatore Gulmohar (flame-of-the-forest) fiery orange-red petals
        const reds = ['#c9351e', '#e04f1f', '#f27824', '#f79c2d'];
        for (let i = 0; i < 52; i++) {
          const ang = rnd() * Math.PI * 2;
          const rad = 18 + Math.pow(rnd(), 0.55) * 86;
          const bx = cx + Math.cos(ang) * rad;
          const by = cy + Math.sin(ang) * rad * 0.88 - 10;
          g.fillStyle = reds[i % reds.length];
          g.beginPath();
          g.ellipse(bx, by, 5 + rnd() * 6, 4 + rnd() * 5, rnd() * Math.PI, 0, Math.PI * 2);
          g.fill();
        }
      }
    });

  const leafClusterTex = drawLeafCluster(false, 944);
  const gulmoharClusterTex = drawLeafCluster(true, 955);

  cachedPack = {
    asphaltCity,
    asphaltHighway,
    asphaltBump,
    asphaltNormal,
    asphaltRoughness,
    sidewalkNormal,
    facadeNormal,
    brickNormal,
    fabricNormal,
    fabricRoughness,
    sidewalkTile,
    curbPaint,
    routeRoads,
    routeCurbs,
    routeSidewalks,
    konguSoil,
    waterLake,
    autoSide,
    autoFront,
    autoBack,
    tnstcSide,
    tnstcFront,
    setcSide,
    setcFront,
    lorrySide,
    lorryRear,
    lorryFront,
    carSide,
    carFront,
    carRear,
    wheelRim,
    shutterDoor,
    facadeStyles,
    millBrick,
    glassTower,
    concretePier,
    coffeeMenu,
    awningStripe,
    shopAtlases,
    neonShopAtlas,
    neonMallFacade,
    clockFace,
    asphaltPlain,
    palmBark,
    treeBark,
    barkNormal,
    palmFrondTex,
    leafClusterTex,
    gulmoharClusterTex,
    barricadeTex,
    speedSignTex,
  };
  return cachedPack;
}
