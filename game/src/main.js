// LILYPAD DUEL — boot. One job: wire the canvas, the keyboard and the
// match together, run the frame loop, and answer the ?pose= / ?selftest=1
// hooks used for screenshots and headless checks.

import { Game } from './game.js';
import { Keyboard } from './input.js';
import { VIEW_W, VIEW_H } from './config.js';

const params = new URLSearchParams(window.location.search);
const pose = params.get('pose');
const selftest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const keyboard = new Keyboard();
const game = new Game(canvas);
window.__game = game; // handy for debugging from the console

if (pose) {
  // One frozen staged frame for a screenshot: no loop updates needed.
  game.setPose(pose);
  game.draw();
} else if (selftest) {
  // Headless logic checks: run, report, and stamp the verdict on the page.
  const results = Game.runSelfTest();
  const passed = results.filter((r) => r.pass).length;
  const lines = results.map((r) => `${r.pass ? 'PASS' : 'FAIL'} ${r.name}`);
  lines.push(`SELFTEST ${passed}/${results.length}`);
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = lines.join('\n');
  document.body.appendChild(pre);
  document.title = `SELFTEST ${passed}/${results.length}`;
  console.log(lines.join('\n'));
  // Still draw the title so the page is never blank in a headless shot.
  game.draw();
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    // Fixed 60 fps logic steps so the fight feels identical everywhere.
    acc += dt;
    while (acc >= 16.7) {
      game.update(keyboard);
      keyboard.endFrame();
      acc -= 16.7;
    }
    game.draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
