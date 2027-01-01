import * as THREE from 'three';
import {
  PartBatch,
  buildPedestrian,
  canvasTexture,
  signTexture,
} from './models';
import { getTexturePack } from './textures';

const PI = Math.PI;

export type SmartPedRole = 'vendor' | 'shopper' | 'commuter' | 'stroller';

export interface SmartPedActor {
  group: THREE.Group;
  torso: THREE.Object3D | null;
  head: THREE.Object3D | null;
  shL: THREE.Object3D | null;
  shR: THREE.Object3D | null;
  hipL: THREE.Object3D | null;
  hipR: THREE.Object3D | null;
  role: SmartPedRole;
  phase: number;
  anchorZ: number;
  minZ: number;
  maxZ: number;
  dir: number;
  speed: number;
  walkPos: number;
  pauseLeft: number;
  baseRotY: number;
  roadS: number;
}

export interface GandhipuramAssets {
  ready: boolean;
  shutterMat: THREE.MeshStandardMaterial;
  shopInteriorMat: THREE.MeshStandardMaterial;
  aptMatA: THREE.MeshStandardMaterial;
  aptMatB: THREE.MeshStandardMaterial;
  aptMatC: THREE.MeshStandardMaterial;
  wallTerraMat: THREE.MeshStandardMaterial;
  wallCreamMat: THREE.MeshStandardMaterial;
  wallPinkMat: THREE.MeshStandardMaterial;
  trunkBandMat: THREE.MeshStandardMaterial;
  barkDarkMat: THREE.MeshStandardMaterial;
  foliageDeepMat: THREE.MeshStandardMaterial;
  foliageSunMat: THREE.MeshStandardMaterial;
  bougainvilleaMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  bulbWarmMat: THREE.MeshBasicMaterial;
  emberMat: THREE.MeshBasicMaterial;
  flameMat: THREE.MeshBasicMaterial;
  starPinkMat: THREE.MeshBasicMaterial;
  starGoldMat: THREE.MeshBasicMaterial;
  asphaltMat: THREE.MeshStandardMaterial;
  curbMat: THREE.MeshStandardMaterial;
  zebraMat: THREE.MeshBasicMaterial;
  signs: Record<string, THREE.MeshLambertMaterial>;
  menuMat: THREE.MeshLambertMaterial;
}

let cached: GandhipuramAssets | null = null;
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 8);
const unitSphere = new THREE.SphereGeometry(1, 9, 7);
unitBox.userData.shared = true;
unitCyl.userData.shared = true;
unitSphere.userData.shared = true;

function makeShutterTex(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#9aa5b0';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      g.fillStyle = '#b4c0cc';
      g.fillRect(0, y, w, 3);
      g.fillStyle = '#6f7982';
      g.fillRect(0, y + 5, w, 3);
    }
    // Red hand-painted shutter stripe accent
    g.fillStyle = 'rgba(182,42,38,0.65)';
    g.fillRect(0, h - 22, w, 10);
    // Lock latches
    g.fillStyle = '#2d3338';
    g.fillRect(22, h - 10, 12, 8);
    g.fillRect(w - 34, h - 10, 12, 8);
  });
}

function makeShopInteriorTex(): THREE.CanvasTexture {
  return canvasTexture(256, 128, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#fff2cf');
    bg.addColorStop(1, '#e8cfa0');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Bright tube-light ceiling bar
    g.fillStyle = '#ffffff';
    g.fillRect(16, 4, w - 32, 8);

    // Stacked colorful Indian grocery/bakery/medical shelves
    const itemCols = ['#e53e3e', '#f6ad55', '#ecc94b', '#48bb78', '#4299e1', '#ed64a6', '#f7fafc', '#dd6b20'];
    for (let row = 0; row < 4; row++) {
      const sy = 22 + row * 24;
      g.fillStyle = '#5a4636';
      g.fillRect(4, sy + 18, w - 8, 4);
      let x = 8;
      while (x < w - 12) {
        const bw = 9 + ((x * 7 + row * 13) % 10);
        const bh = 11 + ((x * 3 + row * 5) % 6);
        g.fillStyle = itemCols[(x + row * 3) % itemCols.length];
        g.fillRect(x, sy + 18 - bh, bw, bh);
        x += bw + 3;
      }
    }
  });
}

function makeApartmentTex(baseHex: string, trimHex: string, winGlowHex: string): THREE.CanvasTexture {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, w, h);

    // Subtle weathered plaster grain & rain streaks (real Indian concrete!)
    for (let i = 0; i < 650; i++) {
      const px = (i * 97) % w;
      const py = (i * 173) % h;
      g.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.035)' : 'rgba(255,250,240,0.03)';
      g.fillRect(px, py, 6 + (i % 12), 4 + (i % 8));
    }
    for (let sx = 0; sx < w; sx += 44) {
      const streak = g.createLinearGradient(0, 0, 0, h * 0.45);
      streak.addColorStop(0, 'rgba(30,22,18,0.14)');
      streak.addColorStop(1, 'rgba(30,22,18,0)');
      g.fillStyle = streak;
      g.fillRect(sx, 0, 6, h * 0.45);
    }

    // 5 realistic floors with concrete slab bands, recessed balconies, sunshades, AC units & warm lit dusk windows
    const floors = 5;
    const fh = h / floors;
    for (let f = 0; f < floors; f++) {
      const y = f * fh;
      // Floor slab trim + underside shadow
      g.fillStyle = trimHex;
      g.fillRect(0, y, w, 9);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(0, y + 9, w, 6);

      // 4 residential bays per floor
      for (let c = 0; c < 4; c++) {
        const bx = c * (w / 4);
        const wx = bx + 20;
        const wy = y + 24;
        const ww = 68;
        const wh = 48;
        const lit = (f * 5 + c * 3) % 4 !== 0;

        // Subtle recessed bay panel
        g.fillStyle = 'rgba(0,0,0,0.06)';
        g.fillRect(bx + 10, y + 14, w / 4 - 20, fh - 20);

        // Chajja concrete sunshade + cast shadow
        g.fillStyle = 'rgba(0,0,0,0.26)';
        g.fillRect(wx - 4, wy - 2, ww + 8, 9);
        g.fillStyle = trimHex;
        g.fillRect(wx - 8, wy - 10, ww + 16, 9);

        // Window frame + interior dusk curtains/glow
        g.fillStyle = '#2d2825';
        g.fillRect(wx - 3, wy - 2, ww + 6, wh + 4);
        if (lit) {
          const wg = g.createLinearGradient(0, wy, 0, wy + wh);
          wg.addColorStop(0, winGlowHex);
          wg.addColorStop(1, '#cf8f48');
          g.fillStyle = wg;
        } else {
          g.fillStyle = '#283645';
        }
        g.fillRect(wx, wy, ww, wh);
        // Curtain folds
        g.fillStyle = lit ? 'rgba(180,100,50,0.22)' : 'rgba(12,18,26,0.3)';
        g.fillRect(wx, wy, 14, wh);
        g.fillRect(wx + ww - 14, wy, 14, wh);
        // Steel grillwork mullions
        g.fillStyle = 'rgba(26,28,32,0.72)';
        g.fillRect(wx + ww * 0.5 - 1, wy, 3, wh);
        g.fillRect(wx + ww * 0.25 - 1, wy, 2, wh);
        g.fillRect(wx + ww * 0.75 - 1, wy, 2, wh);
        g.fillRect(wx, wy + wh * 0.5, ww, 2);

        // Window sill ledge
        g.fillStyle = trimHex;
        g.fillRect(wx - 5, wy + wh + 2, ww + 10, 5);

        // Occasional AC outdoor unit beside window
        if ((f + c) % 3 === 1) {
          g.fillStyle = '#dfe3e8';
          g.fillRect(wx + ww + 8, wy + 18, 22, 18);
          g.fillStyle = '#434a52';
          g.beginPath();
          g.arc(wx + ww + 16, wy + 27, 6, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  });
}

function makeTrunkBandTex(): THREE.CanvasTexture {
  return canvasTexture(64, 128, (g, w, h) => {
    // Classic Indian municipal painted tree trunk: upper brown bark, white band, red-terracotta band, brown root!
    g.fillStyle = '#5c402c';
    g.fillRect(0, 0, w, 34);
    g.fillStyle = '#f2eee4';
    g.fillRect(0, 34, w, 30);
    g.fillStyle = '#c43e2b';
    g.fillRect(0, 64, w, 30);
    g.fillStyle = '#f2eee4';
    g.fillRect(0, 94, w, 20);
    g.fillStyle = '#4e3524';
    g.fillRect(0, 114, w, 14);
    // Subtle vertical bark streaks
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 3; x < w; x += 9) {
      g.fillRect(x, 0, 2, h);
    }
  });
}

