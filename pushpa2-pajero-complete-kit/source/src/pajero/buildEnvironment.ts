import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { PajeroTexturePack } from './textures';
import { LightingMood } from './types';

export interface ShowroomEnvironment {
  group: THREE.Group;
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  floorMat: THREE.MeshStandardMaterial;
  turntableGroup: THREE.Group;
  softboxes: THREE.RectAreaLight[];
  overheadStrips: THREE.Mesh[];
  applyMood: (mood: LightingMood) => void;
  updateFloorScroll: (delta: number, speed: number) => void;
  dispose: () => void;
}

export function buildShowroomEnvironment(
  scene: THREE.Scene,
  tex: PajeroTexturePack,
  isSoftwareGl: boolean
): ShowroomEnvironment {
  const group = new THREE.Group();
  group.name = 'showroom_environment';

  // Seamless dark automotive studio floor
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x2a2d34,
    map: tex.floorColor,
    roughnessMap: tex.floorRoughness,
    roughness: 0.78,
    metalness: 0.18,
  });

  const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(42, 72), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = -0.002;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Subtle architectural turntable stage ring under the Pajero
  const turntableGroup = new THREE.Group();
  const stageRing = new THREE.Mesh(
    new THREE.RingGeometry(3.32, 3.44, 72),
    new THREE.MeshStandardMaterial({
      color: 0x6f757f,
      metalness: 0.85,
      roughness: 0.28,
    })
  );
  stageRing.rotation.x = -Math.PI / 2;
  stageRing.position.y = 0.004;
  turntableGroup.add(stageRing);

  const innerPad = new THREE.Mesh(
    new THREE.CircleGeometry(3.32, 72),
    new THREE.MeshStandardMaterial({
      color: 0x1e2025,
      roughness: 0.62,
      metalness: 0.22,
    })
  );
  innerPad.rotation.x = -Math.PI / 2;
  innerPad.position.y = 0.002;
  innerPad.receiveShadow = true;
  turntableGroup.add(innerPad);

  // Soft radial accent ring glow on outer lip
  const accentRing = new THREE.Mesh(
    new THREE.RingGeometry(3.45, 3.48, 72),
    new THREE.MeshBasicMaterial({
      color: 0xc22b2b,
      transparent: true,
      opacity: 0.52,
    })
  );
  accentRing.rotation.x = -Math.PI / 2;
  accentRing.position.y = 0.005;
  turntableGroup.add(accentRing);

  group.add(turntableGroup);

  // Soft Contact Shadow Grounding Plane directly under the Pajero
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadow,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 5.55), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.012, -0.02);
  group.add(contactShadow);

  // Architectural Overhead Studio Light Bar Strips (visual studio cue + crisp car reflections!)
  const overheadStrips: THREE.Mesh[] = [];
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xf4f6fa });
  [-1.9, 0, 1.9].forEach((sx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 7.6), stripMat.clone());
    strip.position.set(sx, 5.2, 0);
    group.add(strip);
    overheadStrips.push(strip);
  });

  // Balanced 3-Point Studio Lighting Rig (Key castShadow + Fill + Rim + Hemisphere)
  const hemiLight = new THREE.HemisphereLight(0xdce6f5, 0x262220, 0.72);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.35);
  keyLight.position.set(7.5, 9.5, 7.5);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 28;
  const d = 5.5;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  group.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xc2d4f0, 0.9);
  fillLight.position.set(-7.5, 4.5, 3.0);
  group.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffdfc2, 1.2);
  rimLight.position.set(-2.5, 6.2, -8.5);
  group.add(rimLight);

  // Studio RectAreaLight softboxes (skipped on software WebGL for speed)
  const softboxes: THREE.RectAreaLight[] = [];
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    const sbTop = new THREE.RectAreaLight(0xffffff, 2.4, 5.5, 2.2);
    sbTop.position.set(0, 5.0, 0);
    sbTop.lookAt(0, 1, 0);
    group.add(sbTop);

    const sbSide = new THREE.RectAreaLight(0xf6f8ff, 1.8, 4.8, 1.6);
    sbSide.position.set(5.2, 2.6, 1.2);
    sbSide.lookAt(0, 1, 0);
    group.add(sbSide);

    softboxes.push(sbTop, sbSide);
  }

  const applyMood = (mood: LightingMood) => {
    if (mood === 'studio') {
      scene.background = new THREE.Color(0x16181d);
      scene.fog = new THREE.FogExp2(0x16181d, 0.032);
      keyLight.color.setHex(0xfff5e4);
      keyLight.intensity = 2.35;
      keyLight.position.set(7.5, 9.5, 7.5);
      fillLight.color.setHex(0xc2d4f0);
      fillLight.intensity = 0.9;
      rimLight.color.setHex(0xffdfc2);
      rimLight.intensity = 1.2;
      hemiLight.color.setHex(0xdce6f5);
      hemiLight.groundColor.setHex(0x262220);
      hemiLight.intensity = 0.72;
      floorMat.color.setHex(0x2a2d34);
      overheadStrips.forEach((s) => (s.material as THREE.MeshBasicMaterial).color.setHex(0xf4f6fa));
      softboxes.forEach((sb, i) => (sb.intensity = i === 0 ? 2.4 : 1.8));
      (accentRing.material as THREE.MeshBasicMaterial).opacity = 0.52;
    } else if (mood === 'sunset') {
      scene.background = new THREE.Color(0x261a18);
      scene.fog = new THREE.FogExp2(0x261a18, 0.028);
      keyLight.color.setHex(0xffb570);
      keyLight.intensity = 2.8;
      keyLight.position.set(10.5, 4.2, 6.2);
      fillLight.color.setHex(0x7c8fb8);
      fillLight.intensity = 0.65;
      rimLight.color.setHex(0xff8c42);
      rimLight.intensity = 1.85;
      hemiLight.color.setHex(0xffb985);
      hemiLight.groundColor.setHex(0x2e1f18);
      hemiLight.intensity = 0.65;
      floorMat.color.setHex(0x362a26);
      overheadStrips.forEach((s) => (s.material as THREE.MeshBasicMaterial).color.setHex(0xffcfa0));
      softboxes.forEach((sb, i) => (sb.intensity = i === 0 ? 1.4 : 1.1));
      (accentRing.material as THREE.MeshBasicMaterial).opacity = 0.68;
    } else {
      scene.background = new THREE.Color(0x090b0f);
      scene.fog = new THREE.FogExp2(0x090b0f, 0.04);
      keyLight.color.setHex(0x9fb8df);
      keyLight.intensity = 0.85;
      keyLight.position.set(6.0, 9.0, 5.5);
      fillLight.color.setHex(0x3b4d6e);
      fillLight.intensity = 0.42;
      rimLight.color.setHex(0xe85a4f);
      rimLight.intensity = 1.25;
      hemiLight.color.setHex(0x415170);
      hemiLight.groundColor.setHex(0x0e0f12);
      hemiLight.intensity = 0.35;
      floorMat.color.setHex(0x1b1e24);
      overheadStrips.forEach((s) => (s.material as THREE.MeshBasicMaterial).color.setHex(0x3c4558));
      softboxes.forEach((sb, i) => (sb.intensity = i === 0 ? 0.5 : 0.4));
      (accentRing.material as THREE.MeshBasicMaterial).opacity = 0.8;
    }
  };

  applyMood('studio');

  const updateFloorScroll = (delta: number, speed: number) => {
    if (speed > 0.005) {
      tex.floorColor.offset.y -= delta * speed * 1.45;
      tex.floorRoughness.offset.y = tex.floorColor.offset.y;
    }
  };

  const dispose = () => {
    group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
        else m.material?.dispose();
      }
    });
  };

  return {
    group,
    keyLight,
    fillLight,
    rimLight,
    hemiLight,
    floorMat,
    turntableGroup,
    softboxes,
    overheadStrips,
    applyMood,
    updateFloorScroll,
    dispose,
  };
}
