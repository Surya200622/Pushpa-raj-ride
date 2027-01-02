import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// Character imports (character-model (1))
import {
  createMicroSkinMaps,
  upgradeGltfCharacterMaterials,
} from '../../character-model (1)/src/scene/characterPBR';
import { buildCharacterGrooming } from '../../character-model (1)/src/scene/grooming';
import { buildCharacterOutfit } from '../../character-model (1)/src/scene/outfit';
import { createOutfitTextures } from '../../character-model (1)/src/scene/outfitTextures';
import { createMaroonShirtTextureSet } from '../../character-model (1)/src/scene/maroonOutfitTextures';
import { createBlueShirtTextureSet } from '../../character-model (1)/src/scene/blueOutfitTextures';

// Vehicle imports
import { createAutoMaterialLibrary } from '../../indian-auto-rickshaw-3d-studio/src/model/textures';
import { buildAutoRickshaw } from '../../indian-auto-rickshaw-3d-studio/src/model/buildAutoRickshaw';
import { createBusTextures } from '../../dj-pushpa-2-tourist-bus/src/scene/textures';
import { buildPushpaBus } from '../../dj-pushpa-2-tourist-bus/src/scene/buildBus';
import { createPajeroTextures } from '../../pushpa-2-mitsubishi-pajero-3d-rig/src/pajero/textures';
import { createPajeroMaterials } from '../../pushpa-2-mitsubishi-pajero-3d-rig/src/pajero/materials';
import { buildPushpaPajero } from '../../pushpa-2-mitsubishi-pajero-3d-rig/src/pajero/buildPajero';

const statusEl = document.getElementById('status')!;
const log = (msg: string) => {
  statusEl.textContent = msg;
  console.log('[EXPORT]', msg);
};

declare global {
  interface Window {
    __EXPORT_READY__?: boolean;
    __EXPORT_ERROR__?: string;
    __EXPORTS__?: Record<string, { b64: string; meta: Record<string, unknown> }>;
    __OUTFIT_TEXTURES__?: Record<string, { b64: string; mime: string }>;
  }
}

function arrayBufferToB64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function exportGltfBinary(root: THREE.Object3D): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  return await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      root,
      (res) => {
        if (res instanceof ArrayBuffer) resolve(res);
        else reject(new Error('Expected binary ArrayBuffer from GLTFExporter'));
      },
      reject,
      { binary: true, onlyVisible: false },
    );
  });
}

function sanitizeMaterialsForGltf(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.SkinnedMesh) {
      if (obj.geometry?.hasAttribute('aHairTangent')) {
        obj.geometry.deleteAttribute('aHairTangent');
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        // Clear unexportable runtime shader patches
        if ('onBeforeCompile' in m && typeof m.onBeforeCompile === 'function') {
          m.onBeforeCompile = () => {};
        }
        if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
          if (m.alphaTest > 0) {
            m.transparent = false;
            m.depthWrite = true;
          }
        }
      }
    }
  });
}

function addAnchor(parent: THREE.Object3D, name: string, pos: [number, number, number]): THREE.Object3D {
  const g = new THREE.Object3D();
  g.name = name;
  g.position.set(pos[0], pos[1], pos[2]);
  parent.add(g);
  return g;
}

function computeStats(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  let tris = 0;
  let meshes = 0;
  root.traverse((obj) => {
    if ((obj instanceof THREE.Mesh || obj instanceof THREE.SkinnedMesh) && obj.visible) {
      if (!/lod1/i.test(obj.name)) {
        box.expandByObject(obj);
      }
      const p = obj.geometry.getAttribute('position');
      const idx = obj.geometry.getIndex();
      if (p) {
        tris += idx ? Math.floor(idx.count / 3) : Math.floor(p.count / 3);
      }
      meshes++;
    }
  });
  const size = new THREE.Vector3();
  box.getSize(size);
  return {
    meshes,
    tris,
    bounds: {
      min: [Number(box.min.x.toFixed(4)), Number(box.min.y.toFixed(4)), Number(box.min.z.toFixed(4))],
      max: [Number(box.max.x.toFixed(4)), Number(box.max.y.toFixed(4)), Number(box.max.z.toFixed(4))],
    },
    length: Number(size.z.toFixed(3)),
    width: Number(size.x.toFixed(3)),
    height: Number(size.y.toFixed(3)),
  };
}

