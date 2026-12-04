import * as THREE from 'three';
import { BuildingPlacement, UpgradeLevels } from './types';
import { ProceduralTexturePack } from './textures';

export interface PlowTruckRig {
  root: THREE.Group;
  bodyTiltGroup: THREE.Group;
  bladePivot: THREE.Group;
  bladeMesh: THREE.Mesh;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  beaconGroup: THREE.Group;
  beaconSecondary: THREE.Group;
  exhaustStacks: THREE.Group;
  saltSpinner: THREE.Group;
  saltGlow: THREE.Mesh;
  frontWheels: THREE.Group[];
  rearWheels: THREE.Group[];
  rimRings: THREE.Mesh[];
  applyUpgrades: (upgrades: UpgradeLevels) => void;
}

/**
 * Builds a 12-part cozy vintage cherry-red snowplow truck with bottom-center pivot (y = 0).
 * Forward axis is +Z (plow blade mounted at +Z nose).
 */
export function createPlowTruck(textures: ProceduralTexturePack): PlowTruckRig {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  // Materials with strong roughness/metalness contrast
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xd93f34,
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x252c37,
    roughness: 0.55,
    metalness: 0.65,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x21344a,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x8f5d38,
    roughness: 0.82,
    metalness: 0.02,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    roughness: 0.9,
    metalness: 0.05,
  });
  const amberLightMat = new THREE.MeshStandardMaterial({
    color: 0xffb733,
    emissive: 0xff9500,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.1,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffdf85,
    emissiveIntensity: 1.7,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xd92626,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    map: textures.bladeHazard,
    roughness: 0.36,
    metalness: 0.62,
  });
  const saltHopperMat = new THREE.MeshStandardMaterial({
    color: 0xe69f24,
    roughness: 0.42,
    metalness: 0.25,
  });
  const studRingMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.3,
    metalness: 0.78,
  });

  // Ground contact shadow plane directly beneath the truck
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 4.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.035;
  root.add(shadowPlane);

  // 1. Forged steel lower chassis frame
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.34, 3.25), chassisMat);
  chassis.position.set(0, 0.56, -0.05);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyTiltGroup.add(chassis);

  // 2. Front hood & fenders
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.52, 1.05), paintMat);
  hood.position.set(0, 0.94, 0.98);
  hood.castShadow = true;
  hood.receiveShadow = true;
  bodyTiltGroup.add(hood);

  // Chrome radiator grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.36, 0.08), chromeMat);
  grille.position.set(0, 0.92, 1.52);
  bodyTiltGroup.add(grille);

  // Warm headlights (left & right)
  for (const sx of [-0.58, 0.58]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 14), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(sx, 0.96, 1.52);
    bodyTiltGroup.add(hl);
  }

  // 3. Cozy rounded-feel cab + windshield + roof cap
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.95, 1.18), paintMat);
  cab.position.set(0, 1.48, 0.02);
  cab.castShadow = true;
  cab.receiveShadow = true;
  bodyTiltGroup.add(cab);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.24), chromeMat);
  cabRoof.position.set(0, 1.98, 0.02);
  cabRoof.castShadow = true;
  bodyTiltGroup.add(cabRoof);

  // Windshield + side glass
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.48, 0.08), glassMat);
  windshield.position.set(0, 1.56, 0.6);
  bodyTiltGroup.add(windshield);

  const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.44, 0.82), glassMat);
  sideWindows.position.set(0, 1.56, 0.02);
  bodyTiltGroup.add(sideWindows);

  // 4. Flatbed + wooden side slats + rear taillights
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.36, 1.32), paintMat);
  bed.position.set(0, 0.92, -1.16);
  bed.castShadow = true;
  bed.receiveShadow = true;
  bodyTiltGroup.add(bed);

  for (const sx of [-0.78, 0.78]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.32, 1.26), woodMat);
    rail.position.set(sx, 1.24, -1.16);
    rail.castShadow = true;
    bodyTiltGroup.add(rail);
  }

  for (const sx of [-0.62, 0.62]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), taillightMat);
    tl.position.set(sx, 0.88, -1.82);
    bodyTiltGroup.add(tl);
  }

  // 5. Rear Salt Spreader Hopper + spinning disc (activates visually with salt upgrade)
  const saltHopper = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.32, 0.64, 6), saltHopperMat);
  saltHopper.position.set(0, 1.34, -1.15);
  saltHopper.castShadow = true;
  bodyTiltGroup.add(saltHopper);

  const saltSpinner = new THREE.Group();
  saltSpinner.position.set(0, 0.64, -1.88);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 12), chromeMat);
  saltSpinner.add(disc);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.05), chassisMat);
    fin.rotation.y = (i * Math.PI) / 4;
    saltSpinner.add(fin);
  }
  const saltGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.44, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  saltGlow.rotation.x = -Math.PI / 2;
  saltGlow.position.y = -0.35;
  saltGlow.visible = false;
  saltSpinner.add(saltGlow);
  bodyTiltGroup.add(saltSpinner);

  // 6. Roof Rotating Amber Hazard Beacons
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0, 2.08, 0.05);
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 14), chassisMat);
  const beaconDome = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.22, 14), amberLightMat);
  beaconDome.position.y = 0.14;
  beaconGroup.add(beaconBase, beaconDome);
  bodyTiltGroup.add(beaconGroup);

  // Secondary dual lightbar wings (shown when boost upgrade >= 2)
  const beaconSecondary = new THREE.Group();
  beaconSecondary.position.set(0, 2.08, 0.05);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 0.22), chassisMat);
  beaconSecondary.add(bar);
  for (const sx of [-0.46, 0.46]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.2, 12), amberLightMat);
    pod.position.set(sx, 0.12, 0);
    beaconSecondary.add(pod);
  }
  beaconSecondary.visible = false;
  bodyTiltGroup.add(beaconSecondary);

  // 7. Twin Chrome Exhaust Stacks (shown when engine upgrade >= 1)
  const exhaustStacks = new THREE.Group();
  for (const sx of [-0.88, 0.88]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 1.25, 10), chromeMat);
    pipe.position.set(sx, 1.55, -0.58);
    pipe.castShadow = true;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.18, 10), chromeMat);
    tip.position.set(sx, 2.2, -0.62);
    tip.rotation.x = -0.35;
    exhaustStacks.add(pipe, tip);
  }
  exhaustStacks.visible = false;
  bodyTiltGroup.add(exhaustStacks);

  // 8. Four Detailed Wheels (rubber tire + metallic hub + optional studded amber rim)
  const frontWheels: THREE.Group[] = [];
  const rearWheels: THREE.Group[] = [];
  const rimRings: THREE.Mesh[] = [];

  const wheelPositions: Array<[number, number, boolean]> = [
    [-0.88, 0.96, true],
    [0.88, 0.96, true],
    [-0.88, -1.12, false],
    [0.88, -1.12, false],
  ];

  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.37, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const ringGeo = new THREE.TorusGeometry(0.32, 0.045, 8, 16);
  ringGeo.rotateY(Math.PI / 2);

  for (const [wx, wz, isFront] of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.42, wz);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, chromeMat);

    const studRing = new THREE.Mesh(ringGeo, studRingMat);
    studRing.position.x = wx < 0 ? -0.17 : 0.17;
    studRing.visible = false;
    rimRings.push(studRing);

    spinGroup.add(tire, hub, studRing);
    pivot.add(spinGroup);
    root.add(pivot);

    if (isFront) frontWheels.push(pivot);
    else rearWheels.push(pivot);
  }

  // 9. Curved Beveled Steel Snowplow Blade (ExtrudeGeometry C-scoop) + Hydraulic Mount
  const bladePivot = new THREE.Group();
  bladePivot.position.set(0, 0.44, 1.72);
  bodyTiltGroup.add(bladePivot);

  // Hydraulic push struts
  for (const sx of [-0.46, 0.46]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.62), chassisMat);
    strut.position.set(sx, 0.06, -0.2);
    bladePivot.add(strut);
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.46, 8), chromeMat);
    piston.rotation.x = Math.PI / 2;
    piston.position.set(sx, 0.22, -0.12);
    bladePivot.add(piston);
  }

  // Curved scoop cross-section extruded along X
  const scoopShape = new THREE.Shape();
  scoopShape.moveTo(0, -0.38);
  scoopShape.quadraticCurveTo(-0.34, 0.02, 0.08, 0.56);
  scoopShape.lineTo(0.22, 0.56);
  scoopShape.quadraticCurveTo(-0.16, 0.04, 0.15, -0.38);
  scoopShape.closePath();

  const bladeWidthBase = 2.65;
  const scoopGeo = new THREE.ExtrudeGeometry(scoopShape, {
    depth: bladeWidthBase,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 10,
  });
  // Center along extrusion Z then rotate so width runs along X and concave scoop faces +Z
  scoopGeo.translate(0, 0, -bladeWidthBase / 2);
  scoopGeo.rotateY(-Math.PI / 2);
  scoopGeo.computeBoundingBox();
  const sBox = scoopGeo.boundingBox;
  if (sBox && scoopGeo.attributes.position && scoopGeo.attributes.uv) {
    const posAttr = scoopGeo.attributes.position as THREE.BufferAttribute;
    const uvAttr = scoopGeo.attributes.uv as THREE.BufferAttribute;
    const spanX = Math.max(0.001, sBox.max.x - sBox.min.x);
    const spanY = Math.max(0.001, sBox.max.y - sBox.min.y);
    for (let i = 0; i < posAttr.count; i++) {
      const u = (posAttr.getX(i) - sBox.min.x) / spanX;
      const v = (posAttr.getY(i) - sBox.min.y) / spanY;
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;
  }

  const bladeMesh = new THREE.Mesh(scoopGeo, bladeMat);
  bladeMesh.position.set(0, 0.06, 0.25);
  bladeMesh.castShadow = true;
  bladeMesh.receiveShadow = true;
  bladePivot.add(bladeMesh);

  // Angled snow-wing side guards (unlocked at Blade Lv 2+)
  const wingGeo = new THREE.BoxGeometry(0.65, 0.82, 0.12);
  const leftWing = new THREE.Mesh(wingGeo, bladeMat);
  leftWing.position.set(-1.55, 0.08, 0.36);
  leftWing.rotation.y = 0.42;
  leftWing.castShadow = true;
  leftWing.visible = false;

  const rightWing = new THREE.Mesh(wingGeo, bladeMat);
  rightWing.position.set(1.55, 0.08, 0.36);
  rightWing.rotation.y = -0.42;
  rightWing.castShadow = true;
  rightWing.visible = false;

  bladePivot.add(leftWing, rightWing);

  const applyUpgrades = (upgrades: UpgradeLevels) => {
    const bladeScaleX = 1 + upgrades.blade * 0.21;
    bladeMesh.scale.set(bladeScaleX, 1 + upgrades.blade * 0.05, 1);
    const wingOffset = (bladeWidthBase * bladeScaleX) / 2 + 0.16;
    leftWing.position.x = -wingOffset;
    rightWing.position.x = wingOffset;
    leftWing.visible = upgrades.blade >= 2;
    rightWing.visible = upgrades.blade >= 2;

    exhaustStacks.visible = upgrades.engine >= 1;
    beaconSecondary.visible = upgrades.boost >= 2;
    saltGlow.visible = upgrades.salt >= 1;
    for (const ring of rimRings) {
      ring.visible = upgrades.tires >= 1;
    }
  };

  return {
    root,
    bodyTiltGroup,
    bladePivot,
    bladeMesh,
    leftWing,
    rightWing,
    beaconGroup,
    beaconSecondary,
    exhaustStacks,
    saltSpinner,
    saltGlow,
    frontWheels,
    rearWheels,
    rimRings,
    applyUpgrades,
  };
}

