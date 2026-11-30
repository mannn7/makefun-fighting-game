// LILYPAD DUEL — the fighter. One job: one duelist's body, state machine
// and drawing. A fighter is idle, walking, jumping, attacking, blocking,
// reeling from a hit, dashing, firing a super, or knocked out; the match
// loop in game.js decides when hits land, this class decides how it feels.

import { FIGHTER_DEFS, GRAVITY, ARENA_LEFT, ARENA_RIGHT, GROUND_Y } from './config.js';
import { movesFor } from './moves.js';

const HP_MAX = 100;

// A fighter's body box (world coords), for hits and for the arena walls.
export class Fighter {
  constructor(id, x, facing) {
    this.id = id;
    this.def = FIGHTER_DEFS[id];
    this.moves = movesFor(id);
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.hp = HP_MAX;
    this.meter = 0;
    this.roundsWon = 0;
    this.state = 'idle';
    this.stateFrame = 0;
    this.move = null; // the move table entry being performed
    this.moveHitDone = false;
    this.onGround = true;
    this.walkPhase = 0;
    this.flash = 0; // white flash frames after being hit
    this.superFlash = 0;
  }

  get grounded() {
    return this.onGround;
  }

  get actionable() {
    return this.state === 'idle' || this.state === 'walk' || this.state === 'block';
  }

  bodyBox() {
    const w = this.def.bodyW;
    const h = this.def.bodyH;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }

  // The attack's hit box while its active frames run, else null.
  attackBox() {
    if (this.state !== 'attack' || !this.move) return null;
    const f = this.stateFrame;
    if (f < this.move.startup || f >= this.move.startup + this.move.active) return null;
    const reach = this.move.range;
    const top = this.y - this.move.yOff - this.move.height / 2;
    const left = this.facing === 1 ? this.x + this.def.bodyW / 2 - 6 : this.x - this.def.bodyW / 2 + 6 - reach;
    return { x: left, y: top, w: reach, h: this.move.height };
  }

  startMove(key) {
    const move = this.moves[key];
    if (!move) return false;
    this.move = move;
    this.state = 'attack';
    this.stateFrame = 0;
    this.moveHitDone = false;
    this.vx = 0;
    if (move.kind === 'hop') {
      this.vy = -11;
      this.vx = this.facing * 5.5;
      this.onGround = false;
    }
    if (move.kind === 'dive') {
      this.vy = -13;
      this.onGround = false;
    }
    return true;
  }

  startSuper() {
    this.state = 'super';
    this.stateFrame = 0;
    this.move = null;
    this.meter = 0;
    this.superFlash = 26;
    this.vx = 0;
  }

  startDash(dir) {
    if (!this.actionable || !this.onGround) return;
    this.state = 'dash';
    this.stateFrame = 0;
    this.vx = dir * this.def.dashSpeed;
    this.facing = dir;
  }

