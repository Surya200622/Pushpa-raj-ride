import * as THREE from 'three';
import { canvasTexture, sharedMats } from './models';
import { roadCenter, roadElevation, roadWidth } from './sim';
import { getTexturePack } from './textures';
import type { SimState, WeatherMode } from './types';

function makeMountainSkyTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 512, (g, w, h) => {
    // Lush warm peach-pink-amber Indian dusk sunset sky (inspired by golden evening city streets)
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3a4664');
    grad.addColorStop(0.28, '#7d6272');
    grad.addColorStop(0.54, '#c77f6e');
    grad.addColorStop(0.76, '#ec9c69');
    grad.addColorStop(1, '#ffd08f');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Warm dusky amber glow low on the horizon
    const sun = g.createRadialGradient(w * 0.48, h * 0.72, 12, w * 0.48, h * 0.72, 260);
    sun.addColorStop(0, 'rgba(255,224,158,0.92)');
    sun.addColorStop(0.32, 'rgba(242,148,96,0.52)');
    sun.addColorStop(1, 'rgba(218,116,88,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, w, h);

    // Layered Western Ghats / Nilgiri / Marudamalai hill silhouettes!
    const drawRidge = (color: string, baseY: number, amp: number, freq: number, shift: number) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) {
        const u = x / w;
        const y =
          baseY -
          Math.abs(Math.sin(u * Math.PI * freq + shift)) * amp -
          Math.sin(u * Math.PI * freq * 2.3 + shift * 1.4) * amp * 0.28;
        g.lineTo(x, y);
      }
      g.lineTo(w, h);
      g.closePath();
      g.fill();
    };
    drawRidge('rgba(84,112,126,0.42)', h * 0.72, 68, 2.8, 0.4);
    drawRidge('rgba(58,92,98,0.62)', h * 0.79, 54, 3.6, 1.3);

    // Iconic Marudhamalai Murugan Hill Temple silhouette perched on left-center ridge
    const tx = w * 0.34;
    const ty = h * 0.675;
    // White-gold softly backlit halo behind the hill temple
    const templeHalo = g.createRadialGradient(tx, ty - 28, 6, tx, ty - 28, 78);
    templeHalo.addColorStop(0, 'rgba(255,232,168,0.48)');
    templeHalo.addColorStop(1, 'rgba(255,232,168,0)');
    g.fillStyle = templeHalo;
    g.fillRect(tx - 80, ty - 108, 160, 120);

    // Outer mandapam compound wall
    g.fillStyle = 'rgba(28,48,48,0.92)';
    g.fillRect(tx - 44, ty - 10, 88, 36);
    // Warm cream Dravidian stepped Rajagopuram tiers
    g.fillStyle = 'rgba(232,216,184,0.88)';
    for (let tier = 0; tier < 5; tier++) {
      const tw = 34 - tier * 5.2;
      const th = 9;
      g.fillRect(tx - tw / 2, ty - 19 - tier * 8.5, tw, th);
      g.fillStyle = tier % 2 === 0 ? 'rgba(62,74,72,0.52)' : 'rgba(232,216,184,0.9)';
    }
    // Rounded barrel crown & golden kalasam finials
    g.fillStyle = 'rgba(248,224,146,0.95)';
    g.fillRect(tx - 7, ty - 60, 14, 5);
    for (const kx of [-5, 0, 5]) {
      g.beginPath();
      g.arc(tx + kx, ty - 62, 1.8, 0, Math.PI * 2);
      g.fill();
    }
    // Winding temple steps glowing gently down the slope
    g.strokeStyle = 'rgba(255,222,150,0.42)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(tx + 8, ty - 4);
    g.quadraticCurveTo(tx + 36, ty + 18, tx + 22, ty + 46);
    g.quadraticCurveTo(tx + 14, ty + 62, tx + 48, ty + 84);
    g.stroke();

    // Foreground low ridge framing the base of the temple
    drawRidge('rgba(38,68,66,0.82)', h * 0.87, 34, 4.4, 2.1);

    // Subtle soft evening clouds
    g.fillStyle = 'rgba(255,244,224,0.22)';
    for (const [cx, cy, rw, rh] of [
      [w * 0.16, h * 0.25, 92, 18],
      [w * 0.56, h * 0.19, 128, 22],
      [w * 0.82, h * 0.31, 86, 16],
    ]) {
      g.beginPath();
      g.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function makeMorningSkyTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 512, (g, w, h) => {
    // Crisp bright Coimbatore morning sky with soft sunlit haze
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3a86d4');
    grad.addColorStop(0.32, '#6fb2ea');
    grad.addColorStop(0.62, '#aed8f6');
    grad.addColorStop(0.84, '#dff0fb');
    grad.addColorStop(1, '#fff6df');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Warm bright morning sun glow on upper-right horizon
    const sun = g.createRadialGradient(w * 0.66, h * 0.44, 14, w * 0.66, h * 0.44, 210);
    sun.addColorStop(0, 'rgba(255,253,238,0.98)');
    sun.addColorStop(0.28, 'rgba(255,236,184,0.62)');
    sun.addColorStop(1, 'rgba(255,236,184,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, w, h);

    // Light wispy morning clouds
    g.fillStyle = 'rgba(255,255,255,0.52)';
    for (const [cx, cy, rw, rh] of [
      [w * 0.18, h * 0.24, 110, 20],
      [w * 0.46, h * 0.18, 138, 22],
      [w * 0.84, h * 0.28, 92, 16],
    ]) {
      g.beginPath();
      g.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Soft blue-green Western Ghats silhouettes
    const drawRidge = (color: string, baseY: number, amp: number, freq: number, shift: number) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) {
        const u = x / w;
        const y =
          baseY -
          Math.abs(Math.sin(u * Math.PI * freq + shift)) * amp -
          Math.sin(u * Math.PI * freq * 2.3 + shift * 1.4) * amp * 0.28;
        g.lineTo(x, y);
      }
      g.lineTo(w, h);
      g.closePath();
      g.fill();
    };
    drawRidge('rgba(104,148,176,0.44)', h * 0.74, 62, 2.8, 0.4);
    drawRidge('rgba(76,122,126,0.62)', h * 0.82, 48, 3.6, 1.3);
    drawRidge('rgba(52,96,76,0.78)', h * 0.89, 28, 4.4, 2.1);
  });
}

