import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VEHICLE_DIM } from './sim';
import { getTexturePack, setTextureAnisotropy } from './textures';
import { buildHeroRider } from './hero';
import type { BikeCC } from './types';

let maxAnisotropy = 4;
export function setMaxAnisotropy(val: number): void {
  maxAnisotropy = Math.max(1, val);
  setTextureAnisotropy(val);
}

export function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  isColor = true,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = maxAnisotropy;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function signTexture(label: string, bg = '#0f5c43', fg = '#fff9eb'): THREE.CanvasTexture {
  return canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f2efe6';
    g.lineWidth = 7;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const fontSize = label.length > 18 ? 42 : label.length > 13 ? 52 : 60;
    g.font = `700 ${fontSize}px "Barlow Condensed", "Noto Sans Tamil", sans-serif`;
    g.fillText(label, w / 2, h / 2 + 2);
  });
}

export interface SharedMats {
  road: THREE.MeshStandardMaterial;
  roadHighway: THREE.MeshStandardMaterial;
  shops: THREE.MeshLambertMaterial;
  signs: THREE.MeshLambertMaterial[];
  red: THREE.MeshBasicMaterial;
  green: THREE.MeshBasicMaterial;
  light: THREE.MeshBasicMaterial;
  amber: THREE.MeshBasicMaterial;
}

export const sharedMats: SharedMats = {
  road: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1.0,
    metalness: 0.06,
    envMapIntensity: 0.85,
  }),
  roadHighway: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1.0,
    metalness: 0.06,
    envMapIntensity: 0.9,
  }),
  shops: new THREE.MeshLambertMaterial({ color: 0xffffff }),
  signs: [],
  red: new THREE.MeshBasicMaterial({ color: 0xff2b20 }),
  green: new THREE.MeshBasicMaterial({ color: 0x1ee07c }),
  light: new THREE.MeshBasicMaterial({ color: 0xfff0c4 }),
  amber: new THREE.MeshBasicMaterial({ color: 0xffb324 }),
};

// Cached Subsurface Scattering (SSS) skin material for natural warm golden-hour translucency
const sssSkinCache = new Map<number, THREE.MeshPhysicalMaterial>();
export function makeSkinSssMaterial(hex: number): THREE.MeshPhysicalMaterial {
  let mat = sssSkinCache.get(hex);
  if (!mat) {
    mat = new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: 0.68,
      metalness: 0.0,
      sheen: 0.45,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color(0xff8e6b),
      clearcoat: 0.08,
      clearcoatRoughness: 0.72,
    });
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec3 sssView = normalize(vViewPosition);
         vec3 sssNormal = normalize(normal);
         float sssWrap = pow(clamp(1.0 - abs(dot(sssNormal, sssView)), 0.0, 1.0), 2.2);
         outgoingLight += vec3(0.42, 0.13, 0.06) * sssWrap * 0.45;
         #include <opaque_fragment>`,
      );
    };
    mat.customProgramCacheKey = () => 'skin_sss_v1';
    sssSkinCache.set(hex, mat);
  }
  return mat;
}

const materialCache = new Map<string | number, THREE.Material>();
const signMatCache = new Map<string, THREE.MeshLambertMaterial>();

export function getMat(colorOrMat: number | THREE.Material, rough = 0.62, metal = 0.1): THREE.Material {
  if (typeof colorOrMat !== 'number') return colorOrMat;
  const key = `${colorOrMat}_${rough.toFixed(2)}_${metal.toFixed(2)}`;
  let mat = materialCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: colorOrMat,
      roughness: rough,
      metalness: metal,
    });
    materialCache.set(key, mat);
  }
  return mat;
}

export function makeMesh(
  geo: THREE.BufferGeometry,
  colorOrMat: number | THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  rough = 0.62,
  metal = 0.1,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, getMat(colorOrMat, rough, metal));
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  return m;
}

function texMat(
  tex: THREE.Texture,
  rough = 0.45,
  metal = 0.18,
  registerSign = false,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: metal });
  if (registerSign) {
    sharedMats.signs.push(m as unknown as THREE.MeshLambertMaterial);
  }
  return m;
}

export class PartBatch {
  private group = new THREE.Group();

  box(
    c: number | THREE.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
    rough = 0.62,
    metal = 0.1,
  ): this {
    this.group.add(makeMesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz, rough, metal));
    return this;
  }

  cyl(
    c: number | THREE.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    rx = 0,
    ry = 0,
    rz = 0,
    rTop?: number,
    segs = 12,
    rough = 0.6,
    metal = 0.15,
  ): this {
    this.group.add(
      makeMesh(new THREE.CylinderGeometry(rTop ?? r, r, h, segs), c, x, y, z, rx, ry, rz, rough, metal),
    );
    return this;
  }

  oval(
    c: number | THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rough = 0.55,
    metal = 0.1,
  ): this {
    const m = makeMesh(new THREE.SphereGeometry(1, 12, 10), c, x, y, z, 0, 0, 0, rough, metal);
    m.scale.set(sx, sy, sz);
    this.group.add(m);
    return this;
  }

  plane(
    matOrTex: THREE.Material | THREE.Texture,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    ry = 0,
    rx = 0,
    emissive = false,
  ): this {
    let mat: THREE.Material;
    if (matOrTex instanceof THREE.Material) {
      mat = matOrTex;
    } else {
      const key = `${matOrTex.uuid}_${emissive ? 1 : 0}`;
      let cached = signMatCache.get(key);
      if (!cached) {
        cached = emissive
          ? new THREE.MeshLambertMaterial({ map: matOrTex, emissiveMap: matOrTex, emissive: 0x333333 })
          : new THREE.MeshLambertMaterial({ map: matOrTex });
        signMatCache.set(key, cached);
        sharedMats.signs.push(cached);
      }
      mat = cached;
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    if (ry || rx) m.rotation.set(rx, ry, 0);
    this.group.add(m);
    return this;
  }

  addObj(obj: THREE.Object3D): this {
    this.group.add(obj);
    return this;
  }

  bake(castShadow = true, receiveShadow = true): THREE.Group {
    // Batch-merge unnamed static child meshes sharing the exact same material to slash draw calls!
    const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const kept: THREE.Object3D[] = [];
    const toRemove: THREE.Object3D[] = [];

    for (const child of this.group.children) {
      if (
        child instanceof THREE.Mesh &&
        !child.name &&
        child.children.length === 0 &&
        !Array.isArray(child.material)
      ) {
        const mat = child.material;
        const src = child.geometry;
        if (!src.attributes.position) {
          kept.push(child);
          continue;
        }
        const g = src.index ? src.toNonIndexed() : src.clone();
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!g.attributes.uv) {
          const cnt = g.attributes.position.count;
          g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
        }
        // Strip extra attributes so every geometry merges cleanly
        for (const key of Object.keys(g.attributes)) {
          if (key !== 'position' && key !== 'normal' && key !== 'uv') {
            g.deleteAttribute(key);
          }
        }
        child.updateMatrix();
        g.applyMatrix4(child.matrix);
        let list = buckets.get(mat);
        if (!list) {
          list = [];
          buckets.set(mat, list);
        }
        list.push(g);
        toRemove.push(child);
      } else {
        kept.push(child);
      }
    }

    for (const o of toRemove) {
      this.group.remove(o);
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    }

    for (const [mat, geos] of buckets.entries()) {
      if (geos.length === 1) {
        const m = new THREE.Mesh(geos[0], mat);
        m.castShadow = castShadow;
        m.receiveShadow = receiveShadow;
        this.group.add(m);
      } else {
        const merged = mergeGeometries(geos, false);
        geos.forEach((g) => g.dispose());
        if (merged) {
          const m = new THREE.Mesh(merged, mat);
          m.castShadow = castShadow;
          m.receiveShadow = receiveShadow;
          this.group.add(m);
        }
      }
    }

    for (const o of kept) {
      o.traverse((sub) => {
        if (sub instanceof THREE.Mesh) {
          sub.castShadow = castShadow;
          sub.receiveShadow = receiveShadow;
        }
      });
    }
    return this.group;
  }
}

let shadowTex: THREE.CanvasTexture | null = null;
export function makeContactShadow(w: number, l: number): THREE.Mesh {
  if (!shadowTex) {
    shadowTex = canvasTexture(
      128,
      128,
      (g) => {
        const grad = g.createRadialGradient(64, 64, 12, 64, 64, 60);
        grad.addColorStop(0, 'rgba(0,0,0,0.68)');
        grad.addColorStop(0.55, 'rgba(0,0,0,0.3)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 128, 128);
      },
      true,
    );
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, l),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  return m;
}

function extrudeSideProfile(
  pts: ReadonlyArray<readonly [number, number]>,
  width: number,
  mat: THREE.Material,
  bevelSize = 0.045,
  bevelThickness = 0.04,
): THREE.Mesh {
  const shape = new THREE.Shape();
  // Map [z, y] -> shape (-z, y) so rotateY(+PI/2) puts z directly onto world Z (-Z forward, +Z rear)
  shape.moveTo(-pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(-pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const innerW = Math.max(0.06, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: bevelSize > 0,
    bevelSize,
    bevelThickness,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.translate(0, 0, -innerW * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

let autoPaintMats: { carGlass: THREE.MeshPhysicalMaterial; trimDark: THREE.MeshStandardMaterial; chrome: THREE.MeshStandardMaterial; tireRubber: THREE.MeshStandardMaterial } | null = null;
function getAutoCommonMats() {
  if (!autoPaintMats) {
    autoPaintMats = {
      carGlass: new THREE.MeshPhysicalMaterial({
        color: 0x101c26,
        roughness: 0.07,
        metalness: 0.72,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.45,
      }),
      trimDark: new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.78, metalness: 0.14 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xd9e1e8, roughness: 0.18, metalness: 0.94 }),
      tireRubber: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.92, metalness: 0.04 }),
    };
  }
  return autoPaintMats;
}

function makeTexturedWheel(radius: number, width: number, dual = false): THREE.Group {
  const tex = getTexturePack();
  const { tireRubber, chrome } = getAutoCommonMats();
  const g = new THREE.Group();
  g.name = 'spinWheel';
  g.userData.radius = radius;

  const rimMat = new THREE.MeshStandardMaterial({
    map: tex.wheelRim,
    roughness: 0.3,
    metalness: 0.76,
  });

  const buildSingle = (offsetX: number, w: number) => {
    const sub = new THREE.Group();
    sub.position.x = offsetX;
    // Rounded sculpted rubber tire sidewall & tread
    const tube = Math.max(0.04, radius * 0.24);
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(radius - tube * 0.85, tube, 10, 20),
      tireRubber,
    );
    torus.rotation.y = Math.PI / 2;
    torus.scale.z = Math.max(0.65, w / (tube * 2));
    sub.add(torus);
    // Flat outer tread band cylinder filling shoulder smoothly
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.985, radius * 0.985, w * 0.82, 20),
      tireRubber,
    );
    band.rotation.z = Math.PI / 2;
    sub.add(band);
    // Recessed metallic multi-spoke alloy rim faces
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, w * 0.64, 18),
      [tireRubber, rimMat, rimMat],
    );
    rim.rotation.z = Math.PI / 2;
    sub.add(rim);
    // Raised center lug hub cap
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.2, radius * 0.22, w * 0.78, 10),
      chrome,
    );
    hub.rotation.z = Math.PI / 2;
    sub.add(hub);
    return sub;
  };

  if (dual) {
    g.add(buildSingle(-width * 0.36, width * 0.56));
    g.add(buildSingle(width * 0.36, width * 0.56));
  } else {
    g.add(buildSingle(0, width));
  }
  return g;
}

function attachVehicleSignals(g: THREE.Group, w: number, l: number, tailY: number, isBus = false): void {
  const tailZ = l * 0.5 + 0.025;
  const brakeGroup = new THREE.Group();
  brakeGroup.name = 'brakelight';
  const bx = isBus ? w * 0.39 : w * 0.35;
  const bw = isBus ? 0.36 : 0.28;
  const bh = isBus ? 0.16 : 0.11;
  brakeGroup.add(makeMesh(new THREE.BoxGeometry(bw, bh, 0.04), sharedMats.red, -bx, tailY, tailZ));
  brakeGroup.add(makeMesh(new THREE.BoxGeometry(bw, bh, 0.04), sharedMats.red, bx, tailY, tailZ));
  if (!isBus) {
    brakeGroup.add(makeMesh(new THREE.BoxGeometry(w * 0.28, 0.045, 0.035), sharedMats.red, 0, tailY + 0.32, tailZ - 0.16));
  }
  brakeGroup.visible = false;
  g.add(brakeGroup);

  const indL = new THREE.Group();
  indL.name = 'indL';
  indL.add(makeMesh(new THREE.BoxGeometry(0.14, 0.09, 0.045), sharedMats.amber, -w * 0.43, tailY, tailZ + 0.005));
  indL.add(makeMesh(new THREE.BoxGeometry(0.14, 0.09, 0.045), sharedMats.amber, -w * 0.43, tailY, -l * 0.5 - 0.02));
  indL.visible = false;

  const indR = new THREE.Group();
  indR.name = 'indR';
  indR.add(makeMesh(new THREE.BoxGeometry(0.14, 0.09, 0.045), sharedMats.amber, w * 0.43, tailY, tailZ + 0.005));
  indR.add(makeMesh(new THREE.BoxGeometry(0.14, 0.09, 0.045), sharedMats.amber, w * 0.43, tailY, -l * 0.5 - 0.02));
  indR.visible = false;

  g.add(indL, indR);
}

function makeBikeWheel(radius = 0.327, width = 0.14): THREE.Group {
  const g = new THREE.Group();
  const tyre = makeMesh(
    new THREE.TorusGeometry(radius - 0.06, 0.068, 10, 22),
    0x181a1d,
    0,
    0,
    0,
    0,
    Math.PI / 2,
    0,
    0.9,
    0.05,
  );
  const rim = makeMesh(
    new THREE.CylinderGeometry(radius - 0.09, radius - 0.09, width * 0.45, 18),
    0xcbd2d8,
    0,
    0,
    0,
    0,
    0,
    Math.PI / 2,
    0.2,
    0.92,
  );
  const hub = makeMesh(
    new THREE.CylinderGeometry(0.058, 0.058, width * 0.82, 12),
    0x2c3237,
    0,
    0,
    0,
    0,
    0,
    Math.PI / 2,
    0.4,
    0.8,
  );
  g.add(tyre, rim, hub);
  return g;
}

export function makePlateTexture(text = 'TN 37 CK 4021'): THREE.CanvasTexture {
  const safe = (text || 'TN 37 CK 4021').toUpperCase().slice(0, 14);
  return canvasTexture(196, 56, (ctx) => {
    ctx.fillStyle = '#f8f6ee';
    ctx.fillRect(0, 0, 196, 56);
    ctx.strokeStyle = '#14171a';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 192, 52);
    ctx.fillStyle = '#183a68';
    ctx.fillRect(6, 6, 20, 44);
    ctx.fillStyle = '#f8f6ee';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('IND', 16, 36);
    ctx.fillStyle = '#14171a';
    ctx.font = 'bold 23px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(safe, 110, 29);
  });
}

function makeSpokedBikeWheel(radius = 0.326, width = 0.125): THREE.Group {
  const g = new THREE.Group();
  const tireMat = getMat(0x16181b, 0.9, 0.04);
  const chromeMat = getMat(0xe2e8ee, 0.14, 0.96);
  const hubMat = getMat(0xb8c0c8, 0.32, 0.82);

  // Ribbed classic tyre + curved chrome steel rim
  const tyre = makeMesh(
    new THREE.TorusGeometry(radius - 0.052, 0.058, 12, 26),
    tireMat,
    0,
    0,
    0,
    0,
    Math.PI / 2,
    0,
  );
  const rimRing = makeMesh(
    new THREE.TorusGeometry(radius - 0.095, 0.022, 10, 24),
    chromeMat,
    0,
    0,
    0,
    0,
    Math.PI / 2,
    0,
  );
  // Brushed alloy drum brake hub
  const hub = makeMesh(
    new THREE.CylinderGeometry(0.068, 0.068, width * 0.92, 16),
    hubMat,
    0,
    0,
    0,
    0,
    0,
    Math.PI / 2,
  );
  const axleNut = makeMesh(
    new THREE.CylinderGeometry(0.022, 0.022, width * 1.12, 10),
    chromeMat,
    0,
    0,
    0,
    0,
    0,
    Math.PI / 2,
  );
  g.add(tyre, rimRing, hub, axleNut);

  // 16 thin chrome wire spokes (8 crossed diameters)
  const spokeGeo = new THREE.CylinderGeometry(0.0032, 0.0032, (radius - 0.105) * 2, 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    const spoke = new THREE.Mesh(spokeGeo, chromeMat);
    spoke.position.x = i % 2 === 0 ? 0.016 : -0.016;
    spoke.rotation.x = a;
    g.add(spoke);
  }
  return g;
}

let rx100TankTexCache: THREE.CanvasTexture | null = null;
let rx100SideTexCache: THREE.CanvasTexture | null = null;

function getRx100TankBadgeTex(): THREE.CanvasTexture {
  if (rx100TankTexCache) return rx100TankTexCache;
  rx100TankTexCache = canvasTexture(256, 72, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Crisp white & gold Yamaha RX 100 pinstripe + bold lettering
    ctx.fillStyle = '#f8f6ee';
    ctx.fillRect(8, 12, w - 16, 4);
    ctx.fillStyle = '#e5b842';
    ctx.fillRect(14, 19, w - 28, 3);
    ctx.fillStyle = '#f8f6ee';
    ctx.font = '900 34px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('YAMAHA', w / 2, 43);
    ctx.fillStyle = '#e5b842';
    ctx.fillRect(28, 62, w - 56, 2.5);
  });
  return rx100TankTexCache;
}

function getRx100SideCoverTex(): THREE.CanvasTexture {
  if (rx100SideTexCache) return rx100SideTexCache;
  rx100SideTexCache = canvasTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#15181c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d8dde2';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#e8ecf0';
    ctx.fillRect(18, 28, w - 36, 4);
    ctx.fillStyle = '#f8f6ee';
    ctx.font = '900 44px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RX 100', w / 2, 68);
    ctx.fillStyle = '#d42f36';
    ctx.fillRect(46, 98, w - 92, 4);
  });
  return rx100SideTexCache;
}

