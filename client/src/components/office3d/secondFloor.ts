import * as THREE from 'three';
import { createFloorTexture } from './materials';

export const SECOND_FLOOR_Y = 3.8;

function createNeonSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 300;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#120f0d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  ctx.save();
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#fffbeb';
  ctx.font = '700 84px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, 148);
  ctx.restore();

  ctx.fillStyle = '#d4d4d8';
  ctx.font = '600 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, canvas.width / 2, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addIndoorPlant(parent: THREE.Group, x: number, y: number, z: number, scale = 1.2) {
  const plant = new THREE.Group();
  plant.position.set(x, y, z);
  plant.scale.setScalar(scale);

  const potMat = new THREE.MeshStandardMaterial({ color: 0x443b35, roughness: 0.58, metalness: 0.14 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48, metalness: 0.05 });
  const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.44, metalness: 0.05 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.48, 14), potMat);
  pot.position.y = 0.24;
  pot.castShadow = true;
  plant.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 14), soilMat);
  soil.position.y = 0.47;
  plant.add(soil);

  const foliageOffsets: Array<[number, number, number, number, boolean]> = [
    [0, 0.84, 0, 0.34, false],
    [-0.18, 0.7, 0.13, 0.24, true],
    [0.19, 0.74, -0.11, 0.25, false],
    [0.07, 1.02, 0.07, 0.22, true],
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

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.5, 0.85), bodyMat);
  cabinet.position.y = 1.25;
  cabinet.castShadow = true;
  rack.add(cabinet);

  for (let row = 0; row < 8; row++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.032, 0.02),
      row % 2 === 0 ? ledCyan : ledGreen
    );
    strip.position.set(0, 0.34 + row * 0.27, 0.43);
    rack.add(strip);
  }

  parent.add(rack);
}

