/**
 * Renders a detailed medieval illuminated manuscript environment on the canvas:
 * - Cached procedural parchment texture (aged vellum, grain speckles, vignette)
 * - Ink ruled lines, margin guides, and corner filigree flourishes
 * - Ornamental double-framed golden borders with medallions
 * - Faint inscribed ancient symbols & slow astrolabe rings
 * - Animated floating gold-dust particles
 */
const ANCIENT_SYMBOLS = ['✦', '☉', '☽', '◈', '✧', '☥', '⟁', '⚹'];

export class ManuscriptRenderer {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.time = 0;

    // Pre-generate floating gold-dust particles
    this.particles = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 97) % width),
      y: ((i * 61) % height),
      r: 1.2 + (i % 4) * 0.7,
      speedY: 8 + (i % 5) * 4,
      driftAmp: 10 + (i % 3) * 8,
      driftFreq: 0.4 + (i % 4) * 0.2,
      phase: i * 1.13,
      alphaBase: 0.22 + (i % 5) * 0.1,
    }));

    // Build static offscreen parchment layer once for smooth 60 FPS rendering
    this.parchmentCanvas = this._buildParchmentLayer();
  }

  _buildParchmentLayer() {
    const off = document.createElement('canvas');
    off.width = this.width;
    off.height = this.height;
    const ctx = off.getContext('2d');

    const w = this.width;
    const h = this.height;

    // Base deep scriptorium table shadow behind the parchment folio
    ctx.fillStyle = '#0c0907';
    ctx.fillRect(0, 0, w, h);

    // Warm dark-aged manuscript surface so glowing cyan/gold puzzle elements pop clearly
    const baseGrad = ctx.createRadialGradient(w * 0.5, h * 0.46, 120, w * 0.5, h * 0.5, w * 0.62);
    baseGrad.addColorStop(0, '#2b2217');
    baseGrad.addColorStop(0.55, '#1d160f');
    baseGrad.addColorStop(1, '#120d09');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle procedural parchment fiber grain & sepia speckles
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 650; i++) {
      const px = rand() * w;
      const py = rand() * h;
      const len = 10 + rand() * 38;
      const angle = (rand() - 0.5) * 0.18;
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(218, 184, 118, 0.03)' : 'rgba(60, 38, 18, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(angle) * len, py + Math.sin(angle) * len);
      ctx.stroke();
    }

    for (let i = 0; i < 240; i++) {
      const sx = rand() * w;
      const sy = rand() * h;
      const sr = 0.8 + rand() * 2.2;
      ctx.fillStyle = rand() > 0.4 ? 'rgba(196, 152, 82, 0.06)' : 'rgba(92, 62, 28, 0.09)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ink calligraphy ruled lines (faint horizontal guides)
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.055)';
    ctx.lineWidth = 1;
    for (let y = 78; y < h - 68; y += 36) {
      ctx.beginPath();
      ctx.moveTo(64, y);
      ctx.lineTo(w - 64, y);
      ctx.stroke();
    }

    // Vertical margin ink guides
    ctx.strokeStyle = 'rgba(168, 52, 42, 0.14)';
    for (const mx of [76, w - 76]) {
      ctx.beginPath();
      ctx.moveTo(mx, 44);
      ctx.lineTo(mx, h - 44);
      ctx.stroke();
    }

    // Ornamental double-framed golden border
    this._drawOrnamentalBorders(ctx, w, h);

    // Subtle edge vignette
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.65);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(5, 3, 2, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    return off;
  }

  _drawOrnamentalBorders(ctx, w, h) {
    ctx.save();
    // Outer brass frame
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Inner delicate ink frame
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(28, 28, w - 56, h - 56);

    // Corner medallions & flourishes
    const corners = [
      [28, 28, 1, 1],
      [w - 28, 28, -1, 1],
      [28, h - 28, 1, -1],
      [w - 28, h - 28, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);

      // Medallion
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#1d160f';
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 190, 120, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Inner gold dot
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#e2be78';
      ctx.fill();

      // Ink scroll flourishes extending along edges
      ctx.strokeStyle = 'rgba(226, 190, 120, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(14, 2);
      ctx.quadraticCurveTo(38, 18, 62, 4);
      ctx.moveTo(2, 14);
      ctx.quadraticCurveTo(18, 38, 4, 62);
      ctx.stroke();

      ctx.restore();
    }

    // Small diamond dividers centered on each border
    const drawDiamond = (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(226, 190, 120, 0.65)';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    };
    drawDiamond(w / 2, 23);
    drawDiamond(w / 2, h - 23);
    drawDiamond(23, h / 2);
    drawDiamond(w - 23, h / 2);

    ctx.restore();
  }

  update(dt) {
    this.time += dt;
    for (const p of this.particles) {
      p.y -= p.speedY * dt;
      if (p.y < -12) {
        p.y = this.height + 12;
      }
    }
  }

  render(ctx) {
    // 1. Cached parchment texture, ink lines & ornamental borders
    ctx.drawImage(this.parchmentCanvas, 0, 0);

    // 2. Slow rotating astrolabe & ancient symbols
    ctx.save();
    const cx = this.width / 2;
    const cy = this.height / 2;

    ctx.strokeStyle = 'rgba(218, 182, 112, 0.08)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i <= 3; i++) {
      const r = 135 * i + Math.sin(this.time * 0.5 + i) * 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ring of faintly glowing ancient symbols around the outer manuscript circle
    const symRadius = 310;
    ctx.font = '20px "Palatino Linotype", "Book Antiqua", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < ANCIENT_SYMBOLS.length; i++) {
      const angle = (i / ANCIENT_SYMBOLS.length) * Math.PI * 2 + this.time * 0.04;
      const sx = cx + Math.cos(angle) * symRadius;
      const sy = cy + Math.sin(angle) * symRadius;
      const alpha = 0.14 + 0.08 * Math.sin(this.time * 1.4 + i);
      ctx.fillStyle = `rgba(232, 196, 120, ${alpha.toFixed(3)})`;
      ctx.fillText(ANCIENT_SYMBOLS[i], sx, sy);
    }

    // 3. Animated floating gold-dust particles
    for (const p of this.particles) {
      const x = p.x + Math.sin(this.time * p.driftFreq + p.phase) * p.driftAmp;
      const twinkle = 0.55 + 0.45 * Math.sin(this.time * 2.2 + p.phase);
      const alpha = p.alphaBase * twinkle;

      ctx.beginPath();
      ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(247, 218, 148, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    ctx.restore();
  }
}
