import { BasePuzzle } from './BasePuzzle.js';
import { CollisionSystem } from '../engine/CollisionSystem.js';

/**
 * Puzzle III: The Tri-Chord Seal
 * Rotate/tune three harmonic dials by clicking or pressing 1/2/3 until all three
 * monochord arcs point to the golden seal at the top (0°).
 */
export class ConstellationBridgePuzzle extends BasePuzzle {
  constructor() {
    super({
      id: 'tri-chord-seal',
      title: 'III. The Tri-Chord Seal',
      hint: 'Click any ring (or press 1, 2, 3) to rotate all seals into alignment at 12 o’clock',
      completionText: 'All three chords lock into the astrolabe seal.',
    });
  }

  reset() {
    super.reset();
    const w = this.context?.width ?? 1280;
    const h = this.context?.height ?? 720;
    this.cx = w / 2;
    this.cy = h / 2 + 12;

    // Angles in steps of 45 degrees (0..7). Goal: all 0 (pointing up).
    this.rings = [
      { label: '1', radius: 190, step: 2, freq: 220, color: '#e2be78' },
      { label: '2', radius: 132, step: 5, freq: 277.18, color: '#67d5d8' },
      { label: '3', radius: 74, step: 6, freq: 329.63, color: '#f7dfa6' },
    ];
  }

  rotateRing(index) {
    if (this.solved) return;
    // Rotating outer/middle rings couples softly to make it a satisfying puzzle
    this.rings[index].step = (this.rings[index].step + 1) % 8;
    if (index === 0) {
      this.rings[1].step = (this.rings[1].step + 1) % 8;
    } else if (index === 2) {
      this.rings[0].step = (this.rings[0].step + 7) % 8;
    }

    const r = this.rings[index];
    this.context?.audio?.playPluck(r.freq, 0.9, 0.14);
    this.context?.emitPulse?.(this.cx, this.cy, r.color);

    if (this.rings.every((ring) => ring.step === 0)) {
      this.markSolved();
    }
  }

  onPointerDown(x, y) {
    const dist = Math.hypot(x - this.cx, y - this.cy);
    for (let i = this.rings.length - 1; i >= 0; i--) {
      if (Math.abs(dist - this.rings[i].radius) < 28) {
        this.rotateRing(i);
        return;
      }
    }
  }

  onKeyDown(code) {
    if (code === 'Digit1') this.rotateRing(0);
    if (code === 'Digit2') this.rotateRing(1);
    if (code === 'Digit3') this.rotateRing(2);
    if (code === 'Space') {
      const next = this.rings.findIndex((r) => r.step !== 0);
      if (next >= 0) this.rotateRing(next);
    }
  }

  render(ctx) {
    ctx.save();

    // Target alignment meridian at 12 o'clock
    ctx.strokeStyle = 'rgba(103, 213, 216, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(this.cx, this.cy - 245);
    ctx.lineTo(this.cx, this.cy - 24);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw rings
    for (const r of this.rings) {
      const aligned = r.step === 0;
      const angle = -Math.PI / 2 + (r.step * Math.PI) / 4;
      const nx = this.cx + Math.cos(angle) * r.radius;
      const ny = this.cy + Math.sin(angle) * r.radius;

      ctx.beginPath();
      ctx.arc(this.cx, this.cy, r.radius, 0, Math.PI * 2);
      ctx.strokeStyle = aligned ? '#67d5d8' : 'rgba(212, 175, 106, 0.35)';
      ctx.lineWidth = aligned ? 4 : 2.5;
      ctx.stroke();

      // String chord line from center to node
      ctx.beginPath();
      ctx.moveTo(this.cx, this.cy);
      ctx.lineTo(nx, ny);
      ctx.strokeStyle = aligned ? '#67d5d8' : r.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Node glyph
      ctx.beginPath();
      ctx.arc(nx, ny, 16, 0, Math.PI * 2);
      ctx.fillStyle = aligned ? '#67d5d8' : '#1b2230';
      ctx.fill();
      ctx.strokeStyle = aligned ? '#ffffff' : r.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = aligned ? '#0d1118' : '#ece6d9';
      ctx.font = '600 13px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.label, nx, ny);
    }

    // Center seal
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#e2be78';
    ctx.fill();

    ctx.restore();
  }
}
