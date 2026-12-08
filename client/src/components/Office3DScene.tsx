import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Box,
  Camera,
  ChevronUp,
  Coffee,
  Expand,
  Gamepad2,
  Maximize2,
  Minimize2,
  Orbit,
  Radio,
  RotateCcw,
  Shrink,
  Sofa,
  Trees,
  Tv,
  Users,
} from 'lucide-react';
import type { AgentActivity, AgentProfile, AgentUsername, Core3DAgentUsername, FinanceData, OfficeTask, ServerStatusData } from '../types';
import { AvatarBadge } from './AvatarBadge';
import {
  createFloorTexture,
  createRugTexture,
  createSkylineTexture,
  drawDeskMonitorCanvas,
  drawSmartTvCanvas,
  drawWallBoardCanvas,
} from './office3d/materials';
import {
  buildArchitecturalPartitions,
  buildExpandedRooms,
  drawGamingScreenCanvas,
} from './office3d/rooms';
import { findOfficePath, resolveWorldCollision } from './office3d/pathfinding';
import {
  EXTRA_AGENT_SPECS,
  animateExtraAgents,
  buildExtraAgents,
  type ExtraAgentUsername,
} from './office3d/extraAgents';
import { buildSecondFloor } from './office3d/secondFloor';
import { buildThirdFloorAndStreet } from './office3d/thirdFloorAndStreet';
import {
  estimateBubbleDimensions,
  solveLabelOverlap2D,
  solveOfficePhysics,
  type Label2DItem,
  type PhysicsBody,
} from './office3d/physics';
import {
  ACTIVITY_OPTIONS,
  CAT_WAYPOINTS,
  CHAIR_REST_GRACE_SEC,
  ROAMING_WAYPOINTS,
  buildCoffeeBarZone,
  buildLoungeAndTvZone,
  buildOfficeCat,
  getActivityBadgeText,
  isActivelyWorkingTask,
  resolveEffectiveActivity,
  type OfficeCatRig,
  type ResolvedActivity,
} from './office3d/zones';

export type CameraPreset =
  | 'overview'
  | 'floor1'
  | 'floor2'
  | 'floor3'
  | 'priz'
  | 'zutta'
  | 'rpgbot'
  | ExtraAgentUsername
  | 'meeting'
  | 'lounge'
  | 'rest'
  | 'pantry'
  | 'balcony'
  | 'cat'
  | 'server'
  | 'top';

interface Office3DSceneProps {
  profiles: AgentProfile[];
  tasks: OfficeTask[];
  finance: FinanceData;
  serverStatus: ServerStatusData;
  cameraPreset: CameraPreset;
  onCameraPresetChange: (preset: CameraPreset) => void;
  expanded: boolean;
  onToggleExpand: () => void;
  onCollapse?: () => void;
  onSelectAgent: (username: AgentUsername) => void;
  onChangeActivity?: (username: Core3DAgentUsername, activity: AgentActivity) => void;
  onPetCat?: () => void;
}

interface ScreenAnchor {
  x: number;
  y: number;
  visible: boolean;
}

interface CharacterRig {
  root: THREE.Group;
  chairGroup: THREE.Group;
  actorRoot: THREE.Group;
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
  heldRemote: THREE.Mesh;
  monitorLight: THREE.PointLight;
  deskLampLight: THREE.PointLight;
  auraRing: THREE.Mesh;
  spawnBeam: THREE.Mesh;
  pcFans: THREE.Object3D[];
  steamPuffs: THREE.Mesh[];
  screenCanvas: HTMLCanvasElement;
  screenTex: THREE.CanvasTexture;
  solidMaterials: THREE.MeshStandardMaterial[];
  presenceLevel: number;
  anchorWorldPos: THREE.Vector3;
  hitGroup: THREE.Group;
  deskSeatPos: THREE.Vector3;
  deskSeatRotY: number;
  walkPhase: number;
  roamIndex: number;
  roamPause: number;
  pathWaypoints: [number, number][];
  pathTargetX: number;
  pathTargetZ: number;
  pathReplanTimer: number;
}

const EXTRA_CAMERA_VIEWS = Object.fromEntries(
  EXTRA_AGENT_SPECS.map((s) => [s.username, { pos: s.cameraPos, target: s.cameraTarget }])
) as Record<ExtraAgentUsername, { pos: [number, number, number]; target: [number, number, number] }>;

const CAMERA_VIEWS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [11.5, 16.2, 31.5], target: [0.0, 4.4, 0.4] },
  floor1: { pos: [4.0, 9.5, 19.5], target: [0.0, 1.2, 0.2] },
  floor2: { pos: [3.5, 11.4, 16.5], target: [0.0, 5.2, -3.5] },
  floor3: { pos: [3.5, 16.2, 16.5], target: [0.0, 9.8, -2.5] },
  priz: { pos: [1.65, 2.35, 1.55], target: [0.0, 1.05, -1.25] },
  zutta: { pos: [1.1, 2.35, 0.25], target: [2.55, 1.15, -3.55] },
  rpgbot: { pos: [-1.1, 2.35, 0.25], target: [-2.55, 1.15, -3.55] },
  ...EXTRA_CAMERA_VIEWS,
  meeting: { pos: [-4.4, 3.0, -0.6], target: [-8.4, 1.05, -4.3] },
  lounge: { pos: [-4.2, 2.65, 7.2], target: [-8.6, 0.8, 3.55] },
  rest: { pos: [0.6, 3.1, 1.6], target: [0.3, 0.65, 5.85] },
  pantry: { pos: [4.4, 2.75, 5.6], target: [8.8, 0.95, 2.15] },
  balcony: { pos: [4.2, 2.8, 8.8], target: [8.3, 0.85, 6.1] },
  cat: { pos: [-0.2, 1.45, 3.45], target: [-1.85, 0.28, 1.45] },
  server: { pos: [4.8, 2.75, -0.4], target: [8.5, 1.25, -5.6] },
  top: { pos: [0.0, 30.0, 3.2], target: [0.0, 0.2, 0.0] },
};

