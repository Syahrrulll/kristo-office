import type { AgentUsername } from '../../types';

export interface ObstacleBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  deskOwner?: AgentUsername;
}

export const FLOOR_MIN_X = -15.6;
export const FLOOR_MAX_X = 15.6;
export const FLOOR_MIN_Z = -6.8;
export const FLOOR_MAX_Z = 8.4;

/**
 * Exact 2D footprints (with ~0.34m character radius clearance) for:
 * - All 6 architectural glass walls & wood-slat partitions from rooms.ts
 * - All 3 workstations (Priz center, XIlotlle left-back, Zutta right-back)
 * - Major solid room furniture (War Room table, Server rack, Pantry espresso bar)
 */
export const OFFICE_OBSTACLES: ObstacleBox[] = [
  // 1. West Glass Partition (Meeting Room <-> Main Workspace), x = -5.6, z: -7.55..-2.35 (doorway south of -2.35!)
  { id: 'wall-west-glass', minX: -5.98, maxX: -5.22, minZ: -7.6, maxZ: -2.05 },
  // 2. West-South Glass Partition (Meeting Room <-> Cinema Lounge), z = -0.55, x: -11.3..-7.5 (doorway x = -7.5..-5.6)
  { id: 'wall-west-south', minX: -11.4, maxX: -7.15, minZ: -0.92, maxZ: -0.18 },
  // 3. East Glass Partition (Main Workspace <-> Server Lab), x = +5.6, z: -7.55..-2.35 (doorway south of -2.35!)
  { id: 'wall-east-glass', minX: 5.22, maxX: 5.98, minZ: -7.6, maxZ: -2.05 },
  // 4. East-South Slat Screen (Server Lab <-> Pantry), z = -0.55, x: +7.6..+11.3 (doorway x = +5.6..+7.6)
  { id: 'wall-east-slat', minX: 7.25, maxX: 11.4, minZ: -0.92, maxZ: -0.18 },
  // 5. Balcony Sliding Glass Divider (Pantry <-> Zen Balcony), z = +4.55, x: +7.8..+11.3 (doorway x = +5.0..+7.8)
  { id: 'wall-balcony-glass', minX: 7.45, maxX: 11.4, minZ: 4.18, maxZ: 4.92 },
  // 6. Nap Futon Privacy Screen (Main Workspace <-> Nap Futon Pod), z = +4.18, x: -3.2..+0.1
  { id: 'wall-futon-screen', minX: -3.48, maxX: 0.38, minZ: 3.84, maxZ: 4.52 },

  // 7-9. Three Workstations
  { id: 'desk-priz', deskOwner: 'priz', minX: -2.18, maxX: 1.68, minZ: -1.62, maxZ: -0.05 },
  { id: 'desk-rpgbot', deskOwner: 'rpgbot', minX: -3.92, maxX: -1.18, minZ: -4.02, maxZ: -2.42 },
  { id: 'desk-zutta', deskOwner: 'zutta', minX: 1.18, maxX: 3.92, minZ: -4.02, maxZ: -2.42 },

  // 10. War Room Conference Table (center [-8.4, -4.3])
  { id: 'furn-meeting-table', minX: -9.55, maxX: -7.25, minZ: -4.85, maxZ: -3.75 },
  // 11. Pantry Espresso Counter (east wall x > 9.45)
  { id: 'furn-pantry-bar', minX: 9.45, maxX: 11.4, minZ: 0.75, maxZ: 3.45 },
  // 12. 1F West Wing (Sumire desk, reading sofa), Reception, Atrium Tree, Ping-Pong & East Amphitheater Stairs
  { id: 'desk-sumire', deskOwner: 'teknisi_kantor', minX: -14.6, maxX: -12.6, minZ: -3.45, maxZ: -1.55 },
  { id: 'furn-west-sofa', minX: -14.5, maxX: -13.0, minZ: 2.8, maxZ: 5.6 },
  { id: 'furn-atrium-tree', minX: -5.0, maxX: -3.4, minZ: 1.15, maxZ: 2.75 },
  { id: 'furn-pingpong', minX: 3.35, maxX: 5.45, minZ: 1.4, maxZ: 2.8 },
  { id: 'furn-reception', minX: -7.1, maxX: -3.7, minZ: 7.2, maxZ: 8.8 },
  { id: 'furn-east-stair', minX: 12.0, maxX: 16.4, minZ: 2.1, maxZ: 6.7 },
];

