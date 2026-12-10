import * as THREE from 'three';

export interface ExtraRoomsHandles {
  whiteboardCanvas: HTMLCanvasElement;
  whiteboardTex: THREE.CanvasTexture;
  gamingCanvas: HTMLCanvasElement;
  gamingTex: THREE.CanvasTexture;
  gamingLight: THREE.PointLight | null;
  fairyBulbs: THREE.MeshBasicMaterial[];
  interactiveObjects: THREE.Object3D[];
}

export function drawMeetingWhiteboardCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#141312';
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 24; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 24; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Header bar
  ctx.fillStyle = '#241f1b';
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = '#f5c372';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('WAR ROOM · KRISTO STUDIO ROADMAP', 20, 29);

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('● SPRINT AKTIF', w - 140, 29);

  // 3 Sticky Roadmap Cards
  const cards = [
    { title: 'PR.SOCIAL', sub: 'Target harian & payout', col: '#d99b44', x: 24 },
    { title: 'MOTION V3', sub: 'Remotion & Reels', col: '#34d399', x: 184 },
    { title: 'JASA WEB', sub: 'Portofolio & Klien', col: '#67e8f9', x: 344 },
  ];
  for (const c of cards) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(c.x, 66, 142, 86);
    ctx.fillStyle = c.col;
    ctx.fillRect(c.x, 66, 142, 5);
    ctx.font = 'bold 13px monospace';
    ctx.fillText(c.title, c.x + 10, 96);
    ctx.fillStyle = '#d4d4d8';
    ctx.font = '11px sans-serif';
    ctx.fillText(c.sub, c.x + 10, 118);
    // mini progress bar
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(c.x + 10, 132, 120, 7);
    ctx.fillStyle = c.col;
    ctx.fillRect(c.x + 10, 132, 84, 7);
  }

  // Growth chart curve at bottom
  ctx.strokeStyle = '#f5c372';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(28, 228);
  ctx.lineTo(120, 214);
  ctx.lineTo(210, 222);
  ctx.lineTo(310, 188);
  ctx.lineTo(410, 174);
  ctx.lineTo(482, 162);
  ctx.stroke();

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '11px monospace';
  ctx.fillText('PRIZ (BOS) · ZUTTA (DEV) · KRISTO (OWNER)', 24, 246);
}

export function drawGamingScreenCanvas(canvas: HTMLCanvasElement, active: boolean, t: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Retro synthwave horizon arcade game screen
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, active ? '#120826' : '#0d0c12');
  bg.addColorStop(0.55, active ? '#2b1045' : '#18141f');
  bg.addColorStop(1, '#09090d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Retro sun
  const sunY = h * 0.48;
  const sunGrad = ctx.createLinearGradient(0, sunY - 46, 0, sunY + 20);
  sunGrad.addColorStop(0, active ? '#fde047' : '#a16207');
  sunGrad.addColorStop(1, active ? '#f97316' : '#7c2d12');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(w / 2, sunY, 42, Math.PI, 0);
  ctx.fill();

  // Perspective neon highway grid
  const horizonY = h * 0.52;
  ctx.strokeStyle = active ? 'rgba(56, 189, 248, 0.55)' : 'rgba(212, 163, 89, 0.25)';
  ctx.lineWidth = 1.5;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * 16, horizonY);
    ctx.lineTo(w / 2 + i * 74, h);
    ctx.stroke();
  }
  const scroll = (t * (active ? 1.8 : 0.35)) % 1;
  for (let r = 0; r < 7; r++) {
    const frac = (r + scroll) / 7;
    const py = horizonY + frac * frac * (h - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();
  }

  // Player cyber-car silhouette swaying left/right
  const carX = w / 2 + Math.sin(t * (active ? 2.4 : 0.6)) * (active ? 54 : 14);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(carX - 24, h - 34, 48, 16);
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(carX - 18, h - 24, 10, 5);
  ctx.fillRect(carX + 8, h - 24, 10, 5);

  // HUD
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(active ? 'ARCADE RUN · LIVE PLAY' : 'GAME POD · STANDBY', 14, 22);
  ctx.fillStyle = '#34d399';
  ctx.fillText(`SCORE ${String(Math.floor(t * (active ? 140 : 12)) % 99999).padStart(5, '0')}`, w - 108, 22);
}

