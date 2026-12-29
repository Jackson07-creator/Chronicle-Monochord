/**
 * Base contract for all modular puzzles in Chronicle Monochord.
 * Subclasses override lifecycle, input, collision, and rendering hooks.
 */
export class BasePuzzle {
  /**
   * @param {object} config
   * @param {string} config.id
   * @param {string} config.title
   * @param {string} config.hint
   * @param {string} [config.completionText]
   */
  constructor({ id, title, hint, completionText = 'Harmony restored.' }) {
    this.id = id;
    this.title = title;
    this.hint = hint;
    this.completionText = completionText;
    this.solved = false;
    this.solveTimer = 0;
    this.context = null;
  }

  /**
   * Called when the puzzle is loaded by PuzzleManager.
   * @param {object} context - Shared references: { width, height, input, audio, collisions, emitPulse }
   */
  init(context) {
    this.context = context;
    this.solved = false;
    this.solveTimer = 0;
    this.reset();
  }

  reset() {
    this.solved = false;
    this.solveTimer = 0;
  }

  /** @param {number} _dt */
  update(_dt) {}

  /** @param {CanvasRenderingContext2D} _ctx */
  render(_ctx) {}

  onPointerDown(_x, _y, _button) {}
  onPointerMove(_x, _y, _dx, _dy, _isDown) {}
  onPointerUp(_x, _y, _button) {}
  onKeyDown(_code) {}

  isSolved() {
    return this.solved;
  }

  markSolved() {
    if (!this.solved) {
      this.solved = true;
      this.solveTimer = 0;
      this.context?.audio?.playChord([220, 277.18, 329.63, 440]);
    }
  }
}
