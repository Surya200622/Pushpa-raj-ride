import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Bike, Check, Lock, Play, RotateCw, X } from 'lucide-react';
import { buildBike, onPushpaAutoReady, onPushpaPajeroReady } from '../game/models';
import { createSkyEnvMap, drawRealisticSkyDome } from '../game/realism';
import { getTexturePack } from '../game/textures';
import { countWins, requiredWinsForBike } from '../game/progress';
import {
  BIKE_SPECS,
  formatVehicleCc,
  PAINT_OPTIONS,
  UPGRADE_COSTS,
  UPGRADE_SPECS,
  type BikeCC,
  type GameOptions,
  type UpgradeKey,
} from '../game/types';

interface GarageShowcaseProps {
  open: boolean;
  opts: GameOptions;
  onUpdateOpts: (patch: Partial<GameOptions>) => void;
  onClose: () => void;
  onStartRide?: () => void;
}

type ViewAngle = 'front' | 'quarter' | 'back';

const ANGLE_YAW: Record<ViewAngle, number> = {
  front: Math.PI,
  quarter: Math.PI + 0.65,
  back: 0,
};

function makePedestalShadowTex(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(S / 2, S / 2, 16, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.24)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}

function applyPaintToVehicle(root: THREE.Object3D, colorHex: number): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mat = o.material;
    if (mat instanceof THREE.MeshPhysicalMaterial && mat.name === 'enamel') {
      mat.color.setHex(colorHex || mat.userData.factory);
    }
  });
}