function buildYamahaRx100(withRider = true, riderVariant = -1): THREE.Group {
  const g = new THREE.Group();
  const tex = getTexturePack();
  const factoryColor = 0x0e3b7a; // Iconic Yamaha Peacock Blue
  const enamel = new THREE.MeshPhysicalMaterial({
    name: 'enamel',
    color: factoryColor,
    roughness: 0.16,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });
  enamel.userData.factory = factoryColor;

  const chrome = new THREE.MeshStandardMaterial({ color: 0xe8eef4, roughness: 0.11, metalness: 0.97 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0xbcc4cc, roughness: 0.3, metalness: 0.85 });
  const frameBlack = new THREE.MeshStandardMaterial({ color: 0x181b1f, roughness: 0.45, metalness: 0.65 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.88, metalness: 0.05 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1c1a19, roughness: 0.84, metalness: 0.04 });

  // 18-inch Spoked Wire Wheels
  const wR = 0.326;
  const fw = makeSpokedBikeWheel(wR, 0.115);
  fw.name = 'frontWheel';
  fw.position.set(0, wR, -0.71);
  const rw = makeSpokedBikeWheel(wR, 0.13);
  rw.name = 'rearWheel';
  rw.position.set(0, wR, 0.67);
  g.add(fw, rw);

  // Double-Cradle Black Tubular Frame & Rear Swingarm
  g.add(makeMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8), frameBlack, 0, 0.74, -0.22, 1.35)); // backbone
  for (const d of [-1, 1]) {
    // Front cradle downtube
    g.add(makeMesh(new THREE.CylinderGeometry(0.017, 0.017, 0.56, 8), frameBlack, d * 0.065, 0.56, -0.34, -0.48));
    // Rear swingarm arms
    g.add(makeMesh(new THREE.BoxGeometry(0.032, 0.046, 0.58), frameBlack, d * 0.115, 0.34, 0.40, -0.05));
    // Rear subframe rails
    g.add(makeMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.66, 8), frameBlack, d * 0.11, 0.68, 0.42, 1.48));
    // Twin Rear Chrome Coil-Over Shock Absorbers
    g.add(makeMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 10), chrome, d * 0.13, 0.52, 0.55, -0.38));
    for (let si = -3; si <= 3; si++) {
      g.add(
        makeMesh(
          new THREE.TorusGeometry(0.031, 0.006, 6, 12),
          frameBlack,
          d * 0.13,
          0.52 + si * 0.034,
          0.55 - si * 0.014,
          Math.PI / 2 - 0.38,
        ),
      );
    }
    // Rider footpegs & pillion footpegs
    g.add(makeMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.13, 8), rubber, d * 0.18, 0.32, 0.12, 0, 0, Math.PI / 2));
    g.add(makeMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 8), rubber, d * 0.19, 0.36, 0.48, 0, 0, Math.PI / 2));
  }

  // Air-Cooled 2-Stroke Finned Engine & Brushed Aluminum Crankcases
  g.add(makeMesh(new THREE.CylinderGeometry(0.115, 0.125, 0.24, 14), alloy, 0, 0.39, 0.02, 0, 0, Math.PI / 2)); // crankcases
  g.add(makeMesh(new THREE.BoxGeometry(0.24, 0.16, 0.32), alloy, 0, 0.39, 0.06));
  // Cylinder barrel + 7 stacked cooling fins + slanted finned head
  g.add(makeMesh(new THREE.BoxGeometry(0.135, 0.18, 0.145), frameBlack, 0, 0.54, -0.05, 0.14));
  for (let fi = 0; fi < 7; fi++) {
    const fwFin = fi >= 5 ? 0.195 : 0.172;
    const fdFin = fi >= 5 ? 0.205 : 0.182;
    g.add(makeMesh(new THREE.BoxGeometry(fwFin, 0.01, fdFin), alloy, 0, 0.47 + fi * 0.024, -0.05 - fi * 0.003, 0.14));
  }
  // Spark plug + carburetor behind cylinder
  g.add(makeMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.065, 8), 0x262a2e, 0, 0.65, -0.07, 0.2));
  g.add(makeMesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10), alloy, 0, 0.49, 0.09, Math.PI / 2));
  // Iconic Kickstarter Lever (Right side)
  g.add(makeMesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 8), chrome, 0.145, 0.44, 0.12, -0.45));
  g.add(makeMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.075, 8), rubber, 0.185, 0.50, 0.16, 0, 0, Math.PI / 2));

  // Iconic Long Chrome Peashooter Exhaust (swept header pipe + straight megaphone silencer on right!)
  g.add(makeMesh(new THREE.CylinderGeometry(0.021, 0.021, 0.34, 10), chrome, 0.06, 0.43, -0.22, -0.78, 0.25));
  g.add(makeMesh(new THREE.CylinderGeometry(0.021, 0.021, 0.32, 10), chrome, 0.14, 0.27, -0.04, Math.PI / 2 - 0.1));
  g.add(makeMesh(new THREE.CylinderGeometry(0.042, 0.026, 0.88, 16), chrome, 0.175, 0.31, 0.44, Math.PI / 2 - 0.05));
  g.add(makeMesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 12), frameBlack, 0.175, 0.33, 0.89, Math.PI / 2 - 0.05));

  // Classic Teardrop Fuel Tank with "YAMAHA" flank decals & chrome fuel cap
  const tankMain = makeMesh(new THREE.SphereGeometry(0.22, 20, 14), enamel, 0, 0.825, -0.17);
  tankMain.scale.set(0.74, 0.62, 1.48);
  g.add(tankMain);
  const tankKnee = makeMesh(new THREE.BoxGeometry(0.26, 0.12, 0.34), enamel, 0, 0.77, -0.13);
  g.add(tankKnee);
  g.add(makeMesh(new THREE.CylinderGeometry(0.036, 0.038, 0.024, 14), chrome, 0, 0.962, -0.24)); // fuel cap
  const tankBadgeMat = new THREE.MeshBasicMaterial({ map: getRx100TankBadgeTex(), transparent: true });
  for (const d of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.10), tankBadgeMat);
    decal.position.set(d * 0.164, 0.835, -0.18);
    decal.rotation.y = d * Math.PI * 0.5;
    decal.rotation.x = 0.05;
    g.add(decal);
  }

  // Glossy Black Side Covers with "RX 100" Badges
  const sideCoverMat = new THREE.MeshLambertMaterial({ map: getRx100SideCoverTex() });
  for (const d of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.175, 0.30), [
      d > 0 ? sideCoverMat : frameBlack,
      d < 0 ? sideCoverMat : frameBlack,
      frameBlack,
      frameBlack,
      frameBlack,
      frameBlack,
    ]);
    panel.position.set(d * 0.125, 0.62, 0.18);
    panel.rotation.x = -0.08;
    g.add(panel);
  }

  // Long Flat Ribbed Black Bench Seat + Chrome Rear Grab Rail
  g.add(makeMesh(new THREE.BoxGeometry(0.265, 0.105, 0.68), seatMat, 0, 0.76, 0.34));
  for (let ri = 0; ri < 7; ri++) {
    g.add(makeMesh(new THREE.BoxGeometry(0.255, 0.014, 0.026), getMat(0x282523, 0.85, 0.05), 0, 0.814, 0.08 + ri * 0.085));
  }
  // Chrome U-bar grab rail behind seat
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 8), chrome, d * 0.135, 0.77, 0.64, Math.PI / 2 - 0.12));
  }
  g.add(makeMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.27, 8), chrome, 0, 0.79, 0.76, 0, 0, Math.PI / 2));

  // Front Telescopic Forks with Rubber Gaiters & Chrome Mudguards
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.021, 0.021, 0.72, 10), chrome, d * 0.092, 0.62, -0.60, 0.28));
    // Black rubber fork gaiters
    g.add(makeMesh(new THREE.CylinderGeometry(0.027, 0.029, 0.18, 10), rubber, d * 0.092, 0.56, -0.62, 0.28));
    // Headlamp chrome ear brackets
    g.add(makeMesh(new THREE.BoxGeometry(0.014, 0.045, 0.12), chrome, d * 0.098, 0.86, -0.62));
    // Amber round bullet turn indicators (front & rear)
    g.add(makeMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), chrome, d * 0.14, 0.83, -0.60, 0, 0, Math.PI / 2));
    g.add(makeMesh(new THREE.SphereGeometry(0.032, 10, 8), sharedMats.amber, d * 0.185, 0.83, -0.60));
    g.add(makeMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), chrome, d * 0.135, 0.72, 0.82, 0, 0, Math.PI / 2));
    g.add(makeMesh(new THREE.SphereGeometry(0.03, 10, 8), sharedMats.amber, d * 0.18, 0.72, 0.82));
  }

  // Curved Chrome Front & Rear Steel Fenders
  const fFenderPivot = new THREE.Group();
  fFenderPivot.position.set(0, wR, -0.71);
  const fFenderArc = makeMesh(
    new THREE.TorusGeometry(0.355, 0.055, 8, 16, Math.PI * 0.56),
    chrome,
    0,
    0,
    0,
    0,
    Math.PI / 2,
    0.68,
  );
  fFenderArc.scale.set(1.04, 1.0, 1.15);
  fFenderPivot.add(fFenderArc);
  g.add(fFenderPivot);

  const rFenderPivot = new THREE.Group();
  rFenderPivot.position.set(0, wR, 0.67);
  const rFenderArc = makeMesh(
    new THREE.TorusGeometry(0.36, 0.06, 8, 16, Math.PI * 0.52),
    chrome,
    0,
    0,
    0,
    0,
    Math.PI / 2,
    1.25,
  );
  rFenderArc.scale.set(1.04, 1.0, 1.18);
  rFenderPivot.add(rFenderArc);
  g.add(rFenderPivot);

  // Iconic Round Chrome Headlamp + Twin Analog Chrome Speedo/Tach Pods
  g.add(makeMesh(new THREE.CylinderGeometry(0.102, 0.088, 0.13, 18), chrome, 0, 0.87, -0.66, Math.PI / 2));
  g.add(makeMesh(new THREE.SphereGeometry(0.082, 14, 10), chrome, 0, 0.87, -0.60));
  g.add(makeMesh(new THREE.CircleGeometry(0.092, 18), sharedMats.light, 0, 0.87, -0.728, 0, Math.PI));
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.042, 0.040, 0.055, 14), chrome, d * 0.055, 0.99, -0.54, -0.45));
    g.add(makeMesh(new THREE.CircleGeometry(0.036, 14), frameBlack, d * 0.055, 1.015, -0.525, -Math.PI / 2 - 0.45));
  }

  // Upright Chrome Wide Handlebars, Grips & Round Chrome Mirrors
  g.add(makeMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.68, 10), chrome, 0, 0.985, -0.43, 0, 0, Math.PI / 2));
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.13, 10), rubber, d * 0.295, 0.985, -0.43, 0, 0, Math.PI / 2));
    // Mirror stalks & round chrome mirrors
    g.add(makeMesh(new THREE.CylinderGeometry(0.007, 0.007, 0.18, 6), chrome, d * 0.24, 1.07, -0.45, 0, 0, d * -0.42));
    g.add(makeMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 14), chrome, d * 0.29, 1.15, -0.46, Math.PI / 2));
  }

  // Rectangular Red Tail Lamp + Brake/Indicators + License Plate
  g.add(makeMesh(new THREE.BoxGeometry(0.13, 0.068, 0.055), 0x8f1814, 0, 0.72, 0.88));
  const bl = makeMesh(new THREE.BoxGeometry(0.125, 0.062, 0.025), sharedMats.red, 0, 0.72, 0.91);
  bl.name = 'brakelight';
  bl.visible = false;
  const indL = makeMesh(new THREE.SphereGeometry(0.034, 8, 8), sharedMats.amber, -0.18, 0.72, 0.82);
  indL.name = 'indL';
  indL.visible = false;
  const indR = makeMesh(new THREE.SphereGeometry(0.034, 8, 8), sharedMats.amber, 0.18, 0.72, 0.82);
  indR.name = 'indR';
  indR.visible = false;
  g.add(bl, indL, indR);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.075),
    new THREE.MeshLambertMaterial({ name: 'plateMat', map: makePlateTexture('TN 37 CK 4021') }),
  );
  plate.name = 'plateMesh';
  plate.position.set(0, 0.59, 0.91);
  g.add(plate);

  const cShadow = makeContactShadow(1.1, 2.35);
  g.add(cShadow);
  g.userData.contactShadow = cShadow;

  if (withRider && riderVariant === -1) {
    const hero = buildHeroRider({
      isScooter: false,
      isBullet: false,
      seatY: 0.79,
      seatZ: 0.24,
      torsoLean: -0.15,
      fabricNormal: tex.fabricNormal,
      gripOverride: { x: 0.295, y: 0.985, z: -0.43 },
    });
    g.add(hero);
  } else if (withRider) {
    // Traffic biker silhouette (keeps clean classic commuter look)
    const rider = new THREE.Group();
    rider.name = 'rider';
    const jacketMat = getMat([0x3b4a56, 0x264c73, 0x7d3528, 0x2f5e47][Math.abs(riderVariant) % 4], 0.85, 0.04);
    const pantsMat = getMat(0x1e252e, 0.88, 0.02);
    const helmetMat = getMat([0xedeae1, 0x1e252c, 0xb8352a][Math.abs(riderVariant) % 3], 0.2, 0.2);
    const torso = makeMesh(new THREE.BoxGeometry(0.32, 0.48, 0.2), jacketMat, 0, 1.05, 0.14, -0.2);
    const head = makeMesh(new THREE.SphereGeometry(0.135, 12, 10), helmetMat, 0, 1.38, 0.06);
    for (const d of [-1, 1]) {
      rider.add(makeMesh(new THREE.CylinderGeometry(0.065, 0.05, 0.45, 8), pantsMat, d * 0.14, 0.62, 0.06, 0.7));
      rider.add(makeMesh(new THREE.CylinderGeometry(0.045, 0.036, 0.52, 8), jacketMat, d * 0.22, 1.06, -0.16, 1.05, 0, d * -0.18));
    }
    rider.add(torso, head);
    g.add(rider);
  }

  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o !== cShadow && o.material !== sharedMats.light && o.material !== sharedMats.red) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

// ============================================================================
// AUTO-RICKSHAW GLB LOADERS (Pushpa 2 Player Edition + Normal AI Traffic)
// ============================================================================
let cachedPushpaAutoTemplate: THREE.Group | null = null;
let pushpaAutoLoading: Promise<THREE.Group> | null = null;
const pushpaAutoListeners = new Set<() => void>();

let cachedTrafficAutoTemplate: THREE.Group | null = null;
let trafficAutoLoading: Promise<THREE.Group> | null = null;

let cachedPushpaPajeroTemplate: THREE.Group | null = null;
let pushpaPajeroLoading: Promise<THREE.Group> | null = null;
const pushpaPajeroListeners = new Set<() => void>();

function mergeStaticMeshesByMaterial(
  model: THREE.Group,
  dropNames?: ReadonlySet<string>,
): THREE.Group {
  model.updateMatrixWorld(true);
  const out = new THREE.Group();
  const buckets = new Map<THREE.Material, Map<string, THREE.BufferGeometry[]>>();

  const visit = (obj: THREE.Object3D, dropped: boolean) => {
    const isDropped = dropped || Boolean(obj.name && dropNames?.has(obj.name));
    if (isDropped) return;
    if (obj instanceof THREE.Mesh && obj.geometry) {
      const mat = obj.material;
      if (Array.isArray(mat)) {
        const clone = new THREE.Mesh(obj.geometry, mat);
        clone.applyMatrix4(obj.matrixWorld);
        clone.castShadow = obj.castShadow;
        clone.receiveShadow = obj.receiveShadow;
        out.add(clone);
        return;
      }
      const g = obj.geometry.clone();
      g.applyMatrix4(obj.matrixWorld);
      const sig = (g.index ? 'I:' : 'N:') + Object.keys(g.attributes).sort().join(',');
      let bySig = buckets.get(mat);
      if (!bySig) {
        bySig = new Map();
        buckets.set(mat, bySig);
      }
      let list = bySig.get(sig);
      if (!list) {
        list = [];
        bySig.set(sig, list);
      }
      list.push(g);
    }
    for (const child of obj.children) {
      visit(child, false);
    }
  };

  visit(model, false);

  for (const [mat, bySig] of buckets.entries()) {
    const mProps = mat as THREE.Material & { name?: string; transparent?: boolean; opacity?: number };
    const isGlass =
      mProps.name === 'glass' ||
      Boolean(mProps.transparent && (mProps.opacity === undefined || mProps.opacity < 0.95));
    if (isGlass) {
      mat.depthWrite = false;
      // Keep windshields clear enough to see the road from real first-person interior camera
      if (mProps.opacity !== undefined && mProps.opacity > 0.36) {
        mProps.opacity = 0.28;
      }
    }
    for (const geos of bySig.values()) {
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (merged) {
        if (geos.length > 1) {
          for (const g of geos) g.dispose();
        }
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = !isGlass;
        mesh.receiveShadow = true;
        out.add(mesh);
      } else {
        for (const g of geos) {
          const mesh = new THREE.Mesh(g, mat);
          mesh.castShadow = !isGlass;
          mesh.receiveShadow = true;
          out.add(mesh);
        }
      }
    }
  }

  return out;
}

function normalizeLoadedAutoGltf(model: THREE.Group): THREE.Group {
  // Original GLB faces +Z; rotate 180 deg around Y so -Z is forward in Gully Rush!
  model.rotation.y = Math.PI;
  model.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const [targetW] = VEHICLE_DIM[0];
  const sc = rawSize.x > 0.1 ? targetW / rawSize.x : 0.85;
  model.scale.setScalar(sc);
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y;

  return mergeStaticMeshesByMaterial(model);
}

export function onPushpaAutoReady(cb: () => void): () => void {
  if (cachedPushpaAutoTemplate) {
    cb();
    return () => {};
  }
  pushpaAutoListeners.add(cb);
  void preloadPushpaAuto();
  return () => {
    pushpaAutoListeners.delete(cb);
  };
}

function normalizeNewAutoGltf(model: THREE.Group): THREE.Group {
  // Original GLB faces +Z; rotate 180 deg around Y so -Z is forward in Gully Rush!
  model.rotation.y = Math.PI;
  model.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const [targetW] = VEHICLE_DIM[0];
  const sc = rawSize.x > 0.1 ? targetW / rawSize.x : 0.945;
  model.scale.setScalar(sc);
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y;

  // Optimize glass & shadows while keeping full node hierarchy intact for real wheel spin,
  // front-fork/handlebar steering, and real 3D interior first-person driving!
  const tmpSize = new THREE.Vector3();
  const tmpBox = new THREE.Box3();
  const tunedMats = new Set<THREE.Material>();

  model.traverse((obj) => {
    // Tag animated steering & wheel pivots for VehiclePhysicsRig (model is rotated 180° around Y)
    if (obj.name === 'FrontWheel' || obj.name === 'RearLeftWheel' || obj.name === 'RearRightWheel') {
      obj.userData.spinSign = 1;
      obj.userData.skipAutoSteer = true;
    } else if (obj.name === 'FrontSteering' || obj.name === 'SteeringHandle') {
      obj.userData.isSteerPivot = true;
    }

    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    let hasGlass = false;
    for (const mat of mats) {
      if (!mat) continue;
      if (!tunedMats.has(mat)) {
        tunedMats.add(mat);
        const phys = mat as THREE.MeshPhysicalMaterial;
        const isTransmissionGlass = typeof phys.transmission === 'number' && phys.transmission > 0.05;
        const isTransparentGlass =
          Boolean(mat.transparent && (mat.opacity === undefined || mat.opacity < 0.95));
        if (isTransmissionGlass) {
          // Replace heavy full-scene transmission pass with crisp clearcoat windshield glass
          phys.transmission = 0;
          phys.thickness = 0;
          phys.transparent = true;
          phys.opacity = 0.14;
          phys.depthWrite = false;
          phys.roughness = 0.08;
          phys.metalness = 0.04;
          phys.clearcoat = 0.65;
          phys.clearcoatRoughness = 0.06;
          phys.side = THREE.DoubleSide;
          mat.needsUpdate = true;
          hasGlass = true;
        } else if (isTransparentGlass) {
          mat.depthWrite = false;
          if (mat.opacity !== undefined && mat.opacity > 0.42) {
            mat.opacity = 0.34;
          }
          hasGlass = true;
        }
      } else {
        const phys = mat as THREE.MeshPhysicalMaterial;
        if (mat.transparent && phys.depthWrite === false) hasGlass = true;
      }
    }

    if (hasGlass) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    } else {
      tmpBox.setFromObject(obj);
      tmpBox.getSize(tmpSize);
      obj.castShadow = Math.max(tmpSize.x, tmpSize.y, tmpSize.z) >= 0.08;
      obj.receiveShadow = true;
    }
  });

  const wrapper = new THREE.Group();
  wrapper.name = 'indianAutoRickshawRoot';
  wrapper.add(model);
  return wrapper;
}

export function preloadPushpaAuto(): Promise<THREE.Group> {
  if (cachedPushpaAutoTemplate) return Promise.resolve(cachedPushpaAutoTemplate);
  if (pushpaAutoLoading) return pushpaAutoLoading;

  const loader = new GLTFLoader();
  pushpaAutoLoading = new Promise<THREE.Group>((resolve) => {
    loader.load(
      '/assets/models/indian_auto_rickshaw_lod0.glb',
      (gltf) => {
        const root = normalizeNewAutoGltf(gltf.scene);
        cachedPushpaAutoTemplate = root;
        for (const cb of pushpaAutoListeners) cb();
        pushpaAutoListeners.clear();
        resolve(root);
      },
      undefined,
      () => {
        const fallback = new THREE.Group();
        cachedPushpaAutoTemplate = fallback;
        resolve(fallback);
      },
    );
  });
  return pushpaAutoLoading;
}

