import * as THREE from 'three';
import { animateHumanPedestrian, buildHumanPedestrian, type PedJoints } from './openWorldPedestrians';
import { canvasTexture, signTexture } from './models';
import { BUMPER_MOTTOS, GARLANDS, HOOD_COLORS } from './pushpaAutoSystems';
import type { WorldColliderGrid } from './core/WorldColliderGrid';

export interface PoliceCheckpointDef {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
}

export const POLICE_CHECKPOINTS: ReadonlyArray<PoliceCheckpointDef> = [
  { id: 'cp_gandhi', name: 'Gandhipuram Traffic Chowki', x: -692, z: -6, rotY: Math.PI / 2 },
  { id: 'cp_marina', name: 'Marina Beach Police Chowki', x: 1192, z: 148, rotY: -Math.PI / 2 },
  { id: 'cp_tnagar', name: 'T. Nagar Junction Chowki', x: 692, z: -22, rotY: -Math.PI / 2 },
];

export interface QuietZoneDef {
  id: string;
  name: string;
  kind: 'hospital' | 'church';
  x: number;
  z: number;
  radius: number;
}

export const QUIET_ZONES: ReadonlyArray<QuietZoneDef> = [
  { id: 'qz_kmch', name: 'Kovai Hospital — Quiet Zone', kind: 'hospital', x: -680, z: -240, radius: 58 },
  { id: 'qz_st_mary', name: "St. Michael's Church — Quiet Zone", kind: 'church', x: -680, z: 278, radius: 55 },
  { id: 'qz_apollo', name: 'Chennai General Hospital', kind: 'hospital', x: 680, z: 195, radius: 58 },
];

// Valankulam Lake Katta (6 PM Driver Hangout with fairy lights, radio & tea!)
export const KATTA_LOCATION = {
  x: -246,
  z: 374,
  radius: 18,
  name: 'Valankulam Lake Katta',
  tamil: 'வாலாங்குளம் கட்டா',
};

export interface KattaAndLifeHandles {
  kattaLightsGroup: THREE.Group;
  driverJoints: Array<{ joints: PedJoints; phase: number; mode: 'talk' | 'idle' }>;
  policeOfficers: Array<{ root: THREE.Group; joints: PedJoints; phase: number; x: number; z: number }>;
  buntingMeshes: THREE.Object3D[];
  umbrellaMeshes: THREE.Object3D[];
  update: (dt: number, worldTime: number, hour24: number, isRaining: boolean, px: number, pz: number) => void;
}

