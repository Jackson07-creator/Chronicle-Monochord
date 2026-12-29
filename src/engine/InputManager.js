/**
 * Unified keyboard and mouse/pointer input manager.
 * Tracks held, just-pressed, and just-released keys & pointer buttons,
 * and maps pointer coordinates to logical canvas space.
 */
const PREVENT_DEFAULT_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  ' ',
]);

export class InputManager {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {number} logicalWidth
   * @param {number} logicalHeight
   */
  constructor(canvas, logicalWidth, logicalHeight) {
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;

    // Keyboard state
    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();

    // Pointer state (in logical canvas coordinates)
    this.pointer = {
      x: logicalWidth / 2,
      y: logicalHeight / 2,
      prevX: logicalWidth / 2,
      prevY: logicalHeight / 2,
      dx: 0,
      dy: 0,
      isDown: false,
      justPressed: false,
      justReleased: false,
      button: 0,
      wheelDelta: 0,
    };

    // Optional immediate event callbacks
    this.handlers = {
      onPointerDown: [],
      onPointerMove: [],
      onPointerUp: [],
      onKeyDown: [],
    };

    this._bindEvents();
  }

  on(eventName, callback) {
    if (this.handlers[eventName]) {
      this.handlers[eventName].push(callback);
    }
    return () => {
      if (this.handlers[eventName]) {
        this.handlers[eventName] = this.handlers[eventName].filter((fn) => fn !== callback);
      }
    };
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (PREVENT_DEFAULT_KEYS.has(e.key) || PREVENT_DEFAULT_KEYS.has(e.code)) {
        e.preventDefault();
      }
      const code = e.code;
      if (!this.keysDown.has(code)) {
        this.keysPressed.add(code);
        for (const fn of this.handlers.onKeyDown) fn(code, e);
      }
      this.keysDown.add(code);
    };

    this._onKeyUp = (e) => {
      const code = e.code;
      this.keysDown.delete(code);
      this.keysReleased.add(code);
    };

    this._onBlur = () => {
      this.keysDown.clear();
      this.pointer.isDown = false;
    };

    this._onPointerDown = (e) => {
      const pos = this._toLogicalCoords(e.clientX, e.clientY);
      this.pointer.prevX = pos.x;
      this.pointer.prevY = pos.y;
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.isDown = true;
      this.pointer.justPressed = true;
      this.pointer.button = e.button;
      this.canvas.setPointerCapture?.(e.pointerId);
      for (const fn of this.handlers.onPointerDown) fn(pos.x, pos.y, e.button);
    };

    this._onPointerMove = (e) => {
      const pos = this._toLogicalCoords(e.clientX, e.clientY);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.dx = this.pointer.x - this.pointer.prevX;
      this.pointer.dy = this.pointer.y - this.pointer.prevY;
      for (const fn of this.handlers.onPointerMove) {
        fn(pos.x, pos.y, this.pointer.dx, this.pointer.dy, this.pointer.isDown);
      }
    };

    this._onPointerUp = (e) => {
      const pos = this._toLogicalCoords(e.clientX, e.clientY);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.isDown = false;
      this.pointer.justReleased = true;
      for (const fn of this.handlers.onPointerUp) fn(pos.x, pos.y, e.button);
    };

    this._onWheel = (e) => {
      this.pointer.wheelDelta += e.deltaY;
    };

    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: true });
  }

  _toLogicalCoords(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.logicalWidth / (rect.width || 1);
    const scaleY = this.logicalHeight / (rect.height || 1);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  isKeyDown(code) {
    return this.keysDown.has(code);
  }

  wasKeyPressed(code) {
    return this.keysPressed.has(code);
  }

  wasKeyReleased(code) {
    return this.keysReleased.has(code);
  }

  /**
   * Returns a normalized 2D movement vector from WASD / Arrow keys.
   */
  getMoveVector() {
    let x = 0;
    let y = 0;
    if (this.isKeyDown('KeyA') || this.isKeyDown('ArrowLeft')) x -= 1;
    if (this.isKeyDown('KeyD') || this.isKeyDown('ArrowRight')) x += 1;
    if (this.isKeyDown('KeyW') || this.isKeyDown('ArrowUp')) y -= 1;
    if (this.isKeyDown('KeyS') || this.isKeyDown('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  /**
   * Call once at the end of each fixed update tick to clear per-frame edge states.
   */
  endFrame() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.pointer.prevX = this.pointer.x;
    this.pointer.prevY = this.pointer.y;
    this.pointer.dx = 0;
    this.pointer.dy = 0;
    this.pointer.justPressed = false;
    this.pointer.justReleased = false;
    this.pointer.wheelDelta = 0;
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
  }
}