export function preloadTrafficAuto(): Promise<THREE.Group> {
  if (cachedTrafficAutoTemplate) return Promise.resolve(cachedTrafficAutoTemplate);
  if (trafficAutoLoading) return trafficAutoLoading;

  const loader = new GLTFLoader();
  trafficAutoLoading = new Promise<THREE.Group>((resolve) => {
    loader.load(
      '/assets/models/traffic_auto.glb',
      (gltf) => {
        const root = normalizeLoadedAutoGltf(gltf.scene);
        cachedTrafficAutoTemplate = root;
        resolve(root);
      },
      undefined,
      () => {
        const fallback = new THREE.Group();
        cachedTrafficAutoTemplate = fallback;
        resolve(fallback);
      },
    );
  });
  return trafficAutoLoading;
}

function normalizeLoadedPajeroGltf(model: THREE.Group): THREE.Group {
  // Original GLB faces +Z; rotate 180 deg around Y so -Z is forward in Gully Rush!
  model.rotation.y = Math.PI;
  model.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const [targetW] = VEHICLE_DIM[13];
  const sc = rawSize.x > 0.1 ? targetW / rawSize.x : 1.0;
  model.scale.setScalar(sc);
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y;

  // Drop hidden engine bay under closed hood and merge static meshes by material (428 -> ~45 draw calls)
  return mergeStaticMeshesByMaterial(model, new Set(['engine_bay']));
}

export function onPushpaPajeroReady(cb: () => void): () => void {
  if (cachedPushpaPajeroTemplate) {
    cb();
    return () => {};
  }
  pushpaPajeroListeners.add(cb);
  void preloadPushpaPajero();
  return () => {
    pushpaPajeroListeners.delete(cb);
  };
}

export function preloadPushpaPajero(): Promise<THREE.Group> {
  if (cachedPushpaPajeroTemplate) return Promise.resolve(cachedPushpaPajeroTemplate);
  if (pushpaPajeroLoading) return pushpaPajeroLoading;

  const loader = new GLTFLoader();
  pushpaPajeroLoading = new Promise<THREE.Group>((resolve) => {
    loader.load(
      '/assets/models/pushpa2_pajero.glb',
      (gltf) => {
        const root = normalizeLoadedPajeroGltf(gltf.scene);
        cachedPushpaPajeroTemplate = root;
        for (const cb of pushpaPajeroListeners) cb();
        pushpaPajeroListeners.clear();
        resolve(root);
      },
      undefined,
      () => {
        const fallback = new THREE.Group();
        cachedPushpaPajeroTemplate = fallback;
        resolve(fallback);
      },
    );
  });
  return pushpaPajeroLoading;
}

// Kick off background GLB preloads immediately on startup
void preloadPushpaAuto();
void preloadTrafficAuto();
void preloadPushpaPajero();

function buildGlbPajero(isPlayer = false): THREE.Group {
  const [w, l] = VEHICLE_DIM[13];
  const g = new THREE.Group();
  const glbSlot = new THREE.Group();
  glbSlot.name = 'pushpaPajeroGlbSlot';
  g.add(glbSlot);

  const attachGlb = (tpl: THREE.Group | null) => {
    if (!tpl || glbSlot.children.length > 0) return;
    glbSlot.add(tpl.clone(true));
  };

  if (cachedPushpaPajeroTemplate) attachGlb(cachedPushpaPajeroTemplate);
  else void preloadPushpaPajero().then((tpl) => attachGlb(tpl));

  const pajeroBeamGroup = new THREE.Group();
  pajeroBeamGroup.name = 'autoHeadlight';
  pajeroBeamGroup.visible = false;
  const beamGeo = new THREE.ConeGeometry(0.85, 6.2, 12, 1, true);
  beamGeo.translate(0, -3.1, 0);
  beamGeo.rotateX(Math.PI / 2 - 0.08);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe8a8,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const dx of [-0.62, 0.62]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(dx, 0.88, -l * 0.48);
    pajeroBeamGroup.add(beam);
  }
  g.add(pajeroBeamGroup);

  attachVehicleSignals(g, w, l, 0.86, false);
  const cShadow = makeContactShadow(w + 0.45, l + 0.45);
  g.add(cShadow);
  g.userData.contactShadow = cShadow;

  if (isPlayer) {
    const tex = getTexturePack();
    const hero = buildHeroRider({
      isScooter: true,
      isBullet: false,
      seatY: 0.66,
      seatZ: -0.14,
      torsoLean: -0.04,
      fabricNormal: tex.fabricNormal,
      gripOverride: { x: 0.16, y: 1.04, z: -0.46 },
      hipXOverride: 0.11,
    });
    // Seat Pushpa Raj on the Right-Hand-Drive driver seat (+X after 180 deg Y rotation)
    hero.position.set(0.39, 0, 0);
    for (const side of ['L', 'R'] as const) {
      const ul = hero.getObjectByName(`UpperLeg_${side}`);
      const ll = hero.getObjectByName(`LowerLeg_${side}`);
      if (ul) ul.rotation.set(1.25, 0, side === 'L' ? -0.07 : 0.07, 'XYZ');
      if (ll) ll.rotation.set(-1.2, 0, 0, 'XYZ');
    }
    g.add(hero);
  }

  return g;
}

function buildGlbAuto(usePushpaEdition: boolean, isPlayer = false): THREE.Group {
  const [w, l] = VEHICLE_DIM[0];
  const g = new THREE.Group();
  const glbSlot = new THREE.Group();
  glbSlot.name = usePushpaEdition ? 'pushpaAutoGlbSlot' : 'trafficAutoGlbSlot';
  g.add(glbSlot);

  const attachGlb = (tpl: THREE.Group | null) => {
    if (!tpl || glbSlot.children.length > 0) return;
    glbSlot.add(tpl.clone(true));
  };

  if (usePushpaEdition) {
    if (cachedPushpaAutoTemplate) attachGlb(cachedPushpaAutoTemplate);
    else void preloadPushpaAuto().then((tpl) => attachGlb(tpl));
  } else {
    if (cachedTrafficAutoTemplate) attachGlb(cachedTrafficAutoTemplate);
    else void preloadTrafficAuto().then((tpl) => attachGlb(tpl));
  }

  // Headlight projection cone (used at dusk/rain/night)
  const autoBeamGeo = new THREE.ConeGeometry(0.95, 5.2, 12, 1, true);
  autoBeamGeo.translate(0, -2.6, 0);
  autoBeamGeo.rotateX(Math.PI / 2 - 0.08);
  const autoBeam = new THREE.Mesh(
    autoBeamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffe8a8,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  autoBeam.name = 'autoHeadlight';
  autoBeam.position.set(0, 0.68, -1.19);
  autoBeam.visible = false;
  g.add(autoBeam);

  attachVehicleSignals(g, w, l, 0.56, false);
  const cShadow = makeContactShadow(w + 0.38, l + 0.38);
  g.add(cShadow);
  g.userData.contactShadow = cShadow;

  if (isPlayer) {
    const tex = getTexturePack();
    const hero = buildHeroRider({
      isScooter: true,
      isBullet: false,
      seatY: 0.45,
      seatZ: -0.09,
      torsoLean: -0.04,
      fabricNormal: tex.fabricNormal,
      gripOverride: { x: 0.30, y: 0.83, z: -0.60 },
      hipXOverride: 0.105,
    });
    for (const side of ['L', 'R'] as const) {
      const ul = hero.getObjectByName(`UpperLeg_${side}`);
      const ll = hero.getObjectByName(`LowerLeg_${side}`);
      if (ul) ul.rotation.set(1.25, 0, side === 'L' ? -0.1 : 0.1, 'XYZ');
      if (ll) ll.rotation.set(-1.2, 0, 0, 'XYZ');
    }
    g.add(hero);
  }

  return g;
}

// ============================================================================
// REAL MOTORCYCLE & SCOOTER BUILDERS
// ============================================================================
function makeAlloyBikeWheel(
  radius = 0.31,
  width = 0.14,
  spokes = 5,
  withDisc = true,
  rimColor = 0x262b30,
): THREE.Group {
  const g = new THREE.Group();
  const tireMat = getMat(0x15171a, 0.9, 0.04);
  const rimMat = getMat(rimColor, 0.28, 0.78);
  const hubMat = getMat(0x2b3036, 0.42, 0.72);
  const chromeMat = getMat(0xdce4ec, 0.16, 0.94);

  const tube = Math.max(0.042, radius * 0.19);
  const tyre = makeMesh(
    new THREE.TorusGeometry(radius - tube * 0.85, tube, 12, 26),
    tireMat,
    0,
    0,
    0,
    0,
    Math.PI / 2,
    0,
  );
  tyre.scale.z = Math.max(0.85, width / (tube * 2));
  const rimLip = makeMesh(
    new THREE.TorusGeometry(radius - tube * 1.55, 0.018, 10, 24),
    rimMat,
    0,
    0,
    0,
    0,
    Math.PI / 2,
    0,
  );
  const hub = makeMesh(
    new THREE.CylinderGeometry(0.056, 0.056, width * 0.84, 14),
    hubMat,
    0,
    0,
    0,
    0,
    0,
    Math.PI / 2,
  );
  g.add(tyre, rimLip, hub);

  const spokeLen = radius - tube * 1.55 - 0.035;
  const spokeGeo = new THREE.BoxGeometry(width * 0.28, spokeLen, 0.022);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const sp = new THREE.Mesh(spokeGeo, rimMat);
    sp.position.set(0, Math.cos(a) * (spokeLen * 0.5 + 0.03), Math.sin(a) * (spokeLen * 0.5 + 0.03));
    sp.rotation.x = a;
    g.add(sp);
  }

  if (withDisc) {
    const disc = makeMesh(
      new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.009, 20),
      chromeMat,
      width * 0.44,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    );
    const caliper = makeMesh(
      new THREE.BoxGeometry(0.034, 0.068, 0.052),
      getMat(0xc9962c, 0.35, 0.72),
      width * 0.48,
      radius * 0.34,
      radius * 0.24,
      -0.45,
    );
    g.add(disc, caliper);
  }
  return g;
}

function attachBikeRider(
  g: THREE.Group,
  isScooter: boolean,
  isBullet: boolean,
  withRider: boolean,
  riderVariant: number,
  seatY: number,
  seatZ: number,
  torsoLean: number,
  gripOverride?: { x: number; y: number; z: number },
): void {
  const tex = getTexturePack();
  if (withRider && riderVariant === -1) {
    const hero = buildHeroRider({
      isScooter,
      isBullet,
      seatY,
      seatZ,
      torsoLean,
      fabricNormal: tex.fabricNormal,
      gripOverride,
    });
    g.add(hero);
    return;
  }
  if (!withRider) return;

  const rider = new THREE.Group();
  rider.name = 'rider';
  g.add(rider);

  const chrome = getMat(0xdfe6eb, 0.14, 0.96);
  const isPolice = riderVariant === 999;
  const jacketPal = [0x3b4a56, 0x264c73, 0x7d3528, 0x2f5e47, 0x4b443e, 0xd8d1c2];
  const accentPal = [0xc97b36, 0x1e2c3a, 0xd8a133, 0xe8e2d5, 0xa8382c, 0x274e6e];
  const helmetPal = [0xedeae1, 0x1e252c, 0xb8352a, 0x2d5a7b, 0xded9cf];
  const pantsPal = [0x1d2530, 0x2b3440, 0x3b352d, 0x1e2b38];
  const pick = riderVariant < 0 ? 0 : Math.abs(riderVariant);

  const jacketCol = isPolice ? 0xb59a66 : jacketPal[pick % jacketPal.length];
  const accentCol = isPolice ? 0x1d3b66 : accentPal[pick % accentPal.length];
  const pantsCol = isPolice ? 0x8f774c : pantsPal[pick % pantsPal.length];
  const helmetCol = isPolice ? 0xf2f4f7 : helmetPal[pick % helmetPal.length];
  const skinCol = isPolice ? 0x8e5c3a : [0x9c6742, 0x875436, 0xaa744c][pick % 3];

  const jacketMat = new THREE.MeshStandardMaterial({
    name: 'riderJacket',
    color: jacketCol,
    roughness: 0.88,
    metalness: 0.04,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: tex.fabricRoughness,
  });
  const shirtAccent = new THREE.MeshStandardMaterial({
    color: accentCol,
    roughness: 0.84,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.3, 0.3),
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsCol,
    roughness: 0.9,
    metalness: 0.02,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.56, metalness: 0.08 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.62, metalness: 0.1 });
  const skinMat = makeSkinSssMaterial(skinCol);
  const helmetMat = new THREE.MeshPhysicalMaterial({
    name: 'riderHelmet',
    color: helmetCol,
    roughness: 0.14,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    envMapIntensity: 1.35,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    name: 'riderVisorMat',
    color: 0x111820,
    roughness: 0.06,
    metalness: 0.78,
    clearcoat: 1.0,
    envMapIntensity: 1.45,
  });

  for (const side of ['L', 'R'] as const) {
    const d = side === 'L' ? -1 : 1;
    const upper = new THREE.Group();
    upper.name = `UpperLeg_${side}`;
    upper.position.set(d * 0.145, seatY, seatZ);
    upper.add(makeMesh(new THREE.SphereGeometry(0.086, 12, 10), pantsMat, 0, -0.02, 0));
    upper.add(makeMesh(new THREE.CylinderGeometry(0.082, 0.065, 0.4, 12), pantsMat, 0, -0.21, 0));

    const lower = new THREE.Group();
    lower.name = `LowerLeg_${side}`;
    lower.position.set(0, -0.4, 0);
    lower.add(makeMesh(new THREE.SphereGeometry(0.062, 10, 8), pantsMat, 0, 0, 0));
    lower.add(makeMesh(new THREE.CylinderGeometry(0.06, 0.047, 0.38, 10), pantsMat, 0, -0.19, 0));

    const foot = new THREE.Group();
    foot.name = `Foot_${side}`;
    foot.position.set(0, -0.39, 0);
    foot.add(makeMesh(new THREE.BoxGeometry(0.095, 0.072, 0.21), bootMat, 0, -0.02, -0.055));
    foot.add(makeMesh(new THREE.SphereGeometry(0.046, 8, 6), bootMat, 0, -0.024, -0.15));
    lower.add(foot);
    upper.add(lower);
    rider.add(upper);
  }

  const torso = new THREE.Group();
  torso.name = 'riderTorso';
  torso.position.set(0, seatY, seatZ);
  torso.rotation.x = torsoLean;

  const pelvisMesh = makeMesh(new THREE.CylinderGeometry(0.148, 0.16, 0.14, 14), pantsMat, 0, 0.02, 0);
  pelvisMesh.scale.set(1.08, 1, 0.72);
  torso.add(pelvisMesh);
  const hipHem = makeMesh(new THREE.CylinderGeometry(0.158, 0.154, 0.042, 14), bootMat, 0, 0.088, 0);
  hipHem.scale.set(1.08, 1, 0.72);
  torso.add(hipHem);
  torso.add(makeMesh(new THREE.BoxGeometry(0.055, 0.045, 0.022), chrome, 0, 0.088, -0.11));

  const waist = makeMesh(new THREE.CylinderGeometry(0.156, 0.144, 0.21, 14), jacketMat, 0, 0.195, 0);
  waist.scale.set(1.1, 1, 0.68);
  torso.add(waist);
  const chest = makeMesh(new THREE.CylinderGeometry(0.184, 0.156, 0.21, 14), jacketMat, 0, 0.375, -0.004);
  chest.scale.set(1.12, 1, 0.7);
  torso.add(chest);

  const shoulderYoke = makeMesh(new THREE.SphereGeometry(0.182, 16, 12), jacketMat, 0, 0.455, 0.0);
  shoulderYoke.scale.set(1.14, 0.42, 0.66);
  torso.add(shoulderYoke);

  for (const d of [-1, 1]) {
    const trap = makeMesh(new THREE.CylinderGeometry(0.046, 0.072, 0.135, 10), jacketMat, d * 0.115, 0.49, 0.004, 0, 0, d * 0.92);
    trap.scale.set(1, 1, 0.85);
    torso.add(trap);
    const blade = makeMesh(new THREE.SphereGeometry(0.076, 10, 8), jacketMat, d * 0.086, 0.415, 0.068);
    blade.scale.set(0.95, 1.15, 0.48);
    torso.add(blade);
    const seam = makeMesh(new THREE.BoxGeometry(0.014, 0.18, 0.025), shirtAccent, d * 0.158, 0.43, 0.095, 0, 0, d * -0.18);
    torso.add(seam);
  }

  const collar = makeMesh(new THREE.CylinderGeometry(0.076, 0.094, 0.062, 14), shirtAccent, 0, 0.518, -0.005);
  collar.scale.set(1.02, 1, 0.96);
  torso.add(collar);
  torso.add(makeMesh(new THREE.BoxGeometry(0.016, 0.34, 0.018), getMat(0x16191d, 0.72, 0.18), 0, 0.31, 0.116));

  if (isPolice) {
    torso.add(makeMesh(new THREE.BoxGeometry(0.045, 0.42, 0.235), 0x16428c, 0, 0.34, 0, 0, 0, 0.45));
    torso.add(makeMesh(new THREE.BoxGeometry(0.38, 0.045, 0.245), 0xf5d03b, 0, 0.35, 0));
  } else if (riderVariant !== 0 && pick % 2 === 0) {
    const pack = makeMesh(new THREE.BoxGeometry(0.25, 0.33, 0.12), 0x242c35, 0, 0.33, 0.165, 0, 0, 0, 0.85);
    torso.add(pack);
    torso.add(makeMesh(new THREE.BoxGeometry(0.22, 0.026, 0.132), 0x5c6874, 0, 0.41, 0.172));
    for (const d of [-1, 1]) {
      torso.add(makeMesh(new THREE.BoxGeometry(0.032, 0.35, 0.026), 0x1f262e, d * 0.105, 0.35, -0.105));
    }
  }

  const gripX = gripOverride?.x ?? (isScooter ? 0.275 : isBullet ? 0.34 : 0.305);
  const gripY = gripOverride?.y ?? (isScooter ? 1.0 : 0.985);
  const gripZ = gripOverride?.z ?? (isScooter ? -0.38 : -0.42);
  const upperLen = 0.295;
  const foreLen = 0.275;
  const downAxis = new THREE.Vector3(0, -1, 0);
  const invTorsoQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(torsoLean, 0, 0)).invert();

  for (const side of ['L', 'R'] as const) {
    const d = side === 'L' ? -1 : 1;
    const shoulderLocal = new THREE.Vector3(d * 0.195, 0.448, 0.0);
    const targetLocal = new THREE.Vector3(
      d * gripX - torso.position.x,
      gripY - torso.position.y,
      gripZ - torso.position.z,
    ).applyQuaternion(invTorsoQuat);

    const toTarget = targetLocal.clone().sub(shoulderLocal);
    const maxReach = upperLen + foreLen - 0.012;
    const dist = Math.min(maxReach, Math.max(0.18, toTarget.length()));
    const dir = toTarget.clone().normalize();

    const pole = new THREE.Vector3(d * 0.85, -0.45, 0.28).normalize();
    const sideOrtho = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    const cosA = THREE.MathUtils.clamp(
      (upperLen * upperLen + dist * dist - foreLen * foreLen) / (2 * upperLen * dist),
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
    const upperQuat = new THREE.Quaternion().setFromUnitVectors(downAxis, upperDir);
    const foreLocalQuat = upperQuat.clone().invert().multiply(new THREE.Quaternion().setFromUnitVectors(downAxis, foreDir));

    const arm = new THREE.Group();
    arm.name = `riderArm${side}`;
    arm.position.copy(shoulderLocal);
    arm.quaternion.copy(upperQuat);
    const delt = makeMesh(new THREE.SphereGeometry(0.068, 12, 10), jacketMat, 0, 0.008, 0);
    delt.scale.set(0.95, 1.05, 1.0);
    arm.add(delt);
    arm.add(makeMesh(new THREE.CylinderGeometry(0.056, 0.047, upperLen, 12), jacketMat, 0, -upperLen * 0.5, 0));

    const elbow = new THREE.Group();
    elbow.position.set(0, -upperLen, 0);
    elbow.quaternion.copy(foreLocalQuat);
    elbow.add(makeMesh(new THREE.SphereGeometry(0.047, 10, 8), jacketMat, 0, 0, 0));
    elbow.add(makeMesh(new THREE.CylinderGeometry(0.046, 0.036, foreLen, 12), jacketMat, 0, -foreLen * 0.5, 0));
    elbow.add(makeMesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 10), gloveMat, 0, -foreLen + 0.02, 0));
    const fist = makeMesh(new THREE.SphereGeometry(0.044, 10, 8), gloveMat, 0, -foreLen, 0);
    fist.scale.set(1.05, 0.9, 1.15);
    elbow.add(fist);

    arm.add(elbow);
    torso.add(arm);
  }

  torso.add(makeMesh(new THREE.CylinderGeometry(0.056, 0.065, 0.1, 12), skinMat, 0, 0.555, -0.008));
  const head = new THREE.Group();
  head.name = 'riderHead';
  head.position.set(0, 0.59, -0.014);
  head.rotation.x = -torsoLean * 0.92;
  const dome = makeMesh(new THREE.SphereGeometry(0.146, 18, 14), helmetMat, 0, 0.13, 0.01);
  dome.scale.set(0.95, 1.03, 1.07);
  head.add(dome);
  head.add(makeMesh(new THREE.BoxGeometry(0.215, 0.082, 0.12), helmetMat, 0, 0.055, -0.082));
  head.add(makeMesh(new THREE.BoxGeometry(0.042, 0.038, 0.265), isPolice ? 0x16428c : accentCol, 0, 0.262, 0.01));
  const visorPivot = new THREE.Group();
  visorPivot.name = 'riderVisor';
  visorPivot.position.set(0, 0.135, -0.072);
  const visor = makeMesh(
    new THREE.CylinderGeometry(0.134, 0.134, 0.094, 18, 1, true, Math.PI * 0.65, Math.PI * 0.7),
    visorMat,
    0,
    -0.01,
    0.05,
  );
  visorPivot.add(visor);
  head.add(visorPivot);
  torso.add(head);

  rider.add(torso);
}

