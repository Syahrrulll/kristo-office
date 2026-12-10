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

export type CarOwnerUsername = 'priz' | 'zutta' | 'rpgbot' | 'teknisi_kantor';

export const CAR_OWNER_LIST: CarOwnerUsername[] = ['zutta', 'priz', 'rpgbot', 'teknisi_kantor'];

export type ErrandPhase =
  | 'idle'
  | 'walk_to_door'
  | 'walk_to_car'
  | 'boarding'
  | 'driving_out'
  | 'away'
  | 'driving_back'
  | 'unboarding'
  | 'walk_from_car';

export interface EmployeeCarRig {
  owner: CarOwnerUsername;
  ownerLabel: string;
  plateLabel: string;
  group: THREE.Group;
  driverGroup: THREE.Group;
  slotX: number;
  slotZ: number;
  doorX: number;
  laneZ: number;
  dir: 1 | -1;
  headlights: THREE.MeshBasicMaterial;
  taillights: THREE.MeshBasicMaterial;
  phase: ErrandPhase;
  phaseTimer: number;
  walkSubStep: number;
  reasonOut: string;
  reasonBack: string;
  errandIndex: number;
  pendingRespawn: boolean;
}

export interface EmployeeErrandDirective {
  phase: ErrandPhase;
  mode: 'none' | 'indoor_walk' | 'outdoor_walk' | 'stand' | 'in_car' | 'away';
  targetX: number;
  targetZ: number;
  rotY: number;
  bubbleText: string | null;
  carPos: THREE.Vector3;
  respawnAtDoor: [number, number] | null;
}

const EMPLOYEE_ERRAND_POOL: Record<CarOwnerUsername, Array<{ out: string; back: string }>> = {
  priz: [
    {
      out: 'Waduh charger laptop ketinggalan di rumah, pulang bentar!',
      back: 'Charger aman udah ketemu, balik ngantor lagi!',
    },
    {
      out: 'Beli kopi & donat bentar buat anak-anak kantor!',
      back: 'Bawa kopi & donat nih, merapat ke pantry ya!',
    },
    {
      out: 'Ketemu klien sebentar di luar, jaga HQ ya tim!',
      back: 'Urusan klien beres, balik mantau progres kantor!',
    },
  ],
  zutta: [
    {
      out: 'Aduh SSD project video ketinggalan di rumah, ambil bentar!',
      back: 'SSD aman di tangan, gas lanjut edit & render!',
    },
    {
      out: 'Beli kabel HDMI & baterai kamera dulu di toko sebelah!',
      back: 'Kabel & baterai beres, langsung balik ke meja!',
    },
    {
      out: 'Pulang bentar ambil jaket, AC kantor dingin banget!',
      back: 'Jaket aman udah kepake, lanjut kerja lagi!',
    },
  ],
  rpgbot: [
    {
      out: 'Izin keluar bentar ambil paket keyboard di rumah!',
      back: 'Paket keyboard aman mendarat, balik ngoding!',
    },
    {
      out: 'Beli es kopi susu & gorengan dulu, ada yang nitip?',
      back: 'Es kopi & gorengan datang, balik ke ruang utama!',
    },
    {
      out: 'Isi bensin mobil bentar sebelum jalanan macet!',
      back: 'Bensin full tank, XIlotlle balik meramaikan HQ!',
    },
  ],
  teknisi_kantor: [
    {
      out: 'Ambil tang crimping & kabel LAN cadangan di rumah bentar!',
      back: 'Alat servis lengkap, balik cek rak server!',
    },
    {
      out: 'Beli thermal paste & kipas server dulu biar adem!',
      back: 'Thermal paste aman, siap maintenance server lagi!',
    },
    {
      out: 'Cek modem cadangan di rumah sebentar, habis ini balik!',
      back: 'Modem aman terkendali, Sumire balik ke pos!',
    },
  ],
};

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
  employeeCars: EmployeeCarRig[];
  nextAutoErrandAt: number;
  autoErrandCursor: number;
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

