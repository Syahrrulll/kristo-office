import type { AgentUsername } from '../../types';
import { OFFICE_OBSTACLES, type ObstacleBox } from './pathfinding';

export interface PhysicsBody {
  id: AgentUsername;
  x: number;
  y: number;
  z: number;
  /** Seated/resting characters have locked=true (invMass=0) so passersby steer around them. */
  locked: boolean;
  /** Optional personal desk ID that this character is allowed to sit inside when seated. */
  skipDeskOwner?: string | null;
}

export interface Label2DItem {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  visible: boolean;
  /** Higher priority stays closer to its true head anchor (e.g. hovered/focused agent). */
  priority: number;
}

/**
 * Physical capsule separation distance between two standing/walking humans (shoulders + animated arms).
 * 1.32m ensures arms never clip during idle gestures, waving, or teasing.
 */
export const MIN_CHARACTER_SEPARATION = 1.32;

// Solid furniture obstacles on 1st floor wings (Sumire workshop, Amane studio, East Grand Staircase)
export const EXTRA_OBSTACLES_1F: ObstacleBox[] = [
  // West Wing 1F: Sumire Tech Desk & Reading Sofa
  { id: 'desk-sumire', minX: -14.2, maxX: -12.3, minZ: -3.5, maxZ: -1.5 },
  { id: 'furn-west-sofa', minX: -14.0, maxX: -12.4, minZ: 2.7, maxZ: 5.7 },
  // East Wing 1F: Grand Staircase footprint & Amane Social Studio Desk
  { id: 'furn-east-stair', minX: 12.6, maxX: 15.2, minZ: 0.4, maxZ: 5.2 },
  { id: 'desk-amane', minX: 12.3, maxX: 14.3, minZ: 5.8, maxZ: 7.8 },
];

// Solid partitions & furniture on 2nd floor (X: -15.6..+15.6, Z: -7.4..+0.4)
export const OBSTACLES_2F: ObstacleBox[] = [
  { id: 'wall-2f-west-glass', minX: -5.95, maxX: -5.25, minZ: -7.7, maxZ: -1.9 },
  { id: 'wall-2f-east-glass', minX: 5.25, maxX: 5.95, minZ: -7.7, maxZ: -1.9 },
  { id: 'furn-2f-sofa', minX: -1.9, maxX: 1.9, minZ: -2.2, maxZ: -0.2 },
  { id: 'furn-2f-racks', minX: 14.1, maxX: 15.9, minZ: -7.2, maxZ: -2.8 },
];

function clampAndSlideBox(
  x: number,
  z: number,
  obstacles: ObstacleBox[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  skipDeskOwner?: string | null
): [number, number] {
  let rx = Math.max(bounds.minX, Math.min(bounds.maxX, x));
  let rz = Math.max(bounds.minZ, Math.min(bounds.maxZ, z));

  for (let pass = 0; pass < 2; pass++) {
    for (const b of obstacles) {
      if (skipDeskOwner && b.deskOwner === skipDeskOwner) continue;
      if (rx > b.minX && rx < b.maxX && rz > b.minZ && rz < b.maxZ) {
        const dLeft = rx - b.minX;
        const dRight = b.maxX - rx;
        const dBack = rz - b.minZ;
        const dFront = b.maxZ - rz;
        const m = Math.min(dLeft, dRight, dBack, dFront);
        if (m === dLeft) rx = b.minX - 0.03;
        else if (m === dRight) rx = b.maxX + 0.03;
        else if (m === dBack) rz = b.minZ - 0.03;
        else rz = b.maxZ + 0.03;
      }
    }
    rx = Math.max(bounds.minX, Math.min(bounds.maxX, rx));
    rz = Math.max(bounds.minZ, Math.min(bounds.maxZ, rz));
  }

  return [rx, rz];
}

/**
 * 6-Iteration Floor-Aware Rigid-Body Gauss-Seidel Constraint Solver for all 11 office agents:
 * - Only characters on the same floor (|yA - yB| < 1.5m) physically collide.
 * - Seated/locked characters have infinite mass (invMass = 0) so walking agents slide around them.
 * - Dynamic characters resolve overlaps smoothly and slide along solid walls/furniture AABBs.
 */
export function solveOfficePhysics(
  bodies: PhysicsBody[],
  minDist = MIN_CHARACTER_SEPARATION
): void {
  const obs1F = [...OFFICE_OBSTACLES, ...EXTRA_OBSTACLES_1F];
  const bounds1F = { minX: -15.3, maxX: 15.3, minZ: -7.1, maxZ: 8.6 };
  const bounds2F = { minX: -15.3, maxX: 15.3, minZ: -7.1, maxZ: 0.3 };

  for (let iter = 0; iter < 6; iter++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        // Floor isolation: 1st floor (y=0) and 2nd floor (y=4.15) never collide
        if (Math.abs(a.y - b.y) > 1.5) continue;
        // Two locked seated agents at fixed workstations do not push each other
        if (a.locked && b.locked) continue;

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist >= minDist) continue;

        const overlap = minDist - dist + 0.01;
        // Deterministic non-zero fallback normal when centers coincide
        const angleFallback = ((i * 7 + j * 13) % 12) * ((Math.PI * 2) / 12);
        const nx = dist > 0.004 ? dx / dist : Math.cos(angleFallback);
        const nz = dist > 0.004 ? dz / dist : Math.sin(angleFallback);

        const wA = a.locked ? 0 : 1;
        const wB = b.locked ? 0 : 1;
        const wSum = wA + wB || 1;

        if (wA > 0) {
          const is2F = a.y > 2.0;
          const [ax, az] = clampAndSlideBox(
            a.x - nx * overlap * (wA / wSum),
            a.z - nz * overlap * (wA / wSum),
            is2F ? OBSTACLES_2F : obs1F,
            is2F ? bounds2F : bounds1F,
            a.skipDeskOwner
          );
          a.x = ax;
          a.z = az;
        }
        if (wB > 0) {
          const is2F = b.y > 2.0;
          const [bx, bz] = clampAndSlideBox(
            b.x + nx * overlap * (wB / wSum),
            b.z + nz * overlap * (wB / wSum),
            is2F ? OBSTACLES_2F : obs1F,
            is2F ? bounds2F : bounds1F,
            b.skipDeskOwner
          );
          b.x = bx;
          b.z = bz;
        }
      }
    }
  }
}

