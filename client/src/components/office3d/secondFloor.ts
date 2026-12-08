import * as THREE from 'three';

export const SECOND_FLOOR_Y = 3.6;

function createNeonSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#12100f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle gold/amber architectural border
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  // Glowing title
  ctx.save();
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#fef3c7';
  ctx.font = '700 66px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, 126);
  ctx.restore();

  // Subtitle
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, canvas.width / 2, 188);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addIndoorPlant(parent: THREE.Group, x: number, y: number, z: number) {
  const plant = new THREE.Group();
  plant.position.set(x, y, z);

  const potMat = new THREE.MeshStandardMaterial({ color: 0x3f3732, roughness: 0.65, metalness: 0.12 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.52, metalness: 0.05 });
  const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.48, metalness: 0.05 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 12), potMat);
  pot.position.y = 0.21;
  pot.castShadow = true;
  plant.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 12), soilMat);
  soil.position.y = 0.41;
  plant.add(soil);

  // Layered lush foliage
  const foliageOffsets: Array<[number, number, number, number, boolean]> = [
    [0, 0.72, 0, 0.28, false],
    [-0.14, 0.62, 0.1, 0.21, true],
    [0.15, 0.65, -0.09, 0.22, false],
    [0.06, 0.88, 0.06, 0.19, true],
  ];
  for (const [fx, fy, fz, rad, isLight] of foliageOffsets) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), isLight ? leafLightMat : leafMat);
    leaf.position.set(fx, fy, fz);
    leaf.castShadow = true;
    plant.add(leaf);
  }

  parent.add(plant);
}

