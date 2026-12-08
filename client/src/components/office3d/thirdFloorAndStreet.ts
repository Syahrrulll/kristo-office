import * as THREE from 'three';
import { createFloorTexture } from './materials';

export const THIRD_FLOOR_Y = 8.6;

export interface ThirdFloorAndStreetHandles {
  floor3Group: THREE.Group;
  streetGroup: THREE.Group;
  fairyBulbs: THREE.MeshBasicMaterial[];
}

function makeGlowSignCanvas(
  width: number,
  height: number,
  bg: string,
  border: string,
  glow: string,
  title: string,
  subtitle: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, width - 24, height - 24);

  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(height * 0.36)}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(title, width / 2, height * 0.56);
  ctx.restore();

  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.font = `600 ${Math.round(height * 0.14)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, width / 2, height * 0.82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addStreetTree(parent: THREE.Group, x: number, y: number, z: number, scale = 1.0) {
  const tree = new THREE.Group();
  tree.position.set(x, y, z);
  tree.scale.setScalar(scale);

  const planterMat = new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.7 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.85 });
  const foliageA = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 });
  const foliageB = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 });

  const planter = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.95), planterMat);
  planter.position.y = 0.18;
  tree.add(planter);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.35, 8), trunkMat);
  trunk.position.y = 0.95;
  trunk.castShadow = true;
  tree.add(trunk);

  // Stylized architectural layered canopy (cones/cylinders, clean low-poly look)
  const cone1 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.15, 7), foliageA);
  cone1.position.y = 1.85;
  cone1.castShadow = true;
  tree.add(cone1);

  const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.95, 7), foliageB);
  cone2.position.y = 2.45;
  cone2.castShadow = true;
  tree.add(cone2);

  parent.add(tree);
}

function addStreetLamp(parent: THREE.Group, x: number, z: number, withLight: boolean) {
  const lamp = new THREE.Group();
  lamp.position.set(x, 0, z);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.35, metalness: 0.85 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.25, 10), poleMat);
  base.position.y = 0.125;
  lamp.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 3.05, 8), poleMat);
  pole.position.y = 1.65;
  lamp.add(pole);

  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bulbMat);
  globe.position.y = 3.22;
  lamp.add(globe);

  // Subtle warm-blue ground glow ring under each street lamp
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 18),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.14 })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.02;
  lamp.add(pool);

  if (withLight) {
    const pt = new THREE.PointLight(0xbae6fd, 1.65, 11, 1.5);
    pt.position.set(0, 3.0, 0);
    lamp.add(pt);
  }

  parent.add(lamp);
}

function addParkedCar(parent: THREE.Group, x: number, z: number, colorHex: number) {
  const car = new THREE.Group();
  car.position.set(x, 0, z);

  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.8 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.85 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.48, 1.25), bodyMat);
  chassis.position.y = 0.42;
  chassis.castShadow = true;
  car.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 1.08), glassMat);
  cabin.position.set(-0.1, 0.82, 0);
  car.add(cabin);

  for (const wx of [-0.85, 0.85]) {
    for (const wz of [-0.62, 0.62]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.22, wz);
      car.add(wheel);
    }
  }

  // Subtle headlights & taillights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const lz of [-0.42, 0.42]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.22), headMat);
    hl.position.set(1.36, 0.46, lz);
    car.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.22), tailMat);
    tl.position.set(-1.36, 0.46, lz);
    car.add(tl);
  }

  parent.add(car);
}

/**
 * Builds:
 * 1) Night Exterior Streetscape, Sidewalk, Street Lamps, Trees, Reception Lobby Desk & Digital Totem
 * 2) 3rd Floor Rooftop Executive Deck (Y = 8.6):
 *    - West: Rooftop Sky Garden with Pergola & 20 Glowing String Fairy Lights
 *    - Center: Executive Sky Lounge & Design Showcase (Sayu's floor!)
 *    - East: Bright Cyclorama Product Photo Studio with Softboxes (Amane's floor!) + 2F->3F Stairs
 *    - Roofline: 3 Giant Illuminated Neon HQ Billboards ("KRISTO HQ", "CREATIVE LAB", "AI OPS")
 */
export function buildThirdFloorAndStreet(scene: THREE.Scene): ThirdFloorAndStreetHandles {
  const streetGroup = new THREE.Group();
  streetGroup.name = 'NightStreetscapeAndLobby';

  const floor3Group = new THREE.Group();
  floor3Group.name = 'ThirdFloorRooftopDeck';

  const fairyBulbs: THREE.MeshBasicMaterial[] = [];

  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.88, metalness: 0.08 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x1b202c, roughness: 0.72, metalness: 0.12 });
  const curbLedCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const curbLedAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.46, metalness: 0.1 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e2028, roughness: 0.34, metalness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.28, metalness: 0.84 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.24, metalness: 0.12 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.16,
    roughness: 0.06,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });

  // =========================================================================
  // 1. NIGHT STREETSCAPE, SIDEWALK, STREET LAMPS, TREES & LOBBY TOTEM (Y = 0)
  // =========================================================================
  // Wide boulevard road + sidewalk in front of the 32m building (Z: +9.2 .. +16.4)
  const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(40.0, 0.16, 2.6), sidewalkMat);
  sidewalk.position.set(0, -0.14, 10.5);
  sidewalk.receiveShadow = true;
  streetGroup.add(sidewalk);

  const road = new THREE.Mesh(new THREE.BoxGeometry(44.0, 0.12, 4.8), asphaltMat);
  road.position.set(0, -0.2, 14.2);
  road.receiveShadow = true;
  streetGroup.add(road);

  // Dashed lane markings on night road
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
  for (let rx = -19.5; rx <= 19.5; rx += 3.2) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.015, 0.12), lineMat);
    dash.position.set(rx, -0.13, 14.2);
    streetGroup.add(dash);
  }

  // Glowing cyan/amber curb accent strips along the boulevard (signature futuristic HQ look!)
  const curbLeft = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.04, 0.08), curbLedCyan);
  curbLeft.position.set(-10.0, -0.05, 11.82);
  streetGroup.add(curbLeft);
  const curbRight = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.04, 0.08), curbLedAmber);
  curbRight.position.set(10.0, -0.05, 11.82);
  streetGroup.add(curbRight);

  // 6 Street Lamps along the front sidewalk (alternate PointLights for performance)
  const lampXs = [-16.5, -10.0, -3.5, 3.5, 10.0, 16.5];
  lampXs.forEach((lx, idx) => addStreetLamp(streetGroup, lx, 11.35, idx % 2 === 0));

  // 5 Architectural Street Trees lining the sidewalk
  for (const tx of [-18.5, -13.2, 6.8, 13.2, 18.5]) {
    addStreetTree(streetGroup, tx, -0.06, 10.5, 0.92);
  }

  // 2 Sleek Parked Cars along the night boulevard
  addParkedCar(streetGroup, -12.8, 14.9, 0x1e293b);
  addParkedCar(streetGroup, 13.8, 13.2, 0x312e81);

  // Vertical Glowing Digital HQ Totem Sign near the front entrance (left-center sidewalk)
  const totem = new THREE.Group();
  totem.position.set(-6.4, 0, 10.7);
  const tStand = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.65, 0.22), darkMetal);
  tStand.position.y = 1.325;
  tStand.castShadow = true;
  totem.add(tStand);
  const totemTex = makeGlowSignCanvas(
    320,
    640,
    '#071418',
    '#10b981',
    '#34d399',
    'KRISTO HQ',
    '11 AI AGENTS · 3 FLOORS LIVE'
  );
  const tScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 2.25),
    new THREE.MeshBasicMaterial({ map: totemTex })
  );
  tScreen.position.set(0, 1.42, 0.12);
  totem.add(tScreen);
  streetGroup.add(totem);

  // Sleek Reception Counter & Welcome Halo at Front Entrance Lobby (X = 0.0, Z = 8.4)
  const recep = new THREE.Group();
  recep.position.set(0, 0, 8.35);
  const rDesk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.96, 0.68), marbleMat);
  rDesk.position.y = 0.48;
  rDesk.castShadow = true;
  recep.add(rDesk);
  const rStrip = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.04, 0.04), curbLedCyan);
  rStrip.position.set(0, 0.92, 0.35);
  recep.add(rStrip);
  const rLogoTex = makeGlowSignCanvas(512, 160, '#0f172a', '#38bdf8', '#38bdf8', 'KRISTO OFFICE', 'RECEPTION · LOBBY');
  const rLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.52),
    new THREE.MeshBasicMaterial({ map: rLogoTex })
  );
  rLogo.position.set(0, 0.52, 0.35);
  recep.add(rLogo);
  streetGroup.add(recep);

  scene.add(streetGroup);

  // =========================================================================
  // 2. THIRD FLOOR ROOFTOP EXECUTIVE, SKY GARDEN & PHOTO STUDIO (Y = 8.6)
  // =========================================================================
  const f3Tex = createFloorTexture();
  f3Tex.repeat.set(8, 3);
  const f3FloorMat = new THREE.MeshStandardMaterial({ map: f3Tex, roughness: 0.44, metalness: 0.12 });

  // Main 3rd Floor Rooftop Slab (32.0m x 10.6m: X -16..+16, Z -7.8..+2.8)
  const slab3 = new THREE.Mesh(new THREE.BoxGeometry(32.0, 0.22, 10.6), f3FloorMat);
  slab3.position.set(0, THIRD_FLOOR_Y - 0.11, -2.5);
  slab3.receiveShadow = true;
  floor3Group.add(slab3);

  // Glowing Architectural Fascia & Perimeter LED Edge on 3rd Floor
  const fascia3 = new THREE.Mesh(new THREE.BoxGeometry(32.1, 0.24, 0.14), darkMetal);
  fascia3.position.set(0, THIRD_FLOOR_Y - 0.11, 2.82);
  floor3Group.add(fascia3);
  const led3L = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.032, 0.05), curbLedAmber);
  led3L.position.set(-8.0, THIRD_FLOOR_Y - 0.23, 2.84);
  floor3Group.add(led3L);
  const led3R = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.032, 0.05), curbLedCyan);
  led3R.position.set(8.0, THIRD_FLOOR_Y - 0.23, 2.84);
  floor3Group.add(led3R);

  // Support columns from 2F to 3F along Z = +0.65 (aligned directly over 1F->2F columns!)
  for (const px of [-15.8, -11.4, -5.6, 5.6, 11.4, 15.8]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, THIRD_FLOOR_Y - 4.15, 0.14), darkMetal);
    col.position.set(px, 4.15 + (THIRD_FLOOR_Y - 4.15) / 2, 0.65);
    floor3Group.add(col);
  }

  // Front Glass Perimeter Railing on 3rd Floor
  const rail3 = new THREE.Mesh(new THREE.BoxGeometry(31.8, 0.96, 0.035), glassMat);
  rail3.position.set(0, THIRD_FLOOR_Y + 0.48, 2.76);
  floor3Group.add(rail3);
  const topRail3 = new THREE.Mesh(new THREE.BoxGeometry(31.8, 0.05, 0.07), brassMat);
  topRail3.position.set(0, THIRD_FLOOR_Y + 0.98, 2.76);
  floor3Group.add(topRail3);

  // Rear Structural Wall for 3rd Floor (supports the 3 Giant Rooftop Billboards!)
  const backWall3 = new THREE.Mesh(
    new THREE.BoxGeometry(32.0, 3.3, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x151822, roughness: 0.68, metalness: 0.14 })
  );
  backWall3.position.set(0, THIRD_FLOOR_Y + 1.65, -7.72);
  floor3Group.add(backWall3);

  // 2F -> 3F Connecting Floating Staircase in East Wing (X = 13.9, Z: +0.6 -> -3.6? Keep along East edge Z: 2.6 -> -1.4!)
  const st3X = 14.5;
  for (let i = 0; i < 15; i++) {
    const t = (i + 1) / 15;
    const sy = 4.15 + t * (THIRD_FLOOR_Y - 4.15) - 0.05;
    const sz = 0.5 - t * 3.8;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.28), walnutMat);
    step.position.set(st3X, sy, sz);
    floor3Group.add(step);
    const sled = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.016, 0.02), curbLedCyan);
    sled.position.set(st3X, sy - 0.036, sz + 0.13);
    floor3Group.add(sled);
  }

  // =========================================================================
  // 3. THREE GIANT ROOFTOP NEON BILLBOARDS (SIGNATURE SKYLINE SILHOUETTE!)
  // =========================================================================
  const billboards = [
    {
      x: -10.4,
      w: 7.4,
      h: 2.05,
      bg: '#0c1f3f',
      border: '#38bdf8',
      glow: '#38bdf8',
      title: 'KRISTO HQ',
      sub: 'VIRTUAL OFFICE · 11 AGENTS',
      lightCol: 0x38bdf8,
    },
    {
      x: 0.0,
      w: 6.8,
      h: 2.05,
      bg: '#21170a',
      border: '#f59e0b',
      glow: '#fbbf24',
      title: 'CREATIVE LAB',
      sub: 'DESIGN · THUMBNAIL · MOTION',
      lightCol: 0xfbbf24,
    },
    {
      x: 10.4,
      w: 6.8,
      h: 2.05,
      bg: '#280e24',
      border: '#f472b6',
      glow: '#f472b6',
      title: 'AI OPS STUDIO',
      sub: 'PHOTO STUDIO · TUNNEL · AUTOMATION',
      lightCol: 0xf472b6,
    },
  ];
  for (const bb of billboards) {
    const bTex = makeGlowSignCanvas(800, 240, bb.bg, bb.border, bb.glow, bb.title, bb.sub);
    const bFrame = new THREE.Mesh(new THREE.BoxGeometry(bb.w + 0.18, bb.h + 0.18, 0.22), darkMetal);
    bFrame.position.set(bb.x, THIRD_FLOOR_Y + 4.35, -7.65);
    floor3Group.add(bFrame);

    const bFace = new THREE.Mesh(
      new THREE.PlaneGeometry(bb.w, bb.h),
      new THREE.MeshBasicMaterial({ map: bTex })
    );
    bFace.position.set(bb.x, THIRD_FLOOR_Y + 4.35, -7.52);
    floor3Group.add(bFace);

    // Support pylons from rear wall to rooftop billboard
    for (const px of [-bb.w * 0.35, bb.w * 0.35]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 0.14), darkMetal);
      pylon.position.set(bb.x + px, THIRD_FLOOR_Y + 3.2, -7.65);
      floor3Group.add(pylon);
    }

    // Subtle colored wash light onto rooftop deck below each billboard
    const wash = new THREE.PointLight(bb.lightCol, 1.6, 16, 1.4);
    wash.position.set(bb.x, THIRD_FLOOR_Y + 3.0, -4.5);
    floor3Group.add(wash);
  }

  // =========================================================================
  // 4. ZONE 3A (WEST): ROOFTOP SKY GARDEN WITH PERGOLA & WARM FAIRY LIGHTS
  // =========================================================================
  // Lush garden grass patch + wood decking walkway
  const grass = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.04, 8.8),
    new THREE.MeshStandardMaterial({ color: 0x14331d, roughness: 0.95 })
  );
  grass.position.set(-10.8, THIRD_FLOOR_Y + 0.02, -2.5);
  floor3Group.add(grass);

  const deckWalk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 8.4), walnutMat);
  deckWalk.position.set(-10.8, THIRD_FLOOR_Y + 0.04, -2.5);
  floor3Group.add(deckWalk);

  // Pergola Posts + Overhead String Fairy Lights (20 warm glowing bulbs!)
  for (const px of [-14.8, -6.8]) {
    for (const pz of [-6.0, 1.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.75, 0.14), walnutMat);
      post.position.set(px, THIRD_FLOOR_Y + 1.375, pz);
      floor3Group.add(post);
    }
  }
  const stringZs = [-5.4, -2.4, 0.6];
  for (const sz of stringZs) {
    const wire = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.02, 0.02), darkMetal);
    wire.position.set(-10.8, THIRD_FLOOR_Y + 2.68, sz);
    floor3Group.add(wire);
    for (let bi = 0; bi < 7; bi++) {
      const bx = -14.3 + bi * 1.16;
      const sag = Math.sin((bi / 6) * Math.PI) * 0.22;
      const bMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      fairyBulbs.push(bMat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), bMat);
      bulb.position.set(bx, THIRD_FLOOR_Y + 2.62 - sag, sz);
      floor3Group.add(bulb);
    }
  }
  const gardenLight = new THREE.PointLight(0xfde68a, 2.2, 16, 1.4);
  gardenLight.position.set(-10.8, THIRD_FLOOR_Y + 2.5, -2.4);
  floor3Group.add(gardenLight);

  // Rooftop Garden Trees & Bistro Tables
  addStreetTree(floor3Group, -14.6, THIRD_FLOOR_Y, -6.4, 0.85);
  addStreetTree(floor3Group, -7.2, THIRD_FLOOR_Y, -6.4, 0.82);
  addStreetTree(floor3Group, -14.6, THIRD_FLOOR_Y, 1.4, 0.8);
  for (const bz of [-4.0, -0.6]) {
    const bTable = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.05, 16), walnutMat);
    bTable.position.set(-10.8, THIRD_FLOOR_Y + 0.74, bz);
    floor3Group.add(bTable);
    const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.72, 10), darkMetal);
    bLeg.position.set(-10.8, THIRD_FLOOR_Y + 0.36, bz);
    floor3Group.add(bLeg);
  }

  // =========================================================================
  // 5. ZONE 3B (CENTER): EXECUTIVE SKY LOUNGE & DESIGN SHOWCASE (SAYU'S DECK)
  // =========================================================================
  const loungeRug = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.025, 7.6),
    new THREE.MeshStandardMaterial({ color: 0x26201a, roughness: 0.9 })
  );
  loungeRug.position.set(0, THIRD_FLOOR_Y + 0.015, -2.2);
  floor3Group.add(loungeRug);

  // Plush Cream/Camel Executive Lounge Sofas facing front view
  const sofaCream = new THREE.MeshStandardMaterial({ color: 0x443b32, roughness: 0.8 });
  const sofaBase3 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.42, 1.05), sofaCream);
  sofaBase3.position.set(0.2, THIRD_FLOOR_Y + 0.21, 0.5);
  floor3Group.add(sofaBase3);
  const sofaBack3 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.56, 0.2), sofaCream);
  sofaBack3.position.set(0.2, THIRD_FLOOR_Y + 0.62, 0.94);
  floor3Group.add(sofaBack3);
  const marbleTable3 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.9), marbleMat);
  marbleTable3.position.set(0.2, THIRD_FLOOR_Y + 0.38, -0.8);
  floor3Group.add(marbleTable3);

  const loungeWarmLight = new THREE.PointLight(0xfef3c7, 2.3, 17, 1.4);
  loungeWarmLight.position.set(0, THIRD_FLOOR_Y + 3.0, -2.0);
  floor3Group.add(loungeWarmLight);

  // =========================================================================
  // 6. ZONE 3C (EAST): BRIGHT PRODUCT PHOTO & SOCIAL MEDIA STUDIO (AMANE)
  // =========================================================================
  // Bright Studio Cyclorama Backdrop Wall (clean white studio glow like reference right rooftop!)
  const studioWall = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 2.85, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 })
  );
  studioWall.position.set(10.0, THIRD_FLOOR_Y + 1.425, -7.2);
  floor3Group.add(studioWall);

  const studioFloor = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.03, 5.2),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55 })
  );
  studioFloor.position.set(10.0, THIRD_FLOOR_Y + 0.02, -4.6);
  floor3Group.add(studioFloor);

  // 2 Bright Softbox Studio Lights on Tripods illuminating the Product Studio
  for (const [sx, rotY] of [[6.9, 0.55], [13.0, -0.55]] as const) {
    const sbGrp = new THREE.Group();
    sbGrp.position.set(sx, THIRD_FLOOR_Y, -2.6);
    sbGrp.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.85, 8), darkMetal);
    pole.position.y = 0.925;
    sbGrp.add(pole);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.6, 0.24), darkMetal);
    box.position.y = 1.95;
    sbGrp.add(box);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.52),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    face.position.set(0, 1.95, -0.13);
    face.rotation.y = Math.PI;
    sbGrp.add(face);
    floor3Group.add(sbGrp);
  }

  // Product Display Pedestal + Studio Camera Tripod
  const prodPed = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.88, 16), marbleMat);
  prodPed.position.set(10.0, THIRD_FLOOR_Y + 0.44, -6.2);
  floor3Group.add(prodPed);
  const prodObj = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.2, metalness: 0.85 })
  );
  prodObj.position.set(10.0, THIRD_FLOOR_Y + 1.15, -6.2);
  floor3Group.add(prodObj);

  const studioBrightLight = new THREE.PointLight(0xffffff, 2.8, 16, 1.3);
  studioBrightLight.position.set(10.0, THIRD_FLOOR_Y + 2.6, -4.4);
  floor3Group.add(studioBrightLight);

  scene.add(floor3Group);

  return { floor3Group, streetGroup, fairyBulbs };
}
