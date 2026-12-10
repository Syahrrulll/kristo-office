import * as THREE from 'three';

export type DayCycleMode = 'cycle' | 'wita' | 'day' | 'sunset' | 'night';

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

export interface TycoonExteriorHandles {
  root: THREE.Group;
  parkedCars: ParkedCarRig[];
  trafficCars: TrafficCarRig[];
  streetBulbMats: THREE.MeshBasicMaterial[];
  streetLights: THREE.PointLight[];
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

  // Stylized chunky tycoon car body (facing +X in local space)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.56, 1.32), bodyMat);
  chassis.position.y = 0.48;
  chassis.castShadow = !lowPower;
  group.add(chassis);

  // Subtle dark toon outline shell on chassis
  if (!lowPower) {
    const chassisOutline = new THREE.Mesh(new THREE.BoxGeometry(2.63, 0.62, 1.4), outlineMat);
    chassisOutline.position.y = 0.48;
    group.add(chassisOutline);
  }

  // Cute rounded-feel cabin roof
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.46, 1.12), cabinMat);
  cabin.position.set(-0.12, 0.94, 0);
  cabin.castShadow = !lowPower;
  group.add(cabin);

  // Dark wrap-around windshield & side windows
  const frontWind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.98), glassMat);
  frontWind.position.set(0.57, 0.93, 0);
  group.add(frontWind);
  const backWind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.96), glassMat);
  backWind.position.set(-0.81, 0.93, 0);
  group.add(backWind);
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.32, 1.15), glassMat);
  sideWin.position.set(-0.12, 0.93, 0);
  group.add(sideWin);

  // 4 chunky wheels with bright hubcaps
  for (const wx of [-0.78, 0.78]) {
    for (const wz of [-0.66, 0.66]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.24, wz);
      group.add(wheel);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.175, 10), hubMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.24, wz);
      group.add(hub);
    }
  }

  // Headlights (+X) and Taillights (-X)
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

function addTycoonTree(parent: THREE.Group, x: number, z: number, scale: number, lowPower: boolean) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x785032, roughness: 0.85 });
  const leafA = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 });
  const leafB = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.5 });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x14261c, side: THREE.BackSide });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.2, 8), trunkMat);
  trunk.position.y = 0.6;
  trunk.castShadow = !lowPower;
  tree.add(trunk);

  const crown1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.76, 1), leafA);
  crown1.position.y = 1.55;
  crown1.scale.set(1.05, 0.92, 1.05);
  crown1.castShadow = !lowPower;
  tree.add(crown1);

  const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), leafB);
  crown2.position.set(0.24, 2.08, 0.12);
  tree.add(crown2);

  if (!lowPower) {
    const outline = new THREE.Mesh(new THREE.IcosahedronGeometry(0.81, 1), outlineMat);
    outline.position.y = 1.55;
    outline.scale.set(1.05, 0.92, 1.05);
    tree.add(outline);
  }

  parent.add(tree);
}

/**
 * Builds the Tycoon-style Parking Lot, 2-Lane Road with animated arriving/departing cars,
 * street lamps that respond to day/night cycle, stylized trees, and a glowing Follow Selection Ring.
 */
