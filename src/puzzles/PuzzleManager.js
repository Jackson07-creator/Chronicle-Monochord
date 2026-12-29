/**
 * Manages the ordered list of modular puzzle instances, active puzzle lifecycle,
 * and progression between puzzles.
 */
export class PuzzleManager {
  constructor(context) {
    this.context = context;
    /** @type {import('./BasePuzzle.js').BasePuzzle[]} */
    this.puzzles = [];
    this.currentIndex = -1;
    this.onPuzzleChange = null;
    this.onPuzzleComplete = null;
    this.onAllComplete = null;
  }

  register(puzzle) {
    this.puzzles.push(puzzle);
    return this;
  }

  get current() {
    if (this.currentIndex < 0 || this.currentIndex >= this.puzzles.length) return null;
    return this.puzzles[this.currentIndex];
  }

  load(index) {
    if (index < 0 || index >= this.puzzles.length) return false;
    this.currentIndex = index;
    const puzzle = this.puzzles[index];
    puzzle.init(this.context);
    if (this.onPuzzleChange) this.onPuzzleChange(puzzle, index, this.puzzles.length);
    return true;
  }

  resetCurrent() {
    if (!this.current) return;
    this.current.reset();
  }

  next() {
    if (this.currentIndex + 1 < this.puzzles.length) {
      return this.load(this.currentIndex + 1);
    }
    if (this.onAllComplete) this.onAllComplete();
    return false;
  }

  update(dt) {
    const puzzle = this.current;
    if (!puzzle) return;

    puzzle.update(dt);
    if (puzzle.isSolved()) {
      puzzle.solveTimer += dt;
      if (puzzle.solveTimer >= 0.75 && this.onPuzzleComplete) {
        const solvedPuzzle = puzzle;
        // Prevent double firing
        puzzle.solveTimer = -999;
        this.onPuzzleComplete(solvedPuzzle, this.currentIndex, this.puzzles.length);
      }
    }
  }

  render(ctx) {
    this.current?.render(ctx);
  }
}
