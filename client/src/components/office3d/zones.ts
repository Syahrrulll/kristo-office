import * as THREE from 'three';
import type { AgentActivity, AgentProfile, Core3DAgentUsername } from '../../types';

export type ResolvedActivity = Exclude<AgentActivity, 'auto'> | 'chair_rest';

/**
 * Minimum continuous idle duration (3 minutes = 180s) before an agent in Auto mode
 * gets up from their desk chair to relax at the sofa/pantry, avoiding awkward sit/stand yo-yo.
 */
export const CHAIR_REST_GRACE_SEC = 150;

export const ACTIVITY_OPTIONS: {
  id: AgentActivity;
  label: string;
  shortLabel: string;
  desc: string;
}[] = [
  { id: 'auto', label: 'Otomatis', shortLabel: 'Auto', desc: 'Default: kerja saat ada tugas, santai lintas ruangan saat menunggu' },
  { id: 'working', label: 'Kerja di Meja', shortLabel: 'Kerja', desc: 'Duduk mengetik di depan monitor' },
  { id: 'sofa_tv', label: 'Nonton TV', shortLabel: 'TV', desc: 'Duduk santai di sofa menonton Smart TV' },
  { id: 'lying', label: 'Baring / Istirahat', shortLabel: 'Baring', desc: 'Rebahan di Futon Bed Ruang Istirahat / Sofa' },
  { id: 'gaming', label: 'Main Game', shortLabel: 'Game', desc: 'Main konsol retro di Gaming Corner' },
  { id: 'coffee', label: 'Ngopi di Pantry', shortLabel: 'Ngopi', desc: 'Seduh & seruput espresso di Coffee Bar' },
  { id: 'balcony', label: 'Santai Balkon', shortLabel: 'Balkon', desc: 'Cari angin di Balkon Taman Rooftop' },
  { id: 'meeting', label: 'Ruang Meeting', shortLabel: 'Meeting', desc: 'Diskusi strategi di Glass War Room' },
  { id: 'server', label: 'Server Lab', shortLabel: 'Server', desc: 'Cek rak server Downloader PID 14892' },
  { id: 'cat', label: 'Elus Mochi', shortLabel: 'Mochi', desc: 'Samperin & elus kucing Mochi' },
  { id: 'tease', label: 'Ganggu Partner', shortLabel: 'Ganggu', desc: 'Samperin & isengin Priz atau Zutta di mana pun mereka berada' },
  { id: 'roaming', label: 'Jalan Keliling', shortLabel: 'Keliling', desc: 'Jalan-jalan mengecek semua ruangan kantor' },
];

const IDLE_TASK_REGEX =
  /^\s*$|menunggu|standby|idle|kosong|belum ada|santai|istirahat|rehat|rest\s*phase|tidak ada tugas|waiting/i;

const CHILL_CYCLES: Record<Core3DAgentUsername, Exclude<AgentActivity, 'auto'>[]> = {
  priz: ['sofa_tv', 'balcony', 'coffee', 'lying', 'gaming', 'meeting', 'roaming'],
  zutta: ['gaming', 'coffee', 'sofa_tv', 'roaming', 'balcony', 'lying', 'meeting'],
  rpgbot: ['tease', 'working', 'gaming', 'tease', 'coffee', 'cat', 'working', 'balcony', 'roaming'],
};

/**
 * Natural short micro-breaks while actively working (~45s every ~4.5m):
 * check strategy whiteboard for references, grab espresso, lean back thinking, or get fresh air,
 * then head straight back to the desk!
 */
const WORK_MICRO_BREAKS: Record<Core3DAgentUsername, ResolvedActivity[]> = {
  priz: ['meeting', 'coffee', 'balcony', 'chair_rest'],
  zutta: ['coffee', 'meeting', 'chair_rest', 'balcony'],
  rpgbot: ['tease', 'gaming', 'coffee', 'cat'],
};
const WORK_CYCLE_SEC = 270;
const WORK_FOCUS_SEC = 225;

export function isActivelyWorkingTask(profile: AgentProfile | undefined): boolean {
  if (!profile || !profile.isConnected) return false;
  if (profile.status !== 'active') return false;
  return !IDLE_TASK_REGEX.test(profile.currentTask || '');
}

