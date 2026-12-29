import * as THREE from 'three';
import { canvasTexture } from './models';
import type { SkyWeatherId, TimeOfDayId } from './pushpaAutoSystems';

export interface AtmospherePalette {
  bg: number;
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  sunColor: number;
  sunInt: number;
  sunElev: number; // radians
  sunAzim: number; // radians
  skyTint: number;
  lampGlow: boolean;
  starsOpacity: number;
}

export function getAtmospherePalette(tod: TimeOfDayId, sky: SkyWeatherId, isMobile: boolean): AtmospherePalette {
  const base: Record<TimeOfDayId, AtmospherePalette> = {
    morning: {
      bg: 0xaecad6,
      fogColor: 0xc2d5de,
      fogDensity: isMobile ? 0.0018 : 0.0014,
      hemiSky: 0xdff2ff,
      hemiGround: 0x7b6a56,
      hemiInt: 1.25,
      sunColor: 0xfff0cc,
      sunInt: 1.75,
      sunElev: 0.52,
      sunAzim: 0.9,
      skyTint: 0xeef5f8,
      lampGlow: false,
      starsOpacity: 0,
    },
    noon: {
      bg: 0x87b8d8,
      fogColor: 0xb0cde0,
      fogDensity: isMobile ? 0.0015 : 0.0011,
      hemiSky: 0xeaf6ff,
      hemiGround: 0x7a6c5a,
      hemiInt: 1.4,
      sunColor: 0xffffff,
      sunInt: 1.95,
      sunElev: 1.15,
      sunAzim: 0.4,
      skyTint: 0xf4fbff,
      lampGlow: false,
      starsOpacity: 0,
    },
    golden: {
      bg: 0xb9cfe0,
      fogColor: 0xd8cdb8,
      fogDensity: isMobile ? 0.0016 : 0.0012,
      hemiSky: 0xdff0ff,
      hemiGround: 0x766452,
      hemiInt: 1.28,
      sunColor: 0xffd394,
      sunInt: 2.1,
      sunElev: 0.42,
      sunAzim: -0.68,
      skyTint: 0xfff0d6,
      lampGlow: false,
      starsOpacity: 0,
    },
    sunset: {
      bg: 0x6c4c4f,
      fogColor: 0x8f6256,
      fogDensity: isMobile ? 0.0022 : 0.0017,
      hemiSky: 0xffa67e,
      hemiGround: 0x3b2c2a,
      hemiInt: 0.96,
      sunColor: 0xff844a,
      sunInt: 1.65,
      sunElev: 0.18,
      sunAzim: -1.1,
      skyTint: 0xffb38a,
      lampGlow: true,
      starsOpacity: 0.12,
    },
    dusk: {
      bg: 0x1f2b42,
      fogColor: 0x26344d,
      fogDensity: isMobile ? 0.0026 : 0.0021,
      hemiSky: 0x5c75a0,
      hemiGround: 0x1d222c,
      hemiInt: 0.62,
      sunColor: 0x8fa9d1,
      sunInt: 0.58,
      sunElev: 0.14,
      sunAzim: -1.4,
      skyTint: 0x455878,
      lampGlow: true,
      starsOpacity: 0.55,
    },
    night: {
      bg: 0x090e1a,
      fogColor: 0x0d1424,
      fogDensity: isMobile ? 0.0031 : 0.0025,
      hemiSky: 0x2e4369,
      hemiGround: 0x12141a,
      hemiInt: 0.4,
      sunColor: 0x7c97c7,
      sunInt: 0.34,
      sunElev: 0.65,
      sunAzim: 1.4,
      skyTint: 0x111a2e,
      lampGlow: true,
      starsOpacity: 0.92,
    },
  };

  const p = { ...base[tod] };
  if (sky === 'rain') {
    p.fogDensity = Math.max(p.fogDensity * 1.65, 0.0042);
    p.sunInt *= 0.48;
    p.hemiInt *= 0.78;
    p.starsOpacity = 0;
    p.lampGlow = true;
    if (tod !== 'night' && tod !== 'dusk') {
      p.bg = 0x455a66;
      p.fogColor = 0x4b626e;
      p.skyTint = 0x9eb2bc;
    }
  } else if (sky === 'after_rain') {
    p.fogDensity = Math.max(p.fogDensity * 1.15, 0.0024);
    p.sunInt *= 0.92;
    p.lampGlow = tod === 'sunset' || tod === 'dusk' || tod === 'night' || tod === 'golden';
  }
  return p;
}

export function hourToTimeOfDay(hour24: number): TimeOfDayId {
  const h = ((hour24 % 24) + 24) % 24;
  if (h >= 6 && h < 10.5) return 'morning';
  if (h >= 10.5 && h < 16) return 'noon';
  if (h >= 16 && h < 17.8) return 'golden';
  if (h >= 17.8 && h < 18.9) return 'sunset';
  if (h >= 18.9 && h < 20.4) return 'dusk';
  return 'night';
}

export interface AtmosphereFXHandles {
  rainGroup: THREE.Group;
  rainPoints: THREE.LineSegments;
  stars: THREE.Points;
  puddlesGroup: THREE.Group;
  puddleMat: THREE.MeshPhysicalMaterial;
  lampGlowMeshes: THREE.Mesh[];
  update: (dt: number, px: number, pz: number, py: number, sky: SkyWeatherId, tod: TimeOfDayId) => void;
}

