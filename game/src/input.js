// LILYPAD DUEL — keyboard input. One job: turn raw keys into clean,
// buffered player intents (hold vs just-pressed, double-tap dash, buffer).

// Player 1 (left side): A/D move, W jump, S block, F jab, G special, H super.
// Player 2 (right side): arrows move/jump/block, comma jab, period special, slash super.
export const P1_BINDING = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', special: 'KeyG', super: 'KeyH',
};
export const P2_BINDING = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'Comma', special: 'Period', super: 'Slash',
};

// Game keys whose browser default (scrolling, quick-find) must not fire.
export const GAME_CODES = new Set([
  ...Object.values(P1_BINDING), ...Object.values(P2_BINDING),
  'Enter', 'KeyR', 'KeyM', 'KeyP', 'Escape', 'Space',
]);

const BUFFER_FRAMES = 10; // an attack pressed early still comes out
const DASH_WINDOW = 12; // frames between two taps of one direction to dash

// One player's live input: held keys, fresh presses, buffered attacks.
export class PlayerInput {
  constructor(binding) {
    this.binding = binding;
    this.held = new Set();
    this.pressed = new Set(); // fresh this frame; cleared by endFrame()
    this.buffer = []; // [{action, frames}] attacks waiting for an opening
    this.lastTap = { left: -999, right: -999 };
    this.dashDir = 0; // -1 / +1 when a double-tap just fired, else 0
    this.frame = 0;
  }

  keyDown(code) {
    if (this.held.has(code)) return;
    this.held.add(code);
    this.pressed.add(code);
    const b = this.binding;
    if (code === b.left || code === b.right) {
      const dir = code === b.left ? 'left' : 'right';
      if (this.frame - this.lastTap[dir] <= DASH_WINDOW) {
        this.dashDir = code === b.left ? -1 : 1;
        this.lastTap[dir] = -999;
      } else {
        this.lastTap[dir] = this.frame;
      }
    }
  }

  keyUp(code) {
    this.held.delete(code);
  }

  isHeld(action) {
    return this.held.has(this.binding[action]);
  }

  justPressed(action) {
    return this.pressed.has(this.binding[action]);
  }

  // Queue an attack so it fires the moment the fighter can act.
  bufferAttack(action) {
    if (!this.buffer.some((b) => b.action === action)) {
      this.buffer.push({ action, frames: BUFFER_FRAMES });
    }
  }

  // The oldest buffered attack still alive, or null.
  takeBuffered() {
    return this.buffer.length > 0 ? this.buffer[0].action : null;
  }

  dropBuffered(action) {
    this.buffer = this.buffer.filter((b) => b.action !== action);
  }

  endFrame() {
    this.frame++;
    this.pressed.clear();
    this.dashDir = 0;
    for (const b of this.buffer) b.frames--;
    this.buffer = this.buffer.filter((b) => b.frames > 0);
  }
}

// The shared keyboard: two PlayerInputs fed by one listener.
export class Keyboard {
  constructor() {
    this.p1 = new PlayerInput(P1_BINDING);
    this.p2 = new PlayerInput(P2_BINDING);
    this.anyPressed = new Set(); // fresh presses for menus (Enter/R/M/P/Esc)
    this.onKeyDown = (event) => {
      if (GAME_CODES.has(event.code)) event.preventDefault();
      this.p1.keyDown(event.code);
      this.p2.keyDown(event.code);
      this.anyPressed.add(event.code);
    };
    this.onKeyUp = (event) => {
      this.p1.keyUp(event.code);
      this.p2.keyUp(event.code);
    };
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }

  // Menu keys: true only on the frame the key went down.
  menuPressed(code) {
    return this.anyPressed.has(code);
  }

  endFrame() {
    this.p1.endFrame();
    this.p2.endFrame();
    this.anyPressed.clear();
  }
}