function textureToDataUrl(tex: THREE.Texture | null | undefined, maxSize = 1024): { b64: string; mime: string } | null {
  if (!tex || !tex.image) return null;
  const img = tex.image as HTMLCanvasElement | HTMLImageElement | ImageBitmap;
  const w = (img as HTMLImageElement).width || 0;
  const h = (img as HTMLImageElement).height || 0;
  if (!w || !h) return null;
  const scale = Math.min(1, maxSize / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img as CanvasImageSource, 0, 0, cw, ch);
  const dataUrl = c.toDataURL('image/png');
  return { b64: dataUrl.split(',')[1], mime: 'image/png' };
}

function waitImages(ms = 1200): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function packMetallicRoughnessDataUrl(
  roughTex: THREE.Texture | null | undefined,
  metalTex: THREE.Texture | null | undefined,
  maxSize = 1024,
): { b64: string; mime: string } | null {
  const ref = roughTex || metalTex;
  if (!ref || !ref.image) return null;
  const img = ref.image as HTMLCanvasElement | HTMLImageElement | ImageBitmap;
  const w = (img as HTMLImageElement).width || 0;
  const h = (img as HTMLImageElement).height || 0;
  if (!w || !h) return null;
  const scale = Math.min(1, maxSize / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));

  const readPixels = (t: THREE.Texture | null | undefined, fill: number) => {
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d')!;
    if (t?.image) {
      ctx.drawImage(t.image as CanvasImageSource, 0, 0, cw, ch);
    } else {
      ctx.fillStyle = `rgb(${fill},${fill},${fill})`;
      ctx.fillRect(0, 0, cw, ch);
    }
    return ctx.getImageData(0, 0, cw, ch).data;
  };

  const rData = readPixels(roughTex, 255);
  const mData = readPixels(metalTex, 0);
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const outCtx = out.getContext('2d')!;
  const outImg = outCtx.createImageData(cw, ch);
  for (let i = 0; i < outImg.data.length; i += 4) {
    outImg.data[i] = 255;            // R unused
    outImg.data[i + 1] = rData[i + 1]; // G = roughness
    outImg.data[i + 2] = mData[i + 2]; // B = metalness
    outImg.data[i + 3] = 255;
  }
  outCtx.putImageData(outImg, 0, 0);
  return { b64: out.toDataURL('image/png').split(',')[1], mime: 'image/png' };
}

async function exportCharacter(maxAniso: number) {
  log('Exporting Pushpa Raj character (bunty.glb) + 3 outfit texture packs...');
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/bunty.glb');
  const root = gltf.scene;
  const skinMaps = createMicroSkinMaps(maxAniso);

  let skinLod0: THREE.SkinnedMesh | null = null;
  const toRemove: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh || obj instanceof THREE.Mesh) {
      const lower = obj.name.toLowerCase();
      if (lower.includes('lod0_cloth') || lower.includes('lod1_cloth') || lower.includes('lod0_hair') || lower.includes('lod1_skin')) {
        toRemove.push(obj);
        return;
      }
      if (lower.includes('lod0_skin') && obj instanceof THREE.SkinnedMesh) {
        skinLod0 = obj;
        upgradeGltfCharacterMaterials(obj, 'skin', skinMaps, maxAniso);
      } else if (lower.includes('lod0_eyes')) {
        upgradeGltfCharacterMaterials(obj, 'eyes', skinMaps, maxAniso);
      }
    }
  });
  for (const rem of toRemove) rem.parent?.remove(rem);
  if (!skinLod0) throw new Error('bunty_LOD0_skin not found');

  const skinMesh = skinLod0 as THREE.SkinnedMesh;
  const rigNode = root.getObjectByName('Rig') ?? root;
  const headBone = root.getObjectByName('Head');
  if (!headBone) throw new Error('Head bone not found');

  const grooming = buildCharacterGrooming(skinMesh, rigNode, headBone, maxAniso, true);
  // Default exported character uses Emerald Baroque
  const outfit = buildCharacterOutfit(skinMesh, rigNode, maxAniso, true, 'emerald');
  // Wait for async red handprint decal to finish stamping onto the emerald back shirt!
  await waitImages(900);

  // Give shirt & trim materials deterministic names so Shift Mode can swap variants live!
  const matNameByMesh: Record<string, string> = {
    bunty_baroque_shirt_front: 'pushpa_shirt_front',
    bunty_baroque_shirt_back: 'pushpa_shirt_back',
    bunty_baroque_sleeves: 'pushpa_shirt_sleeve',
    bunty_baroque_collar: 'pushpa_shirt_collar',
    bunty_baroque_vneck_trim: 'pushpa_shirt_vedge',
  };
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.SkinnedMesh) {
      obj.visible = true;
      if (matNameByMesh[obj.name]) {
        const m = obj.material as THREE.Material;
        m.name = matNameByMesh[obj.name];
      }
    }
  });
  sanitizeMaterialsForGltf(root);
  const stats = computeStats(root);
  const buf = await exportGltfBinary(root);

  // Extract 3 outfit shirt texture packs (emerald, maroon, blue)
  const outfitTextures: Record<string, { b64: string; mime: string }> = {};
  const emTex = createOutfitTextures(maxAniso);
  const maTex = createMaroonShirtTextureSet(maxAniso);
  const blTex = createBlueShirtTextureSet(maxAniso);

  const packs = [
    ['emerald', emTex.shirtFront, emTex.shirtBack, emTex.shirtSleeve, emTex.shirtCollar],
    ['maroon', maTex.shirtFront, maTex.shirtBack, maTex.shirtSleeve, maTex.shirtCollar],
    ['blue', blTex.shirtFront, blTex.shirtBack, blTex.shirtSleeve, blTex.shirtCollar],
  ] as const;

  // Wait for async red handprint decal to stamp onto emerald, maroon, and blue back canvases!
  await waitImages(900);

  for (const [id, front, back, sleeve, collar] of packs) {
    const slots = [
      ['front', front, 1024],
      ['back', back, 1024],
      ['sleeve', sleeve, 512],
      ['collar', collar, 512],
    ] as const;
    for (const [slot, set, res] of slots) {
      const m = textureToDataUrl(set.map, res);
      if (m) outfitTextures[`${id}_${slot}_map`] = m;
      const n = textureToDataUrl(set.normalMap, res);
      if (n) outfitTextures[`${id}_${slot}_normal`] = n;
      const mr = packMetallicRoughnessDataUrl(set.roughnessMap, set.metalnessMap, res);
      if (mr) outfitTextures[`${id}_${slot}_mr`] = mr;
    }
  }

  emTex.dispose();
  maTex.dispose();
  blTex.dispose();
  outfit.dispose();
  void grooming;

  return {
    b64: arrayBufferToB64(buf),
    meta: { rawBytes: buf.byteLength, ...stats },
    outfitTextures,
  };
}

