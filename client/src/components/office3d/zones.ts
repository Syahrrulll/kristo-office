import * as THREE from 'three';
import type { AgentActivity, AgentProfile, AgentUsername } from '../../types';

export type ResolvedActivity = Exclude<AgentActivity, 'auto'>;

export const ACTIVITY_OPTIONS: {
  id: AgentActivity;
  label: string;
  shortLabel: string;
  desc: string;
}[] = [
  { id: 'auto', label: 'Otomatis', shortLabel: 'Auto', desc: 'Kerja saat aktif, nyantai saat senggang' },
  { id: 'working', label: 'Kerja di Meja', shortLabel: 'Kerja', desc: 'Duduk mengetik di depan monitor' },
  { id: 'sofa_tv', label: 'Nonton TV', shortLabel: 'TV', desc: 'Duduk santai di sofa menonton Smart TV' },
  { id: 'lying', label: 'Baring / Rebahan', shortLabel: 'Baring', desc: 'Rebahan santai di sofa lounge' },
  { id: 'coffee', label: 'Ngopi di Pantry', shortLabel: 'Ngopi', desc: 'Seduh & seruput espresso di Coffee Bar' },
  { id: 'roaming', label: 'Jalan Keliling', shortLabel: 'Keliling', desc: 'Jalan-jalan mengecek ruangan kantor' },
];

const IDLE_TASK_REGEX =
  /^\s*$|menunggu|standby|idle|kosong|belum ada|santai|istirahat|rehat|tidak ada tugas|waiting/i;

const CHILL_CYCLES: Record<AgentUsername, ResolvedActivity[]> = {
  priz: ['sofa_tv', 'coffee', 'roaming', 'lying'],
  zutta: ['sofa_tv', 'lying', 'coffee', 'roaming'],
};

export function isActivelyWorkingTask(profile: AgentProfile | undefined): boolean {
  if (!profile || !profile.isConnected) return false;
  if (profile.status !== 'active') return false;
  return !IDLE_TASK_REGEX.test(profile.currentTask || '');
}

export function resolveEffectiveActivity(
  profile: AgentProfile | undefined,
  who: AgentUsername,
  timeSec = 0
): ResolvedActivity {
  const explicit = profile?.activity;
  if (explicit && explicit !== 'auto') return explicit;

  // Only sit & type at desk when connected AND actively working on a real non-idle task!
  if (isActivelyWorkingTask(profile)) return 'working';

  // When connected but waiting / idle ("Menunggu tugas berikutnya"), autonomously chill around the office!
  if (profile?.isConnected) {
    const cycle = CHILL_CYCLES[who];
    const slot = Math.floor(Math.max(0, timeSec) / 28) % cycle.length;
    return cycle[slot];
  }

  // When offline in auto mode, relax quietly in the lounge
  return who === 'priz' ? 'lying' : 'sofa_tv';
}

export function getActivityBadgeText(activity: ResolvedActivity): string {
  switch (activity) {
    case 'working':
      return 'Kerja di meja';
    case 'sofa_tv':
      return 'Nonton TV di sofa';
    case 'lying':
      return 'Baring santai';
    case 'coffee':
      return 'Ngopi di pantry';
    case 'roaming':
      return 'Keliling kantor';
  }
}

export const ROAMING_WAYPOINTS: Record<AgentUsername, [number, number][]> = {
  priz: [
    [-0.4, 0.25],
    [-4.1, -1.6],
    [0.2, -2.35],
    [3.35, -1.55],
    [3.1, 1.35],
    [-1.4, 1.1],
  ],
  zutta: [
    [0.5, 0.65],
    [3.4, 1.5],
    [3.4, -1.75],
    [0.0, -2.2],
    [-3.6, -1.4],
    [-1.6, 1.4],
  ],
};

export interface LoungeZoneHandles {
  tvCanvas: HTMLCanvasElement;
  tvTex: THREE.CanvasTexture;
  tvLight: THREE.PointLight;
}

export interface CoffeeBarHandles {
  espressoSteam: THREE.Mesh[];
}

