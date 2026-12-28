import * as THREE from 'three';
import { PajeroMaterials } from './materials';

export interface InteriorRig {
  group: THREE.Group;
  steeringWheel: THREE.Group;
  gearLever: THREE.Group;
  transferLever: THREE.Group;
}

function buildSeat(mats: PajeroMaterials, isDriverSide = false): THREE.Group {
  const seat = new THREE.Group();

  // Steel mounting rails
  const railGeo = new THREE.BoxGeometry(0.035, 0.045, 0.44);
  const railL = new THREE.Mesh(railGeo, mats.chassisIron);
  railL.position.set(-0.18, 0.025, 0);
  const railR = railL.clone();
  railR.position.x = 0.18;
  seat.add(railL, railR);

  // Lower seat base cushion
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.48), mats.leatherTan);
  base.position.set(0, 0.12, 0.01);
  base.castShadow = true;
  base.receiveShadow = true;
  seat.add(base);

  // Side thigh bolsters
  const bolsterGeo = new THREE.BoxGeometry(0.08, 0.135, 0.46);
  const bolL = new THREE.Mesh(bolsterGeo, mats.leatherTan);
  bolL.position.set(-0.22, 0.15, 0.01);
  bolL.rotation.z = 0.16;
  const bolR = bolL.clone();
  bolR.position.x = 0.22;
  bolR.rotation.z = -0.16;
  seat.add(bolL, bolR);

  // Reclined backrest
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.16, -0.2);
  backGroup.rotation.x = -0.17;

  const backMain = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.56, 0.11), mats.leatherTan);
  backMain.position.set(0, 0.28, 0);
  backMain.castShadow = true;
  backGroup.add(backMain);

  const sideBolGeo = new THREE.BoxGeometry(0.085, 0.54, 0.145);
  const sbL = new THREE.Mesh(sideBolGeo, mats.leatherTan);
  sbL.position.set(-0.22, 0.28, 0.025);
  sbL.rotation.y = 0.22;
  const sbR = sbL.clone();
  sbR.position.x = 0.22;
  sbR.rotation.y = -0.22;
  backGroup.add(sbL, sbR);

  // Backrest dark shell panel
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.03), mats.dashCharcoal);
  shell.position.set(0, 0.28, -0.055);
  backGroup.add(shell);

  // Headrest dual chrome posts
  const postGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.12, 8);
  const postL = new THREE.Mesh(postGeo, mats.chrome);
  postL.position.set(-0.08, 0.6, 0);
  const postR = postL.clone();
  postR.position.x = 0.08;
  backGroup.add(postL, postR);

  // Contoured headrest
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), mats.leatherTan);
  head.position.set(0, 0.68, 0.015);
  head.rotation.x = 0.08;
  backGroup.add(head);

  // Optional subtle inner armrest
  const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.28), mats.leatherTan);
  armrest.position.set(isDriverSide ? 0.26 : -0.26, 0.22, 0.14);
  backGroup.add(armrest);

  seat.add(backGroup);
  return seat;
}

export function buildDoorCard(mats: PajeroMaterials, isLeftSide: boolean, isRear: boolean): THREE.Group {
  const card = new THREE.Group();
  const sign = isLeftSide ? -1 : 1; // points inward into cabin
  const len = isRear ? 0.84 : 0.96;

  // Main charcoal molded door panel
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.5, len), mats.dashCharcoal);
  base.position.set(sign * 0.035, -0.02, 0);
  card.add(base);

  // Tan leather center insert matching seats
  const leatherInsert = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.22, len - 0.12), mats.leatherTan);
  leatherInsert.position.set(sign * 0.056, 0.04, 0);
  card.add(leatherInsert);

  // Wood accent trim strip
  const wood = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, len - 0.16), mats.woodTrim);
  wood.position.set(sign * 0.058, 0.17, 0);
  card.add(wood);

  // Padded armrest
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, isRear ? 0.36 : 0.44), mats.leatherTan);
  arm.position.set(sign * 0.075, -0.05, isRear ? 0.04 : 0.06);
  card.add(arm);

  // Chrome interior door handle
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.1), mats.chrome);
  handle.position.set(sign * 0.066, 0.1, isRear ? 0.22 : 0.24);
  card.add(handle);

  // Lower door speaker grille
  const speaker = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.015, 16), mats.matteBlack);
  speaker.rotation.z = Math.PI / 2;
  speaker.position.set(sign * 0.062, -0.15, isRear ? -0.16 : -0.22);
  card.add(speaker);

  // Bottom storage map pocket
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, isRear ? 0.38 : 0.48), mats.dashCharcoal);
  pocket.position.set(sign * 0.064, -0.2, 0.08);
  card.add(pocket);

  return card;
}

