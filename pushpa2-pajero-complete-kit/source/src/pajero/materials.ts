import * as THREE from 'three';
import { PajeroTexturePack } from './textures';

export interface PajeroMaterials {
  paintRed: THREE.MeshPhysicalMaterial;
  paintBlack: THREE.MeshPhysicalMaterial;
  claddingSilver: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  gunmetalAlloy: THREE.MeshStandardMaterial;
  brushedGold: THREE.MeshStandardMaterial;
  matteBlack: THREE.MeshStandardMaterial;
  chassisIron: THREE.MeshStandardMaterial;
  aluminumSkid: THREE.MeshStandardMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  tireSidewall: THREE.MeshStandardMaterial;
  brakeDisc: THREE.MeshStandardMaterial;
  brakeCaliper: THREE.MeshStandardMaterial;
  glassTint: THREE.MeshPhysicalMaterial;
  glassWindshield: THREE.MeshPhysicalMaterial;
  leatherTan: THREE.MeshStandardMaterial;
  dashCharcoal: THREE.MeshStandardMaterial;
  carpetDark: THREE.MeshStandardMaterial;
  headliner: THREE.MeshStandardMaterial;
  woodTrim: THREE.MeshStandardMaterial;
  gaugeScreen: THREE.MeshStandardMaterial;
  headlightGlass: THREE.MeshStandardMaterial;
  rallyLightGlass: THREE.MeshStandardMaterial;
  roofLightGlass: THREE.MeshStandardMaterial;
  turnSignalAmber: THREE.MeshStandardMaterial;
  taillightLens: THREE.MeshStandardMaterial;
  brakeEmissive: THREE.MeshStandardMaterial;
  reverseLight: THREE.MeshStandardMaterial;
  grilleMesh: THREE.MeshStandardMaterial;
  redDiamond: THREE.MeshPhysicalMaterial;
  decalSunLeft: THREE.MeshPhysicalMaterial;
  decalSunRight: THREE.MeshPhysicalMaterial;
  decalSunHood: THREE.MeshPhysicalMaterial;
  decalPajeroLeft: THREE.MeshPhysicalMaterial;
  decalPajeroRight: THREE.MeshPhysicalMaterial;
  spareFace: THREE.MeshStandardMaterial;
  redHandprint: THREE.MeshBasicMaterial;
  licensePlate: THREE.MeshStandardMaterial;
  rearBadge: THREE.MeshStandardMaterial;
  domeLight: THREE.MeshStandardMaterial;
  engineRedCover: THREE.MeshStandardMaterial;
  engineAluminum: THREE.MeshStandardMaterial;
  engineRubberHose: THREE.MeshStandardMaterial;
  siliconeBlue: THREE.MeshStandardMaterial;
  batteryBody: THREE.MeshStandardMaterial;
  coolantBottle: THREE.MeshStandardMaterial;
  exhaustPipe: THREE.MeshStandardMaterial;
  all: THREE.Material[];
}

