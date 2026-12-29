/**
 * Finite State Machine for managing top-level game states:
 * MENU, PLAYING, PAUSED, PUZZLE_COMPLETE, VICTORY (or any custom state).
 */
export const GameStates = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  PUZZLE_COMPLETE: 'PUZZLE_COMPLETE',
  GAME_OVER: 'GAME_OVER',
  VICTORY: 'VICTORY',
});

export class StateManager {
  constructor() {
    /** @type {Map<string, {enter?: Function, exit?: Function, update?: Function, render?: Function}>} */
    this.states = new Map();
    this.currentName = null;
    this.currentState = null;
    this.previousName = null;
    this.listeners = new Set();
  }

  register(name, handler) {
    this.states.set(name, handler);
    return this;
  }

  /**
   * Subscribe to state transitions: callback(newName, oldName)
   */
  onChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  change(name, payload = {}) {
    const nextState = this.states.get(name);
    if (!nextState) {
      throw new Error(`StateManager: unknown state "${name}"`);
    }

    const prevName = this.currentName;
    if (this.currentState && typeof this.currentState.exit === 'function') {
      this.currentState.exit(name, payload);
    }

    this.previousName = prevName;
    this.currentName = name;
    this.currentState = nextState;

    if (typeof this.currentState.enter === 'function') {
      this.currentState.enter(prevName, payload);
    }

    for (const listener of this.listeners) {
      listener(name, prevName, payload);
    }
  }

  is(name) {
    return this.currentName === name;
  }

  update(dt) {
    if (this.currentState && typeof this.currentState.update === 'function') {
      this.currentState.update(dt);
    }
  }

  render(ctx, alpha) {
    if (this.currentState && typeof this.currentState.render === 'function') {
      this.currentState.render(ctx, alpha);
    }
  }
}
