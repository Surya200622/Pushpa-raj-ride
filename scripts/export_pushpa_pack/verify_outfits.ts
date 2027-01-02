import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

declare global {
  interface Window {
    __VERIFY_READY__?: boolean;
    __VERIFY_ERR__?: string;
    __RENDER_OUTFIT__?: (outfit: 'emerald' | 'maroon' | 'blue', view: 'front' | 'back') => Promise<unknown>;
  }
}

async function run() {
  try {
    const canvas = document.getElementById('c') as HTMLCanvasElement;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(512, 512);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#232934');
    scene.add(new THREE.HemisphereLight('#f5f0e8', '#3c342b', 1.1));
    const key = new THREE.DirectionalLight('#fff2df', 2.4);
    key.position.set(1.5, 2.5, -3.0);
    scene.add(key);
    const backL = new THREE.DirectionalLight('#fff2df', 2.2);
    backL.position.set(-1.5, 2.5, 3.0);
    scene.add(backL);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 20);
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('/kanpur_bunty.glb');
    const root = gltf.scene;
    // Always preview LOD0 High only (hide low-poly LOD1 skin mesh!)
    root.traverse((obj) => {
      if (/lod1/i.test(obj.name)) obj.visible = false;
    });
    scene.add(root);

    // Log ALL mesh + material names that relate to shirt
    const found: Array<Record<string, unknown>> = [];
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const m = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (/shirt|collar|sleeve|vneck/i.test(obj.name) || /pushpa_shirt/i.test(m?.name || '')) {
          found.push({ objName: obj.name, matName: m?.name, hasMap: !!m?.map, flipY: m?.map?.flipY, w: m?.map?.image?.width, h: m?.map?.image?.height });
        }
      }
    });
    console.log('[VERIFY] loaded shirt meshes:', JSON.stringify(found));

    const texCache = new Map<string, Promise<ImageBitmap>>();
    const loadBmp = (url: string) => {
      if (!texCache.has(url)) {
        texCache.set(
          url,
          fetch(url)
            .then((r) => {
              if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + url);
              return r.blob();
            })
            .then((b) => createImageBitmap(b, { imageOrientation: 'flipY' })),
        );
      }
      return texCache.get(url)!;
    };

    const OUTFITS = {
      emerald: { sheen: 0x0f8545, vedge: { c: 0xc88a22, s: 0xf5d58a, m: 0.42, r: 0.48 } },
      maroon: { sheen: 0x8f1828, vedge: { c: 0xc88a22, s: 0xf5d58a, m: 0.42, r: 0.48 } },
      blue: { sheen: 0x1a78b8, vedge: { c: 0x1f8ec2, s: 0x5ac4f2, m: 0.05, r: 0.62 } },
    } as const;

    window.__RENDER_OUTFIT__ = async (key, view) => {
      const cfg = OUTFITS[key];
      const slots = ['front', 'back', 'sleeve', 'collar'] as const;
      const loaded = await Promise.all(
        slots.map(async (s) => {
          const [map, normal, mr] = await Promise.all([
            loadBmp(`/outfits/${key}_${s}_map.webp`),
            loadBmp(`/outfits/${key}_${s}_normal.webp`),
            loadBmp(`/outfits/${key}_${s}_mr.webp`),
          ]);
          return { map, normal, mr };
        }),
      );
      const cloneTex = (oldTex: THREE.Texture, bmp: ImageBitmap) => {
        const t = oldTex.clone();
        t.image = bmp;
        t.flipY = false;
        t.needsUpdate = true;
        return t;
      };
      const byName: Record<string, (typeof loaded)[number]> = {
        pushpa_shirt_front: loaded[0],
        pushpa_shirt_back: loaded[1],
        pushpa_shirt_sleeve: loaded[2],
        pushpa_shirt_collar: loaded[3],
      };
      const byMesh: Record<string, (typeof loaded)[number]> = {
        bunty_baroque_shirt_front: loaded[0],
        bunty_baroque_shirt_back: loaded[1],
        bunty_baroque_sleeves: loaded[2],
        bunty_baroque_collar: loaded[3],
      };
      const hits: string[] = [];
      root.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh && !(obj as THREE.SkinnedMesh).isSkinnedMesh) return;
        const m = (obj as THREE.Mesh).material as THREE.MeshPhysicalMaterial;
        const set = byName[m.name] || byMesh[obj.name];
        if (set && m.map) {
          m.map = cloneTex(m.map, set.map);
          if (set.normal && m.normalMap) m.normalMap = cloneTex(m.normalMap, set.normal);
          if (set.mr && m.roughnessMap) {
            const mrTex = cloneTex(m.roughnessMap, set.mr);
            m.roughnessMap = mrTex;
            if (m.metalnessMap) m.metalnessMap = mrTex;
          }
          if (m.sheenColor) m.sheenColor.setHex(cfg.sheen);
          m.needsUpdate = true;
          hits.push(`${obj.name}/${m.name}:${set.map.width}x${set.map.height}`);
        }
        if (m.name === 'pushpa_shirt_vedge' || obj.name === 'bunty_baroque_vneck_trim') {
          m.color?.setHex(cfg.vedge.c);
          m.sheenColor?.setHex(cfg.vedge.s);
          m.metalness = cfg.vedge.m;
          m.roughness = cfg.vedge.r;
          m.needsUpdate = true;
        }
      });

      if (view === 'front') {
        camera.position.set(0, 1.32, -1.25);
        camera.lookAt(0, 1.26, 0);
      } else {
        camera.position.set(0, 1.32, 1.25);
        camera.lookAt(0, 1.26, 0);
      }
      renderer.render(scene, camera);
      return { hits, found };
    };

    window.__VERIFY_READY__ = true;
  } catch (e) {
    window.__VERIFY_ERR__ = String((e as Error)?.stack || e);
  }
}

run();