function createParkingBayDecal(label: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(6, 10, 244, 76);
    ctx.fillStyle = accentHex;
    ctx.fillRect(6, 10, 244, 12);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 12, 240, 72);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`P · ${label}`, 128, 56);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStylizedCar(
  colorHex: number,
  lowPower: boolean,
  driverColors?: { shirtHex: number; hairHex: number }
) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.34,
    metalness: 0.22,
  });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x11131a, side: THREE.BackSide });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.14,
    metalness: 0.55,
    transparent: true,
    opacity: 0.74,
  });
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

  // Stylized chibi driver silhouette inside cabin (visible ONLY when employee is driving!)
  const driverGroup = new THREE.Group();
  driverGroup.visible = false;
  const drvSkin = new THREE.MeshStandardMaterial({ color: 0xe6be9e, roughness: 0.5 });
  const drvShirt = new THREE.MeshStandardMaterial({
    color: driverColors?.shirtHex ?? colorHex,
    roughness: 0.55,
  });
  const drvHair = new THREE.MeshStandardMaterial({
    color: driverColors?.hairHex ?? 0x18181b,
    roughness: 0.6,
  });
  const drvHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), drvSkin);
  drvHead.position.set(0.06, 0.99, -0.2);
  driverGroup.add(drvHead);
  const drvCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    drvHair
  );
  drvCap.position.set(0.04, 1.01, -0.2);
  driverGroup.add(drvCap);
  const drvBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.3), drvShirt);
  drvBody.position.set(0.02, 0.78, -0.2);
  driverGroup.add(drvBody);
  group.add(driverGroup);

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

  return { group, driverGroup, headlights, taillights };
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

  // 9. Four Real Employee-Owned Parking-Lot Cars (Priz, XIlotlle, Zutta, Sumire) + Painted Name Bays!
  const employeeCarSpecs: Array<{
    owner: CarOwnerUsername;
    ownerLabel: string;
    plateLabel: string;
    slotX: number;
    doorOffsetX: number;
    color: number;
    accentCss: string;
    shirtHex: number;
    hairHex: number;
    dir: 1 | -1;
  }> = [
    {
      owner: 'priz',
      ownerLabel: 'Priz',
      plateLabel: 'PRIZ',
      slotX: -12.0,
      doorOffsetX: 1.08,
      color: 0xf43f5e,
      accentCss: '#f43f5e',
      shirtHex: 0x3b82f6,
      hairHex: 0x18181b,
      dir: 1,
    },
    {
      owner: 'rpgbot',
      ownerLabel: 'XIlotlle',
      plateLabel: 'XIL',
      slotX: -6.0,
      doorOffsetX: 1.08,
      color: 0x38bdf8,
      accentCss: '#38bdf8',
      shirtHex: 0x0ea5e9,
      hairHex: 0x1e293b,
      dir: -1,
    },
    {
      owner: 'zutta',
      ownerLabel: 'Zutta',
      plateLabel: 'ZUTTA',
      slotX: 8.0,
      doorOffsetX: 1.08,
      color: 0xa855f7,
      accentCss: '#a855f7',
      shirtHex: 0x9333ea,
      hairHex: 0x27272a,
      dir: 1,
    },
    {
      owner: 'teknisi_kantor',
      ownerLabel: 'Sumire',
      plateLabel: 'SUMIRE',
      slotX: 14.0,
      doorOffsetX: -1.08,
      color: 0xf59e0b,
      accentCss: '#f59e0b',
      shirtHex: 0x3f3f46,
      hairHex: 0x18181b,
      dir: -1,
    },
  ];

  const employeeCars: EmployeeCarRig[] = employeeCarSpecs.map((spec) => {
    const built = buildStylizedCar(spec.color, lowPower, {
      shirtHex: spec.shirtHex,
      hairHex: spec.hairHex,
    });
    const slotZ = 11.1;
    built.group.position.set(spec.slotX, -0.04, slotZ);
    built.group.rotation.y = Math.PI / 2;
    root.add(built.group);

    // Painted reserved employee nameplate right in front of each parking bay!
    const decalTex = createParkingBayDecal(spec.plateLabel, spec.accentCss);
    const baySign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.72),
      new THREE.MeshBasicMaterial({ map: decalTex, transparent: true })
    );
    baySign.rotation.x = -Math.PI / 2;
    baySign.position.set(spec.slotX, -0.045, 9.52);
    root.add(baySign);

    const firstPool = EMPLOYEE_ERRAND_POOL[spec.owner][0];
    return {
      owner: spec.owner,
      ownerLabel: spec.ownerLabel,
      plateLabel: spec.plateLabel,
      group: built.group,
      driverGroup: built.driverGroup,
      slotX: spec.slotX,
      slotZ,
      doorX: spec.slotX + spec.doorOffsetX,
      laneZ: spec.dir === 1 ? 17.3 : 14.8,
      dir: spec.dir,
      headlights: built.headlights,
      taillights: built.taillights,
      phase: 'idle',
      phaseTimer: 0,
      walkSubStep: 0,
      reasonOut: firstPool.out,
      reasonBack: firstPool.back,
      errandIndex: 0,
      pendingRespawn: false,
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
    employeeCars,
    nextAutoErrandAt: 10,
    autoErrandCursor: 0,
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
 * Triggers a realistic employee errand: the employee walks from inside the office
 * out to their personal parked car, gets in, drives off, returns, and walks back in!
 */
export function triggerEmployeeErrand(
  handles: TycoonExteriorHandles,
  preferredOwner?: CarOwnerUsername
): { owner: CarOwnerUsername; ownerLabel: string; reasonOut: string } | null {
  let car: EmployeeCarRig | undefined;
  if (preferredOwner) {
    car = handles.employeeCars.find((c) => c.owner === preferredOwner && c.phase === 'idle');
  } else {
    for (let i = 0; i < CAR_OWNER_LIST.length; i++) {
      const candidateOwner = CAR_OWNER_LIST[(handles.autoErrandCursor + i) % CAR_OWNER_LIST.length];
      const found = handles.employeeCars.find((c) => c.owner === candidateOwner && c.phase === 'idle');
      if (found) {
        car = found;
        handles.autoErrandCursor = (handles.autoErrandCursor + i + 1) % CAR_OWNER_LIST.length;
        break;
      }
    }
  }
  if (!car) return null;

  const pool = EMPLOYEE_ERRAND_POOL[car.owner];
  const entry = pool[car.errandIndex % pool.length];
  car.errandIndex += 1;
  car.reasonOut = entry.out;
  car.reasonBack = entry.back;
  car.phase = 'walk_to_door';
  car.phaseTimer = 0;
  car.walkSubStep = 0;
  car.pendingRespawn = false;

  return {
    owner: car.owner,
    ownerLabel: car.ownerLabel,
    reasonOut: car.reasonOut,
  };
}

/**
 * Advances all 4 employee-owned cars + physical character errand states every frame.
 * Guarantees cars ONLY move when their real employee owner walks out and gets behind the wheel!
 */
export function stepEmployeeCarsAndErrands(
  handles: TycoonExteriorHandles,
  t: number,
  dt: number,
  nightFactor: number,
  actorPositions: Record<CarOwnerUsername, { x: number; z: number }>
): {
  directives: Record<CarOwnerUsername, EmployeeErrandDirective>;
  startedEvent: { owner: CarOwnerUsername; ownerLabel: string; reasonOut: string } | null;
  returnedEvent: { owner: CarOwnerUsername; ownerLabel: string; reasonBack: string } | null;
} {
  let startedEvent: { owner: CarOwnerUsername; ownerLabel: string; reasonOut: string } | null = null;
  let returnedEvent: { owner: CarOwnerUsername; ownerLabel: string; reasonBack: string } | null = null;

  // Periodic autonomous errands (max 1 employee leaving/returning at a time so parking apron stays clean!)
  const activeCount = handles.employeeCars.filter((c) => c.phase !== 'idle').length;
  if (activeCount === 0 && t >= handles.nextAutoErrandAt) {
    startedEvent = triggerEmployeeErrand(handles);
    handles.nextAutoErrandAt = t + 28;
  }

  const directives = {} as Record<CarOwnerUsername, EmployeeErrandDirective>;
  const parkHeading = Math.PI / 2;

  for (const car of handles.employeeCars) {
    const pos = actorPositions[car.owner];
    const targetHeading = car.dir === 1 ? 0 : Math.PI;
    const faceCarRotY = car.doorX > car.slotX ? -Math.PI / 2 : Math.PI / 2;

    car.phaseTimer += dt;
    let respawnAtDoor: [number, number] | null = null;

    if (car.phase === 'idle') {
      car.group.visible = true;
      car.driverGroup.visible = false;
      car.group.position.set(car.slotX, -0.04, car.slotZ);
      car.group.rotation.y = parkHeading;
      car.headlights.color.setHex(nightFactor > 0.35 ? 0x64748b : 0xdbeafe);
      car.taillights.color.setHex(0x881337);
    } else if (car.phase === 'walk_to_door') {
      car.group.visible = true;
      car.driverGroup.visible = false;
      car.group.position.set(car.slotX, -0.04, car.slotZ);
      car.group.rotation.y = parkHeading;
      car.headlights.color.setHex(0xdbeafe);
      car.taillights.color.setHex(0x881337);
      // Reached front south exit threshold (or safety timeout) -> step outside to parking apron!
      if (Math.hypot(pos.x - 0.0, pos.z - 8.1) < 0.72 || car.phaseTimer > 15) {
        car.phase = 'walk_to_car';
        car.phaseTimer = 0;
        car.walkSubStep = 0;
      }
    } else if (car.phase === 'walk_to_car') {
      car.group.visible = true;
      car.driverGroup.visible = false;
      car.group.position.set(car.slotX, -0.04, car.slotZ);
      car.group.rotation.y = parkHeading;
      const wps: Array<[number, number]> = [
        [0.0, 9.4],
        [car.doorX, 9.4],
        [car.doorX, 11.0],
      ];
      const curWp = wps[Math.min(car.walkSubStep, wps.length - 1)];
      if (Math.hypot(pos.x - curWp[0], pos.z - curWp[1]) < 0.32) {
        car.walkSubStep += 1;
        if (car.walkSubStep >= wps.length) {
          car.phase = 'boarding';
          car.phaseTimer = 0;
        }
      }
      if (car.phaseTimer > 16) {
        car.phase = 'boarding';
        car.phaseTimer = 0;
      }
    } else if (car.phase === 'boarding') {
      car.group.visible = true;
      car.driverGroup.visible = false;
      car.group.position.set(car.slotX, -0.04, car.slotZ);
      car.group.rotation.y = parkHeading;
      // Key-fob double headlight flash while unlocking & getting in!
      const blink = Math.floor(car.phaseTimer * 7) % 2 === 0;
      car.headlights.color.setHex(blink ? 0xfef08a : 0x94a3b8);
      car.taillights.color.setHex(blink ? 0xf43f5e : 0x881337);
      if (car.phaseTimer >= 0.85) {
        car.phase = 'driving_out';
        car.phaseTimer = 0;
        car.driverGroup.visible = true;
      }
    } else if (car.phase === 'driving_out') {
      car.group.visible = true;
      car.driverGroup.visible = true;
      car.headlights.color.setHex(nightFactor > 0.35 ? 0xfef08a : 0xf8fafc);
      car.taillights.color.setHex(0xf43f5e);
      const dur = 7.4;
      const u = Math.min(1, car.phaseTimer / dur);
      if (u < 0.32) {
        const k = u / 0.32;
        const ease = k * k * (3 - 2 * k);
        car.group.position.x = car.slotX + car.dir * ease * 1.5;
        car.group.position.z = car.slotZ + (car.laneZ - car.slotZ) * ease;
        car.group.rotation.y = parkHeading + (targetHeading - parkHeading) * ease;
      } else {
        const k = (u - 0.32) / 0.68;
        const startX = car.slotX + car.dir * 1.5;
        const exitX = car.dir === 1 ? 60 : -60;
        car.group.position.x = startX + (exitX - startX) * k;
        car.group.position.z = car.laneZ;
        car.group.rotation.y = targetHeading;
      }
      if (car.phaseTimer >= dur) {
        car.phase = 'away';
        car.phaseTimer = 0;
        car.group.visible = false;
      }
    } else if (car.phase === 'away') {
      car.group.visible = false;
      car.driverGroup.visible = true;
      if (car.phaseTimer >= 11.5) {
        car.phase = 'driving_back';
        car.phaseTimer = 0;
        car.group.visible = true;
        returnedEvent = {
          owner: car.owner,
          ownerLabel: car.ownerLabel,
          reasonBack: car.reasonBack,
        };
      }
    } else if (car.phase === 'driving_back') {
      car.group.visible = true;
      car.driverGroup.visible = true;
      car.headlights.color.setHex(nightFactor > 0.35 ? 0xfef08a : 0xf8fafc);
      car.taillights.color.setHex(0xf43f5e);
      const dur = 7.2;
      const u = Math.min(1, car.phaseTimer / dur);
      const approachX = car.slotX - car.dir * 1.5;
      if (u < 0.64) {
        const k = u / 0.64;
        const enterX = car.dir === 1 ? -60 : 60;
        car.group.position.x = enterX + (approachX - enterX) * k;
        car.group.position.z = car.laneZ;
        car.group.rotation.y = targetHeading;
      } else {
        const k = (u - 0.64) / 0.36;
        const ease = k * k * (3 - 2 * k);
        car.group.position.x = approachX + (car.slotX - approachX) * ease;
        car.group.position.z = car.laneZ + (car.slotZ - car.laneZ) * ease;
        car.group.rotation.y = targetHeading + (parkHeading - targetHeading) * ease;
      }
      if (car.phaseTimer >= dur) {
        car.phase = 'unboarding';
        car.phaseTimer = 0;
        car.driverGroup.visible = false;
        car.pendingRespawn = true;
      }
    } else if (car.phase === 'unboarding') {
      car.group.visible = true;
      car.driverGroup.visible = false;
      car.group.position.set(car.slotX, -0.04, car.slotZ);
      car.group.rotation.y = parkHeading;
      const blink = Math.floor(car.phaseTimer * 7) % 2 === 0;
      car.headlights.color.setHex(blink ? 0xfef08a : 0x94a3b8);
      car.taillights.color.setHex(blink ? 0xf43f5e : 0x881337);
      if (car.pendingRespawn) {
        respawnAtDoor = [car.doorX, 11.0];
        car.pendingRespawn = false;
      }
      if (car.phaseTimer >= 0.75) {
        car.phase = 'walk_from_car';
        car.phaseTimer = 0;
        car.walkSubStep = 0;
      }
    } else if (car.phase === 'walk_from_car') {
      car.group.visible = true;
      car.driverGroup.visible = false;
      car.group.position.set(car.slotX, -0.04, car.slotZ);
      car.group.rotation.y = parkHeading;
      car.headlights.color.setHex(nightFactor > 0.35 ? 0x64748b : 0xdbeafe);
      car.taillights.color.setHex(0x881337);
      const wps: Array<[number, number]> = [
        [car.doorX, 9.4],
        [0.0, 9.4],
        [0.0, 8.05],
      ];
      const curWp = wps[Math.min(car.walkSubStep, wps.length - 1)];
      if (Math.hypot(pos.x - curWp[0], pos.z - curWp[1]) < 0.34) {
        car.walkSubStep += 1;
        if (car.walkSubStep >= wps.length) {
          car.phase = 'idle';
          car.phaseTimer = 0;
          handles.nextAutoErrandAt = Math.max(handles.nextAutoErrandAt, t + 24);
        }
      }
      if (car.phaseTimer > 16) {
        car.phase = 'idle';
        car.phaseTimer = 0;
        handles.nextAutoErrandAt = Math.max(handles.nextAutoErrandAt, t + 24);
      }
    }

    // Build clean per-frame movement & speech-bubble directive for this employee
    let mode: EmployeeErrandDirective['mode'] = 'none';
    let targetX = 0;
    let targetZ = 8.1;
    let rotY = 0;
    let bubbleText: string | null = null;

    if (car.phase === 'walk_to_door') {
      mode = 'indoor_walk';
      targetX = 0.0;
      targetZ = 8.1;
      bubbleText = car.reasonOut;
    } else if (car.phase === 'walk_to_car') {
      mode = 'outdoor_walk';
      const wps: Array<[number, number]> = [
        [0.0, 9.4],
        [car.doorX, 9.4],
        [car.doorX, 11.0],
      ];
      const wp = wps[Math.min(car.walkSubStep, wps.length - 1)];
      targetX = wp[0];
      targetZ = wp[1];
      bubbleText = car.reasonOut;
    } else if (car.phase === 'boarding') {
      mode = 'stand';
      targetX = car.doorX;
      targetZ = 11.0;
      rotY = faceCarRotY;
      bubbleText = car.reasonOut;
    } else if (car.phase === 'driving_out') {
      mode = 'in_car';
      bubbleText = car.reasonOut;
    } else if (car.phase === 'away') {
      mode = 'away';
      bubbleText = car.reasonOut;
    } else if (car.phase === 'driving_back') {
      mode = 'in_car';
      bubbleText = car.reasonBack;
    } else if (car.phase === 'unboarding') {
      mode = 'stand';
      targetX = car.doorX;
      targetZ = 11.0;
      rotY = faceCarRotY;
      bubbleText = car.reasonBack;
    } else if (car.phase === 'walk_from_car') {
      mode = 'outdoor_walk';
      const wps: Array<[number, number]> = [
        [car.doorX, 9.4],
        [0.0, 9.4],
        [0.0, 8.05],
      ];
      const wp = wps[Math.min(car.walkSubStep, wps.length - 1)];
      targetX = wp[0];
      targetZ = wp[1];
      bubbleText = car.reasonBack;
    }

    directives[car.owner] = {
      phase: car.phase,
      mode,
      targetX,
      targetZ,
      rotY,
      bubbleText,
      carPos: car.group.position.clone(),
      respawnAtDoor,
    };
  }

  return { directives, startedEvent, returnedEvent };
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

  // 3. Ambient 2-lane road traffic across the full 180m road (Employee parked cars are stepped by stepEmployeeCarsAndErrands!)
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