function makeMenuBoardTex(): THREE.CanvasTexture {
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#8b1616';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffd54a';
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#ffd54a';
    g.font = 'bold 24px sans-serif';
    g.textAlign = 'center';
    g.fillText('FAST FOOD · ஃபாஸ்ட் ஃபுட்', w / 2, 34);
    g.fillStyle = '#fff9e6';
    g.font = 'bold 17px sans-serif';
    g.fillText('Kothu Parotta  ₹90', w / 2, 62);
    g.fillText('Egg Noodles    ₹80', w / 2, 84);
    g.fillText('Gobi 65        ₹70', w / 2, 106);
  });
}

/** Horizontal alternating yellow-and-black block stripe texture for BoxGeometry curbs & medians! */
export function makeHorizontalCurbTex(): THREE.CanvasTexture {
  const tex = canvasTexture(256, 64, (g, w, h) => {
    // 2 full cycles per repeat: crisp bold yellow / deep charcoal blocks
    g.fillStyle = '#f5be18';
    g.fillRect(0, 0, w * 0.5, h);
    g.fillStyle = '#181b20';
    g.fillRect(w * 0.5, 0, w * 0.5, h);
    // Subtle concrete bevel & roadside lower dust
    g.fillStyle = 'rgba(255,250,210,0.28)';
    g.fillRect(0, 0, w * 0.5, 7);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(w * 0.5, 0, w * 0.5, 7);
    const dust = g.createLinearGradient(0, h * 0.6, 0, h);
    dust.addColorStop(0, 'rgba(38,30,22,0)');
    dust.addColorStop(1, 'rgba(38,30,22,0.34)');
    g.fillStyle = dust;
    g.fillRect(0, h * 0.6, w, h * 0.4);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeCurbStripeTex(): THREE.CanvasTexture {
  return makeHorizontalCurbTex();
}

function makeZebraTex(): THREE.CanvasTexture {
  return canvasTexture(256, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(244,240,228,0.88)';
    for (let x = 8; x < w; x += 40) {
      g.fillRect(x, 4, 22, h - 8);
    }
  });
}

export function getGandhipuramAssets(): GandhipuramAssets {
  if (cached) return cached;
  const makeSignMat = (text: string, bg: string, fg: string) =>
    new THREE.MeshLambertMaterial({
      map: signTexture(text, bg, fg),
      emissive: new THREE.Color(bg),
      emissiveIntensity: 0.22,
    });

  const aptTexA = makeApartmentTex('#d7a57b', '#f2e0c9', '#ffe1a1');
  const aptTexB = makeApartmentTex('#e4cfa9', '#f6ecdc', '#ffd890');
  const aptTexC = makeApartmentTex('#c98d7e', '#efd5cc', '#ffdc96');
  aptTexA.wrapS = aptTexA.wrapT = THREE.RepeatWrapping;
  aptTexB.wrapS = aptTexB.wrapT = THREE.RepeatWrapping;
  aptTexC.wrapS = aptTexC.wrapT = THREE.RepeatWrapping;

  const curbTex = makeCurbStripeTex();
  curbTex.wrapS = curbTex.wrapT = THREE.RepeatWrapping;

  const pack = getTexturePack();
  const shopIntTex = makeShopInteriorTex();
  cached = {
    ready: true,
    shutterMat: new THREE.MeshStandardMaterial({ map: makeShutterTex(), roughness: 0.44, metalness: 0.62, envMapIntensity: 1.15 }),
    shopInteriorMat: new THREE.MeshStandardMaterial({
      map: shopIntTex,
      emissive: new THREE.Color(0xffdfa8),
      emissiveMap: shopIntTex,
      emissiveIntensity: 0.48,
      roughness: 0.7,
    }),
    aptMatA: new THREE.MeshStandardMaterial({ map: aptTexA, normalMap: pack.facadeNormal, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.84, metalness: 0.04 }),
    aptMatB: new THREE.MeshStandardMaterial({ map: aptTexB, normalMap: pack.facadeNormal, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.84, metalness: 0.04 }),
    aptMatC: new THREE.MeshStandardMaterial({ map: aptTexC, normalMap: pack.facadeNormal, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.84, metalness: 0.04 }),
    wallTerraMat: new THREE.MeshStandardMaterial({ color: 0xd06d4e, normalMap: pack.facadeNormal, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.88 }),
    wallCreamMat: new THREE.MeshStandardMaterial({ color: 0xe6dac4, normalMap: pack.facadeNormal, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.86 }),
    wallPinkMat: new THREE.MeshStandardMaterial({ color: 0xd49c8e, normalMap: pack.facadeNormal, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.88 }),
    trunkBandMat: new THREE.MeshStandardMaterial({ map: makeTrunkBandTex(), normalMap: pack.barkNormal, normalScale: new THREE.Vector2(0.65, 0.65), roughness: 0.9 }),
    barkDarkMat: new THREE.MeshStandardMaterial({ color: 0x513825, normalMap: pack.barkNormal, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.94 }),
    foliageDeepMat: new THREE.MeshStandardMaterial({ color: 0x24562a, roughness: 0.84 }),
    foliageSunMat: new THREE.MeshStandardMaterial({ color: 0x3b7635, roughness: 0.8 }),
    bougainvilleaMat: new THREE.MeshStandardMaterial({ color: 0xd92f7f, roughness: 0.72 }),
    ironMat: new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.36, metalness: 0.78, envMapIntensity: 1.25 }),
    bulbWarmMat: new THREE.MeshBasicMaterial({ color: 0xffe49a }),
    emberMat: new THREE.MeshBasicMaterial({ color: 0xff5a18 }),
    flameMat: new THREE.MeshBasicMaterial({ color: 0xff8c24 }),
    starPinkMat: new THREE.MeshBasicMaterial({ color: 0xff6da8 }),
    starGoldMat: new THREE.MeshBasicMaterial({ color: 0xffd15c }),
    asphaltMat: new THREE.MeshStandardMaterial({ color: 0x3c3e43, normalMap: pack.asphaltNormal, normalScale: new THREE.Vector2(0.35, 0.35), roughnessMap: pack.asphaltRoughness, roughness: 0.9, metalness: 0.06 }),
    curbMat: new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.8 }),
    zebraMat: new THREE.MeshBasicMaterial({ map: makeZebraTex(), transparent: true, depthWrite: false }),
    menuMat: new THREE.MeshLambertMaterial({
      map: makeMenuBoardTex(),
      emissive: new THREE.Color(0x52120c),
      emissiveIntensity: 0.35,
    }),
    signs: {
      paniPuri: makeSignMat('பானி பூரி & சாட் · PANI PURI', '#116b43', '#ffe473'),
      corn: makeSignMat('சுட்ட சோளம் · HOT CORN', '#a64312', '#fff0a8'),
      fastFood: makeSignMat('ஃபாஸ்ட் ஃபுட் · FAST FOOD', '#a4181e', '#ffe066'),
      veg: makeSignMat('காய்கறி & மசாலா · FRESH VEG', '#d85c16', '#fff8d9'),
      clothes: makeSignMat('ஆடைகள் சந்தை · GARMENTS', '#1d4f9c', '#ffe999'),
      medical: makeSignMat('மருந்தகம் · KOVAI MEDICALS', '#167a44', '#ffffff'),
      silks: makeSignMat('சரவணா சில்க்ஸ் · SILKS', '#b02460', '#ffe38a'),
      bakery: makeSignMat('கோவை பேக்கரி · BAKERY', '#d97816', '#ffffff'),
      fruits: makeSignMat('பழமுதிர் நிலையம் · FRUITS', '#1e5e96', '#ffef99'),
      busStop: makeSignMat('காந்திபுரம் நிறுத்தம் · BUS STOP', '#1971c2', '#ffffff'),
      finish: makeSignMat('டவுன் ஹால் · TOWN HALL FINISH', '#8f1e22', '#ffe07a'),
      start: makeSignMat('காந்திபுரம் · GANDHIPURAM', '#136b47', '#ffe27a'),
    },
  };
  return cached;
}

