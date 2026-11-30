// LILYPAD DUEL — the match. One job: run a best-of-3 duel between two
// fighters on one keyboard: the timer, the rounds, the super meters, the
// projectiles, the hit resolution, the HUD, the menus and the winner screen.
// The fighters own their bodies (fighter.js); this class owns the match.

import { VIEW_W, VIEW_H, GROUND_Y, TIMER_START, ROUNDS_TO_WIN, SUPER_COST, COLORS, TITLE, SUBTITLE } from './config.js';
import { Fighter } from './fighter.js';
import { SUPERS } from './moves.js';
import { drawStage } from './stage.js';
import { Effects, mulberry32 } from './effects.js';
import { SoundBank } from './audio.js';

// Attack key -> move key, per fighter. Special is contextual: on the ground
// it is the heavy strike, in the air it is the diving/leaping attack, and
// held with block it fires the projectile.
const MOVE_MAP = {
  sora: { jab: 'jab', special: 'sweep', airSpecial: 'plunge', projectile: 'fan' },
  gama: { jab: 'bump', special: 'slam', airSpecial: 'hop', projectile: 'tongue' },
};

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = new SoundBank();
    this.fx = new Effects();
    this.p1 = new Fighter('sora', 220, 1);
    this.p2 = new Fighter('gama', 1060, -1);
    this.projectiles = [];
    this.state = 'title'; // title | intro | fight | roundEnd | matchEnd | paused
    this.pausedFrom = 'fight';
    this.round = 1;
    this.timerFrames = TIMER_START * 60;
    this.time = 0;
    this.frame = 0;
    this.frozen = false; // pose mode: render one staged frame forever
    this.stateTimer = 0;
    this.roundWinner = null;
    this.matchWinner = null;
    this.koPause = 0; // frames between the K.O. and the round banner
    this.superRain = 0; // feather rain frames left (SORA super)
    this.superQuakeAt = -1; // frame when GAMA's quake lands
    this.rng = mulberry32(20261130);
  }

  // ------------------------------------------------------------------ flow

  startMatch() {
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.round = 1;
    this.matchWinner = null;
    this.startRound();
  }

  startRound() {
    this.p1.resetRound(440, 1);
    this.p2.resetRound(840, -1);
    this.projectiles = [];
    this.timerFrames = TIMER_START * 60;
    this.superRain = 0;
    this.superQuakeAt = -1;
    this.state = 'intro';
    this.stateTimer = 0;
    this.fx.showBanner(`ROUND ${this.round}`, 'first to 2 rounds takes the pond', 70);
    this.audio.round();
  }

  // ------------------------------------------------------------------ input

  // Turn pressed keys into fighter actions. Called once per fight frame.
  readFighterInput(fighter, input) {
    if (!fighter.actionable) {
      // Attacks pressed mid-action wait in the buffer and fire on recovery.
      if (input.justPressed('jab')) input.bufferAttack('jab');
      if (input.justPressed('special')) input.bufferAttack('special');
      if (input.justPressed('super')) input.bufferAttack('super');
      return;
    }
    const buffered = input.takeBuffered();
    const jab = input.justPressed('jab') || buffered === 'jab';
    const special = input.justPressed('special') || buffered === 'special';
    const superPressed = input.justPressed('super') || buffered === 'super';
    const map = MOVE_MAP[fighter.id];
    if (superPressed) {
      input.dropBuffered('super');
      if (fighter.meter >= SUPER_COST) this.activateSuper(fighter);
      return;
    }
    if (jab) {
      input.dropBuffered('jab');
      if (fighter.startMove(map.jab)) this.audio.ui();
      return;
    }
    if (special) {
      input.dropBuffered('special');
      let key;
      if (input.isHeld('block')) key = map.projectile;
      else if (!fighter.onGround) key = map.airSpecial;
      else key = map.special;
      if (fighter.startMove(key) && fighter.move?.kind === 'projectile') this.fireProjectile(fighter, fighter.move);
      return;
    }
  }

  fireProjectile(fighter, move) {
    const dir = fighter.facing;
    const y = fighter.y - move.yOff;
    if (move.key === 'fan') {
      // Three feathers fanning out across the pond.
      for (const vy of [-1.6, 0, 1.6]) {
        this.projectiles.push({
          x: fighter.x + dir * 40, y, vx: dir * 6.5, vy, w: 18, h: 12,
          damage: move.damage, owner: fighter, kind: 'feather', life: 110, hitDone: false,
        });
      }
    } else {
      // One sticky tongue shot, gone after mid-pond range.
      this.projectiles.push({
        x: fighter.x + dir * 40, y, vx: dir * 9.5, vy: 0, w: 26, h: 14,
        damage: move.damage, owner: fighter, kind: 'tongue', life: 30, hitDone: false,
      });
    }
  }

  activateSuper(fighter) {
    fighter.startSuper();
    this.audio.super();
    this.fx.addShake(8);
    if (fighter.id === 'sora') {
      this.superRain = 96;
      this.fx.spawnFeatherRain(this.rng);
      this.fx.addFloater(fighter.x, fighter.y - 180, 'THOUSAND FEATHERS!', '#ffe14d');
    } else {
      this.superQuakeAt = this.frame + 22;
      this.fx.addFloater(fighter.x, fighter.y - 180, 'POND QUAKE!', '#ffd76a');
    }
  }

  // ------------------------------------------------------------------ combat

  // Check every live attack box and projectile against the other fighter.
  resolveHits() {
    for (const [att, def] of [[this.p1, this.p2], [this.p2, this.p1]]) {
      if (def.state === 'ko') continue;
      const box = att.attackBox();
      if (box && !att.moveHitDone && boxesOverlap(box, def.bodyBox())) {
        att.moveHitDone = true;
        this.applyHit(att, def, att.move);
      }
      for (const pr of this.projectiles) {
        if (pr.owner !== att || pr.hitDone || def.state === 'ko') continue;
        if (boxesOverlap(pr, def.bodyBox())) {
          pr.hitDone = true;
          this.applyHit(att, def, { damage: pr.damage, push: 4, hitstop: 3, launch: false });
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.hitDone && p.life > 0);
  }

  applyHit(att, def, move) {
    const result = def.takeHit(move, att, this);
    att.gainMeter(move.meter ?? 6);
    const hx = def.x - def.facing * def.def.bodyW * 0.4;
    const hy = def.y - def.def.bodyH * 0.55;
    if (result === 'block') {
      this.fx.freeze(2);
      return;
    }
    this.fx.freeze(move.hitstop ?? 4);
    this.fx.addShake(move.damage >= 12 ? 9 : 5);
    this.fx.spawnHitSpark(hx, hy, move.damage >= 12);
    this.fx.addFloater(hx, hy - 24, `-${move.damage}`, '#ffe14d');
    this.audio.hit();
    if (result === 'ko') this.onKnockout(def, att);
  }

  onKnockout(loser, winner) {
    this.roundWinner = winner;
    this.koPause = 75;
    this.fx.startSlowmo(50);
    this.fx.addShake(12);
    this.fx.showBanner('K.O.', '', 70);
    this.fx.spawnRipple(loser.x, GROUND_Y + 30, true);
    this.audio.ko();
  }

  endRoundByTimeout() {
    if (this.p1.hp === this.p2.hp) {
      this.roundWinner = null;
      this.fx.showBanner('DRAW', 'the round is replayed', 70);
    } else {
      this.roundWinner = this.p1.hp > this.p2.hp ? this.p1 : this.p2;
      this.fx.showBanner('TIME!', `${this.roundWinner.def.name} takes the round`, 70);
    }
    this.state = 'roundEnd';
    this.stateTimer = 0;
  }

  finishRound() {
    if (this.roundWinner) {
      this.roundWinner.roundsWon++;
      this.roundWinner.state = 'win';
      this.roundWinner.stateFrame = 0;
    }
    if (this.roundWinner && this.roundWinner.roundsWon >= ROUNDS_TO_WIN) {
      this.matchWinner = this.roundWinner;
      this.state = 'matchEnd';
      this.stateTimer = 0;
      this.audio.round();
      return;
    }
    this.round++;
    this.startRound();
  }

  // ------------------------------------------------------------------ update

  update(keyboard) {
    if (this.frozen) return;
    this.frame++;
    this.time++;
    if (this.state === 'title') {
      if (keyboard.menuPressed('Enter')) {
        this.audio.ensure();
        this.audio.ui();
        this.startMatch();
      }
      this.idleDrift();
      this.fx.update();
      return;
    }
    if (this.state === 'matchEnd') {
      if (keyboard.menuPressed('KeyR')) this.startMatch();
      if (keyboard.menuPressed('KeyM')) this.toTitle();
      this.idleDrift();
      this.fx.update();
      return;
    }
    if (this.state === 'paused') {
      if (keyboard.menuPressed('KeyP') || keyboard.menuPressed('Escape')) {
        this.state = this.pausedFrom;
        this.audio.ui();
      }
      if (keyboard.menuPressed('KeyM')) this.toTitle();
      return;
    }
    if (keyboard.menuPressed('KeyP') || keyboard.menuPressed('Escape')) {
      this.pausedFrom = this.state;
      this.state = 'paused';
      this.audio.ui();
      return;
    }
    if (this.state === 'intro') {
      this.stateTimer++;
      this.idleDrift();
      this.fx.update();
      if (this.stateTimer >= 72) {
        this.state = 'fight';
        this.fx.showBanner('FIGHT!', '', 34);
      }
      return;
    }
    if (this.state === 'roundEnd') {
      this.stateTimer++;
      this.fx.update();
      if (this.stateTimer >= 95) this.finishRound();
      return;
    }
    // state === 'fight'
    if (this.koPause > 0) {
      this.koPause--;
      this.fx.update();
      if (this.koPause === 0) {
        this.state = 'roundEnd';
        this.stateTimer = 0;
        this.fx.showBanner(
          `${this.roundWinner.def.name} WINS THE ROUND`,
          this.roundWinner.roundsWon + 1 >= ROUNDS_TO_WIN ? 'match point!' : '',
          80,
        );
      }
      return;
    }
    this.updateFight(keyboard);
  }

  updateFight(keyboard) {
    const kb = keyboard;
    this.readFighterInput(this.p1, kb.p1);
    this.readFighterInput(this.p2, kb.p2);
    // Hitstop freezes the fighters, never the sparks. Slow-mo runs the
    // fight at half speed while the K.O. sinks in.
    if (this.fx.hitstop <= 0) {
      if (!(this.fx.slowmo > 0 && this.frame % 2 === 0)) {
        this.p1.update(kb.p1, this.p2);
        this.p2.update(kb.p2, this.p1);
      }
    }
    // Super weather: feather rain and the quake's delayed shockwave.
    if (this.superRain > 0) {
      this.superRain--;
      if (this.superRain % 7 === 0) {
        const x = 120 + this.rng() * (VIEW_W - 240);
        this.projectiles.push({
          x, y: 40, vx: (this.rng() - 0.5) * 1.2, vy: 3.4, w: 16, h: 12,
          damage: 3, owner: this.p1, kind: 'feather', life: 160, hitDone: false,
        });
      }
    }
    if (this.superQuakeAt === this.frame) {
      this.fx.spawnQuakeRing(this.p2.x, GROUND_Y);
      this.fx.addShake(14);
      this.audio.ko();
      const foe = this.p1;
      if (foe.state !== 'ko' && foe.onGround) {
        this.applyHit(this.p2, foe, { damage: 18, push: 10, hitstop: 6, launch: false, meter: 0 });
      }
    }
    // Projectiles fly until they hit, fade, or leave the pond.
    for (const pr of this.projectiles) {
      pr.x += pr.vx;
      pr.y += pr.vy;
      pr.life--;
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.x > 20 && p.x < VIEW_W - 20);
    this.resolveHits();
    // The clock.
    if (this.timerFrames > 0) {
      this.timerFrames--;
      if (this.timerFrames === 0) this.endRoundByTimeout();
    }
    this.fx.update();
  }

  // Idle animation on menus: fighters breathe, water shimmers.
  idleDrift() {
    this.p1.walkPhase += 0.02;
    this.p2.walkPhase += 0.02;
  }

  toTitle() {
    this.state = 'title';
    this.p1.resetRound(220, 1);
    this.p2.resetRound(1060, -1);
    this.projectiles = [];
    this.fx.banner = null;
  }

  // ------------------------------------------------------------------ poses
  // Staged scenes for the screenshots. Every pose is one frozen frame of
  // real game code: same fighters, same HUD, same stage — just posed.

  setPose(name) {
    this.frozen = true;
    if (name === 'title') {
      this.toTitle();
      this.frozen = true;
      return;
    }
    if (name === 'cover') {
      this.state = 'fight';
      this.round = 1;
      this.timerFrames = 47 * 60;
      this.p1.resetRound(520, 1);
      this.p2.resetRound(700, -1);
      this.p2.hp = 88;
      this.p1.meter = 55;
      this.p2.meter = 40;
      this.p1.startMove('sweep');
      this.p1.stateFrame = 13; // mid active frames: wing fully out
      this.p2.state = 'hit';
      this.p2.stateFrame = 4;
      this.p2.flash = 3;
      this.fx.spawnHitSpark(668, 470, true);
      this.fx.addFloater(668, 430, '-9', '#ffe14d');
      return;
    }
    if (name === 'super') {
      this.state = 'fight';
      this.round = 2;
      this.timerFrames = 33 * 60;
      this.p1.resetRound(430, 1);
      this.p2.resetRound(760, -1);
      this.p1.hp = 62;
      this.p2.hp = 71;
      this.p1.meter = 30;
      this.p2.meter = 0;
      this.p1.state = 'block';
      this.p2.startSuper();
      this.p2.stateFrame = 18;
      this.fx.spawnQuakeRing(this.p2.x, GROUND_Y);
      this.fx.spawnRipple(this.p2.x, GROUND_Y + 30, true);
      this.fx.spawnHitSpark(700, 500, true);
      this.fx.addShake(0); // frozen: no random shake in the shot
      this.fx.shake = 0;
      this.fx.spawnFeatherRain(mulberry32(7));
      return;
    }
    if (name === 'ko') {
      this.state = 'roundEnd';
      this.round = 2;
      this.timerFrames = 12 * 60;
      this.p1.resetRound(600, 1);
      this.p2.resetRound(800, -1);
      this.p1.hp = 0;
      this.p1.state = 'ko';
      this.p1.stateFrame = 30;
      this.p1.y = GROUND_Y;
      this.p2.hp = 54;
      this.p2.roundsWon = 1;
      this.p2.state = 'win';
      this.fx.showBanner('K.O.', '', 9999);
      this.fx.spawnRipple(600, GROUND_Y + 30, true);
    }
  }

  // ------------------------------------------------------------------ draw

  draw() {
    const ctx = this.ctx;
    const off = this.fx.shakeOffset();
    ctx.save();
    ctx.translate(off.x, off.y);
    drawStage(ctx, this.time);
    if (this.state === 'title') {
      this.drawTitle(ctx);
    } else {
      // Fighters, then projectiles, then particles.
      this.p1.draw(ctx, this.time);
      this.p2.draw(ctx, this.time);
      this.drawProjectiles(ctx);
      this.fx.draw(ctx);
      this.drawHUD(ctx);
      if (this.state === 'paused') this.drawPause(ctx);
      if (this.state === 'matchEnd') this.drawWinner(ctx);
    }
    ctx.restore();
  }

  drawProjectiles(ctx) {
    for (const pr of this.projectiles) {
      if (pr.kind === 'feather') {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(pr.vx * 0.4);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Tongue: a pink blob with a line back to GAMA while it flies.
        ctx.strokeStyle = '#ff7eb6';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(this.p2.x + this.p2.facing * 30, this.p2.y - 56);
        ctx.lineTo(pr.x, pr.y);
        ctx.stroke();
        ctx.fillStyle = '#ff5c9e';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawHUD(ctx) {
    const pad = 44;
    const barW = 500;
    const barH = 26;
    const y = 30;
    // Health bars with a dark backing and a gold edge.
    ctx.fillStyle = COLORS.hudBack;
    ctx.fillRect(pad - 4, y - 4, barW + 8, barH + 8);
    ctx.fillRect(VIEW_W - pad - barW - 4, y - 4, barW + 8, barH + 8);
    ctx.fillStyle = '#3a0d12';
    ctx.fillRect(pad, y, barW, barH);
    ctx.fillRect(VIEW_W - pad - barW, y, barW, barH);
    ctx.fillStyle = '#58d368';
    ctx.fillRect(pad, y, barW * (this.p1.hp / 100), barH);
    ctx.fillStyle = '#58d368';
    ctx.fillRect(VIEW_W - pad - barW * (this.p2.hp / 100), y, barW * (this.p2.hp / 100), barH);
    // Names and round pips.
    ctx.textAlign = 'left';
    ctx.font = 'bold 20px Verdana, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('P1 · SORA the Crane', pad, y + barH + 24);
    ctx.textAlign = 'right';
    ctx.fillText('GAMA the Toad · P2', VIEW_W - pad, y + barH + 24);
    for (let i = 0; i < ROUNDS_TO_WIN; i++) {
      this.drawPip(ctx, pad + 12 + i * 26, y + barH + 44, i < this.p1.roundsWon);
      this.drawPip(ctx, VIEW_W - pad - 12 - i * 26, y + barH + 44, i < this.p2.roundsWon);
    }
    // Super meters under the health bars.
    this.drawMeter(ctx, pad, y + barH + 58, barW, this.p1.meter);
    this.drawMeter(ctx, VIEW_W - pad - barW, y + barH + 58, barW, this.p2.meter);
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.fillStyle = this.p1.meter >= 100 ? '#ffe14d' : '#cfe3ff';
    ctx.fillText(this.p1.meter >= 100 ? 'SUPER READY — press H!' : 'SUPER', pad, y + barH + 84);
    ctx.textAlign = 'right';
    ctx.fillStyle = this.p2.meter >= 100 ? '#ffe14d' : '#cfe3ff';
    ctx.fillText(this.p2.meter >= 100 ? 'SUPER READY — press /!' : 'SUPER', VIEW_W - pad, y + barH + 84);
    // The round timer in a gold ring at center top.
    const secs = Math.ceil(this.timerFrames / 60);
    ctx.fillStyle = COLORS.hudBack;
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, y + 14, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.hudEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, y + 14, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = secs <= 10 ? '#ff6b5e' : '#ffffff';
    ctx.font = 'bold 30px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(secs), VIEW_W / 2, y + 25);
    // Round label under the timer.
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`ROUND ${this.round}`, VIEW_W / 2, y + 66);
    // Controls hint along the bottom.
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.textAlign = 'left';
    ctx.fillText('P1: A/D move · W jump · S block · F jab · G special · S+G feather · H super', 44, VIEW_H - 16);
    ctx.textAlign = 'right';
    ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , jab · . special · ↓+. tongue · / super', VIEW_W - 44, VIEW_H - 16);
  }

  drawPip(ctx, x, y, won) {
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = won ? COLORS.hudEdge : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.strokeStyle = COLORS.hudEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  drawMeter(ctx, x, y, w, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, 10);
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#ffb347');
    grad.addColorStop(1, '#ffe14d');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w * (value / 100), 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, 10);
  }

  drawTitle(ctx) {
    // Both fighters idling on the pond behind the title card.
    this.p1.draw(ctx, this.time);
    this.p2.draw(ctx, this.time);
    ctx.textAlign = 'center';
    // Title with a dark outline so it pops off the dusk sky.
    ctx.font = 'bold 92px Georgia, serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#1c1030';
    ctx.strokeText(TITLE, VIEW_W / 2, 168);
    ctx.fillStyle = '#fff6d8';
    ctx.fillText(TITLE, VIEW_W / 2, 168);
    ctx.font = 'italic 30px Georgia, serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(SUBTITLE, VIEW_W / 2, 214);
    // Controls card.
    ctx.fillStyle = 'rgba(8, 14, 30, 0.78)';
    ctx.fillRect(300, 232, 680, 238);
    ctx.strokeStyle = COLORS.hudEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(300, 232, 680, 238);
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('HOW TO DUEL — 2 players, 1 keyboard', VIEW_W / 2, 268);
    ctx.font = '17px Verdana, sans-serif';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText('P1 SORA the Crane — A/D move · W jump · S block', VIEW_W / 2, 300);
    ctx.fillText('F Peck Jab · G Wing Sweep · S+G Feather Fan · H super', VIEW_W / 2, 328);
    ctx.fillText('P2 GAMA the Toad — ←/→ move · ↑ jump · ↓ block', VIEW_W / 2, 356);
    ctx.fillText(', Belly Bump · . Croak Slam · ↓+. Tongue Lash · / super', VIEW_W / 2, 384);
    ctx.fillText('Double-tap to dash · first to 2 rounds · 60 seconds a round', VIEW_W / 2, 412);
    ctx.fillStyle = '#8fb4e2';
    ctx.fillText('SORA: long reach, quick, light hits — GAMA: short reach, slow, heavy hits', VIEW_W / 2, 440);
    // Blinking start prompt.
    if (Math.floor(this.time / 30) % 2 === 0) {
      ctx.font = 'bold 34px Verdana, sans-serif';
      ctx.fillStyle = '#ffe14d';
      ctx.fillText('PRESS ENTER TO DUEL', VIEW_W / 2, 500);
    }
    ctx.font = '15px Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText('LILYPAD DUEL — an original game · P pause · M menu · R rematch', VIEW_W / 2, 690);
  }

  drawPause(ctx) {
    ctx.fillStyle = 'rgba(8, 14, 30, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED', VIEW_W / 2, 330);
    ctx.font = '22px Verdana, sans-serif';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText('P to resume · M for menu', VIEW_W / 2, 380);
  }

  drawWinner(ctx) {
    const w = this.matchWinner;
    ctx.fillStyle = 'rgba(8, 14, 30, 0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px Georgia, serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#1c1030';
    ctx.strokeText(`${w.def.name} WINS!`, VIEW_W / 2, 250);
    ctx.fillStyle = '#ffe14d';
    ctx.fillText(`${w.def.name} WINS!`, VIEW_W / 2, 250);
    ctx.font = 'italic 28px Georgia, serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${w.def.name} ${w.def.title} takes the pond, ${w.roundsWon} rounds to ${w === this.p1 ? this.p2.roundsWon : this.p1.roundsWon}.`, VIEW_W / 2, 300);
    ctx.font = 'bold 26px Verdana, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('PRESS R FOR REMATCH — M FOR MENU', VIEW_W / 2, 360);
  }

  // ------------------------------------------------------------------ selftest
  // Headless logic checks (?selftest=1): no drawing, no audio, just the
  // rules. Returns [{name, pass}] and writes the verdict to the page.

  static runSelfTest() {
    const results = [];
    const check = (name, cond) => results.push({ name, pass: !!cond });
    const canvas = document.createElement('canvas');
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const g = new Game(canvas);
    // Synthetic inputs: drive the fighters directly, no DOM events.
    const mkInput = () => ({
      held: new Set(), pressed: new Set(), buffer: [], frame: 0, dashDir: 0,
      isHeld(a) { return this.held.has(a); },
      justPressed(a) { return this.pressed.has(a); },
      bufferAttack(a) { this.buffer.push({ action: a, frames: 10 }); },
      takeBuffered() { return this.buffer.length ? this.buffer[0].action : null; },
      dropBuffered(a) { this.buffer = this.buffer.filter((b) => b.action !== a); },
      endFrame() { this.pressed.clear(); this.dashDir = 0; },
    });
    const i1 = mkInput();
    const i2 = mkInput();
    const step = (n) => {
      for (let k = 0; k < n; k++) {
        g.frame++;
        g.time++;
        g.p1.update(i1, g.p2);
        g.p2.update(i2, g.p1);
        g.resolveHits();
        i1.endFrame();
        i2.endFrame();
      }
    };
    g.state = 'fight';
    // 1. Walking moves the fighter.
    const x0 = g.p1.x;
    i1.held.add('right');
    step(20);
    check('P1 walks right', g.p1.x > x0 + 40);
    i1.held.delete('right');
    // 2. A jab in range hurts.
    g.p2.x = g.p1.x + 70;
    g.p2.hp = 100;
    g.p1.startMove('jab');
    step(8);
    check('Peck Jab hits in range', g.p2.hp < 100);
    // 3. Blocking stops the damage.
    g.p2.hp = 100;
    g.p2.state = 'block';
    i2.held.add('block'); // the state machine only stays blocking while held
    g.p1.state = 'idle';
    g.p1.stateFrame = 0;
    g.p1.startMove('jab');
    step(8);
    check('Block prevents damage', g.p2.hp === 100);
    i2.held.delete('block');
    g.p2.state = 'idle';
    // 4. Jumping leaves the ground and lands again.
    g.p1.vy = -15.5;
    g.p1.onGround = false;
    g.p1.state = 'jump';
    step(6);
    check('Jump leaves the ground', g.p1.y < GROUND_Y);
    step(40);
    check('Fighter lands again', g.p1.onGround && g.p1.y === GROUND_Y);
    // 5. Hits fill the super meter.
    check('Super meter fills on hit', g.p1.meter > 0);
    // 6. A projectile spawns and flies.
    const before = g.projectiles.length;
    g.fireProjectile(g.p1, g.p1.moves.fan);
    check('Feather Fan fires 3 feathers', g.projectiles.length === before + 3);
    // 7. A super spends a full meter.
    g.p2.meter = 100;
    g.activateSuper(g.p2);
    check('Super spends the meter', g.p2.meter === 0 && g.p2.state === 'super');
    // 8. A K.O. ends the round and awards the pip.
    g.p2.hp = 5;
    g.p2.state = 'idle';
    g.p1.x = g.p2.x - 60;
    g.p1.state = 'idle';
    g.p1.stateFrame = 0;
    g.p1.startMove('sweep');
    step(14);
    check('K.O. knocks the rival out', g.p2.state === 'ko');
    g.onKnockout(g.p2, g.p1);
    g.finishRound();
    check('Round pip awarded to the winner', g.p1.roundsWon === 1);
    // 9. The clock counts down.
    g.state = 'fight';
    g.timerFrames = 60;
    step(0);
    const t0 = g.timerFrames;
    g.updateFight({ p1: i1, p2: i2 });
    check('Timer counts down', g.timerFrames === t0 - 1);
    // 10. A round resets cleanly.
    g.p1.resetRound(440, 1);
    check('Round reset restores health', g.p1.hp === 100 && g.p1.x === 440);
    return results;
  }
}
