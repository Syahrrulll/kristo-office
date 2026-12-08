import * as THREE from 'three';

export const SECOND_FLOOR_Y = 3.6;

export function buildSecondFloor(scene: THREE.Scene) {
  const group = new THREE.Group();
  group.name = 'SecondFloorMezzanine';

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1b1918,
    roughness: 0.62,
    metalness: 0.16,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x2f2b28,
    roughness: 0.38,
    metalness: 0.68,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b3836,
    roughness: 0.3,
    metalness: 0.82,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const stepLightMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  // --- Main 2nd Floor Mezzanine Slab (rear & wings: X -11..11, Z -7.1..-0.4) ---
  // Leaves front atrium open (Z -0.4..7.1) so 1st floor remains visible & airy.
  const slab = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.18, 6.7), floorMat);
  slab.position.set(0, SECOND_FLOOR_Y - 0.09, -3.75);
  slab.receiveShadow = true;
  group.add(slab);

  // Subtle architectural edge trim along atrium overlooking 1st floor
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(22.04, 0.2, 0.12), trimMat);
  frontTrim.position.set(0, SECOND_FLOOR_Y - 0.09, -0.4);
  group.add(frontTrim);

  // Steel support columns (4 pillars along Z = -0.55)
  for (const px of [-9.8, -4.8, 3.8, 9.8]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, SECOND_FLOOR_Y, 12), steelMat);
    col.position.set(px, SECOND_FLOOR_Y / 2, -0.55);
    col.castShadow = true;
    group.add(col);
  }

  // --- Glass Railing along Atrium Edge (with opening at X: 4.1..5.3 for stairs) ---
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

    const handrail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.06), steelMat);
    handrail.position.set(cx, SECOND_FLOOR_Y + 0.94, -0.42);
    group.add(handrail);
  }

  // --- Modern Staircase (X = 4.7, rising from Z = 2.6, Y = 0 to Z = -0.35, Y = 3.6) ---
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

    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(stairWidth - 0.14, 0.015, 0.02), stepLightMat);
    ledStrip.position.set(stairX, sy - 0.035, sz + 0.13);
    group.add(ledStrip);
  }

  // Staircase side stringers
  const stairLen = Math.hypot(zStart - zEnd, SECOND_FLOOR_Y);
  const stairAngle = Math.atan2(SECOND_FLOOR_Y, zStart - zEnd);
  for (const sx of [stairX - stairWidth / 2 - 0.04, stairX + stairWidth / 2 + 0.04]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, stairLen), steelMat);
    stringer.position.set(sx, SECOND_FLOOR_Y / 2 - 0.05, (zStart + zEnd) / 2);
    stringer.rotation.x = stairAngle;
    group.add(stringer);
  }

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

  scene.add(group);
  return group;
}
