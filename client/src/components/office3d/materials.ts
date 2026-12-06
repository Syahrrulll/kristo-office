import * as THREE from 'three';
import { formatCurrency } from '../../lib/time';
import type { AgentProfile, AgentUsername, FinanceData, OfficeTask, ServerStatusData } from '../../types';

/**
 * Procedural dark architectural smoked-slate / walnut plank floor texture
 */
export function createFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181820';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const shade = 22 + ((row * 7 + col * 13 + 20) % 9);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade + 8})`;
      ctx.fillRect(x + 2, y + 2, 252, plankH - 4);

      // Subtle architectural grain lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        const gy = y + 8 + g * 9;
        ctx.beginPath();
        ctx.moveTo(x + 4, gy);
        ctx.lineTo(x + 250, gy + ((row + g) % 3) - 1);
        ctx.stroke();
      }
    }
    // Seam line
    ctx.fillStyle = 'rgba(6, 6, 10, 0.72)';
    ctx.fillRect(0, y, 512, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 2.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural woven charcoal studio rug texture with refined violet perimeter accent
 */
export function createRugTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#161520';
  ctx.fillRect(0, 0, 512, 320);

  // Fine textile weave noise
  for (let y = 0; y < 320; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 512, 2);
  }
  for (let x = 0; x < 512; x += 6) {
    ctx.fillStyle = 'rgba(139, 92, 246, 0.022)';
    ctx.fillRect(x, 0, 2, 320);
  }

  // Outer sleek violet woven border
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.55)';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, 484, 292);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(26, 26, 460, 268);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Nocturnal city skyline panorama visible outside the left glass window
 */
