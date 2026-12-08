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

/**
 * Adds rich, cohesive modern studio interior props across 2nd Floor (3 suites)
 * and the new East & West 1st Floor wings, without blocking any walkable pathways.
 */
export function buildRichInteriorProps(parent: THREE.Group, floor2Y: number) {
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.46, metalness: 0.1 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x221f1d, roughness: 0.32, metalness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.28, metalness: 0.84 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.45 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
  });

  // =========================================================================
  // 1. 2F WEST SUITE (KENZAKI & SINSUKE): COLORFUL BOOKS, RESEARCH BOARD,
  //    WATER DISPENSER, COLLAB TABLE & STANDING LAMP
  // =========================================================================
  // Fill left bookshelf (at X = -15.4, Z = -4.2) with colorful hardcover books & decor boxes
  const bookPalette = [0xd97706, 0x2563eb, 0x059669, 0xe11d48, 0x7c3aed, 0xf59e0b, 0x0284c7, 0xd4d4d8];
  for (let row = 0; row < 4; row++) {
    const by = floor2Y + 0.56 + row * 0.54;
    for (let bi = 0; bi < 14; bi++) {
      const bh = 0.22 + ((row * 7 + bi * 3) % 5) * 0.025;
      const bw = 0.07 + ((bi * 5) % 3) * 0.02;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, bh, bw),
        new THREE.MeshStandardMaterial({ color: bookPalette[(row * 5 + bi) % bookPalette.length], roughness: 0.65 })
      );
      book.position.set(-15.26, by + bh / 2 - 0.06, -5.65 + bi * 0.22);
      parent.add(book);
    }
  }

  // Freestanding AI Research Glass Whiteboard (West Suite)
  const boardGrp = new THREE.Group();
  boardGrp.position.set(-10.4, floor2Y, -1.35);
  boardGrp.rotation.y = Math.PI;
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 0.05), darkMetal);
  boardFrame.position.y = 1.45;
  boardGrp.add(boardFrame);
  for (const lx of [-0.95, 0.95]) {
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
      { x: 180, y: 64, c: '#a78bfa', t: 'MCP SKILLS' },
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
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(1.98, 1.24), boardMat);
  boardFace.position.set(0, 1.45, 0.032);
  boardGrp.add(boardFace);
  const boardBack = new THREE.Mesh(new THREE.PlaneGeometry(1.98, 1.24), boardMat);
  boardBack.position.set(0, 1.45, -0.032);
  boardBack.rotation.y = Math.PI;
  boardGrp.add(boardBack);
  parent.add(boardGrp);

  // Water Dispenser with Blue Gallon Jug (West Suite Corridor Corner)
  const dispenser = new THREE.Group();
  dispenser.position.set(-6.3, floor2Y, -7.1);
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 0.42), whiteMat);
  dBody.position.y = 0.525;
  dispenser.add(dBody);
  const dRecess = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.05), darkMetal);
  dRecess.position.set(0, 0.82, 0.2);
  dispenser.add(dRecess);
  const gallon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.46, 14),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48, roughness: 0.1 })
  );
  gallon.position.y = 1.28;
  dispenser.add(gallon);
  parent.add(dispenser);

  // =========================================================================
  // 2. 2F CENTER CREATIVE STUDIO (KACHINA & SAYU):
  //    CREATIVE MOODBOARD GALLERY, MINI ESPRESSO CREDENZA, ARC LAMP & VASE
  // =========================================================================
  // 2 Framed Creative Moodboard Art Panels flanking the center neon sign
  const artConfigs = [
    { x: -4.2, title: 'THUMBNAIL PALETTE', colors: ['#f43f5e', '#f59e0b', '#8b5cf6', '#06b6d4'] },
    { x: 4.2, title: 'UI DESIGN SYSTEM', colors: ['#10b981', '#38bdf8', '#fbbf24', '#ec4899'] },
  ];
  for (const art of artConfigs) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.15, 0.06), brassMat);
    frame.position.set(art.x, floor2Y + 2.05, -7.61);
    parent.add(frame);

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
    canvasFace.position.set(art.x, floor2Y + 2.05, -7.575);
    parent.add(canvasFace);
  }

  // Mini Coffee & Snack Credenza in Center Creative Suite (behind right of sofa)
  const credenza = new THREE.Group();
  credenza.position.set(4.5, floor2Y, -1.2);
  const cCab = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.78, 0.5), walnutMat);
  cCab.position.y = 0.39;
  cCab.castShadow = true;
  credenza.add(cCab);
  const espresso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.28), darkMetal);
  espresso.position.set(-0.32, 0.96, 0);
  credenza.add(espresso);
  const espressoLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.03, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  espressoLed.position.set(-0.32, 1.08, 0.145);
  credenza.add(espressoLed);
  for (let ci = 0; ci < 3; ci++) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.08, 10), whiteMat);
    cup.position.set(0.15 + ci * 0.14, 0.82, 0.05);
    credenza.add(cup);
  }
  parent.add(credenza);

  // Modern Brass Arc Floor Lamp next to 2F Lounge Sofa
  const lampGrp = new THREE.Group();
  lampGrp.position.set(-2.1, floor2Y, -0.8);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 16), darkMetal);
  lampBase.position.y = 0.025;
  lampGrp.add(lampBase);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 2.05, 10), brassMat);
  lampStem.position.y = 1.05;
  lampGrp.add(lampStem);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.24, 0.24, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  lampShade.position.set(0.22, 2.02, 0);
  lampGrp.add(lampShade);
  parent.add(lampGrp);

  // Decorative Magazines & Ceramic Vase on 2F Glass Coffee Table (0, floor2Y+0.39, -1.78)
  const mag1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.02, 0.36),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 })
  );
  mag1.position.set(-0.32, floor2Y + 0.4, -1.75);
  mag1.rotation.y = 0.22;
  parent.add(mag1);
  const vase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.09, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.25, metalness: 0.7 })
  );
  vase.position.set(0.28, floor2Y + 0.51, -1.78);
  parent.add(vase);

  // =========================================================================
  // 3. 2F EAST SUITE (ASTREZ & MORRY):
  //    WALL TELEMETRY MONITOR, ASSET VAULT CABINET & DIAGNOSTIC BENCH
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
    // Live-looking telemetry bars
    for (let i = 0; i < 12; i++) {
      const bh = 35 + ((i * 29) % 85);
      ctx.fillStyle = i % 3 === 0 ? '#38bdf8' : '#10b981';
      ctx.fillRect(24 + i * 38, 175 - bh, 24, bh);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px monospace';
    ctx.fillText('VIPERWIN 9ROUTER · NEON DB · CLOUDFLARE TUNNEL · NAS VAULT', 24, 202);
  });
  const teleFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 0.08), darkMetal);
  teleFrame.position.set(10.6, floor2Y + 2.45, -7.54);
  parent.add(teleFrame);
  const teleFace = new THREE.Mesh(new THREE.PlaneGeometry(2.46, 1.02), teleMat);
  teleFace.position.set(10.6, floor2Y + 2.45, -7.49);
  parent.add(teleFace);

  // Asset Storage Vault Cabinet & Crates (Morry's Archive Corner)
  const vault = new THREE.Group();
  vault.position.set(6.5, floor2Y, -7.05);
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
  parent.add(vault);

  // 3 Acoustic Focus Pods + 4 Colorful Beanbags in 2F Center-Right Zone (signature HQ focus area!)
  for (let pi = 0; pi < 3; pi++) {
    const px = 1.6 + pi * 1.18;
    const pod = new THREE.Group();
    pod.position.set(px, floor2Y, -6.75);
    const podBack = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.85, 0.08), darkMetal);
    podBack.position.set(0, 0.925, -0.45);
    pod.add(podBack);
    for (const sx of [-0.5, 0.5]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.95), darkMetal);
      side.position.set(sx, 0.925, 0);
      pod.add(side);
    }
    const podTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.98), darkMetal);
    podTop.position.set(0, 1.88, 0);
    pod.add(podTop);
    const podDesk = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.44), walnutMat);
    podDesk.position.set(0, 0.74, -0.18);
    pod.add(podDesk);
    const podLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.02, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    podLed.position.set(0, 1.78, -0.36);
    pod.add(podLed);
    parent.add(pod);
  }

  // 4 Colorful Lounge Beanbags on 2F Focus Rug
  const beanColors = [0x3b82f6, 0x10b981, 0xf59e0b, 0xec4899];
  const beanPos: Array<[number, number]> = [
    [1.8, -3.2],
    [2.75, -2.55],
    [3.55, -3.3],
    [2.65, -3.95],
  ];
  beanPos.forEach(([bx, bz], bi) => {
    const bag = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 14, 10),
      new THREE.MeshStandardMaterial({ color: beanColors[bi], roughness: 0.85 })
    );
    bag.scale.set(1.15, 0.58, 1.15);
    bag.position.set(bx, floor2Y + 0.19, bz);
    parent.add(bag);
  });

  // Minimalist Corridor Benches overlooking Atrium
  for (const bx of [-8.2, 8.2]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.46), walnutMat);
    bench.position.set(bx, floor2Y + 0.44, 0.25);
    parent.add(bench);
    for (const lx of [-0.72, 0.72]) {
      const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.38), darkMetal);
      bLeg.position.set(bx + lx, floor2Y + 0.21, 0.25);
      parent.add(bLeg);
    }
  }

  // =========================================================================
  // 4. 1F WEST WING (SUMIRE TECH WORKSHOP & SKYLINE LOUNGE):
  //    GLOWING SNACK VENDING MACHINE, TOOL PEGBOARD & SPARE PARTS RACK
  // =========================================================================
  const vend = new THREE.Group();
  vend.position.set(-14.6, 0, -6.7);
  const vBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.05, 0.76), darkMetal);
  vBox.position.y = 1.025;
  vBox.castShadow = true;
  vend.add(vBox);
  const vendMat = makeCanvasMat(256, 420, (ctx, w, h) => {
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
  const vendFront = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.56), vendMat);
  vendFront.position.set(0, 1.15, 0.39);
  vend.add(vendFront);
  parent.add(vend);

  // Spare Parts & Hardware Rack for Sumire
  const toolRack = new THREE.Group();
  toolRack.position.set(-12.2, 0, -6.9);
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
  parent.add(toolRack);

  // Reading Side Table + Warm Lamp next to West Wing Reading Sofa (X=-13.2, Z=4.2)
  const sideTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.52, 16), walnutMat);
  sideTbl.position.set(-13.2, 0.26, 5.8);
  parent.add(sideTbl);
  const readLamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.16, 0.24, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  readLamp.position.set(-13.2, 0.68, 5.8);
  parent.add(readLamp);

  // =========================================================================
  // 5. 1F EAST WING (AMANE SOCIAL MEDIA STUDIO & GRAND STAIR LOBBY):
  //    DSLR CAMERA TRIPOD, ACOUSTIC PANELS, CREATOR CREDENZA & LOBBY SIGN
  // =========================================================================
  // DSLR Camera on Tripod aimed toward Amane's Creator Desk
  const camGrp = new THREE.Group();
  camGrp.position.set(12.2, 0, 7.6);
  const camPole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 1.38, 8), darkMetal);
  camPole.position.y = 0.69;
  camGrp.add(camPole);
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.14), darkMetal);
  camBody.position.set(0, 1.44, 0);
  camBody.rotation.y = Math.PI / 4;
  camGrp.add(camBody);
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.12, 12), glassMat);
  camLens.rotation.z = Math.PI / 2;
  camLens.position.set(0.1, 1.44, -0.08);
  camGrp.add(camLens);
  parent.add(camGrp);

  // Welcome Lobby Sign Pedestal at foot of East Grand Staircase (X = 12.2, Z = 5.1)
  const pedestal = new THREE.Group();
  pedestal.position.set(12.2, 0, 5.1);
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.05, 0.42), walnutMat);
  pedBase.position.y = 0.525;
  pedestal.add(pedBase);
  const pedTop = new THREE.Mesh(new THREE.BoxGeometry(0.69, 0.04, 0.46), brassMat);
  pedTop.position.y = 1.07;
  pedestal.add(pedTop);
  const pedSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.32),
    makeCanvasMat(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#14110f';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('↑ LANTAI 2', 42, 54);
      ctx.fillStyle = '#e4e4e7';
      ctx.font = '16px sans-serif';
      ctx.fillText('PENTHOUSE STUDIO', 40, 92);
    })
  );
  pedSign.position.set(0, 1.24, 0.02);
  pedestal.add(pedSign);
  parent.add(pedestal);
}