export function resolveEffectiveActivity(
  profile: AgentProfile | undefined,
  who: Core3DAgentUsername,
  timeSec = 0,
  idleElapsedSec = 0
): ResolvedActivity {
  const explicit = profile?.activity;
  if (explicit && explicit !== 'auto') return explicit;

  // Actively working on a real task: focus at desk (~83% of cycle),
  // with occasional natural 45s micro-breaks (grab coffee / check War Room references / breather)
  if (isActivelyWorkingTask(profile)) {
    if (who === 'rpgbot') {
      const cycle = CHILL_CYCLES.rpgbot;
      const slot = Math.floor(Math.max(0, timeSec) / 42) % cycle.length;
      return cycle[slot];
    }
    const offset = who === 'priz' ? 120 : 35;
    const elapsed = Math.max(0, timeSec) + offset;
    const phase = elapsed % WORK_CYCLE_SEC;
    if (phase < WORK_FOCUS_SEC) {
      return 'working';
    }
    const breakIdx = Math.floor(elapsed / WORK_CYCLE_SEC) % WORK_MICRO_BREAKS[who].length;
    return WORK_MICRO_BREAKS[who][breakIdx];
  }

  // Connected but genuinely idle/waiting: if just finished real work, rest briefly in chair first,
  // otherwise freely roam & chill across all 7 rooms!
  if (profile?.isConnected) {
    if (who !== 'rpgbot' && idleElapsedSec < CHAIR_REST_GRACE_SEC) {
      return 'chair_rest';
    }
    const cycle = CHILL_CYCLES[who];
    const slot = Math.floor(Math.max(0, timeSec) / 36) % cycle.length;
    return cycle[slot];
  }

  // Offline in Auto mode: relax peacefully in the spacious studio
  return who === 'priz' ? 'lying' : who === 'rpgbot' ? 'gaming' : 'sofa_tv';
}

export function getActivityBadgeText(activity: ResolvedActivity, isWorkingBreak = false): string {
  if (isWorkingBreak) {
    switch (activity) {
      case 'meeting':
        return 'Cari referensi di War Room';
      case 'coffee':
        return 'Rehat ngopi sebentar';
      case 'balcony':
        return 'Cari inspirasi di Balkon';
      case 'chair_rest':
        return 'Rehat mikir di kursi';
      default:
        break;
    }
  }
  switch (activity) {
    case 'working':
      return 'Kerja di meja';
    case 'chair_rest':
      return 'Rehat sebentar di kursi';
    case 'sofa_tv':
      return 'Nonton TV di Lounge';
    case 'lying':
      return 'Rebahan di Ruang Istirahat';
    case 'gaming':
      return 'Main game di Gaming Pod';
    case 'coffee':
      return 'Ngopi di Pantry';
    case 'balcony':
      return 'Santai di Balkon';
    case 'meeting':
      return 'Di Ruang Meeting';
    case 'server':
      return 'Cek Server Lab';
    case 'cat':
      return 'Elus kucing Mochi';
    case 'tease':
      return 'Isengin partner';
    case 'roaming':
      return 'Keliling kantor';
  }
}

export const ROAMING_WAYPOINTS: Record<Core3DAgentUsername, [number, number][]> = {
  priz: [
    [-0.4, 0.3],
    [-6.3, -1.4],
    [-6.6, -3.2],
    [-3.6, 0.6],
    [-7.4, 2.2],
    [0.3, 3.4],
    [6.6, 1.3],
    [7.2, 5.4],
    [6.3, -1.4],
  ],
  zutta: [
    [0.6, 0.9],
    [6.4, -1.3],
    [6.8, 1.5],
    [7.5, 5.4],
    [0.7, 3.5],
    [-7.3, 2.4],
    [-6.2, -1.4],
    [-3.4, 0.5],
  ],
  rpgbot: [
    [2.1, 4.4],
    [-1.2, 2.1],
    [6.5, 2.0],
    [7.8, 5.6],
    [-7.2, 2.8],
    [-6.4, -1.5],
    [0.2, -0.4],
  ],
};