export function createSkylineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Deep obsidian twilight gradient with soft violet horizon
  const sky = ctx.createLinearGradient(0, 0, 0, 384);
  sky.addColorStop(0, '#090912');
  sky.addColorStop(0.55, '#131024');
  sky.addColorStop(1, '#22163c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 768, 384);

  // Subtle ambient stars
  for (let i = 0; i < 65; i++) {
    const sx = (i * 119) % 768;
    const sy = (i * 47) % 190;
    ctx.fillStyle = `rgba(221, 214, 254, ${0.15 + (i % 5) * 0.1})`;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Distant skyscraper silhouettes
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
    ctx.fillStyle = '#0c0b16';
    ctx.fillRect(b.x, by, b.w, b.h);
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x, by, b.w, b.h);

    // Warm/violet tiny illuminated city office windows
    for (let wy = by + 16; wy < 360; wy += 16) {
      for (let wx = b.x + 10; wx < b.x + b.w - 14; wx += 14) {
        const hash = (bi * 31 + wx * 7 + wy * 13) % 11;
        if (hash < 4) {
          ctx.fillStyle =
            hash === 0
              ? 'rgba(167, 139, 250, 0.72)'
              : hash === 1
              ? 'rgba(103, 232, 249, 0.55)'
              : 'rgba(254, 243, 199, 0.48)';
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
 * Live Wall Command Display CanvasTexture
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

  ctx.fillStyle = '#09090e';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(139, 92, 246, 0.42)');
  grad.addColorStop(0.55, 'rgba(124, 58, 237, 0.16)');
  grad.addColorStop(1, 'rgba(139, 92, 246, 0.05)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, 66);

  ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#f5f3ff';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('KRISTO OFFICE · LIVE COMMAND', 28, 43);

  const onlineMuse = profiles.filter((p) => p.isConnected).length;
  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 23px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`LIVE ${onlineMuse}/2`, w - 28, 43);
  ctx.textAlign = 'left';

  // PR.SOCIAL Balance + mini bar visual
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('SALDO PR.SOCIAL', 28, 108);

  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 46px "JetBrains Mono", monospace';
  ctx.fillText(formatCurrency(finance.balance, finance.currency), 28, 162);

  // Subtle violet bar chart on right of header
  const bars = [24, 38, 30, 52, 46, 68, 60, 78];
  bars.forEach((bh, idx) => {
    ctx.fillStyle = idx >= 6 ? 'rgba(167, 139, 250, 0.85)' : 'rgba(139, 92, 246, 0.38)';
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
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fillRect(bx, by, 170, 94);
    ctx.strokeStyle = 'rgba(167,139,250,0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, 170, 94);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(s.label, bx + 14, by + 30);

    ctx.fillStyle = s.val === 'OFF' ? '#f87171' : '#67e8f9';
    ctx.font = 'bold 31px "JetBrains Mono", monospace';
    ctx.fillText(s.val, bx + 14, by + 74);
  });
}

/**
 * Live Desk Monitor & Holographic Glass Display CanvasTexture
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
  const isLive = Boolean(profile?.museConnected || profile?.isConnected || status !== 'offline');

  ctx.fillStyle = '#07070c';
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

  ctx.fillStyle = status === 'waiting' ? 'rgba(245, 158, 11, 0.32)' : 'rgba(139, 92, 246, 0.42)';
  ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = '#f4f4f5';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.fillText(who === 'priz' ? 'PRIZ · COMMAND HUD' : 'ZUTTA · DEV ENGINE', 14, 22);

  if (who === 'priz') {
    for (let i = 0; i < 6; i++) {
      const barH = 24 + Math.sin(phase * 1.5 + i * 0.9) * 18 + 26;
      ctx.fillStyle = i % 2 === 0 ? '#a78bfa' : '#67e8f9';
      ctx.fillRect(20 + i * 38, h - 22 - barH, 22, barH);
    }
    ctx.fillStyle = 'rgba(167,139,250,0.22)';
    ctx.fillRect(258, 52, 110, 24);
    ctx.fillStyle = '#c4b5fd';
    ctx.fillRect(258, 88, 92, 10);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(258, 110, 74, 10);
  } else {
    const scrollOffset = Math.floor(phase * 10) % 24;
    for (let i = 0; i < 7; i++) {
      const y = 50 + i * 18 - (scrollOffset % 18);
      if (y < 40 || y > h - 14) continue;
      const lineW = 86 + ((i * 53) % 210);
      ctx.fillStyle = i % 3 === 0 ? '#c4b5fd' : i % 3 === 1 ? '#67e8f9' : '#71717a';
      ctx.fillRect(18, y, lineW, 7);
    }
  }
}

/**
 * Live 65" Lounge Smart TV CanvasTexture (Lo-Fi Synthwave Cinema + Audio Visualizer)
 */
export function drawSmartTvCanvas(canvas: HTMLCanvasElement, isActive: boolean, phase: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  if (!isActive) {
    ctx.fillStyle = '#08080e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 34 + Math.sin(phase * 1.4) * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#52525b';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('KRISTO LOUNGE TV · STANDBY', w / 2, h / 2 + 6);
    ctx.textAlign = 'left';
    return;
  }

  // Vivid nocturnal lo-fi sunset gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#120b29');
  bg.addColorStop(0.52, '#3b1c6e');
  bg.addColorStop(0.82, '#7c3aed');
  bg.addColorStop(1, '#1a102e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Glowing synthwave sun
  const sunY = h * 0.56 + Math.sin(phase * 0.7) * 4;
  const sunGrad = ctx.createLinearGradient(0, sunY - 46, 0, sunY + 46);
  sunGrad.addColorStop(0, '#fde68a');
  sunGrad.addColorStop(0.55, '#f472b6');
  sunGrad.addColorStop(1, '#a855f7');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(w * 0.5, sunY, 44, 0, Math.PI * 2);
  ctx.fill();

  // Retro scanline slices on lower sun
  ctx.fillStyle = '#2d1457';
  for (let sy = sunY + 6; sy < sunY + 44; sy += 9) {
    ctx.fillRect(w * 0.5 - 48, sy, 96, 3);
  }

  // Horizon grid
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
  ctx.lineWidth = 1.2;
  const horizonY = h * 0.72;
  for (let i = 0; i < 6; i++) {
    const gy = horizonY + ((i * 12 + phase * 18) % (h - horizonY));
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Live Lo-Fi Audio Equalizer Bars at bottom-left
  for (let b = 0; b < 12; b++) {
    const bh = 10 + Math.abs(Math.sin(phase * 3.4 + b * 0.7)) * 28;
    ctx.fillStyle = b % 3 === 0 ? '#67e8f9' : '#c4b5fd';
    ctx.fillRect(16 + b * 11, h - 14 - bh, 7, bh);
  }

  // Subtle Top HUD Pill
  ctx.fillStyle = 'rgba(9, 9, 14, 0.62)';
  ctx.fillRect(14, 12, 220, 26);
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(27, 25, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4f4f5';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.fillText('LO-FI STREAM · CHILL MODE', 38, 29);
}
