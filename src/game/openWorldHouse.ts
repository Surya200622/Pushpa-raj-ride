import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { WorldColliderGrid } from './core/WorldColliderGrid';
import { canvasTexture, signTexture } from './models';

export const PUSHPA_HOUSE_POS = {
  /** Compound center (clean lot east of Gandhipuram Rd, north of Railway corridor) */
  cx: -644,
  cz: 111,
  /** Driveway exit straight onto Gandhipuram Rd (x=-680) */
  spawnX: -666.5,
  spawnZ: 111,
  spawnHeading: -Math.PI / 2, // Facing West toward Gandhipuram Rd!
  /** Interactive Garage trigger zone (open bay facing West) */
  garageTriggerX: -661.5,
  garageTriggerZ: 103.5,
  /** Interactive Villa front door trigger zone (Rest & refill energy/mood) */
  doorTriggerX: -661.5,
  doorTriggerZ: 119.5,
};

export interface PushpaHouseHandles {
  group: THREE.Group;
  garageRing: THREE.Mesh;
  doorRing: THREE.Mesh;
}

/**
 * Builds Pushpa Raj's Luxury 2-Story South Indian Villa + Open Double-Bay Vehicle Garage
 * right beside Gandhipuram Road (with wide driveway, glowing bay markers, rooftop pergola,
 * balcony crest, compound walls & open entrance gate!).
 */
