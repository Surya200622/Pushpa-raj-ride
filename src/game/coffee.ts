import * as THREE from 'three';

const _v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function easeQuintic(t: number, a: number, b: number): number {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * u * (10 + u * (-15 + 6 * u));
}

export const COFFEE_BREAK_DURATION = 4.6;

export interface CoffeePoseFn {
  (
    t: number,
    parking?: number,
    menuOpen?: boolean,
    refuelStand?: boolean,
    drinkColor?: number,
    frothColor?: number,
  ): void;
}

export function createCoffeePose(bike: THREE.Object3D): CoffeePoseFn {
  const rider = bike.getObjectByName('rider');
  const torso = bike.getObjectByName('riderTorso');
  const head = bike.getObjectByName('riderHead');
  const visor = bike.getObjectByName('riderVisor');
  const leftArm = bike.getObjectByName('riderArmL');
  const rightArm = bike.getObjectByName('riderArmR');
  const ulL = bike.getObjectByName('UpperLeg_L');
  const ulR = bike.getObjectByName('UpperLeg_R');
  const llL = bike.getObjectByName('LowerLeg_L');
  const llR = bike.getObjectByName('LowerLeg_R');
  const ftL = bike.getObjectByName('Foot_L');
  const ftR = bike.getObjectByName('Foot_R');

  const initRiderPos = rider ? rider.position.clone() : new THREE.Vector3();
  const initRiderRot = rider ? rider.rotation.clone() : new THREE.Euler();
  const initTorso = torso ? torso.rotation.clone() : new THREE.Euler();
  const initHead = head ? head.rotation.clone() : new THREE.Euler();
  const initVisor = visor ? visor.rotation.clone() : new THREE.Euler();
  const initLArm = leftArm ? leftArm.rotation.clone() : new THREE.Euler();
  const initRArm = rightArm ? rightArm.rotation.clone() : new THREE.Euler();

  // Traditional stainless-steel / brass Davara & Tumbler
  const cup = new THREE.Group();
  cup.name = 'kovaiCoffee';
  bike.add(cup);
  cup.visible = false;

  const steel = new THREE.MeshStandardMaterial({
    color: 0xd9dde0,
    roughness: 0.22,
    metalness: 0.88,
  });
  const coffeeMat = new THREE.MeshStandardMaterial({
    color: 0x6f3e1b,
    roughness: 0.35,
    metalness: 0.05,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xf4e4c4,
    roughness: 0.85,
    metalness: 0.0,
  });

  // Davara saucer base
  const davara = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.038, 0.045, 20), steel);
  davara.position.y = -0.035;
  cup.add(davara);
  // Tumbler
  const tumbler = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.033, 0.098, 20), steel);
  tumbler.position.y = 0.016;
  cup.add(tumbler);
  // Liquid & froth (dynamically recolored per ordered drink!)
  const brew = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.039, 0.014, 18), coffeeMat);
  brew.position.y = 0.058;
  cup.add(brew);
  const froth = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.009, 18), foamMat);
  froth.position.y = 0.066;
  cup.add(froth);

  const isAuto = Boolean(bike.getObjectByName('pushpaAutoGlbSlot'));
  const isPajero = Boolean(bike.getObjectByName('pushpaPajeroGlbSlot'));
  // Standing rider coordinates relative to parked bike/auto/Pajero (left bay side)
  const standX = isPajero ? -1.68 : isAuto ? -1.06 : -0.78;
  const standZ = isPajero ? -0.10 : isAuto ? -0.18 : 0.14;
  const finalStandX = initRiderPos.x + standX;
  const finalStandZ = initRiderPos.z + standZ;
  const handHoldPos = _v(finalStandX + 0.08, 1.18, finalStandZ - 0.18);
  const mouthStandPos = _v(finalStandX + 0.04, 1.56, finalStandZ - 0.06);
  const trayPos = _v(isPajero ? -1.58 : isAuto ? -1.35 : -1.12, 1.24, isPajero ? -0.05 : isAuto ? -0.05 : 0.22);

  let dismountBlend = 0;

  return (
    t: number,
    parking = 0,
    menuOpen = false,
    refuelStand = false,
    drinkColor = 0x6f3e1b,
    frothColor = 0xf4e4c4,
  ) => {
    coffeeMat.color.setHex(drinkColor);
    foamMat.color.setHex(frothColor);

    const activeStop = menuOpen || refuelStand || t > 0;
    const targetDismount = menuOpen || refuelStand
      ? 1
      : t > 0
      ? t < 3.6
        ? 1
        : 1 - easeQuintic(t, 3.6, COFFEE_BREAK_DURATION)
      : 0;

    // Smoothly step off and back onto the bike
    dismountBlend += (targetDismount - dismountBlend) * 0.14;
    if (!activeStop && dismountBlend < 0.01) {
      dismountBlend = 0;
      cup.visible = parking > 0;
      if (parking > 0) {
        cup.position.copy(trayPos);
        cup.rotation.set(0, 0, 0);
      }
      if (rider) {
        rider.position.copy(initRiderPos);
        rider.rotation.copy(initRiderRot);
      }
      if (torso) torso.rotation.copy(initTorso);
      if (head) head.rotation.copy(initHead);
      if (visor) visor.rotation.copy(initVisor);
      if (leftArm) leftArm.rotation.copy(initLArm);
      if (rightArm) rightArm.rotation.copy(initRArm);
      return;
    }

    const dm = dismountBlend;
    const hop = Math.sin(dm * Math.PI) * 0.14; // small arc stepping leg over saddle

    // Move entire rider cleanly off to stand on the bay beside the parked bike
    if (rider) {
      rider.position.set(
        initRiderPos.x + standX * dm,
        initRiderPos.y + 0.08 * dm + hop,
        initRiderPos.z + standZ * dm,
      );
      // Turn slightly toward the coffee stall / camera while standing; keep upright counteracting bike kickstand tilt
      const yawStand = refuelStand ? -0.9 : 0.48;
      rider.rotation.set(0, initRiderRot.y + yawStand * dm, -0.14 * dm);
    }

    // Straighten both legs into a relaxed standing stance on the ground when dismounted
    if (dm > 0.02) {
      const standHipX = 0.02;
      const standKneeX = -0.05;
      if (ulL) ulL.rotation.set(ulL.rotation.x + (standHipX - ulL.rotation.x) * dm, 0, ulL.rotation.z + (-0.06 - ulL.rotation.z) * dm, 'XYZ');
      if (ulR) ulR.rotation.set(ulR.rotation.x + (standHipX - ulR.rotation.x) * dm, 0, ulR.rotation.z + (0.06 - ulR.rotation.z) * dm, 'XYZ');
      if (llL) llL.rotation.set(llL.rotation.x + (standKneeX - llL.rotation.x) * dm, 0, 0, 'XYZ');
      if (llR) llR.rotation.set(llR.rotation.x + (standKneeX - llR.rotation.x) * dm, 0, 0, 'XYZ');
      if (ftL) ftL.rotation.set(0.03 * dm, 0, 0.06 * dm, 'XYZ');
      if (ftR) ftR.rotation.set(0.03 * dm, 0, -0.06 * dm, 'XYZ');
    }

    // Flip helmet visor up when stopped at stall or bunk
    if (visor) {
      visor.rotation.x = initVisor.x - 1.25 * dm;
    }

    if (refuelStand) {
      cup.visible = false;
      if (torso) torso.rotation.set(0.05, -0.12, 0);
      if (head) head.rotation.set(0.18, -0.25, 0);
      if (leftArm) leftArm.rotation.set(0.35, 0.1, -0.18);
      if (rightArm) rightArm.rotation.set(0.65, -0.2, 0.15);
      return;
    }

    if (menuOpen && !t) {
      // Standing beside bike browsing the Coffee Shop drinks menu
      cup.visible = true;
      cup.position.copy(trayPos);
      cup.rotation.set(0, 0, 0);
      if (torso) torso.rotation.set(0.02, 0.12, 0);
      if (head) head.rotation.set(-0.04, 0.2, 0);
      if (leftArm) leftArm.rotation.set(0.28, 0.08, -0.2);
      if (rightArm) rightArm.rotation.set(0.12, 0, 0.12);
      return;
    }

    // Drinking animation timeline (t: 0 .. 4.6 s)
    const reach = easeQuintic(t, 0.35, 1.05) * (1 - easeQuintic(t, 3.25, 3.85));
    const sip = easeQuintic(t, 1.15, 1.75) * (1 - easeQuintic(t, 2.7, 3.25));
    const tilt = easeQuintic(t, 1.65, 2.05) * (1 - easeQuintic(t, 2.35, 2.75));

    if (torso) {
      torso.rotation.set(0.03 - 0.08 * tilt, 0.18 * dm, 0);
    }
    if (head) {
      head.rotation.set(-0.04 - 0.22 * sip - 0.18 * tilt, 0.12 * dm, 0);
    }
    if (leftArm) {
      leftArm.rotation.set(
        0.22 + 0.52 * reach + 0.68 * sip,
        0.16 * dm,
        -0.22 - 0.28 * reach,
      );
    }
    if (rightArm) {
      rightArm.rotation.set(0.14 + 0.06 * sip, 0, 0.1);
    }

    cup.visible = t > 0 && t < 3.95;
    if (cup.visible) {
      const hold = trayPos.clone().lerp(handHoldPos, reach);
      hold.y += 0.08 * Math.sin(reach * Math.PI);
      hold.lerp(mouthStandPos, sip);
      hold.y += 0.025 * tilt;
      cup.position.copy(hold);
      cup.rotation.z = -0.18 * sip - 0.78 * tilt;
    }
  };
}
