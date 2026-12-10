import * as THREE from 'three';
import type { AgentActivity, AgentProfile, AgentUsername } from '../../types';
import { findOfficePath, resolveWorldCollision } from './pathfinding';
import { resolveSecondFloorCollision } from './physics';
import { SECOND_FLOOR_Y } from './secondFloor';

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
    username: 'kenzaki',
    label: 'Kenzaki',
    shirtHex: 0x6d28d9,
    accentHex: 0xa78bfa,
    hairHex: 0x18181b,
    pantsHex: 0x1e1b4b,
    homePos: [-13.4, SECOND_FLOOR_Y, -5.2],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [-11.4, SECOND_FLOOR_Y + 2.8, -0.4],
    cameraTarget: [-13.4, SECOND_FLOOR_Y + 1.1, -4.8],
  },
  {
    username: 'sinsuke',
    label: 'Sinsuke',
    shirtHex: 0xb45309,
    accentHex: 0xfbbf24,
    hairHex: 0x1c1917,
    pantsHex: 0x1f2937,
    homePos: [-8.6, SECOND_FLOOR_Y, -5.2],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [-6.8, SECOND_FLOOR_Y + 2.8, -0.4],
    cameraTarget: [-8.6, SECOND_FLOOR_Y + 1.1, -4.8],
  },
  {
    username: 'kachina',
    label: 'Kachina',
    shirtHex: 0xbe185d,
    accentHex: 0xf472b6,
    hairHex: 0x2e1065,
    pantsHex: 0x18181b,
    homePos: [-3.6, SECOND_FLOOR_Y, -5.2],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [-1.8, SECOND_FLOOR_Y + 2.8, -0.4],
    cameraTarget: [-3.6, SECOND_FLOOR_Y + 1.1, -4.8],
  },
  {
    username: 'pencari_desain',
    label: 'Sayu',
    shirtHex: 0x0e7490,
    accentHex: 0x22d3ee,
    hairHex: 0x1e293b,
    pantsHex: 0x0f172a,
    homePos: [0.0, SECOND_FLOOR_Y, -5.2],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [1.8, SECOND_FLOOR_Y + 2.8, -0.4],
    cameraTarget: [0.0, SECOND_FLOOR_Y + 1.1, -4.8],
  },
  {
    username: 'admin_sosmed',
    label: 'Amane',
    shirtHex: 0xc2410c,
    accentHex: 0xfb923c,
    hairHex: 0x292524,
    pantsHex: 0x1c1917,
    homePos: [3.6, SECOND_FLOOR_Y, -5.2],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [1.8, SECOND_FLOOR_Y + 2.8, -0.4],
    cameraTarget: [3.6, SECOND_FLOOR_Y + 1.1, -4.8],
  },
  {
    username: 'astrez',
    label: 'Astrez',
    shirtHex: 0x047857,
    accentHex: 0x34d399,
    hairHex: 0x0f172a,
    pantsHex: 0x111827,
    homePos: [8.6, SECOND_FLOOR_Y, -5.2],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [6.8, SECOND_FLOOR_Y + 2.8, -0.4],
    cameraTarget: [8.6, SECOND_FLOOR_Y + 1.1, -4.8],
  },
  {
    username: 'morry',
    label: 'Morry',
    shirtHex: 0x0369a1,
    accentHex: 0x38bdf8,
    hairHex: 0x27272a,
    pantsHex: 0x1e293b,
    homePos: [12.4, SECOND_FLOOR_Y, -5.2],
    homeRotY: 0,
    buildDesk: true,
    cameraPos: [10.4, SECOND_FLOOR_Y + 2.8, -0.4],
    cameraTarget: [12.4, SECOND_FLOOR_Y + 1.1, -4.8],
  },
  {
    username: 'teknisi_kantor',
    label: 'Sumire',
    shirtHex: 0x3f3f46,
    accentHex: 0xfacc15,
    hairHex: 0x18181b,
    pantsHex: 0x18181b,
    homePos: [-14.2, 0, -2.5],
    homeRotY: Math.PI / 2,
    buildDesk: true,
    cameraPos: [-10.2, 2.9, 0.5],
    cameraTarget: [-13.6, 1.0, -2.5],
  },
];

// Rich autonomous life schedules so EVERY agent is genuinely alive, social, and moving!
const EXTRA_AUTO_CYCLES: Record<ExtraAgentUsername, Exclude<AgentActivity, 'auto'>[]> = {
  kenzaki: ['meeting', 'working', 'coffee', 'balcony', 'tease', 'working', 'sofa_tv', 'roaming'],
  sinsuke: ['working', 'meeting', 'tease', 'coffee', 'sofa_tv', 'balcony', 'working', 'roaming'],
  kachina: ['coffee', 'tease', 'working', 'sofa_tv', 'gaming', 'meeting', 'working', 'roaming'],
  pencari_desain: ['sofa_tv', 'coffee', 'working', 'gaming', 'tease', 'balcony', 'working', 'roaming'],
  admin_sosmed: ['gaming', 'tease', 'coffee', 'working', 'balcony', 'roaming', 'sofa_tv', 'working'],
  astrez: ['server', 'working', 'coffee', 'server', 'tease', 'balcony', 'roaming', 'working'],
  morry: ['working', 'gaming', 'sofa_tv', 'tease', 'coffee', 'working', 'balcony', 'roaming'],
  teknisi_kantor: ['server', 'coffee', 'working', 'cat', 'tease', 'meeting', 'sofa_tv', 'roaming'],
};