// 1. REAL KOVAI SCOOTER 125 (Activa / Jupiter / Access 125 style step-through)
function buildScooter125(withRider = true, riderVariant = -1): THREE.Group {
  const g = new THREE.Group();
  const factoryColor = 0x1f7368; // Metallic Kovai Teal
  const enamel = new THREE.MeshPhysicalMaterial({
    name: 'enamel',
    color: factoryColor,
    roughness: 0.16,
    metalness: 0.56,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.32,
  });
  enamel.userData.factory = factoryColor;

  const chrome = new THREE.MeshStandardMaterial({ color: 0xe4ebf0, roughness: 0.13, metalness: 0.96 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0xbcc4cc, roughness: 0.34, metalness: 0.82 });
  const darkTrim = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.72, metalness: 0.15 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.9, metalness: 0.04 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x221e1c, roughness: 0.82, metalness: 0.04 });
  const smokedGlass = new THREE.MeshPhysicalMaterial({
    color: 0x101820,
    roughness: 0.08,
    metalness: 0.65,
    clearcoat: 1.0,
  });

  // 12-inch front / 10-inch rear 5-spoke cast alloy wheels with front disc brake
  const fw = makeAlloyBikeWheel(0.255, 0.115, 5, true, 0x30363c);
  fw.name = 'frontWheel';
  fw.position.set(0, 0.255, -0.62);
  const rw = makeAlloyBikeWheel(0.238, 0.125, 5, false, 0x30363c);
  rw.name = 'rearWheel';
  rw.position.set(0, 0.238, 0.58);
  g.add(fw, rw);

  // Sculpted Front Apron Shield (aerodynamic swept profile!)
  const apron = extrudeSideProfile(
    [
      [-0.56, 0.44],
      [-0.59, 0.68],
      [-0.49, 0.92],
      [-0.36, 0.92],
      [-0.34, 0.42],
      [-0.39, 0.32],
      [-0.49, 0.32],
    ],
    0.39,
    enamel,
    0.045,
    0.045,
  );
  g.add(apron);

  // Sculpted bulbous Rear Scooter Body Cowling
  const rearCowl = extrudeSideProfile(
    [
      [0.02, 0.36],
      [0.04, 0.72],
      [0.68, 0.75],
      [0.84, 0.68],
      [0.84, 0.44],
      [0.60, 0.36],
    ],
    0.45,
    enamel,
    0.055,
    0.055,
  );
  g.add(rearCowl);

  // Inner dark leg-shield panel, glove hook & flat anti-slip ribbed floorboard
  g.add(makeMesh(new THREE.BoxGeometry(0.33, 0.50, 0.06), darkTrim, 0, 0.63, -0.31, 0.22));
  g.add(makeMesh(new THREE.BoxGeometry(0.38, 0.075, 0.50), darkTrim, 0, 0.31, -0.09));
  for (let ri = -2; ri <= 2; ri++) {
    g.add(makeMesh(new THREE.BoxGeometry(0.025, 0.014, 0.42), rubber, ri * 0.065, 0.352, -0.09));
  }
  // Under-floor steel stand & chassis skirt
  g.add(makeMesh(new THREE.BoxGeometry(0.30, 0.08, 0.48), darkTrim, 0, 0.24, -0.08));

  // Front V-Chrome Nose Garnish, Clear-Lens Apron Headlamp & Amber Turn Blinkers
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.BoxGeometry(0.024, 0.26, 0.03), chrome, d * 0.08, 0.72, -0.585, 0.32, 0, d * -0.34));
    // Integrated amber front indicators
    g.add(makeMesh(new THREE.BoxGeometry(0.075, 0.11, 0.04), sharedMats.amber, d * 0.145, 0.73, -0.56, 0.32, d * 0.28));
    // Chrome telescopic fork legs
    g.add(makeMesh(new THREE.CylinderGeometry(0.022, 0.020, 0.46, 10), alloy, d * 0.075, 0.43, -0.55, 0.26));
    // Rear pillion folding aluminum footpegs
    g.add(makeMesh(new THREE.BoxGeometry(0.075, 0.025, 0.045), alloy, d * 0.24, 0.40, 0.16));
    // Chrome "125" side trim strip
    g.add(makeMesh(new THREE.BoxGeometry(0.018, 0.024, 0.48), chrome, d * 0.232, 0.62, 0.44));
  }
  // Curved painted front mudguard
  const fFender = makeMesh(new THREE.TorusGeometry(0.28, 0.062, 8, 16, Math.PI * 0.48), enamel, 0, 0.255, -0.62, 0, Math.PI / 2, 0.80);
  fFender.scale.set(1.02, 1.0, 1.15);
  g.add(fFender);

  // Sculpted Handlebar Cowling, Multi-Reflector Headlamp, Smoked Visor & Speedo Pod
  g.add(makeMesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), enamel, 0, 1.00, -0.38, -0.14));
  g.add(makeMesh(new THREE.BoxGeometry(0.26, 0.09, 0.04), smokedGlass, 0, 1.07, -0.45, -0.48));
  g.add(makeMesh(new THREE.CircleGeometry(0.076, 16), sharedMats.light, 0, 0.99, -0.495, -0.14, Math.PI));
  g.add(makeMesh(new THREE.BoxGeometry(0.16, 0.065, 0.02), darkTrim, 0, 1.07, -0.32, -0.9)); // speedo bezel
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.13, 10), rubber, d * 0.27, 0.995, -0.37, 0, 0, Math.PI / 2));
    g.add(makeMesh(new THREE.CylinderGeometry(0.007, 0.007, 0.15, 6), darkTrim, d * 0.21, 1.08, -0.39, 0, 0, d * -0.42));
    g.add(makeMesh(new THREE.BoxGeometry(0.095, 0.055, 0.02), darkTrim, d * 0.27, 1.15, -0.39));
  }

  // Two-Tier Plush Scooter Saddle & Cast Aluminum Rear Grab Rail
  g.add(makeMesh(new THREE.BoxGeometry(0.32, 0.10, 0.64), seatMat, 0, 0.79, 0.36));
  g.add(makeMesh(new THREE.BoxGeometry(0.29, 0.06, 0.28), seatMat, 0, 0.84, 0.54));
  g.add(makeMesh(new THREE.BoxGeometry(0.28, 0.04, 0.14), alloy, 0, 0.83, 0.77));
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.BoxGeometry(0.04, 0.04, 0.18), alloy, d * 0.14, 0.83, 0.70));
  }

  // Left-Side CVT Belt-Drive Housing + Kickstarter & Right-Side Upswept Muffler + Heat Shield
  g.add(makeMesh(new THREE.BoxGeometry(0.09, 0.17, 0.54), alloy, -0.145, 0.29, 0.36));
  g.add(makeMesh(new THREE.CylinderGeometry(0.068, 0.068, 0.10, 12), alloy, -0.15, 0.29, 0.56, 0, 0, Math.PI / 2));
  g.add(makeMesh(new THREE.CylinderGeometry(0.045, 0.032, 0.56, 12), darkTrim, 0.16, 0.30, 0.42, Math.PI / 2 - 0.16));
  g.add(makeMesh(new THREE.BoxGeometry(0.018, 0.065, 0.40), chrome, 0.205, 0.31, 0.43, -0.16));

  // Rear Fender Flap, Tail Lamp Cluster & Plate
  g.add(makeMesh(new THREE.BoxGeometry(0.18, 0.24, 0.04), darkTrim, 0, 0.39, 0.81, 0.22));
  g.add(makeMesh(new THREE.BoxGeometry(0.17, 0.085, 0.045), 0x991b18, 0, 0.65, 0.85));
  const bl = makeMesh(new THREE.BoxGeometry(0.15, 0.075, 0.03), sharedMats.red, 0, 0.65, 0.875);
  bl.name = 'brakelight';
  bl.visible = false;
  const indL = makeMesh(new THREE.BoxGeometry(0.055, 0.055, 0.04), sharedMats.amber, -0.125, 0.65, 0.855);
  indL.name = 'indL';
  indL.visible = false;
  const indR = makeMesh(new THREE.BoxGeometry(0.055, 0.055, 0.04), sharedMats.amber, 0.125, 0.65, 0.855);
  indR.name = 'indR';
  indR.visible = false;
  g.add(bl, indL, indR);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.07),
    new THREE.MeshLambertMaterial({ name: 'plateMat', map: makePlateTexture('TN 37 CK 4021') }),
  );
  plate.name = 'plateMesh';
  plate.position.set(0, 0.48, 0.845);
  g.add(plate);

  const cShadow = makeContactShadow(1.05, 2.2);
  g.add(cShadow);
  g.userData.contactShadow = cShadow;

  attachBikeRider(g, true, false, withRider, riderVariant, 0.84, 0.24, -0.05, {
    x: 0.27,
    y: 0.995,
    z: -0.37,
  });

  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o !== cShadow && o.material !== sharedMats.light && o.material !== sharedMats.red) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

// 2. REAL NILGIRI STREET 250 (Pulsar N250 / Dominar / Duke 250 Streetfighter)
function buildStreet250(withRider = true, riderVariant = -1): THREE.Group {
  const g = new THREE.Group();
  const factoryColor = 0xb52420; // Metallic Crimson Red
  const enamel = new THREE.MeshPhysicalMaterial({
    name: 'enamel',
    color: factoryColor,
    roughness: 0.15,
    metalness: 0.58,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });
  enamel.userData.factory = factoryColor;

  const usdGold = new THREE.MeshStandardMaterial({ color: 0xd4a438, roughness: 0.22, metalness: 0.86 });
  const frameBlack = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.46, metalness: 0.65 });
  const bronzeEngine = new THREE.MeshStandardMaterial({ color: 0x5c4b37, roughness: 0.38, metalness: 0.72 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0xc2cad2, roughness: 0.26, metalness: 0.86 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9, metalness: 0.04 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1d1c1e, roughness: 0.82, metalness: 0.04 });

  // 17-inch 10-Spoke Sport Alloy Wheels with Front & Rear Disc Brakes
  const fw = makeAlloyBikeWheel(0.315, 0.125, 10, true, 0x202429);
  fw.name = 'frontWheel';
  fw.position.set(0, 0.315, -0.71);
  const rw = makeAlloyBikeWheel(0.318, 0.175, 10, true, 0x202429);
  rw.name = 'rearWheel';
  rw.position.set(0, 0.318, 0.67);
  g.add(fw, rw);

  // Muscular Streetfighter Fuel Tank + Aggressive Forward Tank Shrouds & Belly Pan
  const tankBody = makeMesh(new THREE.SphereGeometry(0.24, 18, 14), enamel, 0, 0.84, -0.17);
  tankBody.scale.set(0.86, 0.66, 1.44);
  g.add(tankBody);
  g.add(makeMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 12), alloy, 0, 0.995, -0.21));
  for (const d of [-1, 1]) {
    // Forward radiator shroud wings
    const shroud = extrudeSideProfile(
      [
        [-0.48, 0.62],
        [-0.42, 0.88],
        [-0.14, 0.86],
        [-0.24, 0.56],
      ],
      0.06,
      enamel,
      0.02,
      0.02,
    );
    shroud.position.x = d * 0.17;
    shroud.rotation.y = d * -0.14;
    g.add(shroud);
    // Perimeter trellis frame bars
    g.add(makeMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), frameBlack, d * 0.13, 0.72, -0.05, 1.38));
    // Cast aluminum rear swingarm
    g.add(makeMesh(new THREE.BoxGeometry(0.036, 0.062, 0.56), alloy, d * 0.125, 0.35, 0.40, -0.08));
    // Split pillion grab rails
    g.add(makeMesh(new THREE.BoxGeometry(0.028, 0.025, 0.24), alloy, d * 0.135, 0.85, 0.66, -0.22));
    // Rider & pillion rear-set footpegs
    g.add(makeMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), alloy, d * 0.19, 0.34, 0.14, 0, 0, Math.PI / 2));
    g.add(makeMesh(new THREE.CylinderGeometry(0.013, 0.013, 0.10, 8), alloy, d * 0.20, 0.44, 0.46, 0, 0, Math.PI / 2));
  }

  // Belly Pan Engine Cowl + Liquid-Cooled DOHC Engine + Front Radiator
  g.add(makeMesh(new THREE.BoxGeometry(0.24, 0.13, 0.42), enamel, 0, 0.27, -0.08, 0.12));
  g.add(makeMesh(new THREE.BoxGeometry(0.28, 0.26, 0.32), frameBlack, 0, 0.47, -0.02));
  g.add(makeMesh(new THREE.CylinderGeometry(0.095, 0.105, 0.31, 14), bronzeEngine, 0, 0.42, 0.02, 0, 0, Math.PI / 2));
  g.add(makeMesh(new THREE.BoxGeometry(0.24, 0.22, 0.06), frameBlack, 0, 0.56, -0.34, 0.24)); // radiator

  // Rear Red-Coil Monoshock Tucked Under Split Seat
  g.add(makeMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.26, 10), 0xd42f36, 0, 0.53, 0.24, 0.55));

  // Upswept Twin-Port Stubby Streetfighter Exhaust on Right Side
  g.add(makeMesh(new THREE.CylinderGeometry(0.021, 0.021, 0.32, 10), alloy, 0.06, 0.42, -0.22, -0.78));
  g.add(makeMesh(new THREE.CylinderGeometry(0.056, 0.042, 0.46, 14), frameBlack, 0.165, 0.35, 0.32, Math.PI / 2 - 0.28));
  g.add(makeMesh(new THREE.BoxGeometry(0.02, 0.075, 0.34), alloy, 0.215, 0.35, 0.33, -0.28));

  // Split Stepped Sport Seats + Sharp Upswept Tail Section + Tyre Hugger
  g.add(makeMesh(new THREE.BoxGeometry(0.27, 0.095, 0.36), seatMat, 0, 0.76, 0.18));
  g.add(makeMesh(new THREE.BoxGeometry(0.23, 0.085, 0.30), seatMat, 0, 0.84, 0.52, -0.14));
  const tailWing = extrudeSideProfile(
    [
      [0.36, 0.72],
      [0.86, 0.88],
      [0.92, 0.82],
      [0.52, 0.64],
    ],
    0.24,
    enamel,
    0.03,
    0.03,
  );
  g.add(tailWing);
  // Rear wheel mud-hugger
  const hugger = makeMesh(new THREE.TorusGeometry(0.34, 0.065, 8, 14, Math.PI * 0.38), frameBlack, 0, 0.318, 0.67, 0, Math.PI / 2, 0.65);
  hugger.scale.set(1.02, 1.0, 1.18);
  g.add(hugger);

  // USD Gold Front Forks, Sharp Streetfighter LED Headlamp Cowl & Digital LCD Dash
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.028, 0.026, 0.46, 10), usdGold, d * 0.098, 0.72, -0.57, 0.28));
    g.add(makeMesh(new THREE.CylinderGeometry(0.020, 0.020, 0.32, 10), alloy, d * 0.098, 0.46, -0.66, 0.28));
  }
  const fFender = makeMesh(new THREE.TorusGeometry(0.345, 0.06, 8, 14, Math.PI * 0.46), enamel, 0, 0.315, -0.71, 0, Math.PI / 2, 0.82);
  fFender.scale.set(1.02, 1.0, 1.14);
  g.add(fFender);

  // Angular Streetfighter Headlamp Mask + DRL Brow + Flyscreen
  g.add(makeMesh(new THREE.BoxGeometry(0.22, 0.18, 0.16), enamel, 0, 0.85, -0.63, -0.22));
  g.add(makeMesh(new THREE.BoxGeometry(0.16, 0.09, 0.04), sharedMats.light, 0, 0.84, -0.71, -0.22));
  g.add(makeMesh(new THREE.BoxGeometry(0.18, 0.09, 0.025), frameBlack, 0, 0.96, -0.60, -0.45));
  g.add(makeMesh(new THREE.BoxGeometry(0.14, 0.065, 0.02), frameBlack, 0, 0.99, -0.49, -0.85)); // digital LCD dash

  // Tapered Black Fatbar Handlebars & Angular Sport Mirrors
  g.add(makeMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.70, 10), frameBlack, 0, 0.975, -0.42, 0, 0, Math.PI / 2));
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.021, 0.021, 0.13, 10), rubber, d * 0.30, 0.975, -0.42, 0, 0, Math.PI / 2));
    g.add(makeMesh(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 6), frameBlack, d * 0.25, 1.06, -0.44, 0, 0, d * -0.48));
    g.add(makeMesh(new THREE.BoxGeometry(0.11, 0.055, 0.02), frameBlack, d * 0.32, 1.12, -0.45, 0, 0, d * 0.15));
  }

  // Tail Tidy + Split LED Tail Lamp + Plate
  g.add(makeMesh(new THREE.BoxGeometry(0.08, 0.18, 0.04), frameBlack, 0, 0.70, 0.88, 0.45));
  const bl = makeMesh(new THREE.BoxGeometry(0.16, 0.05, 0.03), sharedMats.red, 0, 0.83, 0.92);
  bl.name = 'brakelight';
  bl.visible = false;
  const indL = makeMesh(new THREE.BoxGeometry(0.055, 0.028, 0.03), sharedMats.amber, -0.12, 0.76, 0.88);
  indL.name = 'indL';
  indL.visible = false;
  const indR = makeMesh(new THREE.BoxGeometry(0.055, 0.028, 0.03), sharedMats.amber, 0.12, 0.76, 0.88);
  indR.name = 'indR';
  indR.visible = false;
  g.add(bl, indL, indR);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.07),
    new THREE.MeshLambertMaterial({ name: 'plateMat', map: makePlateTexture('TN 37 CK 4021') }),
  );
  plate.name = 'plateMesh';
  plate.position.set(0, 0.64, 0.935);
  g.add(plate);

  const cShadow = makeContactShadow(1.15, 2.38);
  g.add(cShadow);
  g.userData.contactShadow = cShadow;

  attachBikeRider(g, false, false, withRider, riderVariant, 0.80, 0.21, -0.22, {
    x: 0.30,
    y: 0.975,
    z: -0.42,
  });

  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o !== cShadow && o.material !== sharedMats.light && o.material !== sharedMats.red) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

