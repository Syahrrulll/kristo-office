import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Box, Camera, ChevronUp, Maximize2, Minimize2, Orbit, Radio, RotateCcw } from 'lucide-react';
import type { AgentProfile, AgentUsername, FinanceData, OfficeTask, ServerStatusData } from '../types';
import { AvatarBadge } from './AvatarBadge';
import {
  createFloorTexture,
  createRugTexture,
  createSkylineTexture,
  drawDeskMonitorCanvas,
  drawWallBoardCanvas,
} from './office3d/materials';

export type CameraPreset = 'overview' | 'priz' | 'zutta' | 'server' | 'top';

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
}

interface ScreenAnchor {
  x: number;
  y: number;
  visible: boolean;
}

interface CharacterRig {
  root: THREE.Group;
  chairGroup: THREE.Group;
  bodyGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  headGroup: THREE.Group;
  eyes: THREE.Mesh[];
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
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
}

const CAMERA_VIEWS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [0.35, 3.8, 5.95], target: [0.0, 0.92, -0.88] },
  priz: { pos: [-1.15, 2.2, 2.05], target: [-2.3, 1.15, -0.82] },
  zutta: { pos: [1.15, 2.2, 2.05], target: [2.15, 1.15, -0.75] },
  server: { pos: [2.65, 2.45, 0.85], target: [4.55, 1.25, -2.7] },
  top: { pos: [0.0, 10.6, 2.2], target: [0.0, 0.2, -0.7] },
};