const EXTRA_2F_ROAM_POINTS: [number, number][] = [
  [-13.0, -1.2],
  [-8.5, -0.8],
  [-3.8, -1.1],
  [0.0, -1.0],
  [4.2, -1.0],
  [8.6, -1.0],
  [12.2, -1.0],
  [9.2, 1.3],
  [2.5, 1.8],
  [-6.8, 1.6],
  [-13.2, 1.4],
];

const SUMIRE_1F_ROAM_POINTS: [number, number][] = [
  [-12.5, 0.2],
  [-12.2, 3.6],
  [-7.2, 2.4],
  [-3.6, 1.2],
  [0.4, 2.4],
  [6.4, 1.4],
  [6.8, -1.6],
  [-6.3, -1.4],
];

export interface ExtraAgentRig {
  spec: ExtraAgentSpec;
  floor: 1 | 2;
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
  heldCup: THREE.Group;
  heldTablet: THREE.Mesh;
  auraRing: THREE.Mesh;
  solidMaterials: THREE.MeshStandardMaterial[];
  anchorWorldPos: THREE.Vector3;
  walkPhase: number;
  roamIndex: number;
  roamPause: number;
  pathWaypoints: [number, number][];
  pathTargetX: number;
  pathTargetZ: number;
  pathReplanTimer: number;
  resolvedActivity: Exclude<AgentActivity, 'auto'>;
  isWalking: boolean;
  isSeated: boolean;
}

function buildCompactWorkstation(
  scene: THREE.Scene,
  spec: ExtraAgentSpec,
  lowPower: boolean
): { deskRoot: THREE.Group; hit: THREE.Group } {
  const deskRoot = new THREE.Group();
  const dir = new THREE.Vector3(0, 0, 0.72).applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.homeRotY);
  deskRoot.position.set(spec.homePos[0] + dir.x, spec.homePos[1], spec.homePos[2] + dir.z);
  deskRoot.rotation.y = spec.homeRotY;
  scene.add(deskRoot);

  const hit = new THREE.Group();
  hit.userData.agent = spec.username;
  deskRoot.add(hit);

  // Ref 1 & Ref 3 Sleek Modern Architectural White & Warm-Oak Modular Workstation + Charcoal Privacy Panel!
  const topWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.06 });
  const oakSideMat = new THREE.MeshStandardMaterial({ color: 0xc2935b, roughness: 0.45, metalness: 0.06 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.32, metalness: 0.74 });
  const dividerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.76 });
  const accentMat = new THREE.MeshBasicMaterial({ color: spec.accentHex });

  // Crisp matte-white tabletop (1.52m x 0.74m) with warm oak under-apron & acoustic privacy screen
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.045, 0.74), topWhiteMat);
  top.position.set(0, 0.76, 0);
  top.castShadow = !lowPower;
  top.receiveShadow = !lowPower;
  hit.add(top);

  const privacyDivider = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 0.035), dividerMat);
  privacyDivider.position.set(0, 0.94, 0.355);
  deskRoot.add(privacyDivider);

  const led = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.018, 0.02), accentMat);
  led.position.set(0, 0.73, 0.372);
  deskRoot.add(led);

  // Warm blonde-oak drawer pedestal on right + slim black steel frame leg on left (Ref 3 detail!)
  const drawerUnit = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.56), oakSideMat);
  drawerUnit.position.set(0.52, 0.36, 0);
  drawerUnit.castShadow = !lowPower;
  deskRoot.add(drawerUnit);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.76, 0.58), metalMat);
  leftLeg.position.set(-0.66, 0.38, 0);
  leftLeg.castShadow = !lowPower;
  deskRoot.add(leftLeg);

  // Sleek glowing monitor facing the agent (-Z)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.04), metalMat);
  stand.position.set(0, 0.88, 0.18);
  deskRoot.add(stand);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.4, 0.035), metalMat);
  frame.position.set(0, 1.08, 0.16);
  frame.castShadow = !lowPower;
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
    new THREE.CylinderGeometry(0.036, 0.032, 0.08, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 })
  );
  mug.position.set(-0.48, 0.82, -0.1);
  deskRoot.add(mug);

  // 3D Desk Portrait Stand displaying the agent's uploaded profile avatar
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
      // Keep accent fallback
    }
  );
  const portraitFront = new THREE.Mesh(new THREE.PlaneGeometry(0.185, 0.225), portraitMat);
  portraitFront.position.set(0, 0, 0.015);
  photoFrame.add(portraitFront);
  const portraitBack = new THREE.Mesh(new THREE.PlaneGeometry(0.185, 0.225), portraitMat);
  portraitBack.position.set(0, 0, -0.015);
  portraitBack.rotation.y = Math.PI;
  photoFrame.add(portraitBack);

  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.12), metalMat);
  kb.position.set(0, 0.79, -0.14);
  deskRoot.add(kb);

  // Studio Chair positioned at home seat (local z = -0.72)
  const chair = new THREE.Group();
  chair.position.set(0, 0, -0.72);
  deskRoot.add(chair);
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.035, 10), metalMat);
  cBase.position.y = 0.03;
  chair.add(cBase);
  const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.4, 8), metalMat);
  cStem.position.y = 0.23;
  chair.add(cStem);
  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.065, 0.42), dividerMat);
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