export interface LoungeZoneHandles {
  tvCanvas: HTMLCanvasElement;
  tvTex: THREE.CanvasTexture;
  tvLight: THREE.PointLight | null;
  interactiveObjects: THREE.Object3D[];
}

export interface CoffeeBarHandles {
  espressoSteam: THREE.Mesh[];
  interactiveObjects: THREE.Object3D[];
}

export interface OfficeCatRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  eyes: THREE.Mesh[];
  tailSegments: THREE.Group[];
  paws: THREE.Group[];
  hitGroup: THREE.Group;
  bedPos: THREE.Vector3;
  waypointIndex: number;
  state: 'walk' | 'nap' | 'sit';
  stateTimer: number;
  walkPhase: number;
}

export function buildLoungeAndTvZone(scene: THREE.Scene, lowPower = false): LoungeZoneHandles {
  const interactiveObjects: THREE.Object3D[] = [];
  const sofaFabric = new THREE.MeshStandardMaterial({ color: 0x222731, roughness: 0.8 });
  const cushionFabric = new THREE.MeshStandardMaterial({ color: 0x2d3340, roughness: 0.84 });
  const pillowAmber = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78 });
  const pillowSand = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82 });
  const throwMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.86 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x151922, roughness: 0.3, metalness: 0.8 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xff453a, roughness: 0.28, metalness: 0.5 });

  // --- Ref 1 Architectural Raised Lounge Island with Vivid Neon Crimson-Coral LED Under-Glow ---
  const loungeGroup = new THREE.Group();
  loungeGroup.position.set(-9.85, 0, 3.45);
  loungeGroup.rotation.y = Math.PI / 2;
  scene.add(loungeGroup);

  // Raised concrete/slate platform wrapped in glowing crimson-coral LED perimeter strip!
  const loungeRug = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.075, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xcbd2de, roughness: 0.7 })
  );
  loungeRug.position.set(0.15, 0.038, 1.45);
  loungeRug.receiveShadow = true;
  loungeGroup.add(loungeRug);

  const loungeLedMat = new THREE.MeshBasicMaterial({ color: 0xff453a });
  const lLedN = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.032, 0.05), loungeLedMat);
  lLedN.position.set(0.15, 0.025, 1.45 - 2.31);
  loungeGroup.add(lLedN);
  const lLedS = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.032, 0.05), loungeLedMat);
  lLedS.position.set(0.15, 0.025, 1.45 + 2.31);
  loungeGroup.add(lLedS);
  const lLedW = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 4.66), loungeLedMat);
  lLedW.position.set(0.15 - 2.21, 0.025, 1.45);
  loungeGroup.add(lLedW);
  const lLedE = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 4.66), loungeLedMat);
  lLedE.position.set(0.15 + 2.21, 0.025, 1.45);
  loungeGroup.add(lLedE);

  // Wide daybed sofa (2.75m wide — super roomy for sitting side-by-side or full lying down)
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.22, 1.02), sofaFabric);
  sofaBase.position.y = 0.2;
  sofaBase.castShadow = true;
  sofaBase.receiveShadow = true;
  loungeGroup.add(sofaBase);

  for (const cx of [-0.62, 0.62]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 0.9), cushionFabric);
    cushion.position.set(cx, 0.4, 0.04);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    loungeGroup.add(cushion);
  }

  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.6, 0.22), sofaFabric);
  sofaBack.position.set(0, 0.66, -0.4);
  sofaBack.castShadow = true;
  loungeGroup.add(sofaBack);

  for (const ax of [-1.3, 1.3]) {
    const armRest = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.46, 1.02), sofaFabric);
    armRest.position.set(ax, 0.46, 0);
    armRest.castShadow = true;
    loungeGroup.add(armRest);
  }

  // Warm knitted terracotta throw blanket draped over armrest
  const blanketTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.72), throwMat);
  blanketTop.position.set(1.3, 0.71, 0.06);
  loungeGroup.add(blanketTop);
  const blanketSide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.68), throwMat);
  blanketSide.position.set(1.41, 0.5, 0.06);
  loungeGroup.add(blanketSide);

  // Warm terracotta & sand-cream pillows
  const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.14), pillowAmber);
  pillow1.position.set(-0.95, 0.59, -0.19);
  pillow1.rotation.z = 0.22;
  pillow1.rotation.x = -0.18;
  loungeGroup.add(pillow1);

  const pillow2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.13), pillowSand);
  pillow2.position.set(0.95, 0.57, -0.19);
  pillow2.rotation.z = -0.2;
  pillow2.rotation.x = -0.15;
  loungeGroup.add(pillow2);

  // Frosted White Architectural Coffee Table + TV Remote (Ref 1 Exact Style!)
  const coffeeTable = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.05, 0.72),
    lowPower
      ? new THREE.MeshStandardMaterial({
          color: 0xf1f5f9,
          roughness: 0.16,
          transparent: true,
          opacity: 0.9,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xf1f5f9,
          roughness: 0.06,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.88,
        })
  );
  coffeeTable.position.set(0, 0.38, 1.28);
  loungeGroup.add(coffeeTable);

  const coffeeBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.48), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }));
  coffeeBase.position.set(0, 0.19, 1.28);
  loungeGroup.add(coffeeBase);

  const tableRemote = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.18), darkMetal);
  tableRemote.position.set(-0.26, 0.395, 1.25);
  tableRemote.rotation.y = 0.28;
  loungeGroup.add(tableRemote);

  // Plush Round Ottoman / Pouf for second agent when one is lying across the sofa
  const ottoman = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.4, 24), cushionFabric);
  ottoman.position.set(-8.1, 0.2, 5.45);
  ottoman.castShadow = true;
  ottoman.receiveShadow = true;
  scene.add(ottoman);
  const ottomanTrim = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.014, 8, 24), brassMat);
  ottomanTrim.rotation.x = Math.PI / 2;
  ottomanTrim.position.set(-8.1, 0.04, 5.45);
  scene.add(ottomanTrim);

  // Warm Architectural Floor Arc Lamp beside Sofa
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-10.15, 0, 5.45);
  scene.add(lampGroup);

  const lampFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 18), darkMetal);
  lampFoot.position.y = 0.02;
  lampGroup.add(lampFoot);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.95, 10), brassMat);
  lampPole.position.y = 0.98;
  lampGroup.add(lampPole);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.25, 0.26, 18, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x332c26,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.6,
      side: THREE.DoubleSide,
    })
  );
  lampShade.position.set(0.18, 1.9, -0.2);
  lampGroup.add(lampShade);

  // Emissive shade provides cozy glow without extra mobile PointLight

  // --- 65" Floating Smart OLED TV & Walnut Media Console ---
  const tvCanvas = document.createElement('canvas');
  tvCanvas.width = 512;
  tvCanvas.height = 288;
  const tvTex = new THREE.CanvasTexture(tvCanvas);
  tvTex.colorSpace = THREE.SRGBColorSpace;

  const tvGroup = new THREE.Group();
  tvGroup.position.set(-6.35, 0, 4.1);
  tvGroup.rotation.y = -Math.PI * 0.42;
  tvGroup.userData.prop = 'cycle_tv';
  scene.add(tvGroup);
  interactiveObjects.push(tvGroup);

  const consoleBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 0.36, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x26211e, roughness: 0.42, metalness: 0.2 })
  );
  consoleBox.position.y = 0.18;
  consoleBox.castShadow = true;
  consoleBox.receiveShadow = true;
  tvGroup.add(consoleBox);

  const consoleLed = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.016, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  consoleLed.position.set(0, 0.365, 0.22);
  tvGroup.add(consoleLed);

  const tvStand = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.08), darkMetal);
  tvStand.position.set(0, 0.5, 0);
  tvGroup.add(tvStand);

  const tvBody = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.02, 0.048), darkMetal);
  tvBody.position.set(0, 1.1, 0);
  tvBody.castShadow = true;
  tvGroup.add(tvBody);

  const tvEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.84, 1.04, 0.052)),
    new THREE.LineBasicMaterial({ color: 0xd4a359, transparent: true, opacity: 0.52 })
  );
  tvEdge.position.set(0, 1.1, 0);
  tvGroup.add(tvEdge);

  const tvScreenMat = new THREE.MeshStandardMaterial({
    map: tvTex,
    emissive: 0xffffff,
    emissiveMap: tvTex,
    emissiveIntensity: 0.95,
    roughness: 0.12,
  });
  const tvScreenFront = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.94), tvScreenMat);
  tvScreenFront.position.set(0, 1.1, 0.028);
  tvGroup.add(tvScreenFront);

  const tvBackGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.66, 0.88),
    new THREE.MeshBasicMaterial({ map: tvTex, transparent: true, opacity: 0.36 })
  );
  tvBackGlow.rotation.y = Math.PI;
  tvBackGlow.position.set(0, 1.1, -0.028);
  tvGroup.add(tvBackGlow);

  const tvLight = lowPower ? null : new THREE.PointLight(0xfbbf24, 1.2, 5.2);
  if (tvLight) {
    tvLight.position.set(-7.2, 1.2, 3.9);
    scene.add(tvLight);
  }

  return { tvCanvas, tvTex, tvLight, interactiveObjects };
}