export interface CottageBuildResult {
  group: THREE.Group;
  chimneyTop: THREE.Vector3;
}

/**
 * Builds a 7-part cozy snow-capped alpine cottage/shop with bottom-center pivot.
 */
export function createCottage(
  cfg: BuildingPlacement,
  textures: ProceduralTexturePack,
): CottageBuildResult {
  const group = new THREE.Group();
  group.position.set(cfg.x, 0, cfg.z);
  group.rotation.y = cfg.rotation;

  const { w, d, h } = cfg;

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x626b78,
    roughness: 0.9,
    metalness: 0.05,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: cfg.wallColor,
    roughness: 0.84,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: cfg.roofColor,
    roughness: 0.78,
    metalness: 0.06,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    map: textures.snowAlbedo,
    roughness: 0.88,
    metalness: 0.02,
    color: 0xf6f9ff,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3c24,
    roughness: 0.82,
  });
  const winMat = new THREE.MeshStandardMaterial({
    map: textures.cottageWindows,
    emissiveMap: textures.cottageWindows,
    emissive: new THREE.Color(0xffc966),
    emissiveIntensity: 0.95,
    roughness: 0.22,
    metalness: 0.1,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0x9b4d3e,
    roughness: 0.88,
  });

  // 1. Stone foundation plinth
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.55, d + 0.25), stoneMat);
  foundation.position.y = 0.275;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  group.add(foundation);

  // 2. Main walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  walls.position.y = 0.55 + h / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // 3. Timber corner beams
  for (const sx of [-w / 2, w / 2]) {
    for (const sz of [-d / 2, d / 2]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.08, 0.24), woodMat);
      beam.position.set(sx, 0.55 + h / 2, sz);
      group.add(beam);
    }
  }

  // 4. Pitched Roof (ExtrudeGeometry triangle prism) + Snow Blanket Cap
  const roofHeight = Math.min(2.6, Math.max(1.7, w * 0.36));
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-(w / 2 + 0.45), 0);
  roofShape.lineTo(0, roofHeight);
  roofShape.lineTo(w / 2 + 0.45, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: d + 0.7,
    bevelEnabled: false,
  });
  roofGeo.translate(0, 0, -(d + 0.7) / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.55 + h - 0.05;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Snow blanket cap sitting atop the pitched roof
  const snowShape = new THREE.Shape();
  snowShape.moveTo(-(w / 2 + 0.5), 0.02);
  snowShape.lineTo(0, roofHeight + 0.34);
  snowShape.lineTo(w / 2 + 0.5, 0.02);
  snowShape.lineTo(w / 2 + 0.38, -0.14);
  snowShape.lineTo(0, roofHeight + 0.04);
  snowShape.lineTo(-(w / 2 + 0.38), -0.14);
  snowShape.closePath();

  const snowGeo = new THREE.ExtrudeGeometry(snowShape, {
    depth: d + 0.82,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  snowGeo.translate(0, 0, -(d + 0.82) / 2);
  const snowCap = new THREE.Mesh(snowGeo, snowCapMat);
  snowCap.position.y = 0.55 + h + 0.02;
  snowCap.castShadow = true;
  snowCap.receiveShadow = true;
  group.add(snowCap);

  // 5. Brick Chimney + Snow Rim
  const chimX = w * 0.24;
  const chimZ = -d * 0.16;
  const chimH = roofHeight + 1.1;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, chimH, 0.75), brickMat);
  chimney.position.set(chimX, 0.55 + h + chimH / 2 - 0.2, chimZ);
  chimney.castShadow = true;
  group.add(chimney);

  const chimRim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.9), snowCapMat);
  chimRim.position.set(chimX, 0.55 + h + chimH - 0.2, chimZ);
  group.add(chimRim);

  // 6. Glowing Cozy Windows on front & side facades
  const winW = 0.95;
  const winH = 1.05;
  const winGeo = new THREE.PlaneGeometry(winW, winH);
  const winY = 0.55 + h * 0.56;

  // Front windows (+Z)
  for (const wx of [-w * 0.27, w * 0.27]) {
    const winMesh = new THREE.Mesh(winGeo, winMat);
    winMesh.position.set(wx, winY, d / 2 + 0.03);
    group.add(winMesh);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.2, 0.12, 0.18), snowCapMat);
    sill.position.set(wx, winY - winH / 2 - 0.04, d / 2 + 0.08);
    group.add(sill);
  }
  // Side windows (+X and -X)
  for (const side of [-1, 1]) {
    const winMesh = new THREE.Mesh(winGeo, winMat);
    winMesh.rotation.y = (side * Math.PI) / 2;
    winMesh.position.set(side * (w / 2 + 0.03), winY, 0);
    group.add(winMesh);
  }

  // 7. Wooden front door + cozy awning (for bakery/post/lodge)
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.12), woodMat);
  door.position.set(0, 0.55 + 0.825, d / 2 + 0.02);
  group.add(door);

  if (cfg.style === 'bakery' || cfg.style === 'post') {
    const awningColor = cfg.style === 'bakery' ? 0xc94238 : 0x2d6a6a;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.68, 0.16, 0.88),
      new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.7 }),
    );
    awning.position.set(0, 0.55 + 1.88, d / 2 + 0.42);
    awning.rotation.x = 0.26;
    awning.castShadow = true;
    group.add(awning);
  }

  // Compute world-space chimney top for cozy smoke puffs
  group.updateMatrixWorld(true);
  const chimneyTop = new THREE.Vector3(chimX, 0.55 + h + chimH - 0.05, chimZ);
  chimneyTop.applyMatrix4(group.matrixWorld);

  return { group, chimneyTop };
}