function addBox(
  parent: THREE.Object3D,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(unitBox, mat);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

function hash01(seed: number, n: number): number {
  const v = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Authentic South Indian municipal avenue tree with red/white painted lower trunk,
 * concrete planter, 5 dramatic forked arching limbs, and lush layered foliage canopy.
 */
export function buildMunicipalTree(x: number, z: number, seed = 1, baseY = 0.16, castShadow = true): THREE.Group {
  const A = getGandhipuramAssets();
  const g = new THREE.Group();
  g.position.set(x, baseY, z);

  // Sidewalk concrete planter curb rim
  const rim = new THREE.Mesh(unitBox, A.wallCreamMat);
  rim.scale.set(1.55, 0.24, 1.55);
  rim.position.y = 0.12;
  g.add(rim);

  // Painted lower trunk base (brown -> white -> terracotta -> white)
  const bandH = 2.15;
  const baseTrunk = new THREE.Mesh(unitCyl, A.trunkBandMat);
  baseTrunk.scale.set(0.32, bandH, 0.32);
  baseTrunk.position.y = bandH * 0.5;
  baseTrunk.castShadow = castShadow;
  baseTrunk.receiveShadow = castShadow;
  g.add(baseTrunk);

  // Upper dark gnarled trunk extending up into main fork
  const upperH = 1.65 + hash01(seed, 1) * 0.7;
  const leanX = (hash01(seed, 2) - 0.5) * 0.35;
  const leanZ = (hash01(seed, 3) - 0.5) * 0.35;
  const upper = new THREE.Mesh(unitCyl, A.barkDarkMat);
  upper.scale.set(0.24, upperH, 0.24);
  upper.position.set(leanX * 0.4, bandH + upperH * 0.46, leanZ * 0.4);
  upper.rotation.set(leanZ * 0.22, 0, -leanX * 0.22);
  upper.castShadow = castShadow;
  g.add(upper);

  // 6 dramatic forked branches arching outward overhead with dense multi-layered leafy crowns
  const forkY = bandH + upperH * 0.85;
  const up = new THREE.Vector3(0, 1, 0);
  const start = new THREE.Vector3(leanX * 0.7, forkY, leanZ * 0.7);
  const midLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f6831, roughness: 0.85 });
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * PI * 2 + hash01(seed, 10 + i) * 0.42;
    const spread = 2.0 + hash01(seed, 20 + i) * 1.25;
    const rise = 2.0 + hash01(seed, 30 + i) * 1.15;
    const end = new THREE.Vector3(
      start.x + Math.cos(ang) * spread,
      forkY + rise,
      start.z + Math.sin(ang) * spread,
    );
    const dir = end.clone().sub(start);
    const len = dir.length();
    const limb = new THREE.Mesh(unitCyl, A.barkDarkMat);
    limb.scale.set(0.14, len, 0.14);
    limb.position.copy(start).addScaledVector(dir, 0.5);
    limb.quaternion.setFromUnitVectors(up, dir.normalize());
    g.add(limb);

    // 3 organic overlapping foliage puffs per limb for full, fluffy, realistic South Indian rain tree canopy
    for (let k = 0; k < 3; k++) {
      const mat = k === 0 ? A.foliageDeepMat : k === 1 ? midLeafMat : A.foliageSunMat;
      const puff = new THREE.Mesh(unitSphere, mat);
      const sx = 1.45 + hash01(seed, 40 + i * 5 + k) * 0.75;
      const sy = 1.05 + hash01(seed, 50 + i * 5 + k) * 0.55;
      const sz = 1.4 + hash01(seed, 60 + i * 5 + k) * 0.75;
      puff.scale.set(sx, sy, sz);
      puff.position.set(
        end.x + (k - 1) * Math.cos(ang) * 0.48 + (hash01(seed, 70 + i * 3 + k) - 0.5) * 0.55,
        end.y + 0.15 + k * 0.48,
        end.z + (k - 1) * Math.sin(ang) * 0.48 + (hash01(seed, 80 + i * 3 + k) - 0.5) * 0.55,
      );
      puff.receiveShadow = true;
      g.add(puff);
    }
  }

  // Full domed crown clusters unifying the canopy from street level & high angles
  for (let c = 0; c < 3; c++) {
    const crown = new THREE.Mesh(unitSphere, c === 2 ? A.foliageSunMat : c === 1 ? midLeafMat : A.foliageDeepMat);
    crown.scale.set(2.95 - c * 0.45, 1.55 + c * 0.25, 2.75 - c * 0.4);
    crown.position.set(
      leanX + (c - 1) * 0.65,
      forkY + 2.85 + c * 0.72,
      leanZ + (c === 1 ? 0.5 : -0.35),
    );
    g.add(crown);
  }
  return g;
}

/** Lush roadside bougainvillea shrub with vibrant pink/magenta blossom clusters */
export function buildBougainvilleaBush(x: number, z: number, seed = 1, baseY = 0.16): THREE.Group {
  const A = getGandhipuramAssets();
  const g = new THREE.Group();
  g.position.set(x, baseY, z);
  for (let i = 0; i < 3; i++) {
    const bush = new THREE.Mesh(unitSphere, i % 2 === 0 ? A.foliageDeepMat : A.foliageSunMat);
    const r = 0.45 + hash01(seed, i) * 0.28;
    bush.scale.set(r * 1.35, r * 0.92, r * 1.1);
    bush.position.set((i - 1) * 0.42, r * 0.65, (hash01(seed, 10 + i) - 0.5) * 0.28);
    g.add(bush);
    const bloom = new THREE.Mesh(unitSphere, A.bougainvilleaMat);
    bloom.scale.setScalar(0.18 + hash01(seed, 20 + i) * 0.08);
    bloom.position.set((i - 1) * 0.42 + 0.12, r * 1.05, 0.22);
    g.add(bloom);
  }
  return g;
}

