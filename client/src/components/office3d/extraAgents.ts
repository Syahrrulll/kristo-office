import * as THREE from 'three';
import type { AgentActivity, AgentProfile, AgentUsername } from '../../types';
import { findOfficePath, resolveWorldCollision } from './pathfinding';

export type ExtraAgentUsername = Exclude<AgentUsername, 'priz' | 'zutta' | 'rpgbot'>;

export interface ExtraAgentSpec {
  username: ExtraAgentUsername;
  label: string;
  shirtHex: number;
  accentHex: number;
  hairHex: number;
  pantsHex: number;
  homePos: [number, number, number];
  homeRotY: number;
  buildDesk: boolean;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export const EXTRA_AGENT_SPECS: ExtraAgentSpec[] = [
  {
    username: 'sinsuke',
    label: 'Sinsuke',
    shirtHex: 0xb45309,
    accentHex: 0xfbbf24,
    hairHex: 0x1c1917,
    pantsHex: 0x1f2937,
    homePos: [-8.2, 4.15, -5.0],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [-6.4, 6.7, -0.8],
    cameraTarget: [-8.2, 5.2, -4.6],
  },
  {
    username: 'kachina',
    label: 'Kachina',
    shirtHex: 0xbe185d,
    accentHex: 0xf472b6,
    hairHex: 0x2e1065,
    pantsHex: 0x18181b,
    homePos: [-2.6, 4.15, -5.0],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [-1.0, 6.7, -0.8],
    cameraTarget: [-2.6, 5.2, -4.6],
  },
  {
    username: 'astrez',
    label: 'Astrez',
    shirtHex: 0x047857,
    accentHex: 0x34d399,
    hairHex: 0x0f172a,
    pantsHex: 0x111827,
    homePos: [8.2, 4.15, -5.0],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [6.4, 6.7, -0.8],
    cameraTarget: [8.2, 5.2, -4.6],
  },
  {
    username: 'morry',
    label: 'Morry',
    shirtHex: 0x0369a1,
    accentHex: 0x38bdf8,
    hairHex: 0x27272a,
    pantsHex: 0x1e293b,
    homePos: [12.4, 4.15, -5.0],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [10.6, 6.7, -0.8],
    cameraTarget: [12.4, 5.2, -4.6],
  },
  {
    username: 'kenzaki',
    label: 'Kenzaki',
    shirtHex: 0x6d28d9,
    accentHex: 0xa78bfa,
    hairHex: 0x18181b,
    pantsHex: 0x1e1b4b,
    homePos: [-12.6, 4.15, -5.0],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [-10.8, 6.7, -0.8],
    cameraTarget: [-12.6, 5.2, -4.6],
  },
  {
    username: 'admin_sosmed',
    label: 'Amane',
    shirtHex: 0xc2410c,
    accentHex: 0xfb923c,
    hairHex: 0x292524,
    pantsHex: 0x1c1917,
    homePos: [10.0, 8.6, -3.5],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [7.6, 11.4, 1.6],
    cameraTarget: [10.0, 9.6, -3.5],
  },
  {
    username: 'pencari_desain',
    label: 'Sayu',
    shirtHex: 0x0e7490,
    accentHex: 0x22d3ee,
    hairHex: 0x1e293b,
    pantsHex: 0x0f172a,
    homePos: [-0.8, 8.6, -4.2],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [2.2, 11.4, 1.4],
    cameraTarget: [-0.8, 9.6, -4.2],
  },
  {
    username: 'teknisi_kantor',
    label: 'Sumire',
    shirtHex: 0x3f3f46,
    accentHex: 0xfacc15,
    hairHex: 0x18181b,
    pantsHex: 0x18181b,
    homePos: [-13.9, 0, -2.5],
    homeRotY: Math.PI / 2,
    buildDesk: true,
    cameraPos: [-10.2, 2.8, 0.2],
    cameraTarget: [-13.4, 1.0, -2.5],
  },
];

export interface ExtraAgentRig {
  spec: ExtraAgentSpec;
  floor: 1 | 2 | 3;
  deskRoot: THREE.Group;
  actorRoot: THREE.Group;
  hitGroup: THREE.Group;
  hipsGroup: THREE.Group;
  bodyGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  headGroup: THREE.Group;
  eyes: THREE.Mesh[];
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  auraRing: THREE.Mesh;
  solidMaterials: THREE.MeshStandardMaterial[];
  anchorWorldPos: THREE.Vector3;
  walkPhase: number;
  pathWaypoints: [number, number][];
  pathTargetX: number;
  pathTargetZ: number;
  pathReplanTimer: number;
}

function buildCompactWorkstation(scene: THREE.Scene, spec: ExtraAgentSpec): { deskRoot: THREE.Group; hit: THREE.Group } {
  const deskRoot = new THREE.Group();
  const dir = new THREE.Vector3(0, 0, 0.72).applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.homeRotY);
  deskRoot.position.set(spec.homePos[0] + dir.x, spec.homePos[1], spec.homePos[2] + dir.z);
  deskRoot.rotation.y = spec.homeRotY;
  scene.add(deskRoot);

