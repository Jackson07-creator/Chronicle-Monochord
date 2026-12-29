import { BasePuzzle } from './BasePuzzle.js';
import { CollisionSystem } from '../engine/CollisionSystem.js';
import { RatioSystem, HARMONIC_INTERVALS } from '../engine/RatioSystem.js';

/**
 * Puzzle I: The Central Monochord Instrument
 * Uses RatioSystem for exact left/right string division math, interval detection,
 * live frequency calculation, and accuracy-driven visual feedback.
 */
const RATIO_MARKERS = HARMONIC_INTERVALS;

export class HarmonicStringPuzzle extends BasePuzzle {
  /**
   * @param {object} [config]
   * @param {string} [config.id]
   * @param {string} [config.title]
   * @param {string} [config.hint]
   * @param {string} [config.completionText]
   * @param {number} [config.tolerance]
   * @param {Array<{name: string, baseFreq: number, bridgeRatio: number, targetRatio: number, targetLabel: string}>} [config.stringDefs]
   */
  constructor(config = {}) {
    super({
      id: config.id ?? 'first-string',
      title: config.title ?? 'I. The First String',
      hint: config.hint ?? 'Drag brass bridges to the target ratio nodes (or use A/D, ←/→), then pluck with Space',
      completionText: config.completionText ?? 'The monochord rings in pure harmonic proportion.',
    });
    this.tolerance = config.tolerance ?? 0.024;
    this.tutorial = config.tutorial ?? false;
    this.timeLimit = config.timeLimit ?? 75;
    this.stringDefs = config.stringDefs ?? [
      { name: 'Bass', baseFreq: 164.81, bridgeRatio: 0.2, targetRatio: 0.25, targetLabel: '1:4' },
      { name: 'Tenor', baseFreq: 220.0, bridgeRatio: 0.39, targetRatio: 0.5, targetLabel: '1:2' },
      { name: 'Treble', baseFreq: 329.63, bridgeRatio: 0.84, targetRatio: 0.75, targetLabel: '3/4' },
    ];
  }

  reset() {
    super.reset();
    const w = this.context?.width ?? 1280;
    const h = this.context?.height ?? 720;

    this.boardX = w * 0.12;
    this.boardW = w * 0.76;
    this.startX = w * 0.16;
    this.endX = w * 0.84;
    this.length = this.endX - this.startX;
    this.centerY = h * 0.49;

    this.rulerY = this.centerY + 132;
    this.boardTop = this.centerY - 122;
    this.boardH = 278;

    this.selectedString = 0;
    this.dragging = null;
    this.hoveredMarker = -1;
    this.hoveredPeg = null;

    // Progress & performance tracking
    this.timeRemaining = this.timeLimit;
    this.mistakes = 0;

    // Space strings evenly based on puzzle complexity (1, 2, or 3 strings)
    const count = this.stringDefs.length;
    const spacing = count === 1 ? 0 : count === 2 ? 78 : 58;
    const topY = this.centerY - ((count - 1) * spacing) / 2;

    this.strings = this.stringDefs.map((def, i) => ({
      name: def.name,
      y: topY + i * spacing,
      baseFreq: def.baseFreq,
      tension: 1.0,
      bridgeRatio: def.bridgeRatio,
      targetBridgeRatio: def.bridgeRatio,
      targetRatio: def.targetRatio,
      targetLabel: def.targetLabel,
      amplitude: 0,
      phase: 0,
      pegAngleL: 0,
      pegAngleR: 0,
      aligned: false,
    }));

    this._checkAlignment();
  }

  _ratioToX(ratio) {
    return this.startX + ratio * this.length;
  }

  _xToRatio(x) {
    return Math.max(0.08, Math.min(0.92, (x - this.startX) / this.length));
  }

  _getFrequency(s) {
    return RatioSystem.calculateFrequency(s.baseFreq, s.tension, s.bridgeRatio);
  }

  _checkAlignment() {
    for (const s of this.strings) {
      const check = RatioSystem.matchesTarget(s.bridgeRatio, s.targetRatio, this.tolerance);
      s.aligned = check.matched;
      s.accuracy = check.accuracy;
      s.division = RatioSystem.analyzeDivision(s.bridgeRatio, this.tolerance);
    }
    return this.strings.every((s) => s.aligned);
  }

