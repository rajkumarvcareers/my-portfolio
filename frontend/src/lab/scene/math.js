const vsub = (a, b) => a.map((x, i) => x - b[i]),
  dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0),
  cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  norm = (a) => {
    let l = Math.hypot(...a) || 1;
    return a.map((x) => x / l);
  };
const mul = (a, b) => {
  let o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
function perspective(fov, aspect, n, f) {
  let s = 1 / Math.tan(fov / 2);
  return new Float32Array([
    s / aspect,
    0,
    0,
    0,
    0,
    s,
    0,
    0,
    0,
    0,
    (f + n) / (n - f),
    -1,
    0,
    0,
    (2 * f * n) / (n - f),
    0,
  ]);
}
function look(eye, target) {
  let z = norm(vsub(eye, target)),
    x = norm(cross([0, 1, 0], z)),
    y = cross(z, x);
  return new Float32Array([
    x[0],
    y[0],
    z[0],
    0,
    x[1],
    y[1],
    z[1],
    0,
    x[2],
    y[2],
    z[2],
    0,
    -dot(x, eye),
    -dot(y, eye),
    -dot(z, eye),
    1,
  ]);
}
function transform(m, p) {
  return [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
}
export { vsub, dot, cross, norm, mul, perspective, look, transform };