/**
 * Builds a 4-part snow-dusted alpine spruce tree with bottom-center pivot.
 */
export function createPineTree(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.92 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x244c3c, roughness: 0.86 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f6fd, roughness: 0.88 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.15, 7), trunkMat);
  trunk.position.y = 0.575;
  trunk.castShadow = true;
  group.add(trunk);

  const tiers: Array<[number, number, number]> = [
    [1.45, 1.85, 1.55],
    [1.12, 1.65, 2.55],
    [0.74, 1.4, 3.45],
  ];
  for (const [r, h, y] of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), foliageMat);
    cone.position.y = y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);

    const snowTip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, h * 0.48, 7), snowMat);
    snowTip.position.y = y + h * 0.28;
    group.add(snowTip);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Builds a 4-part cozy cast-iron alpine streetlamp with warm glowing lantern.
 */
export function createStreetLamp(): THREE.Group {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x232b36,
    roughness: 0.45,
    metalness: 0.75,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffb84d,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf3f7fc, roughness: 0.88 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.42, 8), ironMat);
  base.position.y = 0.21;
  base.castShadow = true;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.2, 8), ironMat);
  pole.position.y = 1.9;
  pole.castShadow = true;

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 6), glowMat);
  lantern.position.y = 3.65;

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.26, 6), ironMat);
  cap.position.y = 3.98;
  const capSnow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.14, 6), snowMat);
  capSnow.position.y = 4.06;

  group.add(base, pole, lantern, cap, capSnow);
  return group;
}