export function buildExtraAgents(scene: THREE.Scene, lowPower = false): ExtraAgentRig[] {
  const rigs: ExtraAgentRig[] = [];

  for (const spec of EXTRA_AGENT_SPECS) {
    let hitGroup: THREE.Group;
    let deskRoot: THREE.Group;
    if (spec.buildDesk) {
      const built = buildCompactWorkstation(scene, spec, lowPower);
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
    actorRoot.position.set(spec.homePos[0], spec.homePos[1], spec.homePos[2]);
    actorRoot.rotation.y = spec.homeRotY;
    actorRoot.userData.agent = spec.username;
    scene.add(actorRoot);

    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.58, lowPower ? 20 : 30),
      new THREE.MeshBasicMaterial({
        color: spec.accentHex,
        transparent: true,
        opacity: 0.25,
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

    const segs = lowPower ? 8 : 12;
    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.11, 0.02, 0);
      hipsGroup.add(hip);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 4, segs), pantsMat);
      thigh.position.set(0, -0.16, 0);
      thigh.castShadow = !lowPower;
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.set(0, -0.32, 0);
      hip.add(knee);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.25, 4, segs), pantsMat);
      shin.position.set(0, -0.15, 0);
      shin.castShadow = !lowPower;
      knee.add(shin);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.065, 0.18), shoeMat);
      shoe.position.set(0, -0.32, 0.04);
      knee.add(shoe);
      return { hip, knee };
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.27, 6, segs), shirtMat);
    torsoMesh.position.y = 0.29;
    torsoMesh.scale.set(1.1, 1.0, 0.8);
    torsoMesh.castShadow = !lowPower;
    bodyGroup.add(torsoMesh);

    // Subtle dark stylized toon outline on torso (desktop) for crisp Game-Dev-Tycoon pop!
    const toonOutlineMat = !lowPower
      ? new THREE.MeshBasicMaterial({ color: 0x11131a, side: THREE.BackSide })
      : null;
    if (toonOutlineMat) {
      const torsoOutline = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.28, 6, segs), toonOutlineMat);
      torsoOutline.position.y = 0.29;
      torsoOutline.scale.set(1.1, 1.0, 0.8);
      bodyGroup.add(torsoOutline);
    }

    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.02), accentMat);
    badge.position.set(0.06, 0.35, 0.14);
    bodyGroup.add(badge);

    // Expressive Stylized Chibi Head (slightly larger proportion + bright eye highlights + blush + toon outline)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.62, 0);
    bodyGroup.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.172, segs, segs), skinMat);
    head.position.y = 0.145;
    head.castShadow = !lowPower;
    headGroup.add(head);

    if (toonOutlineMat) {
      const headOutline = new THREE.Mesh(new THREE.SphereGeometry(0.184, segs, segs), toonOutlineMat);
      headOutline.position.y = 0.145;
      headGroup.add(headOutline);
    }

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.184, segs, segs, 0, Math.PI * 2, 0, Math.PI * 0.6),
      hairMat
    );
    hair.position.set(0, 0.16, -0.015);
    hair.rotation.x = -0.22;
    headGroup.add(hair);

    // Cute bangs / front hair tuft for distinct chibi silhouette
    const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.08), hairMat);
    bangs.position.set(0, 0.245, 0.13);
    bangs.rotation.x = 0.18;
    headGroup.add(bangs);

    const eyes: THREE.Mesh[] = [];
    const eyeSpecMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.45 });
    for (const ex of [-0.058, 0.058]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x18181b })
      );
      eye.position.set(ex, 0.145, 0.158);
      headGroup.add(eye);
      eyes.push(eye);

      // Sparkling white eye highlight dot (brings chibi faces to life!)
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 6), eyeSpecMat);
      shine.position.set(ex + 0.007, 0.153, 0.178);
      headGroup.add(shine);

      // Soft warm cheek blush
      const blush = new THREE.Mesh(new THREE.CircleGeometry(0.024, 10), blushMat);
      blush.position.set(ex * 1.42, 0.108, 0.162);
      headGroup.add(blush);
    }

    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.22, 0.44, 0.02);
      bodyGroup.add(shoulder);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.19, 4, 8), shirtMat);
      upper.position.set(0, -0.11, 0.03);
      upper.rotation.x = -0.32;
      upper.castShadow = !lowPower;
      shoulder.add(upper);
      const forearm = new THREE.Group();
      forearm.position.set(0, -0.21, 0.09);
      shoulder.add(forearm);
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.18, 4, 8), shirtMat);
      lower.rotation.x = Math.PI / 2 - 0.15;
      lower.position.set(0, -0.02, 0.13);
      forearm.add(lower);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), skinMat);
      hand.position.set(0, -0.035, 0.25);
      forearm.add(hand);
      return { shoulder, forearm };
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Expressive held props attached to right forearm
    const heldCup = new THREE.Group();
    heldCup.position.set(0, -0.02, 0.28);
    const cupMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.034, 0.09, 10),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 })
    );
    heldCup.add(cupMesh);
    heldCup.visible = false;
    rightArm.forearm.add(heldCup);

    const heldTablet = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.015, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0x18181b,
        emissive: spec.accentHex,
        emissiveIntensity: 0.5,
        roughness: 0.25,
      })
    );
    heldTablet.position.set(0, -0.01, 0.29);
    heldTablet.rotation.x = 0.28;
    heldTablet.visible = false;
    rightArm.forearm.add(heldTablet);

    const floor: 1 | 2 = spec.homePos[1] > 2.0 ? 2 : 1;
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
      heldCup,
      heldTablet,
      auraRing,
      solidMaterials,
      anchorWorldPos: new THREE.Vector3(),
      walkPhase: 0,
      roamIndex: rigs.length % EXTRA_2F_ROAM_POINTS.length,
      roamPause: 0,
      pathWaypoints: [],
      pathTargetX: spec.homePos[0],
      pathTargetZ: spec.homePos[2],
      pathReplanTimer: 0,
      resolvedActivity: 'working',
      isWalking: false,
      isSeated: true,
    });
  }

  return rigs;
}

