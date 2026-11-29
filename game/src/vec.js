// Small vector helpers shared by the physics step and the builder.
export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
