import { BasePuzzle } from './BasePuzzle.js';
import { CollisionSystem } from '../engine/CollisionSystem.js';

/**
 * Puzzle II: Echoes of the Pendulum
 * Demonstrates keyboard/mouse orb movement, AABB collision resolution,
 * and sequential chime activation.
 */
export class ChronoChimePuzzle extends BasePuzzle {
  constructor() {
    super({
      id: 'chrono-chime',
      title: 'II. Echoes of the Pendulum',
      hint: 'Move the resonance orb with WASD/Arrows to strike chimes I → II → III in order',
      completionText: 'The three echoes align across time.',
    });
  }

  reset() {
    super.reset();
    const w = this.context?.width ?? 1280;
    const h = this.context?.height ?? 720;

    this.orb = {
      x: 170,
      y: h / 2,
      vx: 0,
      vy: 0,
      r: 20,
      accel: 1200,
      drag: 0.9,
      maxSpeed: 380,
    };

    this.time = 0;
    this.nextChime = 1;

    // Static AABB harmonic pillars
    this.walls = [
      { x: w * 0.32, y: 120, w: 32, h: 200 },
      { x: w * 0.32, y: h - 320, w: 32, h: 200 },
      { x: w * 0.62, y: h / 2 - 120, w: 32, h: 240 },
    ];

    // Moving pendulum gate (AABB)
    this.gate = { x: w * 0.48 - 16, y: 180, w: 32, h: 150 };

    // Sequential chimes
    this.chimes = [
      { order: 1, x: w * 0.24, y: h * 0.25, r: 28, hit: false, freq: 261.63 },
      { order: 2, x: w * 0.5, y: h * 0.78, r: 28, hit: false, freq: 329.63 },
      { order: 3, x: w * 0.82, y: h * 0.5, r: 30, hit: false, freq: 392.0 },
    ];
  }

  update(dt) {
    this.time += dt;
    const w = this.context.width;
    const h = this.context.height;

    // Oscillate the pendulum gate
    const gateTravel = h - 300;
    this.gate.y = 110 + ((Math.sin(this.time * 1.4) + 1) / 2) * gateTravel;

    // Keyboard movement vector
    const move = this.context.input.getMoveVector();
    this.orb.vx += move.x * this.orb.accel * dt;
    this.orb.vy += move.y * this.orb.accel * dt;

    // Optional gentle steering toward pointer while holding mouse button
    const ptr = this.context.input.pointer;
    if (ptr.isDown) {
      const dx = ptr.x - this.orb.x;
      const dy = ptr.y - this.orb.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        this.orb.vx += (dx / dist) * this.orb.accel * 0.9 * dt;
        this.orb.vy += (dy / dist) * this.orb.accel * 0.9 * dt;
      }
    }

    // Apply damping & speed cap
    this.orb.vx *= Math.pow(this.orb.drag, dt * 60);
    this.orb.vy *= Math.pow(this.orb.drag, dt * 60);
    const speed = Math.hypot(this.orb.vx, this.orb.vy);
    if (speed > this.orb.maxSpeed) {
      this.orb.vx = (this.orb.vx / speed) * this.orb.maxSpeed;
      this.orb.vy = (this.orb.vy / speed) * this.orb.maxSpeed;
    }

    this.orb.x += this.orb.vx * dt;
    this.orb.y += this.orb.vy * dt;

    // Resolve collisions with bounds, walls, and pendulum gate
    CollisionSystem.clampCircleToBounds(this.orb, w, h, 36);
    for (const wall of this.walls) {
      CollisionSystem.resolveCircleAabb(this.orb, wall, 0.35);
    }
    CollisionSystem.resolveCircleAabb(this.orb, this.gate, 0.45);

    // Check circle-vs-circle collisions with chimes
    for (const chime of this.chimes) {
      if (!chime.hit && CollisionSystem.circleVsCircle(this.orb, chime)) {
        if (chime.order === this.nextChime) {
          chime.hit = true;
          this.nextChime++;
          this.context.audio.playChime(chime.freq, 1.5);
          this.context.emitPulse?.(chime.x, chime.y, '#67d5d8');
          if (this.nextChime > this.chimes.length) {
            this.markSolved();
          }
        } else {
          // Wrong order: gentle feedback pulse
          this.context.audio.playPluck(140, 0.35, 0.08);
          this.context.emitPulse?.(chime.x, chime.y, '#e06c75');
        }
      }
    }
  }

  render(ctx) {
    const w = this.context.width;
    const h = this.context.height;

    ctx.save();
    // Arena border
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, w - 72, h - 72);

    // Static pillars
    for (const wall of this.walls) {
      ctx.fillStyle = '#1b2230';
      ctx.strokeStyle = 'rgba(212, 175, 106, 0.45)';
      ctx.lineWidth = 2;
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
    }

    // Moving pendulum gate
    ctx.fillStyle = 'rgba(226, 190, 120, 0.2)';
    ctx.strokeStyle = '#e2be78';
    ctx.lineWidth = 2;
    ctx.fillRect(this.gate.x, this.gate.y, this.gate.w, this.gate.h);
    ctx.strokeRect(this.gate.x, this.gate.y, this.gate.w, this.gate.h);

    // Chimes
    for (const c of this.chimes) {
      const isNext = c.order === this.nextChime;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = c.hit
        ? 'rgba(103, 213, 216, 0.25)'
        : isNext
        ? 'rgba(226, 190, 120, 0.18)'
        : 'rgba(20, 26, 38, 0.8)';
      ctx.fill();
      ctx.strokeStyle = c.hit ? '#67d5d8' : isNext ? '#f7dfa6' : 'rgba(155, 149, 136, 0.45)';
      ctx.lineWidth = isNext ? 3 : 2;
      ctx.stroke();

      ctx.fillStyle = c.hit ? '#67d5d8' : '#ece6d9';
      ctx.font = '600 18px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(c.order), c.x, c.y);
    }

    // Player resonance orb
    ctx.beginPath();
    ctx.arc(this.orb.x, this.orb.y, this.orb.r, 0, Math.PI * 2);
    ctx.fillStyle = '#67d5d8';
    ctx.shadowColor = '#67d5d8';
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.arc(this.orb.x, this.orb.y, this.orb.r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.restore();
  }
}