// 3. REAL KONGU CRUISER 350 (Honda H'ness CB350 / Meteor 350 Roadster Cruiser)
function buildCruiser350(withRider = true, riderVariant = -1): THREE.Group {
  const g = new THREE.Group();
  const factoryColor = 0x164c3d; // Deep Kongu Emerald
  const enamel = new THREE.MeshPhysicalMaterial({
    name: 'enamel',
    color: factoryColor,
    roughness: 0.15,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });
  enamel.userData.factory = factoryColor;

  const chrome = new THREE.MeshStandardMaterial({ color: 0xe6edf2, roughness: 0.12, metalness: 0.97 });
  const frameBlack = new THREE.MeshStandardMaterial({ color: 0x181b1f, roughness: 0.48, metalness: 0.65 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9, metalness: 0.04 });
  const tanLeather = new THREE.MeshStandardMaterial({ color: 0x4b2a17, roughness: 0.78, metalness: 0.04 });

  // 19-inch front / 18-inch rear machined multi-spoke alloy cruiser wheels with disc brakes
  const fw = makeAlloyBikeWheel(0.336, 0.135, 7, true, 0x2a2f36);
  fw.name = 'frontWheel';
  fw.position.set(0, 0.336, -0.72);
  const rw = makeAlloyBikeWheel(0.322, 0.175, 7, true, 0x2a2f36);
  rw.name = 'rearWheel';
  rw.position.set(0, 0.322, 0.67);
  g.add(fw, rw);

  // Sculpted Cruiser Teardrop Tank with Chrome Knee Trim & Tank Badge
  const tank = makeMesh(new THREE.SphereGeometry(0.26, 20, 14), enamel, 0, 0.85, -0.17);
  tank.scale.set(0.92, 0.68, 1.50);
  g.add(tank);
  g.add(makeMesh(new THREE.CylinderGeometry(0.038, 0.038, 0.024, 14), chrome, 0, 1.02, -0.22));
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.BoxGeometry(0.025, 0.032, 0.38), chrome, d * 0.228, 0.855, -0.17));
    g.add(makeMesh(new THREE.BoxGeometry(0.025, 0.085, 0.22), rubber, d * 0.215, 0.80, -0.08));
    // Double-cradle frame, rear swingarm & twin rear coil-over shocks
    g.add(makeMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 8), frameBlack, d * 0.075, 0.56, -0.35, -0.48));
    g.add(makeMesh(new THREE.BoxGeometry(0.035, 0.05, 0.58), frameBlack, d * 0.125, 0.34, 0.40, -0.04));
    g.add(makeMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.36, 10), chrome, d * 0.14, 0.52, 0.55, -0.38));
    for (let si = -3; si <= 3; si++) {
      g.add(makeMesh(new THREE.TorusGeometry(0.033, 0.0065, 6, 12), frameBlack, d * 0.14, 0.52 + si * 0.034, 0.55 - si * 0.014, Math.PI / 2 - 0.38));
    }
    // Glossy side covers
    g.add(makeMesh(new THREE.BoxGeometry(0.05, 0.18, 0.28), enamel, d * 0.135, 0.61, 0.17));
    g.add(makeMesh(new THREE.BoxGeometry(0.02, 0.045, 0.16), chrome, d * 0.162, 0.62, 0.17));
    // Cruiser forward footpegs
    g.add(makeMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), rubber, d * 0.19, 0.32, -0.10, 0, 0, Math.PI / 2));
  }

  // Heavy 350cc Air-Cooled Finned Engine with Machined Fin Edges & Chrome Cases
  g.add(makeMesh(new THREE.CylinderGeometry(0.135, 0.145, 0.30, 14), chrome, 0, 0.40, 0.01, 0, 0, Math.PI / 2));
  g.add(makeMesh(new THREE.BoxGeometry(0.28, 0.22, 0.36), frameBlack, 0, 0.41, 0.04));
  g.add(makeMesh(new THREE.BoxGeometry(0.16, 0.20, 0.18), frameBlack, 0, 0.57, -0.05, 0.12));
  for (let fi = 0; fi < 7; fi++) {
    g.add(makeMesh(new THREE.BoxGeometry(0.205, 0.01, 0.215), chrome, 0, 0.49 + fi * 0.026, -0.05 - fi * 0.003, 0.12));
  }

  // Long Sweeping Chrome Cruiser Exhaust Pipe on Right Side
  g.add(makeMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.38, 12), chrome, 0.08, 0.44, -0.24, -0.78, 0.25));
  g.add(makeMesh(new THREE.CylinderGeometry(0.048, 0.032, 0.96, 16), chrome, 0.195, 0.33, 0.42, Math.PI / 2 - 0.10));
  g.add(makeMesh(new THREE.BoxGeometry(0.02, 0.06, 0.44), chrome, 0.235, 0.31, 0.24));

  // Stepped Tan-Leather Touring Saddle + Padded Passenger Backrest
  g.add(makeMesh(new THREE.BoxGeometry(0.32, 0.11, 0.38), tanLeather, 0, 0.75, 0.16));
  g.add(makeMesh(new THREE.BoxGeometry(0.28, 0.10, 0.32), tanLeather, 0, 0.80, 0.52));
  g.add(makeMesh(new THREE.BoxGeometry(0.24, 0.15, 0.08), tanLeather, 0, 0.95, 0.71, -0.15));
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.013, 0.013, 0.24, 8), chrome, d * 0.125, 0.86, 0.69, -0.15));
  }

  // Deep Valanced Painted Fenders Front & Rear
  const fFender = makeMesh(new THREE.TorusGeometry(0.365, 0.072, 8, 16, Math.PI * 0.58), enamel, 0, 0.336, -0.72, 0, Math.PI / 2, 0.66);
  fFender.scale.set(1.04, 1.0, 1.15);
  g.add(fFender);
  const rFender = makeMesh(new THREE.TorusGeometry(0.355, 0.078, 8, 16, Math.PI * 0.54), enamel, 0, 0.322, 0.67, 0, Math.PI / 2, 1.22);
  rFender.scale.set(1.04, 1.0, 1.18);
  g.add(rFender);

  // Chrome Forks, Classic Round Halo LED Headlamp & Swept-Back Cruiser Handlebars
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.025, 0.023, 0.72, 10), chrome, d * 0.105, 0.63, -0.60, 0.30));
    g.add(makeMesh(new THREE.SphereGeometry(0.032, 10, 8), sharedMats.amber, d * 0.18, 0.85, -0.60));
    g.add(makeMesh(new THREE.SphereGeometry(0.03, 10, 8), sharedMats.amber, d * 0.18, 0.72, 0.82));
  }
  g.add(makeMesh(new THREE.CylinderGeometry(0.115, 0.095, 0.14, 18), chrome, 0, 0.89, -0.64, Math.PI / 2));
  g.add(makeMesh(new THREE.CircleGeometry(0.10, 18), sharedMats.light, 0, 0.89, -0.715, 0, Math.PI));
  g.add(makeMesh(new THREE.CylinderGeometry(0.048, 0.045, 0.05, 14), chrome, 0, 1.01, -0.53, -0.4)); // single offset round pod

  g.add(makeMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.76, 10), chrome, 0, 1.02, -0.39, 0, 0, Math.PI / 2));
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10), rubber, d * 0.33, 1.02, -0.38, 0, 0, Math.PI / 2));
    g.add(makeMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), chrome, d * 0.27, 1.11, -0.40, 0, 0, d * -0.42));
    g.add(makeMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.018, 14), chrome, d * 0.33, 1.19, -0.41, Math.PI / 2));
  }

  // Round Chrome Tail Lamp & Plate
  g.add(makeMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12), chrome, 0, 0.74, 0.87, Math.PI / 2));
  const bl = makeMesh(new THREE.CircleGeometry(0.048, 12), sharedMats.red, 0, 0.74, 0.902);
  bl.name = 'brakelight';
  bl.visible = false;
  const indL = makeMesh(new THREE.SphereGeometry(0.032, 8, 8), sharedMats.amber, -0.18, 0.72, 0.82);
  indL.name = 'indL';
  indL.visible = false;
  const indR = makeMesh(new THREE.SphereGeometry(0.032, 8, 8), sharedMats.amber, 0.18, 0.72, 0.82);
  indR.name = 'indR';
  indR.visible = false;
  g.add(bl, indL, indR);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.075),
    new THREE.MeshLambertMaterial({ name: 'plateMat', map: makePlateTexture('TN 37 CK 4021') }),
  );
  plate.name = 'plateMesh';
  plate.position.set(0, 0.61, 0.91);
  g.add(plate);

  const cShadow = makeContactShadow(1.2, 2.45);
  g.add(cShadow);
  g.userData.contactShadow = cShadow;

  attachBikeRider(g, false, false, withRider, riderVariant, 0.79, 0.21, -0.09, {
    x: 0.33,
    y: 1.02,
    z: -0.38,
  });

  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o !== cShadow && o.material !== sharedMats.light && o.material !== sharedMats.red) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

// 4. REAL HERITAGE BULLET 500 (Royal Enfield Classic 500 / Bullet 500)
function buildBullet500(withRider = true, riderVariant = -1): THREE.Group {
  const g = new THREE.Group();
  const factoryColor = 0x171a1e; // Classic Jet Black with Gold Madras Pinstripes
  const enamel = new THREE.MeshPhysicalMaterial({
    name: 'enamel',
    color: factoryColor,
    roughness: 0.14,
    metalness: 0.58,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.38,
  });
  enamel.userData.factory = factoryColor;

  const chrome = new THREE.MeshStandardMaterial({ color: 0xe8eff5, roughness: 0.11, metalness: 0.98 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0xc8d0d8, roughness: 0.24, metalness: 0.88 });
  const frameBlack = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.46, metalness: 0.68 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.9, metalness: 0.04 });
  const tanLeather = new THREE.MeshStandardMaterial({ color: 0x5c3018, roughness: 0.76, metalness: 0.04 });
  const goldStripe = new THREE.MeshStandardMaterial({ color: 0xe2b43b, roughness: 0.26, metalness: 0.75 });

  // 19-inch front / 18-inch rear Classic Chrome Wire-Spoked Wheels
  const fw = makeSpokedBikeWheel(0.345, 0.135);
  fw.name = 'frontWheel';
  fw.position.set(0, 0.345, -0.73);
  const rw = makeSpokedBikeWheel(0.335, 0.165);
  rw.name = 'rearWheel';
  rw.position.set(0, 0.335, 0.68);
  g.add(fw, rw);

  // Iconic Teardrop Bullet Tank with Hand-Painted Gold Madras Pinstripes & Knee Pads
  const tank = makeMesh(new THREE.SphereGeometry(0.27, 20, 14), enamel, 0, 0.86, -0.17);
  tank.scale.set(0.98, 0.70, 1.54);
  g.add(tank);
  g.add(makeMesh(new THREE.CylinderGeometry(0.038, 0.038, 0.025, 14), chrome, 0, 1.045, -0.22));
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.BoxGeometry(0.022, 0.022, 0.44), goldStripe, d * 0.255, 0.875, -0.17));
    g.add(makeMesh(new THREE.BoxGeometry(0.024, 0.095, 0.22), rubber, d * 0.235, 0.81, -0.09));
    // Chrome crash-bar leg guard
    g.add(makeMesh(new THREE.TorusGeometry(0.22, 0.015, 8, 16, Math.PI * 0.85), chrome, d * 0.15, 0.56, -0.34, 0, Math.PI / 2 - d * 0.25));
    // Heavy tubular frame & swingarm
    g.add(makeMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.60, 8), frameBlack, d * 0.08, 0.56, -0.36, -0.48));
    g.add(makeMesh(new THREE.BoxGeometry(0.036, 0.052, 0.58), frameBlack, d * 0.13, 0.35, 0.41, -0.04));
    // Twin Rear Chrome Shock Absorbers
    g.add(makeMesh(new THREE.CylinderGeometry(0.026, 0.026, 0.36, 10), chrome, d * 0.145, 0.53, 0.56, -0.38));
    for (let si = -3; si <= 3; si++) {
      g.add(makeMesh(new THREE.TorusGeometry(0.035, 0.007, 6, 12), chrome, d * 0.145, 0.53 + si * 0.034, 0.56 - si * 0.014, Math.PI / 2 - 0.38));
    }
    // Classic Royal Enfield Oval Toolboxes with Gold Pinstripe
    g.add(makeMesh(new THREE.BoxGeometry(0.06, 0.20, 0.30), enamel, d * 0.135, 0.61, 0.18));
    g.add(makeMesh(new THREE.BoxGeometry(0.018, 0.018, 0.22), goldStripe, d * 0.166, 0.61, 0.18));
  }

  // Massive 500cc Thumper Engine: Polished Crankcase, Tall Finned Barrel, Twin Chrome Pushrod Tubes & Kickstarter
  g.add(makeMesh(new THREE.CylinderGeometry(0.145, 0.155, 0.34, 16), alloy, 0, 0.41, 0.02, 0, 0, Math.PI / 2));
  g.add(makeMesh(new THREE.BoxGeometry(0.32, 0.22, 0.42), alloy, 0, 0.41, 0.04));
  g.add(makeMesh(new THREE.BoxGeometry(0.17, 0.24, 0.19), frameBlack, 0, 0.60, -0.04, 0.08));
  for (let fi = 0; fi < 9; fi++) {
    g.add(makeMesh(new THREE.BoxGeometry(0.22, 0.011, 0.23), alloy, 0, 0.50 + fi * 0.025, -0.04 - fi * 0.002, 0.08));
  }
  // Signature twin chrome pushrod tubes on right side of cylinder!
  for (const pz of [-0.02, 0.02]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 8), chrome, 0.115, 0.58, pz, 0.08));
  }
  g.add(makeMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.17, 8), chrome, 0.18, 0.45, 0.14, -0.45)); // kickstarter

  // Signature Long Straight Chrome Peashooter / Bottle Exhaust Silencer
  g.add(makeMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.38, 12), chrome, 0.07, 0.46, -0.23, -0.78, 0.2));
  g.add(makeMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.46, 12), chrome, 0.18, 0.28, -0.02, Math.PI / 2));
  g.add(makeMesh(new THREE.CylinderGeometry(0.046, 0.032, 0.86, 16), chrome, 0.20, 0.28, 0.54, Math.PI / 2));

  // Iconic Sprung Tan-Leather Solo Rider Saddle (with visible chrome springs!) + Pillion Pad
  g.add(makeMesh(new THREE.BoxGeometry(0.32, 0.09, 0.36), tanLeather, 0, 0.81, 0.16));
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.08, 8), chrome, d * 0.10, 0.73, 0.26));
  }
  g.add(makeMesh(new THREE.BoxGeometry(0.24, 0.10, 0.30), tanLeather, 0, 0.80, 0.54));
  g.add(makeMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 8), chrome, 0, 0.83, 0.74, 0, 0, Math.PI / 2));

  // Deep Steel Valanced Mudguards Front & Rear (with gold stripe & chrome stays)
  const fFender = makeMesh(new THREE.TorusGeometry(0.38, 0.076, 8, 16, Math.PI * 0.60), enamel, 0, 0.345, -0.73, 0, Math.PI / 2, 0.62);
  fFender.scale.set(1.04, 1.0, 1.15);
  g.add(fFender);
  const rFender = makeMesh(new THREE.TorusGeometry(0.37, 0.08, 8, 16, Math.PI * 0.56), enamel, 0, 0.335, 0.68, 0, Math.PI / 2, 1.18);
  rFender.scale.set(1.04, 1.0, 1.18);
  g.add(rFender);

  // Signature Royal Enfield Casquette Headlamp Nacelle + Tiger-Eye Pilot Lamps + Chrome Visor
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.028, 0.025, 0.76, 12), chrome, d * 0.108, 0.64, -0.61, 0.28));
    // Tiger-eye pilot lights flanking the casquette!
    g.add(makeMesh(new THREE.SphereGeometry(0.022, 8, 8), sharedMats.light, d * 0.09, 0.965, -0.64));
    // Bullet turn signals
    g.add(makeMesh(new THREE.SphereGeometry(0.032, 10, 8), sharedMats.amber, d * 0.185, 0.85, -0.61));
    g.add(makeMesh(new THREE.SphereGeometry(0.03, 10, 8), sharedMats.amber, d * 0.18, 0.74, 0.84));
  }
  g.add(makeMesh(new THREE.BoxGeometry(0.24, 0.19, 0.22), enamel, 0, 0.90, -0.58, 0.22));
  g.add(makeMesh(new THREE.CylinderGeometry(0.118, 0.118, 0.08, 18), chrome, 0, 0.89, -0.68, Math.PI / 2));
  g.add(makeMesh(new THREE.CircleGeometry(0.105, 18), sharedMats.light, 0, 0.89, -0.722, 0, Math.PI));
  g.add(makeMesh(new THREE.CircleGeometry(0.042, 14), chrome, 0, 1.01, -0.53, -Math.PI / 2)); // flush nacelle speedo

  // Wide Chrome Cruiser Handlebars & Round Chrome Mirrors
  g.add(makeMesh(new THREE.CylinderGeometry(0.017, 0.017, 0.76, 10), chrome, 0, 1.01, -0.43, 0, 0, Math.PI / 2));
  for (const d of [-1, 1]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10), rubber, d * 0.34, 1.01, -0.43, 0, 0, Math.PI / 2));
    g.add(makeMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), chrome, d * 0.28, 1.10, -0.45, 0, 0, d * -0.42));
    g.add(makeMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 14), chrome, d * 0.34, 1.18, -0.46, Math.PI / 2));
  }

  // Classic Round Tail Lamp + Plate
  g.add(makeMesh(new THREE.CylinderGeometry(0.052, 0.052, 0.06, 12), chrome, 0, 0.74, 0.89, Math.PI / 2));
  const bl = makeMesh(new THREE.CircleGeometry(0.045, 12), sharedMats.red, 0, 0.74, 0.922);
  bl.name = 'brakelight';
  bl.visible = false;
  const indL = makeMesh(new THREE.SphereGeometry(0.032, 8, 8), sharedMats.amber, -0.18, 0.74, 0.84);
  indL.name = 'indL';
  indL.visible = false;
  const indR = makeMesh(new THREE.SphereGeometry(0.032, 8, 8), sharedMats.amber, 0.18, 0.74, 0.84);
  indR.name = 'indR';
  indR.visible = false;
  g.add(bl, indL, indR);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.075),
    new THREE.MeshLambertMaterial({ name: 'plateMat', map: makePlateTexture('TN 37 CK 4021') }),
  );
  plate.name = 'plateMesh';
  plate.position.set(0, 0.61, 0.92);
  g.add(plate);

  const cShadow = makeContactShadow(1.22, 2.48);
  g.add(cShadow);
  g.userData.contactShadow = cShadow;

  attachBikeRider(g, false, true, withRider, riderVariant, 0.83, 0.21, -0.10, {
    x: 0.34,
    y: 1.01,
    z: -0.43,
  });

  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o !== cShadow && o.material !== sharedMats.light && o.material !== sharedMats.red) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export function buildBike(
  cc: BikeCC,
  withRider = true,
  riderVariant = -1,
): THREE.Group {
  if (cc === 'pajero') {
    return buildGlbPajero(withRider);
  }
  if (cc === 'auto') {
    return buildGlbAuto(true, withRider);
  }
  if (cc === 100) {
    return buildYamahaRx100(withRider, riderVariant);
  }
  if (cc === 125) {
    return buildScooter125(withRider, riderVariant);
  }
  if (cc === 250) {
    return buildStreet250(withRider, riderVariant);
  }
  if (cc === 350) {
    return buildCruiser350(withRider, riderVariant);
  }
  return buildBullet500(withRider, riderVariant);
}

// Normal AI Traffic Auto-Rickshaw (uses original low_poly_autorickshaw_aka_tuktuk.glb without Pushpa 2 branding)
function buildAuto(): THREE.Group {
  return buildGlbAuto(false, false);
}