export function isPointBlocked(x: number, z: number, skipDeskOwner?: AgentUsername | null): boolean {
  if (x < FLOOR_MIN_X || x > FLOOR_MAX_X || z < FLOOR_MIN_Z || z > FLOOR_MAX_Z) return true;
  for (const b of OFFICE_OBSTACLES) {
    if (skipDeskOwner && b.deskOwner === skipDeskOwner) continue;
    if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) return true;
  }
  return false;
}

export function resolveWorldCollision(
  x: number,
  z: number,
  skipDeskOwner?: AgentUsername | null
): [number, number] {
  let rx = Math.max(FLOOR_MIN_X, Math.min(FLOOR_MAX_X, x));
  let rz = Math.max(FLOOR_MIN_Z, Math.min(FLOOR_MAX_Z, z));

  for (let pass = 0; pass < 2; pass++) {
    for (const b of OFFICE_OBSTACLES) {
      if (skipDeskOwner && b.deskOwner === skipDeskOwner) continue;
      if (rx > b.minX && rx < b.maxX && rz > b.minZ && rz < b.maxZ) {
        const dLeft = rx - b.minX;
        const dRight = b.maxX - rx;
        const dBack = rz - b.minZ;
        const dFront = b.maxZ - rz;
        const m = Math.min(dLeft, dRight, dBack, dFront);
        if (m === dLeft) rx = b.minX - 0.02;
        else if (m === dRight) rx = b.maxX + 0.02;
        else if (m === dBack) rz = b.minZ - 0.02;
        else rz = b.maxZ + 0.02;
      }
    }
    rx = Math.max(FLOOR_MIN_X, Math.min(FLOOR_MAX_X, rx));
    rz = Math.max(FLOOR_MIN_Z, Math.min(FLOOR_MAX_Z, rz));
  }
  return [rx, rz];
}

function hasLineOfSight(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  skipDeskOwner?: AgentUsername | null
): boolean {
  const dist = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(2, Math.ceil(dist / 0.25));
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    if (isPointBlocked(x1 + (x2 - x1) * f, z1 + (z2 - z1) * f, skipDeskOwner)) {
      return false;
    }
  }
  return true;
}

// --- Fast 0.5m Grid A* Pathfinder (65 x 32 = 2,080 cells, < 0.2ms per query) ---
const CELL = 0.5;
const GRID_MIN_X = -16.0;
const GRID_MIN_Z = -7.0;
const COLS = 65; // -16.0 .. +16.0
const ROWS = 32; // -7.0 .. +8.5

function toGrid(x: number, z: number): [number, number] {
  const c = Math.max(0, Math.min(COLS - 1, Math.round((x - GRID_MIN_X) / CELL)));
  const r = Math.max(0, Math.min(ROWS - 1, Math.round((z - GRID_MIN_Z) / CELL)));
  return [c, r];
}

function toWorld(c: number, r: number): [number, number] {
  return [GRID_MIN_X + c * CELL, GRID_MIN_Z + r * CELL];
}

function findNearestWalkableCell(
  c0: number,
  r0: number,
  blocked: Uint8Array
): [number, number] {
  if (!blocked[r0 * COLS + c0]) return [c0, r0];
  for (let rad = 1; rad <= 6; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
        const c = c0 + dc;
        const r = r0 + dr;
        if (c >= 0 && c < COLS && r >= 0 && r < ROWS && !blocked[r * COLS + c]) {
          return [c, r];
        }
      }
    }
  }
  return [c0, r0];
}

