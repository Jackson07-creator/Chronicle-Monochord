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
    this.timeRemaining = 60;
    this.hitCooldown = 0;
    this.context?.gravity?.reset();

    // Dynamic weighted obstacle orbs that fall & slide with the current gravity direction
    this.weights = [
      { x: w * 0.41, y: h * 0.3, vx: 0, vy: 0, r: 18 },
      { x: w * 0.72, y: h * 0.35, vx: 0, vy: 0, r: 18 },
    ];

    // Fading marginal ink hazards that drift & cycle between dormant and active states
    this.inkHazards = [
      { baseX: w * 0.24, baseY: h * 0.58, ampX: 46, ampY: 110, speed: 0.9, cycleSpeed: 1.15, phase: 0, r: 28, x: 0, y: 0, alpha: 0, active: false },
      { baseX: w * 0.55, baseY: h * 0.34, ampX: 70, ampY: 65, speed: 0.75, cycleSpeed: 0.95, phase: 2.1, r: 30, x: 0, y: 0, alpha: 0, active: false },
      { baseX: w * 0.78, baseY: h * 0.72, ampX: 60, ampY: 95, speed: 1.05, cycleSpeed: 1.3, phase: 4.0, r: 26, x: 0, y: 0, alpha: 0, active: false },
    ];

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

  onKeyDown(code) {
    // Pressing Space emits a harmonic pulse and counts as a valid player action for gravity rotation
    if (code === 'Space') {
      this.context?.emitPulse?.(this.orb.x, this.orb.y, '#67d5d8');
      this.context?.audio?.playPluck(261.63, 0.5, 0.1);
      this.context?.gravity?.recordAction();
    }
  }

  update(dt) {
    this.time += dt;
    const w = this.context.width;
    const h = this.context.height;
    const gravity = this.context.gravity;

    // Oscillate the pendulum gate
    const gateTravel = h - 300;
    this.gate.y = 110 + ((Math.sin(this.time * 1.4) + 1) / 2) * gateTravel;

    // Apply current gravity direction to the resonance orb
    gravity?.apply(this.orb, dt, 240);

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

    // Update dynamic weights under the exact same gravity direction
    for (const weight of this.weights) {
      gravity?.apply(weight, dt, 320);
      weight.vx *= Math.pow(0.95, dt * 60);
      weight.vy *= Math.pow(0.95, dt * 60);
      weight.x += weight.vx * dt;
      weight.y += weight.vy * dt;
      CollisionSystem.clampCircleToBounds(weight, w, h, 36);
      for (const wall of this.walls) {
        CollisionSystem.resolveCircleAabb(weight, wall, 0.35);
      }
      CollisionSystem.resolveCircleAabb(weight, this.gate, 0.4);
      // Circle-vs-circle bounce between player orb and weight
      if (CollisionSystem.circleVsCircle(this.orb, weight)) {
        const dx = weight.x - this.orb.x;
        const dy = weight.y - this.orb.y;
        const dist = Math.hypot(dx, dy) || 1;
        const overlap = this.orb.r + weight.r - dist;
        const nx = dx / dist;
        const ny = dy / dist;
        this.orb.x -= nx * overlap * 0.5;
        this.orb.y -= ny * overlap * 0.5;
        weight.x += nx * overlap * 0.5;
        weight.y += ny * overlap * 0.5;
        weight.vx += nx * 160;
        weight.vy += ny * 160;
      }
    }

    // Resolve collisions with bounds, walls, and pendulum gate
    CollisionSystem.clampCircleToBounds(this.orb, w, h, 36);
    for (const wall of this.walls) {
      CollisionSystem.resolveCircleAabb(this.orb, wall, 0.35);
    }
    CollisionSystem.resolveCircleAabb(this.orb, this.gate, 0.45);

    // Countdown timer & invulnerability cooldown
    if (!this.solved) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.context?.onGameOver?.(this);
        return;
      }
    }
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);

    // Update fading marginal ink hazards
    for (const hzd of this.inkHazards) {
      hzd.x = hzd.baseX + Math.sin(this.time * hzd.speed + hzd.phase) * hzd.ampX;
      hzd.y = hzd.baseY + Math.cos(this.time * hzd.speed * 0.8 + hzd.phase) * hzd.ampY;
      // Smoothly cycle opacity 0..1; hazardous when alpha > 0.55
      const wave = (Math.sin(this.time * hzd.cycleSpeed + hzd.phase) + 1) / 2;
      hzd.alpha = wave;
      hzd.active = wave > 0.55;

      if (hzd.active && this.hitCooldown <= 0 && CollisionSystem.circleVsCircle(this.orb, hzd)) {
        this.timeRemaining = Math.max(0, this.timeRemaining - 5);
        this.hitCooldown = 1.0;
        const dx = this.orb.x - hzd.x;
        const dy = this.orb.y - hzd.y;
        const d = Math.hypot(dx, dy) || 1;
        this.orb.vx += (dx / d) * 280;
        this.orb.vy += (dy / d) * 280;
        this.context.audio.playPluck(115, 0.55, 0.16);
        this.context.emitPulse?.(this.orb.x, this.orb.y, '#e06c75');
      }
    }

    // Check circle-vs-circle collisions with chimes
    for (const chime of this.chimes) {
      if (!chime.hit && CollisionSystem.circleVsCircle(this.orb, chime)) {
        gravity?.recordAction();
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

    // Fading marginal ink hazards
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
        ctx.font = '700 14px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✦', hzd.x, hzd.y);
      }
      ctx.restore();
    }

    // Available time countdown badge in top-left corner of the arena
    ctx.fillStyle = 'rgba(20, 15, 10, 0.85)';
    ctx.strokeStyle = this.timeRemaining <= 15 || this.hitCooldown > 0.5 ? '#e06c75' : 'rgba(218, 178, 92, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(50, 50, 132, 34, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = this.timeRemaining <= 15 || this.hitCooldown > 0.5 ? '#e06c75' : '#f7dfa6';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`TIME ${Math.ceil(this.timeRemaining)}s`, 116, 67);

    // Dynamic gravity-affected brass weights
    for (const weight of this.weights) {
      ctx.beginPath();
      ctx.arc(weight.x, weight.y, weight.r, 0, Math.PI * 2);
      ctx.fillStyle = '#3b2b18';
      ctx.fill();
      ctx.strokeStyle = '#e2be78';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Gravity compass & action countdown badge in top-right corner of the arena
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
