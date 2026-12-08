import * as THREE from 'three';
import { createFloorTexture } from './materials';

export const SECOND_FLOOR_Y = 3.6;

function createNeonSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#14110f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  ctx.save();
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#fffbeb';
  ctx.font = '700 70px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, 126);
  ctx.restore();

  ctx.fillStyle = '#d4d4d8';
  ctx.font = '600 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, canvas.width / 2, 190);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addIndoorPlant(parent: THREE.Group, x: number, y: number, z: number, scale = 1) {
  const plant = new THREE.Group();
  plant.position.set(x, y, z);
  plant.scale.setScalar(scale);

  const potMat = new THREE.MeshStandardMaterial({ color: 0x443b35, roughness: 0.58, metalness: 0.14 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48, metalness: 0.05 });
  const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.44, metalness: 0.05 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.44, 14), potMat);
  pot.position.y = 0.22;
  pot.castShadow = true;
  plant.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 14), soilMat);
  soil.position.y = 0.43;
  plant.add(soil);

  const foliageOffsets: Array<[number, number, number, number, boolean]> = [
    [0, 0.78, 0, 0.31, false],
    [-0.16, 0.66, 0.12, 0.22, true],
    [0.17, 0.69, -0.1, 0.23, false],
    [0.06, 0.94, 0.06, 0.2, true],
  ];
  for (const [fx, fy, fz, rad, isLight] of foliageOffsets) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), isLight ? leafLightMat : leafMat);
    leaf.position.set(fx, fy, fz);
    leaf.castShadow = true;
    plant.add(leaf);
  }

  parent.add(plant);
}

function addServerRack(parent: THREE.Group, x: number, y: number, z: number) {
  const rack = new THREE.Group();
  rack.position.set(x, y, z);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.32, metalness: 0.78 });
  const ledCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const ledGreen = new THREE.MeshBasicMaterial({ color: 0x34d399 });

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.35, 0.78), bodyMat);
  cabinet.position.y = 1.175;
  cabinet.castShadow = true;
  rack.add(cabinet);

  for (let row = 0; row < 7; row++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.032, 0.02),
      row % 2 === 0 ? ledCyan : ledGreen
    );
    strip.position.set(0, 0.36 + row * 0.28, 0.4);
    rack.add(strip);
  }

  parent.add(rack);
}