export function buildLoungeAndTvZone(scene: THREE.Scene): LoungeZoneHandles {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x292938, roughness: 0.35, metalness: 0.78 });
  const sofaFabric = new THREE.MeshStandardMaterial({ color: 0x262436, roughness: 0.84 });
  const cushionFabric = new THREE.MeshStandardMaterial({ color: 0x2d2a40, roughness: 0.86 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.76 });
  const throwMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.88 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x181822, roughness: 0.3, metalness: 0.82 });

  // --- Cozy Wide Daybed Lounge Sofa (Front-Left, facing +X toward Smart TV) ---
  const loungeGroup = new THREE.Group();
  loungeGroup.position.set(-4.72, 0, 1.55);
  loungeGroup.rotation.y = Math.PI / 2;
  scene.add(loungeGroup);

  // Soft lounge rug beneath sofa & TV area
  const loungeRug = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.016, 3.25),
    new THREE.MeshStandardMaterial({ color: 0x181625, roughness: 0.94 })
  );
  loungeRug.position.set(0.05, 0.008, 1.1);
  loungeRug.receiveShadow = true;
  loungeGroup.add(loungeRug);

  // Sofa frame + wider plush seating (2.48 wide so lying down looks super comfortable!)
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.22, 0.94), sofaFabric);
  sofaBase.position.y = 0.2;
  sofaBase.castShadow = true;
  sofaBase.receiveShadow = true;
  loungeGroup.add(sofaBase);

  for (const cx of [-0.56, 0.56]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.17, 0.84), cushionFabric);
    cushion.position.set(cx, 0.39, 0.04);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    loungeGroup.add(cushion);
  }

  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.58, 0.22), sofaFabric);
  sofaBack.position.set(0, 0.64, -0.37);
  sofaBack.castShadow = true;
  loungeGroup.add(sofaBack);

  for (const ax of [-1.18, 1.18]) {
    const armRest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.94), sofaFabric);
    armRest.position.set(ax, 0.46, 0);
    armRest.castShadow = true;
    loungeGroup.add(armRest);
  }

  // Soft draped throw blanket over the right armrest
  const blanketTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.66), throwMat);
  blanketTop.position.set(1.18, 0.69, 0.05);
  loungeGroup.add(blanketTop);
  const blanketSide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.62), throwMat);
  blanketSide.position.set(1.28, 0.49, 0.05);
  loungeGroup.add(blanketSide);

  // Plush violet pillows
  const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.13), pillowMat);
  pillow1.position.set(-0.84, 0.57, -0.17);
  pillow1.rotation.z = 0.22;
  pillow1.rotation.x = -0.18;
  loungeGroup.add(pillow1);

  const pillow2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.12), pillowMat);
  pillow2.position.set(0.84, 0.55, -0.17);
  pillow2.rotation.z = -0.2;
  pillow2.rotation.x = -0.15;
  loungeGroup.add(pillow2);

  // Glass Coffee Table with TV Remote & Mug
  const coffeeTable = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.04, 0.58),
    new THREE.MeshPhysicalMaterial({
      color: 0x242038,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
    })
  );
  coffeeTable.position.set(0, 0.36, 1.08);
  loungeGroup.add(coffeeTable);

  const coffeeBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.4), frameMat);
  coffeeBase.position.set(0, 0.17, 1.08);
  loungeGroup.add(coffeeBase);

  const tableRemote = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.18), darkMetal);
  tableRemote.position.set(-0.22, 0.39, 1.05);
  tableRemote.rotation.y = 0.28;
  loungeGroup.add(tableRemote);

  // Plush Round Lounge Ottoman / Pouf (extra chill seat when the other agent is lying down!)
  const ottoman = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.38, 22), cushionFabric);
  ottoman.position.set(-3.35, 0.19, 2.75);
  ottoman.castShadow = true;
  ottoman.receiveShadow = true;
  scene.add(ottoman);
  const ottomanTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.33, 0.012, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x8b5cf6 })
  );
  ottomanTrim.rotation.x = Math.PI / 2;
  ottomanTrim.position.set(-3.35, 0.04, 2.75);
  scene.add(ottomanTrim);

  // Warm Cozy Floor Arc Lamp next to Sofa
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-4.95, 0, 2.98);
  scene.add(lampGroup);

  const lampFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 18), darkMetal);
  lampFoot.position.y = 0.02;
  lampGroup.add(lampFoot);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 1.82, 10), darkMetal);
  lampPole.position.y = 0.92;
  lampGroup.add(lampPole);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.22, 0.24, 18, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x262135,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.6,
      side: THREE.DoubleSide,
    })
  );
  lampShade.position.set(0.16, 1.78, -0.18);
  lampGroup.add(lampShade);

  const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.28), darkMetal);
  lampArm.position.set(0.08, 1.85, -0.09);
  lampArm.rotation.y = -0.65;
  lampGroup.add(lampArm);

  const floorLampLight = new THREE.PointLight(0xfde68a, 1.25, 4.4);
  floorLampLight.position.set(-4.72, 1.65, 2.72);
  scene.add(floorLampLight);

  // --- 65" Floating Smart OLED TV & Media Console facing the Lounge Sofa ---
  const tvCanvas = document.createElement('canvas');
  tvCanvas.width = 512;
  tvCanvas.height = 288;
  const tvTex = new THREE.CanvasTexture(tvCanvas);
  tvTex.colorSpace = THREE.SRGBColorSpace;

  const tvGroup = new THREE.Group();
  tvGroup.position.set(-2.22, 0, 2.28);
  tvGroup.rotation.y = -Math.PI * 0.42;
  scene.add(tvGroup);

  // Sleek low media console
  const consoleBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.34, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x1c1a28, roughness: 0.38, metalness: 0.3 })
  );
  consoleBox.position.y = 0.17;
  consoleBox.castShadow = true;
  consoleBox.receiveShadow = true;
  tvGroup.add(consoleBox);

  const consoleLed = new THREE.Mesh(
    new THREE.BoxGeometry(1.64, 0.016, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x8b5cf6 })
  );
  consoleLed.position.set(0, 0.345, 0.21);
  tvGroup.add(consoleLed);

  // TV Stand Pedestal
  const tvStand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.08), darkMetal);
  tvStand.position.set(0, 0.48, 0);
  tvGroup.add(tvStand);

  // Thin OLED TV Chassis
  const tvBody = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.94, 0.045), darkMetal);
  tvBody.position.set(0, 1.04, 0);
  tvBody.castShadow = true;
  tvGroup.add(tvBody);

  const tvEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.68, 0.96, 0.05)),
    new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.55 })
  );
  tvEdge.position.set(0, 1.04, 0);
  tvGroup.add(tvEdge);

  const tvScreenMat = new THREE.MeshStandardMaterial({
    map: tvTex,
    emissive: 0xffffff,
    emissiveMap: tvTex,
    emissiveIntensity: 0.95,
    roughness: 0.12,
  });
  // Front OLED face (facing sofa)
  const tvScreenFront = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 0.86), tvScreenMat);
  tvScreenFront.position.set(0, 1.04, 0.026);
  tvGroup.add(tvScreenFront);

  // Subtle translucent preview glass on rear so overview angle also catches the TV glow
  const tvBackGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 0.82),
    new THREE.MeshBasicMaterial({ map: tvTex, transparent: true, opacity: 0.34 })
  );
  tvBackGlow.rotation.y = Math.PI;
  tvBackGlow.position.set(0, 1.04, -0.026);
  tvGroup.add(tvBackGlow);

  const tvLight = new THREE.PointLight(0xa78bfa, 1.4, 4.2);
  tvLight.position.set(-2.65, 1.15, 1.85);
  scene.add(tvLight);

  return { tvCanvas, tvTex, tvLight };
}