export function buildSecondFloor(scene: THREE.Scene) {
  const group = new THREE.Group();
  group.name = 'MegaHQ2FloorCampus';

  const floorTex = createFloorTexture();
  floorTex.repeat.set(14, 7);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.46,
    metalness: 0.14,
  });

  const groundExtMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0xd6cfc7,
    roughness: 0.54,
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
    opacity: 0.14,
    roughness: 0.06,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const warmLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const coolLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pinkLedMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });

  // =========================================================================
  // 1. MEGA GROUND FLOOR FOOTPRINT EXPANSION: 42m WIDE x 24m DEEP (X -21..21, Z -11..13)
  // =========================================================================
  // Left & Right 10m-wide ground wings
  for (const side of [-1, 1]) {
    const extFloor = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.18, 24.0), groundExtMat);
    extFloor.position.set(side * 16.0, -0.1, 1.0);
    extFloor.receiveShadow = true;
    group.add(extFloor);

    // Full-height 2-story glass curtain wall on outer X = ±21m
    const facadeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 7.6, 23.8), glassMat);
    facadeGlass.position.set(side * 21.05, 3.8, 1.0);
    group.add(facadeGlass);

    for (let mz = -10.8; mz <= 12.8; mz += 3.2) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.16, 7.6, 0.16), steelMat);
      mullion.position.set(side * 21.05, 3.8, mz);
      group.add(mullion);
    }
  }

  // Front open plaza deck extension (Z: 7.2..13.0) + Rear ground extension (Z: -11.0..-7.2)
  const frontPlaza = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.18, 6.0), groundExtMat);
  frontPlaza.position.set(0, -0.1, 10.0);
  frontPlaza.receiveShadow = true;
  group.add(frontPlaza);

  const rearExt = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.18, 4.0), groundExtMat);
  rearExt.position.set(0, -0.1, -9.0);
  rearExt.receiveShadow = true;
  group.add(rearExt);

  // Subtle glowing perimeter frame around the 42m x 24m campus
  const frontEdge = new THREE.Mesh(new THREE.BoxGeometry(42.2, 0.08, 0.14), warmLedMat);
  frontEdge.position.set(0, -0.02, 13.0);
  group.add(frontEdge);

  // =========================================================================
  // 2. MEGA 2ND FLOOR PENTHOUSE DECK: 42m WIDE x 11.2m DEEP (X -21..21, Z -11..0.2)
  // =========================================================================
  const slab = new THREE.Mesh(new THREE.BoxGeometry(42.0, 0.24, 11.2), floorMat);
  slab.position.set(0, SECOND_FLOOR_Y - 0.12, -5.4);
  slab.receiveShadow = true;
  group.add(slab);

  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(42.1, 0.28, 0.18), trimMat);
  frontTrim.position.set(0, SECOND_FLOOR_Y - 0.12, 0.22);
  group.add(frontTrim);

  const underGlow = new THREE.Mesh(new THREE.BoxGeometry(41.6, 0.036, 0.06), warmLedMat);
  underGlow.position.set(0, SECOND_FLOOR_Y - 0.26, 0.22);
  group.add(underGlow);

  // Structural steel columns along atrium
  for (const px of [-20.6, -14.0, -7.0, 3.6, 10.5, 16.0, 20.6]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.2, SECOND_FLOOR_Y, 0.2), steelMat);
    col.position.set(px, SECOND_FLOOR_Y / 2, 0.0);
    col.castShadow = true;
    group.add(col);
  }

  // Glass railing along 42m atrium (stair opening at X: 4.1..5.7)
  const railSegments: Array<{ x1: number; x2: number }> = [
    { x1: -20.9, x2: 4.05 },
    { x1: 5.75, x2: 20.9 },
  ];
  for (const seg of railSegments) {
    const len = seg.x2 - seg.x1;
    const cx = (seg.x1 + seg.x2) / 2;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len, 0.96, 0.04), glassMat);
    glass.position.set(cx, SECOND_FLOOR_Y + 0.48, 0.18);
    group.add(glass);

    const handrail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.055, 0.08), steelMat);
    handrail.position.set(cx, SECOND_FLOOR_Y + 0.98, 0.18);
    group.add(handrail);
  }

  // --- Grand Floating Staircase (X = 4.9, rising from Z = 3.5, Y = 0 to Z = 0.25, Y = 3.8) ---
  const stairX = 4.9;
  const stairWidth = 1.5;
  const stepCount = 15;
  const zStart = 3.5;
  const zEnd = 0.25;
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 1) / stepCount;
    const sy = t * SECOND_FLOOR_Y - 0.06;
    const sz = zStart + (zEnd - zStart) * t;

    const tread = new THREE.Mesh(new THREE.BoxGeometry(stairWidth, 0.08, 0.32), trimMat);
    tread.position.set(stairX, sy, sz);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);

    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(stairWidth - 0.18, 0.02, 0.024), warmLedMat);
    ledStrip.position.set(stairX, sy - 0.04, sz + 0.15);
    group.add(ledStrip);
  }

  const stairLen = Math.hypot(zStart - zEnd, SECOND_FLOOR_Y);
  const stairAngle = Math.atan2(SECOND_FLOOR_Y, zStart - zEnd);
  for (const sx of [stairX - stairWidth / 2 - 0.05, stairX + stairWidth / 2 + 0.05]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.16, stairLen), steelMat);
    stringer.position.set(sx, SECOND_FLOOR_Y / 2 - 0.05, (zStart + zEnd) / 2);
    stringer.rotation.x = stairAngle;
    group.add(stringer);
  }

  // --- 2nd Floor Rear Accent Wall + Wooden Slats + Huge Neon Sign ---
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(42.2, 3.6, 0.24), wallMat);
  backWall.position.set(0, SECOND_FLOOR_Y + 1.8, -11.0);
  backWall.receiveShadow = true;
  group.add(backWall);

  for (let sx = -10.5; sx <= 10.5; sx += 0.36) {
    if (Math.abs(sx) < 3.8) continue;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.3, 0.08), woodSlatMat);
    slat.position.set(sx, SECOND_FLOOR_Y + 1.72, -10.84);
    group.add(slat);
  }

  const signTex = createNeonSignTexture('KRISTO MEGA HQ · LANTAI 2', 'CREATIVE STUDIO · AI RESEARCH · SERVER OPS');
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.45),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, SECOND_FLOOR_Y + 2.0, -10.83);
  group.add(signMesh);

  // --- Architectural Timber Skylight Beams over entire 42m 2nd Floor ---
  for (let bx = -19.5; bx <= 19.5; bx += 3.0) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 11.4), woodSlatMat);
    beam.position.set(bx, SECOND_FLOOR_Y + 3.55, -5.4);
    group.add(beam);
  }
  const frontRoofBeam = new THREE.Mesh(new THREE.BoxGeometry(42.2, 0.28, 0.24), steelMat);
  frontRoofBeam.position.set(0, SECOND_FLOOR_Y + 3.55, 0.25);
  group.add(frontRoofBeam);

  // --- 5 Bright Architectural Zone Lights across 42m ---
  const zoneLights: Array<[number, number, number]> = [
    [-16.0, 0xffedd5, 2.5],
    [-8.0, 0xfef3c7, 2.5],
    [0.0, 0xfef3c7, 2.6],
    [9.0, 0xbae6fd, 2.5],
    [16.5, 0xbae6fd, 2.5],
  ];
  for (const [lx, color, intensity] of zoneLights) {
    const pt = new THREE.PointLight(color, intensity, 26, 1.35);
    pt.position.set(lx, SECOND_FLOOR_Y + 3.0, -5.0);
    group.add(pt);
  }

  // --- 5 Floating Linear Pendant Lights ---
  const pendants: Array<{ x: number; mat: THREE.Material }> = [
    { x: -16.2, mat: warmLedMat },
    { x: -9.5, mat: warmLedMat },
    { x: -2.5, mat: pinkLedMat },
    { x: 3.0, mat: warmLedMat },
    { x: 14.5, mat: coolLedMat },
  ];
  for (const p of pendants) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.07, 0.15), steelMat);
    housing.position.set(p.x, SECOND_FLOOR_Y + 3.12, -5.2);
    group.add(housing);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.028, 0.1), p.mat);
    diffuser.position.set(p.x, SECOND_FLOOR_Y + 3.08, -5.2);
    group.add(diffuser);
  }

  // --- 4 Server Racks in Right Wing (Astrez & Morry Ops Center) ---
  addServerRack(group, 12.2, SECOND_FLOOR_Y, -10.2);
  addServerRack(group, 13.6, SECOND_FLOOR_Y, -10.2);
  addServerRack(group, 15.0, SECOND_FLOOR_Y, -10.2);
  addServerRack(group, 16.4, SECOND_FLOOR_Y, -10.2);

  // --- Bookshelf / Archive Wall in Left Wing (Kenzaki & Sinsuke Research Wing) ---
  const shelf = new THREE.Group();
  shelf.position.set(-20.4, SECOND_FLOOR_Y, -5.4);
  const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.6, 5.2), trimMat);
  shelfFrame.position.y = 1.3;
  shelf.add(shelfFrame);
  for (let row = 0; row < 4; row++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.028, 4.8), warmLedMat);
    strip.position.set(0.29, 0.5 + row * 0.58, 0);
    shelf.add(strip);
  }
  group.add(shelf);

  // --- Executive Lounge Sofa + Glass Coffee Table ---
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x36302b, roughness: 0.8 });
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 0.96), sofaMat);
  sofaBase.position.set(-6.0, SECOND_FLOOR_Y + 0.2, -1.8);
  sofaBase.castShadow = true;
  group.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.58, 0.2), sofaMat);
  sofaBack.position.set(-6.0, SECOND_FLOOR_Y + 0.62, -2.2);
  group.add(sofaBack);
  const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.72), glassMat);
  coffeeTbl.position.set(-6.0, SECOND_FLOOR_Y + 0.38, -0.9);
  group.add(coffeeTbl);

  // --- Wide Zone Carpets across 42m 2nd Floor ---
  const zoneMats = [
    { x: -14.2, z: -5.4, w: 11.0, d: 8.6, color: 0x312e81 }, // Research & Writer Wing
    { x: -1.0, z: -5.4, w: 12.0, d: 8.6, color: 0x4c1d95 },  // Creative & Design Studio
    { x: 14.2, z: -5.4, w: 11.0, d: 8.6, color: 0x064e3b },  // Server & Asset Ops Wing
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
    rug.position.set(zm.x, SECOND_FLOOR_Y + 0.01, zm.z);
    group.add(rug);
  }

  // --- Lush Indoor Plants across 42m Campus ---
  addIndoorPlant(group, -19.8, SECOND_FLOOR_Y, -0.8, 1.3);
  addIndoorPlant(group, -11.5, SECOND_FLOOR_Y, -0.8, 1.15);
  addIndoorPlant(group, 3.2, SECOND_FLOOR_Y, -0.8, 1.15);
  addIndoorPlant(group, 6.4, SECOND_FLOOR_Y, -0.8, 1.15);
  addIndoorPlant(group, 19.8, SECOND_FLOOR_Y, -0.8, 1.3);
  addIndoorPlant(group, 19.6, SECOND_FLOOR_Y, -9.8, 1.25);
  // Ground floor plaza plants
  addIndoorPlant(group, -19.5, 0, 11.5, 1.4);
  addIndoorPlant(group, 19.5, 0, 11.5, 1.4);

  scene.add(group);
  return group;
}