// Sculpted TNSTC Town Bus or SETC Highway Ultra Deluxe AC Coach
function buildBus(isHighwayCoach: boolean): THREE.Group {
  const tex = getTexturePack();
  const type = isHighwayCoach ? 11 : 1;
  const [w, l] = VEHICLE_DIM[type];
  const h = isHighwayCoach ? 3.28 : 3.08;
  const halfL = l * 0.5;
  const { carGlass, trimDark, chrome } = getAutoCommonMats();
  const b = new PartBatch();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: isHighwayCoach ? 0x155d87 : 0x156142,
    roughness: 0.34,
    metalness: 0.24,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: isHighwayCoach ? 0xe4ebf0 : 0xddd6c2,
    roughness: 0.48,
    metalness: 0.16,
  });
  const sideMat = texMat(isHighwayCoach ? tex.setcSide : tex.tnstcSide, 0.42, 0.2);
  const frontMat = texMat(isHighwayCoach ? tex.setcFront : tex.tnstcFront, 0.36, 0.24);

  // Sculpted beveled aerodynamic bus shell inset by bevelSize (0.09) so exact footprint matches [w, l, h]
  const bv = 0.09;
  const shell = extrudeSideProfile(
    [
      [-halfL + bv, 0.42 + bv],
      [-halfL + bv, 1.35],
      [-halfL + bv + 0.14, h - 0.32],
      [-halfL + bv + 0.46, h - bv],
      [halfL - bv - 0.3, h - bv],
      [halfL - bv, h - 0.28],
      [halfL - bv, 0.42 + bv],
    ],
    w,
    bodyMat,
    bv,
    bv,
  );
  b.addObj(shell);

  // Crisp side livery panels slightly proud on both flanks
  const sideGeo = new THREE.PlaneGeometry(l - 0.36, h - 0.62);
  const leftSide = new THREE.Mesh(sideGeo, sideMat);
  leftSide.position.set(-w * 0.5 - 0.008, (h - 0.62) * 0.5 + 0.46, 0.04);
  leftSide.rotation.y = -Math.PI / 2;
  const rightSide = new THREE.Mesh(sideGeo, sideMat);
  rightSide.position.set(w * 0.5 + 0.008, (h - 0.62) * 0.5 + 0.46, 0.04);
  rightSide.rotation.y = Math.PI / 2;
  b.addObj(leftSide).addObj(rightSide);

  // Front & rear livery faces
  const fPanel = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.24, h - 0.7), frontMat);
  fPanel.position.set(0, (h - 0.7) * 0.5 + 0.48, -halfL - 0.008);
  fPanel.rotation.y = Math.PI;
  const rPanel = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.24, h - 0.7), frontMat);
  rPanel.position.set(0, (h - 0.7) * 0.5 + 0.48, halfL + 0.008);
  b.addObj(fPanel).addObj(rPanel);

  // Recessed tinted panoramic windshield + roof brow visor
  b.box(carGlass, 0, h * 0.65, -halfL - 0.004, w * 0.86, 0.86, 0.08, -0.06);
  b.box(roofMat, 0, h - 0.08, 0, w * 0.9, 0.16, l - 0.62, 0, 0, 0, 0.48, 0.14);

  // Sliding passenger entry door on left curbside flank (animates open when dwelling at stops!)
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x102820, roughness: 0.52, metalness: 0.25 });
  const busDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.88, 1.02), doorMat);
  busDoor.name = 'busDoor';
  busDoor.position.set(-w * 0.5 - 0.025, 1.38, -halfL + 1.35);
  busDoor.userData.baseZ = -halfL + 1.35;
  const doorWin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.72), carGlass);
  doorWin.position.y = 0.35;
  busDoor.add(doorWin);
  b.addObj(busDoor);

  // Twin bus windshield wipers
  for (const [nm, wx] of [
    ['wiperL', -w * 0.22],
    ['wiperR', w * 0.22],
  ] as const) {
    const wp = new THREE.Group();
    wp.name = nm;
    wp.position.set(wx, h * 0.52, -halfL - 0.06);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.66, 0.025), trimDark);
    blade.position.y = 0.32;
    wp.add(blade);
    b.addObj(wp);
  }

  // Heavy 3D steel front & rear bumpers + twin headlamps
  b.box(trimDark, 0, 0.52, -halfL - 0.08, w + 0.04, 0.28, 0.22);
  b.box(trimDark, 0, 0.52, halfL + 0.08, w + 0.04, 0.28, 0.22);
  for (const d of [-1, 1]) {
    b.box(sharedMats.light, d * (w * 0.36), 0.72, -halfL - 0.05, 0.32, 0.16, 0.06);
    // Iconic arched Indian bus wing mirrors extending cleanly forward
    b.cyl(trimDark, d * (w * 0.5 + 0.12), h * 0.64, -halfL + 0.06, 0.02, 0.34, 0, 0, d * 1.1);
    b.box(trimDark, d * (w * 0.5 + 0.25), h * 0.58, -halfL + 0.02, 0.1, 0.34, 0.14);
    b.box(chrome, d * (w * 0.5 + 0.25), h * 0.58, -halfL + 0.095, 0.08, 0.28, 0.02);
  }

  // Roof AC condenser pod (SETC) or classic luggage rack with side rails (TNSTC)
  if (isHighwayCoach) {
    b.box(roofMat, 0, h + 0.18, 0.2, 1.56, 0.28, 3.6, 0, 0, 0, 0.32, 0.25);
    b.box(trimDark, 0, h + 0.2, -1.62, 1.32, 0.16, 0.12);
    b.box(roofMat, 0, h + 0.1, -2.6, 0.85, 0.12, 0.85); // roof escape hatch
  } else {
    for (const d of [-1, 1]) {
      b.box(chrome, d * (w * 0.42), h + 0.16, 0.15, 0.06, 0.18, l * 0.76);
    }
    for (let rz = -l * 0.32; rz <= l * 0.36; rz += 1.4) {
      b.box(chrome, 0, h + 0.1, rz, w * 0.84, 0.05, 0.05);
    }
  }
  // Dark wheel well arch liners & realistic dual rear axle wheels
  for (const wz of [-l * 0.31, l * 0.3]) {
    const isRear = wz > 0;
    for (const wx of [-w * 0.46, w * 0.46]) {
      b.cyl(trimDark, wx, 0.52, wz, 0.56, 0.36, 0, 0, Math.PI / 2);
      const wh = makeTexturedWheel(0.49, isRear ? 0.46 : 0.28, isRear);
      wh.position.set(wx + (wx > 0 ? 0.03 : -0.03), 0.49, wz);
      b.addObj(wh);
    }
  }
  // Rear engine louver vent panel & tail exhaust pipe
  b.box(trimDark, 0, 0.96, halfL + 0.03, w * 0.54, 0.52, 0.06);
  b.cyl(trimDark, -w * 0.32, 0.34, halfL + 0.12, 0.06, 0.32, Math.PI / 2);

  const g = b.bake();
  attachVehicleSignals(g, w, l, 1.05, true);
  g.add(makeContactShadow(w + 0.45, l + 0.45));
  return g;
}

// Sculpted Indian Freight Lorry / Heavy Cargo Truck (Ashok Leyland / Tata style)
function buildFreight(type: 10 | 12): THREE.Group {
  const tex = getTexturePack();
  const [w, l] = VEHICLE_DIM[type];
  const halfL = l * 0.5;
  const isHeavy = type === 12;
  const { carGlass, trimDark, chrome } = getAutoCommonMats();
  const b = new PartBatch();

  const cabColor = isHeavy ? 0x1e5678 : 0xd67418;
  const cabMat = new THREE.MeshPhysicalMaterial({
    color: cabColor,
    roughness: 0.34,
    metalness: 0.28,
    clearcoat: 0.72,
    clearcoatRoughness: 0.2,
  });
  const tarpMat = new THREE.MeshStandardMaterial({ color: 0x3f4c56, roughness: 0.92, metalness: 0.02 });

  // Heavy steel ladder chassis rails, fuel tank & spare tire slung cleanly underneath
  for (const d of [-1, 1]) {
    b.box(trimDark, d * (w * 0.31), 0.54, 0, 0.18, 0.28, l * 0.94);
  }
  b.cyl(0x3a4046, -w * 0.42, 0.58, -l * 0.06, 0.22, 1.35, Math.PI / 2); // diesel tank
  const spare = makeTexturedWheel(0.42, 0.24);
  spare.rotation.z = Math.PI / 2;
  spare.position.set(w * 0.32, 0.56, -l * 0.05);
  b.addObj(spare);

  // Sculpted forward-control truck cab inset by bevelSize (0.06) so exact footprint matches cabZ0..cabZ1
  const cabZ0 = -halfL + 0.06;
  const cabZ1 = -halfL + l * 0.24;
  const cb = 0.06;
  const cab = extrudeSideProfile(
    [
      [cabZ0 + cb, 0.56 + cb],
      [cabZ0 + cb, 1.6],
      [cabZ0 + cb + 0.2, 2.52],
      [cabZ0 + cb + 0.42, 2.66 - cb],
      [cabZ1 - cb, 2.66 - cb],
      [cabZ1 - cb, 0.56 + cb],
    ],
    w * 0.92,
    cabMat,
    cb,
    cb,
  );
  b.addObj(cab);

  // Cab front graphic, windshield, visor awning, steel bumper & bullbar
  const cabFace = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.84, 1.82), texMat(tex.lorryFront, 0.42, 0.18));
  cabFace.position.set(0, 1.56, cabZ0 - 0.012);
  cabFace.rotation.y = Math.PI;
  b.addObj(cabFace);
  b.box(carGlass, 0, 1.98, cabZ0 + 0.02, w * 0.82, 0.64, 0.1, -0.2);
  b.box(0x156a4b, 0, 2.58, cabZ0 - 0.08, w * 0.94, 0.2, 0.32, 0.28); // sun visor crown
  b.box(trimDark, 0, 0.58, cabZ0 - 0.12, w * 0.96, 0.32, 0.26); // heavy bumper
  b.box(0xf2b82a, 0, 0.58, cabZ0 - 0.26, w * 0.82, 0.12, 0.06); // hazard bullbar

  // Tall west-coast side mirrors + boarding steps + cab roof clearance lights
  for (const d of [-1, 1]) {
    b.box(sharedMats.light, d * (w * 0.34), 0.64, cabZ0 - 0.22, 0.26, 0.16, 0.05);
    b.box(trimDark, d * (w * 0.49), 0.72, cabZ0 + 0.55, 0.1, 0.12, 0.64);
    b.cyl(chrome, d * (w * 0.52), 1.94, cabZ0 + 0.22, 0.02, 0.52);
    b.box(trimDark, d * (w * 0.54), 1.94, cabZ0 + 0.22, 0.1, 0.42, 0.14);
    b.oval(sharedMats.amber, d * (w * 0.34), 2.72, cabZ0 + 0.42, 0.06, 0.05, 0.08);
  }

  // Detailed ribbed wooden-slat cargo bay + colorful rear tailgate ("SOUND HORN · OK PLEASE")
  const sideMat = texMat(tex.lorrySide, 0.65, 0.1);
  const rearMat = texMat(tex.lorryRear, 0.55, 0.08);
  const cargoLen = l * 0.74;
  const cargoH = isHeavy ? 2.65 : 2.3;
  const cargoZ = halfL - cargoLen * 0.5;
  const cargo = new THREE.Mesh(
    new THREE.BoxGeometry(w, cargoH, cargoLen),
    [sideMat, sideMat, getMat(0xc4bba6, 0.85, 0.05), trimDark, rearMat, sideMat],
  );
  cargo.position.set(0, 0.78 + cargoH * 0.5, cargoZ);
  b.addObj(cargo);

  // Exterior steel stanchion ribs along both cargo sides
  for (let rz = cargoZ - cargoLen * 0.42; rz <= cargoZ + cargoLen * 0.44; rz += 1.25) {
    for (const d of [-1, 1]) {
      b.box(0x203b32, d * (w * 0.51), 0.78 + cargoH * 0.5, rz, 0.05, cargoH + 0.04, 0.09);
    }
  }
  // Curved arched tarpaulin canvas roof (heavy highway truck) or rope-tied headboard (lorry)
  if (isHeavy) {
    const tarpArch = extrudeSideProfile(
      [
        [cargoZ - cargoLen * 0.49, 0.78 + cargoH],
        [cargoZ - cargoLen * 0.46, 0.78 + cargoH + 0.38],
        [cargoZ + cargoLen * 0.46, 0.78 + cargoH + 0.38],
        [cargoZ + cargoLen * 0.49, 0.78 + cargoH],
      ],
      w * 0.98,
      tarpMat,
      0.08,
      0.08,
    );
    b.addObj(tarpArch);
  } else {
    b.box(0xd99626, 0, 0.78 + cargoH + 0.32, cargoZ - cargoLen * 0.48, w * 0.94, 0.52, 0.14);
  }
  // Rear underrun steel safety bumper bar
  b.box(trimDark, 0, 0.52, halfL + 0.04, w * 0.94, 0.2, 0.18);
  b.box(0xc8321e, 0, 0.52, halfL + 0.13, w * 0.88, 0.09, 0.03);

  // 6 realistic heavy wheels (dual rear axle sets)
  for (const wz of [-l * 0.34, l * 0.12, l * 0.32]) {
    const isRear = wz > 0;
    for (const wx of [-w * 0.45, w * 0.45]) {
      const wh = makeTexturedWheel(0.48, isRear ? 0.44 : 0.28, isRear);
      wh.position.set(wx + (wx > 0 ? 0.02 : -0.02), 0.48, wz);
      b.addObj(wh);
    }
  }
  const g = b.bake();
  attachVehicleSignals(g, w, l, 0.96, true);
  g.add(makeContactShadow(w + 0.5, l + 0.5));
  return g;
}

const CAR_HEXES = ['#ece7dc', '#e5b832', '#b5352d', '#2e5d7a', '#5b666e', '#d6d1c6', '#21483e', '#c9742a'];

// Sculpted real-shape Sedan, Hatchback, Yellow-Top Taxi & Muscular SUV/MUV
function buildCar(type: number): THREE.Group {
  const [w, l] = VEHICLE_DIM[type];
  const halfL = l * 0.5;
  const isTaxi = type === 3;
  const isSuv = type === 8 || type === 5;
  const isSedan = type === 2;
  const hex = isTaxi ? '#1e2226' : CAR_HEXES[type % CAR_HEXES.length];
  const { carGlass, trimDark, chrome } = getAutoCommonMats();
  const b = new PartBatch();

  const bodyPaint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    roughness: 0.22,
    metalness: 0.52,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
  });
  const roofPaint = isTaxi
    ? new THREE.MeshPhysicalMaterial({
        color: 0xf2bc29,
        roughness: 0.24,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    : bodyPaint;

  // Sculpted extruded automotive side silhouette (real sloped windshield, hood, roofline & tail!)
  let profile: ReadonlyArray<readonly [number, number]>;
  let winFrontZ: number;
  let winFrontY: number;
  let winFrontRot: number;
  let winRearZ: number;
  let winRearY: number;
  let winRearRot: number;
  let roofY: number;
  let sideWinZ: number;
  let sideWinLen: number;
  let beltY: number;

  if (isSuv) {
    roofY = 1.72;
    beltY = 0.96;
    profile = [
      [-halfL + 0.14, 0.34],
      [-halfL + 0.04, 0.62],
      [-halfL + 0.14, 0.96],
      [-halfL + 1.02, 1.02],
      [-halfL + 1.56, roofY],
      [halfL - 0.36, roofY],
      [halfL - 0.12, 1.02],
      [halfL - 0.06, 0.36],
    ];
    winFrontZ = -halfL + 1.29;
    winFrontY = 1.35;
    winFrontRot = -0.66;
    winRearZ = halfL - 0.24;
    winRearY = 1.35;
    winRearRot = 0.3;
    sideWinZ = 0.38;
    sideWinLen = l * 0.56;
  } else if (isSedan) {
    roofY = 1.44;
    beltY = 0.84;
    profile = [
      [-halfL + 0.14, 0.28],
      [-halfL + 0.04, 0.52],
      [-halfL + 0.18, 0.78],
      [-halfL + 0.92, 0.88],
      [-halfL + 1.52, roofY],
      [halfL - 1.18, roofY],
      [halfL - 0.62, 0.92],
      [halfL - 0.08, 0.84],
      [halfL - 0.06, 0.3],
    ];
    winFrontZ = -halfL + 1.21;
    winFrontY = 1.14;
    winFrontRot = -0.78;
    winRearZ = halfL - 0.88;
    winRearY = 1.15;
    winRearRot = 0.78;
    sideWinZ = 0.02;
    sideWinLen = l * 0.44;
  } else {
    // Modern compact hatchback / crossover / yellow-top taxi
    roofY = 1.48;
    beltY = 0.84;
    profile = [
      [-halfL + 0.14, 0.28],
      [-halfL + 0.04, 0.54],
      [-halfL + 0.16, 0.8],
      [-halfL + 0.86, 0.88],
      [-halfL + 1.4, roofY],
      [halfL - 0.48, roofY],
      [halfL - 0.1, 0.9],
      [halfL - 0.06, 0.3],
    ];
    winFrontZ = -halfL + 1.13;
    winFrontY = 1.16;
    winFrontRot = -0.7;
    winRearZ = halfL - 0.29;
    winRearY = 1.17;
    winRearRot = 0.52;
    sideWinZ = 0.22;
    sideWinLen = l * 0.48;
  }

  const hull = extrudeSideProfile(profile, w, bodyPaint, 0.075, 0.075);
  b.addObj(hull);

  // Taxi yellow roof cap & glowing sign
  if (isTaxi) {
    b.box(roofPaint, 0, roofY + 0.02, isSedan ? 0.02 : 0.16, w * 0.78, 0.08, l * 0.42);
    b.box(0xf5c024, -w * 0.5 - 0.006, beltY - 0.12, 0, 0.015, 0.1, l * 0.88);
    b.box(0xf5c024, w * 0.5 + 0.006, beltY - 0.12, 0, 0.015, 0.1, l * 0.88);
    b.box(0xf9f6ee, 0, roofY + 0.11, -0.05, 0.46, 0.12, 0.18);
  }

  // Glossy recessed windshield, rear glass, side greenhouse + body B-pillars (placed cleanly outside body bevel!)
  b.box(carGlass, 0, winFrontY + 0.03, winFrontZ - 0.085, w * 0.78, 0.58, 0.06, winFrontRot);
  b.box(carGlass, 0, winRearY + 0.03, winRearZ + 0.085, w * 0.74, 0.52, 0.06, winRearRot);
  for (const d of [-1, 1]) {
    b.box(carGlass, d * (w * 0.495), beltY + (roofY - beltY) * 0.46, sideWinZ, 0.04, (roofY - beltY) * 0.62, sideWinLen);
    // Body-colored B-pillar dividing front & rear doors
    b.box(trimDark, d * (w * 0.505), beltY + (roofY - beltY) * 0.46, sideWinZ - 0.04, 0.04, (roofY - beltY) * 0.66, 0.08);
    // Door handles
    b.box(chrome, d * (w * 0.51), beltY - 0.08, -0.1, 0.03, 0.035, 0.14);
    b.box(chrome, d * (w * 0.51), beltY - 0.08, 0.72, 0.03, 0.035, 0.14);
    // Wing mirrors on stalks
    b.box(trimDark, d * (w * 0.53), beltY + 0.12, -halfL + (isSuv ? 1.18 : 1.05), 0.12, 0.05, 0.08);
    b.box(bodyPaint, d * (w * 0.59), beltY + 0.15, -halfL + (isSuv ? 1.16 : 1.03), 0.15, 0.1, 0.12);
    // Front headlamp clusters with subtle DRL chrome accent + rear tail-light housing
    b.box(sharedMats.light, d * (w * 0.34), isSuv ? 0.8 : 0.66, -halfL - 0.045, 0.34, 0.14, 0.08);
    b.box(0xb8241d, d * (w * 0.35), isSuv ? 0.86 : 0.7, halfL + 0.025, 0.36, 0.16, 0.06);
  }

  // Sculpted front & rear bumpers, radiator grille slats, license plates, exhaust tip & roof antenna
  b.box(trimDark, 0, 0.36, -halfL - 0.04, w * 0.96, 0.18, 0.16);
  b.box(trimDark, 0, isSuv ? 0.76 : 0.62, -halfL - 0.04, w * 0.44, 0.18, 0.08);
  b.box(chrome, 0, isSuv ? 0.78 : 0.64, -halfL - 0.085, w * 0.4, 0.025, 0.02);
  b.box(trimDark, 0, 0.38, halfL + 0.025, w * 0.96, 0.18, 0.16);
  b.cyl(chrome, -w * 0.3, 0.24, halfL + 0.09, 0.036, 0.22, Math.PI / 2);
  // Crisp TN 38 license plates
  b.box(isTaxi ? 0xf4c531 : 0xf4f2ec, 0, 0.44, -halfL - 0.125, 0.42, 0.11, 0.02);
  b.box(isTaxi ? 0xf4c531 : 0xf4f2ec, 0, 0.48, halfL + 0.115, 0.42, 0.11, 0.02);
  // Shark-fin roof antenna
  b.box(trimDark, 0, roofY + 0.11, halfL * 0.4, 0.05, 0.09, 0.14);

  if (isSuv) {
    for (const d of [-1, 1]) {
      b.box(trimDark, d * (w * 0.37), roofY + 0.07, 0.25, 0.06, 0.07, l * 0.56);
    }
    // Rear tailgate spoiler lip
    b.box(bodyPaint, 0, roofY - 0.01, halfL - 0.3, w * 0.76, 0.06, 0.22, 0.15);
  }

  // Wheel arch cutouts & 4 sculpted torus+alloy wheels
  const wheelR = isSuv ? 0.34 : 0.3;
  for (const wx of [-w * 0.47, w * 0.47]) {
    for (const wz of [-l * 0.31, l * 0.3]) {
      b.cyl(trimDark, wx * 0.92, wheelR + 0.03, wz, wheelR + 0.07, 0.24, 0, 0, Math.PI / 2);
      const wh = makeTexturedWheel(wheelR, isSuv ? 0.23 : 0.2);
      wh.position.set(wx + (wx > 0 ? 0.01 : -0.01), wheelR, wz);
      b.addObj(wh);
    }
  }

  const g = b.bake();
  // Car twin front windshield wipers (animate smoothly during monsoon rain!)
  for (const [nm, wx] of [
    ['wiperL', -w * 0.19],
    ['wiperR', w * 0.15],
  ] as const) {
    const wp = new THREE.Group();
    wp.name = nm;
    wp.position.set(wx, winFrontY - 0.22, winFrontZ - 0.18);
    wp.rotation.x = winFrontRot;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.44, 0.02), trimDark);
    blade.position.y = 0.21;
    wp.add(blade);
    g.add(wp);
  }
  attachVehicleSignals(g, w, l, isSuv ? 0.76 : 0.68, false);
  g.add(makeContactShadow(w + 0.35, l + 0.35));
  return g;
}

