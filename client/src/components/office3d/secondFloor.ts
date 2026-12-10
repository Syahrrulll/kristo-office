import * as THREE from 'three';
import { createOakWoodTexture, createSkylineTexture } from './materials';
import { buildRichInteriorProps } from './interiorProps';

export const SECOND_FLOOR_Y = 4.25;

export interface SecondFloorHandles {
  floor2Group: THREE.Group;
  floor1WingsGroup: THREE.Group;
  interactiveObjects: THREE.Object3D[];
  photoRingMat: THREE.MeshBasicMaterial;
  vendingScreenMat: THREE.MeshBasicMaterial;
  eastServerLeds: THREE.MeshBasicMaterial[];
}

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
  ctx.font = '700 66px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, 128);
  ctx.restore();

  ctx.fillStyle = '#d4d4d8';
  ctx.font = '600 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, canvas.width / 2, 194);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addArchitecturalPlant(parent: THREE.Group, x: number, y: number, z: number, scale = 1.0, lowPower = false) {
  const plant = new THREE.Group();
  plant.position.set(x, y, z);
  plant.scale.setScalar(scale);

  const potMat = new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.55, metalness: 0.15 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.32, metalness: 0.78 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.85 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.45, side: THREE.DoubleSide });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.42, side: THREE.DoubleSide });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.42, 12), potMat);
  pot.position.y = 0.21;
  pot.castShadow = !lowPower;
  plant.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.015, 6, 16), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.42;
  plant.add(rim);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.038, 0.55, 6), stemMat);
  trunk.position.y = 0.62;
  plant.add(trunk);

  const frondCount = lowPower ? 5 : 7;
  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2;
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

function addServerRack(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  lowPower: boolean,
  ledsOut: THREE.MeshBasicMaterial[],
  interactiveOut: THREE.Object3D[]
) {
  const rack = new THREE.Group();
  rack.position.set(x, y, z);
  rack.userData.prop = 'ping_server';

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3, metalness: 0.8 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2c2927, roughness: 0.35, metalness: 0.75 });

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.3, 0.78), bodyMat);
  cabinet.position.y = 1.15;
  cabinet.castShadow = !lowPower;
  rack.add(cabinet);

  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.82), frameMat);
  topCap.position.y = 2.33;
  rack.add(topCap);

  for (let row = 0; row < 6; row++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.02), frameMat);
    blade.position.set(0, 0.38 + row * 0.31, 0.39);
    rack.add(blade);

    const ledMat = new THREE.MeshBasicMaterial({ color: row % 2 === 0 ? 0x22d3ee : 0x34d399 });
    ledsOut.push(ledMat);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.024, 0.025), ledMat);
    strip.position.set(-0.06, 0.38 + row * 0.31, 0.405);
    rack.add(strip);
  }

  parent.add(rack);
  interactiveOut.push(rack);
}

