/**
 * Fixed-timestep game loop using requestAnimationFrame.
 * Separates deterministic physics/logic updates from variable-rate rendering.
 */
export class GameLoop {
  /**
   * @param {object} options
   * @param {(dt: number) => void} options.onUpdate - Fixed timestep update callback (seconds).
   * @param {(alpha: number, fps: number) => void} options.onRender - Render callback.
   * @param {number} [options.fixedStep=1/60] - Fixed simulation step in seconds.
   * @param {number} [options.maxFrameTime=0.1] - Clamp to prevent spiral of death on tab switch.
   */
  constructor({ onUpdate, onRender, fixedStep = 1 / 60, maxFrameTime = 0.1 }) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;
    this.fixedStep = fixedStep;
    this.maxFrameTime = maxFrameTime;

    this.rafId = null;
    this.running = false;
    this.lastTime = 0;
    this.accumulator = 0;

    // FPS tracking
    this.fps = 60;
    this._frameCount = 0;
    this._fpsTimer = 0;

    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _tick(now) {
    if (!this.running) return;

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const frameTime = Math.min(Math.max(rawDt, 0), this.maxFrameTime);

    this.accumulator += frameTime;
    while (this.accumulator >= this.fixedStep) {
      this.onUpdate(this.fixedStep);
      this.accumulator -= this.fixedStep;
    }

    // Track smoothed FPS every 0.25s
    this._frameCount++;
    this._fpsTimer += rawDt;
    if (this._fpsTimer >= 0.25) {
      this.fps = Math.round(this._frameCount / this._fpsTimer);
      this._frameCount = 0;
      this._fpsTimer = 0;
    }

    const alpha = this.accumulator / this.fixedStep;
    this.onRender(alpha, this.fps);

    this.rafId = requestAnimationFrame(this._tick);
  }
}