export function buildSecondFloor(scene: THREE.Scene) {
  const group = new THREE.Group();
  group.name = 'SecondFloorMezzanine';

  // Use the same warm wood-plank floor texture as 1st floor so both floors look cohesive & high-end
  const floorTex = createFloorTexture();
  floorTex.repeat.set(9, 4);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.48,
    metalness: 0.14,
  });

  const groundExtMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0xd6cfc7,
    roughness: 0.56,
    metalness: 0.1,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x1a1715,
    roughness: 0.68,
    metalness: 0.12,
  });
  const woodSlatMat = new THREE.MeshStandardMaterial({
    color: 0x7c4d2f,
    roughness: 0.44,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x332d29,
    roughness: 0.34,
    metalness: 0.72,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x4b4642,
    roughness: 0.26,
    metalness: 0.86,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.15,
    roughness: 0.06,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const warmLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const coolLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pinkLedMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });

  // --- Ground Floor Left & Right Architectural Wing Extensions (X: -14..-11 and 11..14) ---
  // Ensures 2nd floor sits solidly inside a unified 28m-wide building instead of floating!
  for (const side of [-1, 1]) {
    const extFloor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 14.8), groundExtMat);
    extFloor.position.set(side * 12.5, -0.08, -0.4);
    extFloor.receiveShadow = true;
    group.add(extFloor);

    // Full-height architectural glass curtain wall on outer left & right facades (both floors)
    const facadeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 6.9, 14.6), glassMat);
    facadeGlass.position.set(side * 14.05, 3.45, -0.4);
    group.add(facadeGlass);

    // Vertical structural mullions along outer glass facade
    for (let mz = -7.6; mz <= 6.8; mz += 2.4) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 7.0, 0.12), steelMat);
      mullion.position.set(side * 14.05, 3.5, mz);
      group.add(mullion);
    }
  }

  // --- Main 2nd Floor Mezzanine Deck (28m wide x 7.8m deep: X -14..14, Z -7.8..0.0) ---
  const slab = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.22, 7.8), floorMat);
  slab.position.set(0, SECOND_FLOOR_Y - 0.11, -3.9);
  slab.receiveShadow = true;
  group.add(slab);

  // Front fascia beam + warm architectural under-glow LED
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(28.1, 0.26, 0.16), trimMat);
  frontTrim.position.set(0, SECOND_FLOOR_Y - 0.11, 0.02);
  group.add(frontTrim);

  const underGlow = new THREE.Mesh(new THREE.BoxGeometry(27.6, 0.032, 0.05), warmLedMat);
  underGlow.position.set(0, SECOND_FLOOR_Y - 0.24, 0.02);
  group.add(underGlow);

  // Steel I-beam support columns along atrium line (Z = -0.15)
  for (const px of [-13.8, -9.2, -4.6, 3.8, 9.2, 13.8]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, SECOND_FLOOR_Y, 0.16), steelMat);
    col.position.set(px, SECOND_FLOOR_Y / 2, -0.15);
    col.castShadow = true;
    group.add(col);
  }

  // --- Glass Railing along Atrium Edge (opening at X: 4.1..5.5 for stairs) ---
  const railSegments: Array<{ x1: number; x2: number }> = [
    { x1: -13.9, x2: 4.05 },
    { x1: 5.55, x2: 13.9 },
  ];
  for (const seg of railSegments) {
    const len = seg.x2 - seg.x1;
    const cx = (seg.x1 + seg.x2) / 2;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len, 0.94, 0.035), glassMat);
    glass.position.set(cx, SECOND_FLOOR_Y + 0.47, -0.02);
    group.add(glass);

    const handrail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.052, 0.075), steelMat);
    handrail.position.set(cx, SECOND_FLOOR_Y + 0.96, -0.02);
    group.add(handrail);
  }

  // --- Modern Floating Staircase (X = 4.8, rising from Z = 3.0, Y = 0 to Z = 0.05, Y = 3.6) ---
  const stairX = 4.8;
  const stairWidth = 1.35;
  const stepCount = 14;
  const zStart = 3.0;
  const zEnd = 0.05;
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 1) / stepCount;
    const sy = t * SECOND_FLOOR_Y - 0.06;
    const sz = zStart + (zEnd - zStart) * t;

    const tread = new THREE.Mesh(new THREE.BoxGeometry(stairWidth, 0.075, 0.3), trimMat);
    tread.position.set(stairX, sy, sz);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);

    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(stairWidth - 0.16, 0.018, 0.022), warmLedMat);
    ledStrip.position.set(stairX, sy - 0.036, sz + 0.14);
    group.add(ledStrip);
  }

  const stairLen = Math.hypot(zStart - zEnd, SECOND_FLOOR_Y);
  const stairAngle = Math.atan2(SECOND_FLOOR_Y, zStart - zEnd);
  for (const sx of [stairX - stairWidth / 2 - 0.04, stairX + stairWidth / 2 + 0.04]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.15, stairLen), steelMat);
    stringer.position.set(sx, SECOND_FLOOR_Y / 2 - 0.05, (zStart + zEnd) / 2);
    stringer.rotation.x = stairAngle;
    group.add(stringer);
  }

  // --- 2nd Floor Rear Accent Wall + Wooden Slats + Wide Neon Sign ---
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(28.1, 3.25, 0.2), wallMat);
  backWall.position.set(0, SECOND_FLOOR_Y + 1.625, -7.82);
  backWall.receiveShadow = true;
  group.add(backWall);

  for (let sx = -7.0; sx <= 7.0; sx += 0.3) {
    if (Math.abs(sx) < 2.9) continue;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.95, 0.07), woodSlatMat);
    slat.position.set(sx, SECOND_FLOOR_Y + 1.56, -7.68);
    group.add(slat);
  }

  const signTex = createNeonSignTexture('KRISTO PENTHOUSE · LT. 2', 'CREATIVE STUDIO · AI RESEARCH · SERVER OPS');
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 1.18),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, SECOND_FLOOR_Y + 1.82, -7.67);
  group.add(signMesh);

  // --- Architectural Timber Ceiling Beams (Open Skylight Pergola over 2nd Floor) ---
  for (let bx = -13.2; bx <= 13.2; bx += 2.4) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 8.0), woodSlatMat);
    beam.position.set(bx, SECOND_FLOOR_Y + 3.2, -3.9);
    group.add(beam);
  }
  const frontRoofBeam = new THREE.Mesh(new THREE.BoxGeometry(28.2, 0.24, 0.22), steelMat);
  frontRoofBeam.position.set(0, SECOND_FLOOR_Y + 3.2, 0.05);
  group.add(frontRoofBeam);

  // --- Bright Warm + Cool Architectural Lighting for 2nd Floor ---
  const lightLeft = new THREE.PointLight(0xffedd5, 2.2, 22, 1.4);
  lightLeft.position.set(-9.8, SECOND_FLOOR_Y + 2.7, -3.6);
  group.add(lightLeft);

  const lightCenter = new THREE.PointLight(0xfef3c7, 2.4, 22, 1.4);
  lightCenter.position.set(-0.5, SECOND_FLOOR_Y + 2.7, -3.6);
  group.add(lightCenter);

  const lightRight = new THREE.PointLight(0xbae6fd, 2.1, 22, 1.4);
  lightRight.position.set(10.2, SECOND_FLOOR_Y + 2.7, -3.6);
  group.add(lightRight);

  // --- 4 Floating Linear Pendant Lights ---
  const pendants: Array<{ x: number; mat: THREE.Material }> = [
    { x: -10.2, mat: warmLedMat },
    { x: -3.0, mat: pinkLedMat },
    { x: 2.2, mat: warmLedMat },
    { x: 10.6, mat: coolLedMat },
  ];
  for (const p of pendants) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.065, 0.14), steelMat);
    housing.position.set(p.x, SECOND_FLOOR_Y + 2.86, -3.9);
    group.add(housing);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.025, 0.095), p.mat);
    diffuser.position.set(p.x, SECOND_FLOOR_Y + 2.82, -3.9);
    group.add(diffuser);
  }

  // --- Server Racks in Right Wing (Astrez & Morry Ops Zone) ---
  addServerRack(group, 10.2, SECOND_FLOOR_Y, -7.2);
  addServerRack(group, 11.4, SECOND_FLOOR_Y, -7.2);
  addServerRack(group, 12.6, SECOND_FLOOR_Y, -7.2);

  // --- Bookshelf / Archive Wall in Left Wing (Kenzaki & Sinsuke Zone) ---
  const shelf = new THREE.Group();
  shelf.position.set(-13.6, SECOND_FLOOR_Y, -4.0);
  const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.4, 3.8), trimMat);
  shelfFrame.position.y = 1.2;
  shelf.add(shelfFrame);
  for (let row = 0; row < 4; row++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 3.5), warmLedMat);
    strip.position.set(0.25, 0.48 + row * 0.54, 0);
    shelf.add(strip);
  }
  group.add(shelf);

  // --- Executive Lounge Sofa + Glass Coffee Table (Center-Front Mezzanine) ---
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x36302b, roughness: 0.8 });
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.38, 0.9), sofaMat);
  sofaBase.position.set(-5.6, SECOND_FLOOR_Y + 0.19, -1.45);
  sofaBase.castShadow = true;
  group.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.18), sofaMat);
  sofaBack.position.set(-5.6, SECOND_FLOOR_Y + 0.58, -1.82);
  group.add(sofaBack);
  const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.65), glassMat);
  coffeeTbl.position.set(-5.6, SECOND_FLOOR_Y + 0.36, -0.68);
  group.add(coffeeTbl);

  // --- 2nd Floor Zone Carpets ---
  const zoneMats = [
    { x: -10.2, z: -3.9, w: 6.8, d: 6.4, color: 0x312e81 }, // Research & Writer Wing
    { x: -0.4, z: -3.9, w: 8.4, d: 6.4, color: 0x4c1d95 },  // Creative & Design Studio
    { x: 10.6, z: -3.9, w: 6.4, d: 6.4, color: 0x064e3b },  // Server & Asset Ops Wing
  ];
  for (const zm of zoneMats) {
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(zm.w, zm.d),
      new THREE.MeshStandardMaterial({
        color: zm.color,
        roughness: 0.9,
        metalness: 0.05,
        transparent: true,
        opacity: 0.24,
      })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(zm.x, SECOND_FLOOR_Y + 0.008, zm.z);
    group.add(rug);
  }

  // --- Lush Indoor Plants across 2nd Floor ---
  addIndoorPlant(group, -13.1, SECOND_FLOOR_Y, -0.65, 1.1);
  addIndoorPlant(group, 3.3, SECOND_FLOOR_Y, -0.65, 1.0);
  addIndoorPlant(group, 6.2, SECOND_FLOOR_Y, -0.65, 1.0);
  addIndoorPlant(group, 13.2, SECOND_FLOOR_Y, -0.65, 1.1);
  addIndoorPlant(group, 13.3, SECOND_FLOOR_Y, -7.0, 1.05);

  scene.add(group);
  return group;
}