async function exportAutoRickshaw(maxAniso: number) {
  log('Exporting Indian Auto Rickshaw (pushpa_auto.glb)...');
  let atlasLoaded = false;
  const mats = createAutoMaterialLibrary(maxAniso, true, () => {
    atlasLoaded = true;
  });
  // Wait for reference texture atlas to load
  for (let i = 0; i < 40 && !atlasLoaded; i++) await waitImages(150);
  await waitImages(250);

  const inst = buildAutoRickshaw(mats, 1); // LOD1 is super crisp & game-friendly!
  const root = inst.root;
  // Remove helper, collision box & lights for clean GLB
  const autoRemove: THREE.Object3D[] = [inst.collisionMesh];
  root.traverse((obj) => {
    if (obj instanceof THREE.BoxHelper) obj.visible = false;
    if (obj instanceof THREE.Light) autoRemove.push(obj);
  });
  for (const rem of autoRemove) rem.parent?.remove(rem);

  // Rename wheels so Shift Mode spins them cleanly
  if (inst.parts.FrontWheel) inst.parts.FrontWheel.name = 'wheel_f';
  if (inst.parts.RearLeftWheel) inst.parts.RearLeftWheel.name = 'wheel_rl';
  if (inst.parts.RearRightWheel) inst.parts.RearRightWheel.name = 'wheel_rr';
  if (inst.parts.SteeringHandle) inst.parts.SteeringHandle.name = 'steer';

  // Wrap rotated by Math.PI around Y so front (+Z) faces Shift Mode's forward (-Z)
  const wrapper = new THREE.Group();
  wrapper.name = 'pushpa_auto_root';
  root.rotation.y = Math.PI;
  wrapper.add(root);
  wrapper.updateMatrixWorld(true);

  // Ground cleanly at y=0
  const preBox = new THREE.Box3().setFromObject(wrapper);
  root.position.y -= preBox.min.y;
  wrapper.updateMatrixWorld(true);

  // Anchors in Shift Mode space (-Z forward, +X right)
  addAnchor(wrapper, 'seat_driver', [0.0, 0.72, -0.18]);
  addAnchor(wrapper, 'cam_fp', [0.0, 1.32, -0.16]);
  addAnchor(wrapper, 'hand_l', [-0.24, 0.88, -0.62]);
  addAnchor(wrapper, 'hand_r', [0.24, 0.88, -0.62]);
  addAnchor(wrapper, 'seat_pax1', [-0.30, 0.70, 0.52]);
  addAnchor(wrapper, 'seat_pax2', [0.30, 0.70, 0.52]);

  sanitizeMaterialsForGltf(wrapper);
  const stats = computeStats(wrapper);
  const buf = await exportGltfBinary(wrapper);

  inst.dispose();
  mats.dispose();

  return {
    b64: arrayBufferToB64(buf),
    meta: {
      rawBytes: buf.byteLength,
      ...stats,
      wheel_radius: 0.215,
      wheelbase: 1.95,
      track: 1.08,
      axle_front_z: -0.975,
      axle_rear_z: 0.975,
      lights: {
        light_head_l: [0, 0.62, -1.16],
        light_tail_l: [-0.46, 0.55, 1.24],
        light_tail_r: [0.46, 0.55, 1.24],
      },
    },
  };
}