export function buildCoffeeBarZone(scene: THREE.Scene): CoffeeBarHandles {
  const espressoSteam: THREE.Mesh[] = [];
  const barGroup = new THREE.Group();
  barGroup.position.set(4.68, 0, 1.45);
  barGroup.rotation.y = -Math.PI / 2;
  scene.add(barGroup);

  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x2b2233, roughness: 0.45, metalness: 0.12 });
  const counterTopMat = new THREE.MeshStandardMaterial({ color: 0x161620, roughness: 0.22, metalness: 0.45 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.88 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x181822, roughness: 0.32, metalness: 0.72 });

  // Bar Counter Cabinet
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.88, 0.68), walnutMat);
  cabinet.position.set(0, 0.44, 0);
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  barGroup.add(cabinet);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.05, 0.74), counterTopMat);
  counterTop.position.set(0, 0.905, 0);
  counterTop.castShadow = true;
  barGroup.add(counterTop);

  // Warm under-counter ambient LED strip
  const barLed = new THREE.Mesh(
    new THREE.BoxGeometry(2.04, 0.018, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  barLed.position.set(0, 0.86, 0.355);
  barGroup.add(barLed);

  // Pro Stainless Espresso Machine
  const espBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.34), steelMat);
  espBody.position.set(-0.42, 1.11, -0.06);
  espBody.castShadow = true;
  barGroup.add(espBody);

  const espBase = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.38), darkMetal);
  espBase.position.set(-0.42, 0.955, -0.04);
  barGroup.add(espBase);

  const espLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.024, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );
  espLed.position.set(-0.42, 1.24, 0.115);
  barGroup.add(espLed);

  // Mug on Espresso Drip Tray + Rising Steam
  const barMug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.042, 0.095, 14),
    new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.25 })
  );
  barMug.position.set(-0.42, 1.02, 0.08);
  barGroup.add(barMug);

  for (let s = 0; s < 3; s++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.25 })
    );
    puff.position.set(-0.42, 1.1 + s * 0.07, 0.08);
    barGroup.add(puff);
    espressoSteam.push(puff);
  }

  // Stacked Ceramic Mugs on counter
  for (let m = 0; m < 3; m++) {
    const mCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.04, 0.085, 12),
      new THREE.MeshStandardMaterial({ color: m === 1 ? 0x8b5cf6 : 0xe4e4e7, roughness: 0.3 })
    );
    mCup.position.set(0.12 + m * 0.12, 0.97, 0.05);
    barGroup.add(mCup);
  }

  // Glass-Door Mini Beverage Fridge on right side of bar
  const fridgeBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.44), darkMetal);
  fridgeBody.position.set(0.68, 1.24, -0.08);
  fridgeBody.castShadow = true;
  barGroup.add(fridgeBody);

  const fridgeGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.52),
    new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.08,
      transparent: true,
      opacity: 0.45,
      clearcoat: 1.0,
    })
  );
  fridgeGlass.position.set(0.68, 1.24, 0.145);
  barGroup.add(fridgeGlass);

  // Glowing chilled cans inside fridge
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.11, 10),
        new THREE.MeshBasicMaterial({ color: (row + col) % 2 === 0 ? 0x67e8f9 : 0xa78bfa })
      );
      can.position.set(0.55 + col * 0.13, 1.08 + row * 0.24, 0.02);
      barGroup.add(can);
    }
  }

  // Warm overhead Coffee Bar Light
  const barLight = new THREE.PointLight(0xfde68a, 1.35, 4.2);
  barLight.position.set(4.15, 2.2, 1.45);
  scene.add(barLight);

  // Second lush indoor plant next to Coffee Bar
  const plant2 = new THREE.Group();
  plant2.position.set(5.15, 0, 2.88);
  scene.add(plant2);
  const pot2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.21, 0.42, 18),
    new THREE.MeshStandardMaterial({ color: 0x2c2a3a, roughness: 0.45 })
  );
  pot2.position.y = 0.21;
  pot2.castShadow = true;
  plant2.add(pot2);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x227a58, roughness: 0.52 });
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.58, 7), leafMat);
    leaf.position.set(Math.cos(ang) * 0.13, 0.62, Math.sin(ang) * 0.13);
    leaf.rotation.z = -Math.cos(ang) * 0.45;
    leaf.rotation.x = Math.sin(ang) * 0.45;
    plant2.add(leaf);
  }

  return { espressoSteam };
}
