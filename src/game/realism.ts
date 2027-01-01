import * as THREE from 'three';

export type RealismMood = 'morning' | 'evening' | 'monsoon' | 'night' | 'studio';

function seeded(i: number, salt = 1): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Draws layered volumetric-style cumulus / stratocumulus cloud banks
 * with sunlit rims and cool ambient undersides (no flat cartoon ellipses).
 */
export function drawAtmosphericClouds(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  mood: RealismMood,
  yMinFrac = 0.08,
  yMaxFrac = 0.56,
  banks = 8,
): void {
  const palette: Record<RealismMood, { body: string; lit: string; shade: string; alpha: number }> = {
    morning: { body: '248,250,255', lit: '255,252,240', shade: '166,192,222', alpha: 0.58 },
    evening: { body: '238,186,162', lit: '255,222,164', shade: '96,72,92', alpha: 0.54 },
    monsoon: { body: '108,120,134', lit: '158,172,186', shade: '42,50,62', alpha: 0.68 },
    night: { body: '38,54,84', lit: '72,98,136', shade: '12,18,32', alpha: 0.34 },
    studio: { body: '120,136,128', lit: '255,214,150', shade: '26,38,34', alpha: 0.3 },
  };
  const pal = palette[mood];

  g.save();
  // Soft high-altitude cirrus streaks
  const cirrusCount = mood === 'monsoon' ? 6 : 12;
  for (let i = 0; i < cirrusCount; i++) {
    const cx = seeded(i, 11) * w;
    const cy = h * (0.06 + seeded(i, 12) * 0.28);
    const rx = w * (0.08 + seeded(i, 13) * 0.14);
    const ry = h * (0.008 + seeded(i, 14) * 0.015);
    const cg = g.createRadialGradient(cx, cy, ry * 0.2, cx, cy, rx);
    cg.addColorStop(0, `rgba(${pal.lit},${pal.alpha * 0.22})`);
    cg.addColorStop(1, `rgba(${pal.lit},0)`);
    g.save();
    g.translate(cx, cy);
    g.scale(1, ry / rx);
    g.fillStyle = cg;
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Multi-puff cumulus banks sorted roughly top-to-bottom for aerial depth
  for (let b = 0; b < banks; b++) {
    const frac = banks > 1 ? b / (banks - 1) : 0.5;
    const baseX = (0.06 + seeded(b, 21) * 0.88) * w;
    const baseY = h * (yMinFrac + frac * (yMaxFrac - yMinFrac));
    const bankW = w * (0.1 + seeded(b, 22) * 0.16) * (0.65 + (1 - frac) * 0.45);
    const bankH = h * (0.055 + seeded(b, 23) * 0.065) * (0.7 + (1 - frac) * 0.4);
    const puffs = mood === 'monsoon' ? 14 : 11;

    // Under-shadow layer
    for (let p = 0; p < puffs; p++) {
      const px = baseX + (seeded(b * 31 + p, 31) - 0.5) * bankW;
      const py = baseY + bankH * 0.26 + (seeded(b * 31 + p, 32) - 0.5) * bankH * 0.35;
      const r = bankH * (0.48 + seeded(b * 31 + p, 33) * 0.58);
      const sg = g.createRadialGradient(px, py, r * 0.08, px, py, r);
      sg.addColorStop(0, `rgba(${pal.shade},${pal.alpha * 0.52})`);
      sg.addColorStop(0.55, `rgba(${pal.shade},${pal.alpha * 0.2})`);
      sg.addColorStop(1, `rgba(${pal.shade},0)`);
      g.fillStyle = sg;
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
    }

    // Mid body puffs
    for (let p = 0; p < puffs; p++) {
      const px = baseX + (seeded(b * 31 + p, 41) - 0.5) * bankW * 0.96;
      const py = baseY - (0.05 + seeded(b * 31 + p, 42) * 0.42) * bankH;
      const r = bankH * (0.42 + seeded(b * 31 + p, 43) * 0.52);
      const bg = g.createRadialGradient(px, py - r * 0.2, r * 0.05, px, py, r);
      bg.addColorStop(0, `rgba(${pal.body},${pal.alpha * 0.65})`);
      bg.addColorStop(0.6, `rgba(${pal.body},${pal.alpha * 0.24})`);
      bg.addColorStop(1, `rgba(${pal.body},0)`);
      g.fillStyle = bg;
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
    }

    // Sunlit crown highlights
    if (mood !== 'night') {
      for (let p = 0; p < 7; p++) {
        const px = baseX + (seeded(b * 31 + p, 51) - 0.5) * bankW * 0.72;
        const py = baseY - (0.28 + seeded(b * 31 + p, 52) * 0.42) * bankH;
        const r = bankH * (0.28 + seeded(b * 31 + p, 53) * 0.36);
        const lg = g.createRadialGradient(px, py, r * 0.04, px, py, r);
        lg.addColorStop(0, `rgba(${pal.lit},${pal.alpha * 0.75})`);
        lg.addColorStop(0.5, `rgba(${pal.lit},${pal.alpha * 0.26})`);
        lg.addColorStop(1, `rgba(${pal.lit},0)`);
        g.fillStyle = lg;
        g.beginPath();
        g.arc(px, py, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  g.restore();
}

/**
 * Draws a rich photographic-style sky dome canvas with Rayleigh/Mie horizon haze,
 * glowing solar scatter halo, layered volumetric-style clouds, distant Western Ghats
 * mist silhouettes, and twinkling starfield + glowing crescent moon at night.
 */
export function drawRealisticSkyDome(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  mood: RealismMood,
  options?: { sunX?: number; sunY?: number; ridges?: boolean },
): void {
  const grad = g.createLinearGradient(0, 0, 0, h);
  if (mood === 'morning') {
    grad.addColorStop(0.0, '#1f5ea8');
    grad.addColorStop(0.24, '#438fd4');
    grad.addColorStop(0.46, '#84bee9');
    grad.addColorStop(0.66, '#c7e2f4');
    grad.addColorStop(0.84, '#f0ecdc');
    grad.addColorStop(1.0, '#fff2cb');
  } else if (mood === 'evening') {
    grad.addColorStop(0.0, '#212d4a');
    grad.addColorStop(0.22, '#4b4764');
    grad.addColorStop(0.42, '#8b5e68');
    grad.addColorStop(0.6, '#c97c60');
    grad.addColorStop(0.77, '#ea9e62');
    grad.addColorStop(0.92, '#ffd08a');
    grad.addColorStop(1.0, '#ffe4b4');
  } else if (mood === 'night') {
    grad.addColorStop(0.0, '#040812');
    grad.addColorStop(0.32, '#0a1326');
    grad.addColorStop(0.62, '#132240');
    grad.addColorStop(0.86, '#1c2f50');
    grad.addColorStop(1.0, '#2a3d5a');
  } else if (mood === 'studio') {
    grad.addColorStop(0.0, '#0b1411');
    grad.addColorStop(0.48, '#13211c');
    grad.addColorStop(0.82, '#1c2f27');
    grad.addColorStop(1.0, '#28362a');
  } else {
    // Monsoon storm atmosphere
    grad.addColorStop(0.0, '#1e2733');
    grad.addColorStop(0.3, '#344150');
    grad.addColorStop(0.6, '#4f5e6e');
    grad.addColorStop(0.84, '#6d7b89');
    grad.addColorStop(1.0, '#88949f');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // Subtle horizontal atmospheric banding / Mie scattering near horizon
  if (mood === 'evening' || mood === 'morning') {
    const haze = g.createLinearGradient(0, h * 0.56, 0, h * 0.94);
    haze.addColorStop(0, mood === 'evening' ? 'rgba(255,168,108,0)' : 'rgba(255,248,220,0)');
    haze.addColorStop(0.6, mood === 'evening' ? 'rgba(255,196,132,0.28)' : 'rgba(255,250,230,0.3)');
    haze.addColorStop(1, mood === 'evening' ? 'rgba(244,186,138,0.42)' : 'rgba(255,248,224,0.36)');
    g.fillStyle = haze;
    g.fillRect(0, h * 0.56, w, h * 0.38);
  }

  // Stars & glowing moon halo at night
  if (mood === 'night') {
    for (let i = 0; i < 240; i++) {
      const sx = seeded(i, 7) * w;
      const sy = seeded(i, 8) * h * 0.62;
      const bright = seeded(i, 9);
      const sz = bright > 0.9 ? 2.4 : bright > 0.68 ? 1.7 : 1.1;
      g.fillStyle = bright > 0.85 ? 'rgba(255,244,214,0.92)' : `rgba(218,232,255,${0.28 + bright * 0.58})`;
      g.fillRect(sx, sy, sz, sz);
    }
    const mx = w * (options?.sunX ?? 0.68);
    const my = h * (options?.sunY ?? 0.23);
    const moonHalo = g.createRadialGradient(mx, my, 10, mx, my, h * 0.34);
    moonHalo.addColorStop(0, 'rgba(235,242,255,0.48)');
    moonHalo.addColorStop(0.22, 'rgba(130,164,225,0.2)');
    moonHalo.addColorStop(1, 'rgba(40,65,120,0)');
    g.fillStyle = moonHalo;
    g.fillRect(0, 0, w, h);

    // Crisp crescent moon
    g.save();
    g.beginPath();
    g.arc(mx, my, 22, 0, Math.PI * 2);
    g.fillStyle = '#fff6dc';
    g.fill();
    g.beginPath();
    g.arc(mx + 9, my - 5, 19, 0, Math.PI * 2);
    g.fillStyle = '#091124';
    g.fill();
    g.restore();
  }

  // Solar disc & realistic Mie scatter glare
  if (mood === 'morning' || mood === 'evening') {
    const sx = w * (options?.sunX ?? (mood === 'evening' ? 0.5 : 0.64));
    const sy = h * (options?.sunY ?? (mood === 'evening' ? 0.69 : 0.48));
    const bigGlow = g.createRadialGradient(sx, sy, 8, sx, sy, h * 0.66);
    if (mood === 'evening') {
      bigGlow.addColorStop(0.0, 'rgba(255,248,224,0.96)');
      bigGlow.addColorStop(0.08, 'rgba(255,216,142,0.82)');
      bigGlow.addColorStop(0.26, 'rgba(246,146,84,0.42)');
      bigGlow.addColorStop(0.6, 'rgba(218,108,82,0.14)');
      bigGlow.addColorStop(1.0, 'rgba(218,108,82,0)');
    } else {
      bigGlow.addColorStop(0.0, 'rgba(255,254,242,0.98)');
      bigGlow.addColorStop(0.1, 'rgba(255,240,188,0.68)');
      bigGlow.addColorStop(0.32, 'rgba(255,228,162,0.24)');
      bigGlow.addColorStop(1.0, 'rgba(255,228,162,0)');
    }
    g.fillStyle = bigGlow;
    g.fillRect(0, 0, w, h);

    // Subtle crisp horizontal anamorphic sun flare ribbon at golden hour
    if (mood === 'evening') {
      const streak = g.createLinearGradient(sx - w * 0.24, sy, sx + w * 0.24, sy);
      streak.addColorStop(0, 'rgba(255,204,132,0)');
      streak.addColorStop(0.5, 'rgba(255,232,178,0.34)');
      streak.addColorStop(1, 'rgba(255,204,132,0)');
      g.fillStyle = streak;
      g.fillRect(sx - w * 0.24, sy - 6, w * 0.48, 12);
    }
  } else if (mood === 'monsoon') {
    // Soft bright storm cloud break glow
    const sx = w * 0.46;
    const sy = h * 0.34;
    const stormGlow = g.createRadialGradient(sx, sy, 14, sx, sy, h * 0.5);
    stormGlow.addColorStop(0, 'rgba(208,220,232,0.32)');
    stormGlow.addColorStop(1, 'rgba(130,148,166,0)');
    g.fillStyle = stormGlow;
    g.fillRect(0, 0, w, h);
  }

  // Layered volumetric-style clouds
  drawAtmosphericClouds(
    g,
    w,
    h,
    mood,
    mood === 'monsoon' ? 0.08 : 0.12,
    mood === 'monsoon' ? 0.62 : 0.54,
    mood === 'monsoon' ? 11 : mood === 'night' ? 6 : 9,
  );

  // Subtle distant Western Ghats mist ridges for 360° outdoor horizon depth
  if (options?.ridges) {
    const ridgeColors: Record<RealismMood, [string, string]> = {
      morning: ['rgba(118,154,182,0.36)', 'rgba(84,122,126,0.48)'],
      evening: ['rgba(112,92,102,0.45)', 'rgba(64,58,68,0.62)'],
      monsoon: ['rgba(78,92,104,0.48)', 'rgba(54,66,76,0.66)'],
      night: ['rgba(20,32,54,0.6)', 'rgba(12,20,36,0.78)'],
      studio: ['rgba(18,30,26,0.5)', 'rgba(12,20,18,0.7)'],
    };
    const [farCol, nearCol] = ridgeColors[mood];
    const drawBand = (col: string, baseY: number, amp: number, freq: number, shift: number) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) {
        const u = x / w;
        const y =
          baseY -
          Math.abs(Math.sin(u * Math.PI * freq + shift)) * amp -
          Math.sin(u * Math.PI * freq * 2.4 + shift * 1.6) * amp * 0.28;
        g.lineTo(x, y);
      }
      g.lineTo(w, h);
      g.closePath();
      g.fill();
    };
    drawBand(farCol, h * 0.78, h * 0.08, 4.0, 0.5);
    drawBand(nearCol, h * 0.85, h * 0.055, 6.0, 1.8);
  }

  // Horizon aerial fog band softening the bottom seam
  const mist = g.createLinearGradient(0, h * 0.78, 0, h);
  if (mood === 'morning') {
    mist.addColorStop(0, 'rgba(206,228,242,0)');
    mist.addColorStop(1, 'rgba(214,230,238,0.55)');
  } else if (mood === 'evening') {
    mist.addColorStop(0, 'rgba(218,162,130,0)');
    mist.addColorStop(1, 'rgba(192,142,126,0.58)');
  } else if (mood === 'monsoon') {
    mist.addColorStop(0, 'rgba(92,108,120,0)');
    mist.addColorStop(1, 'rgba(94,108,120,0.68)');
  } else if (mood === 'night') {
    mist.addColorStop(0, 'rgba(16,28,50,0)');
    mist.addColorStop(1, 'rgba(18,30,52,0.7)');
  } else {
    mist.addColorStop(0, 'rgba(16,26,22,0)');
    mist.addColorStop(1, 'rgba(11,18,15,0.85)');
  }
  g.fillStyle = mist;
  g.fillRect(0, h * 0.78, w, h * 0.22);
}

/**
 * Generates a lightweight sky-matched PMREM environment map for chrome, clearcoat
 * paint, glass windshields, steel poles, and wet roads (single bake per mood!).
 */
export function createSkyEnvMap(
  renderer: THREE.WebGLRenderer,
  mood: RealismMood,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Equirectangular-like gradient dome sphere with matching sun/ground bounce
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  if (mood === 'morning') {
    grad.addColorStop(0.0, '#2c7ad2');
    grad.addColorStop(0.45, '#b8dcf6');
    grad.addColorStop(0.52, '#fff0c8');
    grad.addColorStop(0.62, '#7b7466');
    grad.addColorStop(1.0, '#3a342c');
  } else if (mood === 'evening') {
    grad.addColorStop(0.0, '#353e62');
    grad.addColorStop(0.38, '#a66b6e');
    grad.addColorStop(0.5, '#ffbb76');
    grad.addColorStop(0.62, '#5c463c');
    grad.addColorStop(1.0, '#261e1a');
  } else if (mood === 'monsoon') {
    grad.addColorStop(0.0, '#445464');
    grad.addColorStop(0.46, '#8da0b2');
    grad.addColorStop(0.52, '#a4b4c4');
    grad.addColorStop(0.62, '#3d454d');
    grad.addColorStop(1.0, '#22282e');
  } else if (mood === 'night') {
    grad.addColorStop(0.0, '#0c1830');
    grad.addColorStop(0.42, '#1d3156');
    grad.addColorStop(0.52, '#3b4a64');
    grad.addColorStop(0.62, '#222026');
    grad.addColorStop(1.0, '#0d0f14');
  } else {
    // Rich warm-key / cool-fill automotive showcase studio
    grad.addColorStop(0.0, '#1f302a');
    grad.addColorStop(0.38, '#3d4e46');
    grad.addColorStop(0.5, '#f4c882');
    grad.addColorStop(0.62, '#1a2420');
    grad.addColorStop(1.0, '#0d1411');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  const domeTex = new THREE.CanvasTexture(c);
  domeTex.colorSpace = THREE.SRGBColorSpace;
  const domeGeo = new THREE.SphereGeometry(20, 16, 12);
  const domeMat = new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Crisp emissive sun/softbox panels so metallic paint & chrome catch sharp realistic highlights!
  const keyGeo = new THREE.PlaneGeometry(6, 4);
  const keyCol =
    mood === 'morning'
      ? 0xfff6dc
      : mood === 'evening'
      ? 0xffc884
      : mood === 'monsoon'
      ? 0xc8d8e8
      : mood === 'night'
      ? 0x7da4e8
      : 0xffe4ad;
  const keyInt = mood === 'night' ? 1.8 : mood === 'monsoon' ? 2.4 : mood === 'studio' ? 3.8 : 4.2;
  const keyMat = new THREE.MeshBasicMaterial({ color: keyCol, side: THREE.DoubleSide });
  keyMat.color.multiplyScalar(keyInt);
  const keyPanel = new THREE.Mesh(keyGeo, keyMat);
  keyPanel.position.set(10, 7, 6);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  // Subtle cool opposite bounce card
  const fillCol = mood === 'evening' ? 0x8ea4d2 : mood === 'studio' ? 0x90d0ba : 0x8cbce8;
  const fillMat = new THREE.MeshBasicMaterial({ color: fillCol, side: THREE.DoubleSide });
  fillMat.color.multiplyScalar(mood === 'night' ? 0.9 : 1.5);
  const fillPanel = new THREE.Mesh(keyGeo, fillMat);
  fillPanel.position.set(-10, 5, -6);
  fillPanel.lookAt(0, 0, 0);
  envScene.add(fillPanel);

  // Warm overhead/rear strip for streetlamps or showroom rim
  const rimGeo = new THREE.PlaneGeometry(10, 2);
  const rimMat = new THREE.MeshBasicMaterial({
    color: mood === 'night' ? 0xffb858 : mood === 'studio' ? 0xf6d07a : 0xffffff,
    side: THREE.DoubleSide,
  });
  rimMat.color.multiplyScalar(mood === 'night' ? 2.4 : 1.6);
  const rimPanel = new THREE.Mesh(rimGeo, rimMat);
  rimPanel.position.set(0, 9, -8);
  rimPanel.lookAt(0, 0, 0);
  envScene.add(rimPanel);

  const rt = pmrem.fromScene(envScene, 0.035);
  domeGeo.dispose();
  domeMat.dispose();
  domeTex.dispose();
  keyGeo.dispose();
  keyMat.dispose();
  fillMat.dispose();
  rimGeo.dispose();
  rimMat.dispose();
  pmrem.dispose();

  return rt.texture;
}

/**
 * Shared soft radial oval contact-shadow CanvasTexture for grounding vehicles
 * and characters even when hardware shadow maps are disabled on mobile/Smooth mode.
 */
export function createContactShadowTex(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
  grad.addColorStop(0.0, 'rgba(6,8,10,0.72)');
  grad.addColorStop(0.45, 'rgba(8,10,12,0.42)');
  grad.addColorStop(0.75, 'rgba(10,12,14,0.14)');
  grad.addColorStop(1.0, 'rgba(10,12,14,0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft additive radial glow sprite texture for lamps, headlights, and taillights. */
export function createGlowSpriteTex(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.14, 'rgba(255,255,255,0.78)');
  grad.addColorStop(0.38, 'rgba(255,255,255,0.24)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface CityRoadUniforms {
  uWet: { value: number };
  uNight: { value: number };
  uHead: { value: THREE.Vector3 };
  uForward: { value: THREE.Vector2 };
  uSkyReflect: { value: THREE.Color };
}

/**
 * Zero-extra-pass analytic asphalt & monsoon puddle sheen shader for 360° Shift Mode.
 * Adds subtle macro tar variation, organic rain puddles with Fresnel sky reflection,
 * and warm headlight/streetlight road bounce at dusk, monsoon, and night.
 */
export function applyCityRoadShader(mat: THREE.MeshStandardMaterial, uniforms: CityRoadUniforms): void {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      'varying vec3 cityRoadPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ncityRoadPos = (modelMatrix * vec4(position, 1.0)).xyz;',
      );
    shader.fragmentShader =
      `varying vec3 cityRoadPos;
       uniform float uWet, uNight;
       uniform vec3 uHead, uSkyReflect;
       uniform vec2 uForward;\n` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `// Subtle macro asphalt tone variation so big slabs never look flat or tiled
         float mac = sin(cityRoadPos.x * 0.085) * cos(cityRoadPos.z * 0.072) * 0.5 + 0.5;
         float fine = sin(cityRoadPos.x * 0.31 + cityRoadPos.z * 0.27) * 0.5 + 0.5;
         outgoingLight *= mix(0.92, 1.06, mac * 0.7 + fine * 0.3);

         // Soft headlight beam pooling onto asphalt ahead of the player vehicle
         vec2 roff = cityRoadPos.xz - uHead.xz;
         float fwd = dot(roff, uForward);
         float lat = abs(dot(roff, vec2(-uForward.y, uForward.x)));
         float beam = smoothstep(0.6, 2.8, fwd) * (1.0 - smoothstep(7.0, 28.0, fwd)) *
           (1.0 - smoothstep(0.45 + max(0.0, fwd) * 0.08, 1.5 + max(0.0, fwd) * 0.26, lat));
         float duskAmt = uNight * 0.95 + uWet * 0.35 + 0.1;
         outgoingLight += vec3(1.0, 0.84, 0.54) * beam * duskAmt * 0.78;

         // Analytic puddle sheen during monsoon rain (zero extra render target!)
         if (uWet > 0.01) {
           float puddle = smoothstep(0.44, 0.76, sin(cityRoadPos.x * 0.14 + 0.8) * cos(cityRoadPos.z * 0.11 - 0.5) * 0.5 + 0.5 + (fine - 0.5) * 0.16);
           float fres = pow(clamp(1.0 - max(dot(normalize(vViewPosition), vec3(0.0, 1.0, 0.0)), 0.0), 0.0, 1.0), 2.5);
           outgoingLight *= mix(0.84, 0.54, puddle * uWet);
           vec3 skyBounce = uSkyReflect * (0.38 + 0.82 * fres);
           float lampPool = pow(0.5 + 0.5 * cos(cityRoadPos.z * 0.22), 4.0) * pow(0.5 + 0.5 * cos(cityRoadPos.x * 0.22), 2.0);
           outgoingLight += (skyBounce * (0.28 + 0.72 * puddle) + vec3(0.95, 0.72, 0.38) * lampPool * (0.18 + 0.24 * fres) * (0.4 + puddle)) * uWet;
         }
         #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => 'kovai_city_road_realism_v1';
  mat.needsUpdate = true;
}