export interface AtmosphereSystem {
  sky: THREE.Mesh;
  mirrorTexture: THREE.Texture;
  update: (state: SimState, isSoftwareGl: boolean, light: boolean, rearView: boolean, helmet: boolean) => void;
  dispose: () => void;
}

export function createAtmosphere(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  cam: THREE.PerspectiveCamera,
  sun: THREE.DirectionalLight,
  hemi: THREE.HemisphereLight,
  isSoftwareGl: boolean,
  isMobile = false,
): AtmosphereSystem {
  const skyTex = makeMountainSkyTexture();
  const morningSkyTex = makeMorningSkyTexture();
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 148),
    new THREE.MeshBasicMaterial({ map: skyTex, fog: false, depthWrite: false }),
  );
  scene.add(sky);

  const reflected = new THREE.PerspectiveCamera(55, 1, 0.1, 80);
  const reflection = new THREE.WebGLRenderTarget(256, 144, { depthBuffer: true });
  const rear = new THREE.PerspectiveCamera(74, 2, 0.1, 52);
  const mirror = new THREE.WebGLRenderTarget(200, 100);

  const view = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const normal = new THREE.Vector3();

  const uniforms = {
    uRoadView: { value: reflection.texture },
    uRoadCamera: { value: new THREE.Matrix4() },
    uWet: { value: 0 },
    uNight: { value: 0 },
    uHead: { value: new THREE.Vector3() },
    uForward: { value: new THREE.Vector2(0, -1) },
    uReflect: { value: 0 },
  };

  const applyRoadShader = (mat: THREE.MeshStandardMaterial) => {
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader =
        'varying vec3 streetPos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nstreetPos = (modelMatrix * vec4(position, 1.0)).xyz;',
        );
      shader.fragmentShader =
        `varying vec3 streetPos;
         uniform mat4 uRoadCamera;
         uniform sampler2D uRoadView;
         uniform float uWet, uNight, uReflect;
         uniform vec3 uHead;
         uniform vec2 uForward;\n` +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `vec2 offset = streetPos.xz - uHead.xz;
           float fwd = dot(offset, uForward);
           float sideways = abs(dot(offset, vec2(-uForward.y, uForward.x)));
           float beam = smoothstep(0.8, 3.0, fwd) * (1.0 - smoothstep(6.0, 26.0, fwd)) *
             (1.0 - smoothstep(0.35 + max(0.0, fwd) * 0.09, 1.15 + max(0.0, fwd) * 0.28, sideways));
           float lamp = pow(0.5 + 0.5 * cos((streetPos.z + 3.0) * 0.2617994), 3.0);
           float duskGlow = uNight * 0.92 + uWet * 0.34 + 0.14;
           outgoingLight += vec3(1.0, 0.80, 0.48) * duskGlow * (0.28 * lamp + 0.82 * beam);
           if (uWet > 0.01) {
             float fresnel = pow(clamp(1.0 - max(dot(normalize(vViewPosition), vec3(0.0, 1.0, 0.0)), 0.0), 0.0, 1.0), 2.6);
             outgoingLight *= 0.58;
             if (uReflect > 0.5) {
               vec4 uvp = uRoadCamera * vec4(streetPos, 1.0);
               vec2 coord = uvp.xy / uvp.w * 0.5 + 0.5;
               vec3 shine = texture2D(uRoadView, clamp(coord, 0.002, 0.998)).rgb;
               outgoingLight += shine * (0.36 + 0.32 * fresnel);
             } else {
               // Fast analytic wet-road sheen + stretched streetlight/headlight streaks (zero extra render pass!)
               float streak = pow(0.5 + 0.5 * cos((streetPos.z + 3.0) * 0.2617994), 4.0);
               float laneGloss = smoothstep(0.0, 1.0, fresnel) * 0.78 + 0.22;
               vec3 skyReflect = mix(vec3(0.08, 0.11, 0.15), vec3(0.18, 0.24, 0.31), fresnel);
               outgoingLight += skyReflect * (0.65 + 0.55 * fresnel) + vec3(0.55, 0.42, 0.25) * streak * laneGloss * 0.22;
             }
           }
           #include <opaque_fragment>`,
        );
    };
    mat.customProgramCacheKey = () => 'kovai_road_pbr_v2';
    mat.needsUpdate = true;
  };
  applyRoadShader(sharedMats.road);
  applyRoadShader(sharedMats.roadHighway);

  // Zero-CPU GPU-animated rain streaks (single static draw call, zero per-frame buffer uploads!)
  const rainCount = isSoftwareGl ? 280 : isMobile ? 340 : 760;
  const rainGeo = new THREE.BufferGeometry();
  const basePos = new Float32Array(rainCount * 6);
  const rainEnd = new Float32Array(rainCount * 2);
  const rainSpeed = new Float32Array(rainCount * 2);
  for (let j = 0; j < rainCount; j++) {
    const h1 = ((j * 9.3147) % 1 + 1) % 1;
    const h2 = ((j * 2.8731) % 1 + 1) % 1;
    const h3 = ((j * 7.1839) % 1 + 1) % 1;
    const bx = h1 * 26 - 13;
    const by = h2 * 13;
    const bz = h3 * 26;
    const spd = 12.5 + (j % 5) * 1.1;
    const a = j * 6;
    basePos[a] = bx;
    basePos[a + 1] = by;
    basePos[a + 2] = bz;
    basePos[a + 3] = bx;
    basePos[a + 4] = by;
    basePos[a + 5] = bz;
    rainEnd[j * 2] = 0;
    rainEnd[j * 2 + 1] = 1;
    rainSpeed[j * 2] = spd;
    rainSpeed[j * 2 + 1] = spd;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(basePos, 3));
  rainGeo.setAttribute('aEnd', new THREE.BufferAttribute(rainEnd, 1));
  rainGeo.setAttribute('aSpeed', new THREE.BufferAttribute(rainSpeed, 1));
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uScrollZ: { value: 0 },
      uSign: { value: 1 },
      uOpacity: { value: 0.36 },
      uColor: { value: new THREE.Color(0xd7ebff) },
    },
    vertexShader: `
      attribute float aEnd;
      attribute float aSpeed;
      uniform float uTime;
      uniform float uScrollZ;
      uniform float uSign;
      varying float vFade;
      void main() {
        float x = mod(position.x + 13.0 + uTime * 0.75, 26.0) - 13.0;
        float y = 10.0 - mod(position.y + uTime * aSpeed, 13.0);
        float z = -(0.65 + mod(position.z - uScrollZ + 2600.0, 26.0)) * uSign;
        vec3 p = vec3(x + aEnd * 0.022, y - aEnd * 0.30, z + aEnd * 0.024 * uSign);
        vFade = smoothstep(-2.8, 1.5, y) * (1.0 - aEnd * 0.45);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vFade;
      void main() {
        gl_FragColor = vec4(uColor, uOpacity * vFade);
      }
    `,
  });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  scene.add(rain);

  // Additive headlight / taillight / lamp sprites
  const glow = canvasTexture(128, 128, (g) => {
    const f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    f.addColorStop(0, '#ffffff');
    f.addColorStop(0.12, '#ffffffcc');
    f.addColorStop(0.32, '#ffffff48');
    f.addColorStop(1, '#ffffff00');
    g.fillStyle = f;
    g.fillRect(0, 0, 128, 128);
  });
  const redMat = new THREE.SpriteMaterial({
    map: glow,
    transparent: true,
    color: 0xff3018,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const whiteMat = new THREE.SpriteMaterial({
    map: glow,
    transparent: true,
    color: 0xffe6a6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const amberMat = new THREE.SpriteMaterial({
    map: glow,
    transparent: true,
    color: 0xffa726,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const maxSprites = isMobile || isSoftwareGl ? 24 : 48;
  const sprites = Array.from({ length: maxSprites }, () => {
    const sp = new THREE.Sprite(whiteMat);
    sp.visible = false;
    scene.add(sp);
    return sp;
  });

  let appliedKey = '';
  let frame = 0;
  let mirrorReady = false;

  function applyWeather(weather: WeatherMode, route: number): void {
    const morning = weather === 'morning';
    const wet = weather === 'rain';
    const night = weather === 'night';
    uniforms.uNight.value = night ? 1 : 0;
    uniforms.uWet.value = wet ? 1 : 0;

    const skyMat = sky.material as THREE.MeshBasicMaterial;
    const wantMap = morning && route !== 5 ? morningSkyTex : skyTex;
    if (skyMat.map !== wantMap) {
      skyMat.map = wantMap;
      skyMat.needsUpdate = true;
    }

    const sunColors = [0xffb478, 0xffe0b2, 0xffaa68, 0xffbc78, 0xffa452, 0xffd092, 0xc2dce8];
    const fogColors = [0x9e7d78, 0x4c6876, 0x5f6266, 0x666462, 0x604e42, 0x16222c, 0x5b7680];
    const bgColors = [0x826c74, 0x476878, 0x565b62, 0x58626e, 0x665040, 0x0c1424, 0x526e78];
    const skyTints = [0xf6d8cc, 0xcbe2e8, 0xd4d0ca, 0xd8d0c8, 0xebc6a2, 0x132032, 0xb2ccd6];
    const isRaceNight = route === 5;
    sun.intensity = night || isRaceNight ? 0.4 : wet ? 0.68 : morning ? 1.56 : route === 0 ? 1.42 : route === 6 ? 1.12 : route === 4 ? 1.38 : 1.32;
    hemi.intensity = night || isRaceNight ? 0.5 : wet ? 0.88 : morning ? 1.18 : route === 0 ? 1.05 : route === 6 ? 1.0 : 0.92;
    sun.color.set(night ? 0x7c9ae6 : wet ? 0xb4cbe0 : morning && !isRaceNight ? 0xfff5dc : (sunColors[route] ?? 0xffb870));
    hemi.color.set(night || isRaceNight ? 0x4b6a8e : wet ? 0x8ea3b8 : morning ? 0x9cd0fa : route === 0 ? 0xc29fa8 : route === 6 ? 0x9bb7c8 : route === 1 ? 0x90bcc8 : 0x8fa8bd);
    hemi.groundColor.set(night || isRaceNight ? 0x161f22 : wet ? 0x2a2e33 : morning ? 0x4b463d : route === 0 ? 0x483630 : route === 4 ? 0x483226 : 0x383430);
    scene.environmentIntensity = night || isRaceNight ? 0.5 : wet ? 0.72 : morning ? 0.78 : route === 0 ? 0.68 : 0.58;
    renderer.toneMappingExposure = night || isRaceNight ? 1.0 : wet ? 0.88 : morning ? 0.98 : route === 0 ? 0.94 : 0.86;

    (scene.background as THREE.Color).set(night || isRaceNight ? 0x0c1424 : wet ? 0x4d5964 : morning ? 0x8dc2ec : (bgColors[route] ?? 0x5c6670));
    (scene.fog as THREE.FogExp2).color.set(night || isRaceNight ? 0x121d2b : wet ? 0x515d68 : morning ? 0xb8daf2 : (fogColors[route] ?? 0x6e6a68));
    skyMat.color.set(night || isRaceNight ? 0x132032 : wet ? 0x657482 : morning ? 0xffffff : (skyTints[route] ?? 0xdccac0));

    // Apply each route's unique road style texture & surface grip roughness!
    const pack = getTexturePack();
    const roadTex = pack.routeRoads[route] ?? pack.asphaltCity;
    if (sharedMats.road.map !== roadTex) {
      sharedMats.road.map = roadTex;
      sharedMats.road.needsUpdate = true;
    }
    const baseRough = route === 2 ? 0.92 : route === 4 ? 0.95 : route === 5 ? 0.74 : route === 6 ? 0.76 : 0.84;
    const baseNorm = route === 2 ? 0.14 : route === 4 ? 0.34 : route === 5 ? 0.15 : 0.2;
    sharedMats.road.normalScale.set(baseNorm, baseNorm);
    sharedMats.road.roughness = wet ? 0.22 : night || isRaceNight ? baseRough * 0.72 : baseRough;
    sharedMats.road.envMapIntensity = wet ? 1.45 : night || isRaceNight ? 0.95 : 0.76;
    sharedMats.roadHighway.roughness = wet ? 0.22 : night || isRaceNight ? 0.54 : 0.8;
    sharedMats.roadHighway.envMapIntensity = wet ? 1.5 : night || isRaceNight ? 1.0 : 0.78;

    for (const mat of sharedMats.signs) {
      mat.emissiveMap = mat.map;
      mat.emissive.setScalar(night ? 0.88 : wet ? 0.36 : 0.16);
      mat.needsUpdate = true;
    }
  }

  function update(p: SimState, swGl: boolean, light: boolean, rearView: boolean, helmet: boolean): void {
    const key = `${p.weather}_${p.route}`;
    if (appliedKey !== key) {
      appliedKey = key;
      applyWeather(p.weather, p.route);
    }

    const wet = p.weather === 'rain';
    const night = p.weather === 'night';
    const s = p.s;
    const t = p.worldTime;
    const sign = rearView ? -1 : 1;
    const cx = roadCenter(s) + p.x;

    const baseFog = p.route === 0 ? 0.0082 : p.route === 6 ? 0.0155 : p.route === 4 ? 0.0125 : 0.0115;
    (scene.fog as THREE.FogExp2).density = (light ? baseFog * 1.35 : baseFog) * (wet ? 1.15 + 0.2 * p.rainAmount : night || p.route === 5 ? 1.18 : 1);
    uniforms.uNight.value = night || p.route === 5 ? 1 : 0;
    uniforms.uHead.value.set(cx, 1 + roadElevation(s, p.route, Boolean(p.exit)), -s);
    uniforms.uForward.value.set(roadCenter(s + 7) - roadCenter(s) - p.lean * 2, -7).normalize();

    // Lamp & vehicle halos at night/rain/Race Course night loop
    let idx = 0;
    const placeGlow = (x: number, y: number, z: number, size: number, mat: THREE.SpriteMaterial) => {
      if (idx >= sprites.length) return;
      const o = sprites[idx++];
      o.visible = true;
      o.material = mat;
      o.position.set(x, y + roadElevation(-z, p.route, Boolean(p.exit)), z);
      o.scale.setScalar(size);
    };

    const duskHalos = wet || night || p.route === 5;
    const maxHaloDist = isMobile || light ? 36 : 48;
    if (duskHalos) {
      for (let i = -1; i < (isMobile || light ? 3 : 4); i++) {
        const at = (Math.floor(s / 24) + i * sign) * 24 + 3;
        if (p.highway) {
          placeGlow(roadCenter(at) + 5.6, 6.5, -at, night ? 3.8 : 1.7, whiteMat);
        } else {
          for (const d of [-1, 1]) {
            placeGlow(roadCenter(at) + d * (roadWidth(at) + 0.4), 6.0, -at, night || p.route === 5 ? 3.4 : 1.65, whiteMat);
          }
        }
      }
      const blinkOn = Math.floor(t * 4.5) % 2 === 0;
      for (const c of p.cars) {
        const ahead = (c.s - s) * sign;
        if (ahead > maxHaloDist || ahead < 0) continue;
        const front = (c.lane === 2) !== rearView;
        const at = c.s - sign * (c.l * 0.5 + 0.08);
        const carX = roadCenter(c.s) + c.x;
        if (front || c.brake || night) {
          for (const d of [-1, 1]) {
            if (c.type === 4 && d > 0) continue;
            placeGlow(
              carX + (c.type === 4 ? 0 : d * c.w * 0.36),
              c.type === 1 || c.type === 11 ? 1.25 : 0.78,
              -at,
              front ? 1.35 : c.brake ? 1.12 : 0.56,
              front ? whiteMat : redMat,
            );
          }
        }
        if (blinkOn && c.to != null && c.from !== undefined && c.lane !== 2) {
          const dirSign = (c.to === 3 ? 3.32 : c.to === 1 ? (p.highway ? 0 : 0.06) : -2.88) > c.from ? 1 : -1;
          placeGlow(
            carX + dirSign * c.w * 0.44,
            c.type === 1 || c.type === 11 ? 1.05 : 0.72,
            -at,
            0.72,
            amberMat,
          );
        }
      }
    }
    for (; idx < sprites.length; idx++) sprites[idx].visible = false;

    // Skip expensive full-scene planar reflection pass on mobile & light quality (uses analytic sheen shader instead!)
    frame++;
    const canReflect = !swGl && !isMobile && !light && wet;
    uniforms.uReflect.value = canReflect ? 1 : 0;
    const renderMirror = !swGl && helmet && !rearView && !(isMobile && wet);

    if (canReflect || renderMirror) {
      const prevShadow = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      if (canReflect) {
        uniforms.uRoadView.value = reflection.texture;
        reflected.fov = cam.fov;
        reflected.aspect = cam.aspect;
        reflected.updateProjectionMatrix();
        const grade = !p.exit ? (roadElevation(s + 2, p.route, Boolean(p.exit)) - roadElevation(s - 2, p.route, Boolean(p.exit))) / 4 : 0;
        normal.set(0, 1, grade).normalize();
        const delta = (cam.position.y - roadElevation(s, p.route, Boolean(p.exit)) + grade * (cam.position.z + s)) * normal.y;
        reflected.position.copy(cam.position).addScaledVector(normal, -2 * delta);
        cam.getWorldDirection(view);
        view.reflect(normal);
        reflected.lookAt(aim.copy(reflected.position).add(view));
        reflected.updateMatrixWorld();
        uniforms.uRoadCamera.value.multiplyMatrices(reflected.projectionMatrix, reflected.matrixWorldInverse);
        renderer.setRenderTarget(reflection);
        renderer.render(scene, reflected);
      }
      if (renderMirror && (frame % (isMobile ? 10 : 4) === 0 || !mirrorReady)) {
        rear.position.set(cx, 1.43 + roadElevation(s, p.route, Boolean(p.exit)), -s + 0.35);
        rear.lookAt(roadCenter(s - 11) + p.x, 1.05 + roadElevation(s - 11, p.route, Boolean(p.exit)), -s + 11);
        renderer.setRenderTarget(mirror);
        renderer.render(scene, rear);
        mirrorReady = true;
      }
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = prevShadow;
    }

    // Monsoon rain streaks (zero CPU loop — animated entirely on GPU vertex shader!)
    rain.visible = wet && p.rainAmount > 0;
    if (rain.visible) {
      rain.position.copy(cam.position);
      const drawDrops = Math.ceil((light ? Math.min(260, rainCount) : rainCount) * p.rainAmount);
      rainGeo.setDrawRange(0, drawDrops * 2);
      rainMat.uniforms.uTime.value = t;
      rainMat.uniforms.uScrollZ.value = (s * sign) % 26;
      rainMat.uniforms.uSign.value = sign;
      rainMat.uniforms.uOpacity.value = 0.38 * Math.sqrt(p.rainAmount);
    }
  }

  function dispose(): void {
    reflection.dispose();
    mirror.dispose();
    skyTex.dispose();
    morningSkyTex.dispose();
    glow.dispose();
    rainGeo.dispose();
    rainMat.dispose();
  }

  return { sky, mirrorTexture: mirror.texture, update, dispose };
}
