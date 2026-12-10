import * as THREE from 'three';
import { formatCurrency } from '../../lib/time';
import type { AgentProfile, AgentUsername, FinanceData, OfficeTask, ServerStatusData } from '../../types';

/**
 * Procedural light architectural concrete / stone-tile floor texture (Ref 1 & Ref 3 high-contrast studio floor)
 */
export function createFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c5ccd6';
  ctx.fillRect(0, 0, 512, 512);

  const tile = 128;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const v = ((row * 7 + col * 13) % 9) - 4;
      const r = 198 + v;
      const g = 204 + v;
      const b = 214 + v;
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(col * tile + 1, row * tile + 1, tile - 2, tile - 2);

      // Subtle architectural concrete micro-grain
      ctx.fillStyle = 'rgba(30, 41, 59, 0.032)';
      for (let s = 0; s < 14; s++) {
        const sx = col * tile + ((s * 37 + row * 19) % (tile - 8)) + 4;
        const sy = row * tile + ((s * 23 + col * 31) % (tile - 8)) + 4;
        ctx.fillRect(sx, sy, 4, 2);
      }
    }
  }

  // Crisp subtle expansion joint seams
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.24)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += tile) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 4.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural warm blonde-oak architectural hardwood plank texture (Ref 2 L2 floor & Ref 3 central walkway corridor)
 */
export function createOakWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b48a5a';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const v = (row * 11 + col * 17 + 16) % 14;
      const r = 176 + v;
      const g = 136 + Math.round(v * 0.85);
      const b = 94 + Math.round(v * 0.65);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(x + 2, y + 2, 252, plankH - 4);

      ctx.strokeStyle = 'rgba(92, 58, 28, 0.14)';
      ctx.lineWidth = 1;
      for (let gr = 0; gr < 5; gr++) {
        const gy = y + 10 + gr * 10;
        ctx.beginPath();
        ctx.moveTo(x + 4, gy);
        ctx.lineTo(x + 248, gy + ((row + gr) % 3) - 1);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(72, 48, 24, 0.34)';
    ctx.fillRect(0, y, 512, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural sleek slate-blue architectural zone carpet with crisp neon edge border (Ref 1 & Ref 3)
 */
export function createRugTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#364152';
  ctx.fillRect(0, 0, 512, 320);

  for (let y = 0; y < 320; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(0, y, 512, 2);
  }
  for (let x = 0; x < 512; x += 6) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.03)';
    ctx.fillRect(x, 0, 2, 320);
  }

  // Refined architectural slate-cyan inset border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 484, 292);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Nocturnal architectural twilight city skyline outside the panoramic left glass wall
 */