let trafficBikeSeed = 0;

export function buildVehicle(type: number): THREE.Group {
  if (type === 0) return buildAuto();
  if (type === 1) return buildBus(false);
  if (type === 11) return buildBus(true);
  if (type === 10 || type === 12) return buildFreight(type);
  if (type === 4) return buildBike(100, true, trafficBikeSeed++);
  return buildCar(type);
}

const SKIN_TONES = [0x9f6b47, 0x8a5638, 0xb27e55, 0x7b4c32, 0xa8744d];
const HAIR_TONES = [0x141210, 0x1d1714, 0x2a2420, 0x3b3532];
const FORMAL_SHIRTS = [0xede9df, 0xbfd4e8, 0xd9c5a6, 0xc8e0cf, 0xdcbec8];
const FORMAL_PANTS = [0x1f2833, 0x2e3136, 0x3d362d, 0x233344];
const SAREE_PAL = [
  { body: 0xa11f3c, border: 0xd9a734, blouse: 0x2d6b4e },
  { body: 0x146356, border: 0xe6b83e, blouse: 0x9c2838 },
  { body: 0x234c8a, border: 0xefc64a, blouse: 0xb85e1e },
  { body: 0xc95e1a, border: 0xf4cf56, blouse: 0x1b4d3e },
  { body: 0x6f266e, border: 0xe2b53b, blouse: 0xd8a82e },
];
const SALWAR_PAL = [
  { top: 0xd44f6f, bottom: 0xf2e9dc, scarf: 0x2c8c7c },
  { top: 0x2b7a94, bottom: 0x1f2933, scarf: 0xe6b84c },
  { top: 0xd99b26, bottom: 0x69262e, scarf: 0xf4ede0 },
  { top: 0x4b7f52, bottom: 0xf4ede0, scarf: 0xc94a38 },
];

export function buildPedestrian(seed: number): THREE.Group {
  const g = new THREE.Group();
  const s = Math.abs(seed);
  // 0: formal shirt+trousers, 1: polo+jeans, 2: cream kurta+veshti, 3: silk saree, 4: salwar kameez, 5: student+backpack
  const outfit = s % 6;
  const isFemale = outfit === 3 || outfit === 4;
  const skinCol = SKIN_TONES[s % SKIN_TONES.length];
  const hairCol = HAIR_TONES[Math.floor(s / 3) % HAIR_TONES.length];
  const shoeCol = outfit === 2 || isFemale ? 0x5c3c24 : 0x1b1918;

  // Natural height variety
  const scale = isFemale ? 0.94 + (s % 4) * 0.015 : 0.98 + (s % 5) * 0.018;
  g.scale.setScalar(scale);

  let topCol = FORMAL_SHIRTS[s % FORMAL_SHIRTS.length];
  let sleeveCol = topCol;
  let bottomCol = FORMAL_PANTS[(s + 1) % FORMAL_PANTS.length];
  let accentCol = 0x1e2226;
  let drapeCol = 0xd9a734;
  let blouseCol = topCol;
  let shortSleeve = false;

  if (outfit === 1) {
    topCol = [0x2b6cb0, 0xc94a38, 0x2f855a, 0xd69e2e, 0x5f4b8b][s % 5];
    sleeveCol = topCol;
    bottomCol = [0x22384f, 0x2f435a, 0x3b444d][s % 3];
    accentCol = 0xf4efe2;
    shortSleeve = true;
  } else if (outfit === 2) {
    // Festive cream kurta + white Coimbatore veshti with gold zari border
    topCol = [0xf2ead6, 0xe8d5a8, 0xdce4e8][s % 3];
    sleeveCol = topCol;
    bottomCol = 0xf6f3ea;
    drapeCol = 0xd9a52e;
    accentCol = 0xd9a52e;
  } else if (outfit === 3) {
    const pal = SAREE_PAL[s % SAREE_PAL.length];
    topCol = pal.body;
    blouseCol = pal.blouse;
    sleeveCol = pal.blouse;
    bottomCol = pal.body;
    drapeCol = pal.border;
    shortSleeve = true;
  } else if (outfit === 4) {
    const pal = SALWAR_PAL[s % SALWAR_PAL.length];
    topCol = pal.top;
    sleeveCol = pal.top;
    bottomCol = pal.bottom;
    drapeCol = pal.scarf;
    shortSleeve = s % 2 === 0;
  } else if (outfit === 5) {
    topCol = [0x4c7c9e, 0x8f3f3a, 0x3f6e52, 0x4b4e54][s % 4];
    sleeveCol = topCol;
    bottomCol = [0x75664e, 0x253545, 0x3b3d40][s % 3];
    accentCol = [0x243447, 0x3b312a, 0x1e4a3d][s % 3];
    shortSleeve = true;
  }

  const skinMat = makeSkinSssMaterial(skinCol);
  const topMat = getMat(topCol, 0.84, 0.02);
  const sleeveMat = getMat(sleeveCol, 0.84, 0.02);
  const bottomMat = getMat(bottomCol, 0.88, 0.02);
  const accentMat = getMat(accentCol, 0.78, 0.04);
  const drapeMat = getMat(drapeCol, 0.65, 0.14);
  const hairMat = getMat(hairCol, 0.82, 0.04);
  const shoeMat = getMat(shoeCol, 0.62, 0.08);
  const eyeMat = getMat(0x161210, 0.3, 0.1);

  // Full hierarchical pelvis root for natural double-frequency walk bob & sway
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, 0.9, 0);
  g.add(pelvis);

  const hipShape = makeMesh(
    new THREE.CylinderGeometry(isFemale ? 0.135 : 0.148, isFemale ? 0.165 : 0.148, 0.16, 12),
    bottomMat,
    0,
    -0.01,
    0,
  );
  hipShape.scale.set(1.12, 1, 0.76);
  pelvis.add(hipShape);

  // Belt for formal/polo/student men
  if (outfit === 0 || outfit === 1 || outfit === 5) {
    pelvis.add(makeMesh(new THREE.BoxGeometry(0.325, 0.036, 0.215), 0x1b1715, 0, 0.068, 0));
    pelvis.add(makeMesh(new THREE.BoxGeometry(0.045, 0.038, 0.228), 0xcfd6dc, 0, 0.068, 0.005, 0, 0, 0, 0.25, 0.85));
  }

  // Draped saree / veshti lower wrap skirt layered around hips (moves organically with stride)
  if (outfit === 3) {
    const skirt = makeMesh(new THREE.CylinderGeometry(0.165, 0.215, 0.76, 14), bottomMat, 0, -0.39, 0);
    skirt.scale.set(1.06, 1, 0.82);
    pelvis.add(skirt);
    // Gold zari hem border
    const border = makeMesh(new THREE.CylinderGeometry(0.208, 0.218, 0.09, 14), drapeMat, 0, -0.73, 0);
    border.scale.set(1.06, 1, 0.82);
    pelvis.add(border);
  } else if (outfit === 2) {
    const veshti = makeMesh(new THREE.CylinderGeometry(0.158, 0.188, 0.74, 14), bottomMat, 0, -0.38, 0);
    veshti.scale.set(1.05, 1, 0.8);
    pelvis.add(veshti);
    const zari = makeMesh(new THREE.CylinderGeometry(0.184, 0.19, 0.065, 14), drapeMat, 0, -0.71, 0);
    zari.scale.set(1.05, 1, 0.8);
    pelvis.add(zari);
  }

  // Articulated legs: hip -> thigh -> knee -> calf -> ankle -> shoe/sandal
  for (const [side, d] of [
    ['L', -1],
    ['R', 1],
  ] as const) {
    const hip = new THREE.Group();
    hip.name = `hip${side}`;
    hip.position.set(d * 0.095, -0.04, 0);

    const thighMat = outfit === 2 || outfit === 3 ? skinMat : bottomMat;
    hip.add(makeMesh(new THREE.SphereGeometry(0.072, 10, 8), thighMat, 0, -0.01, 0));
    hip.add(makeMesh(new THREE.CylinderGeometry(0.072, 0.056, 0.4, 10), thighMat, 0, -0.21, 0));

    const knee = new THREE.Group();
    knee.name = `knee${side}`;
    knee.position.set(0, -0.41, 0);
    knee.add(makeMesh(new THREE.SphereGeometry(0.055, 8, 8), thighMat, 0, 0, 0));
    const calfMat = outfit === 2 || outfit === 3 ? skinMat : bottomMat;
    knee.add(makeMesh(new THREE.CylinderGeometry(0.055, 0.04, 0.39, 10), calfMat, 0, -0.2, 0));

    const ankle = new THREE.Group();
    ankle.name = `ankle${side}`;
    ankle.position.set(0, -0.41, 0);
    // Natural forward-facing foot & toe box
    if (outfit === 2 || isFemale) {
      ankle.add(makeMesh(new THREE.BoxGeometry(0.088, 0.048, 0.19), skinMat, 0, -0.012, 0.042));
      ankle.add(makeMesh(new THREE.BoxGeometry(0.096, 0.022, 0.21), shoeMat, 0, -0.032, 0.045));
      ankle.add(makeMesh(new THREE.BoxGeometry(0.092, 0.022, 0.04), shoeMat, 0, 0.005, 0.065));
    } else {
      ankle.add(makeMesh(new THREE.BoxGeometry(0.094, 0.062, 0.20), shoeMat, 0, -0.016, 0.045));
      ankle.add(makeMesh(new THREE.SphereGeometry(0.046, 8, 6), shoeMat, 0, -0.02, 0.14));
      if (outfit === 1 || outfit === 5) {
        // White sneaker sole
        ankle.add(makeMesh(new THREE.BoxGeometry(0.098, 0.018, 0.22), 0xf0ede6, 0, -0.04, 0.05));
      }
    }
    knee.add(ankle);
    hip.add(knee);
    pelvis.add(hip);
  }

  // Articulated upper torso
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.07, 0);
  pelvis.add(torso);

  const waist = makeMesh(
    new THREE.CylinderGeometry(isFemale ? 0.145 : 0.162, isFemale ? 0.125 : 0.142, 0.25, 12),
    outfit === 3 ? skinMat : topMat,
    0,
    0.13,
    0,
  );
  waist.scale.set(1.14, 1, 0.72);
  torso.add(waist);

  const chest = makeMesh(
    new THREE.CylinderGeometry(isFemale ? 0.155 : 0.186, isFemale ? 0.145 : 0.162, 0.25, 12),
    outfit === 3 ? getMat(blouseCol, 0.84, 0.02) : topMat,
    0,
    0.36,
    0,
  );
  chest.scale.set(isFemale ? 1.08 : 1.15, 1, 0.72);
  torso.add(chest);

  // Authentic outfit layering details
  if (outfit === 0) {
    // Formal tucked shirt placket + collar
    torso.add(makeMesh(new THREE.BoxGeometry(0.036, 0.36, 0.018), 0xe6e0d2, 0, 0.28, 0.12));
    torso.add(makeMesh(new THREE.CylinderGeometry(0.072, 0.088, 0.048, 10), topMat, 0, 0.495, 0));
  } else if (outfit === 1) {
    // Casual polo chest stripe + collar
    torso.add(makeMesh(new THREE.BoxGeometry(0.37, 0.075, 0.24), accentMat, 0, 0.35, 0));
    torso.add(makeMesh(new THREE.CylinderGeometry(0.07, 0.086, 0.048, 10), accentMat, 0, 0.495, 0));
  } else if (outfit === 2) {
    // Long kurta hem skirts + gold embroidered placket
    const kurtaHem = makeMesh(new THREE.CylinderGeometry(0.165, 0.18, 0.28, 12), topMat, 0, -0.09, 0);
    kurtaHem.scale.set(1.06, 1, 0.78);
    torso.add(kurtaHem);
    torso.add(makeMesh(new THREE.BoxGeometry(0.042, 0.32, 0.02), drapeMat, 0, 0.32, 0.126));
  } else if (outfit === 3) {
    // Diagonal silk saree pallu sash across left shoulder + gold border
    const pallu = makeMesh(new THREE.BoxGeometry(0.145, 0.56, 0.245), topMat, -0.03, 0.28, 0.01, 0, 0, -0.52);
    torso.add(pallu);
    torso.add(makeMesh(new THREE.BoxGeometry(0.03, 0.57, 0.25), drapeMat, -0.08, 0.26, 0.01, 0, 0, -0.52));
    // Draped waist pleat wrap
    torso.add(makeMesh(new THREE.BoxGeometry(0.31, 0.08, 0.225), drapeMat, 0, 0.06, 0));
  } else if (outfit === 4) {
    // Salwar kameez long tunic + flowing dupatta scarf
    const tunic = makeMesh(new THREE.CylinderGeometry(0.148, 0.195, 0.34, 12), topMat, 0, -0.1, 0);
    tunic.scale.set(1.06, 1, 0.78);
    torso.add(tunic);
    torso.add(makeMesh(new THREE.BoxGeometry(0.09, 0.52, 0.238), drapeMat, 0.06, 0.26, 0.01, 0, 0, 0.35));
    torso.add(makeMesh(new THREE.BoxGeometry(0.12, 0.1, 0.25), drapeMat, 0, 0.45, 0.01));
  } else if (outfit === 5) {
    // College student sling backpack + shoulder straps
    torso.add(makeMesh(new THREE.BoxGeometry(0.25, 0.34, 0.12), accentMat, 0, 0.28, -0.165));
    torso.add(makeMesh(new THREE.BoxGeometry(0.22, 0.028, 0.13), 0xd8a234, 0, 0.35, -0.17));
    for (const d of [-1, 1]) {
      torso.add(makeMesh(new THREE.BoxGeometry(0.036, 0.36, 0.025), accentMat, d * 0.105, 0.31, 0.12));
    }
  }

  // Neck + sculpted head with facial features & authentic hairstyles
  torso.add(makeMesh(new THREE.CylinderGeometry(0.052, 0.062, 0.1, 10), skinMat, 0, 0.535, 0));
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.59, 0.005);
  torso.add(head);

  const cranium = makeMesh(new THREE.SphereGeometry(0.118, 14, 12), skinMat, 0, 0.085, 0);
  cranium.scale.set(0.92, 1.08, 0.98);
  head.add(cranium);
  // Subtle nose bridge, ears, eyes & brows for lifelike silhouette at any angle
  head.add(makeMesh(new THREE.BoxGeometry(0.024, 0.038, 0.034), skinMat, 0, 0.072, 0.112));
  for (const d of [-1, 1]) {
    head.add(makeMesh(new THREE.SphereGeometry(0.024, 6, 6), skinMat, d * 0.106, 0.08, -0.005));
    head.add(makeMesh(new THREE.SphereGeometry(0.012, 6, 6), eyeMat, d * 0.038, 0.098, 0.102));
    head.add(makeMesh(new THREE.BoxGeometry(0.032, 0.008, 0.01), hairMat, d * 0.038, 0.116, 0.104));
  }
  // Subtle forehead bindi / vibhuti accent on traditional outfits
  if (isFemale && outfit === 3) {
    head.add(makeMesh(new THREE.SphereGeometry(0.01, 6, 6), getMat(0xc41e3a, 0.4), 0, 0.122, 0.11));
  }

  // Hair cap
  const hairCap = makeMesh(
    new THREE.SphereGeometry(0.124, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat,
    0,
    0.096,
    -0.01,
  );
  hairCap.scale.set(0.94, 1.06, 1.0);
  head.add(hairCap);
  if (isFemale) {
    // Back hair volume + bun with white jasmine garland (malli poo!) for saree outfit
    head.add(makeMesh(new THREE.SphereGeometry(0.082, 10, 8), hairMat, 0, 0.05, -0.11));
    if (outfit === 3) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        head.add(
          makeMesh(
            new THREE.SphereGeometry(0.022, 6, 6),
            0xfaf8f0,
            Math.cos(a) * 0.072,
            0.055 + Math.sin(a) * 0.068,
            -0.088,
          ),
        );
      }
    } else {
      // Flowing ponytail
      head.add(makeMesh(new THREE.CylinderGeometry(0.042, 0.024, 0.22, 8), hairMat, 0, -0.08, -0.13, 0.24));
    }
  } else {
    // Sideburns / back taper
    head.add(makeMesh(new THREE.BoxGeometry(0.18, 0.06, 0.09), hairMat, 0, 0.07, -0.065));
  }

  // Articulated arms: shoulder -> upper arm -> elbow -> forearm -> hand
  for (const [side, d] of [
    ['L', -1],
    ['R', 1],
  ] as const) {
    const sh = new THREE.Group();
    sh.name = `shoulder${side}`;
    sh.position.set(d * (isFemale ? 0.185 : 0.215), 0.435, 0);
    sh.add(makeMesh(new THREE.SphereGeometry(0.054, 8, 8), sleeveMat, 0, 0, 0));
    sh.add(makeMesh(new THREE.CylinderGeometry(0.048, 0.04, 0.26, 10), shortSleeve ? skinMat : sleeveMat, 0, -0.13, 0));
    if (shortSleeve) {
      sh.add(makeMesh(new THREE.CylinderGeometry(0.054, 0.05, 0.13, 10), sleeveMat, 0, -0.055, 0));
    }

    const el = new THREE.Group();
    el.name = `elbow${side}`;
    el.position.set(0, -0.26, 0);
    const forearmMat = shortSleeve || outfit === 3 ? skinMat : sleeveMat;
    el.add(makeMesh(new THREE.SphereGeometry(0.04, 8, 8), forearmMat, 0, 0, 0));
    el.add(makeMesh(new THREE.CylinderGeometry(0.039, 0.03, 0.25, 10), forearmMat, 0, -0.125, 0));
    // Wristwatch / gold bangle accent
    if (side === 'L' && (outfit === 0 || outfit === 5)) {
      el.add(makeMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.022, 8), 0x22262b, 0, -0.23, 0));
    } else if (outfit === 3) {
      el.add(makeMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 8), 0xe2b53b, 0, -0.22, 0));
    }
    el.add(makeMesh(new THREE.SphereGeometry(0.035, 8, 6), skinMat, 0, -0.265, 0.008));
    sh.add(el);
    torso.add(sh);
  }

  g.add(makeContactShadow(0.62, 0.62));
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o.material instanceof THREE.MeshBasicMaterial)) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