  const hit = new THREE.Group();
  hit.userData.agent = spec.username;
  deskRoot.add(hit);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.44, metalness: 0.14 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b3836, roughness: 0.32, metalness: 0.75 });
  const accentMat = new THREE.MeshBasicMaterial({ color: spec.accentHex });

  // Compact studio desk (1.45m x 0.72m)
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.04, 0.72), woodMat);
  top.position.set(0, 0.76, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  hit.add(top);

  const led = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.015, 0.02), accentMat);
  led.position.set(0, 0.745, 0.365);
  deskRoot.add(led);

  for (const lx of [-0.62, 0.62]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.76, 0.56), metalMat);
    leg.position.set(lx, 0.38, 0);
    leg.castShadow = true;
    deskRoot.add(leg);
  }

  // Sleek glowing monitor facing the agent (-Z)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.04), metalMat);
  stand.position.set(0, 0.88, 0.18);
  deskRoot.add(stand);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.4, 0.035), metalMat);
  frame.position.set(0, 1.08, 0.16);
  frame.castShadow = true;
  hit.add(frame);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 256;
  screenCanvas.height = 128;
  const sctx = screenCanvas.getContext('2d');
  if (sctx) {
    sctx.fillStyle = '#0c0d12';
    sctx.fillRect(0, 0, 256, 128);
    const hexStr = `#${spec.accentHex.toString(16).padStart(6, '0')}`;
    sctx.fillStyle = hexStr;
    sctx.fillRect(0, 0, 256, 22);
    sctx.fillStyle = '#09090b';
    sctx.font = 'bold 12px monospace';
    sctx.fillText(`${spec.label.toUpperCase()} · WORKSTATION`, 10, 15);
    for (let r = 0; r < 5; r++) {
      sctx.fillStyle = r === 0 ? hexStr : 'rgba(255,255,255,0.22)';
      sctx.fillRect(14, 34 + r * 16, 110 + ((r * 37) % 95), 7);
    }
  }
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.34),
    new THREE.MeshBasicMaterial({ map: screenTex })
  );
  screen.position.set(0, 1.08, 0.14);
  screen.rotation.y = Math.PI;
  deskRoot.add(screen);

  // Mini PC Tower + Coffee Mug on studio desk
  const pcTower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.34), metalMat);
  pcTower.position.set(0.54, 0.96, 0.08);
  deskRoot.add(pcTower);
  const pcLed = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.28, 0.02), accentMat);
  pcLed.position.set(0.54, 0.96, -0.095);
  deskRoot.add(pcLed);

  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.032, 0.08, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 })
  );
  mug.position.set(-0.48, 0.82, -0.1);
  deskRoot.add(mug);

  // 3D Desk Portrait Stand displaying the agent's uploaded profile avatar from /api/avatars/:username
  const photoFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.024), metalMat);
  photoFrame.position.set(-0.5, 0.91, 0.14);
  photoFrame.rotation.y = 0.25;
  deskRoot.add(photoFrame);

  const portraitMat = new THREE.MeshBasicMaterial({ color: spec.accentHex });
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  loader.load(
    `/api/avatars/${spec.username}`,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      portraitMat.color.setHex(0xffffff);
      portraitMat.map = tex;
      portraitMat.needsUpdate = true;
    },
    undefined,
    () => {
      // Keep accent color fallback if avatar has not been uploaded yet
    }
  );
  const portraitFront = new THREE.Mesh(new THREE.PlaneGeometry(0.185, 0.225), portraitMat);
  portraitFront.position.set(0, 0, 0.015);
  photoFrame.add(portraitFront);
  const portraitBack = new THREE.Mesh(new THREE.PlaneGeometry(0.185, 0.225), portraitMat);
  portraitBack.position.set(0, 0, -0.015);
  portraitBack.rotation.y = Math.PI;
  photoFrame.add(portraitBack);

  // Keyboard
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.12), metalMat);
  kb.position.set(0, 0.79, -0.14);
  deskRoot.add(kb);

  // Studio Chair positioned at the agent's home seat (local z = -0.72)
  const chair = new THREE.Group();
  chair.position.set(0, 0, -0.72);
  deskRoot.add(chair);
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.035, 12), metalMat);
  cBase.position.y = 0.03;
  chair.add(cBase);
  const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.4, 8), metalMat);
  cStem.position.y = 0.23;
  chair.add(cStem);
  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.065, 0.42), woodMat);
  cSeat.position.y = 0.45;
  chair.add(cSeat);
  const cBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.52, 0.06),
    new THREE.MeshStandardMaterial({ color: spec.shirtHex, roughness: 0.5 })
  );
  cBack.position.set(0, 0.74, -0.18);
  chair.add(cBack);

  return { deskRoot, hit };
}

