/**
 * Reliable mathematical string-ratio system for Chronicle Monochord.
 * Calculates left/right string divisions from a bridge position (0..1),
 * identifies the closest pure harmonic ratio, and computes acoustic frequency.
 */
export const HARMONIC_INTERVALS = Object.freeze([
  { id: 'quarter', num: 1, den: 4, ratio: 0.25, label: '1:4', partRatio: '1:3', name: 'Double Octave (1:4)' },
  { id: 'third', num: 1, den: 3, ratio: 1 / 3, label: '1:3', partRatio: '1:2', name: 'Twelfth (1:3)' },
  { id: 'half', num: 1, den: 2, ratio: 0.5, label: '1:2', partRatio: '1:1', name: 'Octave (1:2)' },
  { id: 'two-thirds', num: 2, den: 3, ratio: 2 / 3, label: '2:3', partRatio: '2:1', name: 'Fifth (2:3)' },
  { id: 'three-quarters', num: 3, den: 4, ratio: 0.75, label: '3:4', partRatio: '3:1', name: 'Fourth (3:4)' },
]);

export class RatioSystem {
  /**
   * Computes exact string divisions for a bridge at normalized position r in (0, 1).
   * @param {number} bridgeRatio - Normalized bridge position from left peg (0) to right peg (1).
   * @param {number} [tolerance=0.02] - Allowed deviation to consider a harmonic ratio exact.
   */
  static analyzeDivision(bridgeRatio, tolerance = 0.02) {
    const left = Math.max(0.01, Math.min(0.99, bridgeRatio));
    const right = 1 - left;

    // Find closest pure harmonic interval
    let nearest = HARMONIC_INTERVALS[0];
    let minError = Math.abs(left - nearest.ratio);
    for (let i = 1; i < HARMONIC_INTERVALS.length; i++) {
      const err = Math.abs(left - HARMONIC_INTERVALS[i].ratio);
      if (err < minError) {
        minError = err;
        nearest = HARMONIC_INTERVALS[i];
      }
    }

    const accuracy = Math.max(0, 1 - minError / 0.12);
    const isExact = minError <= tolerance;

    return {
      left,
      right,
      leftPct: Math.round(left * 100),
      rightPct: Math.round(right * 100),
      nearest,
      error: left - nearest.ratio,
      absError: minError,
      accuracy,
      isExact,
    };
  }

  /**
   * Checks whether bridgeRatio matches a specific target ratio within tolerance.
   */
  static matchesTarget(bridgeRatio, targetRatio, tolerance = 0.022) {
    const absError = Math.abs(bridgeRatio - targetRatio);
    return {
      matched: absError <= tolerance,
      error: bridgeRatio - targetRatio,
      absError,
      accuracy: Math.max(0, 1 - absError / 0.12),
    };
  }

  /**
   * Computes vibrating pitch in Hz using the inverse-length monochord law:
   * f = (baseFreq * tension) / effectiveLength
   */
  static calculateFrequency(baseFreq, tension, segmentLength) {
    const safeLen = Math.max(0.15, Math.min(1, segmentLength));
    return (baseFreq * tension * 0.5) / safeLen;
  }

  /**
   * Returns a visual feedback color interpolating from brass (far) → amber (near) → cyan (exact).
   */
  static getAccuracyColor(accuracy, matched) {
    if (matched) return '#67d5d8';
    if (accuracy >= 0.72) return '#f7dfa6';
    if (accuracy >= 0.45) return '#e2be78';
    return '#b88732';
  }
}
