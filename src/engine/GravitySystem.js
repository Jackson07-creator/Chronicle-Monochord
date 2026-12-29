/**
 * Discrete 4-way gravity system that rotates 90 degrees clockwise
 * after every 5th valid player action.
 */
export const GRAVITY_DIRECTIONS = Object.freeze([
  { name: 'DOWN', arrow: '↓', x: 0, y: 1, angle: Math.PI / 2 },
  { name: 'LEFT', arrow: '←', x: -1, y: 0, angle: Math.PI },
  { name: 'UP', arrow: '↑', x: 0, y: -1, angle: -Math.PI / 2 },
  { name: 'RIGHT', arrow: '→', x: 1, y: 0, angle: 0 },
]);

export class GravitySystem {
  /**
   * @param {object} [options]
   * @param {number} [options.actionsPerShift=5]
   * @param {(dir: object, actionCount: number) => void} [options.onShift]
   */
  constructor({ actionsPerShift = 5, onShift = null } = {}) {
    this.actionsPerShift = actionsPerShift;
    this.onShift = onShift;
    this.dirIndex = 0; // Starts pointing DOWN
    this.actionCount = 0;
  }

  get direction() {
    return GRAVITY_DIRECTIONS[this.dirIndex];
  }

  get actionsUntilShift() {
    const rem = this.actionCount % this.actionsPerShift;
    return rem === 0 ? this.actionsPerShift : this.actionsPerShift - rem;
  }

  get progressInCycle() {
    return this.actionCount % this.actionsPerShift;
  }

  /**
   * Records a valid player action. Rotates gravity 90° clockwise on every 5th action.
   * @returns {boolean} True if gravity shifted on this action.
   */
  recordAction() {
    this.actionCount++;
    if (this.actionCount % this.actionsPerShift === 0) {
      this.rotateClockwise();
      return true;
    }
    return false;
  }

  rotateClockwise() {
    this.dirIndex = (this.dirIndex + 1) % GRAVITY_DIRECTIONS.length;
    if (this.onShift) {
      this.onShift(this.direction, this.actionCount);
    }
  }

  /**
   * Applies the current gravity vector to any dynamic entity with vx, vy.
   */
  apply(entity, dt, strength = 260) {
    const d = this.direction;
    entity.vx += d.x * strength * dt;
    entity.vy += d.y * strength * dt;
  }

  reset() {
    this.dirIndex = 0;
    this.actionCount = 0;
  }
}