export function createSkylineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  const sky = ctx.createLinearGradient(0, 0, 0, 384);
  sky.addColorStop(0, '#070b14');
  sky.addColorStop(0.55, '#0f172a');
  sky.addColorStop(1, '#1e293b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 768, 384);

  // Crisp twilight stars
  for (let i = 0; i < 65; i++) {
    const sx = (i * 119) % 768;
    const sy = (i * 47) % 185;
    ctx.fillStyle = `rgba(226, 232, 240, ${0.15 + (i % 5) * 0.1})`;
    ctx.fillRect(sx, sy, 2, 2);
  }

  const towers = [
    { x: 18, w: 68, h: 195 },
    { x: 96, w: 52, h: 250 },
    { x: 158, w: 84, h: 170 },
    { x: 252, w: 64, h: 285 },
    { x: 326, w: 92, h: 220 },
    { x: 430, w: 58, h: 268 },
    { x: 498, w: 78, h: 195 },
    { x: 588, w: 72, h: 245 },
    { x: 672, w: 82, h: 185 },
  ];

  towers.forEach((b, bi) => {
    const by = 384 - b.h;
    ctx.fillStyle = '#0a0f1a';
    ctx.fillRect(b.x, by, b.w, b.h);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x, by, b.w, b.h);

    for (let wy = by + 16; wy < 360; wy += 16) {
      for (let wx = b.x + 10; wx < b.x + b.w - 14; wx += 14) {
        const hash = (bi * 31 + wx * 7 + wy * 13) % 11;
        if (hash < 4) {
          ctx.fillStyle =
            hash === 0
              ? 'rgba(253, 224, 150, 0.72)'
              : hash === 1
              ? 'rgba(125, 211, 252, 0.55)'
              : 'rgba(254, 243, 199, 0.45)';
          ctx.fillRect(wx, wy, 7, 4);
        }
      }
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Live Wall Command Display CanvasTexture (Warm Obsidian & Gold-Emerald Architectural HUD)
 */
export function drawWallBoardCanvas(
  canvas: HTMLCanvasElement,
  profiles: AgentProfile[],
  tasks: OfficeTask[],
  finance: FinanceData,
  serverStatus: ServerStatusData
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#0b0c10';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(217, 165, 86, 0.34)');
  grad.addColorStop(0.55, 'rgba(245, 158, 11, 0.12)');
  grad.addColorStop(1, 'rgba(52, 211, 153, 0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, 66);

  ctx.strokeStyle = 'rgba(217, 165, 86, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#fafaf9';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('KRISTO OFFICE · LIVE COMMAND', 28, 43);

  const onlineMuse = profiles.filter((p) => p.isConnected).length;
  const totalAgents = Math.max(11, profiles.length);
  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 23px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`LIVE ${onlineMuse}/${totalAgents}`, w - 28, 43);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#a8a29e';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('SALDO PR.SOCIAL', 28, 108);

  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 46px "JetBrains Mono", monospace';
  ctx.fillText(formatCurrency(finance.balance, finance.currency), 28, 162);

  const bars = [24, 38, 30, 52, 46, 68, 60, 78];
  bars.forEach((bh, idx) => {
    ctx.fillStyle = idx >= 6 ? 'rgba(245, 184, 92, 0.88)' : 'rgba(217, 165, 86, 0.35)';
    ctx.fillRect(508 + idx * 29, 170 - bh, 18, bh);
  });

  const antrean = tasks.filter((t) => t.columnStatus === 'antrean').length;
  const dikerjakan = tasks.filter((t) => t.columnStatus === 'dikerjakan').length;
  const selesai = tasks.filter((t) => t.columnStatus === 'selesai').length;

  const stats = [
    { label: 'ANTREAN', val: String(antrean) },
    { label: 'DIKERJAKAN', val: String(dikerjakan) },
    { label: 'SELESAI', val: String(selesai) },
    { label: 'SERVER PID', val: serverStatus.isOnline ? String(serverStatus.pid) : 'OFF' },
  ];

  stats.forEach((s, i) => {
    const bx = 28 + i * 184;
    const by = 198;
    ctx.fillStyle = 'rgba(255,255,255,0.042)';
    ctx.fillRect(bx, by, 170, 94);
    ctx.strokeStyle = 'rgba(217, 165, 86, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, 170, 94);

    ctx.fillStyle = '#a8a29e';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(s.label, bx + 14, by + 30);

    ctx.fillStyle = s.val === 'OFF' ? '#f87171' : '#67e8f9';
    ctx.font = 'bold 31px "JetBrains Mono", monospace';
    ctx.fillText(s.val, bx + 14, by + 74);
  });
}

/**
 * Live Desk Monitor & Holographic Display CanvasTexture
 */
export function drawDeskMonitorCanvas(
  canvas: HTMLCanvasElement,
  who: AgentUsername,
  profile: AgentProfile | undefined,
  phase: number
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const status = profile?.status || 'offline';
  const isLive = Boolean(profile?.isConnected);

  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, w, h);

  if (!isLive || status === 'offline') {
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#52525b';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('STANDBY · NO MUSE', w / 2, h / 2 + 6);
    ctx.textAlign = 'left';
    return;
  }

  ctx.fillStyle =
    who === 'rpgbot'
      ? 'rgba(244, 63, 94, 0.36)'
      : status === 'waiting'
      ? 'rgba(245, 158, 11, 0.34)'
      : 'rgba(16, 185, 129, 0.32)';
  ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = '#f5f5f4';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.fillText(
    who === 'priz'
      ? 'PRIZ · COMMAND HUD'
      : who === 'rpgbot'
      ? 'XILOTLLE · 9ROUTER AI'
      : 'ZUTTA · DEV ENGINE',
    14,
    22
  );

  if (who === 'priz') {
    for (let i = 0; i < 6; i++) {
      const barH = 24 + Math.sin(phase * 1.5 + i * 0.9) * 18 + 26;
      ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#67e8f9';
      ctx.fillRect(20 + i * 38, h - 22 - barH, 22, barH);
    }
    ctx.fillStyle = 'rgba(245, 184, 92, 0.22)';
    ctx.fillRect(258, 52, 110, 24);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(258, 88, 92, 10);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(258, 110, 74, 10);
  } else if (who === 'rpgbot') {
    const scrollOffset = Math.floor(phase * 12) % 20;
    for (let i = 0; i < 7; i++) {
      const y = 50 + i * 18 - (scrollOffset % 18);
      if (y < 40 || y > h - 14) continue;
      const lineW = 70 + ((i * 61) % 190);
      ctx.fillStyle = i % 3 === 0 ? '#fb7185' : i % 3 === 1 ? '#fde047' : '#a1a1aa';
      ctx.fillRect(18, y, lineW, 7);
    }
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(272, 52, 92, 92);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.fillText('9ROUTER', 285, 86);
    ctx.fillStyle = '#fb7185';
    ctx.fillText('ONLINE', 290, 110);
  } else {
    const scrollOffset = Math.floor(phase * 10) % 24;
    for (let i = 0; i < 7; i++) {
      const y = 50 + i * 18 - (scrollOffset % 18);
      if (y < 40 || y > h - 14) continue;
      const lineW = 86 + ((i * 53) % 210);
      ctx.fillStyle = i % 3 === 0 ? '#6ee7b7' : i % 3 === 1 ? '#67e8f9' : '#78716c';
      ctx.fillRect(18, y, lineW, 7);
    }
  }
}

/**
 * Live 65" Lounge Smart TV CanvasTexture (4 Interactive Live Channels!)
 */
export const TV_CHANNEL_NAMES = [
  'LO-FI SUNSET · CHILL TV',
  'KRISTO RPG · BOSS RAID',
  'PR.SOCIAL · LIVE CHART',
  'SYNTHWAVE · NEON DRIVE',
] as const;

export function drawSmartTvCanvas(
  canvas: HTMLCanvasElement,
  isActive: boolean,
  phase: number,
  channel = 0
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const ch = ((channel % TV_CHANNEL_NAMES.length) + TV_CHANNEL_NAMES.length) % TV_CHANNEL_NAMES.length;

  if (!isActive && ch === 0) {
    ctx.fillStyle = '#090a0d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(245, 184, 92, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 34 + Math.sin(phase * 1.4) * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#78716c';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('KRISTO LOUNGE TV · KLIK GANTI CHANNEL', w / 2, h / 2 + 6);
    ctx.textAlign = 'left';
    return;
  }

  if (ch === 1) {
    // Channel 1: Kristo RPG Boss Raid Live
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#180814');
    bg.addColorStop(0.6, '#2d0c24');
    bg.addColorStop(1, '#09090d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Boss HP Bar
    const hpRatio = 0.28 + Math.abs(Math.sin(phase * 0.45)) * 0.62;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(36, 56, w - 72, 20);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(36, 56, (w - 72) * hpRatio, 20);
    ctx.fillStyle = '#fecdd3';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.fillText(`CRIMSON WYRM · HP ${Math.round(hpRatio * 100)}%`, 42, 71);

    // Animated Combat Slash Arcs
    const slashX = w * 0.5 + Math.sin(phase * 2.6) * 70;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(slashX, h * 0.58, 46, -0.7, 1.4);
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(w * 0.28, h * 0.62, 26, 48);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(w * 0.66, h * 0.48, 52, 72);
  } else if (ch === 2) {
    // Channel 2: PR.SOCIAL Live Market Chart
    ctx.fillStyle = '#071117';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.lineWidth = 1;
    for (let gy = 48; gy < h; gy += 36) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const px = 22 + (i / 14) * (w - 44);
      const py = h * 0.72 - i * 8 + Math.sin(phase * 1.4 + i * 0.8) * 18;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText('+18.4% TODAY · PAYOUT READY', 26, h - 24);
  } else if (ch === 3) {
    // Channel 3: Cyber Synthwave Grid
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#13072b');
    bg.addColorStop(0.55, '#3b0764');
    bg.addColorStop(1, '#09090f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.48, 42, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 18, h * 0.52);
      ctx.lineTo(w / 2 + i * 74, h);
      ctx.stroke();
    }
    for (let b = 0; b < 14; b++) {
      const bh = 12 + Math.abs(Math.sin(phase * 3.6 + b * 0.6)) * 34;
      ctx.fillStyle = b % 2 === 0 ? '#38bdf8' : '#f472b6';
      ctx.fillRect(20 + b * 34, h - 10 - bh, 18, bh);
    }
  } else {
    // Channel 0: Warm cozy coastal dusk / golden-hour cinema palette
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.5, '#1e3a5f');
    bg.addColorStop(0.78, '#b45309');
    bg.addColorStop(1, '#1c1917');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const sunY = h * 0.56 + Math.sin(phase * 0.7) * 4;
    const sunGrad = ctx.createLinearGradient(0, sunY - 46, 0, sunY + 46);
    sunGrad.addColorStop(0, '#fef08a');
    sunGrad.addColorStop(0.55, '#fb923c');
    sunGrad.addColorStop(1, '#ea580c');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w * 0.5, sunY, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(254, 243, 199, 0.42)';
    ctx.lineWidth = 1.4;
    const horizonY = h * 0.72;
    for (let i = 0; i < 6; i++) {
      const gy = horizonY + ((i * 12 + phase * 14) % (h - horizonY));
      ctx.beginPath();
      ctx.moveTo(w * 0.2, gy);
      ctx.lineTo(w * 0.8, gy);
      ctx.stroke();
    }

    for (let b = 0; b < 12; b++) {
      const bh = 10 + Math.abs(Math.sin(phase * 3.2 + b * 0.7)) * 28;
      ctx.fillStyle = b % 3 === 0 ? '#67e8f9' : '#fcd34d';
      ctx.fillRect(16 + b * 11, h - 14 - bh, 7, bh);
    }
  }

  ctx.fillStyle = 'rgba(12, 10, 9, 0.72)';
  ctx.fillRect(14, 12, 260, 26);
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(27, 25, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fafaf9';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.fillText(`CH${ch + 1} · ${TV_CHANNEL_NAMES[ch]}`, 38, 29);
}