export function buildAtmosphereFX(scene: THREE.Scene, isMobile: boolean): AtmosphereFXHandles {
  // === 1. REAL 3D CAMERA-CENTERED RAIN STREAK FIELD ===
  const dropCount = isMobile ? 420 : 900;
  const positions = new Float32Array(dropCount * 6);
  const speeds = new Float32Array(dropCount);
  const boxW = 68;
  const boxH = 34;
  for (let i = 0; i < dropCount; i++) {
    const x = (Math.random() - 0.5) * boxW;
    const y = Math.random() * boxH;
    const z = (Math.random() - 0.5) * boxW;
    speeds[i] = 24 + Math.random() * 12;
    const idx = i * 6;
    positions[idx] = x;
    positions[idx + 1] = y;
    positions[idx + 2] = z;
    positions[idx + 3] = x - 0.14;
    positions[idx + 4] = y - 1.15;
    positions[idx + 5] = z + 0.08;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbe8ff,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const rainPoints = new THREE.LineSegments(rainGeo, rainMat);
  rainPoints.frustumCulled = false;
  const rainGroup = new THREE.Group();
  rainGroup.add(rainPoints);
  rainGroup.visible = false;
  scene.add(rainGroup);

  // === 2. NIGHT SKY STARFIELD ===
  const starCount = isMobile ? 280 : 620;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42 + 0.06;
    const r = 980;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPos[i * 3 + 1] = Math.sin(phi) * r;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xeef5ff,
    size: 2.8,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  // === 3. WET-ROAD REFLECTIVE PUDDLES (active in 'after_rain' and 'rain') ===
  const puddleTex = canvasTexture(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(208,232,250,0.94)');
    grad.addColorStop(0.55, 'rgba(138,176,208,0.68)');
    grad.addColorStop(1, 'rgba(92,130,162,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0xaed0e8,
    map: puddleTex,
    transparent: true,
    opacity: 0.74,
    roughness: 0.04,
    metalness: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const puddlesGroup = new THREE.Group();
  const puddleGeo = new THREE.CircleGeometry(1, 14);
  puddleGeo.rotateX(-Math.PI / 2);

  // Spread glossy puddles cleanly along Gandhipuram, Town Hall, Cross Cut, Koyambedu, T. Nagar & Marina!
  const puddleSpots: Array<[number, number, number, number]> = [
    [-680, 32, 3.6, 5.2],
    [-684, 78, 2.8, 4.4],
    [-676, 128, 3.2, 4.8],
    [-682, 232, 3.8, 5.4],
    [-677, 322, 3.0, 4.2],
    [-681, -86, 3.4, 5.0],
    [-678, -220, 3.2, 4.6],
    [-683, -310, 3.8, 5.0],
    [-510, -358, 3.5, 5.2],
    [-260, 358, 4.2, 5.8],
    [382, 30, 3.6, 5.0],
    [378, -80, 3.2, 4.6],
    [682, -160, 3.8, 5.2],
    [678, 44, 3.5, 5.0],
    [681, 240, 3.4, 4.8],
    [982, 20, 3.5, 5.0],
    [1182, 165, 3.8, 5.6],
    [1178, 225, 3.2, 4.8],
  ];
  for (const [px, pz, sx, sz] of puddleSpots) {
    const m = new THREE.Mesh(puddleGeo, puddleMat);
    m.position.set(px, 0.045, pz);
    m.scale.set(sx, 1, sz);
    puddlesGroup.add(m);
  }
  puddlesGroup.visible = false;
  scene.add(puddlesGroup);

  const lampGlowMeshes: THREE.Mesh[] = [];

  return {
    rainGroup,
    rainPoints,
    stars,
    puddlesGroup,
    puddleMat,
    lampGlowMeshes,
    update: (dt, px, pz, py, sky, tod) => {
      // Stars follow player so they sit at infinity
      stars.position.set(px, 0, pz);
      const pal = getAtmospherePalette(tod, sky, isMobile);
      starMat.opacity = pal.starsOpacity;
      stars.visible = pal.starsOpacity > 0.02;

      // Rain particles
      const raining = sky === 'rain';
      rainGroup.visible = raining;
      if (raining) {
        rainGroup.position.set(px, py - 2, pz);
        const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < dropCount; i++) {
          const idx = i * 6;
          let y = arr[idx + 1] - speeds[i] * dt;
          if (y < -2) {
            y = boxH + Math.random() * 4;
            const nx = (Math.random() - 0.5) * boxW;
            const nz = (Math.random() - 0.5) * boxW;
            arr[idx] = nx;
            arr[idx + 2] = nz;
            arr[idx + 3] = nx - 0.14;
            arr[idx + 5] = nz + 0.08;
          }
          arr[idx + 1] = y;
          arr[idx + 4] = y - 1.15;
        }
        attr.needsUpdate = true;
      }

      // Wet-road puddles appear in both rain and after_rain
      const wet = sky === 'rain' || sky === 'after_rain';
      puddlesGroup.visible = wet;
      if (wet) {
        puddleMat.opacity = sky === 'rain' ? 0.68 : 0.48;
      }

      // Toggle streetlamp & shop bulb glow sprites at sunset/dusk/night/rain
      for (let i = 0; i < lampGlowMeshes.length; i++) {
        lampGlowMeshes[i].visible = pal.lampGlow;
      }
    },
  };
}
