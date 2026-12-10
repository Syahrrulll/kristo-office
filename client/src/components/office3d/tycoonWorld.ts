import * as THREE from 'three';

export type DayCycleMode = 'cycle' | 'wita' | 'day' | 'sunset' | 'night';
export type GraphicsQualityMode = 'performance' | 'balanced' | 'quality';

export const DAY_CYCLE_ORDER: DayCycleMode[] = ['cycle', 'day', 'sunset', 'night', 'wita'];

export const DAY_CYCLE_LABELS: Record<DayCycleMode, string> = {
  cycle: 'Siklus',
  day: 'Siang',
  sunset: 'Sore',
  night: 'Malam',
  wita: 'WITA',
};

interface ParkedCarRig {
  group: THREE.Group;
  slotX: number;
  slotZ: number;
  laneZ: number;
  dir: 1 | -1;
  cycleOffset: number;
  cycleDuration: number;
  headlights: THREE.MeshBasicMaterial;
  taillights: THREE.MeshBasicMaterial;
}

interface TrafficCarRig {
  group: THREE.Group;
  laneZ: number;
  dir: 1 | -1;
  speed: number;
  x: number;
  headlights: THREE.MeshBasicMaterial;
  taillights: THREE.MeshBasicMaterial;
}

interface CloudRig {
  group: THREE.Group;
  speed: number;
  baseY: number;
}

export interface TycoonExteriorHandles {
  root: THREE.Group;
  distantDecorGroup: THREE.Group;
  parkedCars: ParkedCarRig[];
  trafficCars: TrafficCarRig[];
  streetBulbMats: THREE.MeshBasicMaterial[];
  streetLights: THREE.PointLight[];
  neighborWindowMats: THREE.MeshBasicMaterial[];
  sunGroup: THREE.Group;
  moonGroup: THREE.Group;
  clouds: CloudRig[];
  cloudMat: THREE.MeshStandardMaterial;
  starsPoints: THREE.Points;
  starsMat: THREE.PointsMaterial;
  selectionRing: THREE.Group;
}

export interface DayCycleReadout {
  phase: 'Pagi' | 'Siang' | 'Sore' | 'Malam';
  timeText: string;
  nightFactor: number;
}

function buildStylizedCar(colorHex: number, lowPower: boolean) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.34,
    metalness: 0.22,
  });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x11131a, side: THREE.BackSide });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.65 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.5 });
  const headlights = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const taillights = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.56, 1.32), bodyMat);
  chassis.position.y = 0.48;
  chassis.castShadow = !lowPower;
  group.add(chassis);

  if (!lowPower) {
    const chassisOutline = new THREE.Mesh(new THREE.BoxGeometry(2.63, 0.62, 1.4), outlineMat);
    chassisOutline.position.y = 0.48;
    group.add(chassisOutline);
  }

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.46, 1.12), cabinMat);
  cabin.position.set(-0.12, 0.94, 0);
  cabin.castShadow = !lowPower;
  group.add(cabin);

  const frontWind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.98), glassMat);
  frontWind.position.set(0.57, 0.93, 0);
  group.add(frontWind);
  const backWind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.96), glassMat);
  backWind.position.set(-0.81, 0.93, 0);
  group.add(backWind);
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.32, 1.15), glassMat);
  sideWin.position.set(-0.12, 0.93, 0);
  group.add(sideWin);

  for (const wx of [-0.78, 0.78]) {
    for (const wz of [-0.66, 0.66]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 10), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.24, wz);
      group.add(wheel);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.175, 8), hubMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.24, wz);
      group.add(hub);
    }
  }

  for (const lz of [-0.42, 0.42]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.24), headlights);
    hl.position.set(1.29, 0.52, lz);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.24), taillights);
    tl.position.set(-1.29, 0.52, lz);
    group.add(tl);
  }

  return { group, headlights, taillights };
}