const DIRS: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.414],
  [1, -1, 1.414],
  [-1, 1, 1.414],
  [-1, -1, 1.414],
];

export function findOfficePath(
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number,
  skipDeskOwner?: AgentUsername | null
): [number, number][] {
  const [sx, sz] = resolveWorldCollision(startX, startZ, skipDeskOwner);
  const [gx, gz] = resolveWorldCollision(goalX, goalZ, skipDeskOwner);

  // Fast path: clear straight line of sight with zero obstacles!
  if (hasLineOfSight(sx, sz, gx, gz, skipDeskOwner)) {
    return [[gx, gz]];
  }

  const total = COLS * ROWS;
  const blocked = new Uint8Array(total);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const [wx, wz] = toWorld(c, r);
      if (isPointBlocked(wx, wz, skipDeskOwner)) blocked[r * COLS + c] = 1;
    }
  }

  const [rawSc, rawSr] = toGrid(sx, sz);
  const [rawGc, rawGr] = toGrid(gx, gz);
  const [sc, sr] = findNearestWalkableCell(rawSc, rawSr, blocked);
  const [gc, gr] = findNearestWalkableCell(rawGc, rawGr, blocked);

  const startIdx = sr * COLS + sc;
  const goalIdx = gr * COLS + gc;
  if (startIdx === goalIdx) return [[gx, gz]];

  const gScore = new Float32Array(total).fill(1e9);
  const fScore = new Float32Array(total).fill(1e9);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);
  const open: number[] = [startIdx];

  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(gc - sc, gr - sr);
  inOpen[startIdx] = 1;

  let found = false;
  while (open.length > 0) {
    let bestPos = 0;
    let bestIdx = open[0];
    let bestF = fScore[bestIdx];
    for (let i = 1; i < open.length; i++) {
      const idx = open[i];
      if (fScore[idx] < bestF) {
        bestF = fScore[idx];
        bestIdx = idx;
        bestPos = i;
      }
    }

    if (bestIdx === goalIdx) {
      found = true;
      break;
    }

    open[bestPos] = open[open.length - 1];
    open.pop();
    inOpen[bestIdx] = 0;
    closed[bestIdx] = 1;

    const cc = bestIdx % COLS;
    const cr = (bestIdx - cc) / COLS;

    for (const [dc, dr, cost] of DIRS) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
      const nIdx = nr * COLS + nc;
      if (closed[nIdx] || blocked[nIdx]) continue;
      // Prevent diagonal corner cutting through walls/desks!
      if (dc !== 0 && dr !== 0) {
        if (blocked[cr * COLS + nc] || blocked[nr * COLS + cc]) continue;
      }
      const tentativeG = gScore[bestIdx] + cost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = bestIdx;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(gc - nc, gr - nr);
        if (!inOpen[nIdx]) {
          open.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }

  if (!found) {
    return [[gx, gz]];
  }

  // Reconstruct grid path
  const rawPts: [number, number][] = [];
  let curr = goalIdx;
  while (curr !== -1 && curr !== startIdx) {
    const c = curr % COLS;
    const r = (curr - c) / COLS;
    rawPts.push(toWorld(c, r));
    curr = cameFrom[curr];
  }
  rawPts.reverse();
  rawPts.push([gx, gz]);

  // String-pull smoothing: keep only essential corner waypoints with clean line-of-sight!
  const smoothed: [number, number][] = [];
  let anchorX = sx;
  let anchorZ = sz;
  let idx = 0;
  while (idx < rawPts.length) {
    let farthest = idx;
    for (let j = rawPts.length - 1; j > idx; j--) {
      if (hasLineOfSight(anchorX, anchorZ, rawPts[j][0], rawPts[j][1], skipDeskOwner)) {
        farthest = j;
        break;
      }
    }
    smoothed.push(rawPts[farthest]);
    anchorX = rawPts[farthest][0];
    anchorZ = rawPts[farthest][1];
    idx = farthest + 1;
  }

  return smoothed.length > 0 ? smoothed : [[gx, gz]];
}
