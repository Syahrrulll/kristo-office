import * as THREE from 'three';
import { createFloorTexture, createSkylineTexture } from './materials';
import { buildRichInteriorProps } from './interiorProps';

export const SECOND_FLOOR_Y = 4.15;

function createNeonSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 260;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#14110f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(212, 163, 89, 0.78)';
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  ctx.save();
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#fffbeb';
  ctx.font = '700 68px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, 128);
  ctx.restore();

  ctx.fillStyle = '#d4d4d8';
  ctx.font = '600 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, canvas.width / 2, 194);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sleek architectural potted palm/ficus plant (slim ceramic pot + stem + layered angled fronds,
 * avoiding clunky giant spheres).
 */
function addArchitecturalPlant(parent: THREE.Group, x: number, y: number, z: number, scale = 1.0) {
  const plant = new THREE.Group();
  plant.position.set(x, y, z);
  plant.scale.setScalar(scale);

  const potMat = new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.55, metalness: 0.15 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.32, metalness: 0.78 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.85 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.45, side: THREE.DoubleSide });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.42, side: THREE.DoubleSide });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.42, 16), potMat);
  pot.position.y = 0.21;
  pot.castShadow = true;
  plant.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.015, 8, 20), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.42;
  plant.add(rim);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.038, 0.55, 8), stemMat);
  trunk.position.y = 0.62;
  plant.add(trunk);

  // 7 graceful angled palm fronds
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const frond = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.52, 4),
      i % 2 === 0 ? leafDark : leafLight
    );
    frond.scale.set(1.0, 1.0, 0.22);
    frond.position.set(Math.cos(angle) * 0.17, 0.88 + (i % 2) * 0.1, Math.sin(angle) * 0.17);
    frond.rotation.z = -Math.cos(angle) * 0.75;
    frond.rotation.x = Math.sin(angle) * 0.75;
    frond.rotation.y = angle;
    plant.add(frond);
  }

  parent.add(plant);
}

function addServerRack(parent: THREE.Group, x: number, y: number, z: number) {
  const rack = new THREE.Group();
  rack.position.set(x, y, z);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3, metalness: 0.8 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2c2927, roughness: 0.35, metalness: 0.75 });
  const ledCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const ledGreen = new THREE.MeshBasicMaterial({ color: 0x34d399 });

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.3, 0.78), bodyMat);
  cabinet.position.y = 1.15;
  cabinet.castShadow = true;
  rack.add(cabinet);

  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.82), frameMat);
  topCap.position.y = 2.33;
  rack.add(topCap);

  for (let row = 0; row < 7; row++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.02), frameMat);
    blade.position.set(0, 0.34 + row * 0.27, 0.39);
    rack.add(blade);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.024, 0.025),
      row % 2 === 0 ? ledCyan : ledGreen
    );
    strip.position.set(-0.06, 0.34 + row * 0.27, 0.405);
    rack.add(strip);
  }

  parent.add(rack);
}

function addGlassPartition2F(
  parent: THREE.Group,
  x: number,
  z: number,
  len: number,
  height: number,
  alongZ: boolean,
  accentHex: number
) {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x262321, roughness: 0.35, metalness: 0.74 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.3, metalness: 0.82 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e2530,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.2,
    clearcoat: 1.0,
  });

  const grp = new THREE.Group();
  grp.position.set(x, SECOND_FLOOR_Y, z);
  if (alongZ) grp.rotation.y = Math.PI / 2;
  parent.add(grp);

  const pane = new THREE.Mesh(new THREE.BoxGeometry(len, height - 0.16, 0.04), glassMat);
  pane.position.y = height / 2;
  grp.add(pane);

  const botRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.09, 0.09), frameMat);
  botRail.position.y = 0.045;
  grp.add(botRail);

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.11, 0.1), frameMat);
  topRail.position.y = height - 0.055;
  grp.add(topRail);

  const topLed = new THREE.Mesh(
    new THREE.BoxGeometry(len - 0.2, 0.018, 0.02),
    new THREE.MeshBasicMaterial({ color: accentHex })
  );
  topLed.position.set(0, height - 0.12, 0.055);
  grp.add(topLed);

  for (const px of [-len / 2, 0, len / 2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, 0.09), frameMat);
    post.position.set(px, height / 2, 0);
    grp.add(post);
  }

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(len - 0.06, 0.022, 0.048), brassMat);
  stripe.position.y = 1.05;
  grp.add(stripe);
}