  // Resolve an incoming hit. Returns 'hit', 'block' or 'ko'.
  takeHit(move, attacker, game) {
    const facingAttacker = (attacker.x > this.x ? 1 : -1) === this.facing;
    if (this.state === 'block' && this.onGround && facingAttacker) {
      this.meter = Math.min(100, this.meter + 4);
      this.vx = (attacker.x < this.x ? 1 : -1) * 3;
      game.fx.spawnBlockSpark(this.x + (this.facing * this.def.bodyW) / 2, this.y - this.def.bodyH / 2);
      game.audio.block();
      return 'block';
    }
    this.hp = Math.max(0, this.hp - move.damage);
    this.meter = Math.min(100, this.meter + 3);
    this.flash = 5;
    this.vx = (attacker.x < this.x ? 1 : -1) * move.push;
    if (move.launch) {
      this.vy = -13;
      this.onGround = false;
    }
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateFrame = 0;
      this.vy = -8;
      this.onGround = false;
      return 'ko';
    }
    this.state = 'hit';
    this.stateFrame = 0;
    this.move = null;
    return 'hit';
  }

  gainMeter(n) {
    this.meter = Math.min(100, this.meter + n);
  }

  resetRound(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = HP_MAX;
    this.state = 'idle';
    this.stateFrame = 0;
    this.move = null;
    this.onGround = true;
    this.flash = 0;
  }

  // One logic step. Input is read by game.js; here the state machine runs.
  update(input, opponent) {
    this.stateFrame++;
    if (this.flash > 0) this.flash--;
    if (this.superFlash > 0) this.superFlash--;
    // Always face the rival while standing.
    if (this.state !== 'ko' && this.state !== 'hit') {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }
    switch (this.state) {
      case 'idle':
      case 'walk': {
        const dir = (input.isHeld('right') ? 1 : 0) - (input.isHeld('left') ? 1 : 0);
        if (input.justPressed('jump') && this.onGround) {
          this.vy = this.def.jumpVel;
          this.onGround = false;
          this.state = 'jump';
        } else if (input.dashDir !== 0) {
          this.startDash(input.dashDir);
        } else if (dir !== 0) {
          this.state = 'walk';
          this.vx = dir * this.def.walkSpeed;
          this.walkPhase += 0.35;
        } else {
          this.state = 'idle';
          this.vx = 0;
        }
        if (input.isHeld('block') && this.onGround) this.state = 'block';
        break;
      }
      case 'block': {
        this.vx = 0;
        if (!input.isHeld('block') || !this.onGround) this.state = 'idle';
        break;
      }
      case 'jump': {
        const dir = (input.isHeld('right') ? 1 : 0) - (input.isHeld('left') ? 1 : 0);
        this.vx = dir * this.def.walkSpeed * 0.85;
        if (this.onGround) this.state = 'idle';
        break;
      }
      case 'attack': {
        const total = this.move.startup + this.move.active + this.move.recovery;
        if (this.move.kind === 'hop' || this.move.kind === 'dive') {
          // air moves keep their momentum until they land
          if (this.onGround && this.stateFrame > this.move.startup) {
            this.state = 'idle';
            this.move = null;
          }
        } else if (this.stateFrame >= total) {
          this.state = 'idle';
          this.move = null;
        }
        break;
      }
      case 'dash': {
        if (this.stateFrame >= 10) {
          this.state = 'idle';
          this.vx = 0;
        }
        break;
      }
      case 'hit': {
        if (this.stateFrame >= 12) this.state = this.onGround ? 'idle' : 'jump';
        break;
      }
      case 'super': {
        if (this.stateFrame >= 34) this.state = 'idle';
        break;
      }
      case 'ko': {
        this.vx *= 0.9;
        break;
      }
      default:
        break;
    }
    // Gravity and the floor.
    if (!this.onGround || this.vy !== 0) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'jump') this.state = 'idle';
      }
    }
    this.x += this.vx;
    if (this.state !== 'ko') {
      this.x = Math.max(ARENA_LEFT + this.def.bodyW / 2, Math.min(ARENA_RIGHT - this.def.bodyW / 2, this.x));
    }
    // Fighters cannot walk through each other.
    const overlap = this.def.bodyW / 2 + opponent.def.bodyW / 2 - 8;
    if (this.onGround && opponent.onGround && Math.abs(this.x - opponent.x) < overlap) {
      const push = (overlap - Math.abs(this.x - opponent.x)) / 2;
      this.x += this.x < opponent.x ? -push : push;
    }
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing, 1);
    if (this.flash > 0 && this.flash % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }
    if (this.id === 'sora') drawSora(ctx, this, time);
    else drawGama(ctx, this, time);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- SORA the Crane
// Tall and slim: a white body, a long neck, an orange beak, thin dark legs.
// Pose is driven by state: neck reach, wing sweep, crouch and lean.

