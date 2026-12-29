import { BasePuzzle } from './BasePuzzle.js';
import { CollisionSystem } from '../engine/CollisionSystem.js';
import { RatioSystem } from '../engine/RatioSystem.js';

/**
 * Final Level: The Grand Codex (Advanced Final Manuscript)
 * Features multiple angled monochord string assemblies inscribed in sacred geometry,
 * complex rotating astrolabe borders, and animated marginalia ink flourishes.
 */
export class FinalManuscriptPuzzle extends BasePuzzle {
  constructor() {
    super({
      id: 'final-manuscript',
      title: 'Final · The Grand Codex',
      hint: 'Drag all three bridges along their sacred axes to the cyan target nodes, then press Space to resonate',
      completionText: 'The Grand Codex is unsealed! All three harmonic assemblies sing as one.',
    });
  }

  reset() {
    super.reset();
    const w = this.context?.width ?? 1280;
    const h = this.context?.height ?? 720;
    this.cx = w / 2;
    this.cy = h / 2 + 8;
    this.time = 0;
    this.timeRemaining = 85;
    this.mistakes = 0;
    this.draggingIndex = -1;
    this.hitCooldown = 0;
    this.context?.gravity?.reset();

    // Three angled monochord string assemblies requiring simultaneous alignment
    const span = 210;
    this.assemblies = [
      this._makeAssembly('Solar', -Math.PI / 2, span, 0.3, 0.5, '1:2', 220, '#e2be78'),
      this._makeAssembly('Lunar', Math.PI / 6, span, 0.42, 2 / 3, '2:3', 277.18, '#67d5d8'),
      this._makeAssembly('Astral', (5 * Math.PI) / 6, span, 0.56, 0.75, '3:4', 329.63, '#f7dfa6'),
    ];

    // Moving, cycling ink hazards orbiting around the sacred geometry
    this.inkHazards = [
      { orbitR: 155, speed: 0.75, cycleSpeed: 1.2, phase: 0, r: 24, x: 0, y: 0, alpha: 0, active: false },
      { orbitR: 205, speed: -0.58, cycleSpeed: 1.0, phase: 2.1, r: 26, x: 0, y: 0, alpha: 0, active: false },
      { orbitR: 120, speed: 0.92, cycleSpeed: 1.4, phase: 4.2, r: 22, x: 0, y: 0, alpha: 0, active: false },
    ];
    this._checkAlignment();
  }

  _makeAssembly(name, angle, halfLen, bridgeRatio, targetRatio, targetLabel, baseFreq, color) {
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    return {
      name,
      angle,
      ux,
      uy,
      x1: this.cx - ux * halfLen,
      y1: this.cy - uy * halfLen,
      x2: this.cx + ux * halfLen,
      y2: this.cy + uy * halfLen,
      length: halfLen * 2,
      bridgeRatio,
      targetBridgeRatio: bridgeRatio,
      targetRatio,
      targetLabel,
      baseFreq,
      color,
      amplitude: 0,
      phase: 0,
      aligned: false,
    };
  }

  _pointOnAssembly(a, ratio) {
    return {
      x: a.x1 + (a.x2 - a.x1) * ratio,
      y: a.y1 + (a.y2 - a.y1) * ratio,
    };
  }

  _projectRatio(a, px, py) {
    const t = ((px - a.x1) * a.ux + (py - a.y1) * a.uy) / a.length;
    return Math.max(0.12, Math.min(0.88, t));
  }

  _checkAlignment() {
    for (const a of this.assemblies) {
      a.aligned = RatioSystem.matchesTarget(a.bridgeRatio, a.targetRatio, 0.025).matched;
    }
    return this.assemblies.every((a) => a.aligned);
  }

  pluckAll() {
    this.context?.gravity?.recordAction();
    this.assemblies.forEach((a) => {
      a.amplitude = 20;
      const freq = RatioSystem.calculateFrequency(a.baseFreq, 1.0, a.bridgeRatio);
      this.context?.audio?.playPluck(Math.min(880, Math.max(120, freq)), 1.4, 0.09);
    });
    this.context?.emitPulse?.(this.cx, this.cy, this._checkAlignment() ? '#67d5d8' : '#e2be78');
    if (this._checkAlignment() && !this.solved) {
      this.markSolved();
    } else if (!this.solved) {
      this.mistakes++;
    }
  }