/**
 * Unified 32m x 17m 2-Story Luxury Studio Penthouse Architecture:
 * - Aligns 100% with the 1st-floor 32m x 17m shell (X: -16..+16, Z: -7.8..+9.2).
 * - 2nd floor sits cleanly at Y = 4.15m (above 1st-floor 3.65m glass partitions & 4.1m back wall).
 * - Grand glass staircase lives in the new East Wing (X = +13.9), completely clear of 1st-floor rooms.
 * - Furnishes both new 1st-floor wings (West: Sumire Tech Workshop & Skyline Lounge; East: Amane Social Studio & Stair Lobby).
 */
export function buildSecondFloor(scene: THREE.Scene) {
  const group = new THREE.Group();
  group.name = 'UnifiedPenthouse2F';

  const floorTex = createFloorTexture();
  floorTex.repeat.set(8, 3);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.38,
    metalness: 0.14,
  });

  const skylineTex = createSkylineTexture();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1b1917, roughness: 0.62, metalness: 0.1 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.48, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x262321, roughness: 0.34, metalness: 0.74 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.28, metalness: 0.82 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.14,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });
  const warmLedMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const coolLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pinkLedMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });

  // =========================================================================
  // 1. SECOND FLOOR MEZZANINE DECK (32.0m x 8.6m: X -16..+16, Z -7.8..+0.8)
  // =========================================================================
  const slab = new THREE.Mesh(new THREE.BoxGeometry(32.0, 0.22, 8.6), floorMat);
  slab.position.set(0, SECOND_FLOOR_Y - 0.11, -3.5);
  slab.receiveShadow = true;
  group.add(slab);

  // Architectural front fascia beam + brass inlay + warm cove under-glow
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(32.08, 0.24, 0.14), trimMat);
  fascia.position.set(0, SECOND_FLOOR_Y - 0.11, 0.82);
  group.add(fascia);

  const brassLine = new THREE.Mesh(new THREE.BoxGeometry(32.0, 0.03, 0.16), brassMat);
  brassLine.position.set(0, SECOND_FLOOR_Y - 0.01, 0.82);
  group.add(brassLine);

  const underGlow = new THREE.Mesh(new THREE.BoxGeometry(31.4, 0.025, 0.04), warmLedMat);
  underGlow.position.set(0, SECOND_FLOOR_Y - 0.23, 0.82);
  group.add(underGlow);

  // Slim structural steel columns supporting mezzanine along Z = +0.65 (avoiding doorways)
  for (const px of [-15.8, -11.4, -5.6, 5.6, 11.4, 15.8]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, SECOND_FLOOR_Y, 0.14), trimMat);
    col.position.set(px, SECOND_FLOOR_Y / 2, 0.65);
    col.castShadow = true;
    group.add(col);
  }

  // --- Glass Railing along 2nd-Floor Atrium (opening at X: 13.0..14.8 for East Grand Staircase) ---
  const railSegments: Array<{ x1: number; x2: number }> = [
    { x1: -15.85, x2: 12.95 },
    { x1: 14.85, x2: 15.85 },
  ];
  for (const seg of railSegments) {
    const len = seg.x2 - seg.x1;
    const cx = (seg.x1 + seg.x2) / 2;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len, 0.96, 0.035), glassMat);
    glass.position.set(cx, SECOND_FLOOR_Y + 0.48, 0.78);
    group.add(glass);

    const handrail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.048, 0.07), brassMat);
    handrail.position.set(cx, SECOND_FLOOR_Y + 0.98, 0.78);
    group.add(handrail);
  }

  // =========================================================================
  // 2. GRAND FLOATING GLASS STAIRCASE IN EAST WING (X = 13.9, Z: 4.9 -> 0.8)
  // =========================================================================
  const stairX = 13.9;
  const stairWidth = 1.65;
  const stepCount = 16;
  const zStart = 4.9;
  const zEnd = 0.85;
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 1) / stepCount;
    const sy = t * SECOND_FLOOR_Y - 0.05;
    const sz = zStart + (zEnd - zStart) * t;

    const tread = new THREE.Mesh(new THREE.BoxGeometry(stairWidth, 0.075, 0.3), walnutMat);
    tread.position.set(stairX, sy, sz);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);

    const led = new THREE.Mesh(new THREE.BoxGeometry(stairWidth - 0.18, 0.018, 0.022), warmLedMat);
    led.position.set(stairX, sy - 0.038, sz + 0.14);
    group.add(led);
  }

  const stairLen = Math.hypot(zStart - zEnd, SECOND_FLOOR_Y);
  const stairAngle = Math.atan2(SECOND_FLOOR_Y, zStart - zEnd);
  for (const sx of [stairX - stairWidth / 2 - 0.05, stairX + stairWidth / 2 + 0.05]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.16, stairLen), trimMat);
    stringer.position.set(sx, SECOND_FLOOR_Y / 2 - 0.05, (zStart + zEnd) / 2);
    stringer.rotation.x = stairAngle;
    group.add(stringer);

    const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, stairLen), brassMat);
    stairRail.position.set(sx, SECOND_FLOOR_Y / 2 + 0.88, (zStart + zEnd) / 2);
    stairRail.rotation.x = stairAngle;
    group.add(stairRail);
  }

  // =========================================================================
  // 3. 2ND FLOOR REAR WALL WITH PANORAMIC SKYLINE WINDOWS & NEON STUDIO SIGN
  // =========================================================================
  // Rear wall aligned at Z = -7.72 (exact vertical continuation of 1st-floor backWall!)
  const backWall2F = new THREE.Mesh(new THREE.BoxGeometry(32.0, 3.85, 0.16), wallMat);
  backWall2F.position.set(0, SECOND_FLOOR_Y + 1.925, -7.72);
  backWall2F.receiveShadow = true;
  group.add(backWall2F);

  // Warm walnut acoustic slats flanking the panoramic windows and center sign
  for (let sx = -15.6; sx <= 15.6; sx += 0.28) {
    if ((sx > -14.2 && sx < -7.0) || (sx > -3.1 && sx < 3.1) || (sx > 7.0 && sx < 14.2)) continue;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 3.55, 0.07), walnutMat);
    slat.position.set(sx, SECOND_FLOOR_Y + 1.85, -7.6);
    group.add(slat);
  }

  // Left & Right Panoramic Night-City Skyline Windows on 2nd Floor rear wall!
  for (const wx of [-10.6, 10.6]) {
    const winSky = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 2.55),
      new THREE.MeshBasicMaterial({ map: skylineTex })
    );
    winSky.position.set(wx, SECOND_FLOOR_Y + 1.95, -7.62);
    group.add(winSky);

    const winFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(6.9, 2.65, 0.08)),
      new THREE.LineBasicMaterial({ color: 0xd4a359, transparent: true, opacity: 0.65 })
    );
    winFrame.position.set(wx, SECOND_FLOOR_Y + 1.95, -7.58);
    group.add(winFrame);
  }

  // Center Neon Studio Sign
  const signTex = createNeonSignTexture('KRISTO STUDIO · PENTHOUSE LT. 2', 'AI RESEARCH · CREATIVE DESIGN · SERVER OPS');
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 1.15),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, SECOND_FLOOR_Y + 2.1, -7.61);
  group.add(signMesh);

  // Top warm cove light strip + slim architectural cornice along rear wall
  const cove2F = new THREE.Mesh(new THREE.BoxGeometry(31.4, 0.045, 0.045), warmLedMat);
  cove2F.position.set(0, SECOND_FLOOR_Y + 3.68, -7.58);
  group.add(cove2F);

  const topBeam2F = new THREE.Mesh(new THREE.BoxGeometry(32.0, 0.16, 0.22), trimMat);
  topBeam2F.position.set(0, SECOND_FLOOR_Y + 3.82, -7.65);
  group.add(topBeam2F);

  // Right outer full-height 2-story architectural glass curtain wall (X = +15.92)
  const eastGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 7.9, 16.8), glassMat);
  eastGlass.position.set(15.92, 3.95, 0.7);
  group.add(eastGlass);
  for (const mz of [-7.6, -4.2, -0.8, 2.6, 6.0, 9.1]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 7.95, 0.09), trimMat);
    mullion.position.set(15.92, 3.97, mz);
    group.add(mullion);
  }
  const topBeamRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 17.0), trimMat);
  topBeamRight.position.set(15.92, SECOND_FLOOR_Y + 3.82, 0.7);
  group.add(topBeamRight);

  // =========================================================================
  // 4. 2ND FLOOR 3 LUXURY GLASS SUITES + FURNITURE + LIGHTING
  // =========================================================================
  // Smoked-glass partitions matching 1st-floor architectural language
  addGlassPartition2F(group, -5.6, -4.8, 5.4, 3.6, true, 0xf5c372);
  addGlassPartition2F(group, 5.6, -4.8, 5.4, 3.6, true, 0x34d399);

  // Zone rugs (rich dark woven rugs with subtle tint)
  const rugs = [
    { x: -10.6, z: -4.4, w: 8.6, d: 5.2, color: 0x242038 }, // West Research & Writer Suite
    { x: 0.0, z: -4.4, w: 9.6, d: 5.2, color: 0x2d1e2f },   // Center Creative Studio
    { x: 10.6, z: -4.4, w: 8.6, d: 5.2, color: 0x162b26 },  // East Server & Asset Vault
  ];
  for (const r of rugs) {
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(r.w, 0.02, r.d),
      new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.92, metalness: 0.02 })
    );
    rug.position.set(r.x, SECOND_FLOOR_Y + 0.01, r.z);
    rug.receiveShadow = true;
    group.add(rug);
  }

  // Bright warm & cool lights across all 3 suites on 2nd floor
  const lights2F: Array<[number, number, number]> = [
    [-10.6, 0xffedd5, 2.4],
    [0.0, 0xfef3c7, 2.5],
    [10.6, 0xbae6fd, 2.3],
  ];
  for (const [lx, col, inten] of lights2F) {
    const pt = new THREE.PointLight(col, inten, 19, 1.4);
    pt.position.set(lx, SECOND_FLOOR_Y + 3.1, -3.4);
    group.add(pt);
  }

  // 3 Floating Linear Pendant Lights above the 3 suites
  const pendants: Array<{ x: number; mat: THREE.Material }> = [
    { x: -10.6, mat: warmLedMat },
    { x: 0.0, mat: pinkLedMat },
    { x: 10.6, mat: coolLedMat },
  ];
  for (const p of pendants) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.06, 0.12), trimMat);
    bar.position.set(p.x, SECOND_FLOOR_Y + 3.25, -4.4);
    group.add(bar);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.024, 0.08), p.mat);
    glow.position.set(p.x, SECOND_FLOOR_Y + 3.21, -4.4);
    group.add(glow);
  }

  // West Suite Bookshelf (Kenzaki & Sinsuke)
  const shelf2F = new THREE.Group();
  shelf2F.position.set(-15.4, SECOND_FLOOR_Y, -4.2);
  const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.45, 3.6), walnutMat);
  sFrame.position.y = 1.225;
  shelf2F.add(sFrame);
  for (let row = 0; row < 4; row++) {
    const sLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 3.3), warmLedMat);
    sLed.position.set(0.24, 0.45 + row * 0.54, 0);
    shelf2F.add(sLed);
  }
  group.add(shelf2F);

  // Center Creative Suite Executive Lounge Sofa + Glass Coffee Table (near atrium Z = -0.8)
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x3a322d, roughness: 0.82 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xd99b44, roughness: 0.78 });
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.38, 0.86), sofaMat);
  sofaBase.position.set(0, SECOND_FLOOR_Y + 0.19, -0.85);
  sofaBase.castShadow = true;
  group.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.52, 0.16), sofaMat);
  sofaBack.position.set(0, SECOND_FLOOR_Y + 0.56, -0.48);
  group.add(sofaBack);
  for (const px of [-1.1, 1.1]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.18), cushionMat);
    pillow.position.set(px, SECOND_FLOOR_Y + 0.52, -0.68);
    group.add(pillow);
  }
  const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.055, 0.65), glassMat);
  coffeeTbl.position.set(0, SECOND_FLOOR_Y + 0.36, -1.78);
  group.add(coffeeTbl);

  // East Suite Server Racks (Astrez & Morry)
  addServerRack(group, 14.9, SECOND_FLOOR_Y, -6.2);
  addServerRack(group, 14.9, SECOND_FLOOR_Y, -4.9);
  addServerRack(group, 14.9, SECOND_FLOOR_Y, -3.6);

  // =========================================================================
  // 5. NEW 1ST FLOOR EAST & WEST WINGS DECOR (SO ZERO EMPTY DARK CORNERS!)
  // =========================================================================
  // West Wing 1F (X: -15.6..-11.6) — Sumire Tech Workshop & Skyline Reading Lounge
  const westWingLight = new THREE.PointLight(0xfde68a, 1.9, 12, 1.4);
  westWingLight.position.set(-13.6, 3.1, 0.5);
  group.add(westWingLight);

  const westRug = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.018, 9.6),
    new THREE.MeshStandardMaterial({ color: 0x26211d, roughness: 0.92 })
  );
  westRug.position.set(-13.6, 0.009, 0.6);
  group.add(westRug);

  // Reading Sofa in West Wing overlooking skyline
  const wSofa = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.4, 2.3), sofaMat);
  wSofa.position.set(-13.2, 0.2, 4.2);
  group.add(wSofa);
  const wSofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 2.3), sofaMat);
  wSofaBack.position.set(-12.85, 0.55, 4.2);
  group.add(wSofaBack);

  // East Wing 1F (X: +11.6..+15.6) — Amane Social Media Studio & Grand Stair Lobby
  const eastWingLight = new THREE.PointLight(0xfde68a, 1.9, 12, 1.4);
  eastWingLight.position.set(13.6, 3.1, 4.8);
  group.add(eastWingLight);

  const eastRug = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.018, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x29201c, roughness: 0.92 })
  );
  eastRug.position.set(13.6, 0.009, 6.4);
  group.add(eastRug);

  // Social Media Studio Ring Light Tripod next to Amane
  const tripodPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.65, 8), trimMat);
  tripodPole.position.set(14.8, 0.825, 7.6);
  group.add(tripodPole);
  const ringLight = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.025, 10, 24),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb })
  );
  ringLight.position.set(14.8, 1.75, 7.6);
  ringLight.rotation.y = -Math.PI / 4;
  group.add(ringLight);

  // =========================================================================
  // 6. SLEEK ARCHITECTURAL PLANTS (PROPORTIONAL, CLEAN SILHOUETTE)
  // =========================================================================
  addArchitecturalPlant(group, -15.1, SECOND_FLOOR_Y, 0.1, 1.1);
  addArchitecturalPlant(group, -6.1, SECOND_FLOOR_Y, 0.1, 1.0);
  addArchitecturalPlant(group, 5.1, SECOND_FLOOR_Y, 0.1, 1.0);
  addArchitecturalPlant(group, 15.1, SECOND_FLOOR_Y, -7.0, 1.1);
  addArchitecturalPlant(group, -15.0, 0, 8.2, 1.15);
  addArchitecturalPlant(group, 15.0, 0, 8.2, 1.15);

  // Rich modern studio interior details across all 2F suites & 1F wings
  buildRichInteriorProps(group, SECOND_FLOOR_Y);

  scene.add(group);
  return group;
}