export function buildTycoonExterior(scene: THREE.Scene, lowPower: boolean): TycoonExteriorHandles {
  const root = new THREE.Group();
  root.name = 'TycoonParkingAndRoad';

  const parkingMat = new THREE.MeshStandardMaterial({ color: 0x333947, roughness: 0.86, metalness: 0.06 });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x222733, roughness: 0.9, metalness: 0.05 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72 });
  const whitePaint = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const yellowPaint = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 });

  // 1. Parking Lot Apron directly in front of the office (Z: +9.2 .. +13.4, width 40m)
  const parkingApron = new THREE.Mesh(new THREE.BoxGeometry(40.0, 0.16, 4.4), parkingMat);
  parkingApron.position.set(0, -0.14, 11.3);
  parkingApron.receiveShadow = true;
  root.add(parkingApron);

  // Front pedestrian curb between office entrance and parking
  const curbNorth = new THREE.Mesh(new THREE.BoxGeometry(40.0, 0.12, 0.45), curbMat);
  curbNorth.position.set(0, -0.06, 9.25);
  root.add(curbNorth);

  // Parking bay white stripe markings (6 generous bays across left & right of main entrance)
  const bayXs = [-13.5, -10.5, -7.5, -4.5, 6.5, 9.5, 12.5, 15.5];
  for (const bx of bayXs) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.015, 2.7), whitePaint);
    line.position.set(bx, -0.05, 11.1);
    root.add(line);
  }

  // Entrance crosswalk stripes at center (X: -2.2 .. +2.2)
  for (let cx = -1.8; cx <= 1.8; cx += 0.72) {
    const zebra = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.015, 1.5), whitePaint);
    zebra.position.set(cx, -0.05, 12.6);
    root.add(zebra);
  }

  // 2. Two-Lane Road (Z: +13.5 .. +18.7, width 56m)
  const road = new THREE.Mesh(new THREE.BoxGeometry(56.0, 0.14, 5.2), roadMat);
  road.position.set(0, -0.17, 16.1);
  road.receiveShadow = true;
  root.add(road);

  // Road edges & center dashed yellow divider
  const roadEdgeN = new THREE.Mesh(new THREE.BoxGeometry(56.0, 0.02, 0.12), whitePaint);
  roadEdgeN.position.set(0, -0.09, 13.6);
  root.add(roadEdgeN);
  const roadEdgeS = new THREE.Mesh(new THREE.BoxGeometry(56.0, 0.02, 0.12), whitePaint);
  roadEdgeS.position.set(0, -0.09, 18.6);
  root.add(roadEdgeS);

  for (let rx = -25.5; rx <= 25.5; rx += 3.4) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.02, 0.14), yellowPaint);
    dash.position.set(rx, -0.09, 16.1);
    root.add(dash);
  }

  // 3. Stylized Trees flanking parking & roadside
  for (const [tx, tz, sc] of [
    [-18.2, 10.6, 1.15],
    [-16.2, 12.2, 0.92],
    [17.6, 10.6, 1.12],
    [19.2, 12.4, 0.95],
    [-21.0, 19.6, 1.05],
    [21.0, 19.6, 1.05],
  ] as const) {
    addTycoonTree(root, tx, tz, sc, lowPower);
  }

  // 4. Street Lamps (automatically brighten at Sunset/Night and dim in Day!)
  const streetBulbMats: THREE.MeshBasicMaterial[] = [];
  const streetLights: THREE.PointLight[] = [];
  const lampXs = [-16.0, -7.2, 4.2, 15.6];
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

    if (!lowPower && idx % 2 === 0) {
      const pt = new THREE.PointLight(0xfde68a, 1.2, 13, 1.5);
      pt.position.set(0, 2.8, 0.6);
      lamp.add(pt);
      streetLights.push(pt);
    }
    root.add(lamp);
  });

  // 5. Three Animated Parking-Lot Cars (physically back out, turn onto 2-lane road, drive away, and return!)
  const parkedCarSpecs: Array<{ slotX: number; color: number; dir: 1 | -1; offset: number; duration: number }> = [
    { slotX: -12.0, color: 0xf43f5e, dir: 1, offset: 4, duration: 34 },  // Coral Red
    { slotX: -6.0, color: 0x38bdf8, dir: -1, offset: 16, duration: 38 }, // Sky Blue
    { slotX: 11.0, color: 0xf59e0b, dir: 1, offset: 26, duration: 42 },  // Mustard Gold
  ];
  const parkedCars: ParkedCarRig[] = parkedCarSpecs.map((spec) => {
    const built = buildStylizedCar(spec.color, lowPower);
    const slotZ = 11.1;
    built.group.position.set(spec.slotX, -0.04, slotZ);
    built.group.rotation.y = Math.PI / 2; // Parked nose-in facing office (-Z)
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

  // 6. Two Ambient Traffic Cars cruising smoothly along the 2-lane road
  const trafficSpecs: Array<{ x: number; laneZ: number; dir: 1 | -1; speed: number; color: number }> = [
    { x: -18, laneZ: 17.3, dir: 1, speed: 5.4, color: 0x10b981 }, // Mint green going East
    { x: 16, laneZ: 14.8, dir: -1, speed: 4.8, color: 0xa855f7 }, // Lavender going West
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

  // 7. Glowing Active Follow-Camera Selection Ring (placed under followed character!)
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
    parkedCars,
    trafficCars,
    streetBulbMats,
    streetLights,
    selectionRing,
  };
}

/**
 * Animates departing/arriving parking lot cars, passing road traffic, and follow-ring pulse.
 */
export function animateTycoonExterior(
  handles: TycoonExteriorHandles,
  t: number,
  dt: number,
  nightFactor: number
) {
  // 1. Update street lamps & car headlights/taillights based on nightFactor (0 = bright day, 1 = night)
  const lampGlow = 0.35 + nightFactor * 0.65;
  for (const mat of handles.streetBulbMats) {
    mat.color.setRGB(1.0 * lampGlow, 0.94 * lampGlow, 0.72 * lampGlow);
  }
  for (const pt of handles.streetLights) {
    pt.intensity = nightFactor * 2.2;
  }

  // 2. Animate 3 parked cars (parked -> reverse out & turn onto road -> drive off -> return & park!)
  for (const car of handles.parkedCars) {
    car.headlights.color.setHex(nightFactor > 0.35 ? 0xfef08a : 0xe2e8f0);
    const phase = ((t + car.cycleOffset) % car.cycleDuration) / car.cycleDuration;
    const targetHeading = car.dir === 1 ? 0 : Math.PI;
    const parkHeading = Math.PI / 2; // nose pointing -Z toward office

    if (phase < 0.52) {
      // Parked neatly in bay
      car.group.visible = true;
      car.group.position.set(car.slotX, -0.04, car.slotZ);
      car.group.rotation.y = parkHeading;
    } else if (phase < 0.62) {
      // Backing out of bay and turning smoothly onto 2-lane road!
      const u = (phase - 0.52) / 0.1;
      const ease = u * u * (3 - 2 * u);
      car.group.visible = true;
      car.group.position.x = car.slotX + car.dir * ease * 1.4;
      car.group.position.z = car.slotZ + (car.laneZ - car.slotZ) * ease;
      car.group.rotation.y = parkHeading + (targetHeading - parkHeading) * ease;
    } else if (phase < 0.76) {
      // Driving away down the 2-lane road
      const u = (phase - 0.62) / 0.14;
      car.group.visible = true;
      const startX = car.slotX + car.dir * 1.4;
      const exitX = car.dir === 1 ? 27.5 : -27.5;
      car.group.position.x = startX + (exitX - startX) * u;
      car.group.position.z = car.laneZ;
      car.group.rotation.y = targetHeading;
    } else if (phase < 0.84) {
      // Off-screen errand ("Pulang / Keluar sebentar")
      car.group.visible = false;
    } else if (phase < 0.93) {
      // Returning from opposite side of the road!
      const u = (phase - 0.84) / 0.09;
      car.group.visible = true;
      const enterX = car.dir === 1 ? -27.5 : 27.5;
      const approachX = car.slotX - car.dir * 1.5;
      car.group.position.x = enterX + (approachX - enterX) * u;
      car.group.position.z = car.laneZ;
      car.group.rotation.y = targetHeading;
    } else {
      // Turning cleanly back into parking bay!
      const u = (phase - 0.93) / 0.07;
      const ease = u * u * (3 - 2 * u);
      car.group.visible = true;
      const approachX = car.slotX - car.dir * 1.5;
      car.group.position.x = approachX + (car.slotX - approachX) * ease;
      car.group.position.z = car.laneZ + (car.slotZ - car.laneZ) * ease;
      car.group.rotation.y = targetHeading + (parkHeading - targetHeading) * ease;
    }
  }

  // 3. Animate ambient 2-lane road traffic
  for (const tc of handles.trafficCars) {
    tc.headlights.color.setHex(nightFactor > 0.35 ? 0xfef08a : 0xf1f5f9);
    tc.x += tc.dir * tc.speed * dt;
    if (tc.dir === 1 && tc.x > 28) tc.x = -28;
    if (tc.dir === -1 && tc.x < -28) tc.x = 28;
    tc.group.position.x = tc.x;
    tc.group.position.z = tc.laneZ;
  }

  // 4. Pulse the active follow-camera selection ring
  if (handles.selectionRing.visible) {
    const pulse = 1.0 + Math.sin(t * 4.5) * 0.08;
    handles.selectionRing.scale.set(pulse, 1, pulse);
    handles.selectionRing.rotation.y = t * 1.2;
  }
}

const SKY_NIGHT = new THREE.Color(0x060a16);
const SKY_MORNING = new THREE.Color(0x8ec5fc);
const SKY_DAY = new THREE.Color(0xbdd9f2);
const SKY_SUNSET = new THREE.Color(0xc96b4b);

const SUN_NIGHT = new THREE.Color(0x8ab4f8);
const SUN_DAY = new THREE.Color(0xfffcf2);
const SUN_SUNSET = new THREE.Color(0xff9b54);

const HEMI_SKY_NIGHT = new THREE.Color(0x94a3b8);
const HEMI_SKY_DAY = new THREE.Color(0xf0f9ff);
const HEMI_GND_NIGHT = new THREE.Color(0x181c28);
const HEMI_GND_DAY = new THREE.Color(0x475569);

const tmpSky = new THREE.Color();
const tmpSun = new THREE.Color();
const tmpHemiSky = new THREE.Color();
const tmpHemiGnd = new THREE.Color();

/**
 * Smooth Day / Sunset / Night Cycle controller:
 * - 'cycle': continuous 2-minute virtual day (06:00 -> 24:00 -> 06:00)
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
): DayCycleReadout {
  let hour = 13.0;
  if (mode === 'day') {
    hour = 13.0;
  } else if (mode === 'sunset') {
    hour = 17.6;
  } else if (mode === 'night') {
    hour = 21.5;
  } else if (mode === 'wita') {
    const d = new Date();
    hour = d.getHours() + d.getMinutes() / 60;
  } else {
    // 'cycle': start at bright 11:30 Tycoon Day so user immediately sees crisp daylight, then smoothly cycle!
    hour = (11.5 + (elapsedSec / 120) * 24) % 24;
  }

  // Compute daylight & sunset blend weights
  let nightFactor = 0;
  let phase: DayCycleReadout['phase'] = 'Siang';

  if (hour >= 6 && hour < 9.5) {
    // Morning transition (night -> morning -> day)
    const u = (hour - 6) / 3.5;
    nightFactor = Math.max(0, 1 - u * 1.4);
    tmpSky.copy(SKY_NIGHT).lerp(SKY_MORNING, Math.min(1, u * 1.3));
    if (u > 0.65) tmpSky.lerp(SKY_DAY, (u - 0.65) / 0.35);
    tmpSun.copy(SUN_SUNSET).lerp(SUN_DAY, u);
    phase = 'Pagi';
  } else if (hour >= 9.5 && hour < 16.2) {
    // Bright Tycoon Daytime!
    nightFactor = 0;
    tmpSky.copy(SKY_DAY);
    tmpSun.copy(SUN_DAY);
    phase = 'Siang';
  } else if (hour >= 16.2 && hour < 19.2) {
    // Golden Hour Sunset -> Dusk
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
    // Crisp Night Neon
    nightFactor = 1;
    tmpSky.copy(SKY_NIGHT);
    tmpSun.copy(SUN_NIGHT);
    phase = 'Malam';
  }

  scene.background = tmpSky;
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.copy(tmpSky);
    scene.fog.density = 0.0022 + nightFactor * 0.0026;
  }

  // Sun arc movement across sky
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
  hemiLight.intensity = (isMobileGpu ? 2.15 : 1.72) - nightFactor * 0.42;

  frontFill.intensity = (isMobileGpu ? 1.25 : 0.95) - nightFactor * 0.25;
  renderer.toneMappingExposure = (isMobileGpu ? 1.22 : 1.15) + nightFactor * 0.14;

  const hh = String(Math.floor(hour) % 24).padStart(2, '0');
  const mm = String(Math.floor((hour % 1) * 60)).padStart(2, '0');
  return { phase, timeText: `${hh}:${mm}`, nightFactor };
}