async function exportBus(renderer: THREE.WebGLRenderer) {
  log('Exporting DJ Pushpa 2 Tourist Bus (pushpa_bus.glb)...');
  const textures = createBusTextures(renderer);
  // Wait for showcase & cockpit reference images to draw into canvas textures
  await waitImages(1400);

  const rig = buildPushpaBus(textures, true);
  const root = rig.root;

  // Strip lights, volumetric cones, flat underglow & contactShadow planes for clean GLB bounds
  const glowMats = new Set<THREE.Material>(rig.underglowPlanes);
  const toRemove: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Light) {
      toRemove.push(obj);
    } else if (obj instanceof THREE.Mesh) {
      const m = obj.material as THREE.Material;
      if (glowMats.has(m)) {
        toRemove.push(obj);
      } else if (obj.parent === root && obj.geometry instanceof THREE.PlaneGeometry) {
        toRemove.push(obj);
      }
    }
  });
  for (const cone of rig.headlightCones) toRemove.push(cone);
  for (const d of rig.discoBeams) toRemove.push(d.mesh);
  for (const rem of toRemove) rem.parent?.remove(rem);

  // Rename wheel groups so Shift Mode finds wheel_fl/wheel_fr/wheel_rl/wheel_rr cleanly
  const wheelNameMap: Record<string, string> = {
    Wheel_FL_Steer: 'wheel_fl',
    Wheel_FR_Steer: 'wheel_fr',
  };
  root.traverse((obj) => {
    if (wheelNameMap[obj.name]) obj.name = wheelNameMap[obj.name];
    if (obj.name === 'Wheel_RL_Roll' && obj.parent) obj.parent.name = 'wheel_rl';
    if (obj.name === 'Wheel_RR_Roll' && obj.parent) obj.parent.name = 'wheel_rr';
  });
  if (rig.steeringWheelPivot) rig.steeringWheelPivot.name = 'steering_wheel';

  // Rotate Math.PI around Y so front (+Z) faces Shift Mode forward (-Z)
  const wrapper = new THREE.Group();
  wrapper.name = 'pushpa_bus_root';
  root.rotation.y = Math.PI;
  wrapper.add(root);
  wrapper.updateMatrixWorld(true);

  const preBox = new THREE.Box3().setFromObject(wrapper);
  root.position.y -= preBox.min.y;
  wrapper.updateMatrixWorld(true);

  // Driver seat was (-0.62, 1.3, 4.08) -> rotated Math.PI around Y -> (+0.62, 1.3, -4.08)
  addAnchor(wrapper, 'seat_driver', [0.62, 1.30, -4.08]);
  addAnchor(wrapper, 'cam_fp', [0.62, 2.02, -4.15]);
  addAnchor(wrapper, 'hand_l', [0.38, 1.56, -4.55]);
  addAnchor(wrapper, 'hand_r', [0.86, 1.56, -4.55]);
  addAnchor(wrapper, 'seat_pax1', [-0.62, 1.30, -4.08]);

  sanitizeMaterialsForGltf(wrapper);
  const stats = computeStats(wrapper);
  const buf = await exportGltfBinary(wrapper);

  return {
    b64: arrayBufferToB64(buf),
    meta: {
      rawBytes: buf.byteLength,
      ...stats,
      wheel_radius: 0.52,
      wheelbase: 6.9,
      track: 2.24,
      axle_front_z: -3.55,
      axle_rear_z: 3.35,
      lights: {
        light_head_l: [-0.88, 0.92, -5.65],
        light_head_r: [0.88, 0.92, -5.65],
        light_tail_l: [-0.95, 1.05, 5.65],
        light_tail_r: [0.95, 1.05, 5.65],
      },
    },
  };
}

