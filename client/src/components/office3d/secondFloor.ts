import * as THREE from 'three';

export const SECOND_FLOOR_Y = 3.6;

function createNeonSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#100e0d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  ctx.save();
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#fef3c7';
  ctx.font = '700 72px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, 128);
  ctx.restore();

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, canvas.width / 2, 192);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addIndoorPlant(parent: THREE.Group, x: number, y: number, z: number, scale = 1) {
  const plant = new THREE.Group();
  plant.position.set(x, y, z);
  plant.scale.setScalar(scale);

  const potMat = new THREE.MeshStandardMaterial({ color: 0x3f3732, roughness: 0.62, metalness: 0.14 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5, metalness: 0.05 });
  const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.45, metalness: 0.05 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.44, 12), potMat);
  pot.position.y = 0.22;
  pot.castShadow = true;
  plant.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12), soilMat);
  soil.position.y = 0.43;
  plant.add(soil);

  const foliageOffsets: Array<[number, number, number, number, boolean]> = [
    [0, 0.76, 0, 0.3, false],
    [-0.15, 0.65, 0.11, 0.22, true],
    [0.16, 0.68, -0.1, 0.23, false],
    [0.06, 0.92, 0.06, 0.2, true],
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

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.75 });
  const ledCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const ledGreen = new THREE.MeshBasicMaterial({ color: 0x34d399 });

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.25, 0.75), bodyMat);
  cabinet.position.y = 1.125;
  cabinet.castShadow = true;
  rack.add(cabinet);

  for (let row = 0; row < 7; row++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.03, 0.02),
      row % 2 === 0 ? ledCyan : ledGreen
    );
    strip.position.set(0, 0.35 + row * 0.27, 0.38);
    rack.add(strip);
  }

  parent.add(rack);
}

