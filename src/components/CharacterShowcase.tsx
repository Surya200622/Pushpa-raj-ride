import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Check, Play, RotateCw, X } from 'lucide-react';
import { applyOutfitToObject, buildHeroStanding, onOutfitTexturesReady } from '../game/hero';
import { HERO_OUTFITS, type OutfitId } from '../game/types';

interface CharacterShowcaseProps {
  open: boolean;
  outfit: OutfitId;
  onSelectOutfit: (id: OutfitId) => void;
  onClose: () => void;
  onStartRide?: () => void;
}

type ViewAngle = 'front' | 'quarter' | 'back';

const ANGLE_YAW: Record<ViewAngle, number> = {
  front: 0,
  quarter: 0.58,
  back: Math.PI,
};

function makePedestalShadowTex(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(S / 2, S / 2, 12, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.58)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export const CharacterShowcase: React.FC<CharacterShowcaseProps> = ({
  open,
  outfit,
  onSelectOutfit,
  onClose,
  onStartRide,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [viewAngle, setViewAngle] = useState<ViewAngle>('quarter');
  const [autoSpin, setAutoSpin] = useState(true);
  const [portraitFailed, setPortraitFailed] = useState<Record<string, boolean>>({});

  // Refs for imperative Three.js scene control without re-mounting WebGL on outfit change
  const sceneStateRef = useRef<{
    yaw: number;
    targetYaw: number;
    autoSpin: boolean;
    dragging: boolean;
    lastX: number;
    hero: THREE.Group | null;
    requestRender: () => void;
  }>({
    yaw: ANGLE_YAW.quarter,
    targetYaw: ANGLE_YAW.quarter,
    autoSpin: true,
    dragging: false,
    lastX: 0,
    hero: null,
    requestRender: () => {},
  });

  useEffect(() => {
    sceneStateRef.current.autoSpin = autoSpin;
    sceneStateRef.current.requestRender();
  }, [autoSpin]);

  // Mount isolated Three.js studio turntable scene
  useEffect(() => {
    if (!open) return;
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x0b120f, 1);

    // Detect software WebGL to keep frame pacing smooth everywhere
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const glStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftware = /swiftshader|llvmpipe|software/i.test(glStr);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftware ? 1 : 2));

    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0b120f, 5.5, 11.5);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 1.08, 3.25);
    camera.lookAt(0, 0.9, 0);

    // Warm golden studio key + cool forest rim + crisp hemisphere bounce
    const hemi = new THREE.HemisphereLight(0xf6efe0, 0x1a2822, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 2.15);
    key.position.set(2.4, 3.6, 3.2);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xaecbe2, 0.72);
    fill.position.set(-2.6, 1.8, 1.8);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xe8c166, 1.15);
    rim.position.set(-1.6, 2.8, -2.8);
    scene.add(rim);

    // Sleek circular studio turntable plinth
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x151e1a,
      roughness: 0.42,
      metalness: 0.25,
    });
    const plinthRimMat = new THREE.MeshStandardMaterial({
      color: 0xd9a843,
      roughness: 0.28,
      metalness: 0.88,
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.11, 48), plinthMat);
    plinth.position.y = -0.055;
    scene.add(plinth);
    const plinthRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.012, 10, 64), plinthRimMat);
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.002;
    scene.add(plinthRing);
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.58, 48),
      new THREE.MeshBasicMaterial({ color: 0x17835a, side: THREE.DoubleSide }),
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.003;
    scene.add(innerRing);

    const floorGeo = new THREE.PlaneGeometry(14, 14);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b120f,
      roughness: 0.88,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.11;
    scene.add(floor);

    const shadowTex = makePedestalShadowTex();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    scene.add(shadowPlane);

    // Subtle dark-emerald backdrop vignette cylinder glow behind Pushpa Raj
    const hero = buildHeroStanding(outfit);
    hero.rotation.y = sceneStateRef.current.yaw;
    scene.add(hero);
    sceneStateRef.current.hero = hero;

    // Fit camera cleanly to container aspect ratio (works on both desktop & compact mobile landscape)
    const resize = () => {
      const w = Math.max(120, container.clientWidth);
      const h = Math.max(120, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const dist = camera.aspect < 0.85 ? 3.95 : camera.aspect > 1.35 ? 3.05 : 3.28;
      camera.position.set(0, 1.04, dist);
      camera.lookAt(0, 0.9, 0);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Drag-to-rotate controls
    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      sceneStateRef.current.dragging = true;
      sceneStateRef.current.lastX = e.clientX;
      sceneStateRef.current.autoSpin = false;
      setAutoSpin(false);
      dom.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!sceneStateRef.current.dragging) return;
      const dx = e.clientX - sceneStateRef.current.lastX;
      sceneStateRef.current.lastX = e.clientX;
      sceneStateRef.current.yaw += dx * 0.012;
      sceneStateRef.current.targetYaw = sceneStateRef.current.yaw;
    };
    const onPointerUp = (e: PointerEvent) => {
      sceneStateRef.current.dragging = false;
      try {
        dom.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
    };
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let raf = 0;
    let alive = true;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      const st = sceneStateRef.current;
      if (st.autoSpin && !st.dragging) {
        st.yaw += dt * (isSoftware ? 0.35 : 0.45);
        st.targetYaw = st.yaw;
      } else if (!st.dragging) {
        const diff = Math.atan2(Math.sin(st.targetYaw - st.yaw), Math.cos(st.targetYaw - st.yaw));
        st.yaw += diff * (1 - Math.exp(-dt * 9));
      }

      if (st.hero) {
        st.hero.rotation.y = st.yaw;
        // Subtle living breath on chest & funky back hair sway
        const torso = st.hero.getObjectByName('riderTorso');
        if (torso) torso.position.y = 0.855 + Math.sin(now * 0.0022) * 0.004;
        const tail = st.hero.getObjectByName('heroHairTail');
        if (tail) tail.rotation.x = -0.02 - Math.sin(now * 0.0028) * 0.025;
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };

    sceneStateRef.current.requestRender = () => {
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      sceneStateRef.current.hero = null;
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && m !== plinthMat && m !== plinthRimMat && m !== floorMat) {
              // Keep shared cached outfit CanvasTextures alive across reopens
              m.dispose();
            }
          }
        }
      });
      plinthMat.dispose();
      plinthRimMat.dispose();
      floorMat.dispose();
      shadowTex.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Dynamically apply outfit changes & re-render immediately once uploaded shirt photos load
  useEffect(() => {
    if (!open) return;
    if (sceneStateRef.current.hero) {
      applyOutfitToObject(sceneStateRef.current.hero, outfit);
      sceneStateRef.current.requestRender();
    }
    const off = onOutfitTexturesReady(outfit, () => {
      if (sceneStateRef.current.hero) {
        applyOutfitToObject(sceneStateRef.current.hero, outfit);
        sceneStateRef.current.requestRender();
      }
    });
    return off;
  }, [open, outfit]);

  if (!open) return null;

  const activeDef = HERO_OUTFITS.find((o) => o.id === outfit) ?? HERO_OUTFITS[0];

  const snapView = (v: ViewAngle) => {
    setViewAngle(v);
    setAutoSpin(false);
    sceneStateRef.current.autoSpin = false;
    sceneStateRef.current.targetYaw = ANGLE_YAW[v];
    sceneStateRef.current.requestRender();
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-[#050807]/85"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-5xl h-[94%] max-h-[680px] flex flex-row overflow-hidden bg-[#101714] border border-white/14 text-[#f5f1e6] rounded-xl shadow-2xl">
        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close character menu"
          className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#19241f] border border-white/14 flex items-center justify-center hover:bg-[#24332c] hover:border-[#d9a843]/55 transition-colors"
        >
          <X className="w-4 h-4 text-[#f5f1e6]" />
        </button>

        {/* LEFT: Interactive 3D Pushpa Raj turntable showcase (always visible in landscape!) */}
        <div className="relative w-[44%] sm:w-[46%] lg:w-[48%] h-full bg-[#0b120f] border-r border-white/10 shrink-0">
          <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Top overlay label */}
          <div className="pointer-events-none absolute top-3.5 left-4 right-4 flex items-start justify-between">
            <div>
              <span className="block font-cond text-[11px] tracking-[0.18em] text-[#e8c166] uppercase">
                Pushpa Raj · 3D Wardrobe
              </span>
              <span className="block font-display text-2xl tracking-wide leading-tight text-[#f5f1e6]">
                {activeDef.name}
              </span>
            </div>
          </div>

          {/* Bottom view controls */}
          <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-[#101714]/92 border border-white/12 rounded-lg p-1">
              {([
                ['front', 'Front'],
                ['quarter', '3/4'],
                ['back', 'Back'],
              ] as const).map(([v, label]) => (
                <button
                  key={v}
                  onClick={() => snapView(v)}
                  className={`px-2.5 py-1 rounded font-cond text-xs tracking-wider uppercase transition-colors ${
                    !autoSpin && viewAngle === v
                      ? 'bg-[#d9a843] text-[#0a0f0d] font-bold'
                      : 'text-[#c5cdc6] hover:text-[#f5f1e6] hover:bg-white/8'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setAutoSpin((s) => !s)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-cond text-xs tracking-wider uppercase transition-colors ${
                autoSpin
                  ? 'bg-[#126b49] border-[#5cd09d]/40 text-[#f5f1e6]'
                  : 'bg-[#101714]/92 border-white/12 text-[#c5cdc6] hover:text-[#f5f1e6]'
              }`}
            >
              <RotateCw className={`w-3.5 h-3.5 ${autoSpin ? 'animate-spin' : ''}`} style={autoSpin ? { animationDuration: '6s' } : undefined} />
              <span>Spin</span>
            </button>
          </div>
          <p className="pointer-events-none absolute bottom-11 left-0 right-0 text-center font-cond text-[10px] sm:text-[11px] tracking-widest text-[#9aa59d]/85 uppercase px-2">
            Drag to rotate · See back print
          </p>
        </div>

        {/* RIGHT: Outfit Selection Panel (works smoothly in compact mobile landscape too!) */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto p-3.5 sm:p-5 lg:p-6">
          <div className="pr-9 mb-2.5 sm:mb-4">
            <p className="font-cond text-[11px] sm:text-xs tracking-[0.18em] text-[#e8c166] uppercase">
              All Outfits · Free &amp; Unlocked
            </p>
            <h2 className="font-display text-2xl sm:text-3xl tracking-wide leading-tight">
              Choose Pushpa Raj Look
            </h2>
            <p className="text-xs sm:text-sm text-[#9aa59d] mt-1 leading-snug">
              {activeDef.desc}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 flex-1 min-h-0">
            {HERO_OUTFITS.map((item) => {
              const selected = item.id === outfit;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectOutfit(item.id)}
                  className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-colors ${
                    selected
                      ? 'bg-[#172620] border-[#d9a843]'
                      : 'bg-[#151e1a] border-white/10 hover:bg-[#1c2823] hover:border-white/25'
                  }`}
                >
                  <div className="relative h-24 sm:h-32 lg:h-36 w-full overflow-hidden bg-[#0b120f]">
                    {!portraitFailed[item.id] ? (
                      <img
                        src={item.portraitUrl}
                        alt={`${item.name} outfit`}
                        referrerPolicy="no-referrer"
                        onError={() => setPortraitFailed((p) => ({ ...p, [item.id]: true }))}
                        className="w-full h-full object-cover object-[58%_20%] group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div
                        className="w-full h-full"
                        style={{
                          background: `linear-gradient(135deg, ${item.swatches[0]}, ${item.swatches[1]})`,
                        }}
                      />
                    )}
                    <div
                      className="absolute inset-x-0 bottom-0 h-10 pointer-events-none"
                      style={{
                        background: 'linear-gradient(0deg, rgba(16,23,20,0.92) 0%, rgba(16,23,20,0) 100%)',
                      }}
                    />
                    {selected && (
                      <span className="absolute top-2 left-2 w-6 h-6 rounded-full bg-[#d9a843] text-[#0a0f0d] flex items-center justify-center shadow">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  <div className="p-2 sm:p-3 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-cond text-sm sm:text-lg font-bold tracking-wide text-[#f5f1e6] leading-tight truncate">
                        {item.name}
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        {item.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="w-2.5 h-2.5 rounded-full border border-white/30"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-cond tracking-wider">
                      <span className="text-[#9aa59d] truncate">{item.subtitle}</span>
                      <span className={selected ? 'text-[#e8c166] font-bold shrink-0' : 'text-[#5cd09d] shrink-0'}>
                        {selected ? 'EQUIPPED' : 'FREE'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-3 sm:mt-4 flex items-center gap-2.5">
            {onStartRide && (
              <button
                onClick={onStartRide}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 sm:py-3 rounded-lg bg-[#be242c] hover:bg-[#d42f36] text-[#f5f1e6] font-cond text-base sm:text-xl font-bold tracking-wider transition-colors"
              >
                <Play className="w-4 h-4 fill-current" /> RIDE IN THIS LOOK
              </button>
            )}
            <button
              onClick={onClose}
              className={`py-2.5 sm:py-3 px-5 rounded-lg border font-cond text-base sm:text-lg tracking-wider transition-colors ${
                onStartRide
                  ? 'bg-[#16201b] hover:bg-[#223029] border-white/12 text-[#f5f1e6]'
                  : 'flex-1 bg-[#be242c] hover:bg-[#d42f36] border-white/15 text-[#f5f1e6] font-bold'
              }`}
            >
              DONE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