function buildWorkstationAndCharacter(
  scene: THREE.Scene,
  who: Core3DAgentUsername,
  position: [number, number, number],
  rotationY: number
): CharacterRig {
  const isPriz = who === 'priz';
  const root = new THREE.Group();
  root.position.set(position[0], position[1], position[2]);
  root.rotation.y = rotationY;
  scene.add(root);

  const hitGroup = new THREE.Group();
  hitGroup.userData.agent = who;
  root.add(hitGroup);

  const solidMaterials: THREE.MeshStandardMaterial[] = [];
  const trackMat = (mat: THREE.MeshStandardMaterial) => {
    solidMaterials.push(mat);
    return mat;
  };

  const pcFans: THREE.Object3D[] = [];
  const steamPuffs: THREE.Mesh[] = [];

  // --- Luminous Floor Aura Ring (subtle warm-emerald architectural accent) ---
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.32, 1.41, 56),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.set(0, 0.022, -0.1);
  root.add(auraRing);

  // Spawn beam on Muse login
  const spawnBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.86, 2.45, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  spawnBeam.position.set(0, 1.22, -0.58);
  root.add(spawnBeam);

  // --- Materials (Warm Walnut, Smoked Glass, Brushed Gunmetal & Champagne Brass) ---
  const darkWalnutMat = new THREE.MeshStandardMaterial({
    color: 0x352921,
    roughness: 0.44,
    metalness: 0.1,
  });
  const glassTopMat = new THREE.MeshPhysicalMaterial({
    color: 0x201d1a,
    roughness: 0.09,
    metalness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.88,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x4b4845,
    roughness: 0.28,
    metalness: 0.84,
  });
  const darkHardwareMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.32,
    metalness: 0.65,
  });

  // --- Overhead Suspended Linear Pendant Fixture + Steel Cables ---
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x57534e, metalness: 0.8, roughness: 0.3 });
  for (const cx of [-0.62, 0.62]) {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.82, 8), cableMat);
    cable.position.set(cx, 3.3, -0.05);
    root.add(cable);
  }
  const pendantBody = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.048, 0.11), darkHardwareMat);
  pendantBody.position.set(0, 2.88, -0.05);
  root.add(pendantBody);
  const pendantLed = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.018, 0.068),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  pendantLed.position.set(0, 2.848, -0.05);
  root.add(pendantLed);

  const overheadLight = new THREE.PointLight(0xfffbeb, 2.1, 6.2);
  overheadLight.position.set(0, 2.55, 0.2);
  root.add(overheadLight);

  // --- Executive / Creator Desk Geometry ---
  const deskW = isPriz ? 2.68 : 2.5;
  const deskD = 1.08;
  const deskH = 0.78;

  // Walnut base sub-top + floating smoked-glass top
  const deskSubTop = new THREE.Mesh(new THREE.BoxGeometry(deskW - 0.06, 0.036, deskD - 0.06), darkWalnutMat);
  deskSubTop.position.set(0, deskH - 0.025, 0.25);
  deskSubTop.castShadow = true;
  deskSubTop.receiveShadow = true;
  hitGroup.add(deskSubTop);

  const deskGlassTop = new THREE.Mesh(new THREE.BoxGeometry(deskW, 0.026, deskD), glassTopMat);
  deskGlassTop.position.set(0, deskH + 0.012, 0.25);
  deskGlassTop.castShadow = true;
  deskGlassTop.receiveShadow = true;
  hitGroup.add(deskGlassTop);

  // Priz gets an L-shaped executive side return wing on the outer left!
  if (isPriz) {
    const sideWing = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.048, 1.25), darkWalnutMat);
    sideWing.position.set(-deskW / 2 - 0.28, deskH - 0.01, -0.32);
    sideWing.castShadow = true;
    sideWing.receiveShadow = true;
    root.add(sideWing);

    const wingLeg = new THREE.Mesh(new THREE.BoxGeometry(0.6, deskH - 0.04, 0.06), metalMat);
    wingLeg.position.set(-deskW / 2 - 0.28, (deskH - 0.04) / 2, -0.9);
    root.add(wingLeg);

    // Sleek stacked executive binders/tablet on Priz's side wing
    const binder1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.04, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x3b2f63, roughness: 0.5 })
    );
    binder1.position.set(-deskW / 2 - 0.28, deskH + 0.035, -0.45);
    binder1.rotation.y = 0.18;
    root.add(binder1);

    const binder2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.035, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x242430, roughness: 0.45 })
    );
    binder2.position.set(-deskW / 2 - 0.28, deskH + 0.072, -0.44);
    binder2.rotation.y = -0.1;
    root.add(binder2);
  }

  // Subtle warm-amber front edge LED diffuser
  const deskLed = new THREE.Mesh(
    new THREE.BoxGeometry(deskW - 0.08, 0.016, 0.022),
    new THREE.MeshBasicMaterial({ color: 0xd4a359 })
  );
  deskLed.position.set(0, deskH - 0.015, 0.25 + deskD / 2 + 0.006);
  root.add(deskLed);

  // Sculpted trapezoidal studio desk legs
  for (const lx of [-deskW / 2 + 0.14, deskW / 2 - 0.14]) {
    const legFront = new THREE.Mesh(new THREE.BoxGeometry(0.055, deskH, 0.055), metalMat);
    legFront.position.set(lx, deskH / 2, 0.25 + deskD / 2 - 0.1);
    legFront.castShadow = true;
    root.add(legFront);

    const legBack = new THREE.Mesh(new THREE.BoxGeometry(0.055, deskH, 0.055), metalMat);
    legBack.position.set(lx, deskH / 2, 0.25 - deskD / 2 + 0.1);
    legBack.castShadow = true;
    root.add(legBack);

    const footBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, deskD - 0.12), metalMat);
    footBar.position.set(lx, 0.02, 0.25);
    root.add(footBar);
  }

  // Leather desk mat
  const deskPad = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.012, 0.48),
    new THREE.MeshStandardMaterial({ color: 0x13131b, roughness: 0.85 })
  );
  deskPad.position.set(-0.02, deskH + 0.032, 0.14);
  root.add(deskPad);

  // Glowing RGB Mechanical Keyboard + Mouse
  const kbBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.024, 0.2), darkHardwareMat);
  kbBase.position.set(-0.08, deskH + 0.044, 0.08);
  root.add(kbBase);

  const kbGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.49, 0.15),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.55 })
  );
  kbGlow.rotation.x = -Math.PI / 2;
  kbGlow.position.set(-0.08, deskH + 0.058, 0.08);
  root.add(kbGlow);

  const mouseMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.044, 6, 10), darkHardwareMat);
  mouseMesh.rotation.x = Math.PI / 2;
  mouseMesh.position.set(0.36, deskH + 0.046, 0.1);
  root.add(mouseMesh);

  // --- Architectural Warm Desk Lamp (Warm-ivory cozy highlight contrast against violet!) ---
  const lampX = isPriz ? -1.16 : -1.06;
  const lampZ = 0.05;
  const lampGroup = new THREE.Group();
  lampGroup.position.set(lampX, deskH + 0.025, lampZ);
  root.add(lampGroup);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.024, 18), metalMat);
  lampBase.position.y = 0.012;
  lampGroup.add(lampBase);

  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.42, 10), metalMat);
  lampStem.position.set(0, 0.22, 0);
  lampStem.rotation.z = -0.12;
  lampGroup.add(lampStem);

  const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.024, 0.06), darkHardwareMat);
  lampHead.position.set(0.11, 0.42, 0);
  lampHead.rotation.z = -0.15;
  lampGroup.add(lampHead);

  const lampBulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.012, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  lampBulb.position.set(0.11, 0.405, 0);
  lampBulb.rotation.z = -0.15;
  lampGroup.add(lampBulb);

  const deskLampLight = new THREE.PointLight(0xfde68a, 1.35, 3.0);
  deskLampLight.position.set(lampX + 0.18, deskH + 0.36, lampZ + 0.1);
  root.add(deskLampLight);

  // --- Translucent Double-Sided Holographic Glass Monitors (Glows beautifully from BOTH front & camera view!) ---
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 384;
  screenCanvas.height = 192;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;

  const frontScreenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: screenTex,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    transparent: true,
    opacity: 0.96,
  });

  // Translucent back-glow hologram layer so camera sees crisp glowing UI charts through frosted glass!
  const backHoloMat = new THREE.MeshBasicMaterial({
    map: screenTex,
    transparent: true,
    opacity: 0.42,
  });

  const createHoloMonitor = (mx: number, mz: number, rotY: number, mw = 0.84, mh = 0.46) => {
    const monGroup = new THREE.Group();
    monGroup.position.set(mx, deskH + 0.025, mz);
    monGroup.rotation.y = rotY;
    root.add(monGroup);

    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.2, 12), metalMat);
    stand.position.y = 0.1;
    monGroup.add(stand);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.018, 16), metalMat);
    base.position.y = 0.009;
    monGroup.add(base);

    // Thin anodized outer border frame
    const frameEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(mw + 0.03, mh + 0.03, 0.022)),
      new THREE.LineBasicMaterial({ color: 0xd4a359, transparent: true, opacity: 0.58 })
    );
    frameEdge.position.y = 0.34;
    monGroup.add(frameEdge);

    // Frosted glass body
    const glassPane = new THREE.Mesh(
      new THREE.BoxGeometry(mw + 0.02, mh + 0.02, 0.016),
      new THREE.MeshPhysicalMaterial({
        color: 0x161326,
        roughness: 0.1,
        metalness: 0.2,
        transparent: true,
        opacity: 0.58,
      })
    );
    glassPane.position.y = 0.34;
    monGroup.add(glassPane);

    // Screen facing character
    const screenFace = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), frontScreenMat);
    screenFace.position.set(0, 0.34, -0.011);
    screenFace.rotation.y = Math.PI;
    monGroup.add(screenFace);

    // Subtle holographic display visible from camera side too!
    const cameraHoloFace = new THREE.Mesh(new THREE.PlaneGeometry(mw * 0.96, mh * 0.96), backHoloMat);
    cameraHoloFace.position.set(0, 0.34, 0.011);
    monGroup.add(cameraHoloFace);
  };

  if (isPriz) {
    createHoloMonitor(-0.88, 0.44, 0.52, 0.86, 0.46);
    createHoloMonitor(0.88, 0.44, -0.52, 0.86, 0.46);

    // Executive Ceramic Coffee Mug + Animated Rising Steam Puffs!
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.045, 0.105, 16),
      new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.25, metalness: 0.1 })
    );
    mug.position.set(0.56, deskH + 0.078, 0.26);
    root.add(mug);

    const coffeeTop = new THREE.Mesh(
      new THREE.CircleGeometry(0.044, 14),
      new THREE.MeshStandardMaterial({ color: 0x3f2414, roughness: 0.3 })
    );
    coffeeTop.rotation.x = -Math.PI / 2;
    coffeeTop.position.set(0.56, deskH + 0.128, 0.26);
    root.add(coffeeTop);

    for (let s = 0; s < 3; s++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.26 })
      );
      puff.position.set(0.56, deskH + 0.16 + s * 0.07, 0.26);
      root.add(puff);
      steamPuffs.push(puff);
    }
  } else {
    // Zutta Pro Creator Desk: Dual Holo Monitors + Tempered-Glass PC Tower w/ 3 Spinning Violet Fans + Discord Boom Mic!
    createHoloMonitor(-0.8, 0.46, 0.48, 0.78, 0.44);
    createHoloMonitor(0.68, 0.44, -0.56, 0.84, 0.48);

    // Tempered Glass PC Tower on right corner of Zutta's desk
    const pcGroup = new THREE.Group();
    pcGroup.position.set(1.06, deskH + 0.28, -0.02);
    root.add(pcGroup);

    const pcFrame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.52, 0.48), darkHardwareMat);
    pcFrame.castShadow = true;
    pcGroup.add(pcFrame);

    const pcGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.44, 0.46),
      new THREE.MeshPhysicalMaterial({
        color: 0x1d1633,
        roughness: 0.08,
        transparent: true,
        opacity: 0.42,
      })
    );
    pcGlass.rotation.y = -Math.PI / 2;
    pcGlass.position.set(-0.132, 0, 0);
    pcGroup.add(pcGlass);

    // 3 Spinning Glowing Violet Cooling Fans on the front face of Zutta's PC!
    for (let fi = 0; fi < 3; fi++) {
      const fanGroup = new THREE.Group();
      fanGroup.position.set(0, -0.15 + fi * 0.15, 0.244);
      pcGroup.add(fanGroup);

      const fanRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.056, 0.008, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0x34d399 })
      );
      fanGroup.add(fanRing);

      const bladeGroup = new THREE.Group();
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.014, 0.006),
          new THREE.MeshBasicMaterial({ color: 0x6ee7b7 })
        );
        blade.rotation.z = (b / 4) * Math.PI;
        bladeGroup.add(blade);
      }
      fanGroup.add(bladeGroup);
      pcFans.push(bladeGroup);
    }

    // Broadcast Microphone Boom Arm + Condenser Mic (for #diskusi Discord!)
    const micArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 8), metalMat);
    micArm1.position.set(-0.88, deskH + 0.22, -0.12);
    micArm1.rotation.z = -0.35;
    root.add(micArm1);

    const micArm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.36, 8), metalMat);
    micArm2.position.set(-0.66, deskH + 0.42, -0.1);
    micArm2.rotation.z = 1.15;
    root.add(micArm2);

    const micHead = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.06, 6, 10), darkHardwareMat);
    micHead.position.set(-0.48, deskH + 0.39, -0.08);
    micHead.rotation.z = 0.35;
    root.add(micHead);

    const micLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.009, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    micLed.position.set(-0.47, deskH + 0.39, -0.05);
    root.add(micLed);
  }

  // Desk ambient bounce light
  const monitorLight = new THREE.PointLight(0xfde68a, 1.5, 4.2);
  monitorLight.position.set(0, deskH + 0.52, 0.28);
  root.add(monitorLight);

  // --- Executive Ergonomic Chair ---
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0, 0, -0.58);
  hitGroup.add(chairGroup);

  const chairMat = new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.48, metalness: 0.18 });
  const chairAccentMat = new THREE.MeshStandardMaterial({
    color: 0xd4a359,
    emissive: 0x92400e,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.44, 12), metalMat);
  stem.position.y = 0.24;
  chairGroup.add(stem);

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.35), metalMat);
    spoke.position.set(Math.sin(angle) * 0.16, 0.05, Math.cos(angle) * 0.16);
    spoke.rotation.y = angle;
    chairGroup.add(spoke);
  }

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.095, 0.54), chairMat);
  seat.position.set(0, 0.48, 0.02);
  seat.castShadow = true;
  chairGroup.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.56, isPriz ? 0.88 : 0.78, 0.085), chairMat);
  backrest.position.set(0, isPriz ? 0.94 : 0.89, -0.22);
  backrest.rotation.x = -0.08;
  backrest.castShadow = true;
  chairGroup.add(backrest);

  const chairTrim = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.58, 0.095), chairAccentMat);
  chairTrim.position.set(0, 0.92, -0.225);
  chairTrim.rotation.x = -0.08;
  chairGroup.add(chairTrim);

  for (const ax of [-0.32, 0.32]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.35), metalMat);
    arm.position.set(ax, 0.72, 0.02);
    chairGroup.add(arm);
  }

  // --- Articulated World-Space 3D Character (Can walk, sit at desk/sofa, lie down, sip coffee!) ---
  const deskSeatPos = new THREE.Vector3(0, 0, -0.56);
  root.updateMatrixWorld(true);
  root.localToWorld(deskSeatPos);

  const actorRoot = new THREE.Group();
  actorRoot.position.copy(deskSeatPos);
  actorRoot.rotation.y = rotationY;
  actorRoot.userData.agent = who;
  scene.add(actorRoot);

  const hipsGroup = new THREE.Group();
  hipsGroup.position.set(0, 0.52, 0);
  actorRoot.add(hipsGroup);

  const bodyGroup = new THREE.Group();
  hipsGroup.add(bodyGroup);

  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe8bc9e, roughness: 0.46, metalness: 0.04 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c1c28, roughness: 0.48, metalness: 0.14 }));
  const outfitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isPriz ? 0x2c303a : 0x2a453e,
      roughness: 0.46,
      metalness: isPriz ? 0.16 : 0.08,
    })
  );
  const innerOutfitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isPriz ? 0xd4a359 : 0x5eead4,
      roughness: 0.48,
    })
  );
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1e2b, roughness: 0.62 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x353547, roughness: 0.38 }));

  // Articulated Legs (Hip -> Thigh -> Knee -> Shin + Shoe) so character can sit, stand, walk & lie down!
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.12, 0.02, 0);
    hipsGroup.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.25, 6, 12), pantsMat);
    thigh.position.set(0, -0.17, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.26, 6, 12), pantsMat);
    shin.position.set(0, -0.16, 0);
    shin.castShadow = true;
    knee.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.2), shoeMat);
    shoe.position.set(0, -0.34, 0.045);
    knee.add(shoe);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.195, 0.26, 8, 16), outfitMat);
  torsoMesh.scale.set(1.12, 1.0, 0.78);
  torsoMesh.position.set(0, 0.32, 0);
  torsoMesh.castShadow = true;
  bodyGroup.add(torsoMesh);

  if (isPriz) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.1, 14), innerOutfitMat);
    collar.position.set(0, 0.56, 0.01);
    bodyGroup.add(collar);

    const pin = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.016, 0.02),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xc4b5fd, emissive: 0x8b5cf6, emissiveIntensity: 0.8 }))
    );
    pin.position.set(0.11, 0.42, 0.155);
    bodyGroup.add(pin);
  } else {
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.046, 10, 20), outfitMat);
    hood.rotation.x = Math.PI / 2 + 0.18;
    hood.position.set(0, 0.52, -0.02);
    bodyGroup.add(hood);

    // Drawstrings
    for (const dx of [-0.045, 0.045]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6), innerOutfitMat);
      cord.position.set(dx, 0.41, 0.155);
      bodyGroup.add(cord);
    }

    // Studio headphones around Zutta's neck
    const hpMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16161f, roughness: 0.25, metalness: 0.6 }));
    const hpRingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc4b5fd, emissive: 0x8b5cf6, emissiveIntensity: 1.0 })
    );
    for (const hx of [-0.125, 0.125]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.042, 16), hpMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(hx, 0.5, 0.11);
      bodyGroup.add(cup);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.009, 8, 18), hpRingMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(hx + (hx > 0 ? 0.023 : -0.023), 0.5, 0.11);
      bodyGroup.add(ring);
    }
  }

  // Head + Expressive Face
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0.02);
  bodyGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 12), skinMat);
  neck.position.y = 0.02;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.176, 24, 24), skinMat);
  head.scale.set(0.95, 1.04, 0.96);
  head.position.y = 0.19;
  head.castShadow = true;
  headGroup.add(head);

  // Subtle ears
  for (const earX of [-0.165, 0.165]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), skinMat);
    ear.scale.set(0.55, 1.15, 0.8);
    ear.position.set(earX, 0.185, 0.0);
    headGroup.add(ear);
  }

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.186, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.scale.set(0.98, 1.05, 1.02);
  hairCap.position.set(0, 0.215, -0.015);
  headGroup.add(hairCap);

  const hairFront = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.062, isPriz ? 0.14 : 0.17, 6, 12),
    hairMat
  );
  hairFront.rotation.z = isPriz ? 1.32 : 1.52;
  hairFront.position.set(isPriz ? 0.03 : -0.01, 0.33, 0.095);
  headGroup.add(hairFront);

  if (!isPriz) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.125, 8), hairMat);
    tuft.position.set(0.07, 0.37, 0.06);
    tuft.rotation.z = -0.4;
    headGroup.add(tuft);
  }

  // Blinking Eyes + Eyebrows
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111118, roughness: 0.08 }));
  const eyes: THREE.Mesh[] = [];
  for (const ex of [-0.058, 0.058]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 12), eyeMat);
    eye.position.set(ex, 0.2, 0.156);
    headGroup.add(eye);
    eyes.push(eye);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.012), hairMat);
    brow.position.set(ex, 0.238, 0.158);
    headGroup.add(brow);
  }

  // Sleek metallic glasses for Priz
  if (isPriz) {
    const glassFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x20202e, metalness: 0.85, roughness: 0.18 }));
    for (const gx of [-0.062, 0.062]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.052, 0.012), glassFrameMat);
      rim.position.set(gx, 0.2, 0.175);
      headGroup.add(rim);
      const lens = new THREE.Mesh(
        new THREE.PlaneGeometry(0.072, 0.036),
        new THREE.MeshBasicMaterial({ color: 0xd8b4fe, transparent: true, opacity: 0.26 })
      );
      lens.position.set(gx, 0.2, 0.182);
      headGroup.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.012), glassFrameMat);
    bridge.position.set(0, 0.205, 0.175);
    headGroup.add(bridge);
  }

  // Articulated Arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.25, 0.47, 0.02);
    bodyGroup.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 6, 10), outfitMat);
    upper.position.set(0, -0.12, 0.04);
    upper.rotation.x = -0.35;
    upper.castShadow = true;
    shoulder.add(upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.22, 0.1);
    shoulder.add(forearm);

    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.2, 6, 10), outfitMat);
    lower.rotation.x = Math.PI / 2 - 0.15;
    lower.position.set(0, -0.02, 0.14);
    lower.castShadow = true;
    forearm.add(lower);

    // Subtle wristwatch on Priz's left wrist
    if (isPriz && side === -1) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.053, 0.022, 14), metalMat);
      watch.rotation.x = Math.PI / 2;
      watch.position.set(0, -0.032, 0.24);
      forearm.add(watch);
    }

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), skinMat);
    hand.position.set(0, -0.04, 0.28);
    forearm.add(hand);

    return { shoulder, forearm };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Held Coffee Cup (shown when sipping coffee at Pantry)
  const heldCup = new THREE.Group();
  heldCup.position.set(0, -0.02, 0.31);
  heldCup.visible = false;
  rightArm.forearm.add(heldCup);
  const cupBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.038, 0.09, 14),
    new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.25 })
  );
  heldCup.add(cupBody);
  const cupSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.043, 0.036, 14),
    new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.5 })
  );
  heldCup.add(cupSleeve);

  // Held TV Remote (shown when watching Smart TV on Sofa)
  const heldRemote = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.016, 0.13),
    new THREE.MeshStandardMaterial({ color: 0x181822, roughness: 0.3, metalness: 0.6 })
  );
  heldRemote.position.set(0, -0.03, 0.31);
  heldRemote.visible = false;
  rightArm.forearm.add(heldRemote);

  return {
    root,
    chairGroup,
    actorRoot,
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
    heldRemote,
    monitorLight,
    deskLampLight,
    auraRing,
    spawnBeam,
    pcFans,
    steamPuffs,
    screenCanvas,
    screenTex,
    solidMaterials,
    presenceLevel: 0.55,
    anchorWorldPos: new THREE.Vector3(),
    hitGroup,
    deskSeatPos,
    deskSeatRotY: rotationY,
    walkPhase: 0,
    roamIndex: 0,
    roamPause: 0,
    pathWaypoints: [],
    pathTargetX: deskSeatPos.x,
    pathTargetZ: deskSeatPos.z,
    pathReplanTimer: 0,
  };
}

/**
 * 3rd Living 3D Character & Dedicated Crimson-Gold Workstation: XIlotlle (9Router AI)
 * Placed symmetrically opposite Zutta while Priz (Bos) commands the center hero desk!
 */