export function buildSecondFloor(scene: THREE.Scene) {
  const group = new THREE.Group();
  group.name = 'SecondFloorMezzanine';

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1d1a18,
    roughness: 0.56,
    metalness: 0.16,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x161413,
    roughness: 0.72,
    metalness: 0.12,
  });
  const woodSlatMat = new THREE.MeshStandardMaterial({
    color: 0x5c3d28,
    roughness: 0.52,
    metalness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x2f2b28,
    roughness: 0.36,
    metalness: 0.72,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3f3c3a,
    roughness: 0.28,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const warmLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const coolLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // --- Main 2nd Floor Mezzanine Slab (rear & wings: X -11..11, Z -7.1..-0.4) ---
  const slab = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.18, 6.7), floorMat);
  slab.position.set(0, SECOND_FLOOR_Y - 0.09, -3.75);
  slab.receiveShadow = true;
  group.add(slab);

  // Front architectural fascia trim + warm under-glow strip
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(22.04, 0.22, 0.14), trimMat);
  frontTrim.position.set(0, SECOND_FLOOR_Y - 0.09, -0.4);
  group.add(frontTrim);

  const underGlow = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.025, 0.04), warmLedMat);
  underGlow.position.set(0, SECOND_FLOOR_Y - 0.2, -0.42);
  group.add(underGlow);

  // Steel support columns (4 pillars along Z = -0.55)
  for (const px of [-9.8, -4.8, 3.8, 9.8]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, SECOND_FLOOR_Y, 14), steelMat);
    col.position.set(px, SECOND_FLOOR_Y / 2, -0.55);
    col.castShadow = true;
    group.add(col);
  }

  // --- Glass Railing along Atrium Edge (opening at X: 4.0..5.4 for stairs) ---
  const railSegments: Array<{ x1: number; x2: number }> = [
    { x1: -10.9, x2: 4.0 },
    { x1: 5.4, x2: 10.9 },
  ];
  for (const seg of railSegments) {
    const len = seg.x2 - seg.x1;
    const cx = (seg.x1 + seg.x2) / 2;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len, 0.92, 0.03), glassMat);
    glass.position.set(cx, SECOND_FLOOR_Y + 0.46, -0.42);
    group.add(glass);

    const handrail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.048, 0.065), steelMat);
    handrail.position.set(cx, SECOND_FLOOR_Y + 0.94, -0.42);
    group.add(handrail);
  }

  // --- Modern Staircase (X = 4.7, rising from Z = 2.55, Y = 0 to Z = -0.35, Y = 3.6) ---
  const stairX = 4.7;
  const stairWidth = 1.25;
  const stepCount = 14;
  const zStart = 2.55;
  const zEnd = -0.35;
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 1) / stepCount;
    const sy = t * SECOND_FLOOR_Y - 0.06;
    const sz = zStart + (zEnd - zStart) * t;

    const tread = new THREE.Mesh(new THREE.BoxGeometry(stairWidth, 0.07, 0.28), trimMat);
    tread.position.set(stairX, sy, sz);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);

    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(stairWidth - 0.14, 0.015, 0.02), warmLedMat);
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

  // --- 2nd Floor Architectural Rear Accent Wall + Wooden Slats + Neon Sign ---
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(22.0, 2.9, 0.16), wallMat);
  backWall.position.set(0, SECOND_FLOOR_Y + 1.45, -7.02);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Warm vertical wooden slats framing the center neon sign
  for (let sx = -4.2; sx <= 4.2; sx += 0.28) {
    if (Math.abs(sx) < 2.35) continue;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.65, 0.06), woodSlatMat);
    slat.position.set(sx, SECOND_FLOOR_Y + 1.42, -6.92);
    group.add(slat);
  }

  // Neon studio sign board
  const signTex = createNeonSignTexture('KRISTO STUDIO · LT. 2', 'CREATIVE · RESEARCH · SERVER OPS');
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 1.05),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, SECOND_FLOOR_Y + 1.65, -6.91);
  group.add(signMesh);

  // --- 2nd Floor Floating Linear Pendant Lights ---
  for (const lx of [-7.5, -1.0, 8.2]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.12), steelMat);
    housing.position.set(lx, SECOND_FLOOR_Y + 2.68, -3.5);
    group.add(housing);

    const diffuser = new THREE.Mesh(
      new THREE.BoxGeometry(3.25, 0.02, 0.08),
      lx > 4 ? coolLedMat : warmLedMat
    );
    diffuser.position.set(lx, SECOND_FLOOR_Y + 2.64, -3.5);
    group.add(diffuser);
  }

  // --- 2nd Floor Bookshelf / Archive Cabinet (Left Wing) ---
  const shelf = new THREE.Group();
  shelf.position.set(-10.55, SECOND_FLOOR_Y, -3.5);
  const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.1, 2.4), trimMat);
  shelfFrame.position.y = 1.05;
  shelf.add(shelfFrame);
  for (let row = 0; row < 4; row++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 2.2), warmLedMat);
    strip.position.set(0.23, 0.45 + row * 0.48, 0);
    shelf.add(strip);
  }
  group.add(shelf);

  // --- 2nd Floor Mini Lounge Sofa & Coffee Table (Center-Front Mezzanine) ---
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x2e2a27, roughness: 0.82 });
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 0.8), sofaMat);
  sofaBase.position.set(-4.1, SECOND_FLOOR_Y + 0.18, -1.35);
  sofaBase.castShadow = true;
  group.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.18), sofaMat);
  sofaBack.position.set(-4.1, SECOND_FLOOR_Y + 0.56, -1.66);
  group.add(sofaBack);
  const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.52), woodSlatMat);
  coffeeTbl.position.set(-4.1, SECOND_FLOOR_Y + 0.34, -0.78);
  group.add(coffeeTbl);

  // --- 2nd Floor Zone Carpets / Subtle Floor Accents ---
  const zoneMats = [
    { x: -7.5, z: -3.7, w: 5.8, d: 5.4, color: 0x312e81 }, // Research & Writer Wing
    { x: -1.0, z: -3.7, w: 5.4, d: 5.4, color: 0x4c1d95 }, // Creative & Design Wing
    { x: 8.2, z: -3.7, w: 4.8, d: 5.4, color: 0x064e3b },  // Server & Ops Wing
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
    rug.position.set(zm.x, SECOND_FLOOR_Y + 0.006, zm.z);
    group.add(rug);
  }

  // --- Lush Indoor Plants across 2nd Floor Corners ---
  addIndoorPlant(group, -10.3, SECOND_FLOOR_Y, -0.95);
  addIndoorPlant(group, 3.3, SECOND_FLOOR_Y, -0.95);
  addIndoorPlant(group, 5.9, SECOND_FLOOR_Y, -0.95);
  addIndoorPlant(group, 10.3, SECOND_FLOOR_Y, -6.3);

  scene.add(group);
  return group;
}
