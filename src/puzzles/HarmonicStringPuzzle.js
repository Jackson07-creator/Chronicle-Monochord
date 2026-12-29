import { BasePuzzle } from './BasePuzzle.js';
import { CollisionSystem } from '../engine/CollisionSystem.js';

/**
 * Puzzle I: The First String
 * Drag movable resonance bridges along the monochord string to match the glowing
 * harmonic ratio nodes, then pluck the string (mouse sweep across it or press Space).
 */
export class HarmonicStringPuzzle extends BasePuzzle {
  constructor() {
    super({
      id: 'first-string',
      title: 'I. The First String',
      hint: 'Drag the brass bridges to the cyan nodes, then sweep across the string or press Space to pluck',
      completionText: 'The monochord rings in pure harmonic proportion.',
    });
  }

  reset() {
    super.reset();
    const w = this.context?.width ?? 1280;
    const h = this.context?.height ?? 720;

    this.stringY = h * 0.52;
    this.startX = w * 0.14;
    this.endX = w * 0.86;
    this.length = this.endX - this.startX;

    // Harmonic vibration state
    this.amplitude = 0;
    this.phase = 0;
    this.draggingIndex = -1;
    this.resonated = false;

    // Target ratio positions along the string (1/3, 1/2, 2/3)
    this.targets = [
      { ratio: 0.25, label: '4:3', aligned: false },
      { ratio: 0.5, label: '2:1', aligned: false },
      { ratio: 0.75, label: '3:2', aligned: false },
    ];

    // Movable bridges
    this.bridges = [
      { ratio: 0.15, r: 22 },
      { ratio: 0.41, r: 22 },
      { ratio: 0.84, r: 22 },
    ];

    this._checkAlignment();
  }

  _ratioToX(ratio) {
    return this.startX + ratio * this.length;
  }

  _xToRatio(x) {
    return Math.max(0.05, Math.min(0.95, (x - this.startX) / this.length));
  }

  _checkAlignment() {
    const tol = 0.025;
    for (const target of this.targets) {
      target.aligned = this.bridges.some((b) => Math.abs(b.ratio - target.ratio) <= tol);
    }
    return this.targets.every((t) => t.aligned);
  }

  pluck(strength = 36) {
    this.amplitude = Math.max(this.amplitude, strength);
    const allAligned = this._checkAlignment();
    const freq = allAligned ? 330 : 196 + Math.random() * 40;
    this.context?.audio?.playPluck(freq, allAligned ? 1.8 : 0.9);
    this.context?.emitPulse?.(this.startX + this.length / 2, this.stringY, allAligned ? '#67d5d8' : '#e2be78');

    if (allAligned && !this.solved) {
      this.resonated = true;
      this.markSolved();
    }
  }

  onPointerDown(x, y) {
    for (let i = 0; i < this.bridges.length; i++) {
      const bx = this._ratioToX(this.bridges[i].ratio);
      if (CollisionSystem.pointInCircle(x, y, bx, this.stringY, this.bridges[i].r + 8)) {
        this.draggingIndex = i;
        return;
      }
    }
    // Clicking near the string plucks it
    const dist = CollisionSystem.pointToSegmentDistance(
      x,
      y,
      this.startX,
      this.stringY,
      this.endX,
      this.stringY
    );
    if (dist < 28) {
      this.pluck(38);
    }
  }

  onPointerMove(x, y, _dx, _dy) {
    if (this.draggingIndex >= 0) {
      const b = this.bridges[this.draggingIndex];
      b.ratio = this._xToRatio(x);
      // Soft snap when very close to a target
      for (const t of this.targets) {
        if (Math.abs(b.ratio - t.ratio) < 0.015) {
          b.ratio = t.ratio;
        }
      }
      this._checkAlignment();
      return;
    }

    // Check if mouse sweep crossed the string to pluck it
    const ptr = this.context?.input?.pointer;
    if (
      ptr &&
      CollisionSystem.segmentsIntersect(
        ptr.prevX,
        ptr.prevY,
        x,
        y,
        this.startX,
        this.stringY,
        this.endX,
        this.stringY
      )
    ) {
      this.pluck(34);
    }
  }