  onPointerDown(x, y) {
    for (let i = 0; i < this.assemblies.length; i++) {
      const a = this.assemblies[i];
      const pos = this._pointOnAssembly(a, a.bridgeRatio);
      if (CollisionSystem.pointInCircle(x, y, pos.x, pos.y, 24)) {
        this.draggingIndex = i;
        return;
      }
    }
    if (Math.hypot(x - this.cx, y - this.cy) < 220) {
      this.pluckAll();
    }
  }

  onPointerMove(x, y) {
    if (this.draggingIndex < 0) return;
    const a = this.assemblies[this.draggingIndex];
    let next = this._projectRatio(a, x, y);
    if (Math.abs(next - a.targetRatio) < 0.025) {
      next = a.targetRatio;
    }
    a.targetBridgeRatio = next;
  }

  onPointerUp() {
    if (this.draggingIndex >= 0) {
      this.context?.gravity?.recordAction();
    }
    this.draggingIndex = -1;
  }

  onKeyDown(code) {
    if (code === 'Space') this.pluckAll();
  }

  update(dt) {
    this.time += dt;
    if (!this.solved) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.context?.onGameOver?.(this);
        return;
      }
    }

    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);

    // Update orbiting ink hazards; colliding while dragging incurs a time & mistake penalty
    const ptr = this.context?.input?.pointer;
    for (const hzd of this.inkHazards) {
      const ang = this.time * hzd.speed + hzd.phase;
      hzd.x = this.cx + Math.cos(ang) * hzd.orbitR;
      hzd.y = this.cy + Math.sin(ang) * hzd.orbitR;
      const wave = (Math.sin(this.time * hzd.cycleSpeed + hzd.phase) + 1) / 2;
      hzd.alpha = wave;
      hzd.active = wave > 0.55;

      if (
        hzd.active &&
        this.draggingIndex >= 0 &&
        this.hitCooldown <= 0 &&
        ptr &&
        CollisionSystem.pointInCircle(ptr.x, ptr.y, hzd.x, hzd.y, hzd.r + 10)
      ) {
        this.timeRemaining = Math.max(0, this.timeRemaining - 5);
        this.mistakes++;
        this.hitCooldown = 1.0;
        this.draggingIndex = -1;
        this.context?.audio?.playPluck(115, 0.5, 0.14);
        this.context?.emitPulse?.(hzd.x, hzd.y, '#e06c75');
      }
    }

    // Apply subtle gravity drift along each axis to unaligned bridges
    const grav = this.context?.gravity?.direction ?? { x: 0, y: 1 };
    const smooth = 1 - Math.exp(-15 * dt);
    this.assemblies.forEach((a, i) => {
      if (!a.aligned && this.draggingIndex !== i) {
        const proj = a.ux * grav.x + a.uy * grav.y;
        a.targetBridgeRatio = Math.max(0.12, Math.min(0.88, a.targetBridgeRatio + proj * 0.045 * dt));
      }
      a.bridgeRatio += (a.targetBridgeRatio - a.bridgeRatio) * smooth;
      if (a.amplitude > 0.1) {
        a.phase += dt * 32;
        a.amplitude *= Math.pow(0.18, dt);
      } else {
        a.amplitude = 0;
      }
    });
    this._checkAlignment();
  }

  render(ctx) {
    const w = this.context.width;
    const h = this.context.height;
    const allAligned = this.assemblies.every((a) => a.aligned);

    ctx.save();

    // 1. Animated marginalia ink tendrils along left & right manuscript borders
    for (const side of [-1, 1]) {
      const baseX = side < 0 ? 110 : w - 110;
      ctx.strokeStyle = 'rgba(182, 72, 62, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let y = 90; y <= h - 90; y += 16) {
        const wave = Math.sin(y * 0.022 + this.time * 1.6 * side) * 22;
        const px = baseX + wave;
        if (y === 90) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();

      // Pulsing marginalia glyphs
      for (let i = 0; i < 4; i++) {
        const gy = 160 + i * 130;
        const gx = baseX + Math.sin(gy * 0.022 + this.time * 1.6 * side) * 22;
        ctx.fillStyle = `rgba(226, 190, 120, ${(0.35 + 0.35 * Math.sin(this.time * 2 + i)).toFixed(2)})`;
        ctx.font = '14px "Palatino Linotype", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(i % 2 === 0 ? '✦' : '◈', gx, gy);
      }
    }

    // 2. Complex sacred geometry rings & rotating hexagram
    ctx.strokeStyle = allAligned ? 'rgba(103, 213, 216, 0.55)' : 'rgba(218, 178, 92, 0.28)';
    ctx.lineWidth = 1.6;
    for (const r of [240, 215, 165, 92]) {
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.rotate(this.time * 0.08);
    ctx.strokeStyle = 'rgba(218, 178, 92, 0.16)';
    for (let t = 0; t < 2; t++) {
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2 + t * Math.PI;
        const px = Math.cos(ang) * 215;
        const py = Math.sin(ang) * 215;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();

    // 3. Draw the three angled monochord string assemblies
    for (const a of this.assemblies) {
      const target = this._pointOnAssembly(a, a.targetRatio);
      const bridge = this._pointOnAssembly(a, a.bridgeRatio);
      const nx = -a.uy;
      const ny = a.ux;

      // Target node
      ctx.beginPath();
      ctx.arc(target.x, target.y, 18, 0, Math.PI * 2);
      ctx.strokeStyle = a.aligned ? '#67d5d8' : 'rgba(103, 213, 216, 0.5)';
      ctx.lineWidth = a.aligned ? 2.5 : 1.5;
      ctx.setLineDash(a.aligned ? [] : [4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Vibrating string line
      ctx.beginPath();
      const segs = 36;
      for (let k = 0; k <= segs; k++) {
        const u = k / segs;
        const base = this._pointOnAssembly(a, u);
        const env = Math.sin(u * Math.PI);
        const disp = Math.sin(u * Math.PI * 3 + a.phase) * a.amplitude * env;
        const sx = base.x + nx * disp;
        const sy = base.y + ny * disp;
        if (k === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = a.aligned ? '#67d5d8' : a.color;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Anchor pegs
      for (const [px, py] of [[a.x1, a.y1], [a.x2, a.y2]]) {
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#c9a157';
        ctx.fill();
      }

      // Movable bridge
      ctx.beginPath();
      ctx.arc(bridge.x, bridge.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = a.aligned ? '#0f2b30' : '#241a10';
      ctx.fill();
      ctx.strokeStyle = a.aligned ? '#67d5d8' : a.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = a.aligned ? '#67d5d8' : '#f7dfa6';
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.aligned ? '✓' : a.targetLabel, bridge.x, bridge.y);
    }

    // Orbiting marginal ink hazards
    for (const hzd of this.inkHazards) {
      ctx.save();
      ctx.globalAlpha = 0.18 + hzd.alpha * 0.82;
      ctx.beginPath();
      ctx.arc(hzd.x, hzd.y, hzd.r, 0, Math.PI * 2);
      ctx.fillStyle = hzd.active ? 'rgba(28, 12, 16, 0.92)' : 'rgba(28, 22, 18, 0.45)';
      ctx.fill();
      ctx.strokeStyle = hzd.active ? '#e06c75' : 'rgba(155, 130, 110, 0.5)';
      ctx.lineWidth = hzd.active ? 2.5 : 1.5;
      if (!hzd.active) ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (hzd.active) {
        ctx.fillStyle = '#e06c75';
        ctx.font = '700 13px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✦', hzd.x, hzd.y);
      }
      ctx.restore();
    }

    // Gravity compass badge in top-right corner
    const gravity = this.context.gravity;
    if (gravity) {
      const dir = gravity.direction;
      ctx.fillStyle = 'rgba(20, 15, 10, 0.85)';
      ctx.strokeStyle = 'rgba(218, 178, 92, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(w - 210, 50, 160, 34, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f7dfa6';
      ctx.font = '600 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`GRAVITY ${dir.arrow} · ${gravity.progressInCycle}/5`, w - 130, 67);
    }

    // Center golden seal
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, 11, 0, Math.PI * 2);
    ctx.fillStyle = allAligned ? '#67d5d8' : '#e2be78';
    ctx.fill();

    // Compact status strip
    const alignedCount = this.assemblies.filter((a) => a.aligned).length;
    ctx.fillStyle = 'rgba(20, 15, 10, 0.85)';
    ctx.strokeStyle = 'rgba(218, 178, 92, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(w / 2 - 220, h - 72, 440, 28, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = this.timeRemaining <= 15 ? '#e06c75' : '#f7dfa6';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `ALIGNED ${alignedCount}/3   ·   TIME ${Math.ceil(this.timeRemaining)}s   ·   MISTAKES ${this.mistakes}`,
      w / 2,
      h - 58
    );

    ctx.restore();
  }
}