function addTycoonTree(parent: THREE.Group, x: number, z: number, scale: number, lowPower: boolean, variant = 0) {
  const tree = new THREE.Group();
  tree.position.set(x, -0.22, z);
  tree.scale.setScalar(scale);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x785032, roughness: 0.86 });
  const greens = [0x22c55e, 0x16a34a, 0x4ade80, 0x15803d];
  const leafA = new THREE.MeshStandardMaterial({ color: greens[variant % greens.length], roughness: 0.58 });
  const leafB = new THREE.MeshStandardMaterial({ color: greens[(variant + 2) % greens.length], roughness: 0.52 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.3, 7), trunkMat);
  trunk.position.y = 0.65;
  trunk.castShadow = !lowPower;
  tree.add(trunk);

  const crown1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.82, 1), leafA);
  crown1.position.y = 1.65;
  crown1.scale.set(1.06, 0.92, 1.06);
  crown1.castShadow = !lowPower;
  tree.add(crown1);

  const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), leafB);
  crown2.position.set(0.24, 2.2, 0.12);
  tree.add(crown2);

  parent.add(tree);
}

function addNeighborBuilding(
  parent: THREE.Group,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  colorHex: number,
  winMats: THREE.MeshBasicMaterial[]
) {
  const bldg = new THREE.Group();
  bldg.position.set(x, -0.24, z);

  const wallMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.68, metalness: 0.12 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  body.receiveShadow = true;
  bldg.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.28, d + 0.3), roofMat);
  roof.position.y = h + 0.14;
  bldg.add(roof);

  // Glowing window strips (automatically brighten at night!)
  const wMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  winMats.push(wMat);
  const floors = Math.max(2, Math.floor(h / 2.6));
  for (let fl = 0; fl < floors; fl++) {
    const wy = 1.6 + fl * 2.4;
    if (wy > h - 0.8) break;
    const stripF = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.78, 0.72), wMat);
    stripF.position.set(0, wy, d / 2 + 0.03);
    bldg.add(stripF);

    const stripB = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.78, 0.72), wMat);
    stripB.position.set(0, wy, -d / 2 - 0.03);
    stripB.rotation.y = Math.PI;
    bldg.add(stripB);
  }

  parent.add(bldg);
}

/**
 * Builds the full Tycoon World:
 * - Expansive lush grass terrain (240m x 240m) so nothing floats in empty void
 * - Front parking lot + 180m 2-lane road + cross-sidewalks
 * - City Park across the street (pond, walkways, benches, 22+ stylized trees)
 * - 12 Stylized neighboring city buildings with windows that light up at night
 * - Animated Sun, Moon, twinkling Stars, and drifting fluffy Clouds
 * - 3 Animated departing/arriving parking cars + 2 road traffic cars + glowing Follow Ring
 */