function makeSmartPed(
  seed: number,
  role: SmartPedRole,
  x: number,
  y: number,
  z: number,
  baseRotY: number,
  roadS: number,
  minZ = z - 4,
  maxZ = z + 4,
): SmartPedActor {
  const ped = buildPedestrian(seed);
  ped.position.set(x, y, z);
  ped.rotation.y = baseRotY;
  return {
    group: ped,
    torso: ped.getObjectByName('torso') || null,
    head: ped.getObjectByName('head') || null,
    shL: ped.getObjectByName('shL') || null,
    shR: ped.getObjectByName('shR') || null,
    hipL: ped.getObjectByName('hipL') || null,
    hipR: ped.getObjectByName('hipR') || null,
    role,
    phase: hash01(seed, 7) * PI * 2,
    anchorZ: z,
    minZ,
    maxZ,
    dir: seed % 2 === 0 ? 1 : -1,
    speed: role === 'stroller' ? 1.15 + hash01(seed, 11) * 0.5 : 0.72 + hash01(seed, 12) * 0.35,
    walkPos: 0,
    pauseLeft: role === 'shopper' ? 1.5 + hash01(seed, 13) * 2.5 : 0,
    baseRotY,
    roadS,
  };
}

/** 1. Street Food: Pani Puri & Chaat Stall */
export function makePaniPuriStall(
  g: THREE.Group,
  b: PartBatch,
  smartPeds: SmartPedActor[],
  smoke: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }>,
  x: number,
  z: number,
  side: number,
  seed: number,
  roadS: number,
): void {
  const A = getGandhipuramAssets();
  const face = side > 0 ? -1 : 1; // face toward road
  const stall = new THREE.Group();
  stall.position.set(x, 0.16, z);
  stall.rotation.y = side > 0 ? -PI / 2 : PI / 2;

  // Cart base & green painted steel body
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0x16744c, roughness: 0.65 }), 0, 0.48, 0, 2.5, 0.88, 1.05);
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xd8dee4, roughness: 0.35, metalness: 0.65 }), 0, 0.96, 0, 2.6, 0.08, 1.15);

  // Glass snack showcase full of golden crispy puris!
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xdaf0ff, transparent: true, opacity: 0.45, roughness: 0.12 }), -0.45, 1.25, 0.1, 1.15, 0.52, 0.58);
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xe6a636, roughness: 0.85 }), -0.45, 1.14, 0.1, 0.92, 0.24, 0.42);

  // Red-cloth terracotta matka pot for spicy pani puri water
  const pot = new THREE.Mesh(unitSphere, new THREE.MeshStandardMaterial({ color: 0xc92b28, roughness: 0.78 }));
  pot.scale.set(0.24, 0.28, 0.24);
  pot.position.set(0.62, 1.22, 0.12);
  stall.add(pot);

  // Chutney steel bowls
  for (const bx of [0.22, 0.92]) {
    const bowl = new THREE.Mesh(unitCyl, new THREE.MeshStandardMaterial({ color: 0xdce3e8, metalness: 0.75, roughness: 0.25 }));
    bowl.scale.set(0.14, 0.1, 0.14);
    bowl.position.set(bx, 1.04, 0.24);
    stall.add(bowl);
  }

  // Canopy poles & vibrant green-orange striped roof
  for (const px of [-1.22, 1.22]) {
    for (const pz of [-0.46, 0.46]) {
      addBox(stall, A.ironMat, px, 1.55, pz, 0.05, 1.45, 0.05);
    }
  }
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xe86b1a, roughness: 0.75 }), 0, 2.26, 0.08, 2.85, 0.1, 1.55, 0.16);
  // Warm hanging bulb & glowing signboard
  addBox(stall, A.bulbWarmMat, 0, 2.08, 0.42, 0.12, 0.12, 0.12);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.48), A.signs.paniPuri);
  sign.position.set(0, 2.52, 0.56);
  stall.add(sign);

  // 2 plastic red/blue stools attached directly inside stall local space (never floats into road!)
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xd63636, roughness: 0.65 }), -0.55, 0.21, 0.85, 0.34, 0.42, 0.34);
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0x286ec2, roughness: 0.65 }), 0.55, 0.21, 0.85, 0.34, 0.42, 0.34);
  void b;

  g.add(stall);
  void smoke;

  // Vendor behind stall
  const vendor = makeSmartPed(seed + 11, 'vendor', x - face * 0.95, 0.16, z, side > 0 ? -PI / 2 : PI / 2, roadS);
  g.add(vendor.group);
  smartPeds.push(vendor);
  // Customer enjoying pani puri
  const buyer = makeSmartPed(seed + 19, 'shopper', x + face * 0.82, 0.16, z + 0.12, side > 0 ? PI / 2 : -PI / 2, roadS, z - 0.4, z + 0.4);
  g.add(buyer.group);
  smartPeds.push(buyer);
}

/** 2. Street Food: Roasted Corn / Bhutta Pushcart with glowing embers & smoke */
export function makeCornShop(
  g: THREE.Group,
  smartPeds: SmartPedActor[],
  smoke: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }>,
  x: number,
  z: number,
  side: number,
  seed: number,
  roadS: number,
): void {
  const A = getGandhipuramAssets();
  const face = side > 0 ? -1 : 1;
  const cart = new THREE.Group();
  cart.position.set(x, 0.16, z);
  cart.rotation.y = side > 0 ? -PI / 2 : PI / 2;

  // Wooden pushcart + 4 spoked-look wheels
  addBox(cart, new THREE.MeshStandardMaterial({ color: 0xb8521e, roughness: 0.8 }), 0, 0.65, 0, 1.85, 0.56, 0.92);
  for (const wx of [-0.72, 0.72]) {
    for (const wz of [-0.46, 0.46]) {
      const wheel = new THREE.Mesh(unitCyl, A.ironMat);
      wheel.scale.set(0.26, 0.08, 0.26);
      wheel.rotation.x = PI / 2;
      wheel.position.set(wx, 0.26, wz);
      cart.add(wheel);
    }
  }
  // Glowing orange charcoal ember grill bed
  addBox(cart, A.ironMat, -0.35, 1.0, 0.05, 0.78, 0.18, 0.56);
  addBox(cart, A.emberMat, -0.35, 1.1, 0.05, 0.64, 0.04, 0.42);
  // Golden corn cobs roasting on grate
  const cornMat = new THREE.MeshStandardMaterial({ color: 0xf4be26, roughness: 0.75 });
  for (let i = 0; i < 4; i++) {
    const cob = new THREE.Mesh(unitCyl, cornMat);
    cob.scale.set(0.045, 0.28, 0.045);
    cob.rotation.z = PI / 2;
    cob.position.set(-0.46 + (i % 2) * 0.28, 1.16, -0.06 + Math.floor(i / 2) * 0.18);
    cart.add(cob);
  }
  // Raw green-husked corn pile
  const huskMat = new THREE.MeshStandardMaterial({ color: 0x4f9438, roughness: 0.86 });
  for (let i = 0; i < 3; i++) {
    const raw = new THREE.Mesh(unitCyl, huskMat);
    raw.scale.set(0.055, 0.34, 0.055);
    raw.rotation.set(0.2, i * 0.6, PI / 2 - 0.18);
    raw.position.set(0.45, 0.98 + i * 0.07, 0.04);
    cart.add(raw);
  }
  // Bright umbrella canopy + signboard
  const pole = new THREE.Mesh(unitCyl, A.ironMat);
  pole.scale.set(0.04, 2.15, 0.04);
  pole.position.set(0, 1.45, 0);
  cart.add(pole);
  const umb = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.52, 8), new THREE.MeshStandardMaterial({ color: 0xd93a2b, roughness: 0.72 }));
  umb.position.set(0, 2.58, 0);
  cart.add(umb);
  addBox(cart, A.bulbWarmMat, 0, 2.25, 0.35, 0.11, 0.11, 0.11);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.44), A.signs.corn);
  sign.position.set(0, 0.68, 0.48);
  cart.add(sign);

  // Rising smoke wisps from charcoal brazier
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe6e0d6, transparent: true, opacity: 0.32, depthWrite: false });
  for (let sk = 0; sk < 2; sk++) {
    const puff = new THREE.Mesh(unitSphere, smokeMat);
    puff.scale.setScalar(0.18);
    puff.position.set(-0.35, 1.38 + sk * 0.4, 0.05);
    cart.add(puff);
    smoke.push({ mesh: puff, baseY: 1.3, phase: seed * 0.4 + sk * 1.9 });
  }
  g.add(cart);

  const vendor = makeSmartPed(seed + 23, 'vendor', x - face * 0.85, 0.16, z, side > 0 ? -PI / 2 : PI / 2, roadS);
  g.add(vendor.group);
  smartPeds.push(vendor);
}

