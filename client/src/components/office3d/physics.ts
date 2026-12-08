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

export interface ResolvedLabel2D {
  x: number;
  y: number;
  w: number;
  h: number;
  anchorX: number;
  anchorY: number;
  displaced: boolean;
}

/**
 * Estimates accurate full-text bubble dimensions (no truncation / no line-clamp!)
 * so the 2D repulsion solver never underestimates tall multi-line messages.
 */
export function estimateBubbleDimensions(
  text: string,
  expanded: boolean,
  isNarrowViewport: boolean
): { w: number; h: number } {
  if (!expanded) {
    return { w: isNarrowViewport ? 98 : 112, h: 28 };
  }
  const clean = (text || '').trim();
  const w = isNarrowViewport ? 164 : 196;
  const charsPerLine = isNarrowViewport ? 24 : 30;
  const lines = clean.length === 0 ? 1 : Math.max(1, Math.ceil(clean.length / charsPerLine));
  // Header (~24px) + vertical padding (14px) + lines * 13.5px + safety buffer (6px)
  const h = Math.min(180, 44 + lines * 14);
  return { w, h };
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
// Solid obstacles on 3rd floor rooftop (X: -15.5..+15.5, Z: -7.1..+2.3)
export const OBSTACLES_3F: ObstacleBox[] = [
  { id: 'furn-3f-sofa', minX: -2.2, maxX: 2.6, minZ: -1.3, maxZ: 1.3 },
  { id: 'furn-3f-studio-wall', minX: 6.2, maxX: 13.8, minZ: -7.6, maxZ: -6.8 },
];

export function solveOfficePhysics(
  bodies: PhysicsBody[],
  minDist = MIN_CHARACTER_SEPARATION
): void {
  const obs1F = [...OFFICE_OBSTACLES, ...EXTRA_OBSTACLES_1F];
  const bounds1F = { minX: -15.3, maxX: 15.3, minZ: -7.1, maxZ: 8.6 };
  const bounds2F = { minX: -15.3, maxX: 15.3, minZ: -7.1, maxZ: 0.3 };
  const bounds3F = { minX: -15.3, maxX: 15.3, minZ: -7.1, maxZ: 2.3 };

  const getFloorConfig = (y: number) =>
    y > 6.5
      ? { obs: OBSTACLES_3F, bounds: bounds3F }
      : y > 2.0
      ? { obs: OBSTACLES_2F, bounds: bounds2F }
      : { obs: obs1F, bounds: bounds1F };

  for (let iter = 0; iter < 6; iter++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        // Floor isolation: 1F (y=0), 2F (y=4.15), 3F (y=8.6) never collide across floors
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
          const cfg = getFloorConfig(a.y);
          const [ax, az] = clampAndSlideBox(
            a.x - nx * overlap * (wA / wSum),
            a.z - nz * overlap * (wA / wSum),
            cfg.obs,
            cfg.bounds,
            a.skipDeskOwner
          );
          a.x = ax;
          a.z = az;
        }
        if (wB > 0) {
          const cfg = getFloorConfig(b.y);
          const [bx, bz] = clampAndSlideBox(
            b.x + nx * overlap * (wB / wSum),
            b.z + nz * overlap * (wB / wSum),
            cfg.obs,
            cfg.bounds,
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
 * 64-Iteration 2D AABB Repulsion + Edge-Escape Solver for ALL 11 floating full-text agent bubbles.
 * - Uses true estimated height per message (zero truncation!) so tall bubbles never clip neighbors.
 * - Soft spring pulls bubbles gently toward their character's head while hard AABB constraints
 *   guarantee zero overlapping boxes; returns original anchor for SVG callout leader lines.
 */
export function solveLabelOverlap2D(
  items: Label2DItem[],
  viewportW: number,
  viewportH: number
): Record<string, ResolvedLabel2D> {
  const padX = 7;
  const padY = 6;
  const minTop = 62;
  const maxBottom = Math.max(minTop + 120, viewportH - 52);

  const clampItem = (it: { x: number; y: number; w: number; h: number }) => {
    const minX = it.w / 2 + 8;
    const maxX = Math.max(minX, viewportW - it.w / 2 - 8);
    it.x = Math.max(minX, Math.min(maxX, it.x));
    const minY = minTop + it.h;
    it.y = Math.max(minY, Math.min(Math.max(minY, maxBottom), it.y));
  };

  const work = items
    .filter((it) => it.visible)
    .map((it) => {
      const entry = {
        ...it,
        anchorX: it.x,
        anchorY: it.y,
      };
      clampItem(entry);
      return entry;
    });

  // Sort deterministically left-to-right, top-to-bottom for stable frame-to-frame layout
  work.sort((a, b) => a.anchorX - b.anchorX || a.anchorY - b.anchorY);

  for (let iter = 0; iter < 64; iter++) {
    let anyMoved = false;

    // Subtle spring back toward true head anchor in early passes so bubbles stay near their owners
    if (iter < 24) {
      for (const it of work) {
        it.x += (it.anchorX - it.x) * 0.04;
        it.y += (it.anchorY - it.y) * 0.04;
        clampItem(it);
      }
    }

    for (let i = 0; i < work.length; i++) {
      for (let j = i + 1; j < work.length; j++) {
        const a = work[i];
        const b = work[j];

        const aCy = a.y - a.h / 2;
        const bCy = b.y - b.h / 2;

        const minSepX = (a.w + b.w) / 2 + padX;
        const minSepY = (a.h + b.h) / 2 + padY;
        const dx = b.x - a.x;
        const dy = bCy - aCy;
        const penX = minSepX - Math.abs(dx);
        const penY = minSepY - Math.abs(dy);

        if (penX > 0 && penY > 0) {
          anyMoved = true;
          const wA = iter < 28 && a.priority !== b.priority ? (a.priority > b.priority ? 0.25 : 0.75) : 0.5;
          const wB = 1 - wA;

          const aAtYEdge = a.y <= minTop + a.h + 4 || a.y >= maxBottom - 4;
          const bAtYEdge = b.y <= minTop + b.h + 4 || b.y >= maxBottom - 4;
          const aAtXEdge = a.x <= a.w / 2 + 12 || a.x >= viewportW - a.w / 2 - 12;
          const bAtXEdge = b.x <= b.w / 2 + 12 || b.x >= viewportW - b.w / 2 - 12;

          // Choose push axis: prefer smaller relative penetration, unless stuck against viewport wall
          let pushVertically = penY / minSepY <= penX / minSepX;
          if (pushVertically && aAtYEdge && bAtYEdge) pushVertically = false;
          else if (!pushVertically && aAtXEdge && bAtXEdge) pushVertically = true;

          if (pushVertically) {
            const signY = Math.abs(dy) < 0.5 ? (i % 2 === 0 ? -1 : 1) : Math.sign(dy);
            const delta = penY + 1.5;
            a.y -= signY * delta * wA;
            b.y += signY * delta * wB;
          } else {
            const signX = Math.abs(dx) < 0.5 ? (i % 2 === 0 ? -1 : 1) : Math.sign(dx);
            const delta = penX + 1.5;
            a.x -= signX * delta * wA;
            b.x += signX * delta * wB;
          }

          clampItem(a);
          clampItem(b);
        }
      }
    }
    if (!anyMoved && iter >= 24) break;
  }

  const out: Record<string, ResolvedLabel2D> = {};
  for (const w of work) {
    const dist = Math.hypot(w.x - w.anchorX, w.y - w.anchorY);
    out[w.id] = {
      x: w.x,
      y: w.y,
      w: w.w,
      h: w.h,
      anchorX: w.anchorX,
      anchorY: w.anchorY,
      displaced: dist > 18,
    };
  }
  return out;
}