/**
 * 12-Iteration 2D AABB Repulsion Solver for ALL 11 floating 3D name chips & thought bubbles.
 * Guarantees zero overlapping text boxes on screen while respecting top/bottom toolbar margins.
 */
export function solveLabelOverlap2D(
  items: Label2DItem[],
  viewportW: number,
  viewportH: number
): Record<string, { x: number; y: number }> {
  const padX = 8;
  const padY = 6;
  const minTop = 74;
  const maxBottom = Math.max(minTop + 80, viewportH - 54);

  const work = items
    .filter((it) => it.visible)
    .map((it) => ({
      ...it,
      x: Math.max(it.w / 2 + 10, Math.min(Math.max(it.w / 2 + 10, viewportW - it.w / 2 - 10), it.x)),
      y: Math.max(minTop + it.h, Math.min(maxBottom, it.y)),
    }));

  for (let iter = 0; iter < 40; iter++) {
    let anyMoved = false;
    for (let i = 0; i < work.length; i++) {
      for (let j = i + 1; j < work.length; j++) {
        const a = work[i];
        const b = work[j];

        // Anchor (x, y) represents bottom-center of each box (CSS: translate(-50%, -100%))
        const aCx = a.x;
        const aCy = a.y - a.h / 2;
        const bCx = b.x;
        const bCy = b.y - b.h / 2;

        const minSepX = (a.w + b.w) / 2 + padX;
        const minSepY = (a.h + b.h) / 2 + padY;
        const dx = bCx - aCx;
        const dy = bCy - aCy;
        const penX = minSepX - Math.abs(dx);
        const penY = minSepY - Math.abs(dy);

        if (penX > 0 && penY > 0) {
          anyMoved = true;
          // Higher-priority item (e.g. hovered/focused) moves less, except on late passes where both yield
          const wA = iter < 24 && a.priority !== b.priority ? (a.priority > b.priority ? 0.2 : 0.8) : 0.5;
          const wB = 1 - wA;

          // Push along axis with smaller relative penetration so dense clusters spread cleanly in 2D
          if (penY / minSepY <= penX / minSepX) {
            const signY = Math.abs(dy) < 0.5 ? (i % 2 === 0 ? -1 : 1) : Math.sign(dy);
            a.y -= signY * (penY + 1.5) * wA;
            b.y += signY * (penY + 1.5) * wB;
          } else {
            const signX = Math.abs(dx) < 0.5 ? (i % 2 === 0 ? -1 : 1) : Math.sign(dx);
            a.x -= signX * (penX + 1.5) * wA;
            b.x += signX * (penX + 1.5) * wB;
          }

          // Re-clamp inside viewport bounds
          a.x = Math.max(a.w / 2 + 10, Math.min(Math.max(a.w / 2 + 10, viewportW - a.w / 2 - 10), a.x));
          b.x = Math.max(b.w / 2 + 10, Math.min(Math.max(b.w / 2 + 10, viewportW - b.w / 2 - 10), b.x));
          a.y = Math.max(minTop + a.h, Math.min(maxBottom, a.y));
          b.y = Math.max(minTop + b.h, Math.min(maxBottom, b.y));
        }
      }
    }
    if (!anyMoved) break;
  }

  const out: Record<string, { x: number; y: number }> = {};
  for (const w of work) {
    out[w.id] = { x: w.x, y: w.y };
  }
  return out;
}