async function exportPajero(maxAniso: number) {
  log('Exporting Pushpa 2 Mitsubishi Pajero (pushpa_pajero.glb)...');
  const tex = createPajeroTextures(maxAniso);
  // Wait for reference portrait image to load into Pajero canvas textures
  await waitImages(1400);

  const mats = createPajeroMaterials(tex, true);
  const rig = buildPushpaPajero(mats);
  const root = rig.root;

  // Strip SpotLights & volumetric light beams for clean GLB
  const toRemove: THREE.Object3D[] = [rig.headlightSpotLeft, rig.headlightSpotRight, ...rig.lightBeams];
  root.traverse((obj) => {
    if (obj instanceof THREE.Light) toRemove.push(obj);
  });
  for (const rem of toRemove) rem.parent?.remove(rem);

  // Rename wheel knuckles so Shift Mode spins & steers all 4 wheels cleanly!
  rig.wheels.frontLeft.knuckle.name = 'wheel_fl';
  rig.wheels.frontRight.knuckle.name = 'wheel_fr';
  rig.wheels.rearLeft.knuckle.name = 'wheel_rl';
  rig.wheels.rearRight.knuckle.name = 'wheel_rr';
  if (rig.interior?.steeringWheel) {
    rig.interior.steeringWheel.name = 'steering_wheel';
  }

  // Rotate Math.PI around Y so front (+Z) faces Shift Mode forward (-Z)
  const wrapper = new THREE.Group();
  wrapper.name = 'pushpa_pajero_root';
  root.rotation.y = Math.PI;
  wrapper.add(root);
  wrapper.updateMatrixWorld(true);

  const preBox = new THREE.Box3().setFromObject(wrapper);
  root.position.y -= preBox.min.y;
  wrapper.updateMatrixWorld(true);

  // Right-hand-drive Indian Pajero driver seat
  addAnchor(wrapper, 'seat_driver', [0.38, 0.92, -0.05]);
  addAnchor(wrapper, 'cam_fp', [0.38, 1.48, -0.08]);
  addAnchor(wrapper, 'hand_l', [0.20, 1.12, -0.46]);
  addAnchor(wrapper, 'hand_r', [0.56, 1.12, -0.46]);
  addAnchor(wrapper, 'seat_pax1', [-0.38, 0.92, -0.05]);
  addAnchor(wrapper, 'seat_pax2', [0.38, 0.94, 0.88]);
  addAnchor(wrapper, 'seat_pax3', [-0.38, 0.94, 0.88]);

  sanitizeMaterialsForGltf(wrapper);
  const stats = computeStats(wrapper);
  const buf = await exportGltfBinary(wrapper);

  return {
    b64: arrayBufferToB64(buf),
    meta: {
      rawBytes: buf.byteLength,
      ...stats,
      wheel_radius: 0.41,
      wheelbase: 2.64,
      track: 1.71,
      axle_front_z: -1.38,
      axle_rear_z: 1.26,
      lights: {
        light_head_l: [-0.66, 0.92, -2.18],
        light_head_r: [0.66, 0.92, -2.18],
        light_tail_l: [-0.74, 0.98, 2.22],
        light_tail_r: [0.74, 0.98, 2.22],
      },
    },
  };
}

async function run() {
  try {
    const canvas = document.getElementById('c') as HTMLCanvasElement;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
    renderer.setSize(640, 640);
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

    const charRes = await exportCharacter(maxAniso);
    const autoRes = await exportAutoRickshaw(maxAniso);
    const busRes = await exportBus(renderer);
    const pajeroRes = await exportPajero(maxAniso);

    window.__EXPORTS__ = {
      bunty: { b64: charRes.b64, meta: charRes.meta },
      pushpa_auto: autoRes,
      pushpa_bus: busRes,
      pushpa_pajero: pajeroRes,
    };
    window.__OUTFIT_TEXTURES__ = charRes.outfitTextures;
    window.__EXPORT_READY__ = true;
    log('ALL EXPORTS READY!');
  } catch (err) {
    console.error('[EXPORT ERROR]', err);
    window.__EXPORT_ERROR__ = String((err as Error)?.stack || err);
    statusEl.textContent = 'ERROR: ' + window.__EXPORT_ERROR__;
  }
}

run();