export function buildExtraAgents(scene: THREE.Scene): ExtraAgentRig[] {
  const rigs: ExtraAgentRig[] = [];

  for (const spec of EXTRA_AGENT_SPECS) {
    let hitGroup: THREE.Group;
    let deskRoot: THREE.Group;
    if (spec.buildDesk) {
      const built = buildCompactWorkstation(scene, spec);
      hitGroup = built.hit;
      deskRoot = built.deskRoot;
    } else {
      deskRoot = new THREE.Group();
      hitGroup = new THREE.Group();
      hitGroup.userData.agent = spec.username;
      deskRoot.add(hitGroup);
      scene.add(deskRoot);
    }

    const solidMaterials: THREE.MeshStandardMaterial[] = [];
    const track = (m: THREE.MeshStandardMaterial) => {
      solidMaterials.push(m);
      return m;
    };

    const actorRoot = new THREE.Group();
    // CRITICAL: Spawn each agent at their exact floor elevation (0 for 1F, 4.15 for 2F)!
    actorRoot.position.set(spec.homePos[0], spec.homePos[1], spec.homePos[2]);
    actorRoot.rotation.y = spec.homeRotY;
    actorRoot.userData.agent = spec.username;
    scene.add(actorRoot);

    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.52, 0.59, 32),
      new THREE.MeshBasicMaterial({
        color: spec.accentHex,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
      })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.set(0, 0.024, 0);
    actorRoot.add(auraRing);

    const hipsGroup = new THREE.Group();
    hipsGroup.position.set(0, 0.52, 0);
    actorRoot.add(hipsGroup);

    const bodyGroup = new THREE.Group();
    hipsGroup.add(bodyGroup);

    const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xe6be9e, roughness: 0.48 }));
    const shirtMat = track(new THREE.MeshStandardMaterial({ color: spec.shirtHex, roughness: 0.48, metalness: 0.08 }));
    const accentMat = track(new THREE.MeshStandardMaterial({ color: spec.accentHex, roughness: 0.3, metalness: 0.55 }));
    const pantsMat = track(new THREE.MeshStandardMaterial({ color: spec.pantsHex, roughness: 0.65 }));
    const hairMat = track(new THREE.MeshStandardMaterial({ color: spec.hairHex, roughness: 0.55 }));
    const shoeMat = track(new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.45 }));

    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.11, 0.02, 0);
      hipsGroup.add(hip);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 6, 10), pantsMat);
      thigh.position.set(0, -0.16, 0);
      thigh.castShadow = true;
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.set(0, -0.32, 0);
      hip.add(knee);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.25, 6, 10), pantsMat);
      shin.position.set(0, -0.15, 0);
      shin.castShadow = true;
      knee.add(shin);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.065, 0.18), shoeMat);
      shoe.position.set(0, -0.32, 0.04);
      knee.add(shoe);
      return { hip, knee };
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.28, 8, 14), shirtMat);
    torsoMesh.position.y = 0.29;
    torsoMesh.scale.set(1.08, 1.0, 0.76);
    torsoMesh.castShadow = true;
    bodyGroup.add(torsoMesh);

    // Role chest badge
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.02), accentMat);
    badge.position.set(0.06, 0.35, 0.13);
    bodyGroup.add(badge);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.62, 0);
    bodyGroup.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 16), skinMat);
    head.position.y = 0.125;
    head.castShadow = true;
    headGroup.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hair.position.set(0, 0.14, -0.015);
    hair.rotation.x = -0.22;
    headGroup.add(hair);

    const eyes: THREE.Mesh[] = [];
    for (const ex of [-0.048, 0.048]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x18181b })
      );
      eye.position.set(ex, 0.135, 0.135);
      headGroup.add(eye);
      eyes.push(eye);
    }

    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.22, 0.44, 0.02);
      bodyGroup.add(shoulder);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.19, 6, 8), shirtMat);
      upper.position.set(0, -0.11, 0.03);
      upper.rotation.x = -0.32;
      upper.castShadow = true;
      shoulder.add(upper);
      const forearm = new THREE.Group();
      forearm.position.set(0, -0.21, 0.09);
      shoulder.add(forearm);
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.18, 6, 8), shirtMat);
      lower.rotation.x = Math.PI / 2 - 0.15;
      lower.position.set(0, -0.02, 0.13);
      forearm.add(lower);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
      hand.position.set(0, -0.035, 0.25);
      forearm.add(hand);
      return { shoulder, forearm };
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    const floor: 1 | 2 | 3 = spec.homePos[1] > 6.5 ? 3 : spec.homePos[1] > 2.0 ? 2 : 1;
    rigs.push({
      spec,
      floor,
      deskRoot,
      actorRoot,
      hitGroup,
      hipsGroup,
      bodyGroup,
      torsoMesh,
      headGroup,
      eyes,
      leftHip: leftLeg.hip,
      rightHip: rightLeg.hip,
      leftKnee: leftLeg.knee,
      rightKnee: rightLeg.knee,
      leftShoulder: leftArm.shoulder,
      rightShoulder: rightArm.shoulder,
      leftForearm: leftArm.forearm,
      rightForearm: rightArm.forearm,
      auraRing,
      solidMaterials,
      anchorWorldPos: new THREE.Vector3(),
      walkPhase: 0,
      pathWaypoints: [],
      pathTargetX: spec.homePos[0],
      pathTargetZ: spec.homePos[2],
      pathReplanTimer: 0,
    });
  }

  return rigs;
}