function drawSora(ctx, f, time) {
  const c = f.def.colors;
  const bob = Math.sin(time * 0.09) * 2;
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase * 2.2) * 7 : 0;
  const lean = f.state === 'hit' ? -0.22 : f.state === 'attack' && f.move?.key === 'sweep' ? 0.18 : 0;
  const ko = f.state === 'ko';
  ctx.save();
  if (ko) {
    // Fallen on the pond: body flat, neck limp, one leg kicked up.
    ctx.rotate(1.35);
    ctx.translate(-6, 26);
  } else {
    ctx.rotate(lean);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Legs (thin, dark), stepping while walking.
  ctx.strokeStyle = c.leg;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-7, -44);
  ctx.lineTo(-7 + walkSwing, 0);
  ctx.moveTo(7, -44);
  ctx.lineTo(7 - walkSwing, 0);
  ctx.stroke();
  // Tail feathers.
  ctx.strokeStyle = c.wing;
  ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-16, -58 - i * 4);
    ctx.lineTo(-42 - i * 3, -84 - i * 7);
    ctx.stroke();
  }
  // Body: tall white ellipse.
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.ellipse(0, -72 + bob, 21, 36, 0.08, 0, Math.PI * 2);
  ctx.fill();
  // Wing: folded normally, swept wide on Wing Sweep, raised on block.
  const sweep = f.state === 'attack' && f.move?.key === 'sweep';
  const win = f.state === 'win';
  const blocking = f.state === 'block';
  ctx.fillStyle = c.wing;
  ctx.beginPath();
  if (sweep || win) {
    const reach = win ? 1 : Math.min(1, f.stateFrame / 11);
    ctx.ellipse(34 + reach * 44, -84 + bob, 46, 15, -0.35, 0, Math.PI * 2);
  } else if (blocking) {
    ctx.ellipse(26, -92 + bob, 16, 34, -0.5, 0, Math.PI * 2);
  } else {
    ctx.ellipse(-4, -74 + bob, 15, 27, 0.25, 0, Math.PI * 2);
  }
  ctx.fill();
  // Neck + head: long reach on Peck Jab, tucked on block.
  const jab = f.state === 'attack' && f.move?.key === 'jab';
  const plunge = f.state === 'attack' && f.move?.key === 'plunge';
  const neckX = jab ? 46 : plunge ? 30 : 22;
  const neckY = jab ? -98 : plunge ? -104 : -128;
  ctx.strokeStyle = c.body;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(2, -100 + bob);
  ctx.quadraticCurveTo(18, -122 + bob, neckX, neckY + bob);
  ctx.stroke();
  // Head.
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.ellipse(neckX + 6, neckY + bob, 11, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Crest plume.
  ctx.strokeStyle = c.wing;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(neckX - 2, neckY - 6 + bob);
  ctx.lineTo(neckX - 16, neckY - 18 + bob);
  ctx.moveTo(neckX + 2, neckY - 7 + bob);
  ctx.lineTo(neckX - 8, neckY - 22 + bob);
  ctx.stroke();
  // Beak: long orange triangle.
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(neckX + 14, neckY - 2 + bob);
  ctx.lineTo(neckX + 40, neckY + 3 + bob);
  ctx.lineTo(neckX + 14, neckY + 6 + bob);
  ctx.closePath();
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#1c1c26';
  ctx.beginPath();
  ctx.arc(neckX + 9, neckY - 3 + bob, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Super flash ring.
  if (f.superFlash > 0) {
    ctx.strokeStyle = `rgba(255, 225, 77, ${f.superFlash / 26})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -70, 66 + (26 - f.superFlash) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- GAMA the Toad
// Short and round: a big green belly, a wide mouth, eyes on stalks, stubby legs.
// Pose is driven by state: squash and stretch, arm raises, tongue shots.

function drawGama(ctx, f, time) {
  const c = f.def.colors;
  const breathe = Math.sin(time * 0.11) * 2.5;
  const crouch = f.state === 'block' ? 0.86 : f.state === 'attack' && f.move?.key === 'slam' ? 0.8 : 1;
  const ko = f.state === 'ko';
  ctx.save();
  if (ko) {
    // On his back, belly up, feet kicking the air.
    ctx.translate(0, -26);
    ctx.rotate(Math.PI);
    ctx.scale(1, 0.92);
  } else {
    ctx.scale(1, crouch);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Feet.
  ctx.fillStyle = c.leg;
  ctx.beginPath();
  ctx.ellipse(-26, -6, 16, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(26, -6, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: big round green belly.
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.ellipse(0, -42 + breathe * 0.4, 47, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  // Belly patch.
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.ellipse(4, -32 + breathe * 0.4, 29, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  // Back spots.
  ctx.fillStyle = c.wing;
  ctx.beginPath();
  ctx.arc(-24, -58, 6, 0, Math.PI * 2);
  ctx.arc(-8, -70, 5, 0, Math.PI * 2);
  ctx.arc(-34, -38, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes on top: two white bumps with dark pupils.
  const squint = f.state === 'hit' ? 0.4 : 1;
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(side * 17, -82 + breathe * 0.4, 10, 11 * squint, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c26';
    ctx.beginPath();
    ctx.arc(side * 17 + 3, -82 + breathe * 0.4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wide mouth.
  ctx.strokeStyle = '#1d4d2b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-22, -58 + breathe * 0.4);
  ctx.quadraticCurveTo(0, -48 + breathe * 0.4, 24, -58 + breathe * 0.4);
  ctx.stroke();
  // Arms: raised high on Croak Slam, tucked otherwise.
  const slam = f.state === 'attack' && f.move?.key === 'slam';
  const win = f.state === 'win';
  const windup = win || (slam && f.stateFrame < 16);
  ctx.strokeStyle = c.body;
  ctx.lineWidth = 9;
  ctx.beginPath();
  if (slam || win) {
    ctx.moveTo(-30, -50);
    ctx.lineTo(-44, windup ? -96 : -30);
    ctx.moveTo(30, -50);
    ctx.lineTo(44, windup ? -96 : -30);
  } else {
    ctx.moveTo(-38, -52);
    ctx.lineTo(-50, -28);
    ctx.moveTo(38, -52);
    ctx.lineTo(50, -28);
  }
  ctx.stroke();
  // Tongue: a pink shot that reaches out while Tongue Lash is active.
  if (f.state === 'attack' && f.move?.key === 'tongue') {
    const active = f.stateFrame >= f.move.startup && f.stateFrame < f.move.startup + f.move.active;
    const reach = active ? 150 : Math.max(0, 150 - (f.stateFrame - f.move.startup - f.move.active) * 22);
    if (reach > 4) {
      ctx.strokeStyle = '#ff7eb6';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(20, -56);
      ctx.lineTo(20 + reach, -56);
      ctx.stroke();
      ctx.fillStyle = '#ff5c9e';
      ctx.beginPath();
      ctx.arc(20 + reach, -56, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Super flash ring.
  if (f.superFlash > 0) {
    ctx.strokeStyle = `rgba(255, 225, 77, ${f.superFlash / 26})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -44, 62 + (26 - f.superFlash) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