const COW_COATS = [0xefe8d8, 0xc7925e, 0x8d5a3b, 0xe8d9be];

export function buildCow(seed: number): THREE.Group {
  const g = new THREE.Group();
  const coat = COW_COATS[seed % COW_COATS.length];
  const patch = seed % 2 === 0 ? 0x6f4328 : 0xdfd3be;

  // Body & distinctive Zebu hump
  g.add(makeMesh(new THREE.BoxGeometry(0.66, 0.62, 1.48), coat, 0, 0.92, 0));
  g.add(makeMesh(new THREE.BoxGeometry(0.68, 0.34, 0.62), patch, 0, 0.98, 0.16));
  g.add(makeMesh(new THREE.SphereGeometry(0.24, 10, 8), coat, 0, 1.28, -0.36));

  // Neck, head, snout, ears & horns
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 1.08, -0.84);
  head.add(makeMesh(new THREE.BoxGeometry(0.32, 0.34, 0.48), coat, 0, 0, -0.14));
  head.add(makeMesh(new THREE.BoxGeometry(0.28, 0.22, 0.18), 0x3b2c26, 0, -0.05, -0.4));
  for (const d of [-1, 1]) {
    head.add(makeMesh(new THREE.BoxGeometry(0.22, 0.08, 0.12), coat, d * 0.23, 0.06, -0.02, 0, 0, d * -0.25));
    const horn = makeMesh(new THREE.CylinderGeometry(0.015, 0.032, 0.26, 6), 0xddd0b8, d * 0.13, 0.24, -0.02);
    horn.rotation.z = d * -0.48;
    horn.rotation.x = 0.2;
    head.add(horn);
  }
  // Brass neck bell
  head.add(makeMesh(new THREE.SphereGeometry(0.06, 8, 6), 0xd8a234, 0, -0.24, 0.12));
  g.add(head);

  // Tail pivoted at the rump top
  const tailPivot = new THREE.Group();
  tailPivot.name = 'tail';
  tailPivot.position.set(0, 1.02, 0.72);
  const tailShaft = makeMesh(new THREE.CylinderGeometry(0.028, 0.018, 0.56, 6), patch, 0, -0.26, 0.07, 0.24);
  tailPivot.add(tailShaft);
  tailPivot.add(makeMesh(new THREE.SphereGeometry(0.045, 6, 6), patch, 0, -0.53, 0.14));
  g.add(tailPivot);

  // Four articulated legs pivoted cleanly from shoulder/hip sockets so hooves touch y = 0
  const legPos: Array<[string, number, number]> = [
    ['legFL', -0.22, -0.52],
    ['legFR', 0.22, -0.52],
    ['legBL', -0.22, 0.52],
    ['legBR', 0.22, 0.52],
  ];
  for (const [name, lx, lz] of legPos) {
    const legPivot = new THREE.Group();
    legPivot.name = name;
    legPivot.position.set(lx, 0.68, lz);
    legPivot.add(makeMesh(new THREE.CylinderGeometry(0.075, 0.058, 0.68, 8), coat, 0, -0.34, 0));
    legPivot.add(makeMesh(new THREE.CylinderGeometry(0.058, 0.066, 0.09, 8), 0x2b221e, 0, -0.635, 0));
    g.add(legPivot);
  }

  g.add(makeContactShadow(0.95, 1.85));
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o.material instanceof THREE.MeshBasicMaterial)) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export function buildPoliceBike(): THREE.Group {
  const g = buildBike(250, true, 999);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshPhysicalMaterial && o.material.name === 'enamel') {
      o.material.color.setHex(0xf2f4f7);
    }
  });
  // High-vis blue police stripes & strobe light bar
  g.add(makeMesh(new THREE.BoxGeometry(0.32, 0.09, 0.56), 0x16428c, 0, 0.88, -0.15));
  g.add(makeMesh(new THREE.BoxGeometry(0.56, 0.06, 0.12), 0x20262e, 0, 1.06, 0.72));
  const redBeacon = makeMesh(
    new THREE.SphereGeometry(0.085, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
    -0.21,
    1.12,
    0.72,
  );
  redBeacon.name = 'beaconRed';
  const blueBeacon = makeMesh(
    new THREE.SphereGeometry(0.085, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x2e88ff }),
    0.21,
    1.12,
    0.72,
  );
  blueBeacon.name = 'beaconBlue';
  g.add(redBeacon, blueBeacon);
  return g;
}

export function buildProcessionGroup(): THREE.Group {
  const g = new THREE.Group();
  // Decorated Kovai temple festival chariot float
  g.add(makeMesh(new THREE.BoxGeometry(1.9, 0.58, 4.6), 0x6e241b, 0, 0.55, 0));
  g.add(makeMesh(new THREE.BoxGeometry(1.96, 0.14, 4.66), 0xf5b92a, 0, 0.86, 0));
  // Canopy pillars & saffron-gold stepped roof
  for (const px of [-0.78, 0.78]) {
    for (const pz of [-1.85, 0, 1.85]) {
      g.add(makeMesh(new THREE.CylinderGeometry(0.065, 0.065, 1.75, 8), 0xd8a133, px, 1.72, pz));
    }
  }
  g.add(makeMesh(new THREE.BoxGeometry(1.88, 0.34, 4.35), 0xd9481e, 0, 2.66, 0));
  g.add(makeMesh(new THREE.BoxGeometry(1.42, 0.34, 3.2), 0xf5b92a, 0, 2.98, 0));
  g.add(makeMesh(new THREE.BoxGeometry(0.86, 0.34, 2.0), 0x9b2218, 0, 3.3, 0));
  g.add(makeMesh(new THREE.SphereGeometry(0.24, 10, 8), 0xffd86b, 0, 3.68, 0));
  // Marigold garland swags along edges
  for (let mz = -1.9; mz <= 1.9; mz += 0.42) {
    for (const mx of [-0.94, 0.94]) {
      g.add(makeMesh(new THREE.SphereGeometry(0.095, 7, 6), mz % 0.84 === 0 ? 0xff9500 : 0xffdf36, mx, 2.48, mz));
    }
  }
  // Small glowing front lamp & wheels
  g.add(makeMesh(new THREE.BoxGeometry(1.6, 0.16, 0.12), sharedMats.light, 0, 0.78, -2.35));
  for (const wx of [-0.88, 0.88]) {
    for (const wz of [-1.45, 1.45]) {
      const wh = makeTexturedWheel(0.32, 0.2);
      wh.position.set(wx, 0.32, wz);
      g.add(wh);
    }
  }
  g.add(makeContactShadow(2.4, 5.4));
  return g;
}

export function buildBarricadeGroup(): THREE.Group {
  const g = new THREE.Group();
  const pack = getTexturePack();
  const mat = new THREE.MeshLambertMaterial({ map: pack.barricadeTex });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.7, metalness: 0.4 });

  // Sawhorse police barricade facing oncoming rider
  g.add(makeMesh(new THREE.BoxGeometry(2.1, 0.68, 0.12), mat, 0, 0.82, 0));
  for (const lx of [-0.88, 0.88]) {
    g.add(makeMesh(new THREE.BoxGeometry(0.08, 1.15, 0.08), legMat, lx, 0.56, -0.18, 0.22));
    g.add(makeMesh(new THREE.BoxGeometry(0.08, 1.15, 0.08), legMat, lx, 0.56, 0.18, -0.22));
  }
  // Traffic cones flanking the barricade
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xfafafa });
  for (const cx of [-1.25, 1.25]) {
    g.add(makeMesh(new THREE.ConeGeometry(0.18, 0.58, 10), coneMat, cx, 0.29, 0.38));
    g.add(makeMesh(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 10), whiteMat, cx, 0.3, 0.38));
  }
  // Flashing amber warning bulb
  const amber = makeMesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb703 }),
    0,
    1.28,
    0,
  );
  amber.name = 'beaconAmber';
  g.add(amber);
  g.add(makeContactShadow(2.6, 1.2));
  return g;
}

export function buildSpeedTrapGroup(): THREE.Group {
  const g = new THREE.Group();
  const pack = getTexturePack();
  g.add(makeMesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8), 0x3b4248, 0, 1.4, 0));
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.72),
    new THREE.MeshLambertMaterial({ map: pack.speedSignTex }),
  );
  sign.position.set(0, 2.35, 0.1);
  g.add(sign);
  // Camera box on tripod
  g.add(makeMesh(new THREE.BoxGeometry(0.38, 0.28, 0.32), 0x1e252e, 0, 1.42, 0.18));
  g.add(makeMesh(new THREE.CircleGeometry(0.09, 10), new THREE.MeshBasicMaterial({ color: 0x0b0e12 }), 0, 1.42, 0.35));
  const blue = makeMesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0x3399ff }), -0.14, 1.65, 0.18);
  blue.name = 'trapBlue';
  const red = makeMesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }), 0.14, 1.65, 0.18);
  red.name = 'trapRed';
  g.add(blue, red);
  return g;
}

let puddleTexCache: THREE.CanvasTexture | null = null;
let puddleGeoCache: THREE.PlaneGeometry | null = null;
let puddleMatCache: THREE.MeshBasicMaterial | null = null;

export function buildPuddleMesh(w: number, l: number): THREE.Mesh {
  if (!puddleTexCache) {
    puddleTexCache = canvasTexture(128, 128, (ctx) => {
      ctx.clearRect(0, 0, 128, 128);
      const gr = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
      gr.addColorStop(0, 'rgba(28,54,74,0.82)');
      gr.addColorStop(0.55, 'rgba(54,88,112,0.58)');
      gr.addColorStop(0.84, 'rgba(130,175,205,0.28)');
      gr.addColorStop(1, 'rgba(130,175,205,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(64, 64, 58, 46, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(215,240,255,0.38)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(58, 60, 26, 18, 0.15, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  if (!puddleGeoCache) {
    puddleGeoCache = new THREE.PlaneGeometry(1, 1);
    puddleGeoCache.userData.shared = true;
  }
  if (!puddleMatCache) {
    puddleMatCache = new THREE.MeshBasicMaterial({
      map: puddleTexCache,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
  }
  const mesh = new THREE.Mesh(puddleGeoCache, puddleMatCache);
  mesh.scale.set(w, l, 1);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}

export function buildDog(seed: number): THREE.Group {
  const g = new THREE.Group();
  const coats = [0xc28a52, 0x8f5b34, 0xd9c2a0, 0x3b3532];
  const coatHex = coats[Math.abs(seed) % coats.length];
  const coat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x221e1b, roughness: 0.85 });

  // Torso & chest
  g.add(makeMesh(new THREE.BoxGeometry(0.28, 0.28, 0.68), coat, 0, 0.44, 0));
  g.add(makeMesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), coat, 0, 0.56, -0.32));
  // Head, snout & floppy ears
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.62, -0.44);
  head.add(makeMesh(new THREE.BoxGeometry(0.2, 0.18, 0.22), coat, 0, 0, 0));
  head.add(makeMesh(new THREE.BoxGeometry(0.11, 0.09, 0.16), dark, 0, -0.02, -0.15));
  head.add(makeMesh(new THREE.BoxGeometry(0.05, 0.12, 0.09), dark, -0.11, 0.03, 0.02, 0, 0, 0.3));
  head.add(makeMesh(new THREE.BoxGeometry(0.05, 0.12, 0.09), dark, 0.11, 0.03, 0.02, 0, 0, -0.3));
  g.add(head);

  // Curled wagging tail pivoted at the tail base
  const tailPivot = new THREE.Group();
  tailPivot.name = 'tail';
  tailPivot.position.set(0, 0.54, 0.32);
  tailPivot.add(makeMesh(new THREE.CylinderGeometry(0.025, 0.015, 0.28, 6), coat, 0, 0.11, 0.08, -0.62));
  g.add(tailPivot);

  // Articulated legs pivoted cleanly from shoulder/hip sockets so paws meet y = 0
  const legs: Array<[string, number, number]> = [
    ['legFL', -0.09, -0.24],
    ['legFR', 0.09, -0.24],
    ['legBL', -0.09, 0.24],
    ['legBR', 0.09, 0.24],
  ];
  for (const [name, lx, lz] of legs) {
    const legPivot = new THREE.Group();
    legPivot.name = name;
    legPivot.position.set(lx, 0.34, lz);
    legPivot.add(makeMesh(new THREE.CylinderGeometry(0.036, 0.028, 0.34, 6), coat, 0, -0.17, 0));
    legPivot.add(makeMesh(new THREE.BoxGeometry(0.06, 0.04, 0.08), dark, 0, -0.32, -0.015));
    g.add(legPivot);
  }
  g.add(makeContactShadow(0.48, 0.92));
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o.material instanceof THREE.MeshBasicMaterial)) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export function buildStreetCart(seed: number): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x7c4f2b, roughness: 0.88 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.72, metalness: 0.3 });
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0x5d3d22, roughness: 0.82 });
  const clothColors = [0xd94326, 0x16805a, 0x1e5ca8, 0xd99b18];
  const cloth = new THREE.MeshStandardMaterial({ color: clothColors[Math.abs(seed) % clothColors.length], roughness: 0.82 });

  // Wooden platform & rim rails
  g.add(makeMesh(new THREE.BoxGeometry(1.18, 0.14, 1.88), wood, 0, 0.78, 0));
  g.add(makeMesh(new THREE.BoxGeometry(1.22, 0.16, 0.08), wood, 0, 0.92, -0.92));
  g.add(makeMesh(new THREE.BoxGeometry(1.22, 0.16, 0.08), wood, 0, 0.92, 0.92));
  g.add(makeMesh(new THREE.BoxGeometry(0.08, 0.14, 1.84), wood, -0.58, 0.91, 0));
  g.add(makeMesh(new THREE.BoxGeometry(0.08, 0.14, 1.84), wood, 0.58, 0.91, 0));
  // Axle bar connecting left/right wheels
  g.add(makeMesh(new THREE.CylinderGeometry(0.032, 0.032, 1.38, 6), wheelMat, 0, 0.42, 0, 0, 0, Math.PI / 2));
  // Push handles at rear
  g.add(makeMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), wood, -0.46, 0.84, 1.18, Math.PI / 2));
  g.add(makeMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), wood, 0.46, 0.84, 1.18, Math.PI / 2));

  // Large spoked cart wheels with named pivot groups so they spin as the cart rolls
  const wheelSides: Array<[string, number]> = [
    ['wheelL', -0.66],
    ['wheelR', 0.66],
  ];
  for (const [name, wx] of wheelSides) {
    const wp = new THREE.Group();
    wp.name = name;
    wp.position.set(wx, 0.42, 0);
    // Outer tire rim
    const rim = makeMesh(new THREE.TorusGeometry(0.39, 0.038, 8, 16), wheelMat, 0, 0, 0, 0, Math.PI / 2);
    wp.add(rim);
    // 6 wooden spokes so rotation reads clearly
    for (let s = 0; s < 3; s++) {
      const spoke = makeMesh(new THREE.BoxGeometry(0.032, 0.76, 0.045), spokeMat, 0, 0, 0, (s * Math.PI) / 3);
      wp.add(spoke);
    }
    const hub = makeMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.11, 8), 0xd8a133, 0, 0, 0, 0, 0, Math.PI / 2);
    wp.add(hub);
    g.add(wp);
  }

  // Rear fold-up support legs tucked clear of the asphalt while rolling
  g.add(makeMesh(new THREE.BoxGeometry(0.075, 0.48, 0.075), wood, -0.45, 0.52, 0.74, 0.25));
  g.add(makeMesh(new THREE.BoxGeometry(0.075, 0.48, 0.075), wood, 0.45, 0.52, 0.74, 0.25));
  // Front wooden frame struts connecting platform to axle
  g.add(makeMesh(new THREE.BoxGeometry(0.07, 0.38, 0.07), wood, -0.45, 0.58, 0));
  g.add(makeMesh(new THREE.BoxGeometry(0.07, 0.38, 0.07), wood, 0.45, 0.58, 0));

  // Fruit / flower mounds (mangoes, oranges, marigold garlands)
  const moundColors = [0xf2a918, 0xe85d1a, 0x3b8c3b, 0xffd15c];
  for (let i = 0; i < 6; i++) {
    const mx = (i % 2 === 0 ? -0.26 : 0.26);
    const mz = -0.48 + Math.floor(i / 2) * 0.48;
    g.add(makeMesh(new THREE.SphereGeometry(0.22, 8, 6), moundColors[(i + seed) % moundColors.length], mx, 0.96, mz));
  }
  // Center pole & colorful sun umbrella
  g.add(makeMesh(new THREE.CylinderGeometry(0.035, 0.035, 1.55, 8), 0x3a3f44, 0, 1.58, 0));
  g.add(makeMesh(new THREE.ConeGeometry(1.12, 0.36, 8), cloth, 0, 2.38, 0));
  g.add(makeContactShadow(1.5, 2.2));
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o.material instanceof THREE.MeshBasicMaterial)) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export function buildRoadworkGroup(): THREE.Group {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf5b92a, roughness: 0.55 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.75 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x6f7a82, roughness: 0.85 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xfafafa });

  // Striped yellow-black monsoon roadwork A-frame barrier
  for (let i = -2; i <= 2; i++) {
    g.add(makeMesh(new THREE.BoxGeometry(0.42, 0.46, 0.14), i % 2 === 0 ? yellowMat : blackMat, i * 0.42, 0.86, 0));
  }
  for (const lx of [-0.9, 0.9]) {
    g.add(makeMesh(new THREE.BoxGeometry(0.09, 1.12, 0.09), blackMat, lx, 0.54, -0.18, 0.22));
    g.add(makeMesh(new THREE.BoxGeometry(0.09, 1.12, 0.09), blackMat, lx, 0.54, 0.18, -0.22));
  }
  // Stacked drainage pipes & gravel mound behind the barrier
  for (const px of [-0.45, 0.2]) {
    g.add(makeMesh(new THREE.CylinderGeometry(0.24, 0.24, 1.8, 10), pipeMat, px, 0.24, -1.15, Math.PI / 2, 0.15));
  }
  g.add(makeMesh(new THREE.CylinderGeometry(0.24, 0.24, 1.8, 10), pipeMat, -0.12, 0.62, -1.15, Math.PI / 2, 0.15));
  g.add(makeMesh(new THREE.DodecahedronGeometry(0.55, 0), 0x5c4a38, 0.82, 0.22, -0.95));
  // Three high-vis orange cones
  for (const [cx, cz] of [[-1.18, 0.55], [0, 0.72], [1.18, 0.55]] as const) {
    g.add(makeMesh(new THREE.ConeGeometry(0.18, 0.58, 10), coneMat, cx, 0.29, cz));
    g.add(makeMesh(new THREE.CylinderGeometry(0.1, 0.12, 0.09, 10), whiteMat, cx, 0.3, cz));
  }
  // Flashing amber warning lamp on top
  const amber = makeMesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb703 }),
    0,
    1.28,
    0,
  );
  amber.name = 'beaconAmber';
  g.add(amber);
  g.add(makeContactShadow(2.7, 2.8));
  return g;
}

let breakerGeoCache: THREE.BufferGeometry | null = null;
let breakerMatCache: THREE.MeshStandardMaterial | null = null;

export function buildSpeedBreakerMesh(width: number): THREE.Mesh {
  if (!breakerGeoCache) {
    // Low raised sinusoidal-feel rumble hump spanning unit X (-0.5..+0.5)
    const geo = new THREE.BoxGeometry(1, 0.14, 1.28, 1, 1, 6);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) {
        const zNorm = pos.getZ(i) / 0.64;
        const arch = Math.cos(Math.min(1, Math.abs(zNorm)) * Math.PI * 0.5);
        pos.setY(i, 0.14 * arch);
      } else {
        pos.setY(i, 0);
      }
    }
    geo.computeVertexNormals();
    geo.userData.shared = true;
    breakerGeoCache = geo;
  }
  if (!breakerMatCache) {
    const tex = canvasTexture(256, 64, (ctx) => {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f5c024' : '#202428';
        ctx.fillRect(i * 32, 0, 32, 64);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, 26, 256, 12);
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    breakerMatCache = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0.05 });
  }
  const mesh = new THREE.Mesh(breakerGeoCache, breakerMatCache);
  mesh.scale.set(width, 1, 1);
  mesh.receiveShadow = true;
  return mesh;
}