export function buildPushpaRajHouseAndGarage(
  scene: THREE.Scene,
  colliders: WorldColliderGrid,
): PushpaHouseHandles {
  const grp = new THREE.Group();
  grp.position.set(PUSHPA_HOUSE_POS.cx, 0, PUSHPA_HOUSE_POS.cz);

  // Shared PBR Materials
  const ivoryWall = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.8 });
  const terraTrim = new THREE.MeshStandardMaterial({ color: 0xa63329, roughness: 0.72 });
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x1d2124, roughness: 0.45, metalness: 0.65 });
  const warmWood = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.68 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b932, roughness: 0.28, metalness: 0.78 });
  const garageFloorMat = new THREE.MeshStandardMaterial({ color: 0x4b5158, roughness: 0.62, metalness: 0.14 });
  const driveAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x3f444a, roughness: 0.86 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x3f7a32, roughness: 0.96 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1f364a, roughness: 0.14, metalness: 0.55 });
  const warmLamp = new THREE.MeshBasicMaterial({ color: 0xffe49c });
  const redToolMat = new THREE.MeshStandardMaterial({ color: 0xc82424, roughness: 0.45, metalness: 0.35 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6b28, roughness: 0.88 });

  // Custom Pushpa 2 Crest Plaque Texture
  const crestTex = canvasTexture(512, 160, (g, w, h) => {
    g.fillStyle = '#181312';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f2c12e';
    g.lineWidth = 8;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#e02a2a';
    g.font = '900 48px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.fillText('PUSHPA RAJ VILLA', w / 2, 68);
    g.fillStyle = '#ffe17a';
    g.font = '700 32px "Barlow Condensed", sans-serif';
    g.fillText('புஷ்பா ராஜ் இல்லம்  ·  THE RULE', w / 2, 122);
  });

  // 1. Compound Base Floor + Wide Driveway Connecting to Gandhipuram Road (x=-680)
  const yard = new THREE.Mesh(new THREE.BoxGeometry(44, 0.24, 38), lawnMat);
  yard.position.set(0, 0.0, 0);
  yard.receiveShadow = true;
  grp.add(yard);

  // Paved driveway connecting from compound interior straight West to Gandhipuram Rd curb!
  const driveway = new THREE.Mesh(new THREE.BoxGeometry(48, 0.26, 20), driveAsphaltMat);
  driveway.position.set(-14, 0.02, -4);
  driveway.receiveShadow = true;
  grp.add(driveway);

  // 2. Compound Perimeter Walls (back/East, North, South — wide OPEN front gate on West!)
  const wallH = 2.4;
  // Back East wall
  grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.65, wallH, 38), ivoryWall).translateX(21.6).translateY(wallH * 0.5));
  colliders.addBox(PUSHPA_HOUSE_POS.cx + 21.6, PUSHPA_HOUSE_POS.cz, 0.45, 19.2, 0, wallH + 1, 'building');
  // North wall
  grp.add(new THREE.Mesh(new THREE.BoxGeometry(44, wallH, 0.65), ivoryWall).translateZ(-18.6).translateY(wallH * 0.5));
  colliders.addBox(PUSHPA_HOUSE_POS.cx, PUSHPA_HOUSE_POS.cz - 18.6, 22.2, 0.45, 0, wallH + 1, 'building');
  // South wall
  grp.add(new THREE.Mesh(new THREE.BoxGeometry(44, wallH, 0.65), ivoryWall).translateZ(18.6).translateY(wallH * 0.5));
  colliders.addBox(PUSHPA_HOUSE_POS.cx, PUSHPA_HOUSE_POS.cz + 18.6, 22.2, 0.45, 0, wallH + 1, 'building');

  // Front Gate Pillars + Overhead Arch Signboard (wide 20m clear entrance!)
  for (const gz of [-14.2, 10.6]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 1.4), terraTrim);
    pil.position.set(-21.2, 2.6, gz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.45, 1.75), ivoryWall);
    cap.position.set(-21.2, 5.3, gz);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), warmLamp);
    globe.position.set(-21.2, 5.85, gz);
    grp.add(pil, cap, globe);
    colliders.addBox(PUSHPA_HOUSE_POS.cx - 21.2, PUSHPA_HOUSE_POS.cz + gz, 0.85, 0.85, 0, 6, 'landmark');
  }
  const shortWallN = new THREE.Mesh(new THREE.BoxGeometry(0.65, wallH, 4.4), ivoryWall);
  shortWallN.position.set(-21.2, wallH * 0.5, -16.6);
  const shortWallS = new THREE.Mesh(new THREE.BoxGeometry(0.65, wallH, 8.0), ivoryWall);
  shortWallS.position.set(-21.2, wallH * 0.5, 14.8);
  grp.add(shortWallN, shortWallS);

  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 25.8), terraTrim);
  gateBeam.position.set(-21.2, 5.2, -1.8);
  const gateSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 2.8),
    new THREE.MeshBasicMaterial({ map: crestTex, side: THREE.DoubleSide }),
  );
  gateSign.position.set(-21.95, 5.5, -1.8);
  gateSign.rotation.y = -Math.PI / 2;
  grp.add(gateBeam, gateSign);

  // 3. === 2-STORY LUXURY SOUTH INDIAN VILLA (South-East side of compound) ===
  const villaX = 8.5;
  const villaZ = 7.5;
  const villaW = 19.5;
  const villaD = 17.5;

  // Ground floor mass + First floor mass
  const gf = new THREE.Mesh(new RoundedBoxGeometry(villaW, 4.4, villaD, 2, 0.14), ivoryWall);
  gf.position.set(villaX, 2.2, villaZ);
  grp.add(gf);
  const ff = new THREE.Mesh(new RoundedBoxGeometry(villaW - 1.2, 4.2, villaD - 1.2, 2, 0.14), ivoryWall);
  ff.position.set(villaX + 0.6, 6.5, villaZ);
  grp.add(ff);

  // Terracotta cornice bands + roof parapet
  for (const fy of [4.35, 8.65]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(villaW + 0.9, 0.55, villaD + 0.9), terraTrim);
    band.position.set(villaX, fy, villaZ);
    grp.add(band);
  }
  // Solid AABB collider for main Villa building
  colliders.addBox(PUSHPA_HOUSE_POS.cx + villaX, PUSHPA_HOUSE_POS.cz + villaZ, villaW * 0.5, villaD * 0.5, 0, 12, 'building');

  // Grand West-facing Balcony + Wrought-Iron Railing + Villa Crest!
  const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.38, 12.2), terraTrim);
  balcFloor.position.set(villaX - villaW * 0.5 - 1.3, 4.4, villaZ);
  const balcRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 12.0), darkIron);
  balcRail.position.set(villaX - villaW * 0.5 - 2.8, 5.1, villaZ);
  const crestSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 2.2),
    new THREE.MeshBasicMaterial({ map: crestTex, side: THREE.DoubleSide }),
  );
  crestSign.position.set(villaX - villaW * 0.5 - 2.95, 5.2, villaZ);
  crestSign.rotation.y = -Math.PI / 2;
  grp.add(balcFloor, balcRail, crestSign);

  // Carved teak front door + flanking veranda pillars + warm porch lights!
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.0, 2.2), warmWood);
  door.position.set(villaX - villaW * 0.5 - 0.08, 1.65, villaZ);
  grp.add(door);
  for (const pz of [-2.4, 2.4]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.2, 8), terraTrim);
    col.position.set(villaX - villaW * 0.5 - 2.2, 2.1, villaZ + pz);
    const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), warmLamp);
    sconce.position.set(villaX - villaW * 0.5 - 0.25, 2.9, villaZ + pz * 0.65);
    grp.add(col, sconce);
  }
  // Windows on West & South facades
  for (const wy of [2.4, 6.6]) {
    for (const wz of [-5.2, 5.2]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.65, 2.4), glassMat);
      win.position.set(villaX - villaW * 0.5 - 0.05, wy, villaZ + wz);
      grp.add(win);
    }
  }
  // Rooftop wooden pergola + black water tank
  for (let px = -5; px <= 5; px += 2.5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 8.5), warmWood);
    beam.position.set(villaX + px, 10.6, villaZ);
    grp.add(beam);
  }
  grp.add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.8, 10), darkIron).translateX(villaX + 6).translateY(9.8).translateZ(villaZ + 5.5));

  // Decorative potted palms flanking villa doorway
  for (const pz of [-4.2, 4.2]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.38, 0.9, 8), terraTrim);
    pot.position.set(villaX - villaW * 0.5 - 2.0, 0.45, villaZ + pz);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), leafMat);
    bush.position.set(villaX - villaW * 0.5 - 2.0, 1.45, villaZ + pz);
    grp.add(pot, bush);
  }

  // 4. === OPEN DOUBLE-BAY VEHICLE GARAGE (North-West side, drive straight in from road!) ===
  const garX = 6.2;
  const garZ = -8.5;
  const garW = 19.0;
  const garD = 15.2;
  const garH = 4.6;

  // Epoxy-grey garage floor slab
  const garFloor = new THREE.Mesh(new THREE.BoxGeometry(garW, 0.28, garD), garageFloorMat);
  garFloor.position.set(garX, 0.04, garZ);
  garFloor.receiveShadow = true;
  grp.add(garFloor);

  // Back East wall & North/South side walls (West front is 100% WIDE OPEN to drive in!)
  grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, garH, garD), ivoryWall).translateX(garX + garW * 0.5).translateY(garH * 0.5).translateZ(garZ));
  colliders.addBox(PUSHPA_HOUSE_POS.cx + garX + garW * 0.5, PUSHPA_HOUSE_POS.cz + garZ, 0.4, garD * 0.5, 0, garH + 1, 'building');

  grp.add(new THREE.Mesh(new THREE.BoxGeometry(garW, garH, 0.6), ivoryWall).translateX(garX).translateY(garH * 0.5).translateZ(garZ - garD * 0.5));
  colliders.addBox(PUSHPA_HOUSE_POS.cx + garX, PUSHPA_HOUSE_POS.cz + garZ - garD * 0.5, garW * 0.5, 0.4, 0, garH + 1, 'building');

  grp.add(new THREE.Mesh(new THREE.BoxGeometry(garW, garH, 0.6), ivoryWall).translateX(garX).translateY(garH * 0.5).translateZ(garZ + garD * 0.5));
  colliders.addBox(PUSHPA_HOUSE_POS.cx + garX, PUSHPA_HOUSE_POS.cz + garZ + garD * 0.5, garW * 0.5, 0.4, 0, garH + 1, 'building');

  // Roof + Terracotta Fascia + Warm LED Strip Lights
  const garRoof = new THREE.Mesh(new THREE.BoxGeometry(garW + 1.4, 0.55, garD + 1.2), terraTrim);
  garRoof.position.set(garX, garH + 0.1, garZ);
  grp.add(garRoof);
  for (const lz of [-3.5, 3.5]) {
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.12, 0.45), warmLamp).translateX(garX).translateY(garH - 0.25).translateZ(garZ + lz));
  }

  // Red Mechanic Tool Cabinet & Gold Tire Rack inside garage back wall!
  grp.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.85, 3.8), redToolMat).translateX(garX + garW * 0.5 - 1.0).translateY(0.95).translateZ(garZ - 4.2));
  for (let i = 0; i < 4; i++) {
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.16, 6, 12), darkIron);
    tyre.position.set(garX + garW * 0.5 - 0.7, 2.5, garZ + 2.0 + i * 0.9);
    tyre.rotation.y = Math.PI / 2;
    grp.add(tyre);
  }

  // Prominent GARAGE Overhead Signboard facing West out onto Gandhipuram Road!
  const garSign = new THREE.Mesh(
    new THREE.PlaneGeometry(12.2, 2.1),
    new THREE.MeshBasicMaterial({ map: signTexture('PUSHPA RAJ GARAGE · [G] VEHICLES', '#154d38', '#ffe170'), side: THREE.DoubleSide }),
  );
  garSign.position.set(garX - garW * 0.5 - 0.85, garH + 1.25, garZ);
  garSign.rotation.y = -Math.PI / 2;
  grp.add(garSign);

  // Glowing interactive floor marker rings (Garage bay + Villa doorstep!)
  const garageRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.35, 28),
    new THREE.MeshBasicMaterial({ color: 0xf6c927, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }),
  );
  garageRing.rotation.x = -Math.PI / 2;
  garageRing.position.set(PUSHPA_HOUSE_POS.garageTriggerX - PUSHPA_HOUSE_POS.cx, 0.22, PUSHPA_HOUSE_POS.garageTriggerZ - PUSHPA_HOUSE_POS.cz);
  grp.add(garageRing);

  const doorRing = new THREE.Mesh(
    new THREE.RingGeometry(1.7, 2.2, 24),
    new THREE.MeshBasicMaterial({ color: 0x38ef7d, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
  );
  doorRing.rotation.x = -Math.PI / 2;
  doorRing.position.set(PUSHPA_HOUSE_POS.doorTriggerX - PUSHPA_HOUSE_POS.cx, 0.22, PUSHPA_HOUSE_POS.doorTriggerZ - PUSHPA_HOUSE_POS.cz);
  grp.add(doorRing);

  scene.add(grp);
  return { group: grp, garageRing, doorRing };
}
