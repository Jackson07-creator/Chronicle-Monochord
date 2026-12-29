import { GameLoop } from './engine/GameLoop.js';
import { StateManager, GameStates } from './engine/StateManager.js';
import { InputManager } from './engine/InputManager.js';
import { CollisionSystem } from './engine/CollisionSystem.js';
import { AudioSynth } from './engine/AudioSynth.js';
import { GravitySystem } from './engine/GravitySystem.js';
import { ManuscriptRenderer } from './engine/ManuscriptRenderer.js';
import { PuzzleManager } from './puzzles/PuzzleManager.js';
import { HarmonicStringPuzzle } from './puzzles/HarmonicStringPuzzle.js';
import { ChronoChimePuzzle } from './puzzles/ChronoChimePuzzle.js';
import { ConstellationBridgePuzzle } from './puzzles/ConstellationBridgePuzzle.js';
import { FinalManuscriptPuzzle } from './puzzles/FinalManuscriptPuzzle.js';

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
    this.gravity = new GravitySystem({
      actionsPerShift: 5,
      onShift: (dir) => {
        this.audio.playChime(293.66, 0.9);
        this.emitPulse(this.width / 2, this.height / 2, '#e2be78');
        if (this.dom.hint) {
          this.dom.hint.textContent = `Gravity shifted 90° clockwise → ${dir.name} ${dir.arrow}`;
        }
      },
    });
    this.manuscript = new ManuscriptRenderer(this.width, this.height);
    this.states = new StateManager();
    this.pulses = [];
    this.inkSpreads = [];
    this.transitionAlpha = 0.85;
    this.ambientTime = 0;

    // Run-wide progression & cumulative statistics
    this.runStats = {
      totalScore: 0,
      levelsCompleted: 0,
      totalMistakes: 0,
    };

    // Shared context passed into every modular puzzle
    this.puzzleContext = {
      width: this.width,
      height: this.height,
      input: this.input,
      audio: this.audio,
      gravity: this.gravity,
      collisions: CollisionSystem,
      emitPulse: (x, y, color) => this.emitPulse(x, y, color),
      onGameOver: () => {
        if (this.states.is(GameStates.PLAYING)) {
          this.audio.playPluck(110, 1.2, 0.16);
          this.states.change(GameStates.GAME_OVER);
        }
      },
    };

    this.puzzles = new PuzzleManager(this.puzzleContext);
    this.puzzles
      .register(
        new HarmonicStringPuzzle({
          id: 'level-1-first-manuscript',
          title: 'Level 1 · The First Manuscript',
          hint: 'Tutorial: Drag the bridge to the glowing 1:2 node, then press Space to pluck',
          completionText: 'The First Manuscript resonates! You have mastered the Octave (1:2).',
          tolerance: 0.04,
          timeLimit: 90,
          tutorial: true,
          stringDefs: [
            { name: 'Tenor', baseFreq: 220.0, bridgeRatio: 0.3, targetRatio: 0.5, targetLabel: '1:2' },
          ],
        })
      )
      .register(
        new HarmonicStringPuzzle({
          id: 'ratio-fifth',
          title: 'II. The Perfect Fifth',
          hint: 'Align both bridges to 1:2 and 2:3 (W/S to switch strings), then pluck with Space',
          completionText: 'The octave and fifth sing in unison.',
          tolerance: 0.025,
          timeLimit: 75,
          stringDefs: [
            { name: 'Bass', baseFreq: 164.81, bridgeRatio: 0.28, targetRatio: 0.5, targetLabel: '1:2' },
            { name: 'Tenor', baseFreq: 220.0, bridgeRatio: 0.82, targetRatio: 2 / 3, targetLabel: '2:3' },
          ],
        })
      )
      .register(
        new HarmonicStringPuzzle({
          id: 'ratio-triad',
          title: 'III. The Harmonic Triad',
          hint: 'Align all three bridges to 1:4, 1:3, and 3:4, then pluck to seal the chord',
          completionText: 'All three mathematical ratios ring in pure harmony.',
          tolerance: 0.02,
          timeLimit: 60,
          stringDefs: [
            { name: 'Bass', baseFreq: 164.81, bridgeRatio: 0.42, targetRatio: 0.25, targetLabel: '1:4' },
            { name: 'Tenor', baseFreq: 220.0, bridgeRatio: 0.62, targetRatio: 1 / 3, targetLabel: '1:3' },
            { name: 'Treble', baseFreq: 329.63, bridgeRatio: 0.55, targetRatio: 0.75, targetLabel: '3:4' },
          ],
        })
      )
      .register(new ChronoChimePuzzle())
      .register(new ConstellationBridgePuzzle())
      .register(new FinalManuscriptPuzzle());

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
      score: document.getElementById('hud-score'),
      time: document.getElementById('hud-time'),
      state: document.getElementById('hud-state'),
      fps: document.getElementById('hud-fps'),
      menu: document.getElementById('overlay-menu'),
      settings: document.getElementById('overlay-settings'),
      howto: document.getElementById('overlay-howto'),
      pause: document.getElementById('overlay-pause'),
      complete: document.getElementById('overlay-complete'),
      gameover: document.getElementById('overlay-gameover'),
      victory: document.getElementById('overlay-victory'),
      completeTitle: document.getElementById('complete-title'),
      completeSubtitle: document.getElementById('complete-subtitle'),
      completeStats: document.getElementById('complete-stats'),
      victoryStats: document.getElementById('victory-stats'),
      btnMute: document.getElementById('btn-mute'),
      settingAudio: document.getElementById('setting-audio'),
      settingVolume: document.getElementById('setting-volume'),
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
        this.dom.gameover,
        this.dom.victory,
      ];
      for (const el of all) {
        if (el) el.classList.toggle('visible', el === activeOverlay);
      }
    };
    this._updateOverlay = updateOverlay;

    this.states.onChange((next) => {
      if (this.dom.state) this.dom.state.textContent = next;
      // Smooth warm parchment transition fade on every state change
      this.transitionAlpha = 0.45;
      this.emitInkSpread(this.width / 2, this.height / 2, next === GameStates.GAME_OVER ? 'rgba(139, 30, 30, 0.25)' : 'rgba(226, 190, 120, 0.14)');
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
        if (this.dom.completeTitle) this.dom.completeTitle.textContent = puzzle?.title ?? 'Level Complete';
        if (this.dom.completeSubtitle) this.dom.completeSubtitle.textContent = puzzle?.completionText ?? '';
        if (this.dom.completeStats) {
          const timeLeft = Math.ceil(puzzle?.timeRemaining ?? 0);
          const mistakes = puzzle?.mistakes ?? 0;
          const score = Math.max(100, 1000 + timeLeft * 15 - mistakes * 75);
          this.runStats.totalScore += score;
          this.runStats.levelsCompleted += 1;
          this.runStats.totalMistakes += mistakes;
          this.dom.completeStats.textContent = `SCORE ${score}  ·  TOTAL ${this.runStats.totalScore}  ·  TIME ${timeLeft}s  ·  MISTAKES ${mistakes}`;
        }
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

    this.states.register(GameStates.GAME_OVER, {
      enter: () => {
        this.audio.playFailure?.();
        updateOverlay(this.dom.gameover);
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
      enter: () => {
        this.audio.playVictory?.();
        if (this.dom.victoryStats) {
          const total = this.puzzles.puzzles.length;
          this.dom.victoryStats.textContent = `TOTAL SCORE ${this.runStats.totalScore}  ·  STAGES ${this.runStats.levelsCompleted}/${total}  ·  MISTAKES ${this.runStats.totalMistakes}`;
        }
        updateOverlay(this.dom.victory);
      },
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
    this.puzzles.onPuzzleChange = (puzzle, index, total) => {
      if (this.dom.puzzleName) {
        this.dom.puzzleName.textContent = `Stage ${index + 1}/${total} · ${puzzle.title}`;
      }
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
    const startFreshRun = () => {
      this.audio.unlock();
      this.runStats = { totalScore: 0, levelsCompleted: 0, totalMistakes: 0 };
      this.puzzles.load(0);
      this.states.change(GameStates.PLAYING);
    };

    document.getElementById('btn-start')?.addEventListener('click', startFreshRun);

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

    document.getElementById('btn-retry')?.addEventListener('click', () => {
      this.puzzles.resetCurrent();
      this.states.change(GameStates.PLAYING);
    });

    document.getElementById('btn-gameover-menu')?.addEventListener('click', () => {
      this.states.change(GameStates.MENU);
    });

    document.getElementById('btn-restart-all')?.addEventListener('click', startFreshRun);

    document.getElementById('btn-victory-menu')?.addEventListener('click', () => {
      this.states.change(GameStates.MENU);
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

    this.dom.settingVolume?.addEventListener('input', (e) => {
      this.audio.setVolume(Number(e.target.value) / 100);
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

  emitInkSpread(x, y, color = 'rgba(28, 16, 12, 0.35)') {
    this.inkSpreads.push({ x, y, r: 12, maxR: 320, alpha: 0.55, color });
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
    for (let i = this.inkSpreads.length - 1; i >= 0; i--) {
      const s = this.inkSpreads[i];
      s.r += 180 * dt;
      s.alpha = Math.max(0, 0.55 * (1 - s.r / s.maxR));
      if (s.r >= s.maxR) {
        this.inkSpreads.splice(i, 1);
      }
    }
    if (this.transitionAlpha > 0) {
      this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 1.4);
    }
  }

  _renderPulses(ctx) {
    ctx.save();
    for (const s of this.inkSpreads) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = s.alpha;
      ctx.fill();
    }
    for (const p of this.pulses) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    if (this.transitionAlpha > 0.01) {
      ctx.globalAlpha = this.transitionAlpha;
      ctx.fillStyle = '#2b1e12';
      ctx.fillRect(0, 0, this.width, this.height);
    }
    ctx.restore();
  }

  _renderBackground(ctx) {
    this.manuscript.render(ctx);
  }

  update(dt) {
    this.manuscript.update(dt);
    this.states.update(dt);
    this.input.endFrame();
  }

  render(alpha, fps) {
    this.states.render(this.ctx, alpha);
    if (this.dom.fps) this.dom.fps.textContent = `${fps} FPS`;
    if (this.dom.score) {
      this.dom.score.textContent = `SCORE ${this.runStats.totalScore}`;
    }
    if (this.dom.time) {
      const puzzle = this.puzzles.current;
      if (puzzle && typeof puzzle.timeRemaining === 'number') {
        this.dom.time.textContent = `TIME ${Math.ceil(puzzle.timeRemaining)}s`;
      } else {
        this.dom.time.textContent = 'TIME --';
      }
    }
  }

  start() {
    this.loop.start();
  }
}