export function createPajeroMaterials(
  tex: PajeroTexturePack,
  isSoftwareGl: boolean
): PajeroMaterials {
  const paintRed = new THREE.MeshPhysicalMaterial({
    color: 0xc21b1b,
    metalness: 0.42,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
  });

  const paintBlack = new THREE.MeshPhysicalMaterial({
    color: 0x16171a,
    metalness: 0.48,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    envMapIntensity: 1.3,
  });

  const claddingSilver = new THREE.MeshPhysicalMaterial({
    color: 0xb0b5bc,
    metalness: 0.72,
    roughness: 0.28,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.2,
  });

  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xebeff4,
    metalness: 0.98,
    roughness: 0.08,
    clearcoat: 0.5,
    envMapIntensity: 1.5,
  });

  const gunmetalAlloy = new THREE.MeshStandardMaterial({
    color: 0x3b3f47,
    metalness: 0.85,
    roughness: 0.28,
    envMapIntensity: 1.2,
  });

  const brushedGold = new THREE.MeshStandardMaterial({
    color: 0xb29252,
    metalness: 0.88,
    roughness: 0.3,
    envMapIntensity: 1.25,
  });

  const matteBlack = new THREE.MeshStandardMaterial({
    color: 0x1c1e22,
    metalness: 0.15,
    roughness: 0.78,
  });

  const chassisIron = new THREE.MeshStandardMaterial({
    color: 0x24262b,
    metalness: 0.55,
    roughness: 0.68,
  });

  const aluminumSkid = new THREE.MeshStandardMaterial({
    color: 0x9aa2ab,
    metalness: 0.82,
    roughness: 0.36,
  });

  const tireRubber = new THREE.MeshStandardMaterial({
    color: 0x1f2125,
    map: tex.tireTreadColor,
    bumpMap: tex.tireTreadBump,
    bumpScale: 0.018,
    roughness: 0.92,
    metalness: 0.04,
  });

  const tireSidewall = new THREE.MeshStandardMaterial({
    color: 0x222428,
    map: tex.tireSidewall,
    roughness: 0.88,
    metalness: 0.04,
  });

  const brakeDisc = new THREE.MeshStandardMaterial({
    color: 0x8d9299,
    metalness: 0.92,
    roughness: 0.34,
  });

  const brakeCaliper = new THREE.MeshStandardMaterial({
    color: 0xa61d1d,
    metalness: 0.35,
    roughness: 0.42,
  });

  // Tinted automotive glass — keep depthWrite false so interior leather seats read cleanly
  const glassTint = new THREE.MeshPhysicalMaterial({
    color: 0x182026,
    metalness: 0.1,
    roughness: 0.06,
    transparent: true,
    opacity: isSoftwareGl ? 0.36 : 0.34,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.35,
  });

  const glassWindshield = new THREE.MeshPhysicalMaterial({
    color: 0x222d36,
    metalness: 0.08,
    roughness: 0.05,
    transparent: true,
    opacity: isSoftwareGl ? 0.3 : 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.4,
  });

  const leatherTan = new THREE.MeshStandardMaterial({
    color: 0x9b623b,
    map: tex.leatherColor,
    bumpMap: tex.leatherBump,
    bumpScale: 0.008,
    roughness: 0.68,
    metalness: 0.05,
  });

  const dashCharcoal = new THREE.MeshStandardMaterial({
    color: 0x24262b,
    roughness: 0.72,
    metalness: 0.08,
  });

  const carpetDark = new THREE.MeshStandardMaterial({
    color: 0x1b1c20,
    roughness: 0.96,
    metalness: 0.0,
  });

  const headliner = new THREE.MeshStandardMaterial({
    color: 0x2c2926,
    roughness: 0.92,
    metalness: 0.0,
  });

  const woodTrim = new THREE.MeshStandardMaterial({
    color: 0x4b2b18,
    roughness: 0.32,
    metalness: 0.1,
  });

  const gaugeScreen = new THREE.MeshStandardMaterial({
    map: tex.dashboardGauges,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex.dashboardGauges,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.05,
  });

  const headlightGlass = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.headlightLens,
    emissive: new THREE.Color(0xfff1d2),
    emissiveIntensity: 1.8,
    roughness: 0.12,
    metalness: 0.25,
  });

  const rallyLightGlass = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.headlightLens,
    emissive: new THREE.Color(0xfff0c2),
    emissiveIntensity: 1.4,
    roughness: 0.1,
    metalness: 0.3,
  });

  const roofLightGlass = new THREE.MeshStandardMaterial({
    color: 0xf4f6f8,
    map: tex.headlightLens,
    emissive: new THREE.Color(0xfff2cf),
    emissiveIntensity: 0.0,
    roughness: 0.1,
    metalness: 0.3,
  });

  const turnSignalAmber = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: new THREE.Color(0xff9400),
    emissiveIntensity: 0.0,
    roughness: 0.22,
    metalness: 0.15,
  });

  const taillightLens = new THREE.MeshStandardMaterial({
    map: tex.taillightLens,
    emissive: new THREE.Color(0xcc2020),
    emissiveIntensity: 0.5,
    roughness: 0.18,
    metalness: 0.12,
  });

  const brakeEmissive = new THREE.MeshStandardMaterial({
    color: 0x9b1414,
    emissive: new THREE.Color(0xff1e1e),
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const reverseLight = new THREE.MeshStandardMaterial({
    color: 0xd8dce0,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  const grilleMesh = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.grilleMesh,
    roughness: 0.55,
    metalness: 0.5,
  });

  const redDiamond = new THREE.MeshPhysicalMaterial({
    color: 0xd91c1c,
    metalness: 0.35,
    roughness: 0.2,
    clearcoat: 1.0,
  });

  const makeDecalMat = (map: THREE.CanvasTexture) =>
    new THREE.MeshPhysicalMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.22,
      metalness: 0.45,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

  const decalSunLeft = makeDecalMat(tex.flamingSunSideLeft);
  const decalSunRight = makeDecalMat(tex.flamingSunSideRight);
  const decalSunHood = makeDecalMat(tex.flamingSunHood);
  const decalPajeroLeft = makeDecalMat(tex.pajeroSideStripLeft);
  const decalPajeroRight = makeDecalMat(tex.pajeroSideStripRight);

  const spareFace = new THREE.MeshStandardMaterial({
    map: tex.spareTireFace,
    bumpMap: tex.spareTireBump,
    bumpScale: 0.012,
    metalness: 0.72,
    roughness: 0.32,
  });

  const redHandprint = new THREE.MeshBasicMaterial({
    map: tex.redHandprint,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    side: THREE.DoubleSide,
  });

  const licensePlate = new THREE.MeshStandardMaterial({
    map: tex.licensePlate,
    roughness: 0.38,
    metalness: 0.35,
  });

  const rearBadge = new THREE.MeshStandardMaterial({
    map: tex.rearBadge,
    roughness: 0.26,
    metalness: 0.78,
  });

  const domeLight = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: new THREE.Color(0xffd28a),
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });

  const engineRedCover = new THREE.MeshStandardMaterial({
    color: 0x9e1b1b,
    metalness: 0.3,
    roughness: 0.55,
  });

  const engineAluminum = new THREE.MeshStandardMaterial({
    color: 0xaab2ba,
    metalness: 0.82,
    roughness: 0.38,
  });

  const engineRubberHose = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.82,
    metalness: 0.05,
  });

  const siliconeBlue = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.48,
    metalness: 0.05,
  });

  const batteryBody = new THREE.MeshStandardMaterial({
    color: 0x1b1d22,
    roughness: 0.6,
    metalness: 0.1,
  });

  const coolantBottle = new THREE.MeshStandardMaterial({
    color: 0xd9e0c8,
    roughness: 0.35,
    transparent: true,
    opacity: 0.75,
  });

  const exhaustPipe = new THREE.MeshStandardMaterial({
    color: 0x6c6862,
    metalness: 0.72,
    roughness: 0.52,
  });

  const all: THREE.Material[] = [
    paintRed,
    paintBlack,
    claddingSilver,
    chrome,
    gunmetalAlloy,
    brushedGold,
    matteBlack,
    chassisIron,
    aluminumSkid,
    tireRubber,
    tireSidewall,
    brakeDisc,
    brakeCaliper,
    glassTint,
    glassWindshield,
    leatherTan,
    dashCharcoal,
    carpetDark,
    headliner,
    woodTrim,
    gaugeScreen,
    headlightGlass,
    rallyLightGlass,
    roofLightGlass,
    turnSignalAmber,
    taillightLens,
    brakeEmissive,
    reverseLight,
    grilleMesh,
    redDiamond,
    decalSunLeft,
    decalSunRight,
    decalSunHood,
    decalPajeroLeft,
    decalPajeroRight,
    spareFace,
    redHandprint,
    licensePlate,
    rearBadge,
    domeLight,
    engineRedCover,
    engineAluminum,
    engineRubberHose,
    siliconeBlue,
    batteryBody,
    coolantBottle,
    exhaustPipe,
  ];

  return {
    paintRed,
    paintBlack,
    claddingSilver,
    chrome,
    gunmetalAlloy,
    brushedGold,
    matteBlack,
    chassisIron,
    aluminumSkid,
    tireRubber,
    tireSidewall,
    brakeDisc,
    brakeCaliper,
    glassTint,
    glassWindshield,
    leatherTan,
    dashCharcoal,
    carpetDark,
    headliner,
    woodTrim,
    gaugeScreen,
    headlightGlass,
    rallyLightGlass,
    roofLightGlass,
    turnSignalAmber,
    taillightLens,
    brakeEmissive,
    reverseLight,
    grilleMesh,
    redDiamond,
    decalSunLeft,
    decalSunRight,
    decalSunHood,
    decalPajeroLeft,
    decalPajeroRight,
    spareFace,
    redHandprint,
    licensePlate,
    rearBadge,
    domeLight,
    engineRedCover,
    engineAluminum,
    engineRubberHose,
    siliconeBlue,
    batteryBody,
    coolantBottle,
    exhaustPipe,
    all,
  };
}
