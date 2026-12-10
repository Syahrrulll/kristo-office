import * as THREE from 'three';

function makeCanvasMat(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.MeshBasicMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex });
}

export interface RichInteriorPropsHandles {
  interactiveObjects: THREE.Object3D[];
  photoRingMat: THREE.MeshBasicMaterial;
  vendingScreenMat: THREE.MeshBasicMaterial;
}

/**
 * Rich, cohesive modern studio interior props across the expanded Grand 2nd Floor (34m x 10.6m)
 * and 1st Floor West/East Wings, using InstancedMesh for books to keep draw calls ultra-low on mobile.
 */
export function buildRichInteriorProps(
  floor2Parent: THREE.Group,
  floor1WingsParent: THREE.Group,
  floor2Y: number,
  lowPower = false
): RichInteriorPropsHandles {
  const interactiveObjects: THREE.Object3D[] = [];

  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.46, metalness: 0.1 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x221f1d, roughness: 0.32, metalness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.28, metalness: 0.84 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.45 });
  const glassMat = lowPower
    ? new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.3, roughness: 0.15 })
    : new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.28, roughness: 0.08 });

  // =========================================================================
  // 1. 2F WEST SUITE (KENZAKI & SINSUKE): INSTANCED BOOKSHELF, AI RESEARCH BOARD,
  //    WATER DISPENSER & COLLAB BENCH
  // =========================================================================
  // 56 colorful books rendered in 1 single InstancedMesh draw call!
  const bookPalette = [0xd97706, 0x2563eb, 0x059669, 0xe11d48, 0x7c3aed, 0xf59e0b, 0x0284c7, 0xd4d4d8];
  const bookGeo = new THREE.BoxGeometry(0.24, 0.28, 0.085);
  const bookMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const totalBooks = 4 * 14;
  const bookInst = new THREE.InstancedMesh(bookGeo, bookMat, totalBooks);
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  let bIdx = 0;
  for (let row = 0; row < 4; row++) {
    const by = floor2Y + 0.56 + row * 0.54;
    for (let bi = 0; bi < 14; bi++) {
      const scaleY = 0.82 + ((row * 7 + bi * 3) % 5) * 0.08;
      dummy.position.set(-16.12, by + 0.07 * scaleY, -5.65 + bi * 0.22);
      dummy.scale.set(1, scaleY, 0.85 + ((bi * 5) % 3) * 0.14);
      dummy.updateMatrix();
      bookInst.setMatrixAt(bIdx, dummy.matrix);
      colorTmp.setHex(bookPalette[(row * 5 + bi) % bookPalette.length]);
      bookInst.setColorAt(bIdx, colorTmp);
      bIdx++;
    }
  }
  bookInst.instanceMatrix.needsUpdate = true;
  if (bookInst.instanceColor) bookInst.instanceColor.needsUpdate = true;
  floor2Parent.add(bookInst);

  // Freestanding AI Research Glass Whiteboard (West Suite — Interactive!)
  const boardGrp = new THREE.Group();
  boardGrp.position.set(-11.0, floor2Y, 0.75);
  boardGrp.rotation.y = Math.PI;
  boardGrp.userData.prop = 'call_meeting';
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.4, 0.05), darkMetal);
  boardFrame.position.y = 1.45;
  boardGrp.add(boardFrame);
  for (const lx of [-1.05, 1.05]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.85, 8), darkMetal);
    leg.position.set(lx, 0.925, 0);
    boardGrp.add(leg);
  }
  const boardMat = makeCanvasMat(512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#12151f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6d28d9';
    ctx.fillRect(0, 0, w, 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('AI RESEARCH & SCRIPT PIPELINE', 18, 27);
    const notes = [
      { x: 24, y: 64, c: '#fbbf24', t: 'HOOK V3' },
      { x: 180, y: 64, c: '#a78bfa', t: '9ROUTER AI' },
      { x: 336, y: 64, c: '#34d399', t: 'AUTO FLOW' },
    ];
    for (const n of notes) {
      ctx.fillStyle = n.c;
      ctx.fillRect(n.x, n.y, 140, 88);
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(n.t, n.x + 14, n.y + 34);
      ctx.fillRect(n.x + 14, n.y + 52, 95, 6);
      ctx.fillRect(n.x + 14, n.y + 66, 70, 6);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(30, 260);
    ctx.lineTo(140, 220);
    ctx.lineTo(260, 238);
    ctx.lineTo(390, 185);
    ctx.lineTo(480, 175);
    ctx.stroke();
  });
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 1.28), boardMat);
  boardFace.position.set(0, 1.45, 0.032);
  boardGrp.add(boardFace);
  const boardBack = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 1.28), boardMat);
  boardBack.position.set(0, 1.45, -0.032);
  boardBack.rotation.y = Math.PI;
  boardGrp.add(boardBack);
  floor2Parent.add(boardGrp);
  interactiveObjects.push(boardGrp);

  // Water Dispenser with Blue Gallon Jug (West Suite Corridor Corner)
  const dispenser = new THREE.Group();
  dispenser.position.set(-6.5, floor2Y, -7.25);
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 0.42), whiteMat);
  dBody.position.y = 0.525;
  dispenser.add(dBody);
  const dRecess = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.05), darkMetal);
  dRecess.position.set(0, 0.82, 0.2);
  dispenser.add(dRecess);
  const gallon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.46, 12),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48, roughness: 0.15 })
  );
  gallon.position.y = 1.28;
  dispenser.add(gallon);
  floor2Parent.add(dispenser);

  // =========================================================================
  // 2. 2F CENTER CREATIVE & SOCIAL STUDIO (KACHINA, SAYU, AMANE):
  //    MOODBOARD GALLERY, MINI ESPRESSO & MATCHA BAR, CREATOR PHOTO CORNER
  // =========================================================================
  const artConfigs = [
    { x: -4.2, title: 'THUMBNAIL PALETTE', colors: ['#f43f5e', '#f59e0b', '#8b5cf6', '#06b6d4'] },
    { x: 4.2, title: 'UI DESIGN SYSTEM', colors: ['#10b981', '#38bdf8', '#fbbf24', '#ec4899'] },
  ];
  for (const art of artConfigs) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.15, 0.06), brassMat);
    frame.position.set(art.x, floor2Y + 2.05, -7.8);
    floor2Parent.add(frame);

    const artMat = makeCanvasMat(320, 220, (ctx, w, h) => {
      ctx.fillStyle = '#141218';
      ctx.fillRect(0, 0, w, h);
      art.colors.forEach((col, ci) => {
        ctx.fillStyle = col;
        ctx.fillRect(18 + ci * 72, 22, 60, 128);
      });
      ctx.fillStyle = '#f4f4f5';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(art.title, 20, 186);
    });
    const canvasFace = new THREE.Mesh(new THREE.PlaneGeometry(1.54, 1.04), artMat);
    canvasFace.position.set(art.x, floor2Y + 2.05, -7.765);
    floor2Parent.add(canvasFace);
  }

  // 2F Mini Espresso & Matcha Bar (Interactive: brew_coffee!)
  const credenza = new THREE.Group();
  credenza.position.set(-4.1, floor2Y, 1.15);
  credenza.userData.prop = 'brew_coffee';
  const cCab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.82, 0.56), walnutMat);
  cCab.position.y = 0.41;
  cCab.castShadow = !lowPower;
  credenza.add(cCab);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.04, 0.62), darkMetal);
  cTop.position.y = 0.84;
  credenza.add(cTop);
  const espresso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.3), darkMetal);
  espresso.position.set(-0.4, 1.04, 0);
  credenza.add(espresso);
  const espressoLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.03, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );
  espressoLed.position.set(-0.4, 1.16, 0.155);
  credenza.add(espressoLed);
  for (let ci = 0; ci < 3; ci++) {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.034, 0.085, 10),
      ci === 1 ? new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.35 }) : whiteMat
    );
    cup.position.set(0.15 + ci * 0.16, 0.9, 0.05);
    credenza.add(cup);
  }
  floor2Parent.add(credenza);
  interactiveObjects.push(credenza);

  // 2F Creator Photo & Ring-Light Studio Corner (Sleek dark studio corner — Interactive: photo_flash!)
  const photoStudio = new THREE.Group();
  photoStudio.position.set(4.1, floor2Y, 1.05);
  photoStudio.userData.prop = 'photo_flash';

  const studioMatBackdrop = new THREE.MeshStandardMaterial({ color: 0x18181f, roughness: 0.82 });
  const studioRug = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.02, 1.85), studioMatBackdrop);
  studioRug.position.y = 0.01;
  photoStudio.add(studioRug);

  // Sleek LED Ring Light on Tripod
  const ringPole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 1.65, 8), darkMetal);
  ringPole.position.set(0.55, 0.825, 0.35);
  photoStudio.add(ringPole);

  const photoRingMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const ringHalo = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.028, 10, 22), photoRingMat);
  ringHalo.position.set(0.55, 1.78, 0.35);
  ringHalo.rotation.y = -Math.PI * 0.25;
  photoStudio.add(ringHalo);

  // Compact DSLR Camera Tripod facing photo spot
  const camPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 1.32, 8), darkMetal);
  camPole.position.set(-0.52, 0.66, 0.42);
  photoStudio.add(camPole);
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.14), darkMetal);
  camBody.position.set(-0.52, 1.38, 0.42);
  camBody.rotation.y = Math.PI * 0.25;
  photoStudio.add(camBody);
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 10), glassMat);
  camLens.rotation.z = Math.PI / 2;
  camLens.position.set(-0.42, 1.38, 0.34);
  photoStudio.add(camLens);

  // Creator Stool
  const studioStool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.2, 0.48, 14),
    new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.5 })
  );
  studioStool.position.set(0, 0.24, -0.35);
  photoStudio.add(studioStool);

  floor2Parent.add(photoStudio);
  interactiveObjects.push(photoStudio);

  // Modern Brass Arc Floor Lamp next to 2F Lounge Sofa
  const lampGrp = new THREE.Group();
  lampGrp.position.set(-2.05, floor2Y, 1.25);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 14), darkMetal);
  lampBase.position.y = 0.025;
  lampGrp.add(lampBase);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 2.05, 8), brassMat);
  lampStem.position.y = 1.05;
  lampGrp.add(lampStem);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.24, 0.24, 14),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  lampShade.position.set(0.22, 2.02, 0);
  lampGrp.add(lampShade);
  floor2Parent.add(lampGrp);

  // Decorative Magazines & Ceramic Vase on 2F Glass Coffee Table (0, floor2Y+0.39, 0.08)
  const mag1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.02, 0.36),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 })
  );
  mag1.position.set(-0.32, floor2Y + 0.4, 0.08);
  mag1.rotation.y = 0.22;
  floor2Parent.add(mag1);
  const vase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.09, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.25, metalness: 0.7 })
  );
  vase.position.set(0.28, floor2Y + 0.51, 0.08);
  floor2Parent.add(vase);

  // 4 Colorful Lounge Beanbags on 2F Center Creative Zone (open chill area between desks & sofa)
  const beanColors = [0x3b82f6, 0x10b981, 0xf59e0b, 0xec4899];
  const beanPos: Array<[number, number]> = [
    [-2.1, -1.75],
    [-0.95, -2.05],
    [1.05, -2.05],
    [2.15, -1.75],
  ];
  beanPos.forEach(([bx, bz], bi) => {
    const bag = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 12, 8),
      new THREE.MeshStandardMaterial({ color: beanColors[bi], roughness: 0.85 })
    );
    bag.scale.set(1.15, 0.58, 1.15);
    bag.position.set(bx, floor2Y + 0.19, bz);
    floor2Parent.add(bag);
  });

  // =========================================================================
  // 3. 2F EAST SUITE (ASTREZ & MORRY):
  //    WALL TELEMETRY MONITOR, ASSET VAULT CABINET & ATRIUM BENCHES
  // =========================================================================
  const teleMat = makeCanvasMat(512, 220, (ctx, w, h) => {
    ctx.fillStyle = '#071318';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('TUNNEL & SERVER OPS · 99.98% UP', 22, 38);
    for (let i = 0; i < 12; i++) {
      const bh = 35 + ((i * 29) % 85);
      ctx.fillStyle = i % 3 === 0 ? '#38bdf8' : '#10b981';
      ctx.fillRect(24 + i * 38, 175 - bh, 24, bh);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px monospace';
    ctx.fillText('VIPERWIN 9ROUTER · NEON DB · CLOUDFLARE TUNNEL · 11 AI LIVE', 24, 202);
  });
  const teleGroup = new THREE.Group();
  teleGroup.position.set(10.5, floor2Y + 2.45, -7.74);
  teleGroup.userData.prop = 'ping_server';
  const teleFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 0.08), darkMetal);
  teleGroup.add(teleFrame);
  const teleFace = new THREE.Mesh(new THREE.PlaneGeometry(2.66, 1.08), teleMat);
  teleFace.position.z = 0.05;
  teleGroup.add(teleFace);
  floor2Parent.add(teleGroup);
  interactiveObjects.push(teleGroup);

  // Asset Storage Vault Cabinet (Morry's Archive Corner)
  const vault = new THREE.Group();
  vault.position.set(6.6, floor2Y, -7.25);
  const vBody = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.65, 0.56), darkMetal);
  vBody.position.y = 0.825;
  vault.add(vBody);
  for (let di = 0; di < 3; di++) {
    const drawer = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.42, 0.04), walnutMat);
    drawer.position.set(0, 0.34 + di * 0.5, 0.29);
    vault.add(drawer);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.04), brassMat);
    handle.position.set(0, 0.38 + di * 0.5, 0.32);
    vault.add(handle);
  }
  floor2Parent.add(vault);

  // Minimalist Panoramic Atrium Viewing Benches along L2 South Promenade
  for (const bx of [-8.8, 8.8]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.48), walnutMat);
    bench.position.set(bx, floor2Y + 0.44, 1.9);
    floor2Parent.add(bench);
    for (const lx of [-0.78, 0.78]) {
      const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.4), darkMetal);
      bLeg.position.set(bx + lx, floor2Y + 0.21, 1.9);
      floor2Parent.add(bLeg);
    }
  }

  // =========================================================================
  // 4. 1F WEST WING (SUMIRE TECH WORKSHOP & SKYLINE LOUNGE) -> floor1WingsParent!
  // =========================================================================
  const vend = new THREE.Group();
  vend.position.set(-15.2, 0, -6.9);
  vend.userData.prop = 'grab_snack';
  const vBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.05, 0.76), darkMetal);
  vBox.position.y = 1.025;
  vBox.castShadow = !lowPower;
  vend.add(vBox);
  const vendingScreenMat = makeCanvasMat(256, 420, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#09090b';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('SNACK & DRINKS', 24, 30);
    const cols = ['#ef4444', '#38bdf8', '#22c55e', '#facc15', '#ec4899'];
    for (let r = 0; r < 5; r++) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(14, 62 + r * 62, w - 28, 48);
      for (let c = 0; c < 5; c++) {
        ctx.fillStyle = cols[(r + c) % cols.length];
        ctx.fillRect(24 + c * 44, 72 + r * 62, 28, 32);
      }
    }
  });
  const vendFront = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.56), vendingScreenMat);
  vendFront.position.set(0, 1.15, 0.39);
  vend.add(vendFront);
  floor1WingsParent.add(vend);
  interactiveObjects.push(vend);

  // Spare Parts & Hardware Rack for Sumire
  const toolRack = new THREE.Group();
  toolRack.position.set(-12.6, 0, -7.1);
  const tFrame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.9, 0.5), darkMetal);
  tFrame.position.y = 0.95;
  toolRack.add(tFrame);
  const crateCols = [0xfacc15, 0x38bdf8, 0x34d399, 0xfb923c];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.28, 0.4),
        new THREE.MeshStandardMaterial({ color: crateCols[(row + col) % crateCols.length], roughness: 0.5 })
      );
      crate.position.set(-0.48 + col * 0.48, 0.36 + row * 0.54, 0.04);
      toolRack.add(crate);
    }
  }
  floor1WingsParent.add(toolRack);

  // Reading Side Table + Warm Lamp next to West Wing Reading Sofa
  const sideTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.52, 14), walnutMat);
  sideTbl.position.set(-13.8, 0.26, 5.9);
  floor1WingsParent.add(sideTbl);
  const readLamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.16, 0.24, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  readLamp.position.set(-13.8, 0.68, 5.9);
  floor1WingsParent.add(readLamp);

  // =========================================================================
  // 5. 1F EAST WING GRAND STAIR LOBBY -> floor1WingsParent!
  // =========================================================================
  const pedestal = new THREE.Group();
  pedestal.position.set(12.5, 0, 6.2);
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.05, 0.44), walnutMat);
  pedBase.position.y = 0.525;
  pedestal.add(pedBase);
  const pedTop = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.48), brassMat);
  pedTop.position.y = 1.07;
  pedestal.add(pedTop);
  const pedSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.34),
    makeCanvasMat(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#14110f';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('↑ LANTAI 2', 42, 54);
      ctx.fillStyle = '#e4e4e7';
      ctx.font = '15px sans-serif';
      ctx.fillText('GRAND HQ STUDIO', 46, 92);
    })
  );
  pedSign.position.set(0, 1.25, 0.02);
  pedestal.add(pedSign);
  floor1WingsParent.add(pedestal);

  return { interactiveObjects, photoRingMat, vendingScreenMat };
}