function buildRpgBotCharacter(
  scene: THREE.Scene,
  position: [number, number, number],
  rotationY: number
): CharacterRig {
  const deskCenter = new THREE.Vector3(position[0], position[1], position[2]);
  const deskSeatPos = new THREE.Vector3(0, 0, -0.58)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotationY)
    .add(deskCenter);
  const root = new THREE.Group();
  root.position.copy(deskCenter);
  root.rotation.y = rotationY;
  scene.add(root);

  const hitGroup = new THREE.Group();
  hitGroup.userData.agent = 'rpgbot';
  root.add(hitGroup);

  const solidMaterials: THREE.MeshStandardMaterial[] = [];
  const trackMat = (mat: THREE.MeshStandardMaterial) => {
    solidMaterials.push(mat);
    return mat;
  };
  const pcFans: THREE.Object3D[] = [];

  // --- Crimson-Gold Floor Aura Ring ---
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.12, 1.2, 48),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.set(0, 0.024, -0.08);
  root.add(auraRing);

  const spawnBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.7, 2.3, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  spawnBeam.position.set(0, 1.15, -0.58);
  root.add(spawnBeam);

  // --- XIlotlle Dedicated Crimson-Obsidian Workstation ---
  const deskW = 2.05;
  const deskD = 0.96;
  const deskH = 0.77;
  const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x1e1820, roughness: 0.36, metalness: 0.25 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2c2530, roughness: 0.3, metalness: 0.78 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.35, metalness: 0.3 });

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(deskW, 0.045, deskD), obsidianMat);
  deskTop.position.set(0, deskH, 0.24);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  hitGroup.add(deskTop);

  // Crimson-gold front accent LED strip
  const deskLed = new THREE.Mesh(
    new THREE.BoxGeometry(deskW - 0.08, 0.018, 0.022),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e })
  );
  deskLed.position.set(0, deskH - 0.012, 0.24 + deskD / 2 + 0.008);
  root.add(deskLed);

  for (const lx of [-deskW / 2 + 0.14, deskW / 2 - 0.14]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.05, deskH, 0.05), darkMetalMat);
    legF.position.set(lx, deskH / 2, 0.24 + deskD / 2 - 0.1);
    legF.castShadow = true;
    root.add(legF);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.05, deskH, 0.05), darkMetalMat);
    legB.position.set(lx, deskH / 2, 0.24 - deskD / 2 + 0.1);
    legB.castShadow = true;
    root.add(legB);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, deskD - 0.12), darkMetalMat);
    foot.position.set(lx, 0.018, 0.24);
    root.add(foot);
  }

  // Live Ultrawide Curved-Look Monitor (9Router AI HUD)
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 384;
  screenCanvas.height = 192;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;

  const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.05), darkMetalMat);
  monStand.position.set(-0.08, deskH + 0.14, 0.52);
  root.add(monStand);
  const monBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.18), darkMetalMat);
  monBase.position.set(-0.08, deskH + 0.03, 0.52);
  root.add(monBase);

  const monFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.48, 0.04), darkMetalMat);
  monFrame.position.set(-0.08, deskH + 0.39, 0.48);
  monFrame.castShadow = true;
  hitGroup.add(monFrame);

  const monDisplay = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 0.42),
    new THREE.MeshBasicMaterial({ map: screenTex })
  );
  monDisplay.position.set(-0.08, deskH + 0.39, 0.458);
  monDisplay.rotation.y = Math.PI;
  root.add(monDisplay);

  // Mechanical RGB Keyboard & Mouse
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.14), darkMetalMat);
  kb.position.set(-0.08, deskH + 0.032, 0.06);
  root.add(kb);
  const kbGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.008, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xfb7185 })
  );
  kbGlow.position.set(-0.08, deskH + 0.044, 0.06);
  root.add(kbGlow);
  const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.022, 0.1), darkMetalMat);
  mouse.position.set(0.24, deskH + 0.032, 0.06);
  root.add(mouse);

  // Compact Crimson-Gold RGB PC Tower on Right Side of Desk
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.44), darkMetalMat);
  tower.position.set(0.76, deskH + 0.23, 0.28);
  tower.castShadow = true;
  root.add(tower);
  const fanMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.012, 8, 16),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e })
  );
  fanMesh.position.set(0.648, deskH + 0.26, 0.28);
  fanMesh.rotation.y = Math.PI / 2;
  root.add(fanMesh);
  pcFans.push(fanMesh);

  // Ergonomic Crimson-Obsidian Chair
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0, 0, -0.58);
  root.add(chairGroup);

  const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.04, 14), darkMetalMat);
  chairBase.position.y = 0.04;
  chairGroup.add(chairBase);
  const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 10), darkMetalMat);
  chairStem.position.y = 0.25;
  chairGroup.add(chairStem);
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.075, 0.46), obsidianMat);
  chairSeat.position.y = 0.47;
  chairSeat.castShadow = true;
  chairGroup.add(chairSeat);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.075), crimsonMat);
  chairBack.position.set(0, 0.8, -0.2);
  chairBack.rotation.x = -0.1;
  chairBack.castShadow = true;
  chairGroup.add(chairBack);

  const monitorLight = new THREE.PointLight(0xfb7185, 1.2, 4.2);
  monitorLight.position.set(-0.08, deskH + 0.55, 0.22);
  root.add(monitorLight);
  const deskLampLight = new THREE.PointLight(0xfde68a, 1.1, 4.0);
  deskLampLight.position.set(-0.75, deskH + 0.72, 0.25);
  root.add(deskLampLight);

  const actorRoot = new THREE.Group();
  actorRoot.position.copy(deskSeatPos);
  actorRoot.userData.agent = 'rpgbot';
  scene.add(actorRoot);

  const hipsGroup = new THREE.Group();
  hipsGroup.position.set(0, 0.52, 0);
  actorRoot.add(hipsGroup);

  const bodyGroup = new THREE.Group();
  hipsGroup.add(bodyGroup);

  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2b698, roughness: 0.48 }));
  const hoodieMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b1434, roughness: 0.48, metalness: 0.12 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.72 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x18151f, roughness: 0.65 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.4 }));
  const hoodBackMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4c0d24, roughness: 0.55 }));

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.12, 0.02, 0);
    hipsGroup.add(hip);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.25, 6, 12), pantsMat);
    thigh.position.set(0, -0.17, 0);
    thigh.castShadow = true;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    hip.add(knee);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.26, 6, 12), pantsMat);
    shin.position.set(0, -0.16, 0);
    shin.castShadow = true;
    knee.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.2), shoeMat);
    shoe.position.set(0, -0.34, 0.045);
    knee.add(shoe);
    return { hip, knee };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.3, 8, 16), hoodieMat);
  torsoMesh.position.y = 0.31;
  torsoMesh.scale.set(1.12, 1.0, 0.78);
  torsoMesh.castShadow = true;
  bodyGroup.add(torsoMesh);

  // Gold RPG Guild chest emblem
  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), goldMat);
  emblem.position.set(0, 0.36, 0.15);
  bodyGroup.add(emblem);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.66, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 18, 18), skinMat);
  head.position.y = 0.13;
  head.castShadow = true;
  headGroup.add(head);

  // RPG Hood shell around head
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.72), hoodBackMat);
  hood.position.set(0, 0.14, -0.02);
  hood.rotation.x = -0.32;
  headGroup.add(hood);

  // Glowing Amber Cyber-RPG Visor
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.065, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x1c0d16, roughness: 0.2, metalness: 0.8 })
  );
  visor.position.set(0, 0.145, 0.13);
  headGroup.add(visor);

  const eyes: THREE.Mesh[] = [];
  for (const ex of [-0.052, 0.052]) {
    const eye = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.024, 0.015),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    eye.position.set(ex, 0.145, 0.16);
    headGroup.add(eye);
    eyes.push(eye);
  }

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.24, 0.46, 0.02);
    bodyGroup.add(shoulder);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.2, 6, 10), hoodieMat);
    upper.position.set(0, -0.12, 0.04);
    upper.rotation.x = -0.35;
    upper.castShadow = true;
    shoulder.add(upper);
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.22, 0.1);
    shoulder.add(forearm);
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.2, 6, 10), hoodieMat);
    lower.rotation.x = Math.PI / 2 - 0.15;
    lower.position.set(0, -0.02, 0.14);
    forearm.add(lower);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), skinMat);
    hand.position.set(0, -0.04, 0.27);
    forearm.add(hand);
    return { shoulder, forearm };
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const heldCup = new THREE.Group();
  heldCup.position.set(0, -0.02, 0.3);
  heldCup.visible = false;
  rightArm.forearm.add(heldCup);
  heldCup.add(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.038, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.25 })
    )
  );

  const heldRemote = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.024, 0.065),
    new THREE.MeshStandardMaterial({ color: 0x181822, roughness: 0.3, metalness: 0.7 })
  );
  heldRemote.position.set(0, -0.03, 0.3);
  heldRemote.visible = false;
  rightArm.forearm.add(heldRemote);

  return {
    root,
    chairGroup,
    actorRoot,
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
    heldRemote,
    monitorLight,
    deskLampLight,
    auraRing,
    spawnBeam,
    pcFans,
    steamPuffs: [],
    screenCanvas,
    screenTex,
    solidMaterials,
    presenceLevel: 0.7,
    anchorWorldPos: new THREE.Vector3(),
    hitGroup,
    deskSeatPos,
    deskSeatRotY: rotationY,
    walkPhase: 0,
    roamIndex: 0,
    roamPause: 0,
    pathWaypoints: [],
    pathTargetX: deskSeatPos.x,
    pathTargetZ: deskSeatPos.z,
    pathReplanTimer: 0,
  };
}