export function buildTycoonExterior(scene: THREE.Scene, lowPower: boolean): TycoonExteriorHandles {
  const root = new THREE.Group();
  root.name = 'TycoonFullWorld';

  // 1. Expansive Grass Terrain & Subtle Lawn Patches (240m x 240m)
  const grassBase = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0x569e54, roughness: 0.94, metalness: 0.02 })
  );
  grassBase.rotation.x = -Math.PI / 2;
  grassBase.position.y = -0.25;
  grassBase.receiveShadow = true;
  root.add(grassBase);

  // Subtle decorative lighter-green lawn blocks around the office & park
  const lawnLight = new THREE.MeshStandardMaterial({ color: 0x67b362, roughness: 0.92 });
  for (const [lx, lz, lw, ld] of [
    [-28, 2, 16, 22],
    [28, 2, 16, 22],
    [0, 27, 36, 14],
    [0, -20, 44, 16],
  ] as const) {
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(lw, ld), lawnLight);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(lx, -0.235, lz);
    patch.receiveShadow = true;
    root.add(patch);
  }

  const parkingMat = new THREE.MeshStandardMaterial({ color: 0x353c4a, roughness: 0.86, metalness: 0.06 });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x222733, roughness: 0.9, metalness: 0.05 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.84 });
  const whitePaint = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const yellowPaint = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 });

  // 2. Front Parking Lot Apron (Z: +9.2 .. +13.4, width 40m)
  const parkingApron = new THREE.Mesh(new THREE.BoxGeometry(40.0, 0.18, 4.4), parkingMat);
  parkingApron.position.set(0, -0.15, 11.3);
  parkingApron.receiveShadow = true;
  root.add(parkingApron);

  const curbNorth = new THREE.Mesh(new THREE.BoxGeometry(40.0, 0.14, 0.48), curbMat);
  curbNorth.position.set(0, -0.08, 9.25);
  root.add(curbNorth);

  for (const bx of [-13.5, -10.5, -7.5, -4.5, 6.5, 9.5, 12.5, 15.5]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.015, 2.7), whitePaint);
    line.position.set(bx, -0.05, 11.1);
    root.add(line);
  }

  for (let cx = -1.8; cx <= 1.8; cx += 0.72) {
    const zebra = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.015, 1.5), whitePaint);
    zebra.position.set(cx, -0.05, 12.6);
    root.add(zebra);
  }

  // 3. Long 2-Lane City Road extending smoothly toward the horizon (180m wide!)
  const road = new THREE.Mesh(new THREE.BoxGeometry(180.0, 0.14, 5.4), roadMat);
  road.position.set(0, -0.18, 16.1);
  road.receiveShadow = true;
  root.add(road);

  const sidewalkSouth = new THREE.Mesh(new THREE.BoxGeometry(180.0, 0.14, 1.6), curbMat);
  sidewalkSouth.position.set(0, -0.17, 19.5);
  root.add(sidewalkSouth);

  const roadEdgeN = new THREE.Mesh(new THREE.BoxGeometry(180.0, 0.02, 0.12), whitePaint);
  roadEdgeN.position.set(0, -0.1, 13.55);
  root.add(roadEdgeN);
  const roadEdgeS = new THREE.Mesh(new THREE.BoxGeometry(180.0, 0.02, 0.12), whitePaint);
  roadEdgeS.position.set(0, -0.1, 18.65);
  root.add(roadEdgeS);

  for (let rx = -84; rx <= 84; rx += 3.8) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.02, 0.14), yellowPaint);
    dash.position.set(rx, -0.1, 16.1);
    root.add(dash);
  }

  // 4. City Park Across the Road (Z: +20 .. +34): Scenic Pond, Walkways & Park Benches!
  const parkWalk = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.05, 1.8), pathMat);
  parkWalk.position.set(0, -0.21, 22.8);
  root.add(parkWalk);

  const pondEdge = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.08, 24), pathMat);
  pondEdge.position.set(0, -0.21, 28.5);
  root.add(pondEdge);

  const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.2, 0.09, 24),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.14, metalness: 0.35 })
  );
  pondWater.position.set(0, -0.2, 28.5);
  root.add(pondWater);

  // Park benches facing the pond
  const benchWood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 });
  for (const bx of [-6.8, 6.8]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.6), benchWood);
    bench.position.set(bx, 0.0, 24.4);
    root.add(bench);
  }

  // 5. Lush Stylized Trees across Parking, Sidewalks, Park & Perimeter (22 trees!)
  const treeCoords: Array<[number, number, number, number]> = [
    [-18.5, 10.6, 1.15, 0],
    [-21.5, 5.5, 1.3, 1],
    [-22.0, -3.5, 1.25, 2],
    [-19.5, -11.5, 1.35, 3],
    [18.5, 10.6, 1.15, 1],
    [21.5, 5.0, 1.3, 0],
    [22.0, -4.0, 1.2, 2],
    [19.5, -11.5, 1.35, 3],
    [-14.0, 21.5, 1.25, 0],
    [-9.5, 27.5, 1.4, 1],
    [-15.5, 31.0, 1.2, 2],
    [9.5, 27.5, 1.4, 0],
    [14.5, 21.8, 1.2, 3],
    [16.0, 31.0, 1.3, 1],
    [-28.0, 22.0, 1.35, 2],
    [28.0, 22.0, 1.35, 0],
    [-12.0, -14.5, 1.4, 1],
    [0.0, -15.5, 1.3, 2],
    [12.0, -14.5, 1.4, 0],
    [-34.0, 11.0, 1.3, 3],
    [34.0, 11.0, 1.3, 1],
  ];
  const distantDecorGroup = new THREE.Group();
  root.add(distantDecorGroup);

  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, tz, sc, vr] = treeCoords[i];
    // Keep the 8 foreground trees around HQ/parking always visible; cull distant park/perimeter trees in Performance mode
    addTycoonTree(i < 8 ? root : distantDecorGroup, tx, tz, sc, lowPower, vr);
  }

  // 6. Neighboring Stylized City Buildings in the Background & Sides (windows glow at night!)
  const neighborWindowMats: THREE.MeshBasicMaterial[] = [];
  const neighbors: Array<[number, number, number, number, number, number]> = [
    [-34, -10, 10, 14, 10, 0x64748b],
    [-36, 4, 9, 10, 8, 0x7c8ea6],
    [-26, -24, 12, 18, 10, 0x475569],
    [-8, -28, 14, 22, 10, 0x52627a],
    [10, -28, 13, 19, 10, 0x64748b],
    [28, -24, 12, 16, 10, 0x5b6b82],
    [34, -9, 10, 15, 10, 0x7c8ea6],
    [36, 5, 9, 11, 8, 0x64748b],
    [-36, 28, 11, 12, 9, 0x5b6b82],
    [36, 28, 11, 13, 9, 0x64748b],
  ];
  for (const [nx, nz, nw, nh, nd, ncol] of neighbors) {
    addNeighborBuilding(distantDecorGroup, nx, nz, nw, nh, nd, ncol, neighborWindowMats);
  }

  // 7. Street Lamps (automatically glow at Sunset/Night)
  const streetBulbMats: THREE.MeshBasicMaterial[] = [];
  const streetLights: THREE.PointLight[] = [];
  const lampXs = [-24.0, -15.0, -6.0, 6.0, 15.0, 24.0];
  lampXs.forEach((lx, idx) => {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, 13.25);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 3.1, 8), poleMat);
    pole.position.y = 1.55;
    lamp.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.65), poleMat);
    arm.position.set(0, 3.05, 0.28);
    lamp.add(arm);

    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    streetBulbMats.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), bulbMat);
    bulb.position.set(0, 2.95, 0.56);
    lamp.add(bulb);

    if (!lowPower && idx % 2 === 1) {
      const pt = new THREE.PointLight(0xfde68a, 1.2, 14, 1.5);
      pt.position.set(0, 2.8, 0.6);
      lamp.add(pt);
      streetLights.push(pt);
    }
    root.add(lamp);
  });

  // 8. Visible Sun & Moon Orbs in the Sky + Twinkling Stars + Drifting Stylized Clouds!
  const sunGroup = new THREE.Group();
  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  sunGroup.add(sunCore);
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(3.8, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.28 })
  );
  sunGroup.add(sunHalo);
  root.add(sunGroup);

  const moonGroup = new THREE.Group();
  const moonCore = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xf1f5f9 })
  );
  moonGroup.add(moonCore);
  const moonHalo = new THREE.Mesh(
    new THREE.SphereGeometry(3.1, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.22 })
  );
  moonGroup.add(moonHalo);
  root.add(moonGroup);

  // Twinkling Starfield Dome (visible at Night)
  const starCount = lowPower ? 70 : 160;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const rad = 76 + Math.random() * 14;
    starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * rad;
    starPos[i * 3 + 1] = Math.cos(phi) * rad * 0.65 + 14;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * rad - 10;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starsMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.65,
    transparent: true,
    opacity: 0,
  });
  const starsPoints = new THREE.Points(starGeo, starsMat);
  distantDecorGroup.add(starsPoints);

  // Drifting Fluffy Low-Poly Clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88,
  });
  const clouds: CloudRig[] = [];
  const cloudDefs: Array<[number, number, number, number]> = [
    [-36, 26, -34, 0.55],
    [-12, 29, -40, 0.42],
    [18, 25, -32, 0.62],
    [42, 28, -38, 0.48],
    [-28, 24, 36, 0.5],
    [24, 27, 38, 0.44],
  ];
  for (const [cx, cy, cz, spd] of cloudDefs) {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 0, 2.2],
      [-2.0, -0.35, 0.2, 1.65],
      [2.1, -0.25, -0.1, 1.75],
      [0.6, 0.6, 0.3, 1.45],
    ];
    for (const [px, py, pz, r] of puffs) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
      puff.position.set(px, py, pz);
      puff.scale.set(1.25, 0.72, 0.95);
      cg.add(puff);
    }
    distantDecorGroup.add(cg);
    clouds.push({ group: cg, speed: spd, baseY: cy });
  }

  // 9. Three Animated Parking-Lot Cars (back out, turn onto 2-lane road, drive off, and return!)
  const parkedCarSpecs: Array<{ slotX: number; color: number; dir: 1 | -1; offset: number; duration: number }> = [
    { slotX: -12.0, color: 0xf43f5e, dir: 1, offset: 4, duration: 38 },
    { slotX: -6.0, color: 0x38bdf8, dir: -1, offset: 18, duration: 42 },
    { slotX: 11.0, color: 0xf59e0b, dir: 1, offset: 30, duration: 46 },
  ];
  const parkedCars: ParkedCarRig[] = parkedCarSpecs.map((spec) => {
    const built = buildStylizedCar(spec.color, lowPower);
    const slotZ = 11.1;
    built.group.position.set(spec.slotX, -0.04, slotZ);
    built.group.rotation.y = Math.PI / 2;
    root.add(built.group);
    return {
      group: built.group,
      slotX: spec.slotX,
      slotZ,
      laneZ: spec.dir === 1 ? 17.3 : 14.8,
      dir: spec.dir,
      cycleOffset: spec.offset,
      cycleDuration: spec.duration,
      headlights: built.headlights,
      taillights: built.taillights,
    };
  });

  // 10. Two Ambient Traffic Cars cruising smoothly along the 180m road
  const trafficSpecs: Array<{ x: number; laneZ: number; dir: 1 | -1; speed: number; color: number }> = [
    { x: -32, laneZ: 17.3, dir: 1, speed: 6.2, color: 0x10b981 },
    { x: 28, laneZ: 14.8, dir: -1, speed: 5.4, color: 0xa855f7 },
  ];
  const trafficCars: TrafficCarRig[] = trafficSpecs.map((ts) => {
    const built = buildStylizedCar(ts.color, lowPower);
    built.group.position.set(ts.x, -0.08, ts.laneZ);
    built.group.rotation.y = ts.dir === 1 ? 0 : Math.PI;
    root.add(built.group);
    return {
      group: built.group,
      laneZ: ts.laneZ,
      dir: ts.dir,
      speed: ts.speed,
      x: ts.x,
      headlights: built.headlights,
      taillights: built.taillights,
    };
  });

  // 11. Glowing Active Follow-Camera Selection Ring
  const selectionRing = new THREE.Group();
  selectionRing.visible = false;
  const ringInner = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.68, 32),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
  );
  ringInner.rotation.x = -Math.PI / 2;
  ringInner.position.y = 0.045;
  selectionRing.add(ringInner);

  const ringOuter = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 0.84, 32),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  ringOuter.rotation.x = -Math.PI / 2;
  ringOuter.position.y = 0.042;
  selectionRing.add(ringOuter);
  scene.add(selectionRing);

  scene.add(root);

  return {
    root,
    distantDecorGroup,
    parkedCars,
    trafficCars,
    streetBulbMats,
    streetLights,
    neighborWindowMats,
    sunGroup,
    moonGroup,
    clouds,
    cloudMat,
    starsPoints,
    starsMat,
    selectionRing,
  };
}