/** 3. Street Food: Fast Food / Kothu Parotta & Noodles Stall */
export function makeFastFoodStall(
  g: THREE.Group,
  b: PartBatch,
  smartPeds: SmartPedActor[],
  smoke: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }>,
  x: number,
  z: number,
  side: number,
  seed: number,
  roadS: number,
): void {
  const A = getGandhipuramAssets();
  const face = side > 0 ? -1 : 1;
  const stall = new THREE.Group();
  stall.position.set(x, 0.16, z);
  stall.rotation.y = side > 0 ? -PI / 2 : PI / 2;

  // Stainless cooking counter & bright red lower skirt
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xb61c22, roughness: 0.62 }), 0, 0.5, 0, 3.2, 0.96, 1.15);
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.32, metalness: 0.72 }), 0, 1.0, 0, 3.3, 0.08, 1.25);

  // Hot flat tawa + wok burner flame glow
  addBox(stall, A.ironMat, -0.65, 1.08, 0.05, 0.95, 0.08, 0.75);
  addBox(stall, A.flameMat, 0.58, 1.12, 0.04, 0.42, 0.09, 0.42);
  // Glass beverage fridge at end of counter
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xe6f2ff, emissive: 0x3b6e9c, emissiveIntensity: 0.35, roughness: 0.2 }), 1.28, 1.48, -0.15, 0.58, 0.92, 0.55);

  // Overhead canopy + glowing menu board & main signboard
  for (const px of [-1.58, 1.58]) {
    for (const pz of [-0.52, 0.52]) {
      addBox(stall, A.ironMat, px, 1.6, pz, 0.06, 1.55, 0.06);
    }
  }
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xd42b28, roughness: 0.68 }), 0, 2.38, 0.08, 3.55, 0.12, 1.65, 0.15);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 0.58), A.signs.fastFood);
  sign.position.set(0, 2.66, 0.58);
  stall.add(sign);
  const menu = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.82), A.menuMat);
  menu.position.set(-0.55, 1.88, -0.52);
  stall.add(menu);

  // Warm steam over tawa
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xfff5e4, transparent: true, opacity: 0.3, depthWrite: false });
  const sm = new THREE.Mesh(unitSphere, steamMat);
  sm.scale.setScalar(0.24);
  sm.position.set(-0.65, 1.4, 0.05);
  stall.add(sm);
  smoke.push({ mesh: sm, baseY: 1.32, phase: seed * 0.6 });

  // Sidewalk dining table + plastic red/blue stools attached directly inside stall local space
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0x286ec2, roughness: 0.62 }), 0, 0.56, 1.1, 1.05, 0.06, 0.68);
  addBox(stall, A.ironMat, 0, 0.28, 1.1, 0.08, 0.56, 0.08);
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xd63636, roughness: 0.65 }), -0.76, 0.21, 1.1, 0.34, 0.42, 0.34);
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0x286ec2, roughness: 0.65 }), 0.76, 0.21, 1.1, 0.34, 0.42, 0.34);
  void b;
  g.add(stall);

  const vendor = makeSmartPed(seed + 31, 'vendor', x - face * 0.92, 0.16, z - 0.3, side > 0 ? -PI / 2 : PI / 2, roadS);
  g.add(vendor.group);
  smartPeds.push(vendor);
  const diner = makeSmartPed(seed + 37, 'shopper', x + face * 0.92, 0.16, z + 0.62, side > 0 ? PI / 2 : -PI / 2, roadS, z - 0.5, z + 0.9);
  g.add(diner.group);
  smartPeds.push(diner);
}

/** 4. Street Market: Vegetable & Spice Stall (orange tarp, colorful tiered produce mounds) */
export function makeVegSpiceStall(
  g: THREE.Group,
  b: PartBatch,
  smartPeds: SmartPedActor[],
  x: number,
  z: number,
  side: number,
  seed: number,
  roadS: number,
): void {
  const A = getGandhipuramAssets();
  const face = side > 0 ? -1 : 1;
  const stall = new THREE.Group();
  stall.position.set(x, 0.16, z);
  stall.rotation.y = side > 0 ? -PI / 2 : PI / 2;

  // Blue wooden base counter
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x3b638f, roughness: 0.85 });
  addBox(stall, crateMat, 0, 0.42, 0, 3.1, 0.82, 1.05);

  // Vibrant mounds of orange carrots, yellow turmeric, green chillies & red tomatoes!
  const produceCols = [0xf27d16, 0xf5c518, 0x3b9c35, 0xd8322a, 0xe89a1c, 0x52ad3b];
  for (let i = 0; i < 6; i++) {
    const mound = new THREE.Mesh(unitSphere, new THREE.MeshStandardMaterial({ color: produceCols[i], roughness: 0.88 }));
    mound.scale.set(0.28, 0.18, 0.32);
    mound.position.set(-1.15 + i * 0.46, 0.88, 0.08);
    stall.add(mound);
  }

  // Slender bamboo/steel poles & bright orange tarp canopy
  for (const px of [-1.5, 1.5]) {
    for (const pz of [-0.52, 0.52]) {
      addBox(stall, A.ironMat, px, 1.48, pz, 0.045, 1.85, 0.045);
    }
  }
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xf2671a, roughness: 0.78 }), 0, 2.38, 0.12, 3.45, 0.08, 1.75, 0.18);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.46), A.signs.veg);
  sign.position.set(0, 2.66, 0.65);
  stall.add(sign);

  // Plastic red & blue chairs attached directly beside stall
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0xd63636, roughness: 0.65 }), 1.95, 0.22, -0.25, 0.42, 0.44, 0.42);
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0x2262b8, roughness: 0.65 }), 2.55, 0.22, -0.25, 0.42, 0.44, 0.42);
  void b;
  g.add(stall);

  const vendor = makeSmartPed(seed + 41, 'vendor', x - face * 0.88, 0.16, z, side > 0 ? -PI / 2 : PI / 2, roadS);
  g.add(vendor.group);
  smartPeds.push(vendor);
}