const lerpAngle = (a: number, b: number, alpha: number) => {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * alpha;
};

export function resolveExtraAgentActivity(
  username: ExtraAgentUsername,
  profile: AgentProfile | undefined,
  idx: number,
  t: number,
  overrideAct?: AgentActivity | null
): Exclude<AgentActivity, 'auto'> {
  if (overrideAct && overrideAct !== 'auto') return overrideAct;
  if (profile?.activity && profile.activity !== 'auto') return profile.activity;

  const schedule = EXTRA_AUTO_CYCLES[username];
  const slotDuration = 28 + (idx % 3) * 5; // 28s / 33s / 38s varied rhythms
  const phaseOffset = idx * 23;
  const slot = Math.floor(Math.max(0, t + phaseOffset) / slotDuration) % schedule.length;
  return schedule[slot];
}

function getSuite2F(x: number): 0 | 1 | 2 {
  if (x < -5.8) return 0;
  if (x > 5.8) return 2;
  return 1;
}

function buildSecondFloorWaypoints(
  curX: number,
  curZ: number,
  targetX: number,
  targetZ: number
): [number, number][] {
  const srcSuite = getSuite2F(curX);
  const dstSuite = getSuite2F(targetX);
  // If crossing between West / Center / East 2F suites behind the glass dividers (Z < -1.2),
  // route smoothly through the wide open south promenade (Z = -0.85)!
  if (srcSuite !== dstSuite && (curZ < -1.1 || targetZ < -1.1)) {
    const pts: [number, number][] = [];
    if (curZ < -1.1) pts.push([curX, -0.85]);
    pts.push([targetX, -0.85]);
    pts.push([targetX, targetZ]);
    return pts;
  }
  return [[targetX, targetZ]];
}

interface DestResult {
  x: number;
  z: number;
  rotY: number;
  seated: boolean;
  pose:
    | 'desk'
    | 'sofa'
    | 'coffee'
    | 'meeting'
    | 'server'
    | 'balcony'
    | 'gaming'
    | 'cat'
    | 'tease'
    | 'roam';
}

