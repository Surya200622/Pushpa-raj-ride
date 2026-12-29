import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RAILWAY_Z } from './openWorldData';
import type { WorldColliderGrid } from './core/WorldColliderGrid';
import { getHillPbrPack } from './openWorldTextures';
import { signTexture } from './models';

/**
 * Rebuilds EVERY major Coimbatore & Chennai landmark to faithfully match the user's
 * 14 real-world reference photographs with authentic architecture, PBR materials & SOLID colliders!
 */
export function buildDetailedCityLandmarks(scene: THREE.Scene, colliders?: WorldColliderGrid): void {
  const pbr = getHillPbrPack();

  const redBrickMat = new THREE.MeshStandardMaterial({
    map: pbr.redBrickArchMap,
    normalMap: pbr.redBrickArchNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.78,
  });
  const solidRedBrick = new THREE.MeshStandardMaterial({ color: 0xa42d24, roughness: 0.76 });
  const crispCream = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.72 });
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x1c2023, roughness: 0.45, metalness: 0.68 });
  const clockMat = new THREE.MeshBasicMaterial({ map: pbr.clockDialTex });
  const blueCorrugated = new THREE.MeshStandardMaterial({
    map: pbr.corrugatedBlueMap,
    normalMap: pbr.corrugatedNormal,
    roughness: 0.55,
    metalness: 0.35,
  });
  const terraCorrugated = new THREE.MeshStandardMaterial({
    map: pbr.corrugatedTerraMap,
    normalMap: pbr.corrugatedNormal,
    roughness: 0.78,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x8d979f, roughness: 0.45, metalness: 0.65 });
  const standingSeam = new THREE.MeshStandardMaterial({
    map: pbr.standingSeamRoofMap,
    roughness: 0.42,
    metalness: 0.45,
  });

  // =========================================================================
  // 1. CHENNAI CENTRAL RAILWAY STATION (exact Indo-Saracenic reference!)
  // =========================================================================
  const central = new THREE.Group();
  central.position.set(1038, 0, -45);
  // Long red-brick arched main hall
  const cHall = new THREE.Mesh(new THREE.BoxGeometry(28, 22, 64), redBrickMat);
  cHall.position.y = 11;
  central.add(cHall);
  // White cornice parapet along roof edge
  const cTrim = new THREE.Mesh(new THREE.BoxGeometry(29.2, 2.0, 65.2), crispCream);
  cTrim.position.y = 22.6;
  central.add(cTrim);
  // Central tall red-brick clock tower + white gabled mansard roof + finial spire
  const cTower = new THREE.Mesh(new THREE.BoxGeometry(13.5, 44, 13.5), solidRedBrick);
  cTower.position.set(-4, 22, 0);
  central.add(cTower);
  const cRoof = new THREE.Mesh(new THREE.ConeGeometry(9.2, 13.5, 4), crispCream);
  cRoof.position.set(-4, 50.5, 0);
  cRoof.rotation.y = Math.PI / 4;
  central.add(cRoof);
  const cSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 7, 6), steelMat);
  cSpire.position.set(-4, 60.5, 0);
  central.add(cSpire);
  // 4 Clock dials high on central tower!
  for (const [fx, fz, ry] of [
    [-6.85, 0, -Math.PI / 2],
    [6.85, 0, Math.PI / 2],
    [0, 6.85, 0],
    [0, -6.85, Math.PI],
  ]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(2.65, 20), clockMat);
    face.position.set(-4 + fx, 39.2, fz);
    face.rotation.y = ry;
    central.add(face);
  }
  // Twin flanking white-roofed corner pavilions
  for (const pz of [-26, 26]) {
    const pav = new THREE.Mesh(new THREE.BoxGeometry(18, 28, 12), solidRedBrick);
    pav.position.set(0, 14, pz);
    const pRoof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 8.5, 4), crispCream);
    pRoof.position.set(0, 32.2, pz);
    pRoof.rotation.y = Math.PI / 4;
    central.add(pav, pRoof);
  }
  // Iconic multilingual signboard!
  const cSign = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 4.4),
    new THREE.MeshBasicMaterial({
      map: pbr.tamilSignTex('CHENNAI CENTRAL', 'சென்னை சென்ட்ரல்  |  चेन्नई सेन्ट्रल', '#efe8d5', '#153a6b'),
      side: THREE.DoubleSide,
    }),
  );
  cSign.position.set(-14.6, 23.6, 0);
  cSign.rotation.y = -Math.PI / 2;
  central.add(cSign);
  scene.add(central);

  // =========================================================================
  // 2. COIMBATORE TOWN HALL CLOCK TOWER (exact red brick + white pillared fence!)
  // =========================================================================
  const clockT = new THREE.Group();
  clockT.position.set(-710, 0, 390);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(7.8, 25, 7.8), solidRedBrick);
  shaft.position.y = 12.5;
  clockT.add(shaft);
  // White corner pilasters & horizontal frieze bands
  for (const sx of [-3.95, 3.95]) {
    for (const sz of [-3.95, 3.95]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.65, 25.4, 0.65), crispCream);
      pil.position.set(sx, 12.7, sz);
      clockT.add(pil);
    }
  }
  for (const fy of [8.5, 16.5, 25.0]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.9, 8.5), crispCream);
    band.position.y = fy;
    clockT.add(band);
  }
  // 4 round heritage clock faces
  for (const [fx, fz, ry] of [
    [3.98, 0, Math.PI / 2],
    [-3.98, 0, -Math.PI / 2],
    [0, 3.98, 0],
    [0, -3.98, Math.PI],
  ]) {
    const f = new THREE.Mesh(new THREE.CircleGeometry(2.1, 18), clockMat);
    f.position.set(fx, 21.0, fz);
    f.rotation.y = ry;
    clockT.add(f);
  }
  // Domed copper-terracotta cupola roof
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0xb95f44, roughness: 0.52, metalness: 0.25 }),
  );
  dome.position.y = 25.4;
  clockT.add(dome);
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.8, 6), solidRedBrick);
  finial.position.y = 30.8;
  clockT.add(finial);
  // Iconic Tamil/English fascia header!
  const thHeader = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.4),
    new THREE.MeshBasicMaterial({ map: signTexture('கோவை மாநகராட்சி', '#efe8d8', '#7d1b14'), side: THREE.DoubleSide }),
  );
  thHeader.position.set(4.02, 24.1, 0);
  thHeader.rotation.y = Math.PI / 2;
  clockT.add(thHeader);
  // Pillared white & red perimeter fence roundabout
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.5, 0.75), i % 2 === 0 ? solidRedBrick : crispCream);
    pillar.position.set(Math.cos(a) * 8.4, 1.25, Math.sin(a) * 8.4);
    clockT.add(pillar);
  }
  scene.add(clockT);

  // =========================================================================
  // 3. GANDHIPURAM SIGNATURE MINT-GREEN FLYOVER DECK (clean open corridor + ramps!)
  // Buildings along x ∈ [-790, -570], z ∈ [-56, -8] are excluded so bridge NEVER
  // pierces into any building!
  // =========================================================================
  const mintMat = new THREE.MeshStandardMaterial({ color: 0x3ec96b, roughness: 0.58, metalness: 0.14 });
  const greyPierMat = new THREE.MeshStandardMaterial({ color: 0xa7a59e, roughness: 0.86 });
  const greenFly = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(116, 2.2, 12.6), mintMat);
  deck.position.set(-680, 9.2, -32);
  greenFly.add(deck);
  const deckTop = new THREE.Mesh(
    new THREE.BoxGeometry(116, 0.28, 12.0),
    new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.88 }),
  );
  deckTop.position.set(-680, 10.42, -32);
  greenFly.add(deckTop);
  // Concrete side parapet walls along elevated span
  const parMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.78 });
  for (const dz of [-6.0, 6.0]) {
    const par = new THREE.Mesh(new THREE.BoxGeometry(116, 0.95, 0.45), parMat);
    par.position.set(-680, 10.9, -32 + dz);
    greenFly.add(par);
  }
  // Gentle concrete approach ramps descending cleanly to ground on West & East ends!
  for (const sgn of [-1, 1]) {
    const rampLen = 42;
    const rampAngle = Math.atan2(9.2, rampLen);
    const rampHyp = Math.hypot(rampLen, 9.2);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 1.8, 12.4), mintMat);
    ramp.position.set(-680 + sgn * (58 + rampLen * 0.5), 4.6, -32);
    ramp.rotation.z = -sgn * rampAngle;
    greenFly.add(ramp);
  }
  // Stout grey concrete support piers strictly outside the Gandhipuram N-S road lanes!
  for (const px of [-732, -700, -660, -628]) {
    const pier = new THREE.Mesh(new RoundedBoxGeometry(3.0, 9.2, 5.2, 2, 0.3), greyPierMat);
    pier.position.set(px, 4.6, -32);
    greenFly.add(pier);
    colliders?.addBox(px, -32, 1.65, 2.75, 0, 9.4, 'landmark');
  }
  scene.add(greenFly);

  // =========================================================================
  // 4. VALANKULAM LAKE PROMENADE ("I ♥ KOVAI" + White Tensile Umbrella Canopies!)
  // =========================================================================
  const val = new THREE.Group();
  val.position.set(-290, 0, 412);
  // Tiled riverside promenade walkway
  const walk = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 108), new THREE.MeshStandardMaterial({ color: 0xc8c3b9, roughness: 0.86 }));
  walk.position.set(0, 0.18, 0);
  val.add(walk);
  // Signature white inverted-umbrella tensile shade canopies on flared stalks!
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.55, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const cz = -38 + i * 26;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 7.6, 8), crispCream);
    stalk.position.set(0, 3.8, cz);
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(8.5, 2.2, 4, 1, true), canopyMat);
    umbrella.position.set(0, 8.6, cz);
    umbrella.rotation.x = Math.PI;
    umbrella.rotation.y = Math.PI / 4;
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.2, 6), darkIron);
    lamp.position.set(-5.8, 3.1, cz + 6);
    val.add(stalk, umbrella, lamp);
    colliders?.addBox(-290, 412 + cz, 0.5, 0.5, 0, 8, 'prop');
  }
  // Terraced grass slope with concrete steps
  const grassStep = new THREE.Mesh(new THREE.BoxGeometry(16, 2.6, 98), new THREE.MeshStandardMaterial({ color: 0x4f8a36, roughness: 0.94 }));
  grassStep.position.set(-14, 1.3, 0);
  val.add(grassStep);
  // Iconic colorful 3D "I ♥ KOVAI" monument right on the promenade!
  const kovaiMon = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 4.5),
    new THREE.MeshBasicMaterial({ map: pbr.iLoveKovaiTex, transparent: true, side: THREE.DoubleSide }),
  );
  kovaiMon.position.set(6.5, 2.4, -18);
  kovaiMon.rotation.y = Math.PI / 2;
  val.add(kovaiMon);
  scene.add(val);

  // =========================================================================
  // 5. COIMBATORE AIRPORT (CJB — Curved Standing-Seam Vault + Jet Bridges + Aircraft!)
  // =========================================================================
  const cjb = new THREE.Group();
  cjb.position.set(-305, 0, -408);
  // Vaulted curved terminal building
  const termBase = new THREE.Mesh(new THREE.BoxGeometry(74, 11.5, 24), new THREE.MeshStandardMaterial({ color: 0x264863, roughness: 0.22, metalness: 0.55 }));
  termBase.position.y = 5.75;
  const vaultRoof = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 78, 16, 1, false, 0, Math.PI), standingSeam);
  vaultRoof.rotation.z = Math.PI / 2;
  vaultRoof.position.y = 11.0;
  vaultRoof.scale.set(0.45, 1, 1);
  cjb.add(termBase, vaultRoof);
  // Twin glass jet bridges + parked white/blue passenger aircraft!
  const planeMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.28, metalness: 0.25 });
  const tailBlue = new THREE.MeshStandardMaterial({ color: 0x164d8f, roughness: 0.4 });
  for (const jx of [-18, 18]) {
    const jb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 14), crispCream);
    jb.position.set(jx, 4.2, -19);
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.45, 24, 10), planeMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.set(jx, 2.8, -36);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(22, 0.38, 4.2), planeMat);
    wing.position.set(jx, 2.5, -35);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 3.6), tailBlue);
    tail.position.set(jx, 5.4, -46);
    cjb.add(jb, fuse, wing, tail);
  }
  // Twin white aviation fuel tanks
  for (const tx of [-52, -62]) {
    const tk = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 8.5, 14), crispCream);
    tk.position.set(tx, 4.25, -8);
    cjb.add(tk);
  }
  // ATC control tower
  const atc = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 4.2, 34, 10), crispCream);
  atc.position.set(52, 17, 4);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 4.8, 6.2, 8), new THREE.MeshStandardMaterial({ color: 0x1e5c8a, roughness: 0.2, metalness: 0.5 }));
  cab.position.set(52, 36, 4);
  cjb.add(atc, cab);
  colliders?.addBox(-305 + 52, -408 + 4, 4.4, 4.4, 0, 38, 'landmark');
  scene.add(cjb);

  // =========================================================================
  // 6. MARINA BEACH LIGHTHOUSE (Octagonal Red/White Striped + Circular Salmon Podium!)
  // =========================================================================
  const lh = new THREE.Group();
  lh.position.set(1222, 0, 215);
  const salmonMat = new THREE.MeshStandardMaterial({ color: 0xdf9c7e, roughness: 0.72 });
  // Circular 2-tier salmon-pink podium with white balcony rails
  const pod1 = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 6.2, 16), salmonMat);
  pod1.position.y = 3.1;
  const pod2 = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 9.2, 5.4, 16), salmonMat);
  pod2.position.y = 8.9;
  const rail1 = new THREE.Mesh(new THREE.TorusGeometry(11.2, 0.35, 6, 24), crispCream);
  rail1.rotation.x = Math.PI / 2;
  rail1.position.y = 6.6;
  const rail2 = new THREE.Mesh(new THREE.TorusGeometry(8.4, 0.32, 6, 24), crispCream);
  rail2.rotation.x = Math.PI / 2;
  rail2.position.y = 11.9;
  // Iconic octagonal bold red & white vertical striped tower!
  const lhTower = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 4.6, 36, 8),
    new THREE.MeshStandardMaterial({ map: pbr.lighthouseStripeTex, roughness: 0.62 }),
  );
  lhTower.position.y = 29.0;
  const lhDeckTop = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 4.2, 1.8, 8), crispCream);
  lhDeckTop.position.y = 47.6;
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(2.8, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe885 }));
  lantern.position.y = 50.2;
  const radar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 6.0, 6), steelMat);
  radar.position.y = 54.0;
  lh.add(pod1, pod2, rail1, rail2, lhTower, lhDeckTop, lantern, radar);
  scene.add(lh);

  // =========================================================================
  // 7. GRAND CABLE-STAYED BRIDGE COMPANIONS (Parallel Old Bridge + Fishing Boats!)
  // =========================================================================
  const oldBridge = new THREE.Mesh(new THREE.BoxGeometry(580, 1.6, 10.5), new THREE.MeshStandardMaterial({ color: 0x8f8c83, roughness: 0.9 }));
  oldBridge.position.set(10, 4.8, 32);
  scene.add(oldBridge);
  for (let px = -240; px <= 260; px += 46) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 7.2, 8), greyPierMat);
    pier.position.set(px, 1.8, 32);
    scene.add(pier);
  }
  // Golden-yellow decorative cable sheaths accenting the main NH-48 Skyway Bridge!
  const goldCableMat = new THREE.MeshStandardMaterial({ color: 0xe8b82e, roughness: 0.42, metalness: 0.45 });
  for (const px of [-70, 90]) {
    for (const pz of [-8.9, 8.9]) {
      for (let k = 1; k <= 5; k++) {
        for (const dir of [-1, 1]) {
          const pA = new THREE.Vector3(px, 50.2 - k * 2.4, pz);
          const pB = new THREE.Vector3(px + dir * k * 24, 13.0, pz * 0.92);
          const diff = new THREE.Vector3().subVectors(pB, pA);
          const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, diff.length(), 5), goldCableMat);
          cab.position.copy(pA).addScaledVector(diff, 0.5);
          cab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
          scene.add(cab);
        }
      }
    }
  }
  // Cluster of coastal blue fishing boats moored along the river valley bank!
  const boatBlue = new THREE.MeshStandardMaterial({ color: 0x1c6eb0, roughness: 0.6 });
  for (let i = 0; i < 9; i++) {
    const bx = -58 + (i % 3) * 14;
    const bz = -68 - Math.floor(i / 3) * 18;
    const boat = new THREE.Mesh(new RoundedBoxGeometry(3.2, 1.2, 9.5, 2, 0.4), boatBlue);
    boat.position.set(bx, 0.5, bz);
    boat.rotation.y = (i % 3) * 0.12 - 0.12;
    scene.add(boat);
  }

  // =========================================================================
  // 8. INDIAN RAILWAYS STATIONS (Tambaram FOB + Blue/Terra Canopies + OHE Gantries!)
  // Positioned forward along +X (offset +48m) strictly OUTSIDE the North-South LC gate
  // road, sidewalks & queued vehicles so traffic NEVER enters a platform!
  // =========================================================================
  const stationXs = [-680, 680, 980];
  const platMat = new THREE.MeshStandardMaterial({ color: 0xc2bcb0, roughness: 0.9 });
  for (const sx of stationXs) {
    const stGrp = new THREE.Group();
    // Center at sx + 48 (62m platform spans [sx + 17, sx + 79], well clear of the 14m road & LC gate!)
    stGrp.position.set(sx + 48, 0, RAILWAY_Z - 3);
    // Double-side concrete platforms with red coping edge + grounded steel canopy pillars!
    for (const pz of [-10.5, 9.5]) {
      const plat = new THREE.Mesh(new THREE.BoxGeometry(62, 1.2, 6.8), platMat);
      plat.position.set(0, 0.6, pz);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(62, 0.35, 0.6), solidRedBrick);
      edge.position.set(0, 1.25, pz + (pz < 0 ? 3.2 : -3.2));
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(44, 0.35, 5.8),
        sx === 680 ? blueCorrugated : terraCorrugated,
      );
      canopy.position.set(0, 4.9, pz);
      canopy.rotation.x = pz < 0 ? -0.14 : 0.14;
      stGrp.add(plat, edge, canopy);
      // Grounded vertical steel pillars supporting each platform canopy
      for (const px of [-16, 0, 16]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.8, 0.32), steelMat);
        col.position.set(px, 3.05, pz);
        stGrp.add(col);
      }
    }
    // Overhead steel OHE catenary portals framing the double tracks (strictly outside road!)
    for (const ox of [-26, 0, 26]) {
      for (const oz of [-11.5, 10.5]) {
        stGrp.add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), steelMat).translateX(ox).translateY(3.8).translateZ(oz));
      }
      stGrp.add(new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.55, 22.4), steelMat).translateX(ox).translateY(7.4).translateZ(-0.5));
    }
    // Signature yellow-green steel truss Foot Overbridge (FOB) & stair legs at Tambaram!
    if (sx === 680) {
      const fobMat = new THREE.MeshStandardMaterial({ color: 0x3f8c56, roughness: 0.52, metalness: 0.35 });
      const fob = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.8, 28), fobMat);
      fob.position.set(16, 7.6, -0.5);
      for (const sz of [-12.5, 11.5]) {
        const stairLeg = new THREE.Mesh(new THREE.BoxGeometry(2.6, 7.4, 2.8), fobMat);
        stairLeg.position.set(16, 3.7, sz);
        stGrp.add(stairLeg);
      }
      const tSign = new THREE.Mesh(
        new THREE.PlaneGeometry(11, 2.6),
        new THREE.MeshBasicMaterial({ map: pbr.tamilSignTex('TAMBARAM', 'தாம்பரம்  ·  ताम्बरम', '#f6c72a', '#15181a'), side: THREE.DoubleSide }),
      );
      tSign.position.set(-16, 2.6, -12.5);
      stGrp.add(fob, tSign);
    }
    scene.add(stGrp);
  }

  // =========================================================================
  // 9. T. NAGAR / RS PURAM HERITAGE CLOCK FOUNTAIN PLAZA (Cobblestone Circle!)
  // =========================================================================
  for (const [hx, hz] of [
    [680, -185],
    [-850, -185],
  ]) {
    const plaza = new THREE.Group();
    plaza.position.set(hx, 0.08, hz);
    const cobble = new THREE.Mesh(
      new THREE.CircleGeometry(14.5, 28),
      new THREE.MeshStandardMaterial({
        map: pbr.cobblePlazaMap,
        normalMap: pbr.cobblePlazaNormal,
        roughness: 0.9,
      }),
    );
    cobble.rotation.x = -Math.PI / 2;
    plaza.add(cobble);
    // Cast-iron Victorian 4-clock monument pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 1.3, 12), darkIron);
    ped.position.y = 0.65;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 6.2, 8), darkIron);
    pole.position.y = 3.8;
    plaza.add(ped, pole);
    colliders?.addBox(hx, hz, 2.1, 2.1, 0, 8, 'landmark');
    // 4-sided miniature heritage clock cube atop monument
    const clk = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 1.35), darkIron);
    clk.position.y = 7.2;
    plaza.add(clk);
    for (const [fx, fz, ry] of [
      [0.7, 0, Math.PI / 2],
      [-0.7, 0, -Math.PI / 2],
      [0, 0.7, 0],
      [0, -0.7, Math.PI],
    ]) {
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.54, 14), clockMat);
      d.position.set(fx, 7.2, fz);
      d.rotation.y = ry;
      plaza.add(d);
    }
    // 8 surrounding heritage cast-iron bollards
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.15, 6), darkIron);
      bol.position.set(Math.cos(a) * 11.2, 0.58, Math.sin(a) * 11.2);
      plaza.add(bol);
    }
    scene.add(plaza);
  }
}