export const GarageShowcase: React.FC<GarageShowcaseProps> = ({
  open,
  opts,
  onUpdateOpts,
  onClose,
  onStartRide,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [viewAngle, setViewAngle] = useState<ViewAngle>('quarter');
  const [autoSpin, setAutoSpin] = useState(true);

  const sceneStateRef = useRef<{
    yaw: number;
    targetYaw: number;
    autoSpin: boolean;
    dragging: boolean;
    lastX: number;
    stage: THREE.Group | null;
    vehicle: THREE.Group | null;
    camera: THREE.PerspectiveCamera | null;
    requestRender: () => void;
    rebuildVehicle: (cc: BikeCC, paint: number) => void;
  }>({
    yaw: ANGLE_YAW.quarter,
    targetYaw: ANGLE_YAW.quarter,
    autoSpin: true,
    dragging: false,
    lastX: 0,
    stage: null,
    vehicle: null,
    camera: null,
    requestRender: () => {},
    rebuildVehicle: () => {},
  });

  useEffect(() => {
    sceneStateRef.current.autoSpin = autoSpin;
    sceneStateRef.current.requestRender();
  }, [autoSpin]);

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
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x0b120f, 1);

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
    scene.fog = new THREE.FogExp2(0x101815, 0.068);

    // Golden-hour showroom PMREM reflections for metallic paint, chrome exhaust & glass windshields
    const envTex = createSkyEnvMap(renderer, 'studio');
    scene.environment = envTex;
    scene.environmentIntensity = 1.15;

    // Atmospheric emerald-dusk backdrop dome instead of flat solid void
    const domeCanvas = document.createElement('canvas');
    domeCanvas.width = 512;
    domeCanvas.height = 256;
    const domeCtx = domeCanvas.getContext('2d')!;
    drawRealisticSkyDome(domeCtx, 512, 256, 'studio', { sunX: 0.62, sunY: 0.56, ridges: true });
    const domeTex = new THREE.CanvasTexture(domeCanvas);
    domeTex.colorSpace = THREE.SRGBColorSpace;
    const backdropDome = new THREE.Mesh(
      new THREE.SphereGeometry(22, 24, 14),
      new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    scene.add(backdropDome);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 45);
    sceneStateRef.current.camera = camera;

    const hemi = new THREE.HemisphereLight(0xf6ecd8, 0x182620, 1.05);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffebc4, 2.55);
    key.position.set(3.2, 4.4, 3.8);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x9ec6e2, 0.92);
    fill.position.set(-3.2, 2.4, 2.2);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xf0c25e, 1.65);
    rim.position.set(-1.8, 3.2, -3.6);
    scene.add(rim);

    // Textured brushed-stone garage turntable plinth (reusing shared procedural normal map — never dispose!)
    const pack = getTexturePack();
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1a2420,
      normalMap: pack.sidewalkNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.38,
      metalness: 0.32,
      envMapIntensity: 1.25,
    });
    const plinthRimMat = new THREE.MeshStandardMaterial({
      color: 0xe0b24d,
      roughness: 0.22,
      metalness: 0.92,
      envMapIntensity: 1.4,
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.54, 0.12, 56), plinthMat);
    plinth.position.y = -0.06;
    scene.add(plinth);
    const plinthRing = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.015, 10, 64), plinthRimMat);
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.002;
    scene.add(plinthRing);
    const innerRingMat = new THREE.MeshBasicMaterial({ color: 0x1f9c6b, side: THREE.DoubleSide });
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.15, 56), innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.003;
    scene.add(innerRing);

    const floorGeo = new THREE.PlaneGeometry(24, 24);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x141d19,
      normalMap: pack.asphaltNormal,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughnessMap: pack.asphaltRoughness,
      roughness: 0.52,
      metalness: 0.18,
      envMapIntensity: 1.1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.12;
    scene.add(floor);

    const shadowTex = makePedestalShadowTex();
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.85 });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    shadowPlane.scale.set(2.3, 2.3, 1);
    scene.add(shadowPlane);

    const stage = new THREE.Group();
    stage.rotation.y = sceneStateRef.current.yaw;
    scene.add(stage);
    sceneStateRef.current.stage = stage;

    const updateCamFraming = (cc: BikeCC) => {
      const w = Math.max(120, container.clientWidth);
      const h = Math.max(120, container.clientHeight);
      camera.aspect = w / h;
      const isAuto = cc === 'auto';
      const isPajero = cc === 'pajero';
      const baseDist = isPajero ? 5.65 : isAuto ? 4.35 : 3.55;
      const dist = camera.aspect < 0.85 ? baseDist * 1.2 : camera.aspect > 1.35 ? baseDist * 0.94 : baseDist;
      camera.position.set(0, isPajero ? 1.52 : isAuto ? 1.32 : 1.05, dist);
      camera.lookAt(0, isPajero ? 0.88 : isAuto ? 0.72 : 0.56, 0);
      camera.updateProjectionMatrix();
    };

    const rebuildVehicle = (cc: BikeCC, paint: number) => {
      if (sceneStateRef.current.vehicle) {
        stage.remove(sceneStateRef.current.vehicle);
        sceneStateRef.current.vehicle = null;
      }
      const v = buildBike(cc, false);
      // Center vehicle visually on turntable
      if (cc !== 'auto' && cc !== 'pajero') {
        applyPaintToVehicle(v, paint);
      }
      if (cc === 'pajero') shadowPlane.scale.set(2.9, 4.4, 1);
      else if (cc === 'auto') shadowPlane.scale.set(2.3, 3.0, 1);
      else shadowPlane.scale.set(1.5, 2.6, 1);
      v.rotation.y = 0;
      stage.add(v);
      sceneStateRef.current.vehicle = v;
      updateCamFraming(cc);
      renderer.render(scene, camera);
    };

    sceneStateRef.current.rebuildVehicle = rebuildVehicle;
    rebuildVehicle(opts.bike, opts.paint);

    const resize = () => {
      const w = Math.max(120, container.clientWidth);
      const h = Math.max(120, container.clientHeight);
      renderer.setSize(w, h, false);
      updateCamFraming(opts.bike);
      renderer.render(scene, camera);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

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

      if (st.stage) {
        st.stage.rotation.y = st.yaw;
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
      sceneStateRef.current.stage = null;
      sceneStateRef.current.vehicle = null;
      sceneStateRef.current.camera = null;
      plinth.geometry.dispose();
      plinthRing.geometry.dispose();
      innerRing.geometry.dispose();
      innerRingMat.dispose();
      floorGeo.dispose();
      shadowPlane.geometry.dispose();
      shadowMat.dispose();
      backdropDome.geometry.dispose();
      (backdropDome.material as THREE.Material).dispose();
      domeTex.dispose();
      plinthMat.dispose();
      plinthRimMat.dispose();
      floorMat.dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Rebuild 3D model when selected vehicle or paint changes, and re-render when GLB loads
  useEffect(() => {
    if (!open) return;
    sceneStateRef.current.rebuildVehicle(opts.bike, opts.paint);
    const offAuto = onPushpaAutoReady(() => {
      if (opts.bike === 'auto') {
        sceneStateRef.current.rebuildVehicle('auto', opts.paint);
      }
    });
    const offPajero = onPushpaPajeroReady(() => {
      if (opts.bike === 'pajero') {
        sceneStateRef.current.rebuildVehicle('pajero', opts.paint);
      }
    });
    return () => {
      offAuto();
      offPajero();
    };
  }, [open, opts.bike, opts.paint]);

  if (!open) return null;

  const wins = countWins(opts);
  const activeSpec = BIKE_SPECS.find((b) => b.cc === opts.bike) ?? BIKE_SPECS[0];

  const snapView = (v: ViewAngle) => {
    setViewAngle(v);
    setAutoSpin(false);
    sceneStateRef.current.autoSpin = false;
    sceneStateRef.current.targetYaw = ANGLE_YAW[v];
    sceneStateRef.current.requestRender();
  };

  const buyOrEquipPaint = (hex: number, cost: number) => {
    const owned = opts.owned.includes(hex);
    if (!owned) {
      if (opts.cash < cost) return;
      onUpdateOpts({
        cash: opts.cash - cost,
        owned: [...opts.owned, hex],
        paint: hex,
      });
    } else {
      onUpdateOpts({ paint: hex });
    }
  };

  const buyUpgrade = (key: UpgradeKey) => {
    const cur = opts.upgrades[key];
    if (cur >= 3) return;
    const cost = UPGRADE_COSTS[cur + 1];
    if (opts.cash < cost) return;
    onUpdateOpts({
      cash: opts.cash - cost,
      upgrades: { ...opts.upgrades, [key]: cur + 1 },
    });
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-[#050807]/85"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-5xl h-[94dvh] max-h-[720px] flex flex-col md:flex-row overflow-hidden bg-[#101714] border border-white/14 text-[#f5f1e6] rounded-xl shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close garage"
          className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-20 w-9 h-9 rounded-full bg-[#19241f] border border-white/14 flex items-center justify-center hover:bg-[#24332c] hover:border-[#d9a843]/55 transition-colors"
        >
          <X className="w-4 h-4 text-[#f5f1e6]" />
        </button>

        {/* LEFT / TOP: Interactive 3D Garage Turntable */}
        <div className="relative w-full md:w-[46%] lg:w-[48%] h-[38%] min-h-[190px] md:h-full bg-[#0b120f] border-b md:border-b-0 md:border-r border-white/10 shrink-0">
          <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

          <div className="pointer-events-none absolute top-3 left-3.5 right-12">
            <span className="block font-cond text-[10px] sm:text-[11px] tracking-[0.18em] text-[#e8c166] uppercase">
              Pushpa Raj · 3D Garage
            </span>
            <span className="block font-display text-xl sm:text-2xl tracking-wide leading-tight text-[#f5f1e6]">
              {activeSpec.name}
            </span>
            <span className="hidden sm:block text-xs text-[#9aa59d] mt-0.5">{activeSpec.info}</span>
          </div>

          <div className="absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2">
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
              <RotateCw
                className={`w-3.5 h-3.5 ${autoSpin ? 'animate-spin' : ''}`}
                style={autoSpin ? { animationDuration: '6s' } : undefined}
              />
              <span>Spin</span>
            </button>
          </div>
          <p className="hidden md:block pointer-events-none absolute bottom-11 left-0 right-0 text-center font-cond text-[10px] sm:text-[11px] tracking-widest text-[#9aa59d]/85 uppercase px-2">
            Drag to rotate · Inspect 360°
          </p>
        </div>

        {/* RIGHT / BOTTOM: Vehicle Selector, Paint Shop & Performance Upgrades */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-y-auto touch-scroll p-3.5 sm:p-5 lg:p-6">
          <div className="pr-9 mb-2.5 sm:mb-3 flex items-baseline justify-between gap-2">
            <div>
              <p className="font-cond text-[11px] sm:text-xs tracking-[0.18em] text-[#e8c166] uppercase">
                Coimbatore Garage · {(opts.totalMeters / 1000).toFixed(2)} km
              </p>
              <h2 className="font-display text-2xl sm:text-3xl tracking-wide leading-tight">
                Pick Your Ride
              </h2>
            </div>
            <span className="font-cond text-sm sm:text-base text-[#5cd09d] tabular-nums shrink-0">
              ₹{Math.abs(opts.cash)} {opts.cash < 0 ? 'owed' : 'cash'}
            </span>
          </div>

          {/* Vehicle List */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3.5">
            {BIKE_SPECS.map((b) => {
              const req = requiredWinsForBike(b.cc);
              const locked = wins < req;
              const active = opts.bike === b.cc;
              return (
                <button
                  key={String(b.cc)}
                  disabled={locked}
                  onClick={() => onUpdateOpts({ bike: b.cc })}
                  className={`w-full text-left p-2.5 sm:p-3 rounded-xl border flex items-center justify-between gap-2.5 transition-colors ${
                    active
                      ? 'bg-[#172620] border-[#d9a843]'
                      : locked
                      ? 'bg-[#0b110e]/70 border-white/6 opacity-55 cursor-not-allowed'
                      : 'bg-[#16201b] border-white/10 hover:bg-[#1f2e27] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#d9a843] text-[#0a0f0d]' : 'bg-[#0b110e] text-[#d9a843]'
                      }`}
                    >
                      {locked ? <Lock className="w-4 h-4" /> : active ? <Check className="w-4 h-4 stroke-[3]" /> : <Bike className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="font-cond text-base sm:text-lg font-bold text-[#f5f1e6] leading-tight truncate">
                        {b.name}
                      </div>
                      <div className="text-[11px] text-[#9aa59d] leading-snug truncate">
                        {locked ? `Win ${req} mission${req > 1 ? 's' : ''} (${wins}/${req})` : b.info}
                      </div>
                    </div>
                  </div>
                  <span className="font-cond text-sm sm:text-base font-bold text-[#e8c166] shrink-0 tabular-nums">
                    {formatVehicleCc(b.cc)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Paint Shop */}
          <div className="border-t border-white/10 pt-2.5 mb-3">
            <div className="flex items-center justify-between text-xs font-cond tracking-wider text-[#b9c2ba] uppercase mb-2">
              <span>Paint shop</span>
              {(opts.bike === 'auto' || opts.bike === 'pajero') && (
                <span className="text-[#e8c166]">Pushpa 2 Custom Atlas</span>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {PAINT_OPTIONS.map((p) => {
                const owned = opts.owned.includes(p.hex);
                const active = opts.paint === p.hex;
                const isCustomLivery = opts.bike === 'auto' || opts.bike === 'pajero';
                const disabled = isCustomLivery || (!owned && p.cost > opts.cash);
                return (
                  <button
                    key={p.name}
                    disabled={disabled}
                    onClick={() => buyOrEquipPaint(p.hex, p.cost)}
                    className={`p-1.5 sm:p-2 rounded-lg border text-center transition-colors ${
                      active && !isCustomLivery
                        ? 'border-[#d9a843] bg-[#172620]'
                        : disabled
                        ? 'border-white/6 opacity-40 cursor-not-allowed'
                        : 'border-white/10 bg-[#16201b] hover:bg-[#1f2e27]'
                    }`}
                  >
                    <span className="block w-full h-4 rounded mb-1" style={{ background: p.swatch }} />
                    <span className="block font-cond text-[11px] sm:text-xs leading-tight text-[#f5f1e6] truncate">
                      {p.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Performance Upgrades */}
          <div className="border-t border-white/10 pt-2.5 mb-3">
            <div className="text-xs font-cond tracking-wider text-[#b9c2ba] uppercase mb-2">
              Performance upgrades
            </div>
            <div className="grid grid-cols-3 gap-2">
              {UPGRADE_SPECS.map((u) => {
                const lvl = opts.upgrades[u.key];
                const maxed = lvl >= 3;
                const cost = maxed ? 0 : UPGRADE_COSTS[lvl + 1];
                const canBuy = !maxed && opts.cash >= cost;
                return (
                  <div
                    key={u.key}
                    className="p-2 rounded-lg bg-[#16201b] border border-white/10 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-cond text-sm leading-tight text-[#f5f1e6] truncate">{u.name}</span>
                      <span className="font-cond text-xs text-[#e8c166] tabular-nums">{lvl}/3</span>
                    </div>
                    <div className="flex gap-1">
                      {[1, 2, 3].map((pip) => (
                        <span
                          key={pip}
                          className={`h-1 flex-1 rounded ${pip <= lvl ? 'bg-[#d9a843]' : 'bg-white/10'}`}
                        />
                      ))}
                    </div>
                    <button
                      disabled={!canBuy}
                      onClick={() => buyUpgrade(u.key)}
                      className={`mt-1 w-full py-1 rounded font-cond text-xs tracking-wider transition-colors tabular-nums ${
                        maxed
                          ? 'bg-[#126b49]/35 text-[#5cd09d] border border-[#5cd09d]/30 cursor-default'
                          : canBuy
                          ? 'bg-[#be242c] text-[#f5f1e6] hover:bg-[#d42f36]'
                          : 'bg-[#0b110e] text-[#8a968e] cursor-not-allowed'
                      }`}
                    >
                      {maxed ? 'MAXED' : `₹${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-auto pt-1 flex items-center gap-2.5">
            {onStartRide && (
              <button
                onClick={onStartRide}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 sm:py-3 rounded-lg bg-[#be242c] hover:bg-[#d42f36] text-[#f5f1e6] font-cond text-base sm:text-xl font-bold tracking-wider transition-colors"
              >
                <Play className="w-4 h-4 fill-current" /> RIDE THIS VEHICLE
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
