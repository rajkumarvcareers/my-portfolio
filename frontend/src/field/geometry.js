export function sampleField(mobile, low) {
  let seed = 73;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    tau = Math.PI * 2;
  const strands = mobile ? 120 : low ? 75 : 152,
    samples = mobile ? 330 : low ? 230 : 420;
  const points = [],
    edges = [],
    nodes = [];
  function sample(u, v, j = 0) {
    const r = 0.34 + 0.087 * Math.sin(u * 3 + 0.5) + 0.04 * Math.cos(u * 5),
      a = v + u * 2 + 0.55 * Math.sin(3 * u),
      rho = 0.626 + r * Math.cos(a) + 0.055 * Math.sin(3 * u) + j;
    return [
      rho * Math.cos(u),
      rho * Math.sin(u),
      r * Math.sin(a) + 0.24 * Math.sin(2 * u + 0.4),
      0.5 + 0.5 * Math.sin(u + 0.45 * v),
      u,
    ];
  }
  for (let i = 0; i < strands; i++) {
    let v = tau * (i / strands) + 0.014 * rand(),
      n = samples;
    for (let k = 0; k < n; k++) {
      const u = (tau * (k + rand() * 0.45)) / n;
      points.push(
        ...sample(u, v, 0.008 * (rand() - 0.5)),
        0.7 + rand() * 0.8,
        0.26 + 0.54 * rand(),
      );
    }
  }
  for (let i = 0; i < 540; i++) {
    let p = sample(rand() * tau, rand() * tau, 0.24 * (rand() - 0.5));
    for (let q of nodes.slice(-90))
      if (Math.hypot(...p.slice(0, 3).map((x, k) => x - q[k])) < 0.245)
        edges.push(...q, 1, 0.35, ...p, 1, 0.35);
    nodes.push(p);
    points.push(...p, 1.4 + rand() * 3, 1);
  }
  for (let i = 0; i < 2100; i++) {
    const u = rand() * tau,
      r = 0.7 + rand() * 0.99;
    points.push(
      r * Math.cos(u),
      r * Math.sin(u),
      rand() - 0.5,
      rand(),
      u,
      0.5 + rand() * 1.8,
      rand() * 0.62,
    );
  }
  return { points, edges };
}