  onPointerUp() {
    this.draggingIndex = -1;
  }

  onKeyDown(code) {
    if (code === 'Space') {
      this.pluck(40);
    }
  }

  update(dt) {
    if (this.amplitude > 0.1) {
      this.phase += dt * 36;
      this.amplitude *= Math.pow(0.18, dt);
    } else {
      this.amplitude = 0;
    }
  }

  render(ctx) {
    const w = this.context.width;
    const h = this.context.height;
    const allAligned = this.targets.every((t) => t.aligned);

    // Subtle acoustic soundboard behind the string
    ctx.save();
    ctx.fillStyle = 'rgba(20, 26, 38, 0.85)';
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(this.startX - 44, this.stringY - 120, this.length + 88, 240, 18);
    ctx.fill();
    ctx.stroke();

    // Resonator soundhole
    ctx.beginPath();
    ctx.arc(w / 2, this.stringY, 72, 0, Math.PI * 2);
    ctx.fillStyle = allAligned ? 'rgba(103, 213, 216, 0.08)' : 'rgba(8, 10, 15, 0.65)';
    ctx.fill();
    ctx.strokeStyle = allAligned ? 'rgba(103, 213, 216, 0.6)' : 'rgba(212, 175, 106, 0.25)';
    ctx.stroke();

    // Measurement ticks along bottom edge
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 16; i++) {
      const tx = this.startX + (i / 16) * this.length;
      const tickH = i % 4 === 0 ? 16 : 8;
      ctx.beginPath();
      ctx.moveTo(tx, this.stringY + 120);
      ctx.lineTo(tx, this.stringY + 120 - tickH);
      ctx.stroke();
    }

    // Target harmonic nodes
    for (const t of this.targets) {
      const tx = this._ratioToX(t.ratio);
      ctx.beginPath();
      ctx.arc(tx, this.stringY, 34, 0, Math.PI * 2);
      ctx.strokeStyle = t.aligned ? '#67d5d8' : 'rgba(103, 213, 216, 0.45)';
      ctx.lineWidth = t.aligned ? 2.5 : 1.5;
      ctx.setLineDash(t.aligned ? [] : [5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = t.aligned ? '#67d5d8' : '#9b9588';
      ctx.font = '600 13px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(t.label, tx, this.stringY - 46);
    }

    // Vibrating string
    ctx.beginPath();
    const segments = 64;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const sx = this.startX + u * this.length;
      const envelope = Math.sin(u * Math.PI);
      const wave = Math.sin(u * Math.PI * 3 + this.phase) * this.amplitude * envelope;
      const sy = this.stringY + wave;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = allAligned ? '#67d5d8' : '#e2be78';
    ctx.lineWidth = 3;
    ctx.shadowColor = allAligned ? '#67d5d8' : '#e2be78';
    ctx.shadowBlur = this.amplitude > 1 ? 16 : 6;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Tuning pegs (endpoints)
    for (const px of [this.startX, this.endX]) {
      ctx.beginPath();
      ctx.arc(px, this.stringY, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#c9a157';
      ctx.fill();
      ctx.strokeStyle = '#f7dfa6';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Movable bridges
    this.bridges.forEach((b, i) => {
      const bx = this._ratioToX(b.ratio);
      const isDragging = i === this.draggingIndex;
      ctx.beginPath();
      ctx.arc(bx, this.stringY, b.r, 0, Math.PI * 2);
      ctx.fillStyle = isDragging ? '#f7dfa6' : '#1b2230';
      ctx.fill();
      ctx.strokeStyle = isDragging ? '#ffffff' : '#e2be78';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(bx, this.stringY, 5, 0, Math.PI * 2);
      ctx.fillStyle = isDragging ? '#1b2230' : '#e2be78';
      ctx.fill();
    });

    // Status caption
    ctx.fillStyle = allAligned ? '#67d5d8' : '#9b9588';
    ctx.font = '15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      allAligned
        ? 'All bridges aligned! Pluck the string (click/sweep or press Space).'
        : 'Drag each brass bridge onto a glowing ratio node.',
      w / 2,
      h - 76
    );
    ctx.restore();
  }
}