/**
 * Animates departing/arriving parking lot cars, road traffic, drifting clouds,
 * sun/moon positions, star visibility, neighboring city night windows, and follow-ring pulse.
 */
export function animateTycoonExterior(
  handles: TycoonExteriorHandles,
  t: number,
  dt: number,
  nightFactor: number,
  hour = 12,
  quality: GraphicsQualityMode = 'balanced'
) {
  const isPerf = quality === 'performance';
  handles.distantDecorGroup.visible = !isPerf;

  // 1. Street lamps & neighboring city windows brighten automatically at Sunset/Night
  const lampGlow = 0.32 + nightFactor * 0.68;
  for (const mat of handles.streetBulbMats) {
    mat.color.setRGB(1.0 * lampGlow, 0.94 * lampGlow, 0.72 * lampGlow);
  }
  const streetLightBoost = isPerf ? 0 : quality === 'quality' ? 2.6 : 2.1;
  for (const pt of handles.streetLights) {
    pt.intensity = nightFactor * streetLightBoost;
  }
  if (!isPerf) {
    const winColor = nightFactor > 0.4 ? 0xfde68a : 0x94a3b8;
    for (const wm of handles.neighborWindowMats) {
      wm.color.setHex(winColor);
    }
  }

  // 2. Visible Sun & Moon Orbital Arc across the sky!
  const sunAngle = ((hour - 6) / 12) * Math.PI; // 0 at 06:00 (East), PI/2 at 12:00 (Zenith), PI at 18:00 (West)
  const skyRadius = 62;
  const sunX = -Math.cos(sunAngle) * skyRadius;
  const sunY = Math.sin(sunAngle) * 44;
  handles.sunGroup.position.set(sunX, sunY, -46);
  handles.sunGroup.visible = sunY > -4;

  const moonAngle = sunAngle + Math.PI;
  const moonX = -Math.cos(moonAngle) * skyRadius;
  const moonY = Math.sin(moonAngle) * 42;
  handles.moonGroup.position.set(moonX, moonY, -46);
  handles.moonGroup.visible = moonY > -4;

  if (!isPerf) {
    // Stars fade in smoothly at night
    handles.starsMat.opacity = Math.max(0, (nightFactor - 0.35) / 0.65) * 0.9;
    handles.starsPoints.rotation.y = t * 0.004;

    // Clouds drift gently & tint warm orange at sunset, dark slate at night
    const isSunset = hour >= 16.2 && hour < 19.2;
    if (nightFactor > 0.75) handles.cloudMat.color.setHex(0x334155);
    else if (isSunset) handles.cloudMat.color.setHex(0xffbfa0);
    else handles.cloudMat.color.setHex(0xffffff);

    for (const c of handles.clouds) {
      c.group.position.x += c.speed * dt;
      c.group.position.y = c.baseY + Math.sin(t * 0.35 + c.baseY) * 0.3;
      if (c.group.position.x > 68) c.group.position.x = -68;
    }
  }

  // 3. Animate 3 parked cars (parked -> reverse out & turn onto road -> drive off -> return & park!)
  for (const car of handles.parkedCars) {
    car.headlights.color.setHex(nightFactor > 0.35 ? 0xfef08a : 0xe2e8f0);
    const phase = ((t + car.cycleOffset) % car.cycleDuration) / car.cycleDuration;
    const targetHeading = car.dir === 1 ? 0 : Math.PI;
    const parkHeading = Math.PI / 2;

    if (phase < 0.52) {
      car.group.visible = true;
      car.group.position.set(car.slotX, -0.04, car.slotZ);
      car.group.rotation.y = parkHeading;
    } else if (phase < 0.62) {
      const u = (phase - 0.52) / 0.1;
      const ease = u * u * (3 - 2 * u);
      car.group.visible = true;
      car.group.position.x = car.slotX + car.dir * ease * 1.4;
      car.group.position.z = car.slotZ + (car.laneZ - car.slotZ) * ease;
      car.group.rotation.y = parkHeading + (targetHeading - parkHeading) * ease;
    } else if (phase < 0.76) {
      const u = (phase - 0.62) / 0.14;
      car.group.visible = true;
      const startX = car.slotX + car.dir * 1.4;
      const exitX = car.dir === 1 ? 58 : -58;
      car.group.position.x = startX + (exitX - startX) * u;
      car.group.position.z = car.laneZ;
      car.group.rotation.y = targetHeading;
    } else if (phase < 0.84) {
      car.group.visible = false;
    } else if (phase < 0.93) {
      const u = (phase - 0.84) / 0.09;
      car.group.visible = true;
      const enterX = car.dir === 1 ? -58 : 58;
      const approachX = car.slotX - car.dir * 1.5;
      car.group.position.x = enterX + (approachX - enterX) * u;
      car.group.position.z = car.laneZ;
      car.group.rotation.y = targetHeading;
    } else {
      const u = (phase - 0.93) / 0.07;
      const ease = u * u * (3 - 2 * u);
      car.group.visible = true;
      const approachX = car.slotX - car.dir * 1.5;
      car.group.position.x = approachX + (car.slotX - approachX) * ease;
      car.group.position.z = car.laneZ + (car.slotZ - car.laneZ) * ease;
      car.group.rotation.y = targetHeading + (parkHeading - targetHeading) * ease;
    }
  }

  // 4. Animate ambient 2-lane road traffic across the full 180m road
  for (const tc of handles.trafficCars) {
    tc.headlights.color.setHex(nightFactor > 0.35 ? 0xfef08a : 0xf1f5f9);
    tc.x += tc.dir * tc.speed * dt;
    if (tc.dir === 1 && tc.x > 64) tc.x = -64;
    if (tc.dir === -1 && tc.x < -64) tc.x = 64;
    tc.group.position.x = tc.x;
    tc.group.position.z = tc.laneZ;
  }

  // 5. Pulse the active follow-camera selection ring
  if (handles.selectionRing.visible) {
    const pulse = 1.0 + Math.sin(t * 4.5) * 0.08;
    handles.selectionRing.scale.set(pulse, 1, pulse);
    handles.selectionRing.rotation.y = t * 1.2;
  }
}

