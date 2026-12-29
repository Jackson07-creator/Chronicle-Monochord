/**
 * Collision System for 2D primitives used across Chronicle Monochord:
 * points, circles, axis-aligned bounding boxes (AABBs), and line segments.
 */
export class CollisionSystem {
  static pointInCircle(px, py, cx, cy, r) {
    const dx = px - cx;
    const dy = py - cy;
    return dx * dx + dy * dy <= r * r;
  }

  static pointInRect(px, py, rect) {
    return (
      px >= rect.x &&
      px <= rect.x + rect.w &&
      py >= rect.y &&
      py <= rect.y + rect.h
    );
  }

  static circleVsCircle(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const rSum = a.r + b.r;
    return dx * dx + dy * dy <= rSum * rSum;
  }

  static aabbVsAabb(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  /**
   * Returns collision result (or null) for a circle against an AABB.
   * Useful for sliding an orb cleanly along walls or harmonic gates.
   */
  static circleVsAabb(circle, rect) {
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq > circle.r * circle.r) return null;

    const dist = Math.sqrt(distSq);
    if (dist > 0.0001) {
      return {
        nx: dx / dist,
        ny: dy / dist,
        depth: circle.r - dist,
        closestX,
        closestY,
      };
    }

    // Fallback when circle center is inside the rect
    const left = Math.abs(circle.x - rect.x);
    const right = Math.abs(rect.x + rect.w - circle.x);
    const top = Math.abs(circle.y - rect.y);
    const bottom = Math.abs(rect.y + rect.h - circle.y);
    const minPen = Math.min(left, right, top, bottom);
    if (minPen === left) return { nx: -1, ny: 0, depth: circle.r + left, closestX, closestY };
    if (minPen === right) return { nx: 1, ny: 0, depth: circle.r + right, closestX, closestY };
    if (minPen === top) return { nx: 0, ny: -1, depth: circle.r + top, closestX, closestY };
    return { nx: 0, ny: 1, depth: circle.r + bottom, closestX, closestY };
  }

  /**
   * Resolves a moving circle out of an AABB and reflects velocity slightly.
   */
  static resolveCircleAabb(circle, rect, bounce = 0.25) {
    const hit = this.circleVsAabb(circle, rect);
    if (!hit) return false;

    circle.x += hit.nx * hit.depth;
    circle.y += hit.ny * hit.depth;

    if (typeof circle.vx === 'number' && typeof circle.vy === 'number') {
      const vn = circle.vx * hit.nx + circle.vy * hit.ny;
      if (vn < 0) {
        circle.vx -= (1 + bounce) * vn * hit.nx;
        circle.vy -= (1 + bounce) * vn * hit.ny;
      }
    }
    return true;
  }

  /**
   * Distance from point (px, py) to line segment (x1, y1)-(x2, y2).
   * Used for plucking monochord strings.
   */
  static pointToSegmentDistance(px, py, x1, y1, x2, y2) {
    const abx = x2 - x1;
    const aby = y2 - y1;
    const abLenSq = abx * abx + aby * aby;
    if (abLenSq === 0) return Math.hypot(px - x1, py - y1);

    let t = ((px - x1) * abx + (py - y1) * aby) / abLenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * abx;
    const cy = y1 + t * aby;
    return Math.hypot(px - cx, py - cy);
  }

  /**
   * Returns true if segment (x1, y1)-(x2, y2) intersects segment (x3, y3)-(x4, y4).
   * Used to detect mouse sweeps crossing a string to pluck it.
   */
  static segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
    const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
    if (Math.abs(denom) < 1e-8) return false;
    const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
    const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;
    return ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1;
  }

  /**
   * Returns the intersection point of two line segments, or null.
   */
  static segmentIntersectionPoint(x1, y1, x2, y2, x3, y3, x4, y4) {
    const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
    if (Math.abs(denom) < 1e-8) return null;
    const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
    const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;
    if (ua < 0 || ua > 1 || ub < 0 || ub > 1) return null;
    return {
      x: x1 + ua * (x2 - x1),
      y: y1 + ua * (y2 - y1),
    };
  }

  /**
   * Keeps a circle inside a rectangular boundary.
   */
  static clampCircleToBounds(circle, width, height, padding = 0) {
    const minX = padding + circle.r;
    const maxX = width - padding - circle.r;
    const minY = padding + circle.r;
    const maxY = height - padding - circle.r;
    if (circle.x < minX) {
      circle.x = minX;
      if (circle.vx < 0) circle.vx = -circle.vx * 0.3;
    } else if (circle.x > maxX) {
      circle.x = maxX;
      if (circle.vx > 0) circle.vx = -circle.vx * 0.3;
    }
    if (circle.y < minY) {
      circle.y = minY;
      if (circle.vy < 0) circle.vy = -circle.vy * 0.3;
    } else if (circle.y > maxY) {
      circle.y = maxY;
      if (circle.vy > 0) circle.vy = -circle.vy * 0.3;
    }
  }
}