export function buildCoffeeBarZone(scene: THREE.Scene, lowPower = false): CoffeeBarHandles {
  const espressoSteam: THREE.Mesh[] = [];
  const interactiveObjects: THREE.Object3D[] = [];
  const barGroup = new THREE.Group();
  barGroup.position.set(10.05, 0, 2.15);
  barGroup.rotation.y = -Math.PI / 2;
  barGroup.userData.prop = 'brew_coffee';
  scene.add(barGroup);
  interactiveObjects.push(barGroup);

  const walnutMat = new THREE.MeshStandardMaterial({ color: 0xc2935b, roughness: 0.44, metalness: 0.06 });
  const counterTopMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.2, metalness: 0.1 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.85 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.3, metalness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.3, metalness: 0.8 });

  // Bar Counter Cabinet
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.9, 0.74), walnutMat);
  cabinet.position.set(0, 0.45, 0);
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  barGroup.add(cabinet);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.055, 0.82), counterTopMat);
  counterTop.position.set(0, 0.925, 0);
  counterTop.castShadow = true;
  barGroup.add(counterTop);

  const barLed = new THREE.Mesh(
    new THREE.BoxGeometry(2.38, 0.018, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  barLed.position.set(0, 0.88, 0.385);
  barGroup.add(barLed);

  // Pro Stainless Espresso Machine
  const espBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.36), steelMat);
  espBody.position.set(-0.52, 1.14, -0.06);
  espBody.castShadow = true;
  barGroup.add(espBody);

  const espBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.4), darkMetal);
  espBase.position.set(-0.52, 0.975, -0.04);
  barGroup.add(espBase);

  const espLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.024, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );
  espLed.position.set(-0.52, 1.28, 0.125);
  barGroup.add(espLed);

  const barMug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.044, 0.098, 14),
    new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.25 })
  );
  barMug.position.set(-0.52, 1.04, 0.09);
  barGroup.add(barMug);

  for (let s = 0; s < 3; s++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.28 })
    );
    puff.position.set(-0.52, 1.12 + s * 0.07, 0.09);
    barGroup.add(puff);
    espressoSteam.push(puff);
  }

  // Stacked Ceramic Mugs on counter
  for (let m = 0; m < 3; m++) {
    const mCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.042, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: m === 1 ? 0xd97706 : 0xe7e5e4, roughness: 0.3 })
    );
    mCup.position.set(0.1 + m * 0.13, 0.995, 0.06);
    barGroup.add(mCup);
  }

  // Glass-Door Mini Beverage Fridge
  const fridgeBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.66, 0.48), darkMetal);
  fridgeBody.position.set(0.8, 1.28, -0.08);
  fridgeBody.castShadow = true;
  barGroup.add(fridgeBody);

  const fridgeGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.56),
    lowPower
      ? new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.2,
          transparent: true,
          opacity: 0.44,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x1e293b,
          roughness: 0.08,
          transparent: true,
          opacity: 0.44,
          clearcoat: 1.0,
        })
  );
  fridgeGlass.position.set(0.8, 1.28, 0.165);
  barGroup.add(fridgeGlass);

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.034, 0.115, 10),
        new THREE.MeshBasicMaterial({ color: (row + col) % 2 === 0 ? 0x67e8f9 : 0xfbbf24 })
      );
      can.position.set(0.66 + col * 0.14, 1.11 + row * 0.25, 0.02);
      barGroup.add(can);
    }
  }

  // Cozy Café Bistro Table + 2 Stools in the spacious Pantry Lounge!
  const bistroGroup = new THREE.Group();
  bistroGroup.position.set(7.2, 0, 2.25);
  scene.add(bistroGroup);

  const bistroTop = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.045, 24), walnutMat);
  bistroTop.position.y = 0.76;
  bistroTop.castShadow = true;
  bistroGroup.add(bistroTop);
  const bistroLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.74, 12), darkMetal);
  bistroLeg.position.y = 0.37;
  bistroGroup.add(bistroLeg);
  const bistroBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.03, 18), brassMat);
  bistroBase.position.y = 0.015;
  bistroGroup.add(bistroBase);

  for (const sx of [-0.72, 0.72]) {
    const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.06, 16), walnutMat);
    stoolTop.position.set(sx, 0.54, 0.08);
    bistroGroup.add(stoolTop);
    const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.52, 10), darkMetal);
    stoolLeg.position.set(sx, 0.26, 0.08);
    bistroGroup.add(stoolLeg);
  }

  // (Counter bar LED strip & hemisphere fill keep Coffee Bar warm without extra PointLight)

  // Lush indoor plant next to Coffee Bar
  const plant2 = new THREE.Group();
  plant2.position.set(10.45, 0, 0.35);
  scene.add(plant2);
  const pot2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.24, 0.48, 18),
    new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.48 })
  );
  pot2.position.y = 0.24;
  pot2.castShadow = true;
  plant2.add(pot2);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x267c59, roughness: 0.52 });
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.68, 7), leafMat);
    leaf.position.set(Math.cos(ang) * 0.15, 0.72, Math.sin(ang) * 0.15);
    leaf.rotation.z = -Math.cos(ang) * 0.45;
    leaf.rotation.x = Math.sin(ang) * 0.45;
    plant2.add(leaf);
  }

  return { espressoSteam, interactiveObjects };
}