/** 5. Street Market: Garment / Clothes Stall (blue tarp, purple table, hanging colorful shirts) */
export function makeClothesStall(
  g: THREE.Group,
  smartPeds: SmartPedActor[],
  x: number,
  z: number,
  side: number,
  seed: number,
  roadS: number,
): void {
  const A = getGandhipuramAssets();
  const face = side > 0 ? -1 : 1;
  const stall = new THREE.Group();
  stall.position.set(x, 0.16, z);
  stall.rotation.y = side > 0 ? -PI / 2 : PI / 2;

  // Purple-cloth display table with folded colorful stacks
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0x6f439e, roughness: 0.82 }), 0, 0.42, 0.08, 3.2, 0.82, 0.96);
  const stackCols = [0xf7d136, 0xf2f0eb, 0x3ec2c9, 0xeb689a, 0x52c47d, 0xf28c38];
  for (let i = 0; i < 6; i++) {
    addBox(stall, new THREE.MeshStandardMaterial({ color: stackCols[i], roughness: 0.86 }), -1.18 + i * 0.48, 0.9, 0.16, 0.36, 0.16, 0.46);
  }

  // Hanging rack & row of vibrant hanging shirts/kurtas
  for (const px of [-1.58, 1.58]) {
    for (const pz of [-0.52, 0.52]) {
      addBox(stall, A.ironMat, px, 1.55, pz, 0.045, 2.15, 0.045);
    }
  }
  addBox(stall, A.ironMat, 0, 2.25, 0.36, 3.25, 0.05, 0.05);
  const shirtCols = [0xffffff, 0xffd53d, 0xff6da8, 0xf29f3d, 0x62d4ff, 0xf8f8f5, 0xef5a5a, 0x5ed47d];
  for (let i = 0; i < 8; i++) {
    addBox(
      stall,
      new THREE.MeshStandardMaterial({ color: shirtCols[i], roughness: 0.84 }),
      -1.26 + i * 0.36,
      1.78,
      0.36,
      0.28,
      0.72,
      0.08,
    );
  }

  // Royal blue tarpaulin roof & bilingual board
  addBox(stall, new THREE.MeshStandardMaterial({ color: 0x2658a8, roughness: 0.74 }), 0, 2.55, 0.08, 3.55, 0.09, 1.65, 0.14);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.48), A.signs.clothes);
  sign.position.set(0, 2.84, 0.56);
  stall.add(sign);
  g.add(stall);

  const vendor = makeSmartPed(seed + 47, 'vendor', x - face * 0.9, 0.16, z, side > 0 ? -PI / 2 : PI / 2, roadS);
  g.add(vendor.group);
  smartPeds.push(vendor);
  const browser = makeSmartPed(seed + 53, 'shopper', x + face * 0.95, 0.16, z - 0.5, side > 0 ? PI / 2 : -PI / 2, roadS, z - 1.4, z + 1.4);
  g.add(browser.group);
  smartPeds.push(browser);
}

/** 6. Detailed Big Compound Building with Terracotta/Cream Gate Walls, Iron Double Gates, Watchman Chair & Water Cans */
export function makeGatedApartmentBuilding(
  lg: THREE.Group,
  lb: PartBatch,
  smartPeds: SmartPedActor[],
  edgeOffset: number,
  side: number,
  id: number,
  roadS: number,
): void {
  const A = getGandhipuramAssets();
  const face = side > 0 ? -1 : 1; // points toward road
  const wallX = side * (edgeOffset + 4.95);
  const wallMat = id % 3 === 0 ? A.wallTerraMat : id % 3 === 1 ? A.wallPinkMat : A.wallCreamMat;

  // Compound wall left & right flanks leaving a crisp central gate opening
  addBox(lg, wallMat, wallX, 1.08, -6.9, 0.36, 2.15, 7.6);
  addBox(lg, wallMat, wallX, 1.08, 6.9, 0.36, 2.15, 7.6);
  // Concrete top coping cap on walls
  addBox(lg, A.wallCreamMat, wallX, 2.2, -6.9, 0.46, 0.14, 7.7);
  addBox(lg, A.wallCreamMat, wallX, 2.2, 6.9, 0.46, 0.14, 7.7);

  // Square concrete gate pillars with glowing white pillar cap lamps
  for (const gz of [-3.05, 3.05]) {
    addBox(lg, A.wallCreamMat, wallX, 1.38, gz, 0.62, 2.75, 0.62);
    addBox(lg, A.bulbWarmMat, wallX, 2.86, gz, 0.34, 0.24, 0.34);
  }

  // Wrought-iron double gate panels + upper spear pickets
  for (const gz of [-1.45, 1.45]) {
    addBox(lg, A.ironMat, wallX, 0.92, gz, 0.12, 1.48, 2.65);
    for (let p = -1.1; p <= 1.1; p += 0.36) {
      addBox(lg, A.ironMat, wallX, 1.98, gz + p, 0.05, 0.72, 0.05);
    }
  }

  // Sidewalk watchman green-and-red plastic chair + 3 iconic blue 20L water cans!
  const chairX = wallX + face * 0.75;
  lb.box(0x16804a, chairX, 0.38, 4.1, 0.46, 0.08, 0.46);
  lb.box(0xd63636, chairX - face * 0.19, 0.72, 4.1, 0.08, 0.56, 0.46);
  lb.box(0x16804a, chairX, 0.18, 4.1, 0.42, 0.36, 0.42);
  for (let c = 0; c < 3; c++) {
    lb.cyl(0x2890d8, chairX + face * 0.1, 0.38, 5.2 + c * 0.56, 0.2, 0.48, 0, 0, 0, 0.18, 8);
    lb.cyl(0x165592, chairX + face * 0.1, 0.68, 5.2 + c * 0.56, 0.08, 0.14, 0, 0, 0, 0.08, 6);
  }

  // Tall 5-to-7 story apartment complex set cleanly behind the compound courtyard
  const aptMat = id % 3 === 0 ? A.aptMatA : id % 3 === 1 ? A.aptMatB : A.aptMatC;
  const bW = 9.2;
  const bH = 14.5 + (id % 3) * 3.8;
  const bX = side * (edgeOffset + 12.2);
  const bldg = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, 18.8), aptMat);
  bldg.position.set(bX, bH * 0.5, 0);
  bldg.receiveShadow = true;
  lg.add(bldg);

  // Projecting balconies with hanging colorful laundry & AC outdoor units
  const laundryCols = [0xe84a5f, 0x3db5e6, 0xf6c927, 0xf2f0eb];
  for (let fl = 1; fl < 4; fl++) {
    const by = fl * 3.6 + 0.5;
    for (const bz of [-5.2, 5.2]) {
      addBox(lg, A.wallCreamMat, bX + face * (bW * 0.5 + 0.55), by, bz, 1.15, 0.18, 3.6);
      addBox(lg, A.ironMat, bX + face * (bW * 0.5 + 1.05), by + 0.52, bz, 0.08, 0.9, 3.6);
      // Hanging clothes towel
      lb.box(laundryCols[(fl + Math.abs(Math.round(bz))) % laundryCols.length], bX + face * (bW * 0.5 + 1.1), by + 0.62, bz + (fl % 2 ? -0.5 : 0.6), 0.06, 0.52, 0.58);
    }
    // White AC outdoor condenser box
    lb.box(0xe2e6ea, bX + face * (bW * 0.5 + 0.25), by + 1.2, 0, 0.42, 0.55, 0.8);
  }
  // Rooftop parapet, stairwell penthouse & black Syntex water tank
  addBox(lg, A.wallCreamMat, bX, bH + 0.35, 0, bW + 0.4, 0.7, 19.2);
  addBox(lg, wallMat, bX, bH + 1.6, -4.5, 3.8, 2.4, 3.6);
  lb.cyl(0x1f2428, bX + face * 1.4, bH + 1.5, 5.2, 0.92, 1.65, 0, 0, 0, 0.92, 10);

  // Courtyard lush tree poking over the compound wall!
  lg.add(buildMunicipalTree(side * (edgeOffset + 6.9), -5.4, id * 17 + side, 0));

  // Optional watchman/resident walking out by the gate
  if (id % 2 === 0) {
    const res = makeSmartPed(id * 29 + side, 'commuter', wallX + face * 1.25, 0.16, -2.1, side > 0 ? -PI / 2 : PI / 2, roadS);
    lg.add(res.group);
    smartPeds.push(res);
  }
}