export function buildInterior(mats: PajeroMaterials): InteriorRig {
  const group = new THREE.Group();
  group.name = 'interior';

  // Cabin carpeted floor pan
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 2.86), mats.carpetDark);
  floor.position.set(0, 0.56, -0.34);
  floor.receiveShadow = true;
  group.add(floor);

  // Central transmission tunnel
  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 2.0), mats.carpetDark);
  tunnel.position.set(0, 0.65, 0.08);
  group.add(tunnel);

  // Front firewall carpet bulkhead
  const firewall = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.72, 0.08), mats.dashCharcoal);
  firewall.position.set(0, 0.9, 1.06);
  group.add(firewall);

  // Rear cargo floor raised slightly
  const cargoFloor = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 1.02), mats.carpetDark);
  cargoFloor.position.set(0, 0.62, -1.28);
  group.add(cargoFloor);

  // Rear wheel well inner carpet tubs
  const tubGeo = new THREE.BoxGeometry(0.24, 0.34, 0.76);
  const tubL = new THREE.Mesh(tubGeo, mats.dashCharcoal);
  tubL.position.set(0.62, 0.78, -1.26);
  const tubR = tubL.clone();
  tubR.position.x = -0.62;
  group.add(tubL, tubR);

  // Dashboard (Right-Hand Drive — Indian AP 07 spec: driver on -X!)
  const dash = new THREE.Group();
  dash.position.set(0, 1.04, 0.86);

  // Upper charcoal cowl
  const dashTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 0.44), mats.dashCharcoal);
  dashTop.position.set(0, 0.12, 0.02);
  dash.add(dashTop);

  // Lower saddle-brown leather dash fascia
  const dashLower = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.24, 0.36), mats.leatherTan);
  dashLower.position.set(0, -0.06, 0.02);
  dash.add(dashLower);

  // Center wood-grain console bezel
  const centerStack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.38), mats.woodTrim);
  centerStack.position.set(0, -0.03, -0.02);
  dash.add(centerStack);

  // Stereo head unit & HVAC dials
  const stereo = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.04), mats.matteBlack);
  stereo.position.set(0, 0.05, -0.2);
  dash.add(stereo);

  const dialGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.03, 14);
  for (let i = -1; i <= 1; i++) {
    const dial = new THREE.Mesh(dialGeo, mats.chrome);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(i * 0.075, -0.07, -0.2);
    dash.add(dial);
  }

  // Classic Pajero top center inclinometer / altimeter triple pod!
  const pod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.095, 0.18), mats.dashCharcoal);
  pod.position.set(0, 0.22, -0.02);
  dash.add(pod);
  const podFace = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.065), mats.gaugeScreen);
  podFace.rotation.y = Math.PI;
  podFace.position.set(0, 0.22, -0.112);
  dash.add(podFace);

  // Instrument cluster hood on driver side (-X)
  const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), mats.dashCharcoal);
  binnacle.position.set(-0.4, 0.18, -0.06);
  dash.add(binnacle);

  const gaugePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.13), mats.gaugeScreen);
  gaugePlane.rotation.y = Math.PI;
  gaugePlane.position.set(-0.4, 0.145, -0.165);
  dash.add(gaugePlane);

  // Passenger grab bar on dash (+X)
  const pGrab = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 10), mats.dashCharcoal);
  pGrab.rotation.z = Math.PI / 2;
  pGrab.position.set(0.42, 0.07, -0.18);
  dash.add(pGrab);

  // Steering column (driver side -X)
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.28, 12), mats.dashCharcoal);
  column.rotation.x = Math.PI / 2 - 0.32;
  column.position.set(-0.4, 0.04, -0.2);
  dash.add(column);

  // 4-Spoke Rigged Steering Wheel
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.4, 0.09, -0.34);
  steeringWheel.rotation.x = -0.32;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.02, 12, 32), mats.leatherTan);
  steeringWheel.add(rim);

  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.045), mats.dashCharcoal);
  steeringWheel.add(hub);

  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.01, 6), mats.redDiamond);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(0, 0, -0.025);
  steeringWheel.add(badge);

  // Spokes
  const spokeAngles = [0.22, Math.PI - 0.22, -Math.PI * 0.35, -Math.PI * 0.65];
  for (const a of spokeAngles) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.026, 0.02), mats.dashCharcoal);
    spoke.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0);
    spoke.rotation.z = a;
    steeringWheel.add(spoke);
  }
  dash.add(steeringWheel);

  // Foot pedals under driver side (-X)
  const pedalGeo = new THREE.BoxGeometry(0.045, 0.075, 0.015);
  [-0.51, -0.4, -0.31].forEach((px) => {
    const p = new THREE.Mesh(pedalGeo, mats.matteBlack);
    p.position.set(px, -0.34, 0.08);
    p.rotation.x = -0.35;
    dash.add(p);
  });

  group.add(dash);

  // Center Console Box & Levers
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.72), mats.dashCharcoal);
  consoleBox.position.set(0, 0.74, 0.32);
  group.add(consoleBox);

  const armrestPad = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.06, 0.36), mats.leatherTan);
  armrestPad.position.set(0, 0.9, 0.14);
  group.add(armrestPad);

  // Main Gear Shifter
  const gearLever = new THREE.Group();
  gearLever.position.set(-0.04, 0.86, 0.56);
  const boot = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 8), mats.dashCharcoal);
  boot.position.y = 0.05;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.18, 8), mats.chrome);
  shaft.position.y = 0.13;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), mats.leatherTan);
  knob.position.y = 0.23;
  gearLever.add(boot, shaft, knob);
  group.add(gearLever);

  // Super Select 4WD Transfer Case Shifter
  const transferLever = new THREE.Group();
  transferLever.position.set(0.055, 0.86, 0.54);
  const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.14, 8), mats.chrome);
  tShaft.position.y = 0.09;
  const tKnob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), mats.matteBlack);
  tKnob.position.y = 0.16;
  transferLever.add(tShaft, tKnob);
  group.add(transferLever);

  // Handbrake lever
  const handbrake = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.22, 8), mats.matteBlack);
  handbrake.position.set(-0.06, 0.92, 0.35);
  handbrake.rotation.x = 0.95;
  group.add(handbrake);

  // Front Bucket Seats
  const driverSeat = buildSeat(mats, true);
  driverSeat.position.set(-0.4, 0.6, 0.14);
  group.add(driverSeat);

  const passengerSeat = buildSeat(mats, false);
  passengerSeat.position.set(0.4, 0.6, 0.14);
  group.add(passengerSeat);

  // Rear 2nd-Row Bench Seat
  const rearBench = new THREE.Group();
  rearBench.position.set(0, 0.64, -0.74);

  const rCushion = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.48), mats.leatherTan);
  rCushion.position.set(0, 0.1, 0);
  rCushion.castShadow = true;
  rearBench.add(rCushion);

  const rBack = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.54, 0.12), mats.leatherTan);
  rBack.position.set(0, 0.41, -0.2);
  rBack.rotation.x = -0.14;
  rBack.castShadow = true;
  rearBench.add(rBack);

  const rArmrest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.09), mats.leatherTan);
  rArmrest.position.set(0, 0.36, -0.14);
  rArmrest.rotation.x = -0.14;
  rearBench.add(rArmrest);

  [-0.44, 0.44].forEach((hx) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.1), mats.leatherTan);
    h.position.set(hx, 0.74, -0.24);
    rearBench.add(h);
  });
  group.add(rearBench);

  // 3rd-Row Side-Facing Jump Seats (authentic Pajero cargo bench)
  const buildJumpSeat = (sideSign: number) => {
    const js = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.62), mats.leatherTan);
    base.position.set(0, 0.08, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.6), mats.leatherTan);
    back.position.set(sideSign * 0.15, 0.26, 0);
    js.add(base, back);
    return js;
  };
  const jumpL = buildJumpSeat(1);
  jumpL.position.set(0.46, 0.78, -1.32);
  const jumpR = buildJumpSeat(-1);
  jumpR.position.set(-0.46, 0.78, -1.32);
  group.add(jumpL, jumpR);

  // Roof Headliner, Sun Visors, Rearview Mirror & Dome Light
  const liner = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.04, 2.52), mats.headliner);
  liner.position.set(0, 1.79, -0.44);
  group.add(liner);

  const visorGeo = new THREE.BoxGeometry(0.42, 0.025, 0.15);
  [-0.36, 0.36].forEach((vx) => {
    const visor = new THREE.Mesh(visorGeo, mats.headliner);
    visor.position.set(vx, 1.74, 0.66);
    visor.rotation.x = 0.16;
    group.add(visor);
  });

  // Interior rearview mirror
  const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 8), mats.matteBlack);
  mirrorStem.position.set(0, 1.7, 0.74);
  const mirrorBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.03), mats.matteBlack);
  mirrorBody.position.set(0, 1.65, 0.72);
  group.add(mirrorStem, mirrorBody);

  // Interior dome light
  const dome = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.1), mats.domeLight);
  dome.position.set(0, 1.76, -0.05);
  group.add(dome);

  return { group, steeringWheel, gearLever, transferLever };
}