  pluckString(index, strength = 28) {
    const s = this.strings[index];
    if (!s) return;
    this.selectedString = index;
    s.amplitude = Math.max(s.amplitude, strength);
    const freq = Math.min(880, Math.max(110, this._getFrequency(s)));
    this.context?.audio?.playPluck(freq, s.aligned ? 1.7 : 1.0, 0.14);
    this.context?.emitPulse?.(this._ratioToX(s.bridgeRatio), s.y, s.aligned ? '#67d5d8' : '#e2be78');

    if (this._checkAlignment() && !this.solved) {
      this.markSolved();
    } else if (!s.aligned && !this.solved) {
      // Plucking a misaligned string counts as a mistake
      this.mistakes++;
    }
  }

  pluckAll() {
    this.strings.forEach((_, i) => this.pluckString(i, 32));
  }

  onPointerDown(x, y) {
    // 1. Check measurement ruler markers (snap active string's bridge & pluck)
    for (let i = 0; i < RATIO_MARKERS.length; i++) {
      const m = RATIO_MARKERS[i];
      const mx = this._ratioToX(m.ratio);
      if (CollisionSystem.pointInCircle(x, y, mx, this.rulerY, 20)) {
        const s = this.strings[this.selectedString];
        s.targetBridgeRatio = m.ratio;
        s.bridgeRatio = m.ratio;
        this._checkAlignment();
        this.pluckString(this.selectedString, 30);
        return;
      }
    }

    // 2. Check movable brass bridges
    for (let i = 0; i < this.strings.length; i++) {
      const s = this.strings[i];
      const bx = this._ratioToX(s.bridgeRatio);
      if (CollisionSystem.pointInCircle(x, y, bx, s.y, 24)) {
        this.selectedString = i;
        this.dragging = { stringIndex: i, type: 'bridge' };
        return;
      }
    }

    // 3. Check interactive anchor points (left & right tuning pegs)
    for (let i = 0; i < this.strings.length; i++) {
      const s = this.strings[i];
      if (CollisionSystem.pointInCircle(x, y, this.startX, s.y, 18)) {
        s.tension = Math.max(0.85, Number((s.tension - 0.05).toFixed(2)));
        s.pegAngleL -= Math.PI / 4;
        this.pluckString(i, 22);
        return;
      }
      if (CollisionSystem.pointInCircle(x, y, this.endX, s.y, 18)) {
        s.tension = Math.min(1.25, Number((s.tension + 0.05).toFixed(2)));
        s.pegAngleR += Math.PI / 4;
        this.pluckString(i, 22);
        return;
      }
    }

    // 4. Clicking directly on a string plucks it
    for (let i = 0; i < this.strings.length; i++) {
      const s = this.strings[i];
      const dist = CollisionSystem.pointToSegmentDistance(x, y, this.startX, s.y, this.endX, s.y);
      if (dist < 18) {
        this.pluckString(i, 32);
        return;
      }
    }
  }

  onPointerMove(x, y) {
    // Update hover state for ruler markers
    this.hoveredMarker = RATIO_MARKERS.findIndex((m) =>
      CollisionSystem.pointInCircle(x, y, this._ratioToX(m.ratio), this.rulerY, 20)
    );

    // Update hover state for pegs
    this.hoveredPeg = null;
    for (let i = 0; i < this.strings.length; i++) {
      const s = this.strings[i];
      if (CollisionSystem.pointInCircle(x, y, this.startX, s.y, 18)) {
        this.hoveredPeg = { index: i, side: 'L' };
      } else if (CollisionSystem.pointInCircle(x, y, this.endX, s.y, 18)) {
        this.hoveredPeg = { index: i, side: 'R' };
      }
    }

    // Dragging a bridge with collision boundaries and magnetic snapping
    if (this.dragging?.type === 'bridge') {
      const s = this.strings[this.dragging.stringIndex];
      let next = this._xToRatio(x);
      // Soft magnetic snap to target node
      if (Math.abs(next - s.targetRatio) < 0.02) {
        next = s.targetRatio;
      } else {
        // Snap gently to nearby pure harmonic ruler ratios
        for (const m of RATIO_MARKERS) {
          if (Math.abs(next - m.ratio) < 0.012) {
            next = m.ratio;
            break;
          }
        }
      }
      s.targetBridgeRatio = Math.max(0.08, Math.min(0.92, next));
      return;
    }

    // Sweeping the mouse across any string plucks it
    const ptr = this.context?.input?.pointer;
    if (ptr) {
      for (let i = 0; i < this.strings.length; i++) {
        const s = this.strings[i];
        if (
          CollisionSystem.segmentsIntersect(ptr.prevX, ptr.prevY, x, y, this.startX, s.y, this.endX, s.y)
        ) {
          this.pluckString(i, 28);
        }
      }
    }
  }