function buildWorkstationAndCharacter(
  scene: THREE.Scene,
  who: AgentUsername,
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

  // --- Luminous Floor Aura Ring ---
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.22, 1.33, 56),
    new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.45,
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
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  spawnBeam.position.set(0, 1.22, -0.58);
  root.add(spawnBeam);

  // --- Materials (PBR glass, matte walnut-slate, brushed gunmetal, subtle brass) ---
  const darkWalnutMat = new THREE.MeshStandardMaterial({
    color: 0x26212e,
    roughness: 0.42,
    metalness: 0.15,
  });
  const glassTopMat = new THREE.MeshPhysicalMaterial({
    color: 0x221f33,
    roughness: 0.09,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.88,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x454558,
    roughness: 0.25,
    metalness: 0.88,
  });
  const darkHardwareMat = new THREE.MeshStandardMaterial({
    color: 0x16161f,
    roughness: 0.32,
    metalness: 0.65,
  });

  // --- Overhead Suspended Linear Pendant Fixture + Steel Cables ---
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x525266, metalness: 0.8, roughness: 0.3 });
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
    new THREE.MeshBasicMaterial({ color: 0xf3e8ff })
  );
  pendantLed.position.set(0, 2.848, -0.05);
  root.add(pendantLed);

  const overheadLight = new THREE.PointLight(0xf3e8ff, 2.1, 5.2);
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

  // Glowing purple front edge LED diffuser
  const deskLed = new THREE.Mesh(
    new THREE.BoxGeometry(deskW - 0.08, 0.018, 0.022),
    new THREE.MeshBasicMaterial({ color: 0x9b72ff })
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
    new THREE.MeshBasicMaterial({ color: 0xb794f4, transparent: true, opacity: 0.72 })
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
      new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.72 })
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
        new THREE.MeshBasicMaterial({ color: 0xa78bfa })
      );
      fanGroup.add(fanRing);

      const bladeGroup = new THREE.Group();
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.014, 0.006),
          new THREE.MeshBasicMaterial({ color: 0xc4b5fd })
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

  // Desk ambient violet bounce light
  const monitorLight = new THREE.PointLight(0x9b72ff, 1.8, 3.8);
  monitorLight.position.set(0, deskH + 0.52, 0.28);
  root.add(monitorLight);

  // --- Executive Ergonomic Chair ---
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0, 0, -0.58);
  hitGroup.add(chairGroup);

  const chairMat = new THREE.MeshStandardMaterial({ color: 0x22222f, roughness: 0.48, metalness: 0.2 });
  const chairAccentMat = new THREE.MeshStandardMaterial({
    color: 0x8b5cf6,
    emissive: 0x6d28d9,
    emissiveIntensity: 0.35,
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

  // --- Articulated Stylized 3D Character (with Breathing & Blinking!) ---
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.52, 0.02);
  chairGroup.add(bodyGroup);

  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe8bc9e, roughness: 0.46, metalness: 0.04 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c1c28, roughness: 0.48, metalness: 0.14 }));
  const outfitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isPriz ? 0x2f2f40 : 0x3d3260,
      roughness: 0.46,
      metalness: isPriz ? 0.2 : 0.08,
    })
  );
  const innerOutfitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isPriz ? 0x5d5482 : 0x9b72ff,
      roughness: 0.48,
    })
  );
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1e2b, roughness: 0.62 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x353547, roughness: 0.38 }));

  for (const lx of [-0.12, 0.12]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.26, 6, 12), pantsMat);
    thigh.rotation.x = Math.PI / 2;
    thigh.position.set(lx, 0.05, 0.2);
    thigh.castShadow = true;
    bodyGroup.add(thigh);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 6, 12), pantsMat);
    shin.position.set(lx, -0.18, 0.36);
    shin.castShadow = true;
    bodyGroup.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.2), shoeMat);
    shoe.position.set(lx, -0.37, 0.41);
    bodyGroup.add(shoe);
  }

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

  return {
    root,
    chairGroup,
    bodyGroup,
    torsoMesh,
    headGroup,
    eyes,
    leftShoulder: leftArm.shoulder,
    rightShoulder: rightArm.shoulder,
    leftForearm: leftArm.forearm,
    rightForearm: rightArm.forearm,
    monitorLight,
    deskLampLight,
    auraRing,
    spawnBeam,
    pcFans,
    steamPuffs,
    screenCanvas,
    screenTex,
    solidMaterials,
    presenceLevel: 0.35,
    anchorWorldPos: new THREE.Vector3(),
    hitGroup,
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
}: Office3DSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ profiles, tasks, finance, serverStatus });
  stateRef.current = { profiles, tasks, finance, serverStatus };

  const [autoOrbit, setAutoOrbit] = useState(false);
  const autoOrbitRef = useRef(false);
  autoOrbitRef.current = autoOrbit;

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
  const [anchors, setAnchors] = useState<{
    priz: ScreenAnchor;
    zutta: ScreenAnchor;
    server: ScreenAnchor;
  }>({
    priz: { x: 0, y: 0, visible: false },
    zutta: { x: 0, y: 0, visible: false },
    server: { x: 0, y: 0, visible: false },
  });

  useEffect(() => {
    const view = CAMERA_VIEWS[cameraPreset];
    targetCameraRef.current.pos.set(...view.pos);
    targetCameraRef.current.target.set(...view.target);
    targetCameraRef.current.lerping = true;
  }, [cameraPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0b10);
    scene.fog = new THREE.FogExp2(0x0b0b10, 0.03);

    const camera = new THREE.PerspectiveCamera(
      39,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      85
    );
    camera.position.set(...CAMERA_VIEWS.overview.pos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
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
    controls.minDistance = 2.8;
    controls.maxDistance = 15.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minPolarAngle = 0.18;
    controls.autoRotateSpeed = 0.85;

    const stopLerp = () => {
      targetCameraRef.current.lerping = false;
    };
    controls.addEventListener('start', stopLerp);

    // --- Architectural Studio Lighting ---
    const hemiLight = new THREE.HemisphereLight(0xeee8ff, 0x221d33, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(5.2, 10.0, 7.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -8.5;
    keyLight.shadow.camera.right = 8.5;
    keyLight.shadow.camera.top = 8.5;
    keyLight.shadow.camera.bottom = -8.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const purpleRimLeft = new THREE.PointLight(0x9b72ff, 3.8, 16);
    purpleRimLeft.position.set(-5.0, 3.3, -1.6);
    scene.add(purpleRimLeft);

    const purpleRimRight = new THREE.PointLight(0x8b5cf6, 3.4, 16);
    purpleRimRight.position.set(5.0, 3.3, -1.4);
    scene.add(purpleRimRight);

    const frontFill = new THREE.DirectionalLight(0xd8d4ff, 0.72);
    frontFill.position.set(-3, 4, 8);
    scene.add(frontFill);

    // --- Blender Viewport Infinite Reference Grid ---
    const blenderGrid = new THREE.GridHelper(36, 36, 0x453475, 0x1a1826);
    blenderGrid.position.y = -0.25;
    scene.add(blenderGrid);

    // --- Procedural Dark Walnut-Slate Architectural Floor Slab ---
    const floorTex = createFloorTexture();
    const rugTex = createRugTexture();
    const skylineTex = createSkylineTexture();

    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.24, 7.8),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.34,
        metalness: 0.22,
      })
    );
    floorSlab.position.set(0, -0.12, -0.4);
    floorSlab.receiveShadow = true;
    scene.add(floorSlab);

    // Glowing violet perimeter bevel trim around diorama base
    const slabEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(11.84, 0.25, 7.84)),
      new THREE.LineBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.65 })
    );
    slabEdge.position.set(0, -0.12, -0.4);
    scene.add(slabEdge);

    // Plush Studio Area Rug beneath Priz & Zutta Workstations
    const rugMesh = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.02, 4.35),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92, metalness: 0.02 })
    );
    rugMesh.position.set(-0.05, 0.01, -0.58);
    rugMesh.receiveShadow = true;
    scene.add(rugMesh);

    // --- Back Architectural Wall + Acoustic Wood-Charcoal Slats + Violet Cove Uplight ---
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x191924, roughness: 0.58, metalness: 0.16 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.8, 3.85, 0.16), wallMat);
    backWall.position.set(0, 1.925, -4.22);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // Vertical 3D Acoustic Architectural Slats flanking the center telemetry display
    const slatMat = new THREE.MeshStandardMaterial({ color: 0x2a2436, roughness: 0.48, metalness: 0.15 });
    for (let sx = -5.55; sx <= 5.55; sx += 0.22) {
      if (sx > -2.35 && sx < 2.05) continue; // Center gap for Live Command Wall Screen
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 3.55, 0.08), slatMat);
      slat.position.set(sx, 1.85, -4.1);
      slat.castShadow = true;
      slat.receiveShadow = true;
      scene.add(slat);
    }

    // Subtle glowing violet architectural wall cove bars
    const coveLightTop = new THREE.Mesh(
      new THREE.BoxGeometry(11.2, 0.042, 0.045),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa })
    );
    coveLightTop.position.set(0, 3.72, -4.08);
    scene.add(coveLightTop);

    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(11.7, 0.09, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x262634, roughness: 0.4, metalness: 0.6 })
    );
    baseboard.position.set(0, 0.045, -4.12);
    scene.add(baseboard);

    // Architectural Cutaway Overhead Beam Frame (adds genuine Blender architectural studio depth!)
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x1e1e2b, roughness: 0.4, metalness: 0.65 });
    const topBeamBack = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.16, 0.22), beamMat);
    topBeamBack.position.set(0, 3.82, -4.15);
    scene.add(topBeamBack);

    const topBeamLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 7.8), beamMat);
    topBeamLeft.position.set(-5.82, 3.82, -0.4);
    scene.add(topBeamLeft);

    // --- Panoramic Left Glass Window with Glowing Nocturnal City Skyline Backdrop ---
    const skylinePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, 3.55),
      new THREE.MeshBasicMaterial({ map: skylineTex })
    );
    skylinePlane.rotation.y = Math.PI / 2;
    skylinePlane.position.set(-5.96, 1.88, -0.4);
    scene.add(skylinePlane);

    const windowGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 3.55, 7.5),
      new THREE.MeshPhysicalMaterial({
        color: 0x241d3a,
        roughness: 0.08,
        metalness: 0.15,
        transparent: true,
        opacity: 0.28,
        clearcoat: 1.0,
      })
    );
    windowGlass.position.set(-5.82, 1.88, -0.4);
    scene.add(windowGlass);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x292938, roughness: 0.35, metalness: 0.78 });
    for (const mz of [-4.12, -2.25, -0.38, 1.48, 3.35]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.65, 0.08), frameMat);
      mullion.position.set(-5.82, 1.88, mz);
      scene.add(mullion);
    }
    const windowSill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 7.6), frameMat);
    windowSill.position.set(-5.8, 0.05, -0.4);
    scene.add(windowSill);

    // --- Live Back Wall Command Display ---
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
      new THREE.BoxGeometry(4.22, 1.76, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x161622, roughness: 0.28, metalness: 0.78 })
    );
    wallScreenFrame.position.set(-0.15, 2.52, -4.02);
    scene.add(wallScreenFrame);

    const wallScreenFace = new THREE.Mesh(
      new THREE.PlaneGeometry(4.04, 1.6),
      new THREE.MeshStandardMaterial({
        map: wallTex,
        emissive: 0xffffff,
        emissiveMap: wallTex,
        emissiveIntensity: 0.88,
        roughness: 0.18,
      })
    );
    wallScreenFace.position.set(-0.15, 2.52, -3.966);
    scene.add(wallScreenFace);

    // --- Executive Bookshelf & Floating Violet Crystal Display (Back-Left behind Priz) ---
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(-3.95, 0, -3.72);
    scene.add(shelfGroup);

    const shelfFrameMat = new THREE.MeshStandardMaterial({ color: 0x1d1b28, roughness: 0.4, metalness: 0.45 });
    const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.3, 0.06), shelfFrameMat);
    shelfBack.position.set(0, 1.15, -0.2);
    shelfGroup.add(shelfBack);
    for (const sx of [-0.75, 0.75]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.44), shelfFrameMat);
      side.position.set(sx, 1.15, 0);
      shelfGroup.add(side);
    }
    for (const sy of [0.06, 0.78, 1.5, 2.24]) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.05, 0.44), shelfFrameMat);
      plank.position.set(0, sy, 0);
      shelfGroup.add(plank);
      if (sy > 0.1 && sy < 2.2) {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(1.42, 0.015, 0.02),
          new THREE.MeshBasicMaterial({ color: 0x8b5cf6 })
        );
        strip.position.set(0, sy - 0.032, -0.15);
        shelfGroup.add(strip);
      }
    }
    // Stylized books on middle shelf
    const bookColors = [0x4c1d95, 0x2e2a45, 0x3b3556, 0x6d28d9, 0x272736, 0x5b21b6];
    bookColors.forEach((col, idx) => {
      const bh = 0.24 + (idx % 3) * 0.05;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, bh, 0.24),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })
      );
      book.position.set(-0.52 + idx * 0.095, 0.8 + bh / 2, 0.02);
      shelfGroup.add(book);
    });
    // Rotating Violet Studio Crystal Trophy on top shelf!
    const crystalTrophy = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({
        color: 0xc4b5fd,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.75,
        roughness: 0.12,
        metalness: 0.5,
      })
    );
    crystalTrophy.position.set(0.15, 1.78, 0.02);
    shelfGroup.add(crystalTrophy);

    // --- Fluted Designer Planter + Layered Monstera Plant (Back-Left Corner) ---
    const plantGroup = new THREE.Group();
    plantGroup.position.set(-5.15, 0, -3.28);
    scene.add(plantGroup);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.25, 0.5, 20),
      new THREE.MeshStandardMaterial({ color: 0x2c2a3a, roughness: 0.45, metalness: 0.2 })
    );
    pot.position.y = 0.25;
    pot.castShadow = true;
    plantGroup.add(pot);

    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x1f6e50, roughness: 0.52 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x288462, roughness: 0.55 });
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2;
      const tier = i % 2;
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 0.72 + tier * 0.22, 7),
        tier === 0 ? leafMat1 : leafMat2
      );
      leaf.position.set(Math.cos(ang) * (0.14 + tier * 0.08), 0.78 + tier * 0.16, Math.sin(ang) * (0.14 + tier * 0.08));
      leaf.rotation.z = -Math.cos(ang) * (0.42 + tier * 0.14);
      leaf.rotation.x = Math.sin(ang) * (0.42 + tier * 0.14);
      leaf.castShadow = true;
      plantGroup.add(leaf);
    }

    // --- Modern Cozy Lounge Sofa + Violet Pillows + Glass Coffee Table (Front-Left) ---
    const loungeGroup = new THREE.Group();
    loungeGroup.position.set(-4.85, 0, 1.5);
    loungeGroup.rotation.y = Math.PI / 2;
    scene.add(loungeGroup);

    const sofaFabric = new THREE.MeshStandardMaterial({ color: 0x252434, roughness: 0.82 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.78 });

    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 0.82), sofaFabric);
    sofaBase.position.y = 0.2;
    sofaBase.castShadow = true;
    loungeGroup.add(sofaBase);

    for (const cx of [-0.5, 0.5]) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.74), sofaFabric);
      cushion.position.set(cx, 0.38, 0.04);
      cushion.castShadow = true;
      loungeGroup.add(cushion);
    }

    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.56, 0.2), sofaFabric);
    sofaBack.position.set(0, 0.62, -0.32);
    sofaBack.castShadow = true;
    loungeGroup.add(sofaBack);

    for (const ax of [-1.02, 1.02]) {
      const armRest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.82), sofaFabric);
      armRest.position.set(ax, 0.44, 0);
      loungeGroup.add(armRest);
    }

    // Plush violet accent throw pillows
    const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.12), pillowMat);
    pillow1.position.set(-0.68, 0.56, -0.15);
    pillow1.rotation.z = 0.18;
    pillow1.rotation.x = -0.15;
    loungeGroup.add(pillow1);

    const pillow2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.11), pillowMat);
    pillow2.position.set(0.7, 0.54, -0.15);
    pillow2.rotation.z = -0.22;
    pillow2.rotation.x = -0.15;
    loungeGroup.add(pillow2);

    // Glass Coffee Table in front of sofa
    const coffeeTable = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.04, 0.56),
      new THREE.MeshPhysicalMaterial({
        color: 0x242038,
        roughness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.78,
      })
    );
    coffeeTable.position.set(0, 0.36, 0.92);
    loungeGroup.add(coffeeTable);

    const coffeeBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.4), frameMat);
    coffeeBase.position.set(0, 0.17, 0.92);
    loungeGroup.add(coffeeBase);

    // --- Pro 3D Server Downloader Rack (Back-Right Corner on Steel Plinth) ---
    const serverGroup = new THREE.Group();
    serverGroup.position.set(4.58, 0, -2.85);
    serverGroup.rotation.y = -0.32;
    scene.add(serverGroup);

    const serverPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.08, 1.24),
      new THREE.MeshStandardMaterial({ color: 0x222230, roughness: 0.4, metalness: 0.6 })
    );
    serverPlinth.position.y = 0.04;
    serverGroup.add(serverPlinth);

    const rackCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.25, 0.96),
      new THREE.MeshStandardMaterial({ color: 0x161620, roughness: 0.32, metalness: 0.76 })
    );
    rackCabinet.position.y = 1.2;
    rackCabinet.castShadow = true;
    serverGroup.add(rackCabinet);

    // Rack front violet edge frame
    const rackEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.12, 2.27, 0.98)),
      new THREE.LineBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.45 })
    );
    rackEdge.position.y = 1.2;
    serverGroup.add(rackEdge);

    const serverLeds: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < 6; i++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.94, 0.21, 0.045),
        new THREE.MeshStandardMaterial({ color: 0x222230, roughness: 0.35, metalness: 0.7 })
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

    const serverLight = new THREE.PointLight(0x22c55e, 1.4, 4.2);
    serverLight.position.set(4.2, 1.3, -2.0);
    scene.add(serverLight);

    // --- Atmospheric Floating Studio Light Motes (Subtle Blender Cycles volumetric feel) ---
    const moteCount = 55;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 10.5;
      motePos[i * 3 + 1] = 0.4 + Math.random() * 3.1;
      motePos[i * 3 + 2] = -3.6 + Math.random() * 6.2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xc4b5fd,
        size: 0.045,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    scene.add(motes);

    // --- Build Priz (Bos, Left) & Zutta (Karyawan, Right) Workstations & Characters ---
    const prizRig = buildWorkstationAndCharacter(scene, 'priz', [-2.28, 0, -0.78], 0.24);
    const zuttaRig = buildWorkstationAndCharacter(scene, 'zutta', [2.14, 0, -0.7], -0.26);

    // --- Raycasting for Hover & Click on 3D Characters ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const pickAgent = (clientX: number, clientY: number): AgentUsername | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([prizRig.hitGroup, zuttaRig.hitGroup], true);
      if (hits.length === 0) return null;
      let curr: THREE.Object3D | null = hits[0].object;
      while (curr) {
        if (curr.userData?.agent === 'priz' || curr.userData?.agent === 'zutta') {
          return curr.userData.agent;
        }
        curr = curr.parent;
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const picked = pickAgent(e.clientX, e.clientY);
      setHoveredAgent(picked);
      renderer.domElement.style.cursor = picked ? 'pointer' : 'grab';
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const picked = pickAgent(e.clientX, e.clientY);
      if (picked) onSelectAgentRef.current(picked);
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // --- Animation Loop ---
    const clock = new THREE.Clock();
    let rafId = 0;
    let lastCanvasRedraw = 0;
    let lastAnchorUpdate = 0;
    const projVec = new THREE.Vector3();

    const animateCharacter = (
      rig: CharacterRig,
      who: AgentUsername,
      profile: AgentProfile | undefined,
      t: number,
      dt: number
    ) => {
      const status = profile?.status || 'offline';
      const isLive = Boolean(profile?.museConnected || profile?.isConnected || status !== 'offline');
      const targetPresence = isLive && status !== 'offline' ? 1 : 0.22;
      rig.presenceLevel += (targetPresence - rig.presenceLevel) * Math.min(1, dt * 5);

      const isGhost = rig.presenceLevel < 0.85;
      for (const m of rig.solidMaterials) {
        m.transparent = isGhost;
        m.opacity = rig.presenceLevel;
      }

      const beamMat = rig.spawnBeam.material as THREE.MeshBasicMaterial;
      const transitionDelta = Math.abs(targetPresence - rig.presenceLevel);
      beamMat.opacity = transitionDelta > 0.03 ? Math.min(0.32, transitionDelta * 0.7) : 0;

      // Subtle natural breathing chest animation + eye blinking every ~4 seconds
      rig.torsoMesh.scale.y = 1.0 + Math.sin(t * 2.1 + (who === 'priz' ? 0 : 1.7)) * 0.022;
      const blinkCycle = (t + (who === 'priz' ? 0.5 : 2.3)) % 4.2;
      const blinkScale = blinkCycle > 4.04 ? 0.12 : 1.0;
      for (const eye of rig.eyes) {
        eye.scale.y = blinkScale;
      }

      // Spin Zutta's 3 illuminated PC cooling fans continuously when active
      for (const fan of rig.pcFans) {
        fan.rotation.z -= dt * (isLive && status === 'active' ? 7.5 : 1.8);
      }

      // Animate Priz's espresso steam wisps rising softly
      rig.steamPuffs.forEach((puff, idx) => {
        const cycle = (t * 0.55 + idx * 0.33) % 1;
        puff.position.y = 0.78 + 0.14 + cycle * 0.22;
        puff.scale.setScalar(0.75 + cycle * 0.65);
        (puff.material as THREE.MeshBasicMaterial).opacity =
          isLive ? Math.sin(cycle * Math.PI) * 0.28 : 0.04;
      });

      const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
      if (isLive && status === 'active') {
        auraMat.color.setHex(0x8b5cf6);
        auraMat.opacity = 0.44 + Math.sin(t * 2.6) * 0.14;
        rig.monitorLight.color.setHex(0x9b72ff);
        rig.monitorLight.intensity = 1.85 + Math.sin(t * 3.1) * 0.2;
        rig.deskLampLight.intensity = 1.45;
      } else if (isLive && status === 'waiting') {
        auraMat.color.setHex(0xf59e0b);
        auraMat.opacity = 0.34 + Math.sin(t * 1.6) * 0.1;
        rig.monitorLight.color.setHex(0xf59e0b);
        rig.monitorLight.intensity = 0.9;
        rig.deskLampLight.intensity = 0.9;
      } else {
        auraMat.color.setHex(0x3f3f46);
        auraMat.opacity = 0.16;
        rig.monitorLight.intensity = 0.2;
        rig.deskLampLight.intensity = 0.35;
      }

      if (isLive && status === 'active') {
        if (who === 'priz') {
          rig.chairGroup.rotation.y = Math.sin(t * 0.65) * 0.12;
          rig.bodyGroup.rotation.x = 0.06 + Math.sin(t * 1.4) * 0.015;
          rig.headGroup.rotation.y = Math.sin(t * 0.85) * 0.38;
          rig.headGroup.rotation.x = 0.05 + Math.sin(t * 1.9) * 0.04;
          rig.leftShoulder.rotation.x = -0.18;
          rig.leftForearm.rotation.x = -0.15;
          rig.rightShoulder.rotation.x = -0.22 + Math.sin(t * 2.2) * 0.04;
          rig.rightForearm.rotation.y = Math.sin(t * 2.2) * 0.13;
        } else {
          rig.chairGroup.rotation.y = Math.sin(t * 0.9) * 0.04;
          rig.bodyGroup.rotation.x = 0.14 + Math.sin(t * 3.2) * 0.018;
          rig.headGroup.rotation.y = Math.sin(t * 1.15) * 0.26;
          rig.headGroup.rotation.x = 0.14 + Math.sin(t * 4.2) * 0.03;
          rig.leftShoulder.rotation.x = -0.32 + Math.sin(t * 9.5) * 0.06;
          rig.rightShoulder.rotation.x = -0.32 + Math.cos(t * 9.5) * 0.06;
          rig.leftForearm.rotation.x = Math.sin(t * 11.0) * 0.15;
          rig.rightForearm.rotation.x = Math.cos(t * 11.0) * 0.15;
          rig.rightForearm.rotation.y = 0;
        }
      } else if (isLive && status === 'waiting') {
        rig.chairGroup.rotation.y = Math.sin(t * 0.75) * 0.26;
        rig.bodyGroup.rotation.x = -0.06;
        rig.headGroup.rotation.y = Math.sin(t * 0.55) * 0.3;
        rig.headGroup.rotation.x = -0.04;
        rig.leftShoulder.rotation.x = 0.05;
        rig.rightShoulder.rotation.x = 0.05;
        rig.leftForearm.rotation.x = 0.1;
        rig.rightForearm.rotation.x = 0.1;
      } else {
        rig.chairGroup.rotation.y = 0;
        rig.bodyGroup.rotation.x = 0;
        rig.headGroup.rotation.y = 0;
        rig.headGroup.rotation.x = 0.18;
        rig.leftShoulder.rotation.x = 0.12;
        rig.rightShoulder.rotation.x = 0.12;
        rig.leftForearm.rotation.x = 0.15;
        rig.rightForearm.rotation.x = 0.15;
      }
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

      animateCharacter(prizRig, 'priz', prizProf, t, dt);
      animateCharacter(zuttaRig, 'zutta', zuttaProf, t, dt);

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
      serverLight.intensity = curServer.isOnline ? 1.25 + Math.sin(t * 2.5) * 0.2 : 1.5 * Math.abs(Math.sin(t * 4));

      if (t - lastCanvasRedraw > 0.25) {
        lastCanvasRedraw = t;
        drawDeskMonitorCanvas(prizRig.screenCanvas, 'priz', prizProf, t);
        prizRig.screenTex.needsUpdate = true;
        drawDeskMonitorCanvas(zuttaRig.screenCanvas, 'zutta', zuttaProf, t);
        zuttaRig.screenTex.needsUpdate = true;
        drawWallBoardCanvas(wallCanvas, curProfiles, curTasks, curFinance, curServer);
        wallTex.needsUpdate = true;
      }

      renderer.render(scene, camera);

      if (t - lastAnchorUpdate > 0.033) {
        lastAnchorUpdate = t;
        prizRig.anchorWorldPos.set(-0.12, 1.86, -0.58);
        prizRig.root.localToWorld(prizRig.anchorWorldPos);

        zuttaRig.anchorWorldPos.set(0.12, 1.86, -0.58);
        zuttaRig.root.localToWorld(zuttaRig.anchorWorldPos);

        // Anchor Server Downloader badge cleanly along the lower-front of the rack so it never overlaps top-right toolbar
        const serverWorldPos = new THREE.Vector3(4.58, 1.35, -2.25);

        setAnchors({
          priz: projectToScreen(prizRig.anchorWorldPos),
          zutta: projectToScreen(zuttaRig.anchorWorldPos),
          server: projectToScreen(serverWorldPos),
        });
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
      prizRig.screenTex.dispose();
      zuttaRig.screenTex.dispose();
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

  const renderFloatingAgentBubble = (
    profile: AgentProfile | undefined,
    anchor: ScreenAnchor,
    who: AgentUsername
  ) => {
    if (!profile || !anchor.visible) return null;
    const isLive = profile.isConnected;
    const dotColor = !isLive
      ? 'bg-zinc-500'
      : profile.status === 'active'
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
      : 'bg-amber-400';
    const isHovered = hoveredAgent === who;

    const actionText = !isLive
      ? 'Belum terhubung'
      : profile.status === 'waiting'
      ? 'Menunggu tugas...'
      : profile.currentTask || (who === 'priz' ? 'Memantau tim' : 'Aktif bekerja');

    // Prevent bubble from ever overlapping the top 3D viewport toolbar in compact height
    const clampedTop = Math.max(86, anchor.y);

    return (
      <button
        type="button"
        onClick={() => onSelectAgent(who)}
        style={{
          left: `${anchor.x}px`,
          top: `${clampedTop}px`,
          transform: 'translate(-50%, -100%)',
        }}
        className={`pointer-events-auto absolute z-20 max-w-[238px] rounded-[13px] border px-2.5 py-1.5 text-left backdrop-blur-xl transition-all duration-150 ${
          isLive
            ? isHovered
              ? 'border-violet-300/85 bg-[#151122]/92 shadow-[0_10px_28px_rgba(139,92,246,0.52)] scale-[1.03]'
              : 'border-violet-400/55 bg-[#120f1c]/86 shadow-[0_8px_24px_rgba(124,58,237,0.34)]'
            : 'border-white/15 bg-[#0c0c10]/80 hover:border-violet-400/40'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <AvatarBadge username={who} status={profile.status} size="xs" showDot={false} />
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} />
            <span className="text-[11px] font-semibold text-white">{profile.name}</span>
            <span className="font-mono text-[9px] uppercase text-violet-300">{profile.title}</span>
          </div>
          {isLive ? (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[8px] font-semibold text-emerald-200">
              <Radio className="h-2.5 w-2.5 animate-pulse" />
              {profile.connectionMode === 'ws' ? 'LIVE WS' : 'LIVE HB'}
            </span>
          ) : (
            <span className="font-mono text-[8px] uppercase text-zinc-500">OFFLINE</span>
          )}
        </div>
        <p className="mt-0.5 truncate text-[10.5px] leading-tight text-zinc-300">{actionText}</p>
      </button>
    );
  };

  return (
    <section
      className="glass-card relative flex min-h-[190px] flex-1 flex-col overflow-hidden"
      aria-label="Ruang Kantor 3D Interaktif"
    >
      {/* 3D WebGL Canvas Mount */}
      <div ref={mountRef} className="relative h-full w-full flex-1 select-none" />

      {/* 3D Projected Floating Character Speech Bubbles */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {renderFloatingAgentBubble(prizProfile, anchors.priz, 'priz')}
        {renderFloatingAgentBubble(zuttaProfile, anchors.zutta, 'zutta')}

        {anchors.server.visible && (
          <div
            style={{
              left: `${anchors.server.x}px`,
              top: `${Math.max(54, anchors.server.y)}px`,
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

      {/* Top-Left Blender Viewport Camera Preset Toolbar */}
      <div className="pointer-events-auto absolute left-3 top-3 z-30 flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-1.5 rounded-[12px] border border-white/10 bg-[#0c0c10]/82 px-2.5 py-1.5 backdrop-blur-xl">
          <Box className="h-3.5 w-3.5 text-violet-400" />
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-200">
            3D Studio
          </span>
        </div>

        <div className="flex items-center rounded-[12px] border border-white/10 bg-[#0c0c10]/82 p-0.5 font-mono text-[10px] backdrop-blur-xl">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'priz', label: 'Priz' },
              { id: 'zutta', label: 'Zutta' },
              { id: 'server', label: 'Server' },
              { id: 'top', label: 'Top' },
            ] as const
          ).map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => onCameraPresetChange(cam.id)}
              className={`rounded-[9px] px-2.5 py-1 transition ${
                cameraPreset === cam.id
                  ? 'bg-violet-600 text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top-Right Blender Axis Badge + Auto-Orbit Tour + Reset + Expand 3D */}
      <div className="pointer-events-auto absolute right-3 top-3 z-30 flex items-center gap-1.5">
        <div className="hidden items-center gap-1.5 rounded-[12px] border border-white/10 bg-[#0c0c10]/82 px-2.5 py-1.5 font-mono text-[10px] backdrop-blur-xl sm:flex">
          <Camera className="h-3 w-3 text-violet-400" />
          <span className="text-red-400">X</span>
          <span className="text-emerald-400">Y</span>
          <span className="text-violet-400">Z</span>
        </div>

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

        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            title="Ciutkan 3D Studio agar Papan Tugas lebih luas"
            className="btn-glass flex h-7 items-center gap-1 rounded-[10px] bg-[#0c0c10]/82 px-2 text-[10.5px] font-medium backdrop-blur-xl"
          >
            <ChevronUp className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Ciutkan</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleExpand}
          title={expanded ? 'Kembali ke tampilan split' : 'Perbesar 3D Kantor'}
          className="btn-purple flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium"
        >
          {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{expanded ? 'Split View' : 'Fokus 3D'}</span>
        </button>
      </div>

      {/* Bottom-Left Subtle Blender Navigation Legend */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 z-20 hidden items-center gap-2 rounded-[10px] border border-white/[0.07] bg-[#0c0c10]/72 px-2.5 py-1 font-mono text-[10px] text-zinc-400 backdrop-blur-md sm:flex">
        <span>Drag: Orbit</span>
        <span className="text-zinc-600">•</span>
        <span>Scroll: Zoom</span>
        <span className="text-zinc-600">•</span>
        <span>Klik Karakter: Buka Meja</span>
      </div>
    </section>
  );
}