/**
 * Adorable Articulated 3D Office Cat ("Mochi") + Cozy Cat Bed & Mini Scratching Post!
 */
export function buildOfficeCat(scene: THREE.Scene): OfficeCatRig {
  const bedPos = new THREE.Vector3(-1.85, 0, 1.45);

  // Cozy round fleece cat bed + mini scratching post
  const bedGroup = new THREE.Group();
  bedGroup.position.copy(bedPos);
  scene.add(bedGroup);

  const bedOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.09, 12, 24),
    new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 })
  );
  bedOuter.rotation.x = Math.PI / 2;
  bedOuter.position.y = 0.09;
  bedOuter.castShadow = true;
  bedGroup.add(bedOuter);

  const bedInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.07, 20),
    new THREE.MeshStandardMaterial({ color: 0xe7dfd3, roughness: 0.95 })
  );
  bedInner.position.y = 0.04;
  bedGroup.add(bedInner);

  // Mini scratching post right beside cat bed
  const postBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.22, 0.04, 16),
    new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.7 })
  );
  postBase.position.set(0.55, 0.02, -0.22);
  bedGroup.add(postBase);

  const postRope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.46, 12),
    new THREE.MeshStandardMaterial({ color: 0xc2a378, roughness: 0.95 })
  );
  postRope.position.set(0.55, 0.26, -0.22);
  bedGroup.add(postRope);

  const postTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.04, 14),
    new THREE.MeshStandardMaterial({ color: 0xe7dfd3, roughness: 0.9 })
  );
  postTop.position.set(0.55, 0.5, -0.22);
  bedGroup.add(postTop);

  // --- Articulated 3D Ginger-Cream Office Cat ("Mochi") ---
  const root = new THREE.Group();
  root.position.set(bedPos.x, 0, bedPos.z);
  root.userData.cat = 'mochi';
  scene.add(root);

  const hitGroup = new THREE.Group();
  hitGroup.userData.cat = 'mochi';
  root.add(hitGroup);

  const gingerMat = new THREE.MeshStandardMaterial({ color: 0xe69f5c, roughness: 0.72 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfaf3e8, roughness: 0.76 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf4a7b9, roughness: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.1 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.45 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.2;
  hitGroup.add(bodyGroup);

  // Plump rounded cat torso + soft cream belly
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.24, 8, 14), gingerMat);
  torso.rotation.x = Math.PI / 2;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), creamMat);
  belly.scale.set(0.95, 0.75, 1.35);
  belly.position.set(0, -0.04, 0.02);
  bodyGroup.add(belly);

  // Emerald collar + tiny golden bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.014, 8, 16), collarMat);
  collar.position.set(0, 0.045, 0.155);
  collar.rotation.x = 0.42;
  bodyGroup.add(collar);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), bellMat);
  bell.position.set(0, -0.015, 0.215);
  bodyGroup.add(bell);

  // Cute articulated Head + Pointy Ears + Blinking Eyes + Pink Nose
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.125, 0.19);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), gingerMat);
  head.scale.set(1.06, 0.94, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 12), creamMat);
  muzzle.scale.set(1.15, 0.78, 0.8);
  muzzle.position.set(0, -0.026, 0.082);
  headGroup.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), pinkMat);
  nose.position.set(0, -0.012, 0.125);
  headGroup.add(nose);

  const eyes: THREE.Mesh[] = [];
  for (const ex of [-0.044, 0.044]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 10), eyeMat);
    eye.position.set(ex, 0.018, 0.096);
    headGroup.add(eye);
    eyes.push(eye);

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.09, 4), gingerMat);
    ear.position.set(ex * 1.45, 0.1, -0.01);
    ear.rotation.z = ex > 0 ? -0.22 : 0.22;
    ear.rotation.y = Math.PI / 4;
    headGroup.add(ear);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 4), pinkMat);
    innerEar.position.set(ex * 1.45, 0.095, 0.008);
    innerEar.rotation.z = ex > 0 ? -0.22 : 0.22;
    innerEar.rotation.y = Math.PI / 4;
    headGroup.add(innerEar);
  }

  // 4 Articulated Paws (cream socks!)
  const pawCoords: [number, number, number][] = [
    [-0.068, -0.06, 0.12],
    [0.068, -0.06, 0.12],
    [-0.068, -0.06, -0.12],
    [0.068, -0.06, -0.12],
  ];
  const paws: THREE.Group[] = [];
  for (const [px, py, pz] of pawCoords) {
    const pawGroup = new THREE.Group();
    pawGroup.position.set(px, py, pz);
    bodyGroup.add(pawGroup);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.13, 8), gingerMat);
    leg.position.y = -0.055;
    pawGroup.add(leg);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), creamMat);
    foot.position.set(0, -0.12, 0.012);
    pawGroup.add(foot);
    paws.push(pawGroup);
  }

  // 3-Segment Articulated Swishing Tail
  const tailSegments: THREE.Group[] = [];
  let parentTail: THREE.Object3D = bodyGroup;
  for (let s = 0; s < 3; s++) {
    const seg = new THREE.Group();
    if (s === 0) seg.position.set(0, 0.04, -0.18);
    else seg.position.set(0, 0.11, -0.02);
    parentTail.add(seg);

    const cyl = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.021 - s * 0.003, 0.09, 6, 8),
      s === 2 ? creamMat : gingerMat
    );
    cyl.position.y = 0.055;
    seg.add(cyl);
    tailSegments.push(seg);
    parentTail = seg;
  }

  return {
    root,
    bodyGroup,
    headGroup,
    eyes,
    tailSegments,
    paws,
    hitGroup,
    bedPos,
    waypointIndex: 0,
    state: 'walk',
    stateTimer: 0,
    walkPhase: 0,
  };
}

export const CAT_WAYPOINTS: [number, number][] = [
  [-1.85, 1.45], // Cat Bed
  [-2.4, -1.2],  // Near Priz's desk
  [0.0, -1.8],   // Main Workspace center
  [2.4, -1.2],   // Near Zutta's desk
  [-6.4, -1.6],  // Meeting Room doorway
  [-7.5, 2.6],   // Cinema Sofa Lounge
  [0.2, 3.6],    // Nap & Gaming Pod
  [6.7, 1.7],    // Pantry Café Bar
  [7.3, 5.4],    // Zen Balcony Terrace
];