  onPointerUp() {
    this.dragging = null;
  }

  onKeyDown(code) {
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.selectedString = (this.selectedString + this.strings.length - 1) % this.strings.length;
      return;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      this.selectedString = (this.selectedString + 1) % this.strings.length;
      return;
    }
    if (code === 'Digit1') this.pluckString(0, 32);
    if (code === 'Digit2') this.pluckString(1, 32);
    if (code === 'Digit3') this.pluckString(2, 32);
    if (code === 'Space') this.pluckAll();
  }

  update(dt) {
    // Countdown timer while puzzle is active
    if (!this.solved) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.context?.onGameOver?.(this);
        return;
      }
    }

    // Keyboard sliding for the selected bridge (A/D or Left/Right; Shift for fine tuning)
    const input = this.context?.input;
    const active = this.strings[this.selectedString];
    if (input && active && !this.dragging) {
      const moveLeft = input.isKeyDown('ArrowLeft') || input.isKeyDown('KeyA');
      const moveRight = input.isKeyDown('ArrowRight') || input.isKeyDown('KeyD');
      if (moveLeft || moveRight) {
        const fine = input.isKeyDown('ShiftLeft') || input.isKeyDown('ShiftRight');
        const speed = fine ? 0.14 : 0.42;
        const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
        active.targetBridgeRatio = Math.max(0.08, Math.min(0.92, active.targetBridgeRatio + dir * speed * dt));
        // Gentle snap when very close to target ratio while moving slowly
        if (Math.abs(active.targetBridgeRatio - active.targetRatio) < (fine ? 0.008 : 0.004)) {
          active.targetBridgeRatio = active.targetRatio;
        }
      }
    }

    // Smoothly interpolate bridge positions & decay string vibration using live frequency
    const smooth = 1 - Math.exp(-16 * dt);
    for (const s of this.strings) {
      s.bridgeRatio += (s.targetBridgeRatio - s.bridgeRatio) * smooth;
      s.bridgeRatio = Math.max(0.08, Math.min(0.92, s.bridgeRatio));

      if (s.amplitude > 0.1) {
        const leftFreq = this._getFrequency(s);
        // Scale angular speed by real frequency ratio so shorter divisions vibrate visibly faster
        const speedScale = Math.max(0.55, Math.min(2.6, leftFreq / 220));
        s.phase += dt * 28 * speedScale;
        s.amplitude *= Math.pow(0.18, dt);
      } else {
        s.amplitude = 0;
      }
    }

    this._checkAlignment();
  }

  render(ctx) {
    const w = this.context.width;
    const h = this.context.height;
    const allAligned = this.strings.every((s) => s.aligned);
    const active = this.strings[this.selectedString];

    ctx.save();

    // 1. Soundboard body
    const boardGrad = ctx.createLinearGradient(0, this.boardTop, 0, this.boardTop + this.boardH);
    boardGrad.addColorStop(0, '#2c2014');
    boardGrad.addColorStop(0.5, '#1e160d');
    boardGrad.addColorStop(1, '#161009');
    ctx.fillStyle = boardGrad;
    ctx.strokeStyle = allAligned ? '#67d5d8' : 'rgba(218, 178, 92, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(this.boardX, this.boardTop, this.boardW, this.boardH, 16);
    ctx.fill();
    ctx.stroke();

    // Inner brass trim
    ctx.strokeStyle = 'rgba(218, 178, 92, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(this.boardX + 10, this.boardTop + 10, this.boardW - 20, this.boardH - 20, 10);
    ctx.stroke();

    // Ornate central resonator rosette
    const rcx = w / 2;
    const rcy = this.centerY;
    ctx.beginPath();
    ctx.arc(rcx, rcy, 88, 0, Math.PI * 2);
    ctx.fillStyle = allAligned ? 'rgba(103, 213, 216, 0.08)' : 'rgba(8, 6, 4, 0.65)';
    ctx.fill();
    ctx.strokeStyle = allAligned ? 'rgba(103, 213, 216, 0.55)' : 'rgba(218, 178, 92, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(rcx, rcy, 62, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(218, 178, 92, 0.18)';
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Strings, target nodes, tuning pegs & movable bridges
    this.strings.forEach((s, i) => {
      const isSelected = i === this.selectedString;
      const targetX = this._ratioToX(s.targetRatio);
      const bridgeX = this._ratioToX(s.bridgeRatio);

      // Target harmonic node ring & clear target ratio label
      ctx.beginPath();
      ctx.arc(targetX, s.y, 24, 0, Math.PI * 2);
      ctx.strokeStyle = s.aligned ? '#67d5d8' : 'rgba(103, 213, 216, 0.55)';
      ctx.lineWidth = s.aligned ? 2.5 : 1.5;
      ctx.setLineDash(s.aligned ? [] : [4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = s.aligned ? '#67d5d8' : '#e2be78';
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`TARGET ${s.targetLabel}`, targetX, s.y - 28);

      // Right-side alignment feedback badge (✓ / ✕)
      ctx.fillStyle = s.aligned ? '#67d5d8' : '#e08a7a';
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.aligned ? '✓' : '✕', this.endX + 24, s.y);

      // String label on the left margin
      ctx.fillStyle = isSelected ? '#f7dfa6' : '#9b9588';
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i + 1}`, this.startX - 28, s.y);

      // Vibrating string split at bridgeX into two mathematically related standing-wave segments
      const leftLen = Math.max(0.08, s.bridgeRatio);
      const rightLen = Math.max(0.08, 1 - s.bridgeRatio);
      // Complementary frequency ratio: right segment vibrates relative to leftLength / rightLength
      const rightFreqRatio = leftLen / rightLen;
      const leftHarmonic = Math.max(1, Math.min(4, Math.round(0.5 / leftLen)));
      const rightHarmonic = Math.max(1, Math.min(4, Math.round(0.5 / rightLen)));
      const leftAmp = s.amplitude;
      const rightAmp = s.amplitude * Math.min(1, rightFreqRatio * 0.75 + 0.25);

      const drawSegment = (x0, x1, phase, amp, harmonic, alpha, width) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        const segs = 32;
        for (let k = 0; k <= segs; k++) {
          const u = k / segs;
          const sx = x0 + u * (x1 - x0);
          const env = Math.sin(u * Math.PI);
          const wave = Math.sin(u * Math.PI * harmonic) * Math.sin(phase) * amp * env;
          const sy = s.y + wave;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = s.aligned ? '#67d5d8' : isSelected ? '#f7dfa6' : '#c9a157';
        ctx.lineWidth = width;
        ctx.shadowColor = s.aligned ? '#67d5d8' : '#e2be78';
        ctx.shadowBlur = amp > 1 ? 14 : 4;
        ctx.stroke();
        ctx.restore();
      };

      // Left (active) segment
      drawSegment(this.startX, bridgeX, s.phase, leftAmp, leftHarmonic, 1.0, isSelected ? 3.2 : 2.3);
      // Right (complementary) segment vibrating at its inverse-length frequency ratio
      drawSegment(bridgeX, this.endX, s.phase * rightFreqRatio, rightAmp, rightHarmonic, 0.68, isSelected ? 2.4 : 1.8);

      // Interactive tuning pegs (anchor points)
      this._drawPeg(ctx, this.startX, s.y, s.pegAngleL, this.hoveredPeg?.index === i && this.hoveredPeg?.side === 'L');
      this._drawPeg(ctx, this.endX, s.y, s.pegAngleR, this.hoveredPeg?.index === i && this.hoveredPeg?.side === 'R');

      // Movable brass bridge with accuracy-based visual feedback
      const isDragging = this.dragging?.stringIndex === i;
      const accColor = RatioSystem.getAccuracyColor(s.accuracy ?? 0, s.aligned);
      ctx.beginPath();
      ctx.arc(bridgeX, s.y, 16, 0, Math.PI * 2);
      ctx.fillStyle = isDragging ? '#f7dfa6' : s.aligned ? '#0f2b30' : '#241a10';
      ctx.fill();
      ctx.strokeStyle = isDragging ? '#ffffff' : accColor;
      ctx.lineWidth = isSelected ? 3 : 2.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(bridgeX, s.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = accColor;
      ctx.fill();

      // String division readout (L : R percentages & matched ratio) below active or aligned strings
      if (s.division && (isSelected || s.aligned)) {
        const divText = s.aligned
          ? `${s.division.nearest.label} (${s.division.nearest.partRatio})`
          : `${s.division.leftPct}% | ${s.division.rightPct}%`;
        ctx.fillStyle = s.aligned ? '#67d5d8' : 'rgba(226, 190, 120, 0.78)';
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(divText, bridgeX, s.y + 20);
      }
    });

    // 3. Interactive Measurement Ruler
    ctx.strokeStyle = 'rgba(218, 178, 92, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.startX, this.rulerY);
    ctx.lineTo(this.endX, this.rulerY);
    ctx.stroke();

    // Minor graduation ticks
    ctx.strokeStyle = 'rgba(218, 178, 92, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 24; i++) {
      const tx = this.startX + (i / 24) * this.length;
      const tickH = i % 6 === 0 ? 12 : i % 3 === 0 ? 8 : 5;
      ctx.beginPath();
      ctx.moveTo(tx, this.rulerY - tickH);
      ctx.lineTo(tx, this.rulerY + tickH);
      ctx.stroke();
    }

    // Clickable ratio markers along the ruler
    RATIO_MARKERS.forEach((m, i) => {
      const mx = this._ratioToX(m.ratio);
      const hovered = i === this.hoveredMarker;
      ctx.beginPath();
      ctx.arc(mx, this.rulerY, hovered ? 11 : 7, 0, Math.PI * 2);
      ctx.fillStyle = hovered ? '#67d5d8' : '#1b140d';
      ctx.fill();
      ctx.strokeStyle = hovered ? '#ffffff' : '#e2be78';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = hovered ? '#67d5d8' : '#d8c398';
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(m.label, mx, this.rulerY + 14);
    });

    // 4. Live mathematical ratio & measurement readout badge
    const freq = this._getFrequency(active).toFixed(1);
    const div = active.division ?? RatioSystem.analyzeDivision(active.bridgeRatio);
    const intervalText = div.isExact ? div.nearest.name : `Nearest: ${div.nearest.label}`;
    ctx.fillStyle = 'rgba(20, 15, 10, 0.88)';
    ctx.strokeStyle = active.aligned ? '#67d5d8' : 'rgba(218, 178, 92, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(w / 2 - 270, this.boardTop - 42, 540, 28, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = allAligned ? '#67d5d8' : active.aligned ? '#67d5d8' : '#f7dfa6';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `String ${this.selectedString + 1} · ${div.leftPct}% : ${div.rightPct}% · ${intervalText} · ${freq} Hz`,
      w / 2,
      this.boardTop - 28
    );

    // Compact tracking strip: Successful alignments, Remaining time, and Mistakes
    const alignedCount = this.strings.filter((s) => s.aligned).length;
    ctx.fillStyle = 'rgba(20, 15, 10, 0.82)';
    ctx.strokeStyle = 'rgba(218, 178, 92, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(w / 2 - 220, this.rulerY + 34, 440, 26, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillStyle = this.timeRemaining <= 15 ? '#e06c75' : '#f7dfa6';
    ctx.fillText(
      `ALIGNED ${alignedCount}/${this.strings.length}   ·   TIME ${Math.ceil(this.timeRemaining)}s   ·   MISTAKES ${this.mistakes}`,
      w / 2,
      this.rulerY + 47
    );

    // Status caption / Guided Tutorial Banner
    const tutorialMsg = !allAligned
      ? 'Step 1 of 2 · Drag the brass bridge onto the glowing 1:2 node (or press A / D, ← / →).'
      : 'Step 2 of 2 · Perfect! Sweep across the string or press Space to pluck the Octave.';

    ctx.fillStyle = allAligned ? '#67d5d8' : '#f7dfa6';
    ctx.font = this.tutorial ? '600 14px "Segoe UI", sans-serif' : '14px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      this.tutorial
        ? tutorialMsg
        : allAligned
          ? 'All three strings resonate! Press Space or sweep across to complete.'
          : 'Drag each bridge to its cyan node, click pegs to tune tension, or click ruler ratios.',
      w / 2,
      h - 56
    );

    ctx.restore();
  }

  _drawPeg(ctx, x, y, angle, hovered) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.arc(0, 0, hovered ? 12 : 10, 0, Math.PI * 2);
    ctx.fillStyle = hovered ? '#f7dfa6' : '#b88732';
    ctx.fill();
    ctx.strokeStyle = hovered ? '#ffffff' : '#fce9b8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Slot notch to make rotation visible
    ctx.strokeStyle = '#24180b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.stroke();
    ctx.restore();
  }
}
