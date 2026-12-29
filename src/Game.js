import { GameLoop } from './engine/GameLoop.js';
import { StateManager, GameStates } from './engine/StateManager.js';
import { InputManager } from './engine/InputManager.js';
import { CollisionSystem } from './engine/CollisionSystem.js';
import { AudioSynth } from './engine/AudioSynth.js';
import { PuzzleManager } from './puzzles/PuzzleManager.js';
import { HarmonicStringPuzzle } from './puzzles/HarmonicStringPuzzle.js';
import { ChronoChimePuzzle } from './puzzles/ChronoChimePuzzle.js';
import { ConstellationBridgePuzzle } from './puzzles/ConstellationBridgePuzzle.js';

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = LOGICAL_WIDTH;
    this.height = LOGICAL_HEIGHT;

    this.input = new InputManager(canvas, this.width, this.height);
    this.audio = new AudioSynth();
    this.states = new StateManager();
    this.pulses = [];
    this.ambientTime = 0;

    // Shared context passed into every modular puzzle
    this.puzzleContext = {
      width: this.width,
      height: this.height,
      input: this.input,
      audio: this.audio,
      collisions: CollisionSystem,
      emitPulse: (x, y, color) => this.emitPulse(x, y, color),
    };

    this.puzzles = new PuzzleManager(this.puzzleContext);
    this.puzzles
      .register(new HarmonicStringPuzzle())
      .register(new ChronoChimePuzzle())
      .register(new ConstellationBridgePuzzle());

    this._cacheDom();
    this._setupStates();
    this._bindEvents();
    this._configureCanvas();

    this.loop = new GameLoop({
      onUpdate: (dt) => this.update(dt),
      onRender: (alpha, fps) => this.render(alpha, fps),
    });

    this.puzzles.load(0);
    this.states.change(GameStates.MENU);
  }

  _cacheDom() {
    this.dom = {
      puzzleName: document.getElementById('hud-puzzle-name'),
      hint: document.getElementById('hud-hint'),
      state: document.getElementById('hud-state'),
      fps: document.getElementById('hud-fps'),
      menu: document.getElementById('overlay-menu'),
      settings: document.getElementById('overlay-settings'),
      howto: document.getElementById('overlay-howto'),
      pause: document.getElementById('overlay-pause'),
      complete: document.getElementById('overlay-complete'),
      victory: document.getElementById('overlay-victory'),
      completeTitle: document.getElementById('complete-title'),
      completeSubtitle: document.getElementById('complete-subtitle'),
      btnMute: document.getElementById('btn-mute'),
      settingAudio: document.getElementById('setting-audio'),
      settingGlow: document.getElementById('setting-glow'),
      settingReducedMotion: document.getElementById('setting-reduced-motion'),
    };
  }

  _setupStates() {
    const updateOverlay = (activeOverlay) => {
      const all = [
        this.dom.menu,
        this.dom.settings,
        this.dom.howto,
        this.dom.pause,
        this.dom.complete,
        this.dom.victory,
      ];
      for (const el of all) {
        if (el) el.classList.toggle('visible', el === activeOverlay);
      }
    };
    this._updateOverlay = updateOverlay;

    this.states.onChange((next) => {
      if (this.dom.state) this.dom.state.textContent = next;
    });

    this.states.register(GameStates.MENU, {
      enter: () => updateOverlay(this.dom.menu),
      update: (dt) => {
        this.ambientTime += dt;
      },
      render: (ctx) => this._renderBackground(ctx),
    });

    this.states.register(GameStates.PLAYING, {
      enter: () => updateOverlay(null),
      update: (dt) => {
        this.ambientTime += dt;
        this.puzzles.update(dt);
        this._updatePulses(dt);
      },
      render: (ctx) => {
        this._renderBackground(ctx);
        this.puzzles.render(ctx);
        this._renderPulses(ctx);
      },
    });

    this.states.register(GameStates.PAUSED, {
      enter: () => updateOverlay(this.dom.pause),
      render: (ctx) => {
        this._renderBackground(ctx);
        this.puzzles.render(ctx);
        this._renderPulses(ctx);
      },
    });

    this.states.register(GameStates.PUZZLE_COMPLETE, {
      enter: (_prev, payload) => {
        const puzzle = payload?.puzzle;
        if (this.dom.completeTitle) this.dom.completeTitle.textContent = puzzle?.title ?? 'Puzzle Complete';
        if (this.dom.completeSubtitle) this.dom.completeSubtitle.textContent = puzzle?.completionText ?? '';
        updateOverlay(this.dom.complete);
      },
      update: (dt) => {
        this.ambientTime += dt;
        this._updatePulses(dt);
      },
      render: (ctx) => {
        this._renderBackground(ctx);
        this.puzzles.render(ctx);
        this._renderPulses(ctx);
      },
    });

    this.states.register(GameStates.VICTORY, {
      enter: () => updateOverlay(this.dom.victory),
      update: (dt) => {
        this.ambientTime += dt;
        this._updatePulses(dt);
      },
      render: (ctx) => {
        this._renderBackground(ctx);
        this._renderPulses(ctx);
      },
    });
  }

  _bindEvents() {
    this.puzzles.onPuzzleChange = (puzzle) => {
      if (this.dom.puzzleName) this.dom.puzzleName.textContent = puzzle.title;
      if (this.dom.hint) this.dom.hint.textContent = puzzle.hint;
    };

    this.puzzles.onPuzzleComplete = (puzzle, index, total) => {
      if (index + 1 >= total) {
        this.states.change(GameStates.VICTORY);
      } else {
        this.states.change(GameStates.PUZZLE_COMPLETE, { puzzle });
      }
    };

    // Route canvas pointer events to the active puzzle only while PLAYING
    this.input.on('onPointerDown', (x, y, button) => {
      this.audio.unlock();
      if (this.states.is(GameStates.PLAYING)) {
        this.puzzles.current?.onPointerDown(x, y, button);
      }
    });

    this.input.on('onPointerMove', (x, y, dx, dy, isDown) => {
      if (this.states.is(GameStates.PLAYING)) {
        this.puzzles.current?.onPointerMove(x, y, dx, dy, isDown);
      }
    });

    this.input.on('onPointerUp', (x, y, button) => {
      if (this.states.is(GameStates.PLAYING)) {
        this.puzzles.current?.onPointerUp(x, y, button);
      }
    });

    this.input.on('onKeyDown', (code) => {
      if (code === 'Escape') {
        if (this.states.is(GameStates.PLAYING)) this.states.change(GameStates.PAUSED);
        else if (this.states.is(GameStates.PAUSED)) this.states.change(GameStates.PLAYING);
        return;
      }

      if (code === 'KeyR' && this.states.is(GameStates.PLAYING)) {
        this.puzzles.resetCurrent();
        return;
      }

      if (this.states.is(GameStates.PLAYING)) {
        this.puzzles.current?.onKeyDown(code);
      }
    });

    // DOM buttons
    document.getElementById('btn-start')?.addEventListener('click', () => {
      this.audio.unlock();
      this.puzzles.load(0);
      this.states.change(GameStates.PLAYING);
    });

    document.getElementById('btn-resume')?.addEventListener('click', () => {
      this.states.change(GameStates.PLAYING);
    });

    document.getElementById('btn-pause-reset')?.addEventListener('click', () => {
      this.puzzles.resetCurrent();
      this.states.change(GameStates.PLAYING);
    });

    document.getElementById('btn-to-menu')?.addEventListener('click', () => {
      this.states.change(GameStates.MENU);
    });

    document.getElementById('btn-next')?.addEventListener('click', () => {
      if (this.puzzles.next()) {
        this.states.change(GameStates.PLAYING);
      } else {
        this.states.change(GameStates.VICTORY);
      }
    });

    document.getElementById('btn-replay')?.addEventListener('click', () => {
      this.puzzles.resetCurrent();
      this.states.change(GameStates.PLAYING);
    });

    document.getElementById('btn-restart-all')?.addEventListener('click', () => {
      this.puzzles.load(0);
      this.states.change(GameStates.PLAYING);
    });

    document.getElementById('btn-reset')?.addEventListener('click', () => {
      if (this.states.is(GameStates.PLAYING) || this.states.is(GameStates.PAUSED)) {
        this.puzzles.resetCurrent();
        this.states.change(GameStates.PLAYING);
      }
    });

    document.getElementById('btn-pause')?.addEventListener('click', () => {
      if (this.states.is(GameStates.PLAYING)) this.states.change(GameStates.PAUSED);
      else if (this.states.is(GameStates.PAUSED)) this.states.change(GameStates.PLAYING);
    });

    this.dom.btnMute?.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.dom.btnMute.textContent = muted ? '✕' : '♪';
      if (this.dom.settingAudio) this.dom.settingAudio.checked = !muted;
    });

    // Illuminated Manuscript Menu sub-panels
    document.getElementById('btn-open-settings')?.addEventListener('click', () => {
      this._updateOverlay(this.dom.settings);
    });

    document.getElementById('btn-settings-back')?.addEventListener('click', () => {
      this._updateOverlay(this.dom.menu);
    });

    document.getElementById('btn-open-howto')?.addEventListener('click', () => {
      this._updateOverlay(this.dom.howto);
    });

    document.getElementById('btn-howto-back')?.addEventListener('click', () => {
      this._updateOverlay(this.dom.menu);
    });

    this.dom.settingAudio?.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      this.audio.muted = !enabled;
      if (this.dom.btnMute) this.dom.btnMute.textContent = enabled ? '♪' : '✕';
    });

    this.dom.settingGlow?.addEventListener('change', (e) => {
      document.body.classList.toggle('no-glow', !e.target.checked);
    });

    this.dom.settingReducedMotion?.addEventListener('change', (e) => {
      document.body.classList.toggle('reduce-motion', e.target.checked);
    });

    window.addEventListener('resize', () => this._configureCanvas());
  }

  _configureCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  emitPulse(x, y, color = '#67d5d8') {
    this.pulses.push({ x, y, r: 8, maxR: 150, alpha: 0.9, color });
  }

  _updatePulses(dt) {
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.r += 240 * dt;
      p.alpha = Math.max(0, 1 - p.r / p.maxR);
      if (p.r >= p.maxR) {
        this.pulses.splice(i, 1);
      }
    }
  }

  _renderPulses(ctx) {
    ctx.save();
    for (const p of this.pulses) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderBackground(ctx) {
    ctx.save();
    // Deep slate gradient
    const grad = ctx.createRadialGradient(
      this.width / 2,
      this.height * 0.45,
      80,
      this.width / 2,
      this.height / 2,
      this.width * 0.65
    );
    grad.addColorStop(0, '#141b28');
    grad.addColorStop(1, '#0b0e14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle astrolabe grid lines
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.05)';
    ctx.lineWidth = 1;
    const step = 64;
    for (let x = step; x < this.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = step; y < this.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Slow decorative resonance rings in the background
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.06)';
    for (let i = 1; i <= 3; i++) {
      const r = 140 * i + Math.sin(this.ambientTime * 0.6 + i) * 6;
      ctx.beginPath();
      ctx.arc(this.width / 2, this.height / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  update(dt) {
    this.states.update(dt);
    this.input.endFrame();
  }

  render(alpha, fps) {
    this.states.render(this.ctx, alpha);
    if (this.dom.fps) this.dom.fps.textContent = `${fps} FPS`;
  }

  start() {
    this.loop.start();
  }
}