function addGlassPartition2F(
  parent: THREE.Group,
  x: number,
  z: number,
  len: number,
  height: number,
  alongZ: boolean,
  accentHex: number,
  lowPower: boolean
) {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x262321, roughness: 0.35, metalness: 0.74 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.3, metalness: 0.82 });
  const glassMat = lowPower
    ? new THREE.MeshStandardMaterial({
        color: 0x1e2530,
        roughness: 0.18,
        metalness: 0.1,
        transparent: true,
        opacity: 0.2,
      })
    : new THREE.MeshPhysicalMaterial({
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
 * Grand 34m x 18m 2-Story Kristo HQ Architecture (ZERO 3rd Floor, ZERO Street):
 * - 1st Floor: 34m x 18m (X: -17..+17, Z: -8.0..+10.0)
 * - 2nd Floor: Spacious 34m x 10.6m mezzanine studio (X: -17..+17, Z: -8.0..+2.6) at Y = 4.25m,
 *   housing ALL 7 upstairs AI specialists (Kenzaki, Sinsuke, Kachina, Sayu, Amane, Astrez, Morry)
 *   with wide social promenade, mini coffee bar, creator photo corner, executive sofa & server vault!
 * - Uses InstancedMesh for acoustic wood slats & books so mobile WebGL runs smoothly!
 */
export function buildSecondFloor(scene: THREE.Scene, lowPower = false): SecondFloorHandles {
  const floor2Group = new THREE.Group();
  floor2Group.name = 'GrandHQ2F';

  const floor1WingsGroup = new THREE.Group();
  floor1WingsGroup.name = 'GrandHQ1FWings';

  const interactiveObjects: THREE.Object3D[] = [];
  const eastServerLeds: THREE.MeshBasicMaterial[] = [];

  const floorTex = createOakWoodTexture();
  floorTex.repeat.set(9, 4);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.42,
    metalness: 0.08,
  });

  const skylineTex = createSkylineTexture();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e2532, roughness: 0.58, metalness: 0.08 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x8f6540, roughness: 0.48, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.3, metalness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.28, metalness: 0.82 });
  const glassMat = lowPower
    ? new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.16,
        roughness: 0.14,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.15,
        roughness: 0.06,
        metalness: 0.1,
        clearcoat: 1.0,
        side: THREE.DoubleSide,
      });
  const warmLedMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const neonRedLedMat = new THREE.MeshBasicMaterial({ color: 0xff453a });
  const coolLedMat = new THREE.MeshBasicMaterial({ color: 0x13aff0 });
  const pinkLedMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });

  // =========================================================================
  // 1. GRAND 2ND FLOOR DECK (34.0m x 10.6m: X -17..+17, Z -8.0..+2.6)
  // =========================================================================
  const slab = new THREE.Mesh(new THREE.BoxGeometry(34.0, 0.24, 10.6), floorMat);
  slab.position.set(0, SECOND_FLOOR_Y - 0.12, -2.7);
  slab.receiveShadow = !lowPower;
  floor2Group.add(slab);

  // Architectural matte-black front fascia beam + Ref 1 iconic Neon Crimson-Coral LED Strip!
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(34.08, 0.3, 0.18), trimMat);
  fascia.position.set(0, SECOND_FLOOR_Y - 0.12, 2.62);
  floor2Group.add(fascia);

  const neonFrontRibbon = new THREE.Mesh(new THREE.BoxGeometry(34.02, 0.055, 0.2), neonRedLedMat);
  neonFrontRibbon.position.set(0, SECOND_FLOOR_Y - 0.13, 2.63);
  floor2Group.add(neonFrontRibbon);

  const underGlow = new THREE.Mesh(new THREE.BoxGeometry(33.4, 0.028, 0.05), neonRedLedMat);
  underGlow.position.set(0, SECOND_FLOOR_Y - 0.27, 2.62);
  floor2Group.add(underGlow);

  // Ref 1 Signature: 3 Glossy Wall-Mounted Atrium Display Screens on Center Mezzanine Fascia!
  const makeAtriumScreen = (label: string, accent: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 144;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0d111a';
      ctx.fillRect(0, 0, 256, 144);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, 256, 12);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(label, 18, 52);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? accent : '#334155';
        ctx.fillRect(20 + i * 36, 118 - (22 + ((i * 19) % 45)), 24, 22 + ((i * 19) % 45));
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: tex });
  };
  const screenConfigs: Array<[number, string, string]> = [
    [-2.05, 'LIVE METRICS', '#ff453a'],
    [0.0, 'KRISTO AI HQ', '#13aff0'],
    [2.05, 'DEPLOY STATUS', '#34d399'],
  ];
  for (const [sx, slabel, scol] of screenConfigs) {
    const scrFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.02, 0.08), trimMat);
    scrFrame.position.set(sx, SECOND_FLOOR_Y + 0.56, 2.72);
    floor2Group.add(scrFrame);
    const scrFace = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.9), makeAtriumScreen(slabel, scol));
    scrFace.position.set(sx, SECOND_FLOOR_Y + 0.56, 2.765);
    floor2Group.add(scrFace);
  }

  // Ref 2 Signature: Bold Luminous Fascia Wall Lettering ("WORKING TOGETHER · KRISTO HQ") over East Wing!
  const motoCanvas = document.createElement('canvas');
  motoCanvas.width = 768;
  motoCanvas.height = 140;
  const mCtx = motoCanvas.getContext('2d');
  if (mCtx) {
    mCtx.fillStyle = '#1b283f';
    mCtx.fillRect(0, 0, 768, 140);
    mCtx.fillStyle = '#ffffff';
    mCtx.font = '800 38px Inter, system-ui, sans-serif';
    mCtx.textAlign = 'center';
    mCtx.fillText('WORKING TOGETHER', 384, 64);
    mCtx.fillStyle = '#38d2ff';
    mCtx.font = '700 24px monospace';
    mCtx.fillText('IS THE WAY · KRISTO GRAND HQ', 384, 108);
  }
  const motoTex = new THREE.CanvasTexture(motoCanvas);
  motoTex.colorSpace = THREE.SRGBColorSpace;
  const motoBand = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.92, 0.12), new THREE.MeshStandardMaterial({ color: 0x1b283f, roughness: 0.55 }));
  motoBand.position.set(9.2, SECOND_FLOOR_Y + 0.48, 2.62);
  floor2Group.add(motoBand);
  const motoMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.84), new THREE.MeshBasicMaterial({ map: motoTex }));
  motoMesh.position.set(9.2, SECOND_FLOOR_Y + 0.48, 2.69);
  floor2Group.add(motoMesh);

  // Slim structural steel columns supporting spacious mezzanine along Z = +2.45 (clear of doorways)
  for (const px of [-16.8, -11.5, -5.8, 5.8, 11.5, 16.8]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, SECOND_FLOOR_Y, 0.16), trimMat);
    col.position.set(px, SECOND_FLOOR_Y / 2, 2.45);
    col.castShadow = !lowPower;
    floor2Group.add(col);
  }

  // --- Frameless Glass Atrium Railing along 2F Front (opening at X: 12.6..16.2 for Grand Amphitheater Stairs) ---
  const railSegments: Array<{ x1: number; x2: number }> = [
    { x1: -16.85, x2: 12.55 },
    { x1: 16.25, x2: 16.85 },
  ];
  for (const seg of railSegments) {
    const len = seg.x2 - seg.x1;
    const cx = (seg.x1 + seg.x2) / 2;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len, 0.96, 0.035), glassMat);
    glass.position.set(cx, SECOND_FLOOR_Y + 0.48, 2.56);
    floor2Group.add(glass);

    const handrail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.055, 0.075), trimMat);
    handrail.position.set(cx, SECOND_FLOOR_Y + 0.98, 2.56);
    floor2Group.add(handrail);
  }

  // =========================================================================
  // 2. REF 2 ICONIC GRAND AMPHITHEATER BLEACHER STAIRS + TALL WALNUT BOOKSHELF WALL (X = 12.4..16.2)
  // =========================================================================
  const stairX = 14.55;
  const stairWidth = 3.25;
  const stepCount = 11;
  const zStart = 6.5;
  const zEnd = 2.45;
  const bleacherOakMat = new THREE.MeshStandardMaterial({ color: 0xc29563, roughness: 0.44 });
  const bleacherRiserMat = new THREE.MeshStandardMaterial({ color: 0x1e2c44, roughness: 0.52 });

  for (let i = 0; i < stepCount; i++) {
    const t0 = i / stepCount;
    const t1 = (i + 1) / stepCount;
    const sy = t1 * SECOND_FLOOR_Y;
    const sz = zStart + (zEnd - zStart) * t1;
    const depth = (zStart - zEnd) / stepCount + 0.06;

    // Solid stepped bleacher riser block
    const stepBlock = new THREE.Mesh(
      new THREE.BoxGeometry(stairWidth, sy, depth),
      i % 2 === 0 ? bleacherRiserMat : trimMat
    );
    stepBlock.position.set(stairX, sy / 2, sz);
    stepBlock.receiveShadow = !lowPower;
    floor2Group.add(stepBlock);

    // Warm oak seating/walking tread top
    const tread = new THREE.Mesh(new THREE.BoxGeometry(stairWidth + 0.04, 0.08, depth + 0.06), bleacherOakMat);
    tread.position.set(stairX, sy - 0.02, sz);
    tread.castShadow = !lowPower;
    tread.receiveShadow = !lowPower;
    floor2Group.add(tread);

    // Warm glowing LED step under-strip (iconic Ref 2 glowing amphitheater stairs!)
    const led = new THREE.Mesh(new THREE.BoxGeometry(stairWidth - 0.16, 0.028, 0.03), warmLedMat);
    led.position.set(stairX, sy - 0.075, sz + depth / 2 + 0.02);
    floor2Group.add(led);

    // Mini decorative potted plants resting on alternating bleacher edges (Ref 2 detail!)
    if (i === 2 || i === 5 || i === 8) {
      addArchitecturalPlant(floor2Group, stairX - stairWidth / 2 + 0.35 + (i === 5 ? 2.5 : 0), sy, sz, 0.42, lowPower);
    }
    void t0;
  }

  // Floor-to-Ceiling Tall Walnut Cube Bookshelf Wall flanking the left side of the Amphitheater Stairs (Ref 2!)
  const tallShelf = new THREE.Group();
  tallShelf.position.set(12.55, 0, 4.48);
  floor2Group.add(tallShelf);
  const shelfW = 0.56;
  const shelfD = 4.05;
  const shelfH = SECOND_FLOOR_Y + 0.06;
  const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, shelfH, shelfD), walnutMat);
  shelfBack.position.set(0.24, shelfH / 2, 0);
  tallShelf.add(shelfBack);
  for (let row = 0; row <= 6; row++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(shelfW, 0.06, shelfD), walnutMat);
    plank.position.set(0, 0.04 + row * (shelfH / 6), 0);
    tallShelf.add(plank);
  }
  for (let col = 0; col <= 5; col++) {
    const div = new THREE.Mesh(new THREE.BoxGeometry(shelfW, shelfH, 0.06), walnutMat);
    div.position.set(0, shelfH / 2, -shelfD / 2 + col * (shelfD / 5));
    tallShelf.add(div);
  }

  // =========================================================================
  // 3. REF 2 COLOR-CODED ARCHITECTURAL 2ND FLOOR REAR WALLS & MOTIVATIONAL ART
  // =========================================================================
  const backWall2F = new THREE.Mesh(new THREE.BoxGeometry(34.0, 4.05, 0.16), wallMat);
  backWall2F.position.set(0, SECOND_FLOOR_Y + 2.025, -7.92);
  backWall2F.receiveShadow = !lowPower;
  floor2Group.add(backWall2F);

  // Ref 2 Color-Blocked Architectural Suite Feature Walls (Midnight Navy / Sage Green / Terracotta Coral / Obsidian)
  const suitePanels: Array<{ x: number; w: number; color: number }> = [
    { x: -13.8, w: 6.2, color: 0x22324d }, // Deep Architectural Navy (Kenzaki)
    { x: -8.3, w: 4.8, color: 0x2f5e4e },  // Sage Forest Green (Sinsuke)
    { x: 0.0, w: 11.4, color: 0xb25435 },  // Warm Terracotta Coral (Creative Studio: Kachina, Sayu, Amane)
    { x: 11.4, w: 11.0, color: 0x1e293b }, // Matte Obsidian Tech Slate (Astrez & Morry)
  ];
  for (const sp of suitePanels) {
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(sp.w, 3.85, 0.06),
      new THREE.MeshStandardMaterial({ color: sp.color, roughness: 0.68, metalness: 0.06 })
    );
    panel.position.set(sp.x, SECOND_FLOOR_Y + 1.98, -7.81);
    panel.receiveShadow = !lowPower;
    floor2Group.add(panel);
  }

  // Ref 2 Glowing Motivational Studio Wall Signs ("DO IT NOW!" & "THINK OUT OF THE BOX")
  const addWallPoster = (px: number, text1: string, text2: string, bgHex: string) => {
    const pc = document.createElement('canvas');
    pc.width = 256;
    pc.height = 192;
    const pctx = pc.getContext('2d');
    if (pctx) {
      pctx.fillStyle = bgHex;
      pctx.fillRect(0, 0, 256, 192);
      pctx.strokeStyle = 'rgba(255,255,255,0.75)';
      pctx.lineWidth = 8;
      pctx.strokeRect(12, 12, 232, 168);
      pctx.fillStyle = '#ffffff';
      pctx.font = '800 34px Inter, system-ui, sans-serif';
      pctx.textAlign = 'center';
      pctx.fillText(text1, 128, 84);
      pctx.font = '700 28px Inter, system-ui, sans-serif';
      pctx.fillText(text2, 128, 134);
    }
    const ptex = new THREE.CanvasTexture(pc);
    ptex.colorSpace = THREE.SRGBColorSpace;
    const poster = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.08),
      new THREE.MeshBasicMaterial({ map: ptex })
    );
    poster.position.set(px, SECOND_FLOOR_Y + 2.35, -7.75);
    floor2Group.add(poster);
  };
  addWallPoster(-14.6, 'DO IT', 'NOW!', '#c25938');
  addWallPoster(4.85, 'THINK OUT', 'OF THE BOX', '#1e2c44');

  // Subtle panoramic twilight accent windows flanking rear suites
  for (const wx of [-10.85, 10.85]) {
    const winSky = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.15),
      new THREE.MeshBasicMaterial({ map: skylineTex })
    );
    winSky.position.set(wx, SECOND_FLOOR_Y + 2.1, -7.76);
    floor2Group.add(winSky);

    const winFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(5.7, 2.25, 0.08)),
      new THREE.LineBasicMaterial({ color: 0x13aff0, transparent: true, opacity: 0.55 })
    );
    winFrame.position.set(wx, SECOND_FLOOR_Y + 2.1, -7.73);
    floor2Group.add(winFrame);
  }

  // Center Neon Studio Sign
  const signTex = createNeonSignTexture(
    'KRISTO OFFICE · GRAND HQ LT. 2',
    'AI RESEARCH · CREATIVE & SOCIAL · SERVER OPS · 11 LIVE AGENTS'
  );
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.08),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, SECOND_FLOOR_Y + 2.25, -7.75);
  floor2Group.add(signMesh);

  // Sleek Architectural Open Roofline Cornice Frame (gives crisp grand 2-story silhouette without blocking view!)
  const roofY = SECOND_FLOOR_Y + 4.02;
  const cove2F = new THREE.Mesh(new THREE.BoxGeometry(33.4, 0.045, 0.045), warmLedMat);
  cove2F.position.set(0, roofY - 0.16, -7.78);
  floor2Group.add(cove2F);

  const topBeamBack = new THREE.Mesh(new THREE.BoxGeometry(34.2, 0.2, 0.28), trimMat);
  topBeamBack.position.set(0, roofY, -7.88);
  floor2Group.add(topBeamBack);

  const topBeamFront = new THREE.Mesh(new THREE.BoxGeometry(34.2, 0.14, 0.18), trimMat);
  topBeamFront.position.set(0, roofY, 2.62);
  floor2Group.add(topBeamFront);

  const roofBrassRim = new THREE.Mesh(new THREE.BoxGeometry(34.2, 0.032, 0.2), brassMat);
  roofBrassRim.position.set(0, roofY + 0.09, 2.62);
  floor2Group.add(roofBrassRim);

  // Subtle architectural roof cross-ribs over the rear bays (leaves interior 100% open & bright)
  for (const rx of [-16.92, -5.8, 5.8, 16.92]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 10.65), trimMat);
    rib.position.set(rx, roofY, -2.65);
    floor2Group.add(rib);
  }

  // East Full-Height 2-Story Glass Curtain Wall (X = +16.92, Z: -8.0..+10.0)
  const eastGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 8.2, 17.8), glassMat);
  eastGlass.position.set(16.92, 4.1, 1.0);
  floor1WingsGroup.add(eastGlass);
  for (const mz of [-7.9, -4.4, -0.9, 2.6, 6.2, 9.8]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 8.3, 0.09), trimMat);
    mullion.position.set(16.92, 4.15, mz);
    floor1WingsGroup.add(mullion);
  }
  const topBeamRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 18.0), trimMat);
  topBeamRight.position.set(16.92, roofY, 1.0);
  floor1WingsGroup.add(topBeamRight);

  // =========================================================================
  // 4. 2ND FLOOR 3 GRAND GLASS SUITES + FURNITURE + LINEAR PENDANTS
  // =========================================================================
  // Smoked-glass partitions (X = -5.8 & +5.8, Z: -7.8..-2.2 -> leaves wide 4.6m open promenade south!)
  addGlassPartition2F(floor2Group, -5.8, -5.0, 5.6, 3.7, true, 0xff453a, lowPower);
  addGlassPartition2F(floor2Group, 5.8, -5.0, 5.6, 3.7, true, 0x13aff0, lowPower);

  // Spacious slate/charcoal zone rugs contrasting against the warm oak 2F deck
  const rugs = [
    { x: -11.3, z: -4.4, w: 9.8, d: 5.8, color: 0x26344a }, // West Navy/Sage Research Suite
    { x: 0.0, z: -4.2, w: 10.6, d: 6.2, color: 0x3b2c2a },  // Center Warm Terracotta Creative Suite
    { x: 11.3, z: -4.4, w: 9.8, d: 5.8, color: 0x1e2c38 },  // East Obsidian Server & Media Vault
  ];
  for (const r of rugs) {
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(r.w, 0.02, r.d),
      new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.92, metalness: 0.02 })
    );
    rug.position.set(r.x, SECOND_FLOOR_Y + 0.01, r.z);
    rug.receiveShadow = !lowPower;
    floor2Group.add(rug);
  }

  // Single balanced center warm PointLight on desktop only (mobile relies on fast Hemisphere + Directional!)
  if (!lowPower) {
    const center2FLight = new THREE.PointLight(0xfef3c7, 2.2, 28, 1.2);
    center2FLight.position.set(0, SECOND_FLOOR_Y + 3.2, -2.5);
    floor2Group.add(center2FLight);
  }

  // 3 Floating Linear Pendant Lights above the 3 suites
  const pendants: Array<{ x: number; mat: THREE.Material }> = [
    { x: -11.0, mat: warmLedMat },
    { x: 0.0, mat: pinkLedMat },
    { x: 11.0, mat: coolLedMat },
  ];
  for (const p of pendants) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 0.12), trimMat);
    bar.position.set(p.x, SECOND_FLOOR_Y + 3.45, -4.6);
    floor2Group.add(bar);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.026, 0.08), p.mat);
    glow.position.set(p.x, SECOND_FLOOR_Y + 3.41, -4.6);
    floor2Group.add(glow);
  }

  // West Suite Bookshelf (Kenzaki & Sinsuke)
  const shelf2F = new THREE.Group();
  shelf2F.position.set(-16.25, SECOND_FLOOR_Y, -4.2);
  const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.45, 3.6), walnutMat);
  sFrame.position.y = 1.225;
  shelf2F.add(sFrame);
  for (let row = 0; row < 4; row++) {
    const sLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 3.3), warmLedMat);
    sLed.position.set(0.24, 0.45 + row * 0.54, 0);
    shelf2F.add(sLed);
  }
  floor2Group.add(shelf2F);

  // Center Suite Executive Lounge Sofa + Glass Coffee Table (Z = +1.15, facing north!)
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x3a322d, roughness: 0.82 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xd99b44, roughness: 0.78 });
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.38, 0.88), sofaMat);
  sofaBase.position.set(0, SECOND_FLOOR_Y + 0.19, 1.15);
  sofaBase.castShadow = !lowPower;
  floor2Group.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.52, 0.16), sofaMat);
  sofaBack.position.set(0, SECOND_FLOOR_Y + 0.56, 1.54);
  floor2Group.add(sofaBack);
  for (const px of [-1.15, 0, 1.15]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.18), cushionMat);
    pillow.position.set(px, SECOND_FLOOR_Y + 0.52, 1.34);
    floor2Group.add(pillow);
  }
  const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.055, 0.68), glassMat);
  coffeeTbl.position.set(0, SECOND_FLOOR_Y + 0.36, 0.08);
  floor2Group.add(coffeeTbl);

  // East Suite Server Vault Racks (Astrez & Morry — Interactive!)
  addServerRack(floor2Group, 15.8, SECOND_FLOOR_Y, -6.2, lowPower, eastServerLeds, interactiveObjects);
  addServerRack(floor2Group, 15.8, SECOND_FLOOR_Y, -4.8, lowPower, eastServerLeds, interactiveObjects);
  addServerRack(floor2Group, 15.8, SECOND_FLOOR_Y, -3.4, lowPower, eastServerLeds, interactiveObjects);

  // =========================================================================
  // 5. 1ST FLOOR WEST & EAST WINGS (Always visible in L1 cutaway!)
  // =========================================================================
  const westRug = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.018, 10.6),
    new THREE.MeshStandardMaterial({ color: 0x26211d, roughness: 0.92 })
  );
  westRug.position.set(-14.2, 0.009, 0.6);
  floor1WingsGroup.add(westRug);

  // Reading Sofa in West Wing overlooking skyline
  const wSofa = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.4, 2.3), sofaMat);
  wSofa.position.set(-13.8, 0.2, 4.2);
  floor1WingsGroup.add(wSofa);
  const wSofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 2.3), sofaMat);
  wSofaBack.position.set(-13.45, 0.55, 4.2);
  floor1WingsGroup.add(wSofaBack);

  // East Wing Grand Stair Lobby Rug + Visitor Lounge Sofa
  const eastRug = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 0.018, 6.2),
    new THREE.MeshStandardMaterial({ color: 0x29201c, roughness: 0.92 })
  );
  eastRug.position.set(14.2, 0.009, 6.4);
  floor1WingsGroup.add(eastRug);

  const lobbySofa = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.38, 0.84), sofaMat);
  lobbySofa.position.set(14.3, 0.19, 8.6);
  floor1WingsGroup.add(lobbySofa);
  const lobbyBack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.16), sofaMat);
  lobbyBack.position.set(14.3, 0.54, 8.98);
  floor1WingsGroup.add(lobbyBack);

  // =========================================================================
  // 6. SLEEK ARCHITECTURAL PLANTS
  // =========================================================================
  addArchitecturalPlant(floor2Group, -15.9, SECOND_FLOOR_Y, 1.85, 1.1, lowPower);
  addArchitecturalPlant(floor2Group, -6.2, SECOND_FLOOR_Y, 1.85, 1.0, lowPower);
  addArchitecturalPlant(floor2Group, 6.2, SECOND_FLOOR_Y, 1.85, 1.0, lowPower);
  addArchitecturalPlant(floor2Group, 15.8, SECOND_FLOOR_Y, -7.2, 1.1, lowPower);
  addArchitecturalPlant(floor1WingsGroup, -15.8, 0, 8.6, 1.15, lowPower);
  addArchitecturalPlant(floor1WingsGroup, 15.9, 0, 8.6, 1.15, lowPower);

  // Rich interior props split properly between L2 and L1 Wings
  const propsHandles = buildRichInteriorProps(floor2Group, floor1WingsGroup, SECOND_FLOOR_Y, lowPower);
  interactiveObjects.push(...propsHandles.interactiveObjects);

  scene.add(floor1WingsGroup);
  scene.add(floor2Group);

  return {
    floor2Group,
    floor1WingsGroup,
    interactiveObjects,
    photoRingMat: propsHandles.photoRingMat,
    vendingScreenMat: propsHandles.vendingScreenMat,
    eastServerLeds,
  };
}
