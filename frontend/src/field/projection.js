// Camera-space anchors. Depth changes the projection without rotating the labels.
const home = [
  [-0.1, -0.04, 0.68],
  [-0.31, -0.62, 0.15],
  [-0.24, 0.57, 0.36],
  [0.26, -0.51, 0.35],
  [0.65, -0.1, -0.12],
  [0.26, 0.25, 0.4],
  [0.62, 0.52, -0.35],
  [-0.65, 0.05, -0.16],
];
// On narrow sheets, widen the diagonals so adjacent labels keep their own lane.
const compactSlots = [
  [0, 0],
  [0, -0.86],
  [0.76, -0.75],
  [0.84, 0],
  [0.76, 0.76],
  [0, 0.86],
  [-0.76, 0.76],
  [-0.84, 0],
  [-0.76, -0.75],
];
const slotOrder = {
  5: [0, 1, 3, 4, 6, 7],
  6: [0, 2, 3, 4, 6, 7, 8],
  7: [0, 1, 2, 3, 4, 6, 7, 8],
  8: [0, 1, 2, 3, 4, 5, 6, 7, 8],
};
export function project(i, count, t, focus, pointer, active, compact) {
  const theta = (2 * Math.PI * (i - 1)) / count - Math.PI / 2;
  let [x, y, z] = !focus
    ? home[i]
    : i
      ? [0.8 * Math.cos(theta), 0.79 * Math.sin(theta), 0.23 * Math.sin(theta * 3 + t * 0.3)]
      : [0, 0, 0.8];
  if (compact && !focus) {
    const placement = [0, -2.06, 2.43, -1.08, -0.16, 1.55, 0.69, 3.3];
    const turn = placement[i];
    x = i ? 0.83 * Math.cos(turn) : 0;
    y = i ? 0.82 * Math.sin(turn) : 0;
    z *= 0.55;
  }
  if (compact && focus && slotOrder[count]) {
    [x, y] = compactSlots[slotOrder[count][i]];
    z *= 0.45;
  }
  const rate = t * 0.35 + i * 2.2,
    yaw = 0.11 * Math.sin(t * 0.31) + pointer.x * 0.08;
  const depth = z * Math.cos(yaw) - x * Math.sin(yaw);
  const scale = 1 / (1 - depth * 0.16);
  let u = (x * Math.cos(yaw) + z * Math.sin(yaw) + 0.021 * Math.cos(rate)) * scale;
  let v = (y + 0.022 * Math.sin(rate) + pointer.y * z * 0.07) * scale;
  if (active && pointer.inside) {
    u += Math.max(-0.024, Math.min(0.024, (pointer.x - u) * 0.13));
    v += Math.max(-0.024, Math.min(0.024, (pointer.y - v) * 0.13));
  }
  return [u, v, scale];
}