export function buildSecondFloor(scene: THREE.Scene) {
  const group = new THREE.Group();
  group.name = 'SecondFloorMezzanine';

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b18,
    roughness: 0.54,
    metalness: 0.18,
  });
  const terraceMat = new THREE.MeshStandardMaterial({
    color: 0x29221c,
    roughness: 0.66,
    metalness: 0.08,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x151312,
    roughness: 0.7,
    metalness: 0.12,
  });
  const woodSlatMat = new THREE.MeshStandardMaterial({
    color: 0x6b442a,
    roughness: 0.48,
    metalness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x2f2b28,
    roughness: 0.34,
    metalness: 0.74,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x44403c,
    roughness: 0.26,
    metalness: 0.86,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.17,
    roughness: 0.07,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const warmLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const coolLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pinkLedMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });

  // --- Main Wide 2nd Floor Penthouse Slab (29m wide x 8.1m deep: X -14.5..14.5, Z -8.5..-0.4) ---
  const slab = new THREE.Mesh(new THREE.BoxGeometry(29.0, 0.2, 8.1), floorMat);
  slab.position.set(0, SECOND_FLOOR_Y - 0.1, -4.45);
  slab.receiveShadow = true;
  group.add(slab);

  // --- Left & Right Sky Wing Terraces (U-shape penthouse overlooking 1st floor) ---
  for (const side of [-1, 1]) {
    const wingX = side * 12.6;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 5.6), terraceMat);
    wing.position.set(wingX, SECOND_FLOOR_Y - 0.09, 2.4);
    wing.receiveShadow = true;
    group.add(wing);

    // Outer & inner glass railings on sky wing
    const outerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.92, 5.5), glassMat);
    outerGlass.position.set(side * 14.45, SECOND_FLOOR_Y + 0.46, 2.4);
    group.add(outerGlass);

    const innerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.92, 5.5), glassMat);
    innerGlass.position.set(side * 10.75, SECOND_FLOOR_Y + 0.46, 2.4);
    group.add(innerGlass);

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.92, 0.03), glassMat);
    frontGlass.position.set(wingX, SECOND_FLOOR_Y + 0.46, 5.15);
    group.add(frontGlass);

    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(3.74, 0.05, 0.07), steelMat);
    frontRail.position.set(wingX, SECOND_FLOOR_Y + 0.94, 5.15);
    group.add(frontRail);

    // Wing support pillar
    const wingCol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, SECOND_FLOOR_Y, 14), steelMat);
    wingCol.position.set(side * 12.6, SECOND_FLOOR_Y / 2, 4.8);
    group.add(wingCol);
  }

  // Front architectural fascia trim + warm under-glow strip
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(29.04, 0.24, 0.14), trimMat);
  frontTrim.position.set(0, SECOND_FLOOR_Y - 0.1, -0.4);
  group.add(frontTrim);

  const underGlow = new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.03, 0.05), warmLedMat);
  underGlow.position.set(0, SECOND_FLOOR_Y - 0.22, -0.42);
  group.add(underGlow);

  // Steel support columns along atrium
  for (const px of [-13.6, -9.8, -4.8, 3.8, 9.8, 13.6]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, SECOND_FLOOR_Y, 14), steelMat);
    col.position.set(px, SECOND_FLOOR_Y / 2, -0.55);
    col.castShadow = true;
    group.add(col);
  }

  // --- Glass Railing along Main Atrium Edge (opening at X: 4.0..5.4 for stairs) ---
  const railSegments: Array<{ x1: number; x2: number }> = [
    { x1: -10.75, x2: 4.0 },
    { x1: 5.4, x2: 10.75 },
  ];
  for (const seg of railSegments) {
    const len = seg.x2 - seg.x1;
    const cx = (seg.x1 + seg.x2) / 2;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len, 0.92, 0.03), glassMat);
    glass.position.set(cx, SECOND_FLOOR_Y + 0.46, -0.42);
    group.add(glass);

    const handrail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.07), steelMat);
    handrail.position.set(cx, SECOND_FLOOR_Y + 0.94, -0.42);
    group.add(handrail);
  }

  // --- Modern Floating Staircase (X = 4.7, rising from Z = 2.55, Y = 0 to Z = -0.35, Y = 3.6) ---
  const stairX = 4.7;
  const stairWidth = 1.3;
  const stepCount = 14;
  const zStart = 2.55;
  const zEnd = -0.35;
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 1) / stepCount;
    const sy = t * SECOND_FLOOR_Y - 0.06;
    const sz = zStart + (zEnd - zStart) * t;

    const tread = new THREE.Mesh(new THREE.BoxGeometry(stairWidth, 0.07, 0.29), trimMat);
    tread.position.set(stairX, sy, sz);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);

    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(stairWidth - 0.14, 0.016, 0.02), warmLedMat);
    ledStrip.position.set(stairX, sy - 0.035, sz + 0.13);
    group.add(ledStrip);
  }

  const stairLen = Math.hypot(zStart - zEnd, SECOND_FLOOR_Y);
  const stairAngle = Math.atan2(SECOND_FLOOR_Y, zStart - zEnd);
  for (const sx of [stairX - stairWidth / 2 - 0.04, stairX + stairWidth / 2 + 0.04]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, stairLen), steelMat);
    stringer.position.set(sx, SECOND_FLOOR_Y / 2 - 0.05, (zStart + zEnd) / 2);
    stringer.rotation.x = stairAngle;
    group.add(stringer);
  }

  // --- 2nd Floor Rear Accent Wall + Wooden Slats + Wide Neon Sign ---
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(29.0, 3.1, 0.18), wallMat);
  backWall.position.set(0, SECOND_FLOOR_Y + 1.55, -8.42);
  backWall.receiveShadow = true;
  group.add(backWall);

  for (let sx = -6.2; sx <= 6.2; sx += 0.3) {
    if (Math.abs(sx) < 2.8) continue;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.85, 0.07), woodSlatMat);
    slat.position.set(sx, SECOND_FLOOR_Y + 1.52, -8.3);
    group.add(slat);
  }

  const signTex = createNeonSignTexture('KRISTO PENTHOUSE · LT. 2', 'CREATIVE STUDIO · AI RESEARCH · SERVER OPS');
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 1.15),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, SECOND_FLOOR_Y + 1.75, -8.29);
  group.add(signMesh);

  // --- Dedicated 2nd Floor Lighting (Warm Studio + Cyan Server Wing) ---
  const lightLeft = new THREE.PointLight(0xffedd5, 1.35, 18, 1.6);
  lightLeft.position.set(-9.5, SECOND_FLOOR_Y + 2.6, -4.0);
  group.add(lightLeft);

  const lightCenter = new THREE.PointLight(0xfef3c7, 1.45, 18, 1.6);
  lightCenter.position.set(-0.5, SECOND_FLOOR_Y + 2.6, -4.0);
  group.add(lightCenter);

  const lightRight = new THREE.PointLight(0xbae6fd, 1.35, 18, 1.6);
  lightRight.position.set(10.5, SECOND_FLOOR_Y + 2.6, -4.0);
  group.add(lightRight);

  // --- 4 Floating Linear Pendant Lights ---
  const pendants: Array<{ x: number; mat: THREE.Material }> = [
    { x: -10.5, mat: warmLedMat },
    { x: -3.2, mat: pinkLedMat },
    { x: 2.0, mat: warmLedMat },
    { x: 10.8, mat: coolLedMat },
  ];
  for (const p of pendants) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.06, 0.13), steelMat);
    housing.position.set(p.x, SECOND_FLOOR_Y + 2.82, -4.2);
    group.add(housing);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.022, 0.09), p.mat);
    diffuser.position.set(p.x, SECOND_FLOOR_Y + 2.78, -4.2);
    group.add(diffuser);
  }

  // --- Server Racks in Right Wing (Astrez & Morry Ops Zone) ---
  addServerRack(group, 10.6, SECOND_FLOOR_Y, -7.85);
  addServerRack(group, 11.7, SECOND_FLOOR_Y, -7.85);
  addServerRack(group, 12.8, SECOND_FLOOR_Y, -7.85);

  // --- Bookshelf / Archive Wall in Left Wing (Kenzaki & Sinsuke Zone) ---
  const shelf = new THREE.Group();
  shelf.position.set(-14.1, SECOND_FLOOR_Y, -4.4);
  const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.35, 3.6), trimMat);
  shelfFrame.position.y = 1.175;
  shelf.add(shelfFrame);
  for (let row = 0; row < 4; row++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 3.3), warmLedMat);
    strip.position.set(0.25, 0.48 + row * 0.52, 0);
    shelf.add(strip);
  }
  group.add(shelf);

  // --- Executive Lounge Sofa + Glass Coffee Table (Center-Front Mezzanine) ---
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x302b27, roughness: 0.82 });
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.38, 0.88), sofaMat);
  sofaBase.position.set(-5.8, SECOND_FLOOR_Y + 0.19, -1.65);
  sofaBase.castShadow = true;
  group.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.54, 0.18), sofaMat);
  sofaBack.position.set(-5.8, SECOND_FLOOR_Y + 0.58, -2.0);
  group.add(sofaBack);
  const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.62), glassMat);
  coffeeTbl.position.set(-5.8, SECOND_FLOOR_Y + 0.36, -0.92);
  group.add(coffeeTbl);

  // --- 2nd Floor Zone Carpets ---
  const zoneMats = [
    { x: -10.5, z: -4.4, w: 6.8, d: 6.4, color: 0x312e81 }, // Research & Writer Wing
    { x: -0.6, z: -4.4, w: 8.2, d: 6.4, color: 0x4c1d95 },  // Creative & Design Studio
    { x: 10.8, z: -4.4, w: 6.4, d: 6.4, color: 0x064e3b },  // Server & Asset Ops Wing
  ];
  for (const zm of zoneMats) {
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(zm.w, zm.d),
      new THREE.MeshStandardMaterial({
        color: zm.color,
        roughness: 0.9,
        metalness: 0.05,
        transparent: true,
        opacity: 0.25,
      })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(zm.x, SECOND_FLOOR_Y + 0.008, zm.z);
    group.add(rug);
  }

  // --- Lush Indoor Plants across Penthouse & Sky Terraces ---
  addIndoorPlant(group, -13.6, SECOND_FLOOR_Y, 4.4, 1.15);
  addIndoorPlant(group, -11.3, SECOND_FLOOR_Y, -0.95, 1.0);
  addIndoorPlant(group, 3.2, SECOND_FLOOR_Y, -0.95, 1.0);
  addIndoorPlant(group, 6.0, SECOND_FLOOR_Y, -0.95, 1.0);
  addIndoorPlant(group, 13.6, SECOND_FLOOR_Y, 4.4, 1.15);
  addIndoorPlant(group, 13.7, SECOND_FLOOR_Y, -7.6, 1.05);

  scene.add(group);
  return group;
}