/**
 * Builds a 6-part snow-dusted parked town sedan (collision hazard along curbs).
 */
export function createParkedCar(colorHex = 0x3b6998): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.35,
    metalness: 0.15,
    clearcoat: 0.65,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x243447, roughness: 0.15 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1f25, roughness: 0.9 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf2f7fd, roughness: 0.9 });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.56, 3.1), bodyMat);
  lower.position.y = 0.54;
  lower.castShadow = true;
  lower.receiveShadow = true;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.52, 1.56), bodyMat);
  cabin.position.set(0, 1.04, -0.1);
  cabin.castShadow = true;

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.36, 1.24), glassMat);
  glass.position.set(0, 1.02, -0.1);

  // Cozy snow mound resting on roof & hood
  const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.16, 1.38), snowMat);
  roofSnow.position.set(0, 1.34, -0.1);
  const hoodSnow = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 0.85), snowMat);
  hoodSnow.position.set(0, 0.86, 0.98);

  group.add(lower, cabin, glass, roofSnow, hoodSnow);

  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
  wGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.78, 0.92],
    [0.78, 0.92],
    [-0.78, -0.92],
    [0.78, -0.92],
  ]) {
    const wheel = new THREE.Mesh(wGeo, tireMat);
    wheel.position.set(wx, 0.32, wz);
    group.add(wheel);
  }

  return group;
}

/**
 * Builds a 5-part cozy snowman with carrot nose, crimson scarf, and top hat.
 */
export function createSnowman(): THREE.Group {
  const group = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf5f9ff, roughness: 0.9 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xc93b32, roughness: 0.78 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x222832, roughness: 0.65 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf27d24, roughness: 0.6 });

  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), snowMat);
  b1.position.y = 0.48;
  b1.castShadow = true;

  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), snowMat);
  b2.position.y = 1.18;
  b2.castShadow = true;

  const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), snowMat);
  b3.position.y = 1.72;
  b3.castShadow = true;

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 8, 14), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.48;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 8), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.72, 0.34);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 12), hatMat);
  brim.position.y = 1.96;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.32, 12), hatMat);
  crown.position.y = 2.12;

  group.add(b1, b2, b3, scarf, nose, brim, crown);
  return group;
}

/**
 * Builds a 2-part cast-iron snow-topped street bollard.
 */
export function createBollard(): THREE.Group {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2a3340,
    roughness: 0.48,
    metalness: 0.7,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x7a4800,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.92, 10), ironMat);
  post.position.y = 0.46;
  post.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.16, 10), stripeMat);
  band.position.y = 0.72;
  group.add(post, band);
  return group;
}