const SKY_NIGHT = new THREE.Color(0x070d1e);
const SKY_MORNING = new THREE.Color(0x8ec5fc);
const SKY_DAY = new THREE.Color(0x9bd0f5);
const SKY_SUNSET = new THREE.Color(0xc96b4b);

const SUN_NIGHT = new THREE.Color(0x8ab4f8);
const SUN_DAY = new THREE.Color(0xfffcf2);
const SUN_SUNSET = new THREE.Color(0xff9b54);

const HEMI_SKY_NIGHT = new THREE.Color(0x94a3b8);
const HEMI_SKY_DAY = new THREE.Color(0xf0f9ff);
const HEMI_GND_NIGHT = new THREE.Color(0x181c28);
const HEMI_GND_DAY = new THREE.Color(0x4b7752);

const tmpSky = new THREE.Color();
const tmpSun = new THREE.Color();
const tmpHemiSky = new THREE.Color();
const tmpHemiGnd = new THREE.Color();

/**
 * Smooth Day / Sunset / Night Cycle controller:
 * - 'cycle': relaxed 10-minute virtual day (600s = 24h, ~25s per virtual hour!)
 * - 'wita': real local clock hour
 * - 'day' | 'sunset' | 'night': locked atmospheric preset
 */
export function applyDayNightCycle(
  scene: THREE.Scene,
  hemiLight: THREE.HemisphereLight,
  keyLight: THREE.DirectionalLight,
  frontFill: THREE.DirectionalLight,
  renderer: THREE.WebGLRenderer,
  mode: DayCycleMode,
  elapsedSec: number,
  isMobileGpu: boolean
): DayCycleReadout & { hour: number } {
  let hour = 13.0;
  if (mode === 'day') {
    hour = 13.0;
  } else if (mode === 'sunset') {
    hour = 17.4;
  } else if (mode === 'night') {
    hour = 21.5;
  } else if (mode === 'wita') {
    const d = new Date();
    hour = d.getHours() + d.getMinutes() / 60;
  } else {
    // Relaxed 10-minute full day cycle (600s = 24h), starting at bright 10:30 morning-day!
    hour = (10.5 + (elapsedSec / 600) * 24) % 24;
  }

  let nightFactor = 0;
  let phase: DayCycleReadout['phase'] = 'Siang';

  if (hour >= 6 && hour < 9.5) {
    const u = (hour - 6) / 3.5;
    nightFactor = Math.max(0, 1 - u * 1.4);
    tmpSky.copy(SKY_NIGHT).lerp(SKY_MORNING, Math.min(1, u * 1.3));
    if (u > 0.65) tmpSky.lerp(SKY_DAY, (u - 0.65) / 0.35);
    tmpSun.copy(SUN_SUNSET).lerp(SUN_DAY, u);
    phase = 'Pagi';
  } else if (hour >= 9.5 && hour < 16.2) {
    nightFactor = 0;
    tmpSky.copy(SKY_DAY);
    tmpSun.copy(SUN_DAY);
    phase = 'Siang';
  } else if (hour >= 16.2 && hour < 19.2) {
    const u = (hour - 16.2) / 3.0;
    if (u < 0.5) {
      const s = u / 0.5;
      nightFactor = s * 0.35;
      tmpSky.copy(SKY_DAY).lerp(SKY_SUNSET, s);
      tmpSun.copy(SUN_DAY).lerp(SUN_SUNSET, s);
    } else {
      const s = (u - 0.5) / 0.5;
      nightFactor = 0.35 + s * 0.65;
      tmpSky.copy(SKY_SUNSET).lerp(SKY_NIGHT, s);
      tmpSun.copy(SUN_SUNSET).lerp(SUN_NIGHT, s);
    }
    phase = 'Sore';
  } else {
    nightFactor = 1;
    tmpSky.copy(SKY_NIGHT);
    tmpSun.copy(SUN_NIGHT);
    phase = 'Malam';
  }

  scene.background = tmpSky;
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.copy(tmpSky);
    scene.fog.density = 0.002 + nightFactor * 0.0024;
  }

  const sunAngle = ((hour - 6) / 12) * Math.PI;
  const sunElev = Math.max(8, Math.sin(Math.max(0.15, Math.min(Math.PI - 0.15, sunAngle))) * 28);
  const sunX = Math.cos(sunAngle) * -22;
  keyLight.position.set(nightFactor > 0.8 ? 13.5 : sunX, sunElev, 17.5);
  keyLight.color.copy(tmpSun);
  keyLight.intensity = (isMobileGpu ? 2.35 : 2.15) - nightFactor * 0.45;

  tmpHemiSky.copy(HEMI_SKY_DAY).lerp(HEMI_SKY_NIGHT, nightFactor);
  tmpHemiGnd.copy(HEMI_GND_DAY).lerp(HEMI_GND_NIGHT, nightFactor);
  hemiLight.color.copy(tmpHemiSky);
  hemiLight.groundColor.copy(tmpHemiGnd);
  hemiLight.intensity = (isMobileGpu ? 2.15 : 1.75) - nightFactor * 0.42;

  frontFill.intensity = (isMobileGpu ? 1.25 : 0.95) - nightFactor * 0.25;
  renderer.toneMappingExposure = (isMobileGpu ? 1.22 : 1.15) + nightFactor * 0.14;

  const hh = String(Math.floor(hour) % 24).padStart(2, '0');
  const mm = String(Math.floor((hour % 1) * 60)).padStart(2, '0');
  return { phase, timeText: `${hh}:${mm}`, nightFactor, hour };
}