export function buildKattaAndStreetLife(
  scene: THREE.Scene,
  lampGlowMeshes: THREE.Mesh[],
  colliders?: WorldColliderGrid,
): KattaAndLifeHandles {
  const driverJoints: Array<{ joints: PedJoints; phase: number; mode: 'talk' | 'idle' }> = [];
  const policeOfficers: Array<{ root: THREE.Group; joints: PedJoints; phase: number; x: number; z: number }> = [];
  const buntingMeshes: THREE.Object3D[] = [];
  const umbrellaMeshes: THREE.Object3D[] = [];

  // =========================================================================
  // 1. VALANKULAM LAKE KATTA (6 PM Mumbai-Auto-style Driver Hangout!)
  // =========================================================================
  const katta = new THREE.Group();
  katta.position.set(KATTA_LOCATION.x, 0, KATTA_LOCATION.z);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xbcb3a4, roughness: 0.9 });
  const warmBulbMat = new THREE.MeshBasicMaterial({ color: 0xffdd78 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.6 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a843, roughness: 0.25, metalness: 0.85 });

  // Stone sea-wall promenade pad + low parapet wall to sit on!
  const pad = new THREE.Mesh(new THREE.BoxGeometry(22, 0.24, 9), stoneMat);
  pad.position.set(0, 0.1, 0);
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(20, 0.85, 0.75), stoneMat);
  parapet.position.set(0, 0.52, 3.6);
  katta.add(pad, parapet);

  // Overhead Katta sign
  const kSign = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.5),
    new THREE.MeshBasicMaterial({
      map: signTexture('KATTA · CHAI ADDA (6 PM)', '#114d38', '#ffe27a'),
      side: THREE.DoubleSide,
    }),
  );
  kSign.position.set(0, 4.35, -3.2);
  katta.add(kSign);

  // Two poles holding warm fairy string lights!
  const kattaLightsGroup = new THREE.Group();
  for (const px of [-9, 9]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.8, 7), poleMat);
    pole.position.set(px, 2.4, -3.2);
    katta.add(pole);
    const pole2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.2, 7), poleMat);
    pole2.position.set(px, 2.1, 3.2);
    katta.add(pole2);
  }
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
  const bulbGeo = new THREE.SphereGeometry(0.16, 6, 6);
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = -9 + t * 18;
    const sag = Math.sin(t * Math.PI) * 0.65;
    const bulb = new THREE.Mesh(bulbGeo, warmBulbMat);
    bulb.position.set(x, 4.45 - sag, -3.2);
    kattaLightsGroup.add(bulb);
    const bulb2 = new THREE.Mesh(bulbGeo, warmBulbMat);
    bulb2.position.set(x, 3.9 - sag, 3.2);
    kattaLightsGroup.add(bulb2);
  }
  const cable = new THREE.Mesh(new THREE.BoxGeometry(18.2, 0.04, 0.04), wireMat);
  cable.position.set(0, 4.45, -3.2);
  kattaLightsGroup.add(cable);
  katta.add(kattaLightsGroup);

  // Small wooden tea bench + vintage pocket radio + brass tea flask!
  const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.72), benchMat);
  bench.position.set(-4.2, 0.62, -1.8);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.62), poleMat);
  legL.position.set(-5.4, 0.3, -1.8);
  const legR = legL.clone();
  legR.position.x = -3.0;
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.38, 0.25), new THREE.MeshStandardMaterial({ color: 0xa42428, roughness: 0.45 }));
  radio.position.set(-4.2, 0.9, -1.8);
  const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.65, 8), brassMat);
  flask.position.set(-3.3, 1.0, -1.8);
  katta.add(bench, legL, legR, radio, flask);

  // 6 Katta Regular Driver NPCs chatting beside the lake!
  const driverOffsets: Array<[number, number, number, 'talk' | 'idle']> = [
    [-6.2, 2.2, 0.8, 'talk'],
    [-3.6, 2.3, -0.7, 'talk'],
    [-0.8, 2.1, 0.4, 'idle'],
    [1.8, 2.2, -0.6, 'talk'],
    [4.6, 2.1, 0.5, 'talk'],
    [7.2, 2.2, -0.9, 'idle'],
  ];
  driverOffsets.forEach(([dx, dz, ry, mode], idx) => {
    const { root, joints } = buildHumanPedestrian(700 + idx * 19, 'male');
    root.position.set(dx, 0.22, dz);
    root.rotation.y = ry;
    katta.add(root);
    driverJoints.push({ joints, phase: idx * 1.3, mode });
  });

  // Glowing golden stop ring inviting players to sit at the Katta
  const kattaRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.3, 28),
    new THREE.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
  );
  kattaRing.rotation.x = -Math.PI / 2;
  kattaRing.position.set(0, 0.14, -7.2);
  katta.add(kattaRing);

  scene.add(katta);

  // =========================================================================
  // 2. TAMIL NADU POLICE CHECKPOINT CHOWKIS (Blue & White Booth + Officer!)
  // =========================================================================
  const policeBlue = new THREE.MeshStandardMaterial({ color: 0x104c91, roughness: 0.55 });
  const policeWhite = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.6 });
  const roofSirenMat = new THREE.MeshBasicMaterial({ color: 0xe82828 });
  const khakiUniform = new THREE.MeshStandardMaterial({ color: 0x9b8659, roughness: 0.75 });

  for (const cp of POLICE_CHECKPOINTS) {
    const g = new THREE.Group();
    g.position.set(cp.x, 0, cp.z);
    g.rotation.y = cp.rotY;

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 2.8), policeWhite);
    base.position.y = 0.18;
    const boothLow = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.05, 2.3), policeBlue);
    boothLow.position.y = 0.88;
    const boothTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.35, 2.7), policeWhite);
    boothTop.position.y = 2.55;
    for (const sx of [-1.05, 1.05]) {
      for (const sz of [-1.05, 1.05]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 0.16), policeBlue);
        post.position.set(sx, 1.9, sz);
        g.add(post);
      }
    }
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.26, 8), roofSirenMat);
    beacon.position.set(0, 2.85, 0);
    const pSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 0.62),
      new THREE.MeshBasicMaterial({ map: signTexture('TN POLICE', '#104c91', '#fff29c'), side: THREE.DoubleSide }),
    );
    pSign.position.set(0, 2.55, 1.38);
    g.add(base, boothLow, boothTop, beacon, pSign);
    scene.add(g);

    if (colliders) {
      colliders.addBox(cp.x, cp.z, 1.45, 1.45, 0, 3.0, 'prop');
    }

    // Standing uniformed police officer beside chowki!
    const { root: cop, joints } = buildHumanPedestrian(555 + cp.x, 'male');
    cop.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry && (mesh.position.y > -0.3 || mesh.position.y < 0.6)) {
          // Tint shirt/pants subtly toward khaki
          const m = mesh.material as THREE.MeshStandardMaterial;
          if (m && m.color && m.color.getHex() !== 0x161412 && m.color.getHex() !== 0x8d5838) {
            mesh.material = khakiUniform;
          }
        }
      }
    });
    const copX = cp.x + Math.sin(cp.rotY) * 2.2;
    const copZ = cp.z + Math.cos(cp.rotY) * 2.2;
    cop.position.set(copX, 0.16, copZ);
    cop.rotation.y = cp.rotY;
    scene.add(cop);
    policeOfficers.push({ root: cop, joints, phase: cp.x * 0.1, x: copX, z: copZ });
  }

  // =========================================================================
  // 3. FESTIVE BAZAAR BUNTING, YELLOW-BLACK BOLLARDS, HANDCARTS & QUIET SIGNS
  // =========================================================================
  const buntingColors = [0xf59e0b, 0xef4444, 0xfbbf24, 0x16a34a, 0xff7043];
  const triGeo = new THREE.ConeGeometry(0.28, 0.55, 3);
  triGeo.rotateX(Math.PI);

  const buntingAvenues: Array<{ axis: 'z'; coord: number; zList: number[] }> = [
    { axis: 'z', coord: -680, zList: [14, 58, 92, 318, 342] },
    { axis: 'z', coord: 680, zList: [-192, -148, 32] },
    { axis: 'z', coord: 1180, zList: [158, 198] },
  ];
  for (const av of buntingAvenues) {
    for (const zPos of av.zList) {
      const spanGroup = new THREE.Group();
      spanGroup.position.set(av.coord, 7.2, zPos);
      const cord = new THREE.Mesh(new THREE.BoxGeometry(20, 0.04, 0.04), poleMat);
      spanGroup.add(cord);
      for (let i = -8; i <= 8; i++) {
        const flag = new THREE.Mesh(
          triGeo,
          new THREE.MeshBasicMaterial({ color: buntingColors[Math.abs(i) % buntingColors.length] }),
        );
        const sag = Math.cos((i / 8) * (Math.PI * 0.5)) * 0.72;
        flag.position.set(i * 1.12, -0.3 - sag, 0);
        spanGroup.add(flag);
      }
      scene.add(spanGroup);
      buntingMeshes.push(spanGroup);
    }
  }

  // Streetlamp warm glow halos (auto-enabled at sunset/dusk/night/rain!)
  const haloTex = canvasTexture(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,232,165,0.95)');
    gr.addColorStop(0.35, 'rgba(255,190,90,0.42)');
    gr.addColorStop(1, 'rgba(255,165,50,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const lampPostGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6);
  const lampArmGeo = new THREE.BoxGeometry(1.6, 0.1, 0.1);
  const haloGeo = new THREE.PlaneGeometry(4.4, 4.4);
  haloGeo.rotateX(-Math.PI / 2);

  const lampRows = [
    { x: -690.5, zFrom: -300, zTo: 360, step: 48, armDir: 1 },
    { x: -669.5, zFrom: -300, zTo: 360, step: 48, armDir: -1 },
    { x: 369.5, zFrom: -120, zTo: 120, step: 56, armDir: 1 },
    { x: 669.5, zFrom: -240, zTo: 120, step: 56, armDir: 1 },
    { x: 1170.5, zFrom: 100, zTo: 280, step: 44, armDir: 1 },
  ];
  for (const r of lampRows) {
    for (let z = r.zFrom; z <= r.zTo; z += r.step) {
      if (Math.abs(z - 160) < 20) continue; // railway corridor
      const post = new THREE.Mesh(lampPostGeo, poleMat);
      post.position.set(r.x, 3.1, z);
      const arm = new THREE.Mesh(lampArmGeo, poleMat);
      arm.position.set(r.x + r.armDir * 0.75, 6.15, z);
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(r.x + r.armDir * 1.4, 0.14, z);
      halo.visible = false;
      const bulb = new THREE.Mesh(bulbGeo, warmBulbMat);
      bulb.position.set(r.x + r.armDir * 1.45, 6.0, z);
      bulb.visible = false;
      scene.add(post, arm, halo, bulb);
      lampGlowMeshes.push(halo, bulb);
    }
  }

  // Yellow-black roadside bollards + wooden fruit/flower handcarts!
  const bollardY = new THREE.MeshStandardMaterial({ color: 0xf6c927, roughness: 0.65 });
  const bollardB = new THREE.MeshStandardMaterial({ color: 0x1a1d20, roughness: 0.75 });
  const bollardSpots: Array<[number, number]> = [
    [-688.8, 36], [-688.8, 42], [-671.2, 18], [-671.2, 24],
    [-688.8, 92], [-671.2, 70], [1188.5, 178], [1188.5, 186],
    [688.8, -168], [688.8, -176],
  ];
  for (const [bx, bz] of bollardSpots) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.45, 7), bollardB);
    base.position.set(bx, 0.22, bz);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.45, 7), bollardY);
    top.position.set(bx, 0.66, bz);
    scene.add(base, top);
  }

  // Wooden Indian vegetable / flower handcarts along lively bazaar sidewalks
  const cartWood = new THREE.MeshStandardMaterial({ color: 0x7c4e28, roughness: 0.85 });
  const fruitColors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0xa855f7];
  const handcarts: Array<[number, number, number]> = [
    [-690.2, 52, 0],
    [-669.8, 40, Math.PI],
    [-690.2, 336, 0],
    [689.8, -182, Math.PI],
    [1189.2, 168, Math.PI],
  ];
  for (let i = 0; i < handcarts.length; i++) {
    const [hx, hz, ry] = handcarts[i];
    const cart = new THREE.Group();
    cart.position.set(hx, 0.16, hz);
    cart.rotation.y = ry;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.95), cartWood);
    bed.position.y = 0.85;
    for (const sx of [-0.45, 0.45]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 10), poleMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 1.15, 0.4, 0);
      cart.add(wheel);
    }
    for (let k = 0; k < 5; k++) {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.22, 0.44),
        new THREE.MeshStandardMaterial({ color: fruitColors[(i + k) % fruitColors.length], roughness: 0.78 }),
      );
      crate.position.set((k % 2 === 0 ? -0.26 : 0.26), 1.02, -0.58 + Math.floor(k / 2) * 0.56);
      cart.add(crate);
    }
    scene.add(cart);
  }

  // Quiet-zone hospital & church signboards
  for (const qz of QUIET_ZONES) {
    const sg = new THREE.Group();
    sg.position.set(qz.x + 11.2, 3.8, qz.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.8, 6), poleMat);
    pole.position.y = -1.9;
    const color = qz.kind === 'hospital' ? '#1e40af' : '#6d28d9';
    const label = qz.kind === 'hospital' ? 'HOSPITAL · NO HORN' : 'CHURCH · QUIET ZONE';
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.05),
      new THREE.MeshBasicMaterial({ map: signTexture(label, color, '#fff5cc'), side: THREE.DoubleSide }),
    );
    sg.add(pole, board);
    scene.add(sg);
  }

  return {
    kattaLightsGroup,
    driverJoints,
    policeOfficers,
    buntingMeshes,
    umbrellaMeshes,
    update: (dt, worldTime, hour24, isRaining, px, pz) => {
      // Katta fairy lights shine from 5:30 PM until dawn or during rain!
      const h = ((hour24 % 24) + 24) % 24;
      const kattaLit = h >= 17.5 || h < 6 || isRaining;
      kattaLightsGroup.visible = kattaLit;

      // Animate Katta drivers only when reasonably near
      if ((px - KATTA_LOCATION.x) ** 2 + (pz - KATTA_LOCATION.z) ** 2 < 140 * 140) {
        for (const d of driverJoints) {
          d.phase += dt * 1.9;
          animateHumanPedestrian(d.joints, d.phase, d.mode);
        }
      }

      // Animate uniformed police officers
      for (const cop of policeOfficers) {
        if ((px - cop.x) ** 2 + (pz - cop.z) ** 2 < 120 * 120) {
          cop.phase += dt * 1.4;
          animateHumanPedestrian(cop.joints, cop.phase, 'idle');
        }
      }

      // Subtle breeze sway on festive street buntings
      const sway = Math.sin(worldTime * 2.1) * 0.035;
      for (const b of buntingMeshes) {
        b.rotation.x = sway;
      }
    },
  };
}

