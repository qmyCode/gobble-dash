// input.js — keyboard + pointer intents. The game (main.js) registers
// callbacks; this module only translates raw events into game verbs.

export class Input {
  constructor(canvas, handlers) {
    this.handlers = handlers;

    window.addEventListener('keydown', (e) => {
      const h = this.handlers;
      switch (e.code) {
        case 'ArrowLeft': case 'KeyA': h.left(); e.preventDefault(); break;
        case 'ArrowRight': case 'KeyD': h.right(); e.preventDefault(); break;
        case 'ArrowUp': case 'KeyW': case 'Space': h.jump(); e.preventDefault(); break;
        case 'ArrowDown': case 'KeyS': h.slide(); e.preventDefault(); break;
        case 'KeyP': case 'Escape': h.pause(); break;
        case 'KeyM': h.mute(); break;
        case 'Enter': h.confirm(); break;
      }
    });

    // Click / tap: left third = move left, right third = move right,
    // middle third = jump. Buttons are DOM and handle themselves.
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      if (x < 0.38) this.handlers.left();
      else if (x > 0.62) this.handlers.right();
      else this.handlers.jump();
    });
  }
}