export function Office3DScene({
  profiles,
  tasks,
  finance,
  serverStatus,
  cameraPreset,
  onCameraPresetChange,
  expanded,
  onToggleExpand,
  onCollapse,
  onSelectAgent,
  onChangeActivity,
  onPetCat,
}: Office3DSceneProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ profiles, tasks, finance, serverStatus });
  stateRef.current = { profiles, tasks, finance, serverStatus };
  const onPetCatRef = useRef(onPetCat);
  onPetCatRef.current = onPetCat;
  const idleStartRef = useRef<Record<Core3DAgentUsername, number | null>>({ priz: null, zutta: null, rpgbot: null });
  const wasWorkingRef = useRef<Record<Core3DAgentUsername, boolean>>({ priz: false, zutta: false, rpgbot: false });

  const [isFullscreen3D, setIsFullscreen3D] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const autoOrbitRef = useRef(false);
  autoOrbitRef.current = autoOrbit;
  const [activityAgent, setActivityAgent] = useState<Core3DAgentUsername>('priz');
  const [liveActivities, setLiveActivities] = useState<Record<Core3DAgentUsername, ResolvedActivity>>({
    priz: 'sofa_tv',
    zutta: 'gaming',
    rpgbot: 'gaming',
  });
  const liveActivitiesRef = useRef<Record<Core3DAgentUsername, ResolvedActivity>>({
    priz: 'sofa_tv',
    zutta: 'gaming',
    rpgbot: 'gaming',
  });

  const toggleFullscreen3D = () => {
    if (!isFullscreen3D) {
      setIsFullscreen3D(true);
      const el = sectionRef.current as (HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }) | null;
      if (el) {
        try {
          if (typeof el.requestFullscreen === 'function') {
            void el.requestFullscreen().catch(() => {});
          } else if (typeof el.webkitRequestFullscreen === 'function') {
            void el.webkitRequestFullscreen();
          }
        } catch {
          // CSS fixed inset-0 fallback still gives true fullscreen on iOS / Android WebView
        }
      }
    } else {
      setIsFullscreen3D(false);
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        void document.exitFullscreen().catch(() => {});
      }
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen3D(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen3D) {
        setIsFullscreen3D(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen3D]);

  const targetCameraRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    lerping: boolean;
  }>({
    pos: new THREE.Vector3(...CAMERA_VIEWS.overview.pos),
    target: new THREE.Vector3(...CAMERA_VIEWS.overview.target),
    lerping: false,
  });

  const onSelectAgentRef = useRef(onSelectAgent);
  onSelectAgentRef.current = onSelectAgent;

  const [hoveredAgent, setHoveredAgent] = useState<AgentUsername | null>(null);
  const [showAllBubbles, setShowAllBubbles] = useState(true);
  const [activeFloor, setActiveFloor] = useState<'all' | 1 | 2 | 3>('all');
  const activeFloorRef = useRef<'all' | 1 | 2 | 3>('all');
  activeFloorRef.current = activeFloor;
  const [extraAnchors, setExtraAnchors] = useState<Record<string, ScreenAnchor>>({});
  const [anchors, setAnchors] = useState<{
    priz: ScreenAnchor;
    zutta: ScreenAnchor;
    rpgbot: ScreenAnchor;
    server: ScreenAnchor;
  }>({
    priz: { x: 0, y: 0, visible: false },
    zutta: { x: 0, y: 0, visible: false },
    rpgbot: { x: 0, y: 0, visible: false },
    server: { x: 0, y: 0, visible: false },
  });

  useEffect(() => {
    // Auto-reveal upper floors when user focuses an upstairs agent or rooftop preset
    if (cameraPreset === 'floor3' || cameraPreset === 'admin_sosmed' || cameraPreset === 'pencari_desain') {
      setActiveFloor((cur) => (cur === 1 || cur === 2 ? 'all' : cur));
    } else if (
      cameraPreset === 'floor2' ||
      cameraPreset === 'sinsuke' ||
      cameraPreset === 'kachina' ||
      cameraPreset === 'astrez' ||
      cameraPreset === 'morry' ||
      cameraPreset === 'kenzaki'
    ) {
      setActiveFloor((cur) => (cur === 1 ? 2 : cur));
    }
    const view = CAMERA_VIEWS[cameraPreset];
    targetCameraRef.current.pos.set(...view.pos);
    targetCameraRef.current.target.set(...view.target);
    targetCameraRef.current.lerping = true;
  }, [cameraPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050812);
    scene.fog = new THREE.FogExp2(0x050812, 0.0042);

    const computeCameraFov = (w: number, h: number) => {
      const aspect = Math.max(0.35, w / Math.max(1, h));
      return aspect < 1 ? Math.min(62, Math.round(39 / Math.pow(aspect, 0.65))) : 39;
    };

    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(
      computeCameraFov(initW, initH),
      initW / initH,
      0.1,
      180
    );
    camera.position.set(...CAMERA_VIEWS.overview.pos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.setSize(initW, initH, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    container.appendChild(renderer.domElement);

    // Real PBR Studio Reflections (Blender Eevee / Cycles feel on glass, metal, & chrome!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_VIEWS.overview.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.6;
    controls.maxDistance = 85.0;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minPolarAngle = 0.18;
    controls.autoRotateSpeed = 0.78;

    const stopLerp = () => {
      targetCameraRef.current.lerping = false;
    };
    controls.addEventListener('start', stopLerp);

    // --- Warm Luxury Architectural Studio Lighting (23.0m x 15.6m 7-Room Floorplan) ---
    const hemiLight = new THREE.HemisphereLight(0xfff7ed, 0x1c1917, 1.28);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbf2, 1.9);
    keyLight.position.set(12.5, 24.5, 16.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 75;
    keyLight.shadow.camera.left = -26;
    keyLight.shadow.camera.right = 26;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const windowRimLeft = new THREE.PointLight(0x93c5fd, 2.3, 24);
    windowRimLeft.position.set(-10.2, 3.6, -0.5);
    scene.add(windowRimLeft);

    const warmRimRight = new THREE.PointLight(0xfde68a, 2.8, 24);
    warmRimRight.position.set(8.2, 3.8, -0.8);
    scene.add(warmRimRight);

    const frontFill = new THREE.DirectionalLight(0xfef3c7, 0.62);
    frontFill.position.set(-3, 7, 13);
    scene.add(frontFill);

    const blenderGrid = new THREE.GridHelper(90, 90, 0x1e293b, 0x0c111f);
    blenderGrid.position.y = -0.27;
    scene.add(blenderGrid);

    const floorTex = createFloorTexture();
    const rugTex = createRugTexture();
    const skylineTex = createSkylineTexture();

    floorTex.repeat.set(6, 4);
    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(32.0, 0.24, 17.0),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.36,
        metalness: 0.14,
      })
    );
    floorSlab.position.set(0, -0.12, 0.7);
    floorSlab.receiveShadow = true;
    scene.add(floorSlab);

    const slabEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(32.04, 0.25, 17.04)),
      new THREE.LineBasicMaterial({ color: 0xd4a359, transparent: true, opacity: 0.48 })
    );
    slabEdge.position.set(0, -0.12, 0.7);
    scene.add(slabEdge);

    // Main Workspace Center Carpet
    const rugMesh = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.02, 5.2),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92, metalness: 0.02 })
    );
    rugMesh.position.set(0, 0.01, -3.5);
    rugMesh.receiveShadow = true;
    scene.add(rugMesh);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1b1917, roughness: 0.62, metalness: 0.1 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(32.0, 4.1, 0.16), wallMat);
    backWall.position.set(0, 2.05, -7.72);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const slatMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.52, metalness: 0.08 });
    for (let sx = -15.6; sx <= 15.6; sx += 0.26) {
      // Leave clean cutouts for Meeting Whiteboard (-10.1..-6.7) and Main Live Command Screen (-2.4..+2.4)
      if ((sx > -10.1 && sx < -6.7) || (sx > -2.4 && sx < 2.4)) continue;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.8, 0.08), slatMat);
      slat.position.set(sx, 1.95, -7.6);
      slat.castShadow = true;
      slat.receiveShadow = true;
      scene.add(slat);
    }

    const coveLightTop = new THREE.Mesh(
      new THREE.BoxGeometry(31.4, 0.042, 0.045),
      new THREE.MeshBasicMaterial({ color: 0xfde68a })
    );
    coveLightTop.position.set(0, 3.92, -7.58);
    scene.add(coveLightTop);

    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(31.9, 0.09, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.4, metalness: 0.5 })
    );
    baseboard.position.set(0, 0.045, -7.62);
    scene.add(baseboard);

    const beamMat = new THREE.MeshStandardMaterial({ color: 0x221f1d, roughness: 0.4, metalness: 0.6 });
    const topBeamBack = new THREE.Mesh(new THREE.BoxGeometry(32.0, 0.16, 0.22), beamMat);
    topBeamBack.position.set(0, 4.02, -7.65);
    scene.add(topBeamBack);

    const topBeamLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 17.0), beamMat);
    topBeamLeft.position.set(-15.92, 7.97, 0.7);
    scene.add(topBeamLeft);

    // Full 2-story panoramic night-city skyline along West outer facade (X = -15.92)
    const skylinePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(16.8, 7.8),
      new THREE.MeshBasicMaterial({ map: skylineTex })
    );
    skylinePlane.rotation.y = Math.PI / 2;
    skylinePlane.position.set(-16.08, 3.95, 0.7);
    scene.add(skylinePlane);

    const windowGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 7.8, 16.8),
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: 0.2,
        clearcoat: 1.0,
      })
    );
    windowGlass.position.set(-15.92, 3.95, 0.7);
    scene.add(windowGlass);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.35, metalness: 0.72 });
    for (const mz of [-7.6, -4.2, -0.8, 2.6, 6.0, 9.1]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 7.95, 0.09), frameMat);
      mullion.position.set(-15.92, 3.97, mz);
      scene.add(mullion);
    }
    const windowSill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 16.9), frameMat);
    windowSill.position.set(-15.9, 0.05, 0.7);
    scene.add(windowSill);

    const wallCanvas = document.createElement('canvas');
    wallCanvas.width = 768;
    wallCanvas.height = 320;
    const wallTex = new THREE.CanvasTexture(wallCanvas);
    wallTex.colorSpace = THREE.SRGBColorSpace;
    drawWallBoardCanvas(
      wallCanvas,
      stateRef.current.profiles,
      stateRef.current.tasks,
      stateRef.current.finance,
      stateRef.current.serverStatus
    );
    wallTex.needsUpdate = true;

    const wallScreenFrame = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 1.88, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.28, metalness: 0.76 })
    );
    wallScreenFrame.position.set(0, 2.58, -7.52);
    scene.add(wallScreenFrame);

    const wallScreenFace = new THREE.Mesh(
      new THREE.PlaneGeometry(4.32, 1.72),
      new THREE.MeshStandardMaterial({
        map: wallTex,
        emissive: 0xffffff,
        emissiveMap: wallTex,
        emissiveIntensity: 0.88,
        roughness: 0.18,
      })
    );
    wallScreenFace.position.set(0, 2.58, -7.466);
    scene.add(wallScreenFace);

    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(-4.35, 0, -7.12);
    scene.add(shelfGroup);

    const shelfFrameMat = new THREE.MeshStandardMaterial({ color: 0x2c241e, roughness: 0.45, metalness: 0.25 });
    const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.4, 0.06), shelfFrameMat);
    shelfBack.position.set(0, 1.2, -0.2);
    shelfGroup.add(shelfBack);
    for (const sx of [-0.85, 0.85]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.4, 0.44), shelfFrameMat);
      side.position.set(sx, 1.2, 0);
      shelfGroup.add(side);
    }
    for (const sy of [0.06, 0.8, 1.56, 2.34]) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.44), shelfFrameMat);
      plank.position.set(0, sy, 0);
      shelfGroup.add(plank);
      if (sy > 0.1 && sy < 2.2) {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.015, 0.02),
          new THREE.MeshBasicMaterial({ color: 0xfde68a })
        );
        strip.position.set(0, sy - 0.032, -0.15);
        shelfGroup.add(strip);
      }
    }
    const bookColors = [0x92400e, 0x334155, 0x1e3a5f, 0x065f46, 0x44403c, 0xb45309];
    bookColors.forEach((col, idx) => {
      const bh = 0.24 + (idx % 3) * 0.05;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, bh, 0.24),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })
      );
      book.position.set(-0.56 + idx * 0.105, 0.82 + bh / 2, 0.02);
      shelfGroup.add(book);
    });
    const crystalTrophy = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: 0xd97706,
        emissiveIntensity: 0.65,
        roughness: 0.12,
        metalness: 0.5,
      })
    );
    crystalTrophy.position.set(0.18, 1.84, 0.02);
    shelfGroup.add(crystalTrophy);

    const plantGroup = new THREE.Group();
    plantGroup.position.set(-10.55, 0, -6.7);
    scene.add(plantGroup);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.28, 0.56, 20),
      new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.48, metalness: 0.14 })
    );
    pot.position.y = 0.28;
    pot.castShadow = true;
    plantGroup.add(pot);

    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x1f6e50, roughness: 0.52 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x2b8a66, roughness: 0.55 });
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const tier = i % 2;
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.82 + tier * 0.24, 7),
        tier === 0 ? leafMat1 : leafMat2
      );
      leaf.position.set(Math.cos(ang) * (0.16 + tier * 0.09), 0.86 + tier * 0.18, Math.sin(ang) * (0.16 + tier * 0.09));
      leaf.rotation.z = -Math.cos(ang) * (0.42 + tier * 0.14);
      leaf.rotation.x = Math.sin(ang) * (0.42 + tier * 0.14);
      leaf.castShadow = true;
      plantGroup.add(leaf);
    }

    buildArchitecturalPartitions(scene);
    const loungeHandles = buildLoungeAndTvZone(scene);
    const coffeeHandles = buildCoffeeBarZone(scene);
    const extraRooms = buildExpandedRooms(scene);
    const floor2Group = buildSecondFloor(scene);
    const thirdFloorHandles = buildThirdFloorAndStreet(scene);
    const catRig: OfficeCatRig = buildOfficeCat(scene);

    const serverGroup = new THREE.Group();
    serverGroup.position.set(8.85, 0, -6.15);
    serverGroup.rotation.y = -0.22;
    scene.add(serverGroup);

    const serverPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.08, 1.24),
      new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.4, metalness: 0.6 })
    );
    serverPlinth.position.y = 0.04;
    serverGroup.add(serverPlinth);

    const rackCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.25, 0.96),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.32, metalness: 0.76 })
    );
    rackCabinet.position.y = 1.2;
    rackCabinet.castShadow = true;
    serverGroup.add(rackCabinet);

    const rackEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.12, 2.27, 0.98)),
      new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.35 })
    );
    rackEdge.position.y = 1.2;
    serverGroup.add(rackEdge);

    const serverLeds: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < 6; i++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.94, 0.21, 0.045),
        new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.35, metalness: 0.7 })
      );
      blade.position.set(0, 0.46 + i * 0.295, 0.485);
      serverGroup.add(blade);

      const ledMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      serverLeds.push(ledMat);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.034, 0.022), ledMat);
      led.position.set(-0.28, 0.46 + i * 0.295, 0.51);
      serverGroup.add(led);

      const ledCyan = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.034, 0.022),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
      );
      ledCyan.position.set(0.32, 0.46 + i * 0.295, 0.51);
      serverGroup.add(ledCyan);
    }

    const serverLight = new THREE.PointLight(0x22c55e, 1.5, 6.2);
    serverLight.position.set(8.3, 1.6, -4.8);
    scene.add(serverLight);

    const moteCount = 85;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 21.5;
      motePos[i * 3 + 1] = 0.4 + Math.random() * 3.4;
      motePos[i * 3 + 2] = -7.0 + Math.random() * 14.0;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xfef3c7,
        size: 0.042,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );
    scene.add(motes);

    const prizRig = buildWorkstationAndCharacter(scene, 'priz', [0.0, 0, -1.25], 0);
    const zuttaRig = buildWorkstationAndCharacter(scene, 'zutta', [2.55, 0, -3.55], -0.16);
    const rpgRig = buildRpgBotCharacter(scene, [-2.55, 0, -3.55], 0.16);
    const extraRigs = buildExtraAgents(scene);
    const extraPickables = extraRigs.flatMap((r) => [r.hitGroup, r.actorRoot]);

    const resolveDeskCollision = resolveWorldCollision;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const pickTarget = (clientX: number, clientY: number): AgentUsername | 'cat' | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        [
          prizRig.hitGroup,
          zuttaRig.hitGroup,
          rpgRig.hitGroup,
          prizRig.actorRoot,
          zuttaRig.actorRoot,
          rpgRig.actorRoot,
          ...extraPickables,
          catRig.hitGroup,
        ],
        true
      );
      if (hits.length === 0) return null;
      let curr: THREE.Object3D | null = hits[0].object;
      while (curr) {
        if (typeof curr.userData?.agent === 'string') {
          return curr.userData.agent as AgentUsername;
        }
        if (curr.userData?.cat === 'mochi') {
          return 'cat';
        }
        curr = curr.parent;
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const picked = pickTarget(e.clientX, e.clientY);
      setHoveredAgent(picked && picked !== 'cat' ? picked : null);
      renderer.domElement.style.cursor = picked ? 'pointer' : 'grab';
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const picked = pickTarget(e.clientX, e.clientY);
      if (picked === 'cat') onPetCatRef.current?.();
      else if (picked) onSelectAgentRef.current(picked);
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.fov = computeCameraFov(w, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    // --- Animation Loop ---
    const clock = new THREE.Clock();
    let rafId = 0;
    let lastCanvasRedraw = 0;
    let lastAnchorUpdate = 0;
    const projVec = new THREE.Vector3();

    const lerpAngle = (a: number, b: number, alpha: number) => {
      let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return a + diff * alpha;
    };

    const animateCat = (cat: OfficeCatRig, t: number, dt: number) => {
      const blink = (t + 1.1) % 4.6;
      const eyeScaleY = cat.state === 'nap' ? 0.14 : blink > 4.45 ? 0.12 : 1.0;
      for (const eye of cat.eyes) eye.scale.y = eyeScaleY;

      cat.tailSegments.forEach((seg, idx) => {
        const speed = cat.state === 'nap' ? 1.2 : cat.state === 'walk' ? 4.2 : 2.1;
        const amp = cat.state === 'nap' ? 0.12 : 0.24;
        seg.rotation.z = Math.sin(t * speed - idx * 0.7) * amp;
        seg.rotation.x = idx === 0 ? (cat.state === 'nap' ? -1.1 : -0.35) : -0.18;
      });

      cat.stateTimer += dt;

      if (cat.state === 'walk') {
        const wp = CAT_WAYPOINTS[cat.waypointIndex % CAT_WAYPOINTS.length];
        const dx = wp[0] - cat.root.position.x;
        const dz = wp[1] - cat.root.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.14) {
          cat.state = cat.waypointIndex === 0 ? 'nap' : 'sit';
          cat.stateTimer = 0;
        } else {
          const step = Math.min(dist, 0.72 * dt);
          cat.root.position.x += (dx / dist) * step;
          cat.root.position.z += (dz / dist) * step;
          const heading = Math.atan2(dx, dz);
          cat.root.rotation.y = lerpAngle(cat.root.rotation.y, heading, Math.min(1, dt * 6));
          cat.walkPhase += dt * 8.5;

          const s = Math.sin(cat.walkPhase);
          cat.bodyGroup.position.y += (0.2 + Math.abs(s) * 0.015 - cat.bodyGroup.position.y) * Math.min(1, dt * 10);
          cat.paws[0].rotation.x = s * 0.55;
          cat.paws[3].rotation.x = s * 0.55;
          cat.paws[1].rotation.x = -s * 0.55;
          cat.paws[2].rotation.x = -s * 0.55;
          cat.headGroup.rotation.y = Math.sin(t * 1.4) * 0.15;
          cat.headGroup.rotation.x = 0;
        }
      } else if (cat.state === 'nap') {
        cat.bodyGroup.position.y += (0.11 - cat.bodyGroup.position.y) * Math.min(1, dt * 6);
        cat.bodyGroup.scale.y = 0.88 + Math.sin(t * 1.6) * 0.04;
        cat.headGroup.rotation.x = 0.35;
        cat.headGroup.rotation.y = 0.35;
        for (const p of cat.paws) p.rotation.x = 0.45;
        if (cat.stateTimer > 16) {
          cat.bodyGroup.scale.y = 1;
          cat.waypointIndex = (cat.waypointIndex + 1) % CAT_WAYPOINTS.length;
          cat.state = 'walk';
          cat.stateTimer = 0;
        }
      } else {
        cat.bodyGroup.position.y += (0.18 - cat.bodyGroup.position.y) * Math.min(1, dt * 6);
        cat.headGroup.rotation.y = Math.sin(t * 0.9) * 0.42;
        cat.headGroup.rotation.x = -0.14;
        for (const p of cat.paws) p.rotation.x = 0;
        if (cat.stateTimer > 7.5) {
          cat.waypointIndex = (cat.waypointIndex + 1) % CAT_WAYPOINTS.length;
          cat.state = 'walk';
          cat.stateTimer = 0;
        }
      }
    };

    const getIdleElapsed = (who: Core3DAgentUsername, profile: AgentProfile | undefined, t: number): number => {
      if (!profile || !profile.isConnected) {
        wasWorkingRef.current[who] = false;
        idleStartRef.current[who] = null;
        return CHAIR_REST_GRACE_SEC + 1;
      }
      if (isActivelyWorkingTask(profile)) {
        wasWorkingRef.current[who] = true;
        idleStartRef.current[who] = null;
        return 0;
      }
      // Only rest briefly at the desk chair when transitioning straight from real work -> idle;
      // if already idle on page load, chill freely around all rooms immediately!
      if (!wasWorkingRef.current[who]) {
        return CHAIR_REST_GRACE_SEC + 1;
      }
      if (idleStartRef.current[who] === null) {
        idleStartRef.current[who] = t;
      }
      return Math.max(0, t - idleStartRef.current[who]!);
    };

    const animateCharacter = (
      rig: CharacterRig,
      who: Core3DAgentUsername,
      profile: AgentProfile | undefined,
      otherActivity: ResolvedActivity,
      idleElapsedSec: number,
      t: number,
      dt: number
    ): ResolvedActivity => {
      const status = profile?.status || 'offline';
      const isLive = Boolean(profile?.isConnected);
      const activity = resolveEffectiveActivity(profile, who, t, idleElapsedSec);

      // Keep characters clearly visible (0.58) when offline/resting, full 1.0 solid when live
      const targetPresence = isLive ? 1 : 0.58;
      rig.presenceLevel += (targetPresence - rig.presenceLevel) * Math.min(1, dt * 5);

      const isGhost = rig.presenceLevel < 0.92;
      for (const m of rig.solidMaterials) {
        m.transparent = isGhost;
        m.opacity = rig.presenceLevel;
      }

      const beamMat = rig.spawnBeam.material as THREE.MeshBasicMaterial;
      const transitionDelta = Math.abs(targetPresence - rig.presenceLevel);
      beamMat.opacity = transitionDelta > 0.03 ? Math.min(0.32, transitionDelta * 0.7) : 0;

      // Natural chest breathing + blinking (peaceful closed/relaxed eyes when lying down)
      rig.torsoMesh.scale.y = 1.0 + Math.sin(t * (activity === 'lying' ? 1.25 : 2.1) + (who === 'priz' ? 0 : 1.7)) * 0.024;
      const blinkCycle = (t + (who === 'priz' ? 0.5 : 2.3)) % 4.2;
      const blinkScale = activity === 'lying' ? 0.16 : blinkCycle > 4.04 ? 0.12 : 1.0;
      for (const eye of rig.eyes) {
        eye.scale.y = blinkScale;
      }

      // Spin Zutta's 3 illuminated PC cooling fans continuously
      for (const fan of rig.pcFans) {
        fan.rotation.z -= dt * (isLive && activity === 'working' ? 7.5 : 2.0);
      }

      // Animate Priz's desk espresso steam wisps
      rig.steamPuffs.forEach((puff, idx) => {
        const cycle = (t * 0.55 + idx * 0.33) % 1;
        puff.position.y = 0.78 + 0.14 + cycle * 0.22;
        puff.scale.setScalar(0.75 + cycle * 0.65);
        (puff.material as THREE.MeshBasicMaterial).opacity =
          isLive && activity === 'working' ? Math.sin(cycle * Math.PI) * 0.28 : 0.05;
      });

      const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
      if (isLive && status === 'active') {
        auraMat.color.setHex(0x34d399);
        auraMat.opacity = 0.28 + Math.sin(t * 2.2) * 0.08;
        rig.monitorLight.color.setHex(0xfde68a);
        rig.monitorLight.intensity = activity === 'working' ? 1.55 + Math.sin(t * 2.8) * 0.16 : 0.7;
        rig.deskLampLight.intensity = 1.5;
      } else if (isLive && status === 'waiting') {
        auraMat.color.setHex(0xf59e0b);
        auraMat.opacity = 0.26 + Math.sin(t * 1.6) * 0.08;
        rig.monitorLight.color.setHex(0xf59e0b);
        rig.monitorLight.intensity = 0.85;
        rig.deskLampLight.intensity = 1.0;
      } else {
        auraMat.color.setHex(0x3f3f46);
        auraMat.opacity = 0.12;
        rig.monitorLight.intensity = 0.22;
        rig.deskLampLight.intensity = 0.45;
      }

      let targetX = rig.deskSeatPos.x;
      let targetZ = rig.deskSeatPos.z;
      let targetRotY = rig.deskSeatRotY;

      const usingSofaForLying = activity === 'lying' && who === 'zutta' && otherActivity === 'lying';

      if (activity === 'working' || activity === 'chair_rest') {
        targetX = rig.deskSeatPos.x;
        targetZ = rig.deskSeatPos.z;
        targetRotY = rig.deskSeatRotY;
      } else if (activity === 'sofa_tv') {
        if (who === 'priz') {
          targetX = -9.72;
          targetZ = 2.55;
          targetRotY = Math.PI / 2 - 0.1;
        } else if (who === 'zutta') {
          targetX = -9.72;
          targetZ = 3.75;
          targetRotY = Math.PI / 2 - 0.1;
        } else {
          targetX = -8.1;
          targetZ = 5.35;
          targetRotY = 2.3;
        }
      } else if (activity === 'lying') {
        if (who === 'zutta' || usingSofaForLying) {
          targetX = -9.72;
          targetZ = 3.45;
          targetRotY = Math.PI / 2;
        } else if (who === 'rpgbot') {
          targetX = -0.35;
          targetZ = 5.85;
          targetRotY = 0;
        } else {
          targetX = -1.65;
          targetZ = 5.85;
          targetRotY = 0;
        }
      } else if (activity === 'gaming') {
        if (who === 'priz') {
          targetX = 1.25;
          targetZ = 5.38;
          targetRotY = 0.25;
        } else if (who === 'zutta') {
          targetX = 3.05;
          targetZ = 5.48;
          targetRotY = -0.32;
        } else {
          targetX = 2.15;
          targetZ = 5.38;
          targetRotY = 0;
        }
      } else if (activity === 'coffee') {
        if (who === 'priz') {
          targetX = 8.85;
          targetZ = 1.15;
          targetRotY = Math.PI / 2;
        } else if (who === 'zutta') {
          targetX = 8.85;
          targetZ = 2.85;
          targetRotY = Math.PI / 2;
        } else {
          targetX = 7.25;
          targetZ = 2.0;
          targetRotY = Math.PI / 2;
        }
      } else if (activity === 'balcony') {
        targetX = who === 'priz' ? 7.35 : who === 'zutta' ? 8.45 : 9.55;
        targetZ = 6.45;
        targetRotY = Math.PI;
      } else if (activity === 'meeting') {
        if (who === 'priz') {
          targetX = -9.05;
          targetZ = -3.25;
          targetRotY = Math.PI;
        } else if (who === 'zutta') {
          targetX = -7.75;
          targetZ = -5.35;
          targetRotY = 0;
        } else {
          targetX = -9.05;
          targetZ = -5.35;
          targetRotY = 0;
        }
      } else if (activity === 'server') {
        targetX = who === 'priz' ? 7.65 : who === 'zutta' ? 8.85 : 9.85;
        targetZ = who === 'rpgbot' ? -4.15 : -4.65;
        targetRotY = Math.PI;
      } else if (activity === 'cat') {
        // 3 distinct spots around Mochi the Cat so nobody overlaps while petting!
        const offsetX = who === 'priz' ? -0.78 : who === 'zutta' ? 0.78 : 0.0;
        const offsetZ = who === 'rpgbot' ? -0.78 : 0.42;
        targetX = catRig.root.position.x + offsetX;
        targetZ = catRig.root.position.z + offsetZ;
        [targetX, targetZ] = resolveDeskCollision(targetX, targetZ, null);
        targetRotY = Math.atan2(
          catRig.root.position.x - rig.actorRoot.position.x,
          catRig.root.position.z - rig.actorRoot.position.z
        );
      } else if (activity === 'tease') {
        // Walk cleanly beside/behind partner's live position WITHOUT clipping into any desk!
        const thoughtLower = (profile?.thought || '').toLowerCase();
        let victimId: Core3DAgentUsername;
        if (who === 'rpgbot') {
          if (thoughtLower.includes('zutta')) victimId = 'zutta';
          else if (thoughtLower.includes('priz')) victimId = 'priz';
          else victimId = Math.floor(t / 18) % 2 === 0 ? 'priz' : 'zutta';
        } else if (who === 'priz') {
          victimId = thoughtLower.includes('xilotlle') ? 'rpgbot' : 'zutta';
        } else {
          victimId = thoughtLower.includes('xilotlle') ? 'rpgbot' : 'priz';
        }
        const victimRig = victimId === 'priz' ? prizRig : victimId === 'zutta' ? zuttaRig : rpgRig;
        const victimAct = liveActivitiesRef.current[victimId];
        const vx = victimRig.actorRoot.position.x;
        const vz = victimRig.actorRoot.position.z;

        if (victimAct === 'working' || victimAct === 'chair_rest') {
          // Victim is seated at their desk: stand comfortably behind & beside their chair, completely outside the desk!
          const side = vx >= 0 ? -0.95 : 0.95;
          targetX = vx + side;
          targetZ = vz - 0.95;
        } else if (victimAct === 'tease') {
          // Mutual banter! Meet stationary face-to-face 1.44m apart at their midpoint so they never bump or drift!
          const midX = Math.max(-4.5, Math.min(4.5, (rig.actorRoot.position.x + vx) * 0.5));
          const midZ = Math.max(-0.2, Math.min(3.8, (rig.actorRoot.position.z + vz) * 0.5));
          const side = who < victimId ? -0.72 : 0.72;
          targetX = midX + side;
          targetZ = midZ;
        } else {
          // Victim is in an open room (pantry, lounge, balcony, etc.): keep 1.3m personal space!
          const side = vx >= 0 ? -1.3 : 1.3;
          targetX = vx + side;
          targetZ = vz;
        }
        [targetX, targetZ] = resolveDeskCollision(targetX, targetZ, null);
        targetRotY = Math.atan2(vx - rig.actorRoot.position.x, vz - rig.actorRoot.position.z);
      } else if (activity === 'roaming') {
        const pts = ROAMING_WAYPOINTS[who];
        const wp = pts[rig.roamIndex % pts.length];
        targetX = wp[0];
        targetZ = wp[1];
        const dWp = Math.hypot(targetX - rig.actorRoot.position.x, targetZ - rig.actorRoot.position.z);
        if (dWp < 0.18) {
          rig.roamPause += dt;
          if (rig.roamPause > 2.2) {
            rig.roamPause = 0;
            rig.roamIndex = (rig.roamIndex + 1) % pts.length;
          }
          targetRotY = rig.actorRoot.rotation.y + Math.sin(t * 0.6) * 0.004;
        } else {
          targetRotY = Math.atan2(targetX - rig.actorRoot.position.x, targetZ - rig.actorRoot.position.z);
        }
      }

      // Smooth Walking Interpolation via real 2D A* Pathfinding (routes through doorways, around all 6 walls & 3 desks!)
      const dx = targetX - rig.actorRoot.position.x;
      const dz = targetZ - rig.actorRoot.position.z;
      const dist = Math.hypot(dx, dz);
      const isWalking = dist > 0.16;
      const ownDeskSkip = (activity === 'working' || activity === 'chair_rest') && dist < 1.15 ? who : null;

      if (isWalking) {
        const speed = activity === 'roaming' ? 1.25 : 1.72;
        const step = Math.min(dist, speed * dt);
        const curX = rig.actorRoot.position.x;
        const curZ = rig.actorRoot.position.z;

        rig.pathReplanTimer += dt;
        const targetMoved = Math.hypot(targetX - rig.pathTargetX, targetZ - rig.pathTargetZ) > 0.45;
        if (rig.pathWaypoints.length === 0 || targetMoved || rig.pathReplanTimer > 1.2) {
          rig.pathWaypoints = findOfficePath(curX, curZ, targetX, targetZ, ownDeskSkip);
          rig.pathTargetX = targetX;
          rig.pathTargetZ = targetZ;
          rig.pathReplanTimer = 0;
        }

        // Advance past reached intermediate waypoints
        while (
          rig.pathWaypoints.length > 1 &&
          Math.hypot(rig.pathWaypoints[0][0] - curX, rig.pathWaypoints[0][1] - curZ) < 0.28
        ) {
          rig.pathWaypoints.shift();
        }

        const [wayX, wayZ] = rig.pathWaypoints[0] || [targetX, targetZ];
        const wdx = wayX - curX;
        const wdz = wayZ - curZ;
        const wDist = Math.hypot(wdx, wdz) || 1;
        const nextX = curX + (wdx / wDist) * Math.min(wDist, step);
        const nextZ = curZ + (wdz / wDist) * Math.min(wDist, step);
        const [safeX, safeZ] = resolveWorldCollision(nextX, nextZ, ownDeskSkip);
        rig.actorRoot.position.x = safeX;
        rig.actorRoot.position.z = safeZ;
        const moveDx = safeX - curX;
        const moveDz = safeZ - curZ;
        const walkHeading = Math.hypot(moveDx, moveDz) > 0.002 ? Math.atan2(moveDx, moveDz) : Math.atan2(wdx, wdz);
        rig.actorRoot.rotation.y = lerpAngle(rig.actorRoot.rotation.y, walkHeading, Math.min(1, dt * 6.5));
        rig.walkPhase += dt * (activity === 'roaming' ? 5.6 : 7.0);
      } else {
        rig.pathWaypoints = [];
        const nextX = rig.actorRoot.position.x + (targetX - rig.actorRoot.position.x) * Math.min(1, dt * 6.5);
        const nextZ = rig.actorRoot.position.z + (targetZ - rig.actorRoot.position.z) * Math.min(1, dt * 6.5);
        const [safeX, safeZ] = resolveWorldCollision(nextX, nextZ, ownDeskSkip);
        rig.actorRoot.position.x = safeX;
        rig.actorRoot.position.z = safeZ;
        rig.actorRoot.rotation.y = lerpAngle(rig.actorRoot.rotation.y, targetRotY, Math.min(1, dt * 5.2));
      }

      // (Hard post-update character-to-character separation runs after all 3 agents move in animate())

      // Held props visibility
      rig.heldCup.visible = !isWalking && (activity === 'coffee' || activity === 'balcony');
      rig.heldRemote.visible = !isWalking && (activity === 'sofa_tv' || activity === 'gaming');

      // Smooth Human-Paced Pose Targets (hips height/tilt, leg angles, arm angles, head)
      const ease = Math.min(1, dt * 5.8);
      const lerpVal = (cur: number, dst: number) => cur + (dst - cur) * ease;

      let hipsY = 0.74;
      let hipsRotX = 0;
      let hipsRotZ = 0;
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
      let rForeY = 0;

      if (isWalking) {
        // Natural relaxed human walking stride with gentle hip sway
        const stride = Math.sin(rig.walkPhase);
        hipsY = 0.74 + Math.abs(stride) * 0.026;
        hipsRotZ = stride * 0.038;
        bodyRotX = 0.045;
        lHipX = stride * 0.44;
        rHipX = -stride * 0.44;
        lKneeX = Math.max(0, -stride) * 0.52;
        rKneeX = Math.max(0, stride) * 0.52;
        lShX = -stride * 0.32;
        rShX = stride * 0.32;
        lForeX = -0.24;
        rForeX = -0.24;
        headRotY = Math.sin(t * 0.7) * 0.12;
      } else if (activity === 'working') {
        hipsY = 0.53;
        lHipX = -Math.PI / 2 + 0.06;
        rHipX = -Math.PI / 2 + 0.06;
        lKneeX = Math.PI / 2 - 0.06;
        rKneeX = Math.PI / 2 - 0.06;
        if (who === 'priz') {
          rig.chairGroup.rotation.y = Math.sin(t * 0.65) * 0.1;
          bodyRotX = 0.06 + Math.sin(t * 1.4) * 0.015;
          headRotY = Math.sin(t * 0.85) * 0.34;
          headRotX = 0.05 + Math.sin(t * 1.9) * 0.04;
          lShX = -0.18;
          lForeX = -0.15;
          rShX = -0.22 + Math.sin(t * 2.2) * 0.04;
          rForeY = Math.sin(t * 2.2) * 0.13;
        } else {
          rig.chairGroup.rotation.y = Math.sin(t * 0.9) * 0.04;
          bodyRotX = 0.14 + Math.sin(t * 3.2) * 0.018;
          headRotY = Math.sin(t * 1.15) * 0.24;
          headRotX = 0.14 + Math.sin(t * 4.2) * 0.03;
          lShX = -0.32 + Math.sin(t * 9.5) * 0.06;
          rShX = -0.32 + Math.cos(t * 9.5) * 0.06;
          lForeX = Math.sin(t * 11.0) * 0.15;
          rForeX = Math.cos(t * 11.0) * 0.15;
        }
      } else if (activity === 'chair_rest') {
        hipsY = 0.52;
        rig.chairGroup.rotation.y = Math.sin(t * 0.45 + (who === 'priz' ? 0 : 1.2)) * 0.18;
        bodyRotX = -0.18 + Math.sin(t * 0.85) * 0.02;
        lHipX = -Math.PI / 2 + 0.16;
        rHipX = -Math.PI / 2 + 0.12;
        lKneeX = Math.PI / 2 - 0.18;
        rKneeX = Math.PI / 2 - 0.14;
        lShX = 0.12;
        rShX = 0.12;
        lForeX = 0.08;
        rForeX = 0.08;
        headRotY = Math.sin(t * 0.55) * 0.28;
        headRotX = -0.08;
      } else if (activity === 'sofa_tv') {
        // Chilling back on the sofa watching the animated Smart TV!
        hipsY = otherActivity === 'lying' ? 0.44 : 0.49;
        bodyRotX = -0.18 + Math.sin(t * 0.9) * 0.025;
        lHipX = -Math.PI / 2 + 0.25;
        rHipX = -Math.PI / 2 + 0.18;
        lKneeX = Math.PI / 2 - 0.28;
        rKneeX = Math.PI / 2 - 0.18;
        headRotY = Math.sin(t * 0.55) * 0.12;
        headRotX = -0.05 + Math.sin(t * 1.4) * 0.04;
        lShX = 0.08;
        lForeX = 0.12;
        rShX = -0.26 + Math.sin(t * 1.1) * 0.05; // holding TV remote!
        rForeX = -0.1;
      } else if (activity === 'lying') {
        // Full horizontal lounging / rebahan on the Japanese Nap Futon Bed (or Cinema Sofa if both lying!)
        hipsY = usingSofaForLying ? 0.55 : 0.42;
        hipsRotZ = Math.PI / 2;
        hipsRotX = -0.15;
        bodyRotX = -0.06;
        lHipX = -0.24;
        rHipX = -0.48;
        lKneeX = 0.32;
        rKneeX = 0.68;
        lShX = -0.35;
        rShX = -0.18;
        lForeX = -0.45;
        rForeX = -0.25;
        headRotX = 0.12;
        headRotY = Math.sin(t * 0.45) * 0.14;
      } else if (activity === 'gaming') {
        // Seated reclined on plush Gaming Beanbag playing console arcade!
        hipsY = 0.38;
        bodyRotX = 0.12 + Math.sin(t * 3.8) * 0.035;
        lHipX = -Math.PI / 2 + 0.32;
        rHipX = -Math.PI / 2 + 0.28;
        lKneeX = Math.PI / 2 - 0.36;
        rKneeX = Math.PI / 2 - 0.32;
        lShX = -0.38 + Math.sin(t * 6.5) * 0.05;
        rShX = -0.38 + Math.cos(t * 6.5) * 0.05;
        lForeX = -0.32 + Math.sin(t * 9.0) * 0.08;
        rForeX = -0.32 + Math.cos(t * 9.0) * 0.08;
        headRotY = Math.sin(t * 1.6) * 0.18;
        headRotX = 0.04;
      } else if (activity === 'balcony') {
        // Sitting relaxed on the Zen Rooftop Balcony teak bench sipping warm drink!
        hipsY = 0.52;
        bodyRotX = -0.14 + Math.sin(t * 0.7) * 0.02;
        lHipX = -Math.PI / 2 + 0.2;
        rHipX = -Math.PI / 2 + 0.14;
        lKneeX = Math.PI / 2 - 0.2;
        rKneeX = Math.PI / 2 - 0.14;
        const sipWave = Math.max(0, Math.sin(t * 0.65 + (who === 'priz' ? 0 : 1.9)));
        rShX = -0.28 - sipWave * 0.52;
        rForeX = -0.25 - sipWave * 0.45;
        lShX = 0.1;
        lForeX = 0.1;
        headRotY = Math.sin(t * 0.42) * 0.36;
        headRotX = -0.08;
      } else if (activity === 'meeting') {
        // Seated around the Glass War Room conference table discussing strategy!
        hipsY = 0.51;
        bodyRotX = 0.08 + Math.sin(t * 1.4) * 0.02;
        lHipX = -Math.PI / 2 + 0.08;
        rHipX = -Math.PI / 2 + 0.08;
        lKneeX = Math.PI / 2 - 0.08;
        rKneeX = Math.PI / 2 - 0.08;
        lShX = -0.24 + Math.sin(t * 1.9) * 0.08;
        rShX = -0.28 + Math.cos(t * 2.1) * 0.1;
        lForeX = -0.2;
        rForeX = -0.22;
        headRotY = Math.sin(t * 0.9) * 0.25;
        headRotX = 0.04;
      } else if (activity === 'server') {
        // Inspecting Glass Server Lab racks & diagnostic monitor!
        hipsY = 0.74;
        bodyRotX = 0.05;
        rShX = -0.52 + Math.sin(t * 1.5) * 0.08;
        rForeX = -0.35;
        lShX = 0.08;
        headRotY = Math.sin(t * 0.8) * 0.32;
        headRotX = -0.14;
      } else if (activity === 'cat') {
        // Crouching / leaning down gently petting Mochi the Cat!
        hipsY = 0.54;
        bodyRotX = 0.42;
        lHipX = -0.65;
        rHipX = -0.65;
        lKneeX = 0.88;
        rKneeX = 0.88;
        const petWave = Math.sin(t * 4.5) * 0.16;
        rShX = -0.78 + petWave;
        rForeX = -0.35 - petWave * 0.5;
        lShX = -0.3;
        lForeX = -0.2;
        headRotX = 0.24;
        headRotY = Math.sin(t * 1.2) * 0.1;
      } else if (activity === 'tease') {
        // Natural, relaxed human banter stance: gentle weight shift, left hand casual, right hand waving/gesturing
        hipsY = 0.74 + Math.sin(t * 2.6) * 0.012;
        hipsRotZ = Math.sin(t * 1.4) * 0.045;
        bodyRotX = 0.11 + Math.sin(t * 1.7) * 0.025;
        lShX = 0.08 + Math.sin(t * 1.5) * 0.04;
        lForeX = -0.22;
        rShX = -0.54 + Math.sin(t * 2.6) * 0.14;
        rForeX = -0.42 + Math.cos(t * 2.6) * 0.14;
        rForeY = Math.sin(t * 2.1) * 0.16;
        headRotY = Math.sin(t * 1.9) * 0.16;
        headRotX = -0.04 + Math.sin(t * 2.2) * 0.05;
      } else if (activity === 'coffee') {
        // Standing relaxed at the Coffee Bar sipping warm espresso!
        hipsY = 0.74;
        bodyRotX = Math.sin(t * 0.9) * 0.02;
        const sipWave = Math.max(0, Math.sin(t * 0.85 + (who === 'priz' ? 0 : 1.5)));
        rShX = -0.35 - sipWave * 0.62;
        rForeX = -0.3 - sipWave * 0.52;
        lShX = 0.1;
        lForeX = -0.2;
        headRotX = -sipWave * 0.14;
        headRotY = Math.sin(t * 0.5) * 0.2;
      } else {
        // Standing paused while roaming
        hipsY = 0.74;
        headRotY = Math.sin(t * 0.9) * 0.38;
        lShX = 0.08;
        rShX = 0.08;
      }

      // --- Living Organic Breathing & Real-Time Social Proximity Reactions ---
      const phaseSeed = who === 'priz' ? 0 : who === 'zutta' ? 2.1 : 4.2;
      rig.torsoMesh.scale.y = 1.0 + Math.sin(t * 2.1 + phaseSeed) * 0.018;

      if (!isWalking && activity !== 'lying') {
        const peers: { id: Core3DAgentUsername; peerRig: CharacterRig }[] = (
          [
            { id: 'priz', peerRig: prizRig },
            { id: 'zutta', peerRig: zuttaRig },
            { id: 'rpgbot', peerRig: rpgRig },
          ] as const
        ).filter((p) => p.id !== who);

        let nearestPeer: { id: Core3DAgentUsername; peerRig: CharacterRig; dist: number; act: ResolvedActivity } | null = null;
        for (const p of peers) {
          const pd = Math.hypot(
            p.peerRig.actorRoot.position.x - rig.actorRoot.position.x,
            p.peerRig.actorRoot.position.z - rig.actorRoot.position.z
          );
          if (!nearestPeer || pd < nearestPeer.dist) {
            nearestPeer = { ...p, dist: pd, act: liveActivitiesRef.current[p.id] };
          }
        }

        if (nearestPeer) {
          const angleToPeer = Math.atan2(
            nearestPeer.peerRig.actorRoot.position.x - rig.actorRoot.position.x,
            nearestPeer.peerRig.actorRoot.position.z - rig.actorRoot.position.z
          );
          let relYaw = ((angleToPeer - rig.actorRoot.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (relYaw < -Math.PI) relYaw += Math.PI * 2;
          const clampedYaw = Math.max(-1.05, Math.min(1.05, relYaw));

          if (nearestPeer.dist < 1.9 && nearestPeer.act === 'tease' && activity !== 'tease') {
            // Someone (e.g. XIlotlle!) walked up to tease me — natural human head turn + relaxed one-hand wave/shoo!
            headRotY = clampedYaw + Math.sin(t * 2.2) * 0.06;
            headRotX = -0.06;
            bodyRotX -= 0.05;
            rShX = -0.42 + Math.sin(t * 2.4) * 0.1;
            rForeX = -0.32;
            rForeY = Math.sin(t * 2.4) * 0.12;
            if (activity === 'working' || activity === 'chair_rest') {
              rig.chairGroup.rotation.y = clampedYaw * 0.3;
            }
          } else if (nearestPeer.dist < 2.4 && Math.sin(t * 0.55 + phaseSeed) > 0.15) {
            // Natural eye contact & nodding when hanging out near a teammate!
            headRotY = clampedYaw * 0.85;
            headRotX = Math.sin(t * 2.6 + phaseSeed) * 0.06;
          }
        }

        // Expressive speaking nod when actively showing a live AI thought bubble
        if (profile?.actionSource === 'ai' && profile?.thought) {
          headRotX += Math.sin(t * 3.4 + phaseSeed) * 0.04;
        }
      }

      rig.hipsGroup.position.y = lerpVal(rig.hipsGroup.position.y, hipsY);
      rig.hipsGroup.rotation.x = lerpVal(rig.hipsGroup.rotation.x, hipsRotX);
      rig.hipsGroup.rotation.z = lerpVal(rig.hipsGroup.rotation.z, hipsRotZ);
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
      rig.rightForearm.rotation.y = lerpVal(rig.rightForearm.rotation.y, rForeY);

      return activity;
    };

    const projectToScreen = (worldPos: THREE.Vector3): ScreenAnchor => {
      projVec.copy(worldPos).project(camera);
      const visible = projVec.z < 1 && projVec.z > -1;
      const x = ((projVec.x + 1) / 2) * container.clientWidth;
      const y = ((-projVec.y + 1) / 2) * container.clientHeight;
      return { x, y, visible };
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;

      controls.autoRotate = autoOrbitRef.current && !targetCameraRef.current.lerping;

      if (targetCameraRef.current.lerping) {
        camera.position.lerp(targetCameraRef.current.pos, Math.min(1, dt * 5.2));
        controls.target.lerp(targetCameraRef.current.target, Math.min(1, dt * 5.2));
        if (
          camera.position.distanceTo(targetCameraRef.current.pos) < 0.03 &&
          controls.target.distanceTo(targetCameraRef.current.target) < 0.03
        ) {
          targetCameraRef.current.lerping = false;
        }
      }

      controls.update();

      // Gentle decorative animations (crystal sculpture + floating studio light motes)
      crystalTrophy.rotation.y = t * 0.7;
      crystalTrophy.position.y = 1.78 + Math.sin(t * 1.8) * 0.035;
      motes.rotation.y = t * 0.025;
      motes.position.y = Math.sin(t * 0.6) * 0.08;

      const { profiles: curProfiles, tasks: curTasks, finance: curFinance, serverStatus: curServer } =
        stateRef.current;
      const prizProf = curProfiles.find((p) => p.username === 'priz');
      const zuttaProf = curProfiles.find((p) => p.username === 'zutta');
      const rpgProf = curProfiles.find((p) => p.username === 'rpgbot');

      const prizIdleSec = getIdleElapsed('priz', prizProf, t);
      const zuttaIdleSec = getIdleElapsed('zutta', zuttaProf, t);
      const rpgIdleSec = getIdleElapsed('rpgbot', rpgProf, t);

      const prizExpected = resolveEffectiveActivity(prizProf, 'priz', t, prizIdleSec);
      const zuttaExpected = resolveEffectiveActivity(zuttaProf, 'zutta', t, zuttaIdleSec);

      const prizAct = animateCharacter(prizRig, 'priz', prizProf, zuttaExpected, prizIdleSec, t, dt);
      const zuttaAct = animateCharacter(zuttaRig, 'zutta', zuttaProf, prizExpected, zuttaIdleSec, t, dt);
      const rpgAct = animateCharacter(rpgRig, 'rpgbot', rpgProf, prizExpected, rpgIdleSec, t, dt);

      animateExtraAgents(extraRigs, curProfiles, t, dt);

      // Unified 6-iteration floor-aware rigid-body capsule physics across ALL 11 office agents
      // (weighted invMass: seated characters stay locked in chairs, walking agents steer & slide smoothly)
      const physicsBodies: PhysicsBody[] = [
        {
          id: 'priz',
          x: prizRig.actorRoot.position.x,
          y: prizRig.actorRoot.position.y,
          z: prizRig.actorRoot.position.z,
          locked: prizAct === 'working' || prizAct === 'chair_rest' || prizAct === 'lying',
          skipDeskOwner: prizAct === 'working' || prizAct === 'chair_rest' ? 'priz' : null,
        },
        {
          id: 'zutta',
          x: zuttaRig.actorRoot.position.x,
          y: zuttaRig.actorRoot.position.y,
          z: zuttaRig.actorRoot.position.z,
          locked: zuttaAct === 'working' || zuttaAct === 'chair_rest' || zuttaAct === 'lying',
          skipDeskOwner: zuttaAct === 'working' || zuttaAct === 'chair_rest' ? 'zutta' : null,
        },
        {
          id: 'rpgbot',
          x: rpgRig.actorRoot.position.x,
          y: rpgRig.actorRoot.position.y,
          z: rpgRig.actorRoot.position.z,
          locked: rpgAct === 'working' || rpgAct === 'chair_rest' || rpgAct === 'lying',
          skipDeskOwner: rpgAct === 'working' || rpgAct === 'chair_rest' ? 'rpgbot' : null,
        },
        ...extraRigs.map((er) => ({
          id: er.spec.username as AgentUsername,
          x: er.actorRoot.position.x,
          y: er.actorRoot.position.y,
          z: er.actorRoot.position.z,
          locked: true, // Seated at dedicated studio workstations
          skipDeskOwner: er.spec.username,
        })),
      ];

      solveOfficePhysics(physicsBodies);

      // Commit post-physics coordinates back to Three.js rigs & sync head anchor positions
      const coreRigs: CharacterRig[] = [prizRig, zuttaRig, rpgRig];
      for (let ci = 0; ci < 3; ci++) {
        coreRigs[ci].actorRoot.position.x = physicsBodies[ci].x;
        coreRigs[ci].actorRoot.position.z = physicsBodies[ci].z;
        coreRigs[ci].anchorWorldPos.set(
          physicsBodies[ci].x,
          coreRigs[ci].actorRoot.position.y + 1.72,
          physicsBodies[ci].z
        );
      }
      for (let ei = 0; ei < extraRigs.length; ei++) {
        const b = physicsBodies[3 + ei];
        extraRigs[ei].actorRoot.position.x = b.x;
        extraRigs[ei].actorRoot.position.z = b.z;
        extraRigs[ei].anchorWorldPos.set(b.x, extraRigs[ei].actorRoot.position.y + 1.68, b.z);
      }

      animateCat(catRig, t, dt);

      if (
        liveActivitiesRef.current.priz !== prizAct ||
        liveActivitiesRef.current.zutta !== zuttaAct ||
        liveActivitiesRef.current.rpgbot !== rpgAct
      ) {
        liveActivitiesRef.current = { priz: prizAct, zutta: zuttaAct, rpgbot: rpgAct };
        setLiveActivities({ priz: prizAct, zutta: zuttaAct, rpgbot: rpgAct });
      }

      // Animate Coffee Bar espresso machine steam continuously
      coffeeHandles.espressoSteam.forEach((puff, idx) => {
        const cycle = (t * 0.5 + idx * 0.33) % 1;
        puff.position.y = 1.06 + cycle * 0.26;
        puff.scale.setScalar(0.75 + cycle * 0.7);
        (puff.material as THREE.MeshBasicMaterial).opacity = Math.sin(cycle * Math.PI) * 0.28;
      });

      const tvWatching =
        prizAct === 'sofa_tv' ||
        zuttaAct === 'sofa_tv' ||
        rpgAct === 'sofa_tv' ||
        prizAct === 'lying' ||
        zuttaAct === 'lying';
      loungeHandles.tvLight.intensity = tvWatching ? 1.45 + Math.sin(t * 2.2) * 0.25 : 0.25;

      const isGamingActive = prizAct === 'gaming' || zuttaAct === 'gaming' || rpgAct === 'gaming';
      extraRooms.gamingLight.intensity = isGamingActive ? 1.65 + Math.sin(t * 3.5) * 0.3 : 0.45;

      // Soft warm twinkle on balcony fairy bulbs
      extraRooms.fairyBulbs.forEach((mat, i) => {
        const glow = Math.sin(t * 1.8 + i * 0.9) > -0.35;
        mat.color.setHex(glow ? 0xfef3c7 : 0xf59e0b);
      });

      serverLeds.forEach((mat, i) => {
        if (curServer.isOnline) {
          const pulse = Math.sin(t * 4.5 + i * 1.1) > -0.2;
          mat.color.setHex(pulse ? 0x22c55e : 0x14532d);
        } else {
          const blink = Math.sin(t * 6.0) > 0;
          mat.color.setHex(blink ? 0xef4444 : 0x450a0a);
        }
      });
      serverLight.color.setHex(curServer.isOnline ? 0x22c55e : 0xef4444);
      serverLight.intensity = curServer.isOnline ? 1.35 + Math.sin(t * 2.5) * 0.2 : 1.5 * Math.abs(Math.sin(t * 4));

      if (t - lastCanvasRedraw > 0.22) {
        lastCanvasRedraw = t;
        drawDeskMonitorCanvas(prizRig.screenCanvas, 'priz', prizProf, t);
        prizRig.screenTex.needsUpdate = true;
        drawDeskMonitorCanvas(zuttaRig.screenCanvas, 'zutta', zuttaProf, t);
        zuttaRig.screenTex.needsUpdate = true;
        drawDeskMonitorCanvas(rpgRig.screenCanvas, 'rpgbot', rpgProf, t);
        rpgRig.screenTex.needsUpdate = true;
        drawWallBoardCanvas(wallCanvas, curProfiles, curTasks, curFinance, curServer);
        wallTex.needsUpdate = true;
        drawSmartTvCanvas(loungeHandles.tvCanvas, tvWatching, t);
        loungeHandles.tvTex.needsUpdate = true;
        drawGamingScreenCanvas(extraRooms.gamingCanvas, isGamingActive, t);
        extraRooms.gamingTex.needsUpdate = true;
      }

      // Apply interactive 3-story dollhouse cutaway visibility (L1 / L2 / L3 / Semua)
      const curFloorFilter = activeFloorRef.current;
      floor2Group.visible = curFloorFilter === 'all' || curFloorFilter >= 2;
      thirdFloorHandles.floor3Group.visible = curFloorFilter === 'all' || curFloorFilter === 3;
      for (const er of extraRigs) {
        const showRig = curFloorFilter === 'all' || er.floor <= curFloorFilter;
        er.actorRoot.visible = showRig;
        er.deskRoot.visible = showRig;
      }

      // Warm twinkling fairy lights on 3rd-floor Rooftop Sky Garden pergola
      thirdFloorHandles.fairyBulbs.forEach((bMat, bi) => {
        const pulse = 0.72 + 0.28 * Math.sin(t * 2.2 + bi * 0.9);
        bMat.color.setRGB(1.0 * pulse, 0.92 * pulse, 0.56 * pulse);
      });

      renderer.render(scene, camera);

      if (t - lastAnchorUpdate > 0.033) {
        lastAnchorUpdate = t;
        // Dynamically follow each character wherever they are across all 7 rooms!
        prizRig.anchorWorldPos.copy(prizRig.actorRoot.position);
        prizRig.anchorWorldPos.y += prizAct === 'lying' ? 1.05 : 1.78;

        zuttaRig.anchorWorldPos.copy(zuttaRig.actorRoot.position);
        zuttaRig.anchorWorldPos.y += zuttaAct === 'lying' ? 1.05 : 1.78;

        rpgRig.anchorWorldPos.copy(rpgRig.actorRoot.position);
        rpgRig.anchorWorldPos.y += rpgAct === 'lying' ? 1.05 : 1.78;

        // Place Server Downloader badge cleanly above the primary rack in the Glass Server Lab
        const serverWorldPos = new THREE.Vector3(8.85, 2.55, -6.15);

        setAnchors({
          priz: projectToScreen(prizRig.anchorWorldPos),
          zutta: projectToScreen(zuttaRig.anchorWorldPos),
          rpgbot: projectToScreen(rpgRig.anchorWorldPos),
          server: projectToScreen(serverWorldPos),
        });
        const nextExtra: Record<string, ScreenAnchor> = {};
        for (const er of extraRigs) {
          nextExtra[er.spec.username] = projectToScreen(er.anchorWorldPos);
        }
        setExtraAnchors(nextExtra);
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', stopLerp);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      floorTex.dispose();
      rugTex.dispose();
      skylineTex.dispose();
      wallTex.dispose();
      loungeHandles.tvTex.dispose();
      extraRooms.whiteboardTex.dispose();
      extraRooms.gamingTex.dispose();
      prizRig.screenTex.dispose();
      zuttaRig.screenTex.dispose();
      rpgRig.screenTex.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const prizProfile = profiles.find((p) => p.username === 'priz');
  const zuttaProfile = profiles.find((p) => p.username === 'zutta');
  const rpgProfile = profiles.find((p) => p.username === 'rpgbot');

  // Unified 64-iteration 2D AABB repulsion solver across ALL 11 full-text agent bubbles!
  const viewportW = mountRef.current?.clientWidth || 1200;
  const viewportH = mountRef.current?.clientHeight || 680;
  const isNarrowView = viewportW > 0 && viewportW < 1024;

  const getCoreDisplayText = (prof: AgentProfile | undefined, who: Core3DAgentUsername): string => {
    if (!prof) return '';
    if (prof.isConnected && prof.thought) return `“${prof.thought}”`;
    const effectiveAct = liveActivities[who] || resolveEffectiveActivity(prof, who);
    const isWorkingBreak = isActivelyWorkingTask(prof) && effectiveAct !== 'working';
    const actText = getActivityBadgeText(effectiveAct, isWorkingBreak);
    return effectiveAct === 'working' && prof.isConnected
      ? prof.currentTask || (who === 'priz' ? 'Memantau tim' : 'Aktif bekerja')
      : prof.isConnected
      ? `${actText}${prof.currentTask ? ` · ${prof.currentTask}` : ''}`
      : `${actText} · Offline`;
  };

  const allLabelInputs: Label2DItem[] = [];
  for (const who of ['priz', 'zutta', 'rpgbot'] as const) {
    const a = anchors[who];
    const prof = profiles.find((p) => p.username === who);
    const expanded = showAllBubbles || hoveredAgent === who || cameraPreset === who;
    const dim = estimateBubbleDimensions(getCoreDisplayText(prof, who), expanded, isNarrowView);
    allLabelInputs.push({
      id: who,
      x: a.x,
      y: a.y,
      w: dim.w,
      h: dim.h,
      visible: Boolean(a.visible && prof),
      priority: hoveredAgent === who || cameraPreset === who ? 3 : 2,
    });
  }
  for (const spec of EXTRA_AGENT_SPECS) {
    const a = extraAnchors[spec.username];
    const prof = profiles.find((p) => p.username === spec.username);
    const agentFloor = spec.homePos[1] > 6.5 ? 3 : spec.homePos[1] > 2.0 ? 2 : 1;
    const floorVisible = activeFloor === 'all' || agentFloor <= activeFloor;
    const expanded = showAllBubbles || hoveredAgent === spec.username || cameraPreset === spec.username;
    const txt = prof?.isConnected && prof.thought ? `“${prof.thought}”` : prof?.title || '';
    const dim = estimateBubbleDimensions(txt, expanded, isNarrowView);
    const inBounds =
      floorVisible &&
      Boolean(a?.visible && prof) &&
      a.x >= 8 &&
      a.x <= viewportW - 8 &&
      a.y >= 48;
    allLabelInputs.push({
      id: spec.username,
      x: a?.x ?? 0,
      y: a?.y ?? 0,
      w: dim.w,
      h: dim.h,
      visible: inBounds,
      priority: hoveredAgent === spec.username || cameraPreset === spec.username ? 3 : 1,
    });
  }

  const resolvedLabels = solveLabelOverlap2D(allLabelInputs, viewportW, viewportH);

  const bubbleCoords: Record<Core3DAgentUsername, ScreenAnchor> = {
    priz: {
      x: resolvedLabels.priz?.x ?? anchors.priz.x,
      y: resolvedLabels.priz?.y ?? anchors.priz.y,
      visible: anchors.priz.visible,
    },
    zutta: {
      x: resolvedLabels.zutta?.x ?? anchors.zutta.x,
      y: resolvedLabels.zutta?.y ?? anchors.zutta.y,
      visible: anchors.zutta.visible,
    },
    rpgbot: {
      x: resolvedLabels.rpgbot?.x ?? anchors.rpgbot.x,
      y: resolvedLabels.rpgbot?.y ?? anchors.rpgbot.y,
      visible: anchors.rpgbot.visible,
    },
  };

  const renderFloatingAgentBubble = (
    profile: AgentProfile | undefined,
    anchor: ScreenAnchor,
    who: Core3DAgentUsername
  ) => {
    if (!profile || !anchor.visible) return null;
    const isLive = profile.isConnected;
    const dotColor = !isLive
      ? 'bg-zinc-500'
      : profile.status === 'active'
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
      : 'bg-amber-400';
    const isHovered = hoveredAgent === who;

    const effectiveAct = liveActivities[who] || resolveEffectiveActivity(profile, who);
    const isWorkingBreak = isActivelyWorkingTask(profile) && effectiveAct !== 'working';
    const actText = getActivityBadgeText(effectiveAct, isWorkingBreak);
    const actionText =
      effectiveAct === 'working' && isLive
        ? profile.currentTask || (who === 'priz' ? 'Memantau tim' : 'Aktif bekerja')
        : isLive
        ? `${actText}${profile.currentTask ? ` · ${profile.currentTask}` : ''}`
        : `${actText} · Offline`;

    // Keep bubbles clear of top 3D toolbar and inside horizontal edges on phones
    const clampedTop = Math.max(76, anchor.y);
    const clampedX = anchor.x;
    const isExpandedCard = showAllBubbles || isHovered || cameraPreset === who;

    if (!isExpandedCard) {
      return (
        <button
          type="button"
          onClick={() => onSelectAgent(who)}
          onMouseEnter={() => setHoveredAgent(who)}
          onMouseLeave={() => setHoveredAgent((cur) => (cur === who ? null : cur))}
          style={{
            left: `${clampedX}px`,
            top: `${clampedTop}px`,
            transform: 'translate(-50%, -100%)',
          }}
          className={`pointer-events-auto absolute z-20 flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-left backdrop-blur-md transition-all duration-150 ${
            isLive
              ? 'border-violet-400/55 bg-[#0f0d16]/88 shadow-[0_4px_14px_rgba(124,58,237,0.28)] hover:border-amber-300'
              : 'border-white/12 bg-[#0c0c10]/78 opacity-80 hover:opacity-100'
          }`}
        >
          <AvatarBadge username={who} status={profile.status} size="xs" showDot={false} />
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} />
          <span className="text-[10.5px] font-semibold text-white">{profile.name}</span>
          {isLive && (
            <span className="rounded bg-emerald-500/20 px-1 font-mono text-[7.5px] font-semibold text-emerald-200">
              {profile.actionSource === 'ai' ? 'AI' : 'LIVE'}
            </span>
          )}
        </button>
      );
    }

    const resolved = resolvedLabels[who];
    const boxW = resolved?.w ?? (isNarrowView ? 164 : 196);

    return (
      <button
        type="button"
        onClick={() => onSelectAgent(who)}
        onMouseEnter={() => setHoveredAgent(who)}
        onMouseLeave={() => setHoveredAgent((cur) => (cur === who ? null : cur))}
        style={{
          left: `${clampedX}px`,
          top: `${clampedTop}px`,
          width: `${boxW}px`,
          transform: 'translate(-50%, -100%)',
        }}
        className={`pointer-events-auto absolute z-20 rounded-[11px] border px-2 py-1.5 text-left backdrop-blur-xl transition-colors duration-150 ${
          isLive
            ? isHovered
              ? 'z-40 border-violet-300/90 bg-[#12101a]/96 shadow-[0_10px_28px_rgba(139,92,246,0.52)]'
              : 'border-violet-400/55 bg-[#0f0d15]/92 shadow-[0_6px_18px_rgba(124,58,237,0.28)]'
            : 'border-white/15 bg-[#0c0c10]/88 hover:border-violet-400/40'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <AvatarBadge username={who} status={profile.status} size="xs" showDot={false} />
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} />
            <span className="truncate text-[10.5px] font-semibold text-white">{profile.name}</span>
          </div>
          {isLive ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/20 px-1 py-0.5 font-mono text-[7.5px] font-semibold text-emerald-200">
              <Radio className="h-2 w-2 animate-pulse" />
              {profile.actionSource === 'ai' ? 'AI' : 'LIVE'}
            </span>
          ) : (
            <span className="shrink-0 font-mono text-[7.5px] uppercase text-zinc-500">OFF</span>
          )}
        </div>
        {isLive && profile.thought ? (
          <p className="mt-1 whitespace-normal break-words text-[9.5px] leading-[1.32] text-amber-200">
            &ldquo;{profile.thought}&rdquo;
          </p>
        ) : (
          <p className="mt-1 whitespace-normal break-words text-[9.5px] leading-[1.3] text-zinc-300">{actionText}</p>
        )}
      </button>
    );
  };

  return (
    <section
      ref={sectionRef}
      className={
        isFullscreen3D
          ? 'fixed inset-0 z-[100] flex h-[100dvh] w-[100vw] flex-col overflow-hidden bg-[#0b0a09]'
          : 'glass-card relative flex h-full min-h-[190px] flex-1 flex-col overflow-hidden'
      }
      aria-label="Ruang Kantor 3D Interaktif"
    >
      {/* 3D WebGL Canvas Mount (touch-none so phone touch-orbit never conflicts with page scroll) */}
      <div ref={mountRef} className="relative h-full w-full flex-1 select-none touch-none" />

      {/* 3D Projected Floating Character Speech Bubbles + SVG Callout Leader Lines */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <svg className="pointer-events-none absolute inset-0 z-[5] h-full w-full">
          {Object.entries(resolvedLabels).map(([id, item]) => {
            if (!item.displaced) return null;
            return (
              <g key={`line-${id}`}>
                <line
                  x1={item.x}
                  y1={item.y}
                  x2={item.anchorX}
                  y2={item.anchorY}
                  stroke="rgba(251, 191, 36, 0.42)"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <circle cx={item.anchorX} cy={item.anchorY} r="2.8" fill="rgba(52, 211, 153, 0.85)" />
              </g>
            );
          })}
        </svg>
        {renderFloatingAgentBubble(prizProfile, bubbleCoords.priz, 'priz')}
        {renderFloatingAgentBubble(zuttaProfile, bubbleCoords.zutta, 'zutta')}
        {renderFloatingAgentBubble(rpgProfile, bubbleCoords.rpgbot, 'rpgbot')}

        {EXTRA_AGENT_SPECS.map((spec) => {
          const anchor = extraAnchors[spec.username];
          const prof = profiles.find((p) => p.username === spec.username);
          const pos = resolvedLabels[spec.username];
          if (!anchor?.visible || !prof || !pos) return null;
          const isLive = prof.isConnected;
          const isHov = hoveredAgent === spec.username;
          const isExpandedCard = showAllBubbles || isHov || cameraPreset === spec.username;

          if (!isExpandedCard) {
            return (
              <button
                key={spec.username}
                type="button"
                onClick={() => onSelectAgent(spec.username)}
                onMouseEnter={() => setHoveredAgent(spec.username)}
                onMouseLeave={() => setHoveredAgent((cur) => (cur === spec.username ? null : cur))}
                style={{
                  left: `${pos.x}px`,
                  top: `${pos.y}px`,
                  transform: 'translate(-50%, -100%)',
                }}
                className={`pointer-events-auto absolute z-10 flex items-center gap-1.5 whitespace-nowrap rounded-full border pl-1 pr-2 py-0.5 text-left backdrop-blur-md transition ${
                  isLive
                    ? 'border-emerald-400/50 bg-[#0e1116]/88 shadow-md hover:border-amber-300'
                    : 'border-white/10 bg-[#0b0b10]/72 opacity-75 hover:opacity-100'
                }`}
              >
                <AvatarBadge username={spec.username} status={prof.status} size="xs" showDot={false} />
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    isLive ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]' : 'bg-zinc-500'
                  }`}
                />
                <span className="text-[10px] font-semibold text-white">{prof.name}</span>
              </button>
            );
          }

          return (
            <button
              key={spec.username}
              type="button"
              onClick={() => onSelectAgent(spec.username)}
              onMouseEnter={() => setHoveredAgent(spec.username)}
              onMouseLeave={() => setHoveredAgent((cur) => (cur === spec.username ? null : cur))}
              style={{
                left: `${pos.x}px`,
                top: `${pos.y}px`,
                width: `${pos.w}px`,
                transform: 'translate(-50%, -100%)',
              }}
              className={`pointer-events-auto absolute rounded-[11px] border px-2 py-1.5 text-left shadow-lg backdrop-blur-xl transition-colors ${
                isHov
                  ? 'z-40 border-amber-300/80 bg-[#12101a]/96 shadow-xl'
                  : 'z-10 border-emerald-400/50 bg-[#0e1116]/92 hover:border-amber-300/70'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <AvatarBadge username={spec.username} status={prof.status} size="xs" showDot={false} />
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      isLive ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]' : 'bg-zinc-500'
                    }`}
                  />
                  <span className="truncate text-[10px] font-semibold text-white">{prof.name}</span>
                </div>
                {isLive && (
                  <span className="shrink-0 rounded bg-emerald-500/20 px-1 py-0.2 font-mono text-[7.5px] font-semibold text-emerald-200">
                    {prof.actionSource === 'ai' ? 'AI' : 'LIVE'}
                  </span>
                )}
              </div>
              {isLive && prof.thought ? (
                <p className="mt-1 whitespace-normal break-words text-[9.5px] leading-[1.32] text-amber-200">
                  &ldquo;{prof.thought}&rdquo;
                </p>
              ) : (
                <p className="mt-0.5 whitespace-normal break-words font-mono text-[8.5px] leading-snug text-zinc-400">
                  {prof.title}
                </p>
              )}
            </button>
          );
        })}

        {anchors.server.visible && cameraPreset === 'server' && (
          <div
            style={{
              left: `${anchors.server.x}px`,
              top: `${Math.max(66, anchors.server.y)}px`,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute z-10 whitespace-nowrap rounded-[10px] border border-white/12 bg-[#0b0b10]/86 px-2 py-1 font-mono text-[9px] shadow-lg backdrop-blur-md"
          >
            <div className="flex items-center gap-1.5 text-zinc-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  serverStatus.isOnline ? 'bg-emerald-400' : 'bg-red-500'
                }`}
              />
              <span>DOWNLOADER</span>
              <span className="data-cyan">PID {serverStatus.pid}</span>
            </div>
          </div>
        )}
      </div>

      {/* Top-Left Blender Viewport Camera Preset Toolbar (All 7 Rooms!) */}
      <div className="pointer-events-auto absolute left-2.5 top-2.5 z-30 flex max-w-[calc(100%-122px)] items-center gap-1.5 sm:left-3 sm:top-3 sm:max-w-[calc(100%-340px)]">
        <div className="hidden shrink-0 items-center gap-1.5 rounded-[12px] border border-white/10 bg-[#0c0c10]/82 px-2.5 py-1.5 backdrop-blur-xl sm:flex">
          <Box className="h-3.5 w-3.5 text-violet-400" />
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-200">
            3D Studio
          </span>
        </div>

        {/* Cutaway 3-Floor Selector (L1 / L2 / L3 / Semua) */}
        <div className="flex shrink-0 items-center rounded-[12px] border border-cyan-400/25 bg-[#080d18]/90 p-0.5 font-mono text-[10px] backdrop-blur-xl">
          {(
            [
              { id: 1, label: 'L1', cam: 'floor1' },
              { id: 2, label: 'L2', cam: 'floor2' },
              { id: 3, label: 'L3', cam: 'floor3' },
              { id: 'all', label: 'Semua', cam: 'overview' },
            ] as const
          ).map((fl) => (
            <button
              key={String(fl.id)}
              type="button"
              onClick={() => {
                setActiveFloor(fl.id);
                onCameraPresetChange(fl.cam);
              }}
              className={`rounded-[9px] px-2 py-1 font-semibold transition ${
                activeFloor === fl.id
                  ? 'bg-sky-500 text-white shadow-[0_0_12px_rgba(56,189,248,0.55)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {fl.label}
            </button>
          ))}
        </div>

        <div className="no-scrollbar flex min-w-0 items-center overflow-x-auto rounded-[12px] border border-white/10 bg-[#0c0c10]/82 p-0.5 font-mono text-[10px] backdrop-blur-xl">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'floor3', label: 'Rooftop' },
              { id: 'floor2', label: 'Lantai 2' },
              { id: 'priz', label: 'Priz' },
              { id: 'zutta', label: 'Zutta' },
              { id: 'rpgbot', label: 'XIlotlle' },
              { id: 'meeting', label: 'Meeting' },
              { id: 'lounge', label: 'Lounge' },
              { id: 'rest', label: 'Rest/Game' },
              { id: 'pantry', label: 'Pantry' },
              { id: 'balcony', label: 'Balkon' },
              { id: 'cat', label: 'Mochi' },
              { id: 'server', label: 'Server' },
              { id: 'top', label: 'Top' },
            ] as const
          ).map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => onCameraPresetChange(cam.id)}
              className={`shrink-0 rounded-[9px] px-2 py-1 transition ${
                cameraPreset === cam.id
                  ? 'accent-pill text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top-Right Blender Axis Badge + Auto-Orbit Tour + Reset + Desktop Collapse/Expand */}
      <div className="pointer-events-auto absolute right-2.5 top-2.5 z-30 flex items-center gap-1 sm:right-3 sm:top-3 sm:gap-1.5">
        <div className="hidden items-center gap-1.5 rounded-[12px] border border-white/10 bg-[#0c0c10]/82 px-2.5 py-1.5 font-mono text-[10px] backdrop-blur-xl sm:flex">
          <Camera className="h-3 w-3 text-violet-400" />
          <span className="text-red-400">X</span>
          <span className="text-emerald-400">Y</span>
          <span className="text-violet-400">Z</span>
        </div>

        <button
          type="button"
          onClick={() => setShowAllBubbles((v) => !v)}
          title={showAllBubbles ? 'Mode Label Rapi (hover/fokus untuk baca pikiran)' : 'Tampilkan Semua Bubble Pikiran'}
          className={`flex h-7 items-center gap-1 rounded-[10px] border px-2 font-mono text-[10px] backdrop-blur-xl transition ${
            showAllBubbles
              ? 'border-amber-400/60 bg-amber-500/25 text-amber-100'
              : 'border-white/10 bg-[#0c0c10]/82 text-zinc-300 hover:border-amber-400/40 hover:text-white'
          }`}
        >
          <span>{showAllBubbles ? 'Bubble: Penuh' : 'Bubble: Rapi'}</span>
        </button>

        <button
          type="button"
          onClick={() => setAutoOrbit((v) => !v)}
          title={autoOrbit ? 'Matikan Auto-Orbit' : 'Aktifkan Auto-Orbit Kamera'}
          className={`flex h-7 items-center gap-1 rounded-[10px] border px-2 font-mono text-[10px] backdrop-blur-xl transition ${
            autoOrbit
              ? 'border-violet-400/60 bg-violet-600/35 text-violet-100'
              : 'border-white/10 bg-[#0c0c10]/82 text-zinc-400 hover:border-violet-400/40 hover:text-white'
          }`}
        >
          <Orbit className={`h-3.5 w-3.5 ${autoOrbit ? 'animate-spin' : ''}`} />
          <span className="hidden md:inline">Tour</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setAutoOrbit(false);
            const view = CAMERA_VIEWS.overview;
            targetCameraRef.current.pos.set(...view.pos);
            targetCameraRef.current.target.set(...view.target);
            targetCameraRef.current.lerping = true;
            onCameraPresetChange('overview');
          }}
          title="Reset Kamera 3D"
          className="btn-glass flex h-7 w-7 items-center justify-center rounded-[10px] bg-[#0c0c10]/82 backdrop-blur-xl"
          aria-label="Reset Kamera 3D"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        {/* TRUE Fullscreen 3D Model Toggle (Visible on BOTH Mobile AND Desktop!) */}
        <button
          type="button"
          onClick={toggleFullscreen3D}
          title={isFullscreen3D ? 'Keluar Fullscreen 3D (ESC)' : 'Layar Penuh 3D Model'}
          aria-label={isFullscreen3D ? 'Keluar Fullscreen 3D' : 'Fullscreen 3D Model'}
          className={`flex h-7 items-center gap-1 rounded-[10px] border px-2 text-[10.5px] font-medium backdrop-blur-xl transition ${
            isFullscreen3D
              ? 'accent-pill border-white/30 text-white shadow'
              : 'border-white/12 bg-[#0c0c10]/85 text-zinc-200 hover:border-amber-400/50 hover:text-white'
          }`}
        >
          {isFullscreen3D ? <Shrink className="h-3.5 w-3.5" /> : <Expand className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{isFullscreen3D ? 'Keluar' : 'Fullscreen'}</span>
        </button>

        {!isFullscreen3D && onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            title="Ciutkan 3D Studio agar Papan Tugas lebih luas"
            className="btn-glass hidden h-7 items-center gap-1 rounded-[10px] bg-[#0c0c10]/82 px-2 text-[10.5px] font-medium backdrop-blur-xl lg:flex"
          >
            <ChevronUp className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Ciutkan</span>
          </button>
        )}

        {!isFullscreen3D && (
          <button
            type="button"
            onClick={onToggleExpand}
            title={expanded ? 'Kembali ke tampilan split' : 'Perbesar 3D Kantor'}
            className="btn-purple hidden items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium lg:flex"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{expanded ? 'Split View' : 'Fokus 3D'}</span>
          </button>
        )}
      </div>

      {/* Bottom-Left Subtle Blender Navigation Legend */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 z-20 hidden items-center gap-2 rounded-[10px] border border-white/[0.07] bg-[#0c0c10]/72 px-2.5 py-1 font-mono text-[10px] text-zinc-400 backdrop-blur-md xl:flex">
        <span>Drag: Orbit</span>
        <span className="text-zinc-600">•</span>
        <span>Scroll: Zoom</span>
        <span className="text-zinc-600">•</span>
        <span>Klik Karakter: Buka Meja</span>
      </div>

      {/* Bottom-Right Living Activity Quick Switcher (Single-row scrollable on phones, clean on desktop) */}
      {onChangeActivity && (
        <div className="pointer-events-auto absolute bottom-2 right-2 left-2 z-30 flex items-center gap-1.5 rounded-[12px] border border-white/10 bg-[#0c0c10]/88 px-2 py-1.5 backdrop-blur-xl sm:bottom-2.5 sm:right-2.5 sm:left-auto">
          <div className="flex shrink-0 items-center rounded-[8px] border border-white/10 bg-black/50 p-0.5 font-mono text-[10px]">
            {(['priz', 'zutta', 'rpgbot'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setActivityAgent(u)}
                className={`rounded-[6px] px-2 py-0.5 font-semibold uppercase transition ${
                  activityAgent === u
                    ? 'accent-pill text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {u === 'rpgbot' ? 'XIlotlle' : u}
              </button>
            ))}
          </div>

          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto font-mono text-[9.5px] sm:text-[10px]">
            {ACTIVITY_OPTIONS.map((opt) => {
              const targetProf =
                activityAgent === 'priz'
                  ? prizProfile
                  : activityAgent === 'zutta'
                  ? zuttaProfile
                  : rpgProfile;
              const active = (targetProf?.activity || 'auto') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={`${opt.label} — ${opt.desc}`}
                  onClick={() => {
                    onChangeActivity(activityAgent, opt.id);
                    if (opt.id === 'sofa_tv') onCameraPresetChange('lounge');
                    else if (opt.id === 'lying' || opt.id === 'gaming') onCameraPresetChange('rest');
                    else if (opt.id === 'coffee') onCameraPresetChange('pantry');
                    else if (opt.id === 'balcony') onCameraPresetChange('balcony');
                    else if (opt.id === 'meeting') onCameraPresetChange('meeting');
                    else if (opt.id === 'server') onCameraPresetChange('server');
                    else if (opt.id === 'cat') onCameraPresetChange('cat');
                    else if (opt.id === 'working') onCameraPresetChange(activityAgent);
                    else if (opt.id === 'roaming' || opt.id === 'auto' || opt.id === 'tease') onCameraPresetChange('overview');
                  }}
                  className={`flex shrink-0 items-center gap-1 rounded-[8px] border px-1.5 py-0.5 transition sm:px-2 ${
                    active
                      ? 'accent-pill-soft text-white'
                      : 'border-white/10 bg-white/[0.04] text-zinc-400 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {opt.id === 'sofa_tv' && <Tv className="h-2.5 w-2.5 text-amber-300" />}
                  {opt.id === 'lying' && <Sofa className="h-2.5 w-2.5 text-amber-300" />}
                  {opt.id === 'gaming' && <Gamepad2 className="h-2.5 w-2.5 text-sky-300" />}
                  {opt.id === 'coffee' && <Coffee className="h-2.5 w-2.5 text-amber-300" />}
                  {opt.id === 'balcony' && <Trees className="h-2.5 w-2.5 text-emerald-300" />}
                  {opt.id === 'meeting' && <Users className="h-2.5 w-2.5 text-amber-200" />}
                  <span>{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