/**
 * Builds sleek smoked-glass + walnut architectural partitions dividing the 23.0m x 15.6m office
 * into 7 distinct rooms while preserving generous open walkways & camera sightlines.
 */
export function buildArchitecturalPartitions(scene: THREE.Scene, lowPower = false) {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x262321, roughness: 0.35, metalness: 0.72 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.3, metalness: 0.82 });
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.5, metalness: 0.1 });
  const glassMat = lowPower
    ? new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.18,
        metalness: 0.12,
        transparent: true,
        opacity: 0.22,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x1e2530,
        roughness: 0.08,
        metalness: 0.1,
        transparent: true,
        opacity: 0.22,
        clearcoat: 1.0,
      });

  const addGlassWall = (
    x: number,
    z: number,
    len: number,
    height: number,
    alongZ: boolean,
    accentHex = 0xd4a359
  ) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    if (alongZ) grp.rotation.y = Math.PI / 2;
    scene.add(grp);

    // Smoked glass pane
    const pane = new THREE.Mesh(new THREE.BoxGeometry(len, height - 0.18, 0.04), glassMat);
    pane.position.y = height / 2;
    grp.add(pane);

    // Bottom & top architectural aluminum frame rails
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.1, 0.09), frameMat);
    botRail.position.y = 0.05;
    grp.add(botRail);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.12, 0.1), frameMat);
    topRail.position.y = height - 0.06;
    grp.add(topRail);

    // Subtle glowing accent hairline along top rail
    const topLed = new THREE.Mesh(
      new THREE.BoxGeometry(len - 0.2, 0.018, 0.02),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    topLed.position.set(0, height - 0.13, 0.055);
    grp.add(topLed);

    // Vertical end posts + center mullion
    const posts = len > 3.2 ? [-len / 2, 0, len / 2] : [-len / 2, len / 2];
    for (const px of posts) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, 0.09), frameMat);
      post.position.set(px, height / 2, 0);
      grp.add(post);
    }

    // Subtle frosted brass modesty stripe at waist height
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(len - 0.06, 0.022, 0.048), brassMat);
    stripe.position.y = 1.05;
    grp.add(stripe);
  };

  // 1. West Glass Partition (Meeting Room <-> Main Workspace), x = -5.6, z: -7.55 .. -2.35 (open doorway south!)
  addGlassWall(-5.6, -4.95, 5.2, 3.65, true, 0xf5c372);

  // 2. West-South Partition (Meeting Room <-> Cinema Lounge), z = -0.55, x: -11.3 .. -7.5 (open walkway x=-7.5..-5.6)
  addGlassWall(-9.4, -0.55, 3.8, 3.65, false, 0xf5c372);

  // 3. East Glass Partition (Main Workspace <-> Server & Tech Lab), x = +5.6, z: -7.55 .. -2.35 (open doorway south!)
  addGlassWall(5.6, -4.95, 5.2, 3.65, true, 0x34d399);

  // 4. East-South Warm Slat Screen (Server Lab <-> Pantry Café), z = -0.55, x: +7.6 .. +11.3
  const slatDivider = new THREE.Group();
  slatDivider.position.set(9.45, 0, -0.55);
  scene.add(slatDivider);
  const divBase = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.12, 0.16), frameMat);
  divBase.position.y = 0.06;
  slatDivider.add(divBase);
  const divTop = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.09, 0.16), frameMat);
  divTop.position.y = 2.65;
  slatDivider.add(divTop);
  for (let sx = -1.7; sx <= 1.7; sx += 0.24) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.55, 0.09), slatMat);
    slat.position.set(sx, 1.35, 0);
    slat.castShadow = true;
    slatDivider.add(slat);
  }

  // 5. Balcony Sliding Glass Divider (Pantry <-> Zen Rooftop Balcony), z = +4.55, x: +7.8 .. +11.3
  addGlassWall(9.55, 4.55, 3.5, 3.1, false, 0xfde68a);

  // 6. Cozy Low Wood-Slat Privacy Screen behind Nap Futon Pod (z = +4.15, x: -3.2 .. +0.1, h = 1.05m)
  const podScreen = new THREE.Group();
  podScreen.position.set(-1.55, 0, 4.18);
  scene.add(podScreen);
  const podRailBot = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.1), frameMat);
  podRailBot.position.y = 0.04;
  podScreen.add(podRailBot);
  const podRailTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.1), brassMat);
  podRailTop.position.y = 1.02;
  podScreen.add(podRailTop);
  for (let px = -1.48; px <= 1.48; px += 0.22) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.96, 0.065), slatMat);
    bar.position.set(px, 0.52, 0);
    podScreen.add(bar);
  }
}