function getExtraDestination(
  rig: ExtraAgentRig,
  allRigs: ExtraAgentRig[],
  idx: number,
  act: Exclude<AgentActivity, 'auto'>,
  prof: AgentProfile | undefined,
  t: number,
  dt: number,
  catPos?: THREE.Vector3,
  corePositions?: Array<{ id: string; x: number; z: number }>
): DestResult {
  const { spec, floor } = rig;

  if (act === 'working') {
    return { x: spec.homePos[0], z: spec.homePos[2], rotY: spec.homeRotY, seated: true, pose: 'desk' };
  }

  // ==================== LANTAI 1 EXTRA AGENT (SUMIRE) ====================
  if (floor === 1) {
    if (act === 'coffee') {
      return { x: 8.6, z: 3.4, rotY: Math.PI / 2, seated: false, pose: 'coffee' };
    }
    if (act === 'sofa_tv' || act === 'lying') {
      return { x: -13.75, z: 4.2, rotY: -Math.PI / 2, seated: true, pose: 'sofa' };
    }
    if (act === 'meeting') {
      return { x: -7.75, z: -3.25, rotY: Math.PI, seated: true, pose: 'meeting' };
    }
    if (act === 'server') {
      return { x: 8.85, z: -3.9, rotY: Math.PI, seated: false, pose: 'server' };
    }
    if (act === 'gaming') {
      return { x: 1.5, z: 4.65, rotY: 0, seated: false, pose: 'gaming' };
    }
    if (act === 'balcony') {
      return { x: 6.3, z: 6.2, rotY: Math.PI, seated: false, pose: 'balcony' };
    }
    if (act === 'cat' && catPos) {
      const [tx, tz] = resolveWorldCollision(catPos.x - 0.85, catPos.z + 0.55, null);
      const ry = Math.atan2(catPos.x - rig.actorRoot.position.x, catPos.z - rig.actorRoot.position.z);
      return { x: tx, z: tz, rotY: ry, seated: false, pose: 'cat' };
    }
    if (act === 'tease' && corePositions && corePositions.length > 0) {
      const targetCore = corePositions[Math.floor(t / 24) % corePositions.length];
      const [tx, tz] = resolveWorldCollision(targetCore.x - 1.25, targetCore.z + 0.9, null);
      const ry = Math.atan2(targetCore.x - rig.actorRoot.position.x, targetCore.z - rig.actorRoot.position.z);
      return { x: tx, z: tz, rotY: ry, seated: false, pose: 'tease' };
    }
    // Roaming on 1F
    const wp = SUMIRE_1F_ROAM_POINTS[rig.roamIndex % SUMIRE_1F_ROAM_POINTS.length];
    const dWp = Math.hypot(wp[0] - rig.actorRoot.position.x, wp[1] - rig.actorRoot.position.z);
    if (dWp < 0.25) {
      rig.roamPause += dt;
      if (rig.roamPause > 2.4) {
        rig.roamPause = 0;
        rig.roamIndex = (rig.roamIndex + 1) % SUMIRE_1F_ROAM_POINTS.length;
      }
    }
    return {
      x: wp[0],
      z: wp[1],
      rotY: Math.atan2(wp[0] - rig.actorRoot.position.x, wp[1] - rig.actorRoot.position.z),
      seated: false,
      pose: 'roam',
    };
  }

  // ==================== LANTAI 2 GRAND STUDIO AGENTS (7 AGENTS!) ====================
  if (act === 'coffee') {
    // 2F Mini Espresso & Matcha Bar around (-4.1, +1.15)
    const slots: [number, number, number][] = [
      [-4.1, 0.25, 0],
      [-5.25, 1.15, Math.PI / 2],
      [-2.95, 1.15, -Math.PI / 2],
      [-4.6, -0.35, 0.3],
    ];
    const [sx, sz, srot] = slots[idx % slots.length];
    return { x: sx, z: sz, rotY: srot, seated: false, pose: 'coffee' };
  }

  if (act === 'sofa_tv' || act === 'lying') {
    // 2F Executive Sofa (-1.0..+1.0, Z = +1.05 facing north) + 4 Colorful Beanbags
    const slots: [number, number, number][] = [
      [-0.95, 0.98, Math.PI],
      [0.0, 0.98, Math.PI],
      [0.95, 0.98, Math.PI],
      [-2.1, -1.75, 0.3],
      [-0.95, -2.05, 0.15],
      [1.05, -2.05, -0.15],
      [2.15, -1.75, -0.3],
    ];
    const [sx, sz, srot] = slots[idx % slots.length];
    return { x: sx, z: sz, rotY: srot, seated: true, pose: 'sofa' };
  }

  if (act === 'meeting') {
    // 2F AI Research Glass Whiteboard at (-11.0, +0.75)
    const slots: [number, number, number][] = [
      [-12.2, -0.2, 0.4],
      [-11.0, -0.45, 0],
      [-9.8, -0.2, -0.4],
      [-11.0, 1.75, Math.PI],
    ];
    const [sx, sz, srot] = slots[idx % slots.length];
    return { x: sx, z: sz, rotY: srot, seated: false, pose: 'meeting' };
  }

  if (act === 'server') {
    // 2F East Server Vault (X = 15.8, Z: -6.2..-3.4) & Telemetry Wall
    const slots: [number, number, number][] = [
      [14.3, -6.1, Math.PI / 2],
      [14.3, -4.8, Math.PI / 2],
      [14.3, -3.5, Math.PI / 2],
      [10.5, -6.5, Math.PI],
    ];
    const [sx, sz, srot] = slots[idx % slots.length];
    return { x: sx, z: sz, rotY: srot, seated: false, pose: 'server' };
  }

  if (act === 'gaming') {
    // 2F Creator Photo & Ring-Light Studio Corner at (4.1, +1.05)
    const slots: [number, number, number][] = [
      [4.1, 0.7, 0],
      [3.15, 0.35, 0.6],
      [5.0, 0.35, -0.6],
      [2.15, -1.75, 0.4],
    ];
    const [sx, sz, srot] = slots[idx % slots.length];
    return { x: sx, z: sz, rotY: srot, seated: false, pose: 'gaming' };
  }

  if (act === 'balcony' || act === 'cat') {
    // 2F Panoramic Atrium Glass Railing (Z = +2.05) overlooking Lantai 1 & Mochi!
    const slots: [number, number][] = [
      [-13.0, 2.02],
      [-7.2, 2.02],
      [-2.6, 2.02],
      [2.2, 2.02],
      [7.4, 2.02],
      [11.4, 2.02],
      [-10.2, 2.02],
    ];
    const [sx, sz] = slots[idx % slots.length];
    return { x: sx, z: sz, rotY: 0, seated: false, pose: act === 'cat' ? 'cat' : 'balcony' };
  }

  if (act === 'tease') {
    // Walk over beside a fellow L2 teammate (prefers one mentioned in thought, else rotates!)
    const peers2F = allRigs.filter((r) => r.floor === 2 && r.spec.username !== spec.username);
    if (peers2F.length > 0) {
      const thoughtLower = (prof?.thought || '').toLowerCase();
      let peer = peers2F.find((p) => thoughtLower.includes(p.spec.label.toLowerCase()));
      if (!peer) {
        peer = peers2F[(idx + Math.floor(t / 22)) % peers2F.length];
      }
      const px = peer.actorRoot.position.x;
      const pz = peer.actorRoot.position.z;
      const side = px >= 0 ? -1.35 : 1.35;
      const zOff = pz < -3.8 ? 1.15 : 0.15;
      const [tx, tz] = resolveSecondFloorCollision(px + side, pz + zOff, null);
      const ry = Math.atan2(px - rig.actorRoot.position.x, pz - rig.actorRoot.position.z);
      return { x: tx, z: tz, rotY: ry, seated: false, pose: 'tease' };
    }
  }

  // Roaming across the 34m Grand 2F Promenade
  const wp = EXTRA_2F_ROAM_POINTS[rig.roamIndex % EXTRA_2F_ROAM_POINTS.length];
  const dWp = Math.hypot(wp[0] - rig.actorRoot.position.x, wp[1] - rig.actorRoot.position.z);
  if (dWp < 0.25) {
    rig.roamPause += dt;
    if (rig.roamPause > 2.0) {
      rig.roamPause = 0;
      rig.roamIndex = (rig.roamIndex + 1) % EXTRA_2F_ROAM_POINTS.length;
    }
  }
  return {
    x: wp[0],
    z: wp[1],
    rotY: Math.atan2(wp[0] - rig.actorRoot.position.x, wp[1] - rig.actorRoot.position.z),
    seated: false,
    pose: 'roam',
  };
}

