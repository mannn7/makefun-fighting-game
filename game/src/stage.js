// LILYPAD DUEL — the stage. One job: paint the lily pond at dusk behind
// the fight. Soft sky, one big sun, dark calm water, lily pads, lotus
// flowers and reeds at the edges — busy enough to feel alive, quiet enough
// that the fighters always read first.

import { VIEW_W, VIEW_H, GROUND_Y, COLORS } from './config.js';

// Lily pads that never move: their positions are fixed so every render of
// the stage is identical (screenshots stay deterministic).
const PADS = [
  { x: 120, y: 648, rx: 66, ry: 16 },
  { x: 330, y: 668, rx: 52, ry: 13 },
  { x: 980, y: 662, rx: 58, ry: 14 },
  { x: 1150, y: 644, rx: 62, ry: 15 },
  { x: 640, y: 676, rx: 46, ry: 12 },
];
const FLOWERS = [
  { x: 176, y: 636, s: 1 },
  { x: 1108, y: 632, s: 0.9 },
  { x: 700, y: 668, s: 0.8 },
];

// Draw the whole backdrop. `time` drives only gentle water shimmer.
export function drawStage(ctx, time) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 430);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, 430);
  // The big low sun with a soft glow.
  ctx.fillStyle = COLORS.sunGlow;
  ctx.beginPath();
  ctx.arc(640, 330, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(640, 330, 74, 0, Math.PI * 2);
  ctx.fill();
  // Slow clouds, drifting with time.
  ctx.fillStyle = 'rgba(255, 220, 200, 0.35)';
  for (const [cx, cy, cw] of [[180, 120, 150], [980, 90, 180], [1120, 190, 130]]) {
    const x = ((cx + time * 0.08) % (VIEW_W + 320)) - 160;
    ctx.beginPath();
    ctx.ellipse(x, cy, cw / 2, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Water: dark blue, lighter near the horizon.
  const water = ctx.createLinearGradient(0, 430, 0, VIEW_H);
  water.addColorStop(0, COLORS.waterTop);
  water.addColorStop(1, COLORS.waterLow);
  ctx.fillStyle = water;
  ctx.fillRect(0, 430, VIEW_W, VIEW_H - 430);
  // Sunlight path shimmering on the water.
  ctx.fillStyle = 'rgba(255, 214, 130, 0.28)';
  for (let i = 0; i < 7; i++) {
    const wob = Math.sin(time * 0.05 + i * 1.7) * 8;
    const y = 452 + i * 34;
    ctx.fillRect(640 - 60 - i * 7 + wob, y, 120 + i * 14, 5);
  }
  // The big lily pad the fighters stand on.
  ctx.fillStyle = COLORS.padDark;
  ctx.beginPath();
  ctx.ellipse(640, GROUND_Y + 46, 560, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.pad;
  ctx.beginPath();
  ctx.ellipse(640, GROUND_Y + 38, 540, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  // Its notch, cut toward the sun.
  ctx.fillStyle = COLORS.waterLow;
  ctx.beginPath();
  ctx.moveTo(640, GROUND_Y + 38);
  ctx.lineTo(596, GROUND_Y + 62);
  ctx.lineTo(684, GROUND_Y + 62);
  ctx.closePath();
  ctx.fill();
  // Small floating pads and lotus flowers.
  for (const p of PADS) {
    ctx.fillStyle = COLORS.pad;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.waterLow;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.rx * 0.5, p.y + p.ry);
    ctx.lineTo(p.x + p.rx * 0.5, p.y + p.ry);
    ctx.closePath();
    ctx.fill();
  }
  for (const fl of FLOWERS) {
    drawLotus(ctx, fl.x, fl.y, fl.s);
  }
  // Reeds at both edges, dark silhouettes.
  drawReeds(ctx, 30, 470);
  drawReeds(ctx, VIEW_W - 30, 470);
}

// One pink lotus flower with a golden heart.
function drawLotus(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = COLORS.flower;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 9, Math.sin(a) * 6 - 4, 10, 6, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.flowerCore;
  ctx.beginPath();
  ctx.arc(0, -4, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// A clump of reeds leaning over the water.
function drawReeds(ctx, x, baseY) {
  ctx.save();
  ctx.strokeStyle = COLORS.reed;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const stalks = [[-26, 150, -0.22], [-10, 178, -0.08], [8, 164, 0.1], [26, 142, 0.24]];
  for (const [dx, h, lean] of stalks) {
    ctx.beginPath();
    ctx.moveTo(x + dx, baseY + 40);
    ctx.quadraticCurveTo(x + dx + lean * h * 0.5, baseY + 40 - h * 0.6, x + dx + lean * h, baseY + 40 - h);
    ctx.stroke();
  }
  ctx.restore();
}