/**
 * Attaches live 3D Mumbai-Auto-style cosmetics (Hood Color tint, Hanging Garland,
 * Painted Rear Bumper Motto) to the player's Auto-Rickshaw / vehicle!
 */
export function applyAutoCosmeticsToMesh(
  root: THREE.Group,
  vehicleClass: 'bike' | 'auto' | 'pajero',
  hoodColorId: string,
  garlandId: string,
  mottoId: string,
): void {
  const prev = root.getObjectByName('pushpaAutoCosmetics');
  if (prev) root.remove(prev);

  const hood = HOOD_COLORS.find((h) => h.id === hoodColorId) ?? HOOD_COLORS[0];
  const garland = GARLANDS.find((g) => g.id === garlandId) ?? GARLANDS[0];
  const motto = BUMPER_MOTTOS.find((m) => m.id === mottoId) ?? BUMPER_MOTTOS[0];

  const grp = new THREE.Group();
  grp.name = 'pushpaAutoCosmetics';

  // Apply canopy/hood tint to auto hood if applicable
  if (vehicleClass === 'auto') {
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = (o as THREE.Mesh).material;
        if (m instanceof THREE.MeshStandardMaterial && (o.name.toLowerCase().includes('hood') || o.name.toLowerCase().includes('roof') || o.name.toLowerCase().includes('canopy'))) {
          m.color.setHex(hood.hex);
        }
      }
    });

    // Painted rear bumper motto plate!
    const mottoTex = canvasTexture(256, 52, (g, w, h) => {
      g.fillStyle = '#f6c927';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#b91c1c';
      g.lineWidth = 4;
      g.strokeRect(3, 3, w - 6, h - 6);
      g.fillStyle = '#181414';
      g.font = 'bold 20px "Barlow Condensed", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(motto.text.toUpperCase(), w / 2, h / 2);
    });
    const mottoPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 0.22),
      new THREE.MeshBasicMaterial({ map: mottoTex, side: THREE.DoubleSide }),
    );
    mottoPlate.position.set(0, 0.62, 1.38);
    grp.add(mottoPlate);

    // Classic decorative red/gold woven tassels (latkans) hanging off the rear bumper corners
    const tasselMatR = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });
    const tasselMatG = new THREE.MeshStandardMaterial({ color: 0xf6c927, roughness: 0.5 });
    for (const sx of [-0.66, 0.66]) {
      const t1 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 6), tasselMatR);
      t1.position.set(sx, 0.44, 1.36);
      t1.rotation.x = Math.PI;
      const t2 = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), tasselMatG);
      t2.position.set(sx, 0.54, 1.36);
      grp.add(t1, t2);
    }
  }

  // Hanging Garland (Marigold / Mogra / Shells) on Auto & Pajero & Bike!
  if (garland.id !== 'none') {
    const gMat1 = new THREE.MeshStandardMaterial({ color: garland.colorHex, roughness: 0.65 });
    const gMat2 = new THREE.MeshStandardMaterial({ color: garland.accentHex, roughness: 0.65 });
    const beadCount = 9;
    const width = vehicleClass === 'pajero' ? 1.05 : vehicleClass === 'auto' ? 0.88 : 0.42;
    const yBase = vehicleClass === 'pajero' ? 1.62 : vehicleClass === 'auto' ? 1.54 : 0.96;
    const zBase = vehicleClass === 'pajero' ? -2.02 : vehicleClass === 'auto' ? -1.18 : -0.62;
    for (let i = 0; i < beadCount; i++) {
      const t = i / (beadCount - 1);
      const x = -width * 0.5 + t * width;
      const sag = Math.sin(t * Math.PI) * (vehicleClass === 'bike' ? 0.08 : 0.16);
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(vehicleClass === 'bike' ? 0.032 : 0.048, 7, 6),
        i % 2 === 0 ? gMat1 : gMat2,
      );
      bead.position.set(x, yBase - sag, zBase);
      grp.add(bead);
    }
  }

  root.add(grp);
}