/** 7. Detailed Ground-Floor Corner Multi-Shop Building (corrugated shutters, lit shelves, awnings, upper balconies!) */
export function makeDetailedCornerShopBlock(
  lg: THREE.Group,
  lb: PartBatch,
  edgeOffset: number,
  side: number,
  id: number,
  facadeMat: THREE.Material,
): void {
  const A = getGandhipuramAssets();
  const face = side > 0 ? -1 : 1;
  const bW = 6.8;
  const h = 8.4 + ((id * 11 + (side > 0 ? 3 : 7)) % 3) * 2.8;
  const x = side * (edgeOffset + 4.9 + bW * 0.5);
  const frontX = x + face * (bW * 0.5 + 0.04);

  const bldg = new THREE.Mesh(new THREE.BoxGeometry(bW, h, 20.6), facadeMat);
  bldg.position.set(x, h * 0.5, 0);
  bldg.receiveShadow = true;
  lg.add(bldg);

  // Parapet, rooftop water tank & upper balconies
  lb.box(0xe6dcc8, x, h + 0.3, 0, bW + 0.3, 0.6, 20.9);
  if ((id + side) % 2 === 0) {
    lb.cyl(0x1f2428, x + side * 0.8, h + 1.35, -5.2, 0.8, 1.5, 0, 0, 0, 0.8, 10);
  }
  addBox(lg, A.wallCreamMat, frontX + face * 0.38, 4.95, 0, 0.82, 0.16, 18.6);
  addBox(lg, A.ironMat, frontX + face * 0.72, 5.45, 0, 0.06, 0.86, 18.6);

  // 3 lively ground-floor shops: alternating bright lit open interiors & corrugated steel shutters!
  const awCols = [0x1c7ed6, 0x2f9e44, 0xf08c00, 0xc92a2a];
  const signKeys = ['medical', 'silks', 'bakery', 'fruits'];
  for (let i = 0; i < 3; i++) {
    const sz = -6.4 + i * 6.4;
    const isShutterClosed = (id + i + (side > 0 ? 1 : 0)) % 4 === 0;
    const bayMat = isShutterClosed ? A.shutterMat : A.shopInteriorMat;
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.85), bayMat);
    bay.position.set(frontX + face * 0.04, 1.58, sz);
    bay.rotation.y = side > 0 ? -PI / 2 : PI / 2;
    lg.add(bay);

    // Colorful angled cloth awning over each shopfront
    addBox(
      lg,
      new THREE.MeshStandardMaterial({ color: awCols[(id + i + (side > 0 ? 2 : 0)) % awCols.length], roughness: 0.75 }),
      frontX + face * 0.65,
      3.18,
      sz,
      1.35,
      0.08,
      5.8,
      0,
      0,
      side * 0.32,
    );

    // Bright bilingual signboard right above each shop awning
    const signMat = A.signs[signKeys[(id * 2 + i + (side > 0 ? 1 : 0)) % signKeys.length]];
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.1), signMat);
    sign.position.set(frontX + face * 0.09, 3.88, sz);
    sign.rotation.y = side > 0 ? -PI / 2 : PI / 2;
    lg.add(sign);
  }
}

/** Cute parked Indian scooter / moped tucked beside sidewalk curb */
export function buildParkedScooterGroup(x: number, y: number, z: number, yaw: number, color: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  const col = new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d2025, roughness: 0.86 });
  addBox(g, col, 0, 0.56, -0.34, 0.42, 0.44, 0.76);
  addBox(g, col, 0, 0.64, 0.42, 0.34, 0.68, 0.24, -0.18);
  addBox(g, dark, 0, 0.84, -0.28, 0.36, 0.14, 0.72);
  addBox(g, dark, 0, 0.26, 0.52, 0.12, 0.44, 0.44);
  addBox(g, dark, 0, 0.26, -0.52, 0.12, 0.44, 0.44);
  addBox(g, dark, 0, 1.0, 0.36, 0.58, 0.07, 0.07);
  return g;
}

/** Perpendicular T-junction cross street with curved yellow-and-black corner curbs & zebra stripes */
export function makeCrossStreetBranch(lg: THREE.Group, edgeOffset: number, side: number): void {
  const A = getGandhipuramAssets();
  // Extending asphalt spur street
  addBox(lg, A.asphaltMat, side * (edgeOffset + 13.5), 0.02, 0, 26, 0.06, 9.2);
  // Crisp white zebra crossing across mouth of cross street
  const zebra = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.2), A.zebraMat);
  zebra.rotation.x = -PI / 2;
  zebra.rotation.z = PI / 2;
  zebra.position.set(side * (edgeOffset + 1.45), 0.07, 0);
  lg.add(zebra);
  // Yellow-and-black striped corner curb returns on both sides of the side street
  for (const cz of [-4.85, 4.85]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(24, 0.26, 0.45), A.curbMat);
    curb.position.set(side * (edgeOffset + 12.6), 0.12, cz);
    lg.add(curb);
  }
}

/** Blue-and-white Coimbatore street-corner bus stop sign with waiting commuter cluster */
export function makeBusCornerSign(
  lg: THREE.Group,
  smartPeds: SmartPedActor[],
  edgeOffset: number,
  side: number,
  seed: number,
  roadS: number,
): void {
  const A = getGandhipuramAssets();
  const sx = side * (edgeOffset + 0.85);
  const face = side > 0 ? -1 : 1;
  addBox(lg, A.ironMat, sx, 1.45, -1.6, 0.09, 2.65, 0.09);
  addBox(lg, A.ironMat, sx, 1.45, 0.4, 0.09, 2.65, 0.09);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 2.35), A.signs.busStop);
  board.position.set(sx, 2.55, -0.6);
  lg.add(board);

  // Cluster of waiting commuters looking up the street for the bus
  for (let i = 0; i < 3; i++) {
    const c = makeSmartPed(
      seed + i * 17,
      'commuter',
      sx + side * (0.75 + (i % 2) * 0.45),
      0.16,
      -1.4 + i * 1.15,
      side > 0 ? -PI / 2 - 0.3 : PI / 2 + 0.3,
      roadS,
    );
    c.baseRotY = face < 0 ? -PI * 0.25 : PI * 0.25;
    c.group.rotation.y = c.baseRotY;
    lg.add(c.group);
    smartPeds.push(c);
  }
}