const lerpAngle = (a: number, b: number, alpha: number) => {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * alpha;
};

function getActivityDestination(
  spec: ExtraAgentSpec,
  _idx: number,
  act: AgentActivity
): [number, number, number] {
  // Keep extra agents anchored at their dedicated room workstations so corridors stay clear for Priz, Zutta, and XIlotlle.
  if (act === 'roaming') {
    return [spec.homePos[0], spec.homePos[2], spec.homeRotY];
  }
  return [spec.homePos[0], spec.homePos[2], spec.homeRotY];
}

export function animateExtraAgents(
  rigs: ExtraAgentRig[],
  profiles: AgentProfile[],
  t: number,
  dt: number
) {
  const ease = Math.min(1, dt * 5.6);
  const lerpVal = (cur: number, dst: number) => cur + (dst - cur) * ease;

  rigs.forEach((rig, idx) => {
    const prof = profiles.find((p) => p.username === rig.spec.username);
    const isLive = Boolean(prof?.isConnected);
    const act: AgentActivity = prof?.activity && prof.activity !== 'auto' ? prof.activity : 'working';

    // Dim slightly when offline, brighten when LIVE!
    const targetOpacity = isLive ? 1.0 : 0.62;
    const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
    auraMat.opacity = isLive ? 0.34 + Math.sin(t * 2.2 + idx) * 0.08 : 0.1;
    auraMat.color.setHex(isLive ? rig.spec.accentHex : 0x52525b);

    for (const mat of rig.solidMaterials) {
      mat.transparent = !isLive;
      mat.opacity = targetOpacity;
    }

    // Natural eye blink & breathing
    const blink = (t + idx * 0.73) % 4.3;
    const eyeScaleY = blink > 4.16 ? 0.1 : 1.0;
    for (const eye of rig.eyes) eye.scale.y = eyeScaleY;
    rig.torsoMesh.scale.y = 1.0 + Math.sin(t * 2.0 + idx * 1.1) * 0.016;

    const [rawTargetX, rawTargetZ, targetRotY] = getActivityDestination(rig.spec, idx, act);
    const targetX = rawTargetX;
    const targetZ = rawTargetZ;

    // Always lock character elevation to their assigned floor (1F = 0, 2F = 4.15)
    rig.actorRoot.position.y = rig.spec.homePos[1];

    const curX = rig.actorRoot.position.x;
    const curZ = rig.actorRoot.position.z;
    const dist = Math.hypot(targetX - curX, targetZ - curZ);
    const isWalking = dist > 0.18;

    if (isWalking) {
      const step = Math.min(dist, 1.55 * dt);
      rig.pathReplanTimer += dt;
      const targetMoved = Math.hypot(targetX - rig.pathTargetX, targetZ - rig.pathTargetZ) > 0.45;
      if (rig.pathWaypoints.length === 0 || targetMoved || rig.pathReplanTimer > 1.4) {
        rig.pathWaypoints = findOfficePath(curX, curZ, targetX, targetZ, null);
        rig.pathTargetX = targetX;
        rig.pathTargetZ = targetZ;
        rig.pathReplanTimer = 0;
      }
      while (
        rig.pathWaypoints.length > 1 &&
        Math.hypot(rig.pathWaypoints[0][0] - curX, rig.pathWaypoints[0][1] - curZ) < 0.3
      ) {
        rig.pathWaypoints.shift();
      }
      const [wayX, wayZ] = rig.pathWaypoints[0] || [targetX, targetZ];
      const wdx = wayX - curX;
      const wdz = wayZ - curZ;
      const wDist = Math.hypot(wdx, wdz) || 1;
      const [safeX, safeZ] = resolveWorldCollision(
        curX + (wdx / wDist) * Math.min(wDist, step),
        curZ + (wdz / wDist) * Math.min(wDist, step),
        null
      );
      rig.actorRoot.position.x = safeX;
      rig.actorRoot.position.z = safeZ;
      rig.actorRoot.rotation.y = lerpAngle(rig.actorRoot.rotation.y, Math.atan2(wdx, wdz), Math.min(1, dt * 6));
      rig.walkPhase += dt * 6.5;
    } else {
      rig.pathWaypoints = [];
      rig.actorRoot.position.x = lerpVal(curX, targetX);
      rig.actorRoot.position.z = lerpVal(curZ, targetZ);
      rig.actorRoot.rotation.y = lerpAngle(rig.actorRoot.rotation.y, targetRotY, Math.min(1, dt * 5));
    }

    // Pose targets
    let hipsY = 0.72;
    let bodyRotX = 0;
    let headRotX = 0;
    let headRotY = 0;
    let lHipX = 0;
    let rHipX = 0;
    let lKneeX = 0;
    let rKneeX = 0;
    let lShX = 0;
    let rShX = 0;
    let lForeX = 0;
    let rForeX = 0;

    if (isWalking) {
      const stride = Math.sin(rig.walkPhase);
      hipsY = 0.72 + Math.abs(stride) * 0.025;
      bodyRotX = 0.05;
      lHipX = stride * 0.42;
      rHipX = -stride * 0.42;
      lKneeX = Math.max(0, -stride) * 0.5;
      rKneeX = Math.max(0, stride) * 0.5;
      lShX = -stride * 0.3;
      rShX = stride * 0.3;
      lForeX = -0.22;
      rForeX = -0.22;
    } else if (rig.spec.buildDesk) {
      // Seated working/typing neatly at own workstation chair!
      hipsY = 0.5;
      lHipX = -Math.PI / 2 + 0.08;
      rHipX = -Math.PI / 2 + 0.08;
      lKneeX = Math.PI / 2 - 0.08;
      rKneeX = Math.PI / 2 - 0.08;
      bodyRotX = 0.1 + Math.sin(t * 2.1 + idx) * 0.015;
      headRotY = Math.sin(t * 0.9 + idx) * 0.22;
      headRotX = 0.08;
      const typeAmp = isLive ? 1 : 0.25;
      lShX = -0.3 + Math.sin(t * 7.5 + idx) * 0.05 * typeAmp;
      rShX = -0.3 + Math.cos(t * 7.5 + idx) * 0.05 * typeAmp;
      lForeX = Math.sin(t * 9.0 + idx) * 0.12 * typeAmp;
      rForeX = Math.cos(t * 9.0 + idx) * 0.12 * typeAmp;
    } else {
      // Standing alert (e.g. Astrez monitoring Server Lab racks, or coffee/balcony/tease!)
      hipsY = 0.72;
      headRotY = Math.sin(t * 0.8 + idx) * 0.28;
      rShX = -0.38 + Math.sin(t * 1.8 + idx) * 0.08;
      rForeX = -0.3;
      lShX = 0.06;
    }

    rig.hipsGroup.position.y = lerpVal(rig.hipsGroup.position.y, hipsY);
    rig.bodyGroup.rotation.x = lerpVal(rig.bodyGroup.rotation.x, bodyRotX);
    rig.headGroup.rotation.x = lerpVal(rig.headGroup.rotation.x, headRotX);
    rig.headGroup.rotation.y = lerpVal(rig.headGroup.rotation.y, headRotY);
    rig.leftHip.rotation.x = lerpVal(rig.leftHip.rotation.x, lHipX);
    rig.rightHip.rotation.x = lerpVal(rig.rightHip.rotation.x, rHipX);
    rig.leftKnee.rotation.x = lerpVal(rig.leftKnee.rotation.x, lKneeX);
    rig.rightKnee.rotation.x = lerpVal(rig.rightKnee.rotation.x, rKneeX);
    rig.leftShoulder.rotation.x = lerpVal(rig.leftShoulder.rotation.x, lShX);
    rig.rightShoulder.rotation.x = lerpVal(rig.rightShoulder.rotation.x, rShX);
    rig.leftForearm.rotation.x = lerpVal(rig.leftForearm.rotation.x, lForeX);
    rig.rightForearm.rotation.x = lerpVal(rig.rightForearm.rotation.x, rForeX);

    rig.anchorWorldPos.copy(rig.actorRoot.position);
    rig.anchorWorldPos.y += 1.68;
  });
}
