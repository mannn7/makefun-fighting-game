// LILYPAD DUEL — effects. One job: everything that makes a hit feel like
// a hit: hitstop freezes, yellow sparks, screen shake, pond ripples,
// feather storms, shockwave rings, floating damage numbers and the K.O. banner.

import { VIEW_W, VIEW_H, GROUND_Y, COLORS } from './config.js';

// A seeded random so posed screenshots render the same particles every time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One particle: a spark, a feather, a ripple ring or a splash drop.
class Particle {
  constructor(kind, x, y, vx, vy, life, size, color) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.color = color;
    this.rot = 0;
    this.vrot = (Math.random() - 0.5) * 0.3;
  }
}

export class Effects {
  constructor() {
    this.particles = [];
    this.hitstop = 0; // frames the fight is frozen
    this.shake = 0; // screen shake strength, decays
    this.slowmo = 0; // frames of slow motion left
    this.banner = null; // {text, sub, frames, max}
    this.floaters = []; // damage numbers {x, y, text, life}
  }

  freeze(frames) {
    this.hitstop = Math.max(this.hitstop, frames);
  }

  addShake(n) {
    this.shake = Math.max(this.shake, n);
  }

  startSlowmo(frames) {
    this.slowmo = Math.max(this.slowmo, frames);
  }

  showBanner(text, sub, frames) {
    this.banner = { text, sub, frames, max: frames };
  }

  // A star burst where a strike lands.
  spawnHitSpark(x, y, big) {
    const n = big ? 16 : 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const sp = (big ? 7 : 5) * (0.5 + Math.random());
      this.particles.push(new Particle('spark', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 14 + Math.random() * 8, 3 + Math.random() * 3, COLORS.spark));
    }
    this.particles.push(new Particle('ring', x, y, 0, 0, 12, big ? 46 : 28, '#ffffff'));
  }

  // A blue puff where a block holds.
  spawnBlockSpark(x, y) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      this.particles.push(new Particle('spark', x, y, Math.cos(a) * 3.5, Math.sin(a) * 3.5, 10, 2.5, '#9fd8ff'));
    }
  }

  // Rings spreading on the water where something heavy lands.
  spawnRipple(x, y, big) {
    this.particles.push(new Particle('ripple', x, y, 0, 0, big ? 46 : 30, big ? 30 : 16, 'rgba(180, 220, 255, 0.8)'));
  }

  // White feathers drifting down for SORA's super.
  spawnFeatherRain(rng) {
    for (let i = 0; i < 14; i++) {
      const x = 120 + rng() * (VIEW_W - 240);
      this.particles.push(new Particle('feather', x, 60 + rng() * 80, (rng() - 0.5) * 1.6, 1.2 + rng() * 1.4, 90, 7 + rng() * 5, '#ffffff'));
    }
  }

  // A ground shockwave ring for GAMA's super.
  spawnQuakeRing(x, y) {
    this.particles.push(new Particle('ring', x, y, 0, 0, 26, 20, '#ffd76a'));
    this.particles.push(new Particle('ring', x, y, 0, 0, 34, 12, '#ffffff'));
    this.spawnRipple(x, GROUND_Y + 30, true);
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color: color || '#ffffff', life: 40 });
  }

  // Advance particles and timers by one frame.
  update() {
    if (this.hitstop > 0) this.hitstop--;
    if (this.slowmo > 0) this.slowmo--;
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.4) this.shake = 0;
    if (this.banner) {
      this.banner.frames--;
      if (this.banner.frames <= 0) this.banner = null;
    }
    for (const p of this.particles) {
      p.life--;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      if (p.kind === 'feather') {
        p.vy = Math.min(p.vy + 0.02, 2.2);
        p.x += Math.sin(p.life * 0.12) * 0.7;
      }
      if (p.kind === 'spark') p.vy += 0.12;
      if (p.kind === 'ripple' || p.kind === 'ring') p.size += p.kind === 'ring' ? 9 : 4;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life--;
      f.y -= 1.1;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  // Where the camera sits this frame (shake offsets the whole scene).
  shakeOffset() {
    if (this.shake <= 0) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this.shake,
      y: (Math.random() - 0.5) * this.shake,
    };
  }

  draw(ctx) {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'spark') {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size / 2.4);
        ctx.restore();
      } else if (p.kind === 'feather') {
        ctx.globalAlpha = alpha * 0.95;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size / 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'ripple') {
        ctx.globalAlpha = alpha * 0.7;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 2.2, p.size * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // Damage numbers.
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.min(1, f.life / 20);
      ctx.font = 'bold 26px Verdana, sans-serif';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    // The big center banner (K.O., ROUND 2, FIGHT!).
    if (this.banner) {
      const b = this.banner;
      const pop = 1 + Math.max(0, (b.max - b.frames) / 10) * 0.12;
      const alpha = b.frames < 12 ? b.frames / 12 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(VIEW_W / 2, 300);
      ctx.scale(pop, pop);
      ctx.textAlign = 'center';
      ctx.font = 'bold 110px Georgia, serif';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#1c1030';
      ctx.strokeText(b.text, 0, 0);
      ctx.fillStyle = b.text === 'K.O.' ? COLORS.koRed : '#ffffff';
      ctx.fillText(b.text, 0, 0);
      if (b.sub) {
        ctx.font = 'bold 30px Verdana, sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeText(b.sub, 0, 52);
        ctx.fillStyle = '#ffe9a8';
        ctx.fillText(b.sub, 0, 52);
      }
      ctx.restore();
    }
  }
}
