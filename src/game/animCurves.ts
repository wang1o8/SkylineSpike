// Specialized The-Spike-inspired animation easing curves (Zero-GC, 60fps safe).
// Models `ac_fast_to_slow`, `ac_back`/`ac_poyong`, `ac_vib_curve`, and `ac_walk` weight curves.

function clamp01(t: number): number {
  return t <= 0 ? 0 : t >= 1 ? 1 : t;
}

/**
 * Explosive start (first 2–3 frames whip fast) followed by smooth deceleration (`ac_fast_to_slow`).
 * Ideal for spike whip-snap (`swing`, `power`, `skill_spike`) and Shut-Down `block_impact`.
 */
export function acFastToSlow(t: number, power: number = 3.2): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, power);
}

/**
 * Elastic back-overshoot curve (`ac_back` / `ac_back2`): slightly overshoots target then settles.
 * Ideal for landing knee cushion (`land_recover`) and dive push-up bounce.
 */
export function acBackOvershoot(t: number, overshoot: number = 1.45): number {
  const x = clamp01(t) - 1;
  return 1 + (overshoot + 1) * x * x * x + overshoot * x * x;
}

/**
 * Soft bouncy spring curve (`anim_curve_poyong`) for delayed hair/skirt/knee follow-through.
 */
export function acPoyong(t: number): number {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  return 1 - Math.exp(-5.4 * x) * Math.cos(x * Math.PI * 2.5);
}

/**
 * High-frequency subtle tension vibration (`ac_vib_curve` / `animcurve_shake`) while charging Jump.
 * Returns a symmetric offset in [-intensity, +intensity] px.
 */
export function acVibCurve(timeSec: number, intensity: number = 1.35): number {
  return (Math.sin(timeSec * 64) * 0.65 + Math.sin(timeSec * 107) * 0.35) * intensity;
}

/**
 * Weighted athletic footstep curve (`ac_raul_walk`): crisp push-off drive with lighter mid-stride float.
 */
export function acWalkWeight(t: number): number {
  const x = clamp01(t);
  // Subtle S-curve biased toward punchy ground push-off
  const smooth = x * x * (3 - 2 * x);
  const punch = 1 - Math.pow(1 - x, 2.2);
  return smooth * 0.62 + punch * 0.38;
}