/**
 * Room 2: Glass Meeting & War Room (North-West, x: -11.2..-5.6, z: -7.6..-0.6)
 * Room 5: Chill Nap Futon & Gaming Pod Room (South-Center, x: -3.8..+3.8, z: +4.1..+7.4)
 * Room 7: Zen Rooftop Garden Balcony (South-East, x: +4.8..+11.3, z: +4.6..+7.5)
 * Room 3 Extras: Dual Server Compute Rack + Tech Diagnostic Bench (North-East, x: +5.6..+11.2, z: -7.6..-0.6)
 */
export function buildExpandedRooms(scene: THREE.Scene, lowPower = false): ExtraRoomsHandles {
  const interactiveObjects: THREE.Object3D[] = [];
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x332821, roughness: 0.44, metalness: 0.12 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.34, metalness: 0.75 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.28, metalness: 0.82 });
  const chairFabric = new THREE.MeshStandardMaterial({ color: 0x2d2a28, roughness: 0.72 });
  const creamFabric = new THREE.MeshStandardMaterial({ color: 0xe7dfd3, roughness: 0.88 });
  const terraFabric = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.84 });
  const amberFabric = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });

  // =========================================================================
  // ROOM 2: GLASS MEETING & WAR ROOM ([-8.4, 0, -4.3])
  // =========================================================================
  const meetGroup = new THREE.Group();
  meetGroup.position.set(-8.4, 0, -4.3);
  meetGroup.userData.prop = 'call_meeting';
  scene.add(meetGroup);
  interactiveObjects.push(meetGroup);

  // Woven Meeting Rug
  const meetRug = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.018, 4.9),
    new THREE.MeshStandardMaterial({ color: 0x211e1b, roughness: 0.94 })
  );
  meetRug.position.y = 0.009;
  meetRug.receiveShadow = true;
  meetGroup.add(meetRug);

  // Oval/Rounded Walnut Conference Table
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.075, 1.35), walnutMat);
  tableTop.position.y = 0.76;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  meetGroup.add(tableTop);

  const tableTrim = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.02, 1.39), brassMat);
  tableTrim.position.y = 0.72;
  meetGroup.add(tableTrim);

  const tableHub = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.015, 0.18), darkMetal);
  tableHub.position.y = 0.805;
  meetGroup.add(tableHub);

  for (const lx of [-0.85, 0.85]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.73, 14), darkMetal);
    leg.position.set(lx, 0.365, 0);
    leg.castShadow = true;
    meetGroup.add(leg);
  }

  // Open Laptop + Notebooks on Conference Table
  const confLaptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.016, 0.25), darkMetal);
  confLaptopBase.position.set(-0.65, 0.81, 0.24);
  confLaptopBase.rotation.y = 0.18;
  meetGroup.add(confLaptopBase);
  const confLaptopLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.22, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: 0.3 })
  );
  confLaptopLid.position.set(-0.67, 0.91, 0.12);
  confLaptopLid.rotation.y = 0.18;
  confLaptopLid.rotation.x = -0.22;
  meetGroup.add(confLaptopLid);

  const notebook = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.015, 0.32), creamFabric);
  notebook.position.set(0.68, 0.805, -0.24);
  notebook.rotation.y = -0.15;
  meetGroup.add(notebook);

  // 4 Sleek Conference Chairs (North x2, South x2)
  const chairSpots: [number, number, number][] = [
    [-0.65, -1.05, 0],
    [0.65, -1.05, 0],
    [-0.65, 1.05, Math.PI],
    [0.65, 1.05, Math.PI],
  ];
  for (const [cx, cz, crot] of chairSpots) {
    const cGrp = new THREE.Group();
    cGrp.position.set(cx, 0, cz);
    cGrp.rotation.y = crot;
    meetGroup.add(cGrp);

    const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.075, 0.46), chairFabric);
    cSeat.position.y = 0.46;
    cSeat.castShadow = true;
    cGrp.add(cSeat);
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.065), chairFabric);
    cBack.position.set(0, 0.72, -0.2);
    cBack.castShadow = true;
    cGrp.add(cBack);
    const cLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.44, 10), darkMetal);
    cLeg.position.y = 0.22;
    cGrp.add(cLeg);
    const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 14), brassMat);
    cBase.position.y = 0.015;
    cGrp.add(cBase);
  }

  // Linear Golden Pendant Light above Conference Table
  const pendantBar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.055, 0.1), darkMetal);
  pendantBar.position.set(0, 2.95, 0);
  meetGroup.add(pendantBar);
  const pendantGlow = new THREE.Mesh(
    new THREE.BoxGeometry(1.98, 0.02, 0.065),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  pendantGlow.position.set(0, 2.915, 0);
  meetGroup.add(pendantGlow);
  for (const rx of [-0.75, 0.75]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.05, 8), brassMat);
    rod.position.set(rx, 3.48, 0);
    meetGroup.add(rod);
  }

  if (!lowPower) {
    const meetLight = new THREE.PointLight(0xfde68a, 1.5, 7.2);
    meetLight.position.set(-8.4, 2.7, -4.3);
    scene.add(meetLight);
  }

  // Glowing Strategy Whiteboard on North Wall inside Meeting Room
  const whiteboardCanvas = document.createElement('canvas');
  whiteboardCanvas.width = 512;
  whiteboardCanvas.height = 260;
  drawMeetingWhiteboardCanvas(whiteboardCanvas);
  const whiteboardTex = new THREE.CanvasTexture(whiteboardCanvas);
  whiteboardTex.colorSpace = THREE.SRGBColorSpace;

  const wbFrame = new THREE.Mesh(new THREE.BoxGeometry(3.15, 1.56, 0.07), darkMetal);
  wbFrame.position.set(-8.4, 2.15, -7.74);
  wbFrame.userData.prop = 'call_meeting';
  scene.add(wbFrame);
  interactiveObjects.push(wbFrame);

  const wbFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 1.44),
    new THREE.MeshStandardMaterial({
      map: whiteboardTex,
      emissive: 0xffffff,
      emissiveMap: whiteboardTex,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    })
  );
  wbFace.position.set(-8.4, 2.15, -7.695);
  wbFace.userData.prop = 'call_meeting';
  scene.add(wbFace);
  interactiveObjects.push(wbFace);

  // =========================================================================
  // ROOM 5: CHILL NAP FUTON & GAMING POD ROOM (South-Center, z: +4.2..+7.3)
  // =========================================================================
  // 5A. Cozy Japanese Tatami Platform + Plush Nap Futon Bed ([-1.55, 0, +5.85])
  const napGroup = new THREE.Group();
  napGroup.position.set(-1.55, 0, 5.85);
  scene.add(napGroup);

  const tatamiPlatform = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 1.82), walnutMat);
  tatamiPlatform.position.y = 0.07;
  tatamiPlatform.castShadow = true;
  tatamiPlatform.receiveShadow = true;
  napGroup.add(tatamiPlatform);

  const bedUnderglow = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 0.02, 1.72),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  bedUnderglow.position.y = 0.015;
  napGroup.add(bedUnderglow);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.48), creamFabric);
  mattress.position.set(0.02, 0.22, 0);
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  napGroup.add(mattress);

  // Folded terracotta blanket at foot end of bed
  const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.075, 1.5), terraFabric);
  duvet.position.set(0.54, 0.315, 0);
  duvet.castShadow = true;
  napGroup.add(duvet);

  // Two soft pillows at head end (-X)
  for (const pz of [-0.36, 0.36]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.56), pz < 0 ? amberFabric : creamFabric);
    pil.position.set(-0.78, 0.35, pz);
    pil.rotation.z = -0.14;
    pil.castShadow = true;
    napGroup.add(pil);
  }

  // Nightstand + Warm Bedside Globe Lamp
  const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.46), walnutMat);
  nightstand.position.set(-1.62, 0.22, -0.52);
  nightstand.castShadow = true;
  napGroup.add(nightstand);

  const globeLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.25,
      roughness: 0.25,
    })
  );
  globeLamp.position.set(-1.62, 0.58, -0.52);
  napGroup.add(globeLamp);

  // (Warm bedside globe lamp glows via emissive — avoids redundant mobile PointLight)

  // 5B. Gaming & Arcade Corner ([+2.15, 0, +5.85])
  const gamingCanvas = document.createElement('canvas');
  gamingCanvas.width = 448;
  gamingCanvas.height = 252;
  drawGamingScreenCanvas(gamingCanvas, false, 0);
  const gamingTex = new THREE.CanvasTexture(gamingCanvas);
  gamingTex.colorSpace = THREE.SRGBColorSpace;

  const gameGroup = new THREE.Group();
  gameGroup.position.set(2.15, 0, 5.9);
  gameGroup.userData.prop = 'start_gaming';
  scene.add(gameGroup);
  interactiveObjects.push(gameGroup);

  const gameRug = new THREE.Mesh(
    new THREE.BoxGeometry(2.95, 0.018, 2.85),
    new THREE.MeshStandardMaterial({ color: 0x1d1a24, roughness: 0.93 })
  );
  gameRug.position.y = 0.009;
  gameRug.receiveShadow = true;
  gameGroup.add(gameRug);

  // Low Gaming Console Media Cabinet (at south end, facing north)
  const gameCabinet = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.38, 0.46), darkMetal);
  gameCabinet.position.set(0, 0.19, 1.05);
  gameCabinet.castShadow = true;
  gameGroup.add(gameCabinet);

  const gameNeonStrip = new THREE.Mesh(
    new THREE.BoxGeometry(1.68, 0.02, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  gameNeonStrip.position.set(0, 0.39, 0.82);
  gameGroup.add(gameNeonStrip);

  // Sleek Next-Gen Console Tower
  const consoleTower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.22), creamFabric);
  consoleTower.position.set(0.65, 0.55, 1.02);
  gameGroup.add(consoleTower);
  const consoleCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.33, 0.23),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  consoleCore.position.set(0.65, 0.55, 1.02);
  gameGroup.add(consoleCore);

  // Large Gaming Monitor facing north (toward beanbag)
  const gameScreenStand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.08), darkMetal);
  gameScreenStand.position.set(-0.08, 0.52, 1.06);
  gameGroup.add(gameScreenStand);

  const gameMonitorBody = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.82, 0.05), darkMetal);
  gameMonitorBody.position.set(-0.08, 0.96, 1.04);
  gameMonitorBody.castShadow = true;
  gameGroup.add(gameMonitorBody);

  const gameScreenFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.34, 0.74),
    new THREE.MeshStandardMaterial({
      map: gamingTex,
      emissive: 0xffffff,
      emissiveMap: gamingTex,
      emissiveIntensity: 0.95,
      roughness: 0.15,
    })
  );
  gameScreenFace.rotation.y = Math.PI;
  gameScreenFace.position.set(-0.08, 0.96, 1.01);
  gameGroup.add(gameScreenFace);

  // Oversized Plush Gaming Beanbag (where agent sits facing south toward monitor!)
  const beanbag = new THREE.Mesh(new THREE.SphereGeometry(0.54, 18, 14), terraFabric);
  beanbag.scale.set(1.12, 0.62, 1.08);
  beanbag.position.set(0, 0.28, -0.52);
  beanbag.castShadow = true;
  beanbag.receiveShadow = true;
  gameGroup.add(beanbag);

  // Second floor cushion beside beanbag for co-op gaming
  const coopPouf = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.26, 18), chairFabric);
  coopPouf.position.set(0.9, 0.13, -0.42);
  coopPouf.castShadow = true;
  gameGroup.add(coopPouf);

  const gamingLight = lowPower ? null : new THREE.PointLight(0x38bdf8, 1.0, 4.6);
  if (gamingLight) {
    gamingLight.position.set(2.1, 1.15, 6.2);
    scene.add(gamingLight);
  }

  // =========================================================================
  // ROOM 7: ZEN ROOFTOP GARDEN BALCONY (South-East, x: +4.8..+11.3, z: +4.6..+7.5)
  // =========================================================================
  const balcGroup = new THREE.Group();
  balcGroup.position.set(8.05, 0, 6.05);
  scene.add(balcGroup);

  const teakMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.68, metalness: 0.05 });
  const teakDark = new THREE.MeshStandardMaterial({ color: 0x452f1d, roughness: 0.72 });

  // Warm Slatted Teak Wooden Deck
  const deckBase = new THREE.Mesh(new THREE.BoxGeometry(6.45, 0.06, 2.85), teakDark);
  deckBase.position.y = 0.03;
  deckBase.receiveShadow = true;
  balcGroup.add(deckBase);

  for (let dz = -1.26; dz <= 1.26; dz += 0.28) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(6.36, 0.025, 0.22), teakMat);
    plank.position.set(0, 0.068, dz);
    plank.receiveShadow = true;
    balcGroup.add(plank);
  }

  // Frameless Glass Safety Railing along South & East Outer Edges
  const railGlassMat = lowPower
    ? new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.16,
        transparent: true,
        opacity: 0.28,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x334155,
        roughness: 0.06,
        transparent: true,
        opacity: 0.28,
        clearcoat: 1.0,
      });
  const southRail = new THREE.Mesh(new THREE.BoxGeometry(6.45, 0.92, 0.035), railGlassMat);
  southRail.position.set(0, 0.52, 1.42);
  balcGroup.add(southRail);
  const southHandrail = new THREE.Mesh(new THREE.BoxGeometry(6.48, 0.045, 0.07), darkMetal);
  southHandrail.position.set(0, 0.99, 1.42);
  balcGroup.add(southHandrail);

  const eastRail = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.92, 2.86), railGlassMat);
  eastRail.position.set(3.22, 0.52, 0);
  balcGroup.add(eastRail);
  const eastHandrail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 2.88), darkMetal);
  eastHandrail.position.set(3.22, 0.99, 0);
  balcGroup.add(eastHandrail);

  // Outdoor Slatted Teak Lounge Bench + Cream Cushions ([+8.25, 0, +6.65])
  const benchGroup = new THREE.Group();
  benchGroup.position.set(0.2, 0.08, 0.62);
  benchGroup.rotation.y = Math.PI; // faces north into warm patio + open view
  balcGroup.add(benchGroup);

  const benchBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.72), teakMat);
  benchBase.position.y = 0.2;
  benchBase.castShadow = true;
  benchGroup.add(benchBase);
  const benchCushion = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.12, 0.66), creamFabric);
  benchCushion.position.y = 0.37;
  benchCushion.castShadow = true;
  benchGroup.add(benchCushion);
  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 0.12), teakMat);
  benchBack.position.set(0, 0.56, -0.3);
  benchBack.castShadow = true;
  benchGroup.add(benchBack);
  const benchPillow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.12), amberFabric);
  benchPillow.position.set(-0.72, 0.54, -0.16);
  benchPillow.rotation.z = 0.18;
  benchGroup.add(benchPillow);

  // Outdoor Lantern Side Table
  const lanternTable = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.44, 16), teakDark);
  lanternTable.position.set(-1.32, 0.28, 0.55);
  balcGroup.add(lanternTable);
  const lanternGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.09, 0.2, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
    })
  );
  lanternGlow.position.set(-1.32, 0.6, 0.55);
  balcGroup.add(lanternGlow);

  // Lush Tropical Balcony Planters (3 corners)
  const leafGreen1 = new THREE.MeshStandardMaterial({ color: 0x1e6b4b, roughness: 0.52 });
  const leafGreen2 = new THREE.MeshStandardMaterial({ color: 0x2d8b65, roughness: 0.55 });
  const planterCoords: [number, number][] = [
    [-2.65, 0.85],
    [2.6, 0.85],
    [2.6, -0.95],
  ];
  for (const [px, pz] of planterCoords) {
    const pGrp = new THREE.Group();
    pGrp.position.set(px, 0.08, pz);
    balcGroup.add(pGrp);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.62), teakDark);
    box.position.y = 0.21;
    box.castShadow = true;
    pGrp.add(box);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.78 + (i % 2) * 0.2, 6),
        i % 2 === 0 ? leafGreen1 : leafGreen2
      );
      frond.position.set(Math.cos(ang) * 0.16, 0.66 + (i % 2) * 0.12, Math.sin(ang) * 0.16);
      frond.rotation.z = -Math.cos(ang) * 0.52;
      frond.rotation.x = Math.sin(ang) * 0.52;
      frond.castShadow = true;
      pGrp.add(frond);
    }
  }

  // Overhead Warm Fairy String Lights across Balcony Terrace
  for (const px of [-2.95, 3.12]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.75, 10), darkMetal);
    pole.position.set(px, 1.45, 1.32);
    balcGroup.add(pole);
  }
  const fairyBulbs: THREE.MeshBasicMaterial[] = [];
  for (let b = 0; b < 8; b++) {
    const frac = (b + 0.5) / 8;
    const bx = -2.95 + frac * 6.07;
    const sag = Math.sin(frac * Math.PI) * 0.28;
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    fairyBulbs.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), bulbMat);
    bulb.position.set(bx, 2.78 - sag, 1.32);
    balcGroup.add(bulb);
  }

  // (Warm fairy string bulbs + lantern provide cozy glow without extra PointLight cost)

  // =========================================================================
  // ROOM 3 EXTRAS: GLASS SERVER & TECH LAB (Secondary Compute Rack + Bench)
  // =========================================================================
  // Secondary Compute Rack beside Primary Downloader Rack
  const rack2 = new THREE.Group();
  rack2.position.set(7.15, 0, -6.15);
  rack2.rotation.y = 0.1;
  rack2.userData.prop = 'ping_server';
  scene.add(rack2);
  interactiveObjects.push(rack2);

  const rack2Cab = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.1, 0.88), darkMetal);
  rack2Cab.position.y = 1.05;
  rack2Cab.castShadow = true;
  rack2.add(rack2Cab);

  const rack2Edge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.98, 2.12, 0.9)),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38 })
  );
  rack2Edge.position.y = 1.05;
  rack2.add(rack2Edge);

  for (let u = 0; u < 5; u++) {
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.03, 0.02),
      new THREE.MeshBasicMaterial({ color: u % 2 === 0 ? 0x38bdf8 : 0x34d399 })
    );
    led.position.set(-0.22, 0.45 + u * 0.32, 0.45);
    rack2.add(led);
  }

  // Tech Diagnostic Workbench along East Wall ([+10.45, 0, -3.45])
  const labBench = new THREE.Group();
  labBench.position.set(10.45, 0, -3.45);
  labBench.rotation.y = -Math.PI / 2;
  scene.add(labBench);

  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.72), darkMetal);
  benchTop.position.y = 0.84;
  benchTop.castShadow = true;
  labBench.add(benchTop);
  for (const lx of [-0.92, 0.92]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 0.64), darkMetal);
    leg.position.set(lx, 0.41, 0);
    labBench.add(leg);
  }
  const diagMon = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.44, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    })
  );
  diagMon.position.set(0, 1.18, -0.14);
  labBench.add(diagMon);

  return {
    whiteboardCanvas,
    whiteboardTex,
    gamingCanvas,
    gamingTex,
    gamingLight,
    fairyBulbs,
    interactiveObjects,
  };
}
