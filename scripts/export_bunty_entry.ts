import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  createMicroSkinMaps,
  createStudioEnvironment,
  upgradeGltfCharacterMaterials,
} from '../character-model (1)/src/scene/characterPBR';
import { buildCharacterGrooming } from '../character-model (1)/src/scene/grooming';
import { buildCharacterOutfit } from '../character-model (1)/src/scene/outfit';

const statusEl = document.getElementById('status')!;
const log = (msg: string) => {
  statusEl.textContent = msg;
  console.log('[EXPORT]', msg);
};

declare global {
  interface Window {
    __EXPORT_READY__?: boolean;
    __EXPORT_ERROR__?: string;
    __EXPORT_GLB_B64__?: string;
    __EXPORT_STATS__?: Record<string, unknown>;
    __SET_VIEW__?: (pos: [number, number, number], target: [number, number, number]) => void;
    __LOAD_VERIFY_GLB__?: (b64: string) => Promise<void>;
  }
}

async function run() {
  try {
    const canvas = document.getElementById('c') as HTMLCanvasElement;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(900, 900);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#232832');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = createStudioEnvironment(pmrem);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.85;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight('#f5efe6', '#3a342c', 0.95));
    const key = new THREE.DirectionalLight('#fff2df', 2.2);
    key.position.set(2.2, 3.0, 2.8);
    scene.add(key);
    const fill = new THREE.DirectionalLight('#cfe0ff', 0.9);
    fill.position.set(-2.5, 1.8, 1.8);
    scene.add(fill);
    const rim = new THREE.DirectionalLight('#ffddb8', 1.1);
    rim.position.set(0, 2.4, -2.8);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 30);
    const renderView = (pos: [number, number, number], target: [number, number, number]) => {
      camera.position.set(pos[0], pos[1], pos[2]);
      camera.lookAt(target[0], target[1], target[2]);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    window.__SET_VIEW__ = renderView;

    log('Loading original /bunty.glb...');
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('/character-model%20(1)/public/bunty.glb');
    const root = gltf.scene;
    // IMPORTANT: keep root at identity (facing -Z, feet at y=0, Rig untouched!) for kanpur-game-main!
    scene.add(root);

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const skinMaps = createMicroSkinMaps(maxAniso);

    let skinLod0: THREE.SkinnedMesh | null = null;
    const toRemove: THREE.Object3D[] = [];
    const jointNames = new Set<string>();

    root.traverse((obj) => {
      if (obj instanceof THREE.SkinnedMesh || obj instanceof THREE.Mesh) {
        const lower = obj.name.toLowerCase();
        // Remove old hoodie/jeans/cap/shoes AND old flat hair/beard completely!
        if (lower.includes('lod0_cloth') || lower.includes('lod1_cloth') || lower.includes('lod0_hair')) {
          toRemove.push(obj);
          return;
        }
        if (lower.includes('lod0_skin') && obj instanceof THREE.SkinnedMesh) {
          skinLod0 = obj;
          upgradeGltfCharacterMaterials(obj, 'skin', skinMaps, maxAniso);
        } else if (lower.includes('lod0_eyes')) {
          upgradeGltfCharacterMaterials(obj, 'eyes', skinMaps, maxAniso);
        }
        if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
          for (const b of obj.skeleton.bones) jointNames.add(b.name);
        }
      }
    });

    for (const rem of toRemove) {
      rem.parent?.remove(rem);
    }

    if (!skinLod0) throw new Error('Could not find bunty_LOD0_skin');
    const skinMesh = skinLod0 as THREE.SkinnedMesh;
    const rigNode = root.getObjectByName('Rig') ?? root;
    const headBone = root.getObjectByName('Head');
    if (!headBone) throw new Error('Could not find Head bone');

    log('Building Pushpa Raj volumetric hair & beard...');
    const grooming = buildCharacterGrooming(skinMesh, rigNode, headBone, maxAniso, true);
    log('Building emerald baroque outfit, belt, trousers, loafers & accessories...');
    const outfit = buildCharacterOutfit(skinMesh, rigNode, maxAniso, true);

    // Ensure GLTFExporter preserves clean standard materials & alphaMode
    // Strip custom vertex attribute aHairTangent (only used by runtime Kajiya-Kay shader)
    // and ensure materials don't carry unexportable onBeforeCompile shaders.
    let meshCount = 0;
    let totalTris = 0;
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.SkinnedMesh) {
        obj.visible = true;
        // Never let custom LOD0 meshes accidentally match /LOD1/i
        if (!obj.name) obj.name = 'pushpa_part_' + meshCount;
        if (obj.geometry.hasAttribute('aHairTangent')) {
          obj.geometry.deleteAttribute('aHairTangent');
        }
        const pos = obj.geometry.getAttribute('position');
        const idx = obj.geometry.getIndex();
        totalTris += idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
        meshCount++;

        // Normalize hair/beard materials so Three.js in kanpur-game-main renders rich natural color
        const mat = obj.material as THREE.Material;
        if (mat instanceof THREE.MeshPhysicalMaterial) {
          // Convert complex MeshPhysicalMaterial to crisp MeshStandardMaterial where appropriate
          // or leave sheen/clearcoat intact — GLTFExporter handles MeshStandardMaterial cleanest
          // across all Three.js versions, while keeping gold shiny & skin/silk lush!
          if (obj.name.includes('gold') || obj.name.includes('steel') || obj.name.includes('watch')) {
            mat.onBeforeCompile = () => {};
          }
          // Wait: let's keep MeshPhysicalMaterial OR ensure standard color/normal/roughness/metalness exist
          if (mat.alphaTest > 0) {
            mat.transparent = false;
            mat.depthWrite = true;
          }
        }
      }
    });

    // Double-check bounding box height & feet
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    root.traverse((obj) => {
      if ((obj instanceof THREE.Mesh || obj instanceof THREE.SkinnedMesh) && !/lod1/i.test(obj.name)) {
        box.expandByObject(obj);
      }
    });
    const sz = new THREE.Vector3();
    box.getSize(sz);

    // IMPORTANT: Also clear any old Lod1 meshes visibility flag? Keep LOD1_skin visible=false on export?
    // Wait: kanpur-game-main sets visibility per LOD after load, so onlyVisible:true MUST see LOD1_skin too!
    log(`Exporting binary GLB (meshes=${meshCount}, tris=${totalTris}, bones=${jointNames.size}, height=${sz.y.toFixed(3)}m)...`);
    const exporter = new GLTFExporter();
    const glbBuf = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        root,
        (res) => {
          if (res instanceof ArrayBuffer) resolve(res);
          else reject(new Error('Expected binary ArrayBuffer'));
        },
        reject,
        { binary: true, onlyVisible: false },
      );
    });

    // Convert ArrayBuffer to base64 safely in chunks
    const bytes = new Uint8Array(glbBuf);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const b64 = btoa(binary);

    // Render initial preview before reload verification
    renderView([0, 0.92, -2.85], [0, 0.90, 0]); // Front faces -Z!

    window.__EXPORT_GLB_B64__ = b64;
    window.__EXPORT_STATS__ = {
      rawBytes: bytes.length,
      meshCount,
      totalTris,
      boneCount: jointNames.size,
      heightMeters: Number(sz.y.toFixed(3)),
      minY: Number(box.min.y.toFixed(4)),
    };

    // Provide a helper to clear scene, reload the exported GLB via GLTFLoader, and render it!
    window.__LOAD_VERIFY_GLB__ = async (verifyB64: string) => {
      scene.remove(root);
      const binStr = atob(verifyB64);
      const u8 = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) u8[i] = binStr.charCodeAt(i);
      const blob = new Blob([u8], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const vGltf = await loader.loadAsync(url);
      URL.revokeObjectURL(url);
      const vRoot = vGltf.scene;
      vRoot.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.visible = !/lod1/i.test(o.name);
        }
      });
      scene.add(vRoot);
      renderView([0, 0.92, -2.85], [0, 0.90, 0]);
    };

    // Keep references used so TS doesn't complain
    void grooming;
    void outfit;

    window.__EXPORT_READY__ = true;
    log(`READY! GLB size=${(bytes.length / 1024 / 1024).toFixed(2)} MB`);
  } catch (err) {
    console.error('[EXPORT ERROR]', err);
    window.__EXPORT_ERROR__ = String((err as Error)?.stack || err);
    statusEl.textContent = 'ERROR: ' + window.__EXPORT_ERROR__;
  }
}

run();