export interface ExtraAgentErrandOverride {
  mode: 'hidden' | 'indoor_walk' | 'outdoor_walk' | 'stand';
  targetX: number;
  targetZ: number;
  rotY?: number;
  teleportTo?: [number, number];
}

export function animateExtraAgents(
  rigs: ExtraAgentRig[],
  profiles: AgentProfile[],
  t: number,
  dt: number,
  options?: {
    catPos?: THREE.Vector3;
    corePositions?: Array<{ id: string; x: number; z: number }>;
    overrideActivities?: Partial<Record<ExtraAgentUsername, AgentActivity>>;
    errandOverrides?: Partial<Record<ExtraAgentUsername, ExtraAgentErrandOverride>>;
  }
) {
  const ease = Math.min(1, dt * 5.6);
  const lerpVal = (cur: number, dst: number) => cur + (dst - cur) * ease;

  rigs.forEach((rig, idx) => {
    const prof = profiles.find((p) => p.username === rig.spec.username);
    const isLive = Boolean(prof?.isConnected);
    const overrideAct = options?.overrideActivities?.[rig.spec.username] ?? null;
    const act = resolveExtraAgentActivity(rig.spec.username, prof, idx, t, overrideAct);
    rig.resolvedActivity = act;

    // Keep characters vibrant & clearly visible even before heartbeat connects
    const targetOpacity = isLive ? 1.0 : 0.84;
    const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
    auraMat.opacity = isLive ? 0.36 + Math.sin(t * 2.2 + idx) * 0.08 : 0.16;
    auraMat.color.setHex(isLive ? rig.spec.accentHex : 0x71717a);

    for (const mat of rig.solidMaterials) {
      mat.transparent = !isLive;
      mat.opacity = targetOpacity;
    }

    // Natural eye blink & chest breathing
    const blink = (t + idx * 0.73) % 4.3;
    const eyeScaleY = blink > 4.16 ? 0.1 : 1.0;
    for (const eye of rig.eyes) eye.scale.y = eyeScaleY;
    rig.torsoMesh.scale.y = 1.0 + Math.sin(t * 2.0 + idx * 1.1) * 0.018;

    const errandOv = options?.errandOverrides?.[rig.spec.username];
    if (errandOv?.mode === 'hidden') {
      rig.actorRoot.visible = false;
      rig.isWalking = false;
      rig.isSeated = false;
      return;
    }

    if (errandOv?.teleportTo) {
      rig.actorRoot.position.x = errandOv.teleportTo[0];
      rig.actorRoot.position.z = errandOv.teleportTo[1];
      rig.pathWaypoints = [];
    }

    const dest =
      errandOv
        ? {
            x: errandOv.targetX,
            z: errandOv.targetZ,
            rotY: errandOv.rotY ?? 0,
            seated: false,
            pose: 'roam' as const,
          }
        : getExtraDestination(
            rig,
            rigs,
            idx,
            act,
            prof,
            t,
            dt,
            options?.catPos,
            options?.corePositions
          );

    rig.actorRoot.position.y = rig.spec.homePos[1];
    const curX = rig.actorRoot.position.x;
    const curZ = rig.actorRoot.position.z;
    const dist = Math.hypot(dest.x - curX, dest.z - curZ);
    const isWalking = errandOv?.mode === 'stand' ? false : dist > 0.2;
    rig.isWalking = isWalking;
    rig.isSeated = !isWalking && dest.seated;

    const nearHomeDesk = Math.hypot(curX - rig.spec.homePos[0], curZ - rig.spec.homePos[2]) < 1.45;
    const ownDeskSkip = (act === 'working' && dist < 1.2) || (Boolean(errandOv) && nearHomeDesk) ? rig.spec.username : null;

    if (isWalking) {
      const speed = errandOv ? 1.92 : act === 'roaming' ? 1.32 : 1.72;
      const step = Math.min(dist, speed * dt);

      if (errandOv?.mode === 'outdoor_walk') {
        rig.pathWaypoints = [];
        const wdx = dest.x - curX;
        const wdz = dest.z - curZ;
        const wDist = Math.hypot(wdx, wdz) || 1;
        const nextX = curX + (wdx / wDist) * Math.min(wDist, step);
        const nextZ = curZ + (wdz / wDist) * Math.min(wDist, step);
        rig.actorRoot.position.x = nextX;
        rig.actorRoot.position.z = nextZ;
        rig.actorRoot.rotation.y = lerpAngle(rig.actorRoot.rotation.y, Math.atan2(wdx, wdz), Math.min(1, dt * 7.5));
        rig.walkPhase += dt * 7.4;
      } else {
        rig.pathReplanTimer += dt;
        const targetMoved = Math.hypot(dest.x - rig.pathTargetX, dest.z - rig.pathTargetZ) > 0.45;

        if (rig.pathWaypoints.length === 0 || targetMoved || rig.pathReplanTimer > 1.4) {
          if (rig.floor === 1) {
            rig.pathWaypoints = findOfficePath(curX, curZ, dest.x, dest.z, ownDeskSkip);
          } else {
            rig.pathWaypoints = buildSecondFloorWaypoints(curX, curZ, dest.x, dest.z);
          }
          rig.pathTargetX = dest.x;
          rig.pathTargetZ = dest.z;
          rig.pathReplanTimer = 0;
        }

        while (
          rig.pathWaypoints.length > 1 &&
          Math.hypot(rig.pathWaypoints[0][0] - curX, rig.pathWaypoints[0][1] - curZ) < 0.34
        ) {
          rig.pathWaypoints.shift();
        }

        const [wayX, wayZ] = rig.pathWaypoints[0] || [dest.x, dest.z];
        const wdx = wayX - curX;
        const wdz = wayZ - curZ;
        const wDist = Math.hypot(wdx, wdz) || 1;
        const rawNextX = curX + (wdx / wDist) * Math.min(wDist, step);
        const rawNextZ = curZ + (wdz / wDist) * Math.min(wDist, step);
        const [safeX, safeZ] =
          rig.floor === 1
            ? resolveWorldCollision(rawNextX, rawNextZ, ownDeskSkip)
            : resolveSecondFloorCollision(rawNextX, rawNextZ, ownDeskSkip);

        rig.actorRoot.position.x = safeX;
        rig.actorRoot.position.z = safeZ;
        const moveDx = safeX - curX;
        const moveDz = safeZ - curZ;
        const heading = Math.hypot(moveDx, moveDz) > 0.002 ? Math.atan2(moveDx, moveDz) : Math.atan2(wdx, wdz);
        rig.actorRoot.rotation.y = lerpAngle(rig.actorRoot.rotation.y, heading, Math.min(1, dt * 6.5));
        rig.walkPhase += dt * (act === 'roaming' ? 5.6 : 6.8);
      }
    } else {
      rig.pathWaypoints = [];
      rig.actorRoot.position.x = lerpVal(curX, dest.x);
      rig.actorRoot.position.z = lerpVal(curZ, dest.z);
      rig.actorRoot.rotation.y = lerpAngle(rig.actorRoot.rotation.y, dest.rotY, Math.min(1, dt * 5.2));
    }

    // Held props visibility
    rig.heldCup.visible = !isWalking && (dest.pose === 'coffee' || dest.pose === 'balcony');
    rig.heldTablet.visible = !isWalking && (dest.pose === 'server' || dest.pose === 'meeting');

    // Expressive Pose Targets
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
      lShX = -stride * 0.32;
      rShX = stride * 0.32;
      lForeX = -0.22;
      rForeX = -0.22;
      headRotY = Math.sin(t * 0.8 + idx) * 0.14;
    } else if (dest.pose === 'desk') {
      hipsY = 0.5;
      lHipX = -Math.PI / 2 + 0.08;
      rHipX = -Math.PI / 2 + 0.08;
      lKneeX = Math.PI / 2 - 0.08;
      rKneeX = Math.PI / 2 - 0.08;
      bodyRotX = 0.1 + Math.sin(t * 2.1 + idx) * 0.015;
      headRotY = Math.sin(t * 0.9 + idx) * 0.24;
      headRotX = 0.08;
      lShX = -0.3 + Math.sin(t * 7.8 + idx) * 0.06;
      rShX = -0.3 + Math.cos(t * 7.8 + idx) * 0.06;
      lForeX = Math.sin(t * 9.2 + idx) * 0.14;
      rForeX = Math.cos(t * 9.2 + idx) * 0.14;
    } else if (dest.pose === 'sofa') {
      hipsY = 0.47;
      bodyRotX = -0.16 + Math.sin(t * 0.9 + idx) * 0.025;
      lHipX = -Math.PI / 2 + 0.22;
      rHipX = -Math.PI / 2 + 0.16;
      lKneeX = Math.PI / 2 - 0.24;
      rKneeX = Math.PI / 2 - 0.18;
      headRotY = Math.sin(t * 0.7 + idx) * 0.28;
      lShX = 0.1;
      rShX = -0.18 + Math.sin(t * 1.4 + idx) * 0.08;
      rForeX = -0.2;
    } else if (dest.pose === 'coffee' || dest.pose === 'balcony') {
      hipsY = 0.72;
      const sip = Math.max(0, Math.sin(t * 0.85 + idx * 1.3));
      rShX = -0.32 - sip * 0.58;
      rForeX = -0.28 - sip * 0.48;
      lShX = 0.08;
      headRotX = dest.pose === 'balcony' ? 0.12 - sip * 0.14 : -sip * 0.14;
      headRotY = Math.sin(t * 0.55 + idx) * 0.34;
    } else if (dest.pose === 'meeting' || dest.pose === 'server') {
      hipsY = 0.72;
      bodyRotX = 0.05;
      rShX = -0.48 + Math.sin(t * 1.8 + idx) * 0.1;
      rForeX = -0.32;
      lShX = dest.pose === 'meeting' ? -0.35 + Math.cos(t * 2.2 + idx) * 0.12 : 0.08;
      lForeX = dest.pose === 'meeting' ? -0.28 : -0.1;
      headRotY = Math.sin(t * 1.0 + idx) * 0.3;
      headRotX = dest.pose === 'server' ? -0.1 : 0.04;
    } else if (dest.pose === 'gaming') {
      // Expressive studio pose / photo / arcade gesture
      hipsY = 0.72;
      bodyRotX = Math.sin(t * 2.2 + idx) * 0.04;
      rShX = -0.75 + Math.sin(t * 2.8 + idx) * 0.18;
      rForeX = -0.45;
      lShX = -0.25 + Math.cos(t * 2.4 + idx) * 0.12;
      headRotY = Math.sin(t * 1.4 + idx) * 0.25;
    } else if (dest.pose === 'tease') {
      hipsY = 0.72 + Math.sin(t * 2.6 + idx) * 0.012;
      bodyRotX = 0.08 + Math.sin(t * 1.8 + idx) * 0.025;
      rShX = -0.58 + Math.sin(t * 3.0 + idx) * 0.18;
      rForeX = -0.42 + Math.cos(t * 3.0 + idx) * 0.14;
      lShX = 0.08;
      headRotY = Math.sin(t * 2.0 + idx) * 0.18;
    } else if (dest.pose === 'cat') {
      hipsY = rig.floor === 1 ? 0.54 : 0.72;
      bodyRotX = rig.floor === 1 ? 0.38 : 0.18;
      rShX = -0.68 + Math.sin(t * 4.2) * 0.16;
      rForeX = -0.32;
      headRotX = 0.28;
    } else {
      hipsY = 0.72;
      headRotY = Math.sin(t * 0.9 + idx) * 0.36;
      lShX = 0.08;
      rShX = 0.08;
    }

    // Social Proximity Head-Turn Reaction when another same-floor agent comes close!
    if (!isWalking) {
      let nearestPeer: ExtraAgentRig | null = null;
      let nearestDist = 2.3;
      for (const peer of rigs) {
        if (peer === rig || peer.floor !== rig.floor) continue;
        const pd = Math.hypot(
          peer.actorRoot.position.x - rig.actorRoot.position.x,
          peer.actorRoot.position.z - rig.actorRoot.position.z
        );
        if (pd < nearestDist) {
          nearestDist = pd;
          nearestPeer = peer;
        }
      }
      if (nearestPeer) {
        const ang = Math.atan2(
          nearestPeer.actorRoot.position.x - rig.actorRoot.position.x,
          nearestPeer.actorRoot.position.z - rig.actorRoot.position.z
        );
        let rel = ((ang - rig.actorRoot.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (rel < -Math.PI) rel += Math.PI * 2;
        headRotY = Math.max(-1.0, Math.min(1.0, rel)) * 0.85;
        if (nearestPeer.resolvedActivity === 'tease' && dest.pose !== 'tease') {
          rShX = -0.42 + Math.sin(t * 2.6 + idx) * 0.12;
          rForeX = -0.3;
        }
      }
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