/** Overhead sagging warm festoon fairy lights & glowing festival star lanterns */
export function makeFestoonLights(lg: THREE.Group, lEdge: number, rEdge: number, seed: number): void {
  const A = getGandhipuramAssets();
  const span = lEdge + rEdge + 1.2;
  const startX = -lEdge - 0.6;
  const segs = 10;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const bx = startX + t * span;
    const sag = Math.sin(t * PI) * 0.85;
    const by = 6.9 - sag;
    const bulb = new THREE.Mesh(
      i === 3 || i === 7 ? new THREE.OctahedronGeometry(0.28, 0) : unitSphere,
      i === 3 ? A.starPinkMat : i === 7 ? A.starGoldMat : A.bulbWarmMat,
    );
    if (i !== 3 && i !== 7) bulb.scale.setScalar(0.09);
    bulb.position.set(bx, by, (seed % 2 === 0 ? -4 : 4));
    lg.add(bulb);
  }
}

/** Route 0 Start (Gandhipuram) & Finish (Town Hall) grounded grand arches with end bollards */
export function makeRoutePortal(lg: THREE.Group, lEdge: number, rEdge: number, isFinish: boolean): void {
  const A = getGandhipuramAssets();
  const span = lEdge + rEdge + 1.8;
  const midX = (rEdge - lEdge) * 0.5;
  const col = isFinish ? 0x8f1e22 : 0x136b47;
  const pillarMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 });
  addBox(lg, pillarMat, -lEdge - 0.9, 3.6, 0, 1.05, 7.2, 1.05);
  addBox(lg, pillarMat, rEdge + 0.9, 3.6, 0, 1.05, 7.2, 1.05);
  addBox(lg, pillarMat, midX, 6.7, 0, span + 1.2, 1.35, 1.15);
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(span - 0.4, 1.05),
    isFinish ? A.signs.finish : A.signs.start,
  );
  banner.position.set(midX, 6.7, 0.62);
  lg.add(banner);
  // Subtle sidewalk bollards framing the portal cleanly
  for (const bx of [-lEdge - 0.3, rEdge + 0.3]) {
    const bol = new THREE.Mesh(unitCyl, A.curbMat);
    bol.scale.set(0.16, 0.85, 0.16);
    bol.position.set(bx, 0.42, 1.8);
    lg.add(bol);
  }
}

/** Spawns a smart sidewalk stroller walking cleanly inside the curved sidewalk zone */
export function spawnSidewalkStroller(
  g: THREE.Group,
  smartPeds: SmartPedActor[],
  seed: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  roadS: number,
  role: SmartPedRole = 'stroller',
): void {
  const actor = makeSmartPed(seed, role, x, y, z, yaw + (seed % 2 === 0 ? 0 : PI), roadS, z - 8.5, z + 8.5);
  g.add(actor.group);
  smartPeds.push(actor);
}

const _pedWorldTmp = new THREE.Vector3();

/** Updates EVERY sidewalk pedestrian's AI brain & role animation each frame */
export function updateSmartPedestrians(
  actors: SmartPedActor[],
  dt: number,
  worldTime: number,
  playerS: number,
  light: boolean,
  playerX?: number,
): void {
  const maxDist = light ? 46 : 78;
  const maxDistSq = maxDist * maxDist;
  const useWorld2D = playerX !== undefined;
  for (const p of actors) {
    let dist: number;
    if (useWorld2D) {
      p.group.getWorldPosition(_pedWorldTmp);
      const dx = _pedWorldTmp.x - playerX!;
      const dz = _pedWorldTmp.z - playerS;
      const dSq = dx * dx + dz * dz;
      if (dSq > maxDistSq) continue;
      dist = Math.sqrt(dSq);
    } else {
      dist = Math.abs(p.roadS - playerS);
      if (dist > maxDist) continue;
    }
    const ph = worldTime * 2.1 + p.phase;
    const nearPlayer = dist < 18;

    if (p.role === 'vendor') {
      // Vendor tends food/clothes/veg: stirring, serving gestures, friendly head scan toward customers/player
      if (p.shR) p.shR.rotation.x = -0.55 + Math.sin(ph * 1.45) * 0.32;
      if (p.shL) p.shL.rotation.x = -0.35 + Math.cos(ph * 1.1) * 0.22;
      if (p.torso) p.torso.rotation.x = 0.08 + Math.sin(ph * 0.8) * 0.03;
      if (p.head) p.head.rotation.y = nearPlayer ? Math.sin(ph * 0.9) * 0.48 : Math.sin(ph * 0.5) * 0.28;
    } else if (p.role === 'commuter') {
      // Commuter checks down the street for approaching bus / watches player pass
      if (p.torso) p.torso.rotation.x = 0.02 + Math.sin(ph * 0.55) * 0.02;
      if (p.head) p.head.rotation.y = nearPlayer ? 0.42 * Math.sin(ph * 0.8) : Math.sin(ph * 0.4) * 0.38;
      if (p.shR) p.shR.rotation.x = Math.sin(ph * 0.3) > 0.7 ? -0.42 : 0.02;
    } else {
      // Shopper & Stroller actually walk along the sidewalk, pause to browse stalls, turn cleanly & continue!
      if (p.pauseLeft > 0) {
        p.pauseLeft -= dt;
        if (p.hipL) p.hipL.rotation.x *= 0.85;
        if (p.hipR) p.hipR.rotation.x *= 0.85;
        if (p.shL) p.shL.rotation.x *= 0.85;
        if (p.shR) p.shR.rotation.x *= 0.85;
        if (p.head) p.head.rotation.y = Math.sin(ph * 0.8) * 0.45;
        continue;
      }
      const span = Math.max(0.8, (p.maxZ - p.minZ) * 0.5);
      p.walkPos += p.dir * p.speed * dt;
      if (p.walkPos > span) {
        p.walkPos = span;
        p.dir = -1;
        if (p.role === 'shopper') p.pauseLeft = 1.6 + (p.phase % 2.2);
      } else if (p.walkPos < -span) {
        p.walkPos = -span;
        p.dir = 1;
        if (p.role === 'shopper') p.pauseLeft = 1.4 + (p.phase % 1.8);
      }
      p.group.position.z = p.anchorZ + p.walkPos;
      if (p.role === 'stroller') {
        p.group.rotation.y = p.dir > 0 ? 0 : PI;
      }
      const stride = Math.sin(ph * 2.4) * 0.42;
      if (p.hipL) p.hipL.rotation.x = stride;
      if (p.hipR) p.hipR.rotation.x = -stride;
      if (p.shL) p.shL.rotation.x = -stride * 0.7;
      if (p.shR) p.shR.rotation.x = stride * 0.7;
      if (p.head) p.head.rotation.y = nearPlayer ? 0.35 : Math.sin(ph * 0.4) * 0.14;
    }
  }
}
